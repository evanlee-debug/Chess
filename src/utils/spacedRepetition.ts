// Spaced-repetition (SM-2) opening review, XP progression, and training time tracking.
// All persisted safely in localStorage with zero paywalls.

export interface SrsCardState {
  id: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextDueAt: number; // timestamp ms
  lastReviewedAt: number;
}

export interface TrainingStats {
  totalXp: number;
  trainingMinutes: number;
  gamesPlayed: number;
  dailyCompleted: Record<string, string[]>; // 'YYYY-MM-DD' -> puzzleIds
  bestPuzzleStreak: number;
  styleGamesPlayed: number;
  styleStats: {
    captures: number;
    checks: number;
    gambits: number;
    solidMoves: number;
  };
  weeklyActiveDays: string[]; // 'YYYY-MM-DD'
}

const SRS_KEY = 'chesseon_srs_v1';
const STATS_KEY = 'chesseon_training_stats_v1';

const DEFAULT_STATS: TrainingStats = {
  totalXp: 0,
  trainingMinutes: 0,
  gamesPlayed: 0,
  dailyCompleted: {},
  bestPuzzleStreak: 0,
  styleGamesPlayed: 0,
  styleStats: {captures: 0, checks: 0, gambits: 0, solidMoves: 0},
  weeklyActiveDays: [],
};

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadSrsMap(): Record<string, SrsCardState> {
  try {
    const raw = localStorage.getItem(SRS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SrsCardState>) : {};
  } catch {
    return {};
  }
}

export function saveSrsMap(map: Record<string, SrsCardState>): void {
  try {
    localStorage.setItem(SRS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * quality: 0 = Again, 3 = Hard, 4 = Good, 5 = Easy
 */
export function recordSrsReview(id: string, quality: 0 | 3 | 4 | 5): SrsCardState {
  const map = loadSrsMap();
  const prev: SrsCardState = map[id] || {
    id,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextDueAt: 0,
    lastReviewedAt: 0,
  };

  let {intervalDays, easeFactor, repetitions} = prev;
  if (quality < 3) {
    repetitions = 0;
    intervalDays = 0.01; // ~15 min retry
  } else {
    if (repetitions === 0) intervalDays = quality === 5 ? 3 : 1;
    else if (repetitions === 1) intervalDays = quality === 5 ? 7 : 4;
    else intervalDays = Math.round(intervalDays * easeFactor * (quality === 3 ? 0.85 : quality === 5 ? 1.25 : 1));
    repetitions += 1;
  }

  easeFactor = Math.max(1.3, +(easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2));
  const now = Date.now();
  const next: SrsCardState = {
    id,
    intervalDays,
    easeFactor,
    repetitions,
    lastReviewedAt: now,
    nextDueAt: now + intervalDays * 24 * 60 * 60 * 1000,
  };
  map[id] = next;
  saveSrsMap(map);
  addTrainingXp(quality >= 3 ? 15 : 5, 1);
  return next;
}

export function isCardDue(card?: SrsCardState): boolean {
  if (!card) return false;
  return card.nextDueAt <= Date.now();
}

export function formatDueLabel(card?: SrsCardState): string {
  if (!card) return 'Not started';
  const diffMs = card.nextDueAt - Date.now();
  if (diffMs <= 0) return 'Due now';
  const hours = Math.round(diffMs / (60 * 60 * 1000));
  if (hours < 24) return `In ${Math.max(1, hours)}h`;
  const days = Math.round(hours / 24);
  return `In ${days}d`;
}

export function loadTrainingStats(): TrainingStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return {...DEFAULT_STATS};
    return {...DEFAULT_STATS, ...(JSON.parse(raw) as Partial<TrainingStats>)};
  } catch {
    return {...DEFAULT_STATS};
  }
}

export function saveTrainingStats(stats: TrainingStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function addTrainingXp(xpDelta: number, minutesDelta = 0): TrainingStats {
  const s = loadTrainingStats();
  const today = todayIso();
  const days = s.weeklyActiveDays.includes(today)
    ? s.weeklyActiveDays
    : [...s.weeklyActiveDays.slice(-13), today];
  const next: TrainingStats = {
    ...s,
    totalXp: Math.max(0, s.totalXp + xpDelta),
    trainingMinutes: s.trainingMinutes + minutesDelta,
    weeklyActiveDays: days,
  };
  saveTrainingStats(next);
  return next;
}

export function recordDailyPuzzleDone(puzzleId: string): TrainingStats {
  const s = loadTrainingStats();
  const today = todayIso();
  const done = s.dailyCompleted[today] || [];
  if (!done.includes(puzzleId)) {
    s.dailyCompleted = {...s.dailyCompleted, [today]: [...done, puzzleId]};
    s.totalXp += 20;
  }
  if (!s.weeklyActiveDays.includes(today)) {
    s.weeklyActiveDays = [...s.weeklyActiveDays.slice(-13), today];
  }
  saveTrainingStats(s);
  return s;
}

export function recordPuzzleStreak(streak: number): TrainingStats {
  const s = loadTrainingStats();
  if (streak > s.bestPuzzleStreak) {
    s.bestPuzzleStreak = streak;
  }
  s.totalXp += Math.min(40, streak * 4);
  saveTrainingStats(s);
  return s;
}

export function recordStyleGame(kind: 'captures' | 'checks' | 'gambits' | 'solidMoves'): TrainingStats {
  const s = loadTrainingStats();
  s.styleGamesPlayed += 1;
  s.gamesPlayed += 1;
  s.styleStats[kind] = (s.styleStats[kind] || 0) + 1;
  s.totalXp += 25;
  const today = todayIso();
  if (!s.weeklyActiveDays.includes(today)) {
    s.weeklyActiveDays = [...s.weeklyActiveDays.slice(-13), today];
  }
  saveTrainingStats(s);
  return s;
}

export interface XpTierInfo {
  level: number;
  title: string;
  nextTitle: string;
  xpInLevel: number;
  xpForNext: number;
  progressPct: number;
  totalXp: number;
}

const XP_TIERS = [
  {min: 0, title: 'Pawn Recruit'},
  {min: 100, title: 'Board Beginner'},
  {min: 250, title: 'Opening Explorer'},
  {min: 450, title: 'Tactics Scout'},
  {min: 700, title: 'Club Contender'},
  {min: 1050, title: 'Knight Tactician'},
  {min: 1450, title: 'Bishop Strategist'},
  {min: 1950, title: 'Rook Commander'},
  {min: 2550, title: 'Endgame Architect'},
  {min: 3300, title: 'Royal Master'},
  {min: 4200, title: 'ChessEon Legend'},
];

export function computeXpTier(totalXp: number): XpTierInfo {
  let idx = 0;
  for (let i = 0; i < XP_TIERS.length; i++) {
    if (totalXp >= XP_TIERS[i].min) idx = i;
  }
  const cur = XP_TIERS[idx];
  const next = XP_TIERS[Math.min(idx + 1, XP_TIERS.length - 1)];
  const isMax = idx === XP_TIERS.length - 1;
  const span = Math.max(100, next.min - cur.min);
  const xpInLevel = isMax ? span : totalXp - cur.min;
  const progressPct = isMax ? 100 : Math.min(100, Math.round((xpInLevel / span) * 100));
  return {
    level: idx + 1,
    title: cur.title,
    nextTitle: isMax ? 'Max Tier' : next.title,
    xpInLevel,
    xpForNext: isMax ? 0 : next.min - totalXp,
    progressPct,
    totalXp,
  };
}
