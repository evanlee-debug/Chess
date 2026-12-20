import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {orderBy} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../firebase';
import type {
  ArchivedGame,
  BotPersonality,
  BotProfile,
  ChessSettings,
  ExperienceTier,
  GambitLine,
  PlayerRatings,
  UserAccountProfile,
  VariantType,
} from '../types/chess';
import type {LeaderboardEntryDto} from './accountService';

const clampInt = (n: unknown, min: number, max: number, def: number): number => {
  const num = Number(n);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, Math.round(num))) : def;
};

const safeId = (raw: unknown, fallbackPrefix = 'item'): string => {
  const clean = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 64);
  return clean || `${fallbackPrefix}-${Date.now()}`;
};

const safeUsername = (raw: unknown): string => {
  const cleaned = String(raw ?? 'Player')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : `${cleaned}___`.slice(0, 3);
};

function sanitizeRatingsForCloud(raw: Partial<PlayerRatings> | undefined): PlayerRatings {
  return {
    bullet: clampInt(raw?.bullet, 100, 4000, 1180),
    blitz: clampInt(raw?.blitz, 100, 4000, 1200),
    rapid: clampInt(raw?.rapid, 100, 4000, 1250),
    puzzle: clampInt(raw?.puzzle, 100, 4500, 1200),
    puzzleRushHigh: clampInt(raw?.puzzleRushHigh, 0, 500, 0),
    streakDays: clampInt(raw?.streakDays, 0, 100000, 1),
    wins: clampInt(raw?.wins, 0, 1000000, 0),
    draws: clampInt(raw?.draws, 0, 1000000, 0),
    losses: clampInt(raw?.losses, 0, 1000000, 0),
  };
}

function sanitizeSettingsForCloud(raw: ChessSettings): Record<string, unknown> {
  const volNum = Number(raw.soundVolume ?? 0.7);
  const vol = Number.isFinite(volNum) ? Math.max(0, Math.min(1, volNum)) : 0.7;
  const maxTime = Number(raw.analysisMaxTimeMs ?? 2000);
  const safePlayAs =
    raw.playAs === 'w' || raw.playAs === 'b' || raw.playAs === 'random' ? raw.playAs : 'w';

  return {
    religion: String(raw.religion ?? 'secular').slice(0, 24),
    uiTheme: String(raw.uiTheme ?? 'eon-gold').slice(0, 32),
    boardTheme: String(raw.boardTheme ?? 'obsidian-gold').slice(0, 32),
    pieceStyle: String(raw.pieceStyle ?? 'angelic').slice(0, 32),
    legalMoveDots: raw.legalMoveDots !== false,
    liveEvalBar: Boolean(raw.liveEvalBar),
    coordinates: raw.coordinates !== false,
    premoves: raw.premoves !== false,
    autoQueen: Boolean(raw.autoQueen),
    rightClickDraw: raw.rightClickDraw !== false,
    handDrawHintLines: raw.handDrawHintLines !== false,
    soundEnabled: raw.soundEnabled !== false,
    soundVolume: vol,
    flipped: Boolean(raw.flipped),
    animationSpeed: String(raw.animationSpeed ?? 'normal').slice(0, 16),
    showMoveClassification: raw.showMoveClassification !== false,
    confirmResign: Boolean(raw.confirmResign),
    highlightLastMove: raw.highlightLastMove !== false,
    highlightCheck: raw.highlightCheck !== false,
    hintArrowStyle: String(raw.hintArrowStyle ?? 'chesscom-orange').slice(0, 24),
    editFxPreset: String(raw.editFxPreset ?? 'off').slice(0, 24),
    voiceAutoPlay: raw.voiceAutoPlay !== false,
    showSuggestionArrows: raw.showSuggestionArrows !== false,
    showThreatArrows: raw.showThreatArrows !== false,
    analysisMaxTimeMs: Number.isFinite(maxTime)
      ? Math.max(100, Math.min(30000, Math.round(maxTime)))
      : 2000,
    playAs: safePlayAs,
    vibration: raw.vibration !== false,
    emotes: raw.emotes !== false,
    zenMode: Boolean(raw.zenMode),
  };
}

