import {dispatchAppNotification, type PostNotifChannel} from './notifications';

export type AppNoticeKind =
  | 'win'
  | 'correct'
  | 'achievement'
  | 'country'
  | 'streak'
  | 'warning'
  | 'error'
  | 'info';

export interface AppNotice {
  id: string;
  kind: AppNoticeKind;
  title: string;
  subtitle: string;
  timestamp: number;
  read?: boolean;
  flag?: string;
  achievementId?: string;
  actionLabel?: string;
  actionType?: 'equip' | 'passports' | 'analysis' | 'puzzles';
}

export interface NotifyAppInput {
  kind: AppNoticeKind;
  title: string;
  subtitle?: string;
  flag?: string;
  achievementId?: string;
  actionLabel?: string;
  actionType?: AppNotice['actionType'];
  push?: boolean;
  channel?: PostNotifChannel;
  url?: string;
  dedupeKey?: string;
}

const HISTORY_KEY = 'chesseon_notif_history_v1';
const MAX_HISTORY = 40;
const DEDUPE_MS = 1400;

type Listener = (notice: AppNotice) => void;
const listeners = new Set<Listener>();
const recentKeys = new Map<string, number>();

export function loadNoticeHistory(): AppNotice[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed.slice(0, MAX_HISTORY) as AppNotice[]) : [];
  } catch {
    return [];
  }
}

export function saveNoticeHistory(list: AppNotice[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeAppNotices(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function inferChannel(input: NotifyAppInput): PostNotifChannel | undefined {
  if (input.channel) return input.channel;
  if (input.kind === 'win' || input.kind === 'achievement') return 'wins';
  if (input.kind === 'country') return 'passports';
  if (input.kind === 'streak') return 'streak';
  if (input.actionType === 'puzzles') return 'puzzles';
  return undefined;
}

/**
 * Broadcasts a top-center celebratory popup & records it in the global Notification Center.
 * Safe to call from any module in the app without prop drilling.
 */
export function notifyApp(input: NotifyAppInput): void {
  const now = Date.now();
  const dedupeKey = input.dedupeKey ?? `${input.kind}:${input.title}:${input.subtitle ?? ''}`;
  const prev = recentKeys.get(dedupeKey);
  if (prev && now - prev < DEDUPE_MS) return;
  recentKeys.set(dedupeKey, now);

  // Prune old dedupe entries occasionally
  if (recentKeys.size > 60) {
    for (const [k, ts] of recentKeys.entries()) {
      if (now - ts > DEDUPE_MS * 4) recentKeys.delete(k);
    }
  }

  const notice: AppNotice = {
    id: `n-${now}-${Math.random().toString(36).slice(2, 7)}`,
    kind: input.kind,
    title: input.title,
    subtitle: input.subtitle ?? '',
    timestamp: now,
    read: false,
    ...(input.flag ? {flag: input.flag} : {}),
    ...(input.achievementId ? {achievementId: input.achievementId} : {}),
    ...(input.actionLabel ? {actionLabel: input.actionLabel} : {}),
    ...(input.actionType ? {actionType: input.actionType} : {}),
  };

  for (const fn of listeners) {
    fn(notice);
  }

  if (input.push) {
    const channel = inferChannel(input);
    const defaultUrl =
      input.actionType === 'puzzles'
        ? '/?tab=puzzles'
        : input.actionType === 'passports'
          ? '/?tab=community'
          : input.actionType === 'analysis'
            ? '/?tab=analysis'
            : '/?tab=home';
    void dispatchAppNotification({
      title: notice.title,
      body: notice.subtitle || 'Open ChessEon to view your progress.',
      tag: notice.kind,
      channel,
      url: input.url ?? defaultUrl,
    });
  }
}

export function formatRelativeTime(timestamp: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (sec < 10) return 'just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}
