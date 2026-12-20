const PUSH_PREF_KEY = 'chesseon_push_enabled_v1';
const POST_PREFS_KEY = 'chesseon_post_notif_prefs_v1';
const LAST_DAILY_REMINDER_KEY = 'chesseon_last_daily_notif_date_v1';

export type PushPermissionState = NotificationPermission | 'unsupported';

export type PostNotifChannel =
  | 'wins'
  | 'puzzles'
  | 'streak'
  | 'lessons'
  | 'passports'
  | 'reading';

export interface PostNotifPrefs {
  enabled: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:MM (24h local time)
  channels: Record<PostNotifChannel, boolean>;
}

export const DEFAULT_POST_NOTIF_PREFS: PostNotifPrefs = {
  enabled: true,
  dailyReminderEnabled: true,
  dailyReminderTime: '18:00',
  channels: {
    wins: true,
    puzzles: true,
    streak: true,
    lessons: true,
    passports: true,
    reading: true,
  },
};

export const POST_NOTIF_CHANNEL_META: Array<{
  id: PostNotifChannel;
  label: string;
  desc: string;
  sampleTitle: string;
  sampleBody: string;
  url: string;
}> = [
  {
    id: 'puzzles',
    label: 'Daily Puzzle',
    desc: 'Fresh tactic alerts & Rush milestones',
    sampleTitle: 'Daily Puzzle Ready',
    sampleBody: 'A new ChessEon tactical puzzle is waiting — keep your streak alive!',
    url: '/?tab=puzzles',
  },
  {
    id: 'streak',
    label: 'Streak Guard',
    desc: 'Gentle daily reminder before your streak resets',
    sampleTitle: 'Keep Your Streak Alive',
    sampleBody: 'One quick game, puzzle, or lesson today protects your ChessEon streak.',
    url: '/?tab=home',
  },
  {
    id: 'wins',
    label: 'Wins & Matches',
    desc: 'Victory celebrations, online results & ratings',
    sampleTitle: 'Victory in the Arena!',
    sampleBody: 'Check your accuracy, move badges, and updated Elo in Game Review.',
    url: '/?tab=analysis',
  },
  {
    id: 'lessons',
    label: 'Study Plan',
    desc: 'Personalized lesson & quiz focus nudges',
    sampleTitle: 'Next Personalized Lesson Ready',
    sampleBody: 'Jump into your top recommended lesson tailored to your skill check.',
    url: '/?tab=lessons',
  },
  {
    id: 'passports',
    label: 'Passport Stamps',
    desc: 'New nations stamped & global bot milestones',
    sampleTitle: 'World Passport Updated',
    sampleBody: 'Challenge a rival from a new nation to earn your next stamp!',
    url: '/?tab=community',
  },
  {
    id: 'reading',
    label: 'Daily Reading',
    desc: 'Daily reflection & free chess book reminders',
    sampleTitle: 'Daily Reading Ready',
    sampleBody: 'Take a calm two-minute read tailored to your worldview.',
    url: '/?tab=reading',
  },
];

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): PushPermissionState {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export function loadPushEnabled(): boolean {
  try {
    const raw = localStorage.getItem(PUSH_PREF_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function savePushEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PUSH_PREF_KEY, String(enabled));
    const current = loadPostNotifPrefs();
    localStorage.setItem(POST_PREFS_KEY, JSON.stringify({...current, enabled}));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPostNotifPrefs(): PostNotifPrefs {
  try {
    const raw = localStorage.getItem(POST_PREFS_KEY);
    const legacyEnabled = loadPushEnabled();
    if (!raw) {
      return {...DEFAULT_POST_NOTIF_PREFS, enabled: legacyEnabled};
    }
    const parsed = JSON.parse(raw) as Partial<PostNotifPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : legacyEnabled,
      dailyReminderEnabled:
        typeof parsed.dailyReminderEnabled === 'boolean'
          ? parsed.dailyReminderEnabled
          : DEFAULT_POST_NOTIF_PREFS.dailyReminderEnabled,
      dailyReminderTime:
        typeof parsed.dailyReminderTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.dailyReminderTime)
          ? parsed.dailyReminderTime
          : DEFAULT_POST_NOTIF_PREFS.dailyReminderTime,
      channels: {
        ...DEFAULT_POST_NOTIF_PREFS.channels,
        ...(parsed.channels ?? {}),
      },
    };
  } catch {
    return DEFAULT_POST_NOTIF_PREFS;
  }
}

export function savePostNotifPrefs(prefs: PostNotifPrefs): void {
  try {
    localStorage.setItem(POST_PREFS_KEY, JSON.stringify(prefs));
    localStorage.setItem(PUSH_PREF_KEY, String(prefs.enabled));
  } catch {
    // Ignore storage quota errors
  }
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'granted') {
    savePushEnabled(true);
    return 'granted';
  }
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      savePushEnabled(true);
    }
    return perm;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchAppNotification(payload: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  channel?: PostNotifChannel;
  bypassChannelCheck?: boolean;
}): Promise<boolean> {
  if (!isPushSupported()) return false;
  const prefs = loadPostNotifPrefs();
  if (!prefs.enabled) return false;
  if (payload.channel && !payload.bypassChannelCheck && !prefs.channels[payload.channel]) {
    return false;
  }
  if (Notification.permission !== 'granted') return false;

  const targetUrl = payload.url ?? '/';
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, {
          body: payload.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: payload.tag ?? payload.channel ?? 'chesseon-alert',
          data: {url: targetUrl},
        });
        return true;
      }
    }
    const n = new Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      tag: payload.tag ?? payload.channel ?? 'chesseon-alert',
      data: {url: targetUrl},
    });
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      if (targetUrl && targetUrl !== '/') {
        window.location.assign(targetUrl);
      }
      n.close();
    };
    return true;
  } catch {
    // Browser/iframe blocked direct Notification construction; caller also shows top bar toast
    return false;
  }
}

function getTodayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

/**
 * Fires at most one scheduled daily post notification per calendar day once the user's
 * chosen local reminder time has arrived. Safe to invoke on mount & every 60s.
 */
export function maybeFireScheduledDailyReminder(
  streakDays: number,
  onInApp?: (title: string, body: string) => void,
): boolean {
  const prefs = loadPostNotifPrefs();
  if (!prefs.enabled || !prefs.dailyReminderEnabled) return false;

  const now = new Date();
  const today = getTodayKey(now);
  try {
    if (localStorage.getItem(LAST_DAILY_REMINDER_KEY) === today) return false;
  } catch {
    return false;
  }

  const [hh, mm] = prefs.dailyReminderTime.split(':').map((v) => Number(v) || 0);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const targetMins = hh * 60 + mm;
  if (currentMins < targetMins) return false;

  const channel: PostNotifChannel = prefs.channels.puzzles
    ? 'puzzles'
    : prefs.channels.streak
      ? 'streak'
      : 'lessons';
  if (!prefs.channels[channel]) return false;

  const title =
    channel === 'puzzles'
      ? `Daily Chess Puzzle Ready`
      : channel === 'streak'
        ? `Protect Your ${streakDays}-Day Streak`
        : `Daily Study Plan Ready`;
  const body =
    channel === 'puzzles'
      ? `Solve today's ChessEon puzzle to keep your ${streakDays}-day streak going!`
      : `One quick puzzle, match, or lesson today keeps your momentum strong.`;
  const url = channel === 'puzzles' ? '/?tab=puzzles' : channel === 'lessons' ? '/?tab=lessons' : '/?tab=home';

  try {
    localStorage.setItem(LAST_DAILY_REMINDER_KEY, today);
  } catch {
    // ignore
  }

  onInApp?.(title, body);
  void dispatchAppNotification({
    title,
    body,
    tag: 'chesseon-daily-reminder',
    channel,
    url,
  });
  return true;
}