function sanitizeStringList(arr: unknown, maxLen: number, maxItemLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    const str = String(item ?? '').trim().slice(0, maxItemLen);
    if (!str || seen.has(str)) continue;
    seen.add(str);
    out.push(str);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeMasteryMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .slice(0, 180)
    .map(([k, v]) => [String(k).slice(0, 64), clampInt(v, 0, 100, 0)] as const);
  return Object.fromEntries(entries);
}

function sanitizeTier(raw: unknown): ExperienceTier {
  return raw === 'beginner' || raw === 'club' || raw === 'advanced' || raw === 'master'
    ? raw
    : 'club';
}

export interface CloudUserBundle {
  profile: Omit<UserAccountProfile, 'uid'>;
  games: ArchivedGame[];
  customBots: BotProfile[];
  customLines: GambitLine[];
}

/**
 * Loads the authenticated Google user's full cloud save bundle from Firestore.
 * Safe across container rebuilds, redeploys, and multiple devices.
 */
export async function loadUserCloudBundle(): Promise<CloudUserBundle | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return null;

    const data = snap.data() as Record<string, unknown>;

    const [gamesSnap, botsSnap, linesSnap] = await Promise.all([
      getDocs(
        query(collection(db, 'users', user.uid, 'games'), where('uid', '==', user.uid), limit(30)),
      ),
      getDocs(
        query(
          collection(db, 'users', user.uid, 'customBots'),
          where('uid', '==', user.uid),
          limit(30),
        ),
      ),
      getDocs(
        query(
          collection(db, 'users', user.uid, 'customLines'),
          where('uid', '==', user.uid),
          limit(30),
        ),
      ),
    ]);

    const games: ArchivedGame[] = gamesSnap.docs.map((d) => {
      const g = d.data() as Record<string, unknown>;
      return {
        id: String(g.id ?? d.id),
        date: String(g.date ?? ''),
        mode: String(g.mode ?? 'Bot'),
        whiteName: String(g.whiteName ?? 'White'),
        blackName: String(g.blackName ?? 'Black'),
        whiteElo: String(g.whiteElo ?? '1200'),
        blackElo: String(g.blackElo ?? '1200'),
        playerColor: g.playerColor === 'b' ? 'b' : 'w',
        result: g.result === '1-0' || g.result === '0-1' ? g.result : '1/2-1/2',
        reason: String(g.reason ?? 'Game Over'),
        pgn: String(g.pgn ?? ''),
        ...(typeof g.startingFen === 'string' && g.startingFen ? {startingFen: g.startingFen} : {}),
        ...(typeof g.variant === 'string' && g.variant ? {variant: g.variant as VariantType} : {}),
      };
    });

    const customBots: BotProfile[] = botsSnap.docs.map((d) => {
      const b = d.data() as Record<string, unknown>;
      const rawPers = String(b.personality ?? 'positional');
      const personality: BotPersonality =
        rawPers === 'aggressive' ||
        rawPers === 'positional' ||
        rawPers === 'chaotic' ||
        rawPers === 'engine'
          ? rawPers
          : 'positional';
      return {
        id: String(b.id ?? d.id),
        name: String(b.name ?? 'Custom Bot'),
        elo: b.elo === 'Infinity' ? 'Infinity' : Math.max(1, Number(b.elo) || 1200),
        tier: 'Custom',
        avatar: String(b.avatar ?? 'Knight'),
        tagline: String(b.tagline ?? ''),
        personality,
        trashTalk: Array.isArray(b.trashTalk)
          ? b.trashTalk.map((t) => String(t))
          : ['Let us play!'],
        isCustom: true,
      };
    });

    const customLines: GambitLine[] = linesSnap.docs.map((d) => {
      const l = d.data() as Record<string, unknown>;
      return {
        id: String(l.id ?? d.id),
        name: String(l.name ?? 'Custom Line'),
        eco: String(l.eco ?? 'C00'),
        side: l.side === 'b' ? 'b' : 'w',
        style: l.style === 'solid' ? 'solid' : 'aggressive',
        description: String(l.description ?? ''),
        moves: Array.isArray(l.moves)
          ? (l.moves as Array<{san: string; comment: string}>)
          : [],
        isCustom: true,
      };
    });

    return {
      profile: {
        username: safeUsername(data.username),
        displayName: String(data.displayName ?? data.username ?? 'Chess Player').slice(0, 40),
        avatarEmblem: String(data.avatarEmblem ?? 'k').slice(0, 32),
        experienceTier: sanitizeTier(data.experienceTier),
        guildMotto: String(data.guildMotto ?? 'Clarity guides every square.').slice(0, 140),
        ratings: sanitizeRatingsForCloud(data.ratings as Partial<PlayerRatings> | undefined),
        settings: sanitizeSettingsForCloud(
          (data.settings ?? {}) as ChessSettings,
        ) as unknown as ChessSettings,
        completedLessons: sanitizeStringList(data.completedLessons, 100, 64),
        masteryMap: sanitizeMasteryMap(data.masteryMap),
        unlockedAchievements: sanitizeStringList(data.unlockedAchievements, 120, 64),
        equippedBadgeId:
          typeof data.equippedBadgeId === 'string' && data.equippedBadgeId.length > 0
            ? data.equippedBadgeId.slice(0, 64)
            : null,
        botsDefeated: sanitizeStringList(data.botsDefeated, 350, 64),
        stampedCountries: sanitizeStringList(data.stampedCountries, 160, 4),
      },
      games,
      customBots,
      customLines,
    };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    } catch {
      return null;
    }
    return null;
  }
}

