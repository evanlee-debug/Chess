import {CHESS_LESSONS, TACTIC_PATTERNS_20, type TacticPatternLesson} from '../catalog/lessons';
import type {ChessLesson, ExperienceTier} from '../types/chess';

export type QuizSkillDomain =
  | 'rules'
  | 'mates'
  | 'tactics'
  | 'defense'
  | 'openings'
  | 'endgames';

export type QuizGoalId = 'basics' | 'tactics' | 'openings' | 'endgames';

export type SelfExperienceLevel = 'new' | 'casual' | 'club' | 'experienced';

export type SelfConfidence = 'unsure' | 'learning' | 'confident';

export const QUIZ_DOMAIN_META: Record<
  QuizSkillDomain,
  {
    id: QuizSkillDomain;
    label: string;
    shortLabel: string;
    description: string;
    lessonCategories: Array<ChessLesson['category']>;
    lessonIds: string[];
    tacticIds: string[];
    basicIds: string[];
    accentColor: string;
  }
> = {
  rules: {
    id: 'rules',
    label: 'Rules & Special Moves',
    shortLabel: 'Rules',
    description: 'Piece movement, castling legality, en passant, promotion, and escaping check.',
    lessonCategories: ['fundamentals'],
    lessonIds: ['lesson-fund-center', 'lesson-fund-castle'],
    tacticIds: ['tp-01-hanging-piece'],
    basicIds: ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king', 'castling', 'en-passant', 'promotion', 'checkmate-draws'],
    accentColor: '#38BDF8',
  },
  mates: {
    id: 'mates',
    label: 'Checkmates & Mating Nets',
    shortLabel: 'Mates',
    description: 'Back-rank, Arabian, Smothered, f7 battery, and forcing mating combinations.',
    lessonCategories: ['special-mates'],
    lessonIds: ['lesson-mate-backrank', 'lesson-mate-arabian', 'lesson-mate-scholars'],
    tacticIds: [
      'tp-15-back-rank-mate',
      'tp-16-smothered-mate',
      'tp-17-arabian-mate',
      'tp-18-anastasias-mate',
      'tp-19-hook-mate',
      'tp-20-dovetail-mate',
    ],
    basicIds: ['checkmate-draws'],
    accentColor: '#F87171',
  },
  tactics: {
    id: 'tactics',
    label: 'Tactics & Calculation',
    shortLabel: 'Tactics',
    description: 'Forks, pins, skewers, discovered checks, deflection, and multi-move combinations.',
    lessonCategories: ['tactics'],
    lessonIds: ['lesson-tac-fork', 'lesson-tac-pin', 'lesson-tac-skewer'],
    tacticIds: [
      'tp-02-fork',
      'tp-03-pin',
      'tp-04-skewer',
      'tp-05-discovered-attack',
      'tp-06-double-check',
      'tp-07-removing-defender',
      'tp-08-deflection',
      'tp-09-attraction',
      'tp-11-zwischenzug',
      'tp-12-clearance',
      'tp-13-xray',
    ],
    basicIds: ['knight', 'bishop'],
    accentColor: '#FACC15',
  },
  defense: {
    id: 'defense',
    label: 'Defense & Blunder Check',
    shortLabel: 'Defense',
    description: 'Spotting hanging pieces, neutralizing mate threats, and saving attacked defenders.',
    lessonCategories: ['fundamentals', 'special-mates', 'tactics'],
    lessonIds: ['lesson-fund-castle', 'lesson-mate-scholars', 'lesson-tac-pin'],
    tacticIds: ['tp-01-hanging-piece', 'tp-07-removing-defender', 'tp-10-trapped-piece'],
    basicIds: ['checkmate-draws', 'castling'],
    accentColor: '#34D399',
  },
  openings: {
    id: 'openings',
    label: 'Openings & Principles',
    shortLabel: 'Openings',
    description: 'Central control, rapid development, king safety, and sharp opening tactics.',
    lessonCategories: ['fundamentals', 'gambits'],
    lessonIds: ['lesson-fund-center', 'lesson-fund-castle', 'lesson-gambit-fried-liver', 'lesson-gambit-alien'],
    tacticIds: ['tp-02-fork', 'tp-05-discovered-attack'],
    basicIds: ['pawn', 'castling'],
    accentColor: '#A78BFA',
  },
  endgames: {
    id: 'endgames',
    label: 'Endgames & Promotion',
    shortLabel: 'Endgames',
    description: 'Passed pawn races, active king opposition, rook endgames, and stalemate avoidance.',
    lessonCategories: ['endgames'],
    lessonIds: ['lesson-endgame-promote', 'lesson-endgame-opposition'],
    tacticIds: ['tp-14-zugzwang', 'tp-04-skewer'],
    basicIds: ['promotion', 'king', 'checkmate-draws'],
    accentColor: '#FB923C',
  },
};

