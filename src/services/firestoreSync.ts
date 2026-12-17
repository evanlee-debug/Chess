import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../firebase';
import type {UserAccountProfile} from '../types/chess';
import type {LeaderboardEntryDto} from './accountService';

/**
 * Mirrors non-PII player ratings, equipped badge, and achievement counts to /leaderboards/{uid}
 * when signed into Firebase Auth with a verified email.
 */
export async function syncLeaderboardToFirestore(profile: UserAccountProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const docRef = doc(db, 'leaderboards', user.uid);
  const clampRating = (n: number, min: number, max: number, def: number) =>
    Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : def;

  const payload = {
    uid: user.uid,
    username: String(profile.username || 'Player').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 24) || 'Player',
    displayName: String(profile.displayName || profile.username || 'Player').slice(0, 40),
    avatarEmblem: String(profile.avatarEmblem || 'k').slice(0, 32),
    equippedBadgeId:
      typeof profile.equippedBadgeId === 'string' && profile.equippedBadgeId.length > 0
        ? profile.equippedBadgeId.slice(0, 64)
        : null,
    rapid: clampRating(profile.ratings.rapid, 100, 4000, 1200),
    blitz: clampRating(profile.ratings.blitz, 100, 4000, 1200),
    bullet: clampRating(profile.ratings.bullet, 100, 4000, 1180),
    puzzle: clampRating(profile.ratings.puzzle, 100, 4500, 1200),
    wins: clampRating(profile.ratings.wins, 0, 1000000, 0),
    streakDays: clampRating(profile.ratings.streakDays, 0, 100000, 1),
    achievementCount: Array.isArray(profile.unlockedAchievements)
      ? Math.min(80, profile.unlockedAchievements.length)
      : 0,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload, {merge: true});
  } catch (err) {
    // Non-fatal mirror when offline; still log structured Firestore error info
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