/**
 * Atomically ensures /users/{uid} and /users/{uid}/private/info exist for the signed-in Google user.
 */
export async function ensureUserCloudProfile(profile: UserAccountProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) return;

  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) return;

    const batch = writeBatch(db);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');

    batch.set(userRef, {
      uid: user.uid,
      username: safeUsername(profile.username),
      displayName: String(profile.displayName || profile.username || 'Player').slice(0, 40),
      avatarEmblem: String(profile.avatarEmblem || 'k').slice(0, 32),
      experienceTier: sanitizeTier(profile.experienceTier),
      guildMotto: String(profile.guildMotto || 'Clarity guides every square.').slice(0, 140),
      ratings: sanitizeRatingsForCloud(profile.ratings),
      settings: sanitizeSettingsForCloud(profile.settings),
      completedLessons: sanitizeStringList(profile.completedLessons, 100, 64),
      masteryMap: sanitizeMasteryMap(profile.masteryMap),
      unlockedAchievements: sanitizeStringList(profile.unlockedAchievements, 120, 64),
      equippedBadgeId:
        typeof profile.equippedBadgeId === 'string' && profile.equippedBadgeId.length > 0
          ? profile.equippedBadgeId.slice(0, 64)
          : null,
      botsDefeated: sanitizeStringList(profile.botsDefeated, 350, 64),
      stampedCountries: sanitizeStringList(profile.stampedCountries, 160, 4),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privateRef, {
      uid: user.uid,
      email: user.email.slice(0, 160),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    } catch {
      // Non-fatal while offline
    }
  }
}

/**
 * Persists player profile details, settings, ratings, lessons, mastery, achievements,
 * defeated bots, and passport stamps to Firestore so updates/redeploys never lose progress.
 */