export const ALL_QUIZ_DOMAINS: QuizSkillDomain[] = [
  'rules',
  'mates',
  'tactics',
  'defense',
  'openings',
  'endgames',
];

export const QUIZ_GOAL_OPTIONS: Array<{
  id: QuizGoalId;
  code: number;
  label: string;
  subtitle: string;
  boostDomains: QuizSkillDomain[];
}> = [
  {
    id: 'basics',
    code: 1,
    label: 'Stop Blundering & Master Basics',
    subtitle: 'Safe pieces, king shelter, and special rules',
    boostDomains: ['rules', 'defense'],
  },
  {
    id: 'tactics',
    code: 2,
    label: 'Spot Tactics & Win Material',
    subtitle: 'Forks, pins, skewers, and sharp calculation',
    boostDomains: ['tactics', 'mates'],
  },
  {
    id: 'openings',
    code: 3,
    label: 'Build Confident Openings',
    subtitle: 'Control the center, develop fast, punish mistakes',
    boostDomains: ['openings', 'defense'],
  },
  {
    id: 'endgames',
    code: 4,
    label: 'Convert Endgames & Mates',
    subtitle: 'Win close finishes and never miss forced mate',
    boostDomains: ['endgames', 'mates'],
  },
];

export interface SelfCheckResponse {
  experienceLevel: SelfExperienceLevel;
  goal: QuizGoalId;
  domainConfidence: Record<QuizSkillDomain, SelfConfidence>;
  familiarConcepts: string[];
  unsureNote?: string;
}

export interface QuizQuestionOutcome {
  questionId: string;
  title: string;
  domain: QuizSkillDomain;
  difficultyElo: number;
  isBasicMovement?: boolean;
  score: number; // 1.0 first try clean, 0.2 retry, 0.1 after hint, 0.0 missed/skipped
  usedHint: boolean;
  wrongAttempts: number;
  ratingBefore: number;
  ratingAfter: number;
}

export interface QuizResultSummary {
  calibratedElo: number;
  boardElo: number;
  confidenceMargin: number;
  derivedTier: ExperienceTier;
  questionsAnswered: number;
  firstTrySolved: number;
  assistedSolved: number;
  missedCount: number;
  domainScores: Record<QuizSkillDomain, number>; // 0..100
  domainCounts: Record<QuizSkillDomain, number>;
  selfCheck: SelfCheckResponse;
  masteryPatch: Record<string, number>;
  outcomes: QuizQuestionOutcome[];
  completedAt: string;
}

const QUIZ_DETAIL_STORAGE_PREFIX = 'chesseon_quiz_detail_v1_';

export function eloToExperienceTier(elo: number): ExperienceTier {
  if (elo <= 550) return 'beginner';
  if (elo <= 1050) return 'club';
  if (elo <= 1500) return 'advanced';
  return 'master';
}

export function encodeEloToPct(elo: number): number {
  const clamped = Math.max(100, Math.min(2000, Math.round(elo)));
  return Math.max(0, Math.min(100, Math.round(((clamped - 100) / 1900) * 100)));
}

export function decodePctToElo(pct: number): number {
  const clamped = Math.max(0, Math.min(100, pct));
  return Math.round(100 + (clamped / 100) * 1900);
}

export function confidenceToPct(c: SelfConfidence): number {
  if (c === 'confident') return 100;
  if (c === 'learning') return 50;
  return 0;
}

export function pctToConfidence(p: number | undefined): SelfConfidence | null {
  if (p === undefined || !Number.isFinite(p)) return null;
  if (p >= 75) return 'confident';
  if (p >= 25) return 'learning';
  return 'unsure';
}

