import type {
  ArchivedGame,
  BotProfile,
  ChessSettings,
  ExperienceTier,
  GambitLine,
  PlayerRatings,
  UserAccountProfile,
} from '../types/chess';

export interface AuthSessionResult {
  token: string;
  profile: UserAccountProfile;
  games: ArchivedGame[];
  customBots: BotProfile[];
  customLines: GambitLine[];
}

export interface RegisterAccountInput {
  username: string;
  password: string;
  displayName: string;
  avatarEmblem: string;
  experienceTier: ExperienceTier;
  startingElo?: number;
  guildMotto: string;
  settings: ChessSettings;
  masteryMap?: Record<string, number>;
}

export function sanitizeUsername(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 24);
}

async function apiJson<T>(
  url: string,
  options: RequestInit & {token?: string | null} = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status}).`,
    );
  }
  return data as T;
}

export async function registerWebsiteAccount(
  input: RegisterAccountInput,
): Promise<AuthSessionResult> {
  return apiJson<AuthSessionResult>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function signInWebsiteAccount(
  username: string,
  password: string,
): Promise<AuthSessionResult> {
  return apiJson<AuthSessionResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({username, password}),
  });
}

export async function fetchMySession(token: string): Promise<AuthSessionResult> {
  const data = await apiJson<Omit<AuthSessionResult, 'token'>>('/api/auth/me', {
    method: 'GET',
    token,
  });
  return {
    token,
    ...data,
  };
}

export type ExternalAuthStepResult =
  | ({status: 'authenticated'} & AuthSessionResult)
  | {
      status: 'needs_onboarding';
      provider: 'google';
      suggestedUsername: string;
      suggestedDisplayName: string;
    };

export async function authenticateWithFirebaseToken(payload: {
  idToken: string;
  mode?: 'check' | 'complete';
  username?: string;
  displayName?: string;
  avatarEmblem?: string;
  startingElo?: number;
  guildMotto?: string;
  settings?: ChessSettings;
  cloudSeed?: {
    ratings?: PlayerRatings;
    completedLessons?: string[];
    masteryMap?: Record<string, number>;
    unlockedAchievements?: string[];
    equippedBadgeId?: string | null;
    botsDefeated?: string[];
    stampedCountries?: string[];
    games?: ArchivedGame[];
    customBots?: BotProfile[];
    customLines?: GambitLine[];
  };
}): Promise<ExternalAuthStepResult> {
  return apiJson<ExternalAuthStepResult>('/api/auth/oauth-firebase', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateWebsiteProfileDetails(
  token: string,
  patch: {
    username: string;
    displayName: string;
    avatarEmblem: string;
    experienceTier: ExperienceTier;
    guildMotto: string;
    equippedBadgeId?: string | null;
  },
): Promise<{profile: UserAccountProfile}> {
  return apiJson<{profile: UserAccountProfile}>('/api/account/profile', {
    method: 'PATCH',
    token,
    body: JSON.stringify(patch),
  });
}

export async function syncWebsiteProgress(
  token: string,
  patch: {
    settings?: ChessSettings;
    ratings?: PlayerRatings;
    completedLessons?: string[];
    masteryMap?: Record<string, number>;
    unlockedAchievements?: string[];
    equippedBadgeId?: string | null;
    botsDefeated?: string[];
    stampedCountries?: string[];
  },
): Promise<void> {
  await apiJson('/api/account/progress', {
    method: 'PATCH',
    token,
    body: JSON.stringify(patch),
  });
}

export interface LeaderboardEntryDto {
  uid: string;
  username: string;
  displayName: string;
  avatarEmblem: string;
  equippedBadgeId: string | null;
  rapid: number;
  blitz: number;
  bullet: number;
  puzzle: number;
  wins: number;
  streakDays: number;
  achievementCount: number;
  isClubSeed?: boolean;
}

export async function fetchLeaderboard(
  sortBy: 'rapid' | 'blitz' | 'wins' | 'achievements' = 'rapid',
): Promise<LeaderboardEntryDto[]> {
  const data = await apiJson<{entries: LeaderboardEntryDto[]}>(
    `/api/leaderboard?sort=${encodeURIComponent(sortBy)}`,
  );
  return Array.isArray(data.entries) ? data.entries : [];
}

export interface ChessComBridgeData {
  profile: {
    username: string;
    name: string | null;
    title: string | null;
    avatar: string | null;
    url: string;
    status: string;
    followers: number;
    country: string | null;
  };
  ratings: {
    rapid: number | null;
    blitz: number | null;
    bullet: number | null;
    daily: number | null;
    puzzleRush: number | null;
    tactics: number | null;
  };
  activeGames: Array<{
    url: string;
    fen: string;
    turn: 'w' | 'b';
    white: string;
    black: string;
    moveBy: number;
  }>;
  recentGames: Array<{
    url: string;
    timeClass: string;
    white: string;
    black: string;
    whiteRating: number;
    blackRating: number;
    pgn: string;
    endTime: number;
  }>;
}

export async function fetchChessComPlayer(username: string): Promise<ChessComBridgeData> {
  return apiJson<ChessComBridgeData>(
    `/api/chesscom/player/${encodeURIComponent(username.trim())}`,
  );
}

export interface LichessBridgeData {
  profile: {
    username: string;
    title: string | null;
    url: string;
    online: boolean;
    playing: string | null;
    totalGames: number;
  };
  ratings: {
    rapid: number | null;
    blitz: number | null;
    bullet: number | null;
    atomic: number | null;
    crazyhouse: number | null;
    antichess: number | null;
    kingOfTheHill: number | null;
    threeCheck: number | null;
    horde: number | null;
    racingKings: number | null;
    chess960: number | null;
  };
  recentGames: Array<{
    id: string;
    url: string;
    variant: string;
    speed: string;
    white: string;
    black: string;
    whiteRating: number;
    blackRating: number;
    pgn: string;
    endTime: number;
  }>;
}

export async function fetchLichessPlayer(username: string): Promise<LichessBridgeData> {
  return apiJson<LichessBridgeData>(
    `/api/lichess/player/${encodeURIComponent(username.trim())}`,
  );
}

export async function saveArchivedGameToAccount(
  token: string,
  game: ArchivedGame,
): Promise<void> {
  await apiJson('/api/account/games', {
    method: 'POST',
    token,
    body: JSON.stringify(game),
  });
}

export async function saveCustomBotToAccount(
  token: string,
  bot: BotProfile,
): Promise<void> {
  await apiJson('/api/account/custom-bots', {
    method: 'POST',
    token,
    body: JSON.stringify(bot),
  });
}

export async function deleteCustomBotFromAccount(
  token: string,
  botId: string,
): Promise<void> {
  await apiJson(`/api/account/custom-bots/${encodeURIComponent(botId)}`, {
    method: 'DELETE',
    token,
  });
}

export async function saveCustomLineToAccount(
  token: string,
  line: GambitLine,
): Promise<void> {
  await apiJson('/api/account/custom-lines', {
    method: 'POST',
    token,
    body: JSON.stringify(line),
  });
}

export async function deleteCustomLineFromAccount(
  token: string,
  lineId: string,
): Promise<void> {
  await apiJson(`/api/account/custom-lines/${encodeURIComponent(lineId)}`, {
    method: 'DELETE',
    token,
  });
}