export async function saveUserCloudProgress(profile: UserAccountProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await ensureUserCloudProfile(profile);
      return;
    }

    await updateDoc(userRef, {
      username: safeUsername(profile.username),
      displayName: String(profile.displayName || profile.username || 'Player').slice(0, 40),
      avatarEmblem: String(profile.avatarEmblem || 'k').slice(0, 32),
      experienceTier: sanitizeTier(profile.experienceTier),
      guildMotto: String(profile.guildMotto || 'Clarity guides every square.').slice(0, 140),
      settings: sanitizeSettingsForCloud(profile.settings),
      ratings: sanitizeRatingsForCloud(profile.ratings),
      completedLessons: sanitizeStringList(profile.completedLessons, 100, 64),
      masteryMap: sanitizeMasteryMap(profile.masteryMap),
      unlockedAchievements: sanitizeStringList(profile.unlockedAchievements, 120, 64),
      equippedBadgeId:
        typeof profile.equippedBadgeId === 'string' && profile.equippedBadgeId.length > 0
          ? profile.equippedBadgeId.slice(0, 64)
          : null,
      botsDefeated: sanitizeStringList(profile.botsDefeated, 350, 64),
      stampedCountries: sanitizeStringList(profile.stampedCountries, 160, 4),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } catch {
      // Non-fatal background sync failure
    }
  }
}

export async function saveCloudGame(game: ArchivedGame): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const gameId = safeId(game.id, 'game');
  const gameRef = doc(db, 'users', user.uid, 'games', gameId);
  try {
    await setDoc(gameRef, {
      uid: user.uid,
      id: gameId,
      date: String(game.date ?? '').slice(0, 40),
      mode: String(game.mode ?? 'Bot').slice(0, 64),
      whiteName: String(game.whiteName ?? 'White').slice(0, 64),
      blackName: String(game.blackName ?? 'Black').slice(0, 64),
      whiteElo: String(game.whiteElo ?? '1200').slice(0, 20),
      blackElo: String(game.blackElo ?? '1200').slice(0, 20),
      playerColor: game.playerColor === 'b' ? 'b' : 'w',
      result: game.result === '1-0' || game.result === '0-1' ? game.result : '1/2-1/2',
      reason: String(game.reason ?? 'Game Over').slice(0, 80),
      pgn: String(game.pgn ?? '').slice(0, 12000),
      ...(game.startingFen ? {startingFen: String(game.startingFen).slice(0, 128)} : {}),
      ...(game.variant ? {variant: String(game.variant).slice(0, 32)} : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/games/${gameId}`);
    } catch {
      // Non-fatal
    }
  }
}

export async function saveCloudCustomBot(bot: BotProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const botId = safeId(bot.id, 'bot');
  const botRef = doc(db, 'users', user.uid, 'customBots', botId);
  const trash =
    Array.isArray(bot.trashTalk) && bot.trashTalk.length > 0
      ? bot.trashTalk.slice(0, 10).map((t) => String(t).slice(0, 180))
      : ['Let us play!'];
  try {
    const snap = await getDoc(botRef);
    const payload = {
      name: String(bot.name ?? 'Custom Bot').slice(0, 48) || 'Custom Bot',
      elo: String(bot.elo ?? '1200').slice(0, 16),
      tier: 'Custom',
      avatar: String(bot.avatar ?? 'Knight').slice(0, 24),
      tagline: String(bot.tagline ?? '').slice(0, 140),
      personality:
        bot.personality === 'aggressive' ||
        bot.personality === 'positional' ||
        bot.personality === 'chaotic' ||
        bot.personality === 'engine'
          ? bot.personality
          : 'positional',
      trashTalk: trash,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(botRef, payload);
    } else {
      await setDoc(botRef, {
        uid: user.uid,
        id: botId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/customBots/${botId}`);
    } catch {
      // Non-fatal
    }
  }
}