export function goalToCode(goal: QuizGoalId): number {
  return QUIZ_GOAL_OPTIONS.find((g) => g.id === goal)?.code ?? 2;
}

export function codeToGoal(code: number | undefined): QuizGoalId {
  return QUIZ_GOAL_OPTIONS.find((g) => g.code === code)?.id ?? 'tactics';
}

export function buildQuizMasteryPatch(summary: {
  calibratedElo: number;
  questionsAnswered: number;
  domainScores: Record<QuizSkillDomain, number>;
  selfCheck: SelfCheckResponse;
}): Record<string, number> {
  const patch: Record<string, number> = {
    quiz_done: 100,
    quiz_elo_pct: encodeEloToPct(summary.calibratedElo),
    quiz_goal: goalToCode(summary.selfCheck.goal),
    quiz_q_count: Math.max(0, Math.min(100, Math.round(summary.questionsAnswered))),
    quiz_exp:
      summary.selfCheck.experienceLevel === 'new'
        ? 10
        : summary.selfCheck.experienceLevel === 'casual'
          ? 40
          : summary.selfCheck.experienceLevel === 'club'
            ? 70
            : 100,
  };
  for (const domain of ALL_QUIZ_DOMAINS) {
    patch[`quiz_${domain}`] = Math.max(0, Math.min(100, Math.round(summary.domainScores[domain])));
    patch[`quiz_self_${domain}`] = confidenceToPct(summary.selfCheck.domainConfidence[domain]);
  }
  return patch;
}

/**
 * Logistic Elo update with realistic K-factor for live per-question feedback.
 * Final and live displayed ratings use computeCalibratedBoardElo (MLE) so one
 * lucky guess or retry can never launch a beginner to 1600.
 */
export function computeAdaptiveEloStep(
  currentElo: number,
  questionElo: number,
  score: number,
  questionIndex: number,
): number {
  const expected = 1 / (1 + Math.pow(10, (questionElo - currentElo) / 360));
  const k = Math.max(36, Math.round(115 - questionIndex * 4));
  const next = currentElo + k * (score - expected);
  return Math.max(100, Math.min(1800, Math.round(next)));
}

/**
 * Computes an accurate Chess.com-calibrated Rapid Elo using regularized
 * maximum-likelihood estimation plus beginner realism guardrails:
 * - Struggling on piece movement / easy (<280) questions keeps Elo at 100–240.
 * - Knowing piece moves & free captures without tactics/mates lands around 180–360.
 * - Players must cleanly solve 700–1320+ puzzles first-try to break 800–1300+.
 */
export function computeCalibratedBoardElo(
  outcomes: Array<{difficultyElo: number; score: number}>,
  priorMean = 280,
  priorStd = 460,
): number {
  if (outcomes.length === 0) return 320;

  let bestR = priorMean;
  let bestLogPost = -Infinity;

  for (let r = 100; r <= 1780; r += 10) {
    // Gaussian prior keeps early estimates realistic without capping strong players
    const z = (r - priorMean) / priorStd;
    let logPost = -0.5 * z * z;

    for (const o of outcomes) {
      // Logistic win probability (scale 260) cleanly separates every 100-Elo band
      const p = 1 / (1 + Math.pow(10, (o.difficultyElo - r) / 260));
      const clampedP = Math.max(1e-6, Math.min(1 - 1e-6, p));
      const s = Math.max(0, Math.min(1, o.score));
      logPost += s * Math.log(clampedP) + (1 - s) * Math.log(1 - clampedP);
    }

    if (logPost > bestLogPost) {
      bestLogPost = logPost;
      bestR = r;
    }
  }

  // Strict beginner sanity ceilings so misses on easy questions can never inflate to 1000+
  const cleanSolves = outcomes.filter((o) => o.score >= 0.99);
  const cleanCount = cleanSolves.length;
  const cleanRatio = cleanCount / outcomes.length;
  const easyTotal = outcomes.filter((o) => o.difficultyElo <= 280).length;
  const easyMissed = outcomes.filter((o) => o.difficultyElo <= 280 && o.score < 0.99).length;
  const hardCleanCount = cleanSolves.filter((o) => o.difficultyElo >= 700).length;
  const highestCleanElo =
    cleanCount > 0 ? Math.max(...cleanSolves.map((o) => o.difficultyElo)) : 100;

  let capped = bestR;
  if (cleanCount === 0) {
    capped = Math.min(capped, 110);
  }
  if (outcomes.length >= 6 && hardCleanCount === 0) {
    capped = Math.min(capped, Math.max(120, Math.round(highestCleanElo * 1.05 + 60)));
  }
  if (easyTotal >= 3 && easyMissed >= 2) {
    capped = Math.min(capped, easyMissed >= 4 ? 210 : 320);
  }
  if (outcomes.length >= 8 && cleanRatio < 0.45) {
    capped = Math.min(capped, 350);
  }
  if (outcomes.length >= 12 && hardCleanCount <= 1 && cleanRatio < 0.65) {
    capped = Math.min(capped, 680);
  }

  return Math.max(100, Math.min(1800, Math.round(capped)));
}