export async function deleteCloudCustomBot(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const botId = safeId(id, 'bot');
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'customBots', botId));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/customBots/${botId}`);
    } catch {
      // Non-fatal
    }
  }
}

export async function saveCloudCustomLine(line: GambitLine): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const lineId = safeId(line.id, 'line');
  const lineRef = doc(db, 'users', user.uid, 'customLines', lineId);
  const moves =
    Array.isArray(line.moves) && line.moves.length > 0
      ? line.moves.slice(0, 30)
      : [{san: 'e4', comment: 'Opening move'}];
  try {
    const snap = await getDoc(lineRef);
    const payload = {
      name: String(line.name ?? 'Custom Line').slice(0, 64) || 'Custom Line',
      eco: String(line.eco ?? 'C00').slice(0, 12),
      side: line.side === 'b' ? 'b' : 'w',
      style: line.style === 'solid' ? 'solid' : 'aggressive',
      description: String(line.description ?? '').slice(0, 240),
      moves,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(lineRef, payload);
    } else {
      await setDoc(lineRef, {
        uid: user.uid,
        id: lineId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/customLines/${lineId}`);
    } catch {
      // Non-fatal
    }
  }
}

export async function deleteCloudCustomLine(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const lineId = safeId(id, 'line');
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'customLines', lineId));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/customLines/${lineId}`);
    } catch {
      // Non-fatal
    }
  }
}

/**
 * Mirrors non-PII player ratings, equipped badge, and achievement counts to /leaderboards/{uid}
 * when signed into Firebase Auth with a verified email.
 */
export async function syncLeaderboardToFirestore(profile: UserAccountProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const docRef = doc(db, 'leaderboards', user.uid);
  const payload = {
    uid: user.uid,
    username: safeUsername(profile.username),
    displayName: String(profile.displayName || profile.username || 'Player').slice(0, 40),
    avatarEmblem: String(profile.avatarEmblem || 'k').slice(0, 32),
    equippedBadgeId:
      typeof profile.equippedBadgeId === 'string' && profile.equippedBadgeId.length > 0
        ? profile.equippedBadgeId.slice(0, 64)
        : null,
    rapid: clampInt(profile.ratings.rapid, 100, 4000, 1200),
    blitz: clampInt(profile.ratings.blitz, 100, 4000, 1200),
    bullet: clampInt(profile.ratings.bullet, 100, 4000, 1180),
    puzzle: clampInt(profile.ratings.puzzle, 100, 4500, 1200),
    wins: clampInt(profile.ratings.wins, 0, 1000000, 0),
    streakDays: clampInt(profile.ratings.streakDays, 0, 100000, 1),
    achievementCount: Array.isArray(profile.unlockedAchievements)
      ? Math.min(120, profile.unlockedAchievements.length)
      : 0,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload, {merge: true});
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `leaderboards/${user.uid}`);
    } catch {
      // Avoid crashing gameplay UI if Firestore quota or rules reject background mirror
    }
  }
}

export async function fetchFirestoreLeaderboard(
  sortBy: 'rapid' | 'blitz' | 'wins' | 'achievementCount' = 'rapid',
): Promise<LeaderboardEntryDto[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];

  try {
    const q = query(collection(db, 'leaderboards'), orderBy(sortBy, 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: String(data.uid ?? d.id),
        username: String(data.username ?? 'Player'),
        displayName: String(data.displayName ?? 'Player'),
        avatarEmblem: String(data.avatarEmblem ?? 'k'),
        equippedBadgeId: typeof data.equippedBadgeId === 'string' ? data.equippedBadgeId : null,
        rapid: Number(data.rapid ?? 1200),
        blitz: Number(data.blitz ?? 1200),
        bullet: Number(data.bullet ?? 1180),
        puzzle: Number(data.puzzle ?? 1200),
        wins: Number(data.wins ?? 0),
        streakDays: Number(data.streakDays ?? 1),
        achievementCount: Number(data.achievementCount ?? 0),
        isClubSeed: false,
      };
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, 'leaderboards');
    } catch {
      return [];
    }
    return [];
  }
}