/**
 * Blends proven board Elo (90%) with honest self-reported experience (10%),
 * strictly capped at ±60 Elo so self-assessment can never fake mastery.
 */
export function blendBoardAndSelfElo(
  boardElo: number,
  experienceLevel: SelfExperienceLevel,
): number {
  const anchorByExp: Record<SelfExperienceLevel, number> = {
    new: 180,
    casual: 420,
    club: 880,
    experienced: 1320,
  };
  const anchor = anchorByExp[experienceLevel];
  const rawShift = Math.round((anchor - boardElo) * 0.1);
  const clampedShift = Math.max(-60, Math.min(60, rawShift));
  return Math.max(100, Math.min(1800, Math.round(boardElo + clampedShift)));
}

export function getPlacementRankLabel(elo: number): {
  title: string;
  band: string;
  note: string;
} {
  if (elo >= 1450) {
    return {
      title: 'Advanced Tactician',
      band: '1450+ Elo',
      note: 'Deep tactical calculation, solid defense, and strong conversion in forcing positions.',
    };
  }
  if (elo >= 1150) {
    return {
      title: 'Strong Club Player',
      band: '1150–1449 Elo',
      note: 'Strong vision across combinations, mating nets, and opening traps. Ready for tough bots & endgames.',
    };
  }
  if (elo >= 800) {
    return {
      title: 'Intermediate Player',
      band: '800–1149 Elo',
      note: 'Solid grasp of tactics and principles. Tightening blunder-checks and endgames will boost your rating fast.',
    };
  }
  if (elo >= 400) {
    return {
      title: 'Developing Player',
      band: '400–799 Elo',
      note: 'You know the basics and spot core attacks. Focused pattern drills and king safety lessons will jump you up fast.',
    };
  }
  return {
    title: 'Fresh Starter',
    band: '100–399 Elo',
    note: 'Matches real beginner online play (100–399). Fundamentals, hanging-piece scans, and 1-move mates will level you up fast!',
  };
}

export function saveQuizDetailLocal(uid: string | undefined, summary: QuizResultSummary): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(`${QUIZ_DETAIL_STORAGE_PREFIX}${uid}`, JSON.stringify(summary));
  } catch {
    // ignore storage quota errors
  }
}

export function loadQuizDetailLocal(uid: string | undefined): QuizResultSummary | null {
  if (!uid) return null;
  try {
    const raw = window.localStorage.getItem(`${QUIZ_DETAIL_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizResultSummary;
    if (!parsed || typeof parsed.calibratedElo !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface DomainAssessmentRow {
  domain: QuizSkillDomain;
  label: string;
  shortLabel: string;
  quizScore: number; // 0..100
  selfConfidence: SelfConfidence;
  accentColor: string;
  status: 'gap' | 'needs-work' | 'growing' | 'strong' | 'hidden-strength';
  statusLabel: string;
  priorityWeight: number;
}

export interface RecommendedLessonItem {
  lesson: ChessLesson;
  lessonIndex: number;
  domain: QuizSkillDomain;
  reason: string;
  priority: number;
  completed: boolean;
}

export interface PersonalizedLessonPlan {
  hasQuiz: boolean;
  calibratedElo: number;
  questionsTaken: number;
  goal: QuizGoalId;
  goalLabel: string;
  experienceLevel: SelfExperienceLevel;
  domainRows: DomainAssessmentRow[];
  focusDomains: DomainAssessmentRow[];
  recommendedLessons: RecommendedLessonItem[];
  recommendedTactics: TacticPatternLesson[];
  recommendedBasics: string[];
  showBasicsFirst: boolean;
  headline: string;
  summary: string;
}

export function hasQuizProfile(masteryMap: Record<string, number>): boolean {
  return (masteryMap.quiz_done ?? 0) >= 50;
}

export function buildPersonalizedLessonPlan(
  masteryMap: Record<string, number>,
  completedLessons: string[],
  learnedTactics: string[] = [],
  fallbackElo = 600,
): PersonalizedLessonPlan {
  const hasQuiz = hasQuizProfile(masteryMap);
  const calibratedElo = hasQuiz
    ? decodePctToElo(masteryMap.quiz_elo_pct ?? encodeEloToPct(fallbackElo))
    : fallbackElo;
  const questionsTaken = masteryMap.quiz_q_count ?? 40;
  const goal = codeToGoal(masteryMap.quiz_goal);
  const goalMeta = QUIZ_GOAL_OPTIONS.find((g) => g.id === goal) ?? QUIZ_GOAL_OPTIONS[1];

  const expCode = masteryMap.quiz_exp ?? 40;
  const experienceLevel: SelfExperienceLevel =
    expCode <= 20 ? 'new' : expCode <= 55 ? 'casual' : expCode <= 85 ? 'club' : 'experienced';

  const domainRows: DomainAssessmentRow[] = ALL_QUIZ_DOMAINS.map((domain) => {
    const meta = QUIZ_DOMAIN_META[domain];
    const quizScore = hasQuiz
      ? Math.max(0, Math.min(100, Math.round(masteryMap[`quiz_${domain}`] ?? 50)))
      : 50;
    const selfConfidence: SelfConfidence =
      pctToConfidence(masteryMap[`quiz_self_${domain}`]) ?? 'learning';
    const selfPct = confidenceToPct(selfConfidence);

    let status: DomainAssessmentRow['status'] = 'growing';
    let statusLabel = 'Building';
    if (selfPct >= 75 && quizScore < 55) {
      status = 'gap';
      statusLabel = 'Blind Spot';
    } else if (quizScore < 45) {
      status = 'needs-work';
      statusLabel = 'Priority Focus';
    } else if (selfPct <= 25 && quizScore >= 72) {
      status = 'hidden-strength';
      statusLabel = 'Stronger Than Expected';
    } else if (quizScore >= 75) {
      status = 'strong';
      statusLabel = 'Strong';
    }

    const goalBoost = goalMeta.boostDomains.includes(domain) ? 18 : 0;
    const gapBoost = status === 'gap' ? 24 : 0;
    const unsurePenalty = selfConfidence === 'unsure' && quizScore < 75 ? 12 : 0;
    const priorityWeight = (100 - quizScore) + goalBoost + gapBoost + unsurePenalty;

    return {
      domain,
      label: meta.label,
      shortLabel: meta.shortLabel,
      quizScore,
      selfConfidence,
      accentColor: meta.accentColor,
      status,
      statusLabel,
      priorityWeight,
    };
  });

  const sortedDomains = [...domainRows].sort((a, b) => b.priorityWeight - a.priorityWeight);
  const focusDomains = sortedDomains.slice(0, 3);

  // Rank CHESS_LESSONS using domain priority, goal alignment, and completion status
  const lessonDomainMap = new Map<string, {domain: QuizSkillDomain; score: number; reason: string}>();
  for (const row of sortedDomains) {
    const meta = QUIZ_DOMAIN_META[row.domain];
    for (const lid of meta.lessonIds) {
      const existing = lessonDomainMap.get(lid);
      let reason = '';
      if (row.status === 'gap') {
        reason = `You marked ${meta.shortLabel} confident, but missed quiz puzzles here`;
      } else if (row.status === 'needs-work') {
        reason = `Weakest quiz area (${row.quizScore}%) — start here for quick gains`;
      } else if (goalMeta.boostDomains.includes(row.domain)) {
        reason = `Matches your goal: ${goalMeta.label}`;
      } else if (row.selfConfidence === 'unsure') {
        reason = `You asked to build confidence in ${meta.shortLabel}`;
      } else {
        reason = `Reinforces ${meta.label} (${row.quizScore}% quiz accuracy)`;
      }
      if (!existing || row.priorityWeight > existing.score) {
        lessonDomainMap.set(lid, {domain: row.domain, score: row.priorityWeight, reason});
      }
    }
  }

  const recommendedLessons: RecommendedLessonItem[] = CHESS_LESSONS.map((lesson, idx) => {
    const match = lessonDomainMap.get(lesson.id);
    const done = completedLessons.includes(lesson.id);
    const domain: QuizSkillDomain = match?.domain ?? (
      lesson.category === 'fundamentals'
        ? 'rules'
        : lesson.category === 'special-mates'
          ? 'mates'
          : lesson.category === 'tactics'
            ? 'tactics'
            : lesson.category === 'gambits'
              ? 'openings'
              : 'endgames'
    );
    const levelFit =
      (calibratedElo < 650 && lesson.level === 'Beginner') ||
      (calibratedElo >= 650 && calibratedElo < 1250 && lesson.level === 'Intermediate') ||
      (calibratedElo >= 1250 && lesson.level === 'Advanced')
        ? 10
        : 0;
    const priority = (match?.score ?? 40) + levelFit - (done ? 500 : 0);
    return {
      lesson,
      lessonIndex: idx,
      domain,
      reason: match?.reason ?? `Next step in ${lesson.rowTitle}`,
      priority,
      completed: done,
    };
  })
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 6);

  // Recommend 4 tactical patterns from the top focus domains (unlearned first)
  const tacticPool: TacticPatternLesson[] = [];
  const seenTactics = new Set<string>();
  for (const row of sortedDomains) {
    for (const tid of QUIZ_DOMAIN_META[row.domain].tacticIds) {
      if (seenTactics.has(tid)) continue;
      const found = TACTIC_PATTERNS_20.find((t) => t.id === tid);
      if (!found) continue;
      seenTactics.add(tid);
      tacticPool.push(found);
    }
  }
  const recommendedTactics = tacticPool
    .sort((a, b) => {
      const aDone = learnedTactics.includes(a.id) ? 1 : 0;
      const bDone = learnedTactics.includes(b.id) ? 1 : 0;
      return aDone - bDone;
    })
    .slice(0, 4);

  const rulesRow = domainRows.find((d) => d.domain === 'rules');
  const defenseRow = domainRows.find((d) => d.domain === 'defense');
  const showBasicsFirst =
    hasQuiz &&
    ((rulesRow?.quizScore ?? 100) < 60 ||
      rulesRow?.selfConfidence === 'unsure' ||
      experienceLevel === 'new');

  const recommendedBasics = Array.from(
    new Set(
      focusDomains.flatMap((d) => QUIZ_DOMAIN_META[d.domain].basicIds).concat(
        (defenseRow?.quizScore ?? 100) < 60 ? ['checkmate-draws', 'castling'] : [],
      ),
    ),
  ).slice(0, 4);

  const topFocus = focusDomains[0];
  const gapCount = domainRows.filter((d) => d.status === 'gap').length;
  const headline = hasQuiz
    ? gapCount > 0
      ? `Focus on ${topFocus.label} (+${gapCount} blind spot${gapCount > 1 ? 's' : ''})`
      : `Your #1 Focus: ${topFocus.label}`
    : 'Take the 40-Puzzle Skill Check to Personalize Lessons';
  const summary = hasQuiz
    ? `Calibrated at ${calibratedElo} Elo across ${questionsTaken} adaptive board puzzles and your self-check. Lessons below are reordered to fix your biggest gaps first while matching your goal: ${goalMeta.label}.`
    : 'Complete the adaptive 40-puzzle diagnostic and quick self-check so your Lessons path reorders automatically around what you truly need next.';

  return {
    hasQuiz,
    calibratedElo,
    questionsTaken,
    goal,
    goalLabel: goalMeta.label,
    experienceLevel,
    domainRows,
    focusDomains,
    recommendedLessons,
    recommendedTactics,
    recommendedBasics,
    showBasicsFirst,
    headline,
    summary,
  };
}
