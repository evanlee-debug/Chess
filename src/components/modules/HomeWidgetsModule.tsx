import {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  BookOpen,
  Clock,
  Crown,
  Download,
  Eye,
  EyeOff,
  Flame,
  Globe2,
  GraduationCap,
  LayoutGrid,
  Puzzle,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Stamp,
  Swords,
  Trophy,
} from 'lucide-react';
import {ACHIEVEMENTS} from '../../catalog/achievements';
import {buildCountryPassports} from '../../catalog/countryPassports';
import {PUZZLE_BANK} from '../../catalog/puzzles';
import {RELIGION_DAILY_READINGS} from '../../catalog/readingLibrary';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import type {
  ChessSettings,
  NavModule,
  PlayerRatings,
  UserAccountProfile,
} from '../../types/chess';
import {
  formatRelativeTime,
  notifyApp,
  type AppNotice,
} from '../../utils/appNotify';
import {
  dispatchAppNotification,
  getNotificationPermission,
  POST_NOTIF_CHANNEL_META,
  type PostNotifChannel,
  type PostNotifPrefs,
  type PushPermissionState,
} from '../../utils/notifications';
import {
  buildPersonalizedLessonPlan,
} from '../../utils/quizPersonalization';
import {getReligionBrand} from '../../utils/religionBrand';
import {MiniPuzzleBoard} from '../MiniPuzzleBoard';
import {EquippedBadgeTag} from '../EquippedBadgeTag';
import {ChessComNavIcon} from '../ChessComIcons';

type HomeWidgetId =
  | 'post-notifs'
  | 'daily-puzzle'
  | 'ratings'
  | 'study-plan'
  | 'activity'
  | 'passports'
  | 'reading'
  | 'pin-home';

interface HomeWidgetPref {
  id: HomeWidgetId;
  label: string;
  visible: boolean;
}

const HOME_WIDGETS_KEY = 'chesseon_home_widgets_v1';

const DEFAULT_HOME_WIDGETS: HomeWidgetPref[] = [
  {id: 'post-notifs', label: 'Post Notifications', visible: true},
  {id: 'daily-puzzle', label: 'Daily Puzzle Board', visible: true},
  {id: 'ratings', label: 'Ratings & Streak', visible: true},
  {id: 'study-plan', label: 'Personalized Study Plan', visible: true},
  {id: 'activity', label: 'Recent Activity Feed', visible: true},
  {id: 'passports', label: 'Country Passports', visible: true},
  {id: 'reading', label: 'Daily Reading', visible: true},
  {id: 'pin-home', label: 'Pin to Home Screen', visible: true},
];

function loadHomeWidgetPrefs(): HomeWidgetPref[] {
  try {
    const raw = localStorage.getItem(HOME_WIDGETS_KEY);
    if (!raw) return DEFAULT_HOME_WIDGETS;
    const parsed = JSON.parse(raw) as HomeWidgetPref[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_HOME_WIDGETS;
    const seen = new Set<HomeWidgetId>();
    const out: HomeWidgetPref[] = [];
    for (const item of parsed) {
      const def = DEFAULT_HOME_WIDGETS.find((d) => d.id === item.id);
      if (def && !seen.has(def.id)) {
        seen.add(def.id);
        out.push({id: def.id, label: def.label, visible: item.visible !== false});
      }
    }
    for (const def of DEFAULT_HOME_WIDGETS) {
      if (!seen.has(def.id)) out.push(def);
    }
    return out;
  } catch {
    return DEFAULT_HOME_WIDGETS;
  }
}

function getDailyPuzzleIndex(): number {
  const d = new Date();
  const seed = d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate();
  return Math.abs(seed) % Math.max(1, PUZZLE_BANK.length);
}

interface HomeWidgetsModuleProps {
  settings: ChessSettings;
  ratings: PlayerRatings;
  accountProfile: UserAccountProfile;
  equippedBadgeId: string | null;
  completedLessons: string[];
  masteryMap: Record<string, number>;
  unlockedAchievements: string[];
  stampedCountries: string[];
  notifHistory: AppNotice[];
  postNotifPrefs: PostNotifPrefs;
  onUpdatePostNotifPrefs: (next: PostNotifPrefs) => void;
  onRequestPush: () => Promise<PushPermissionState>;
  onNavigate: (tab: NavModule) => void;
  onChallengeCountryBot: (botId: string) => void;
  onNoticeAction: (notice: AppNotice) => void;
}

export function HomeWidgetsModule({
  settings,
  ratings,
  accountProfile,
  equippedBadgeId,
  completedLessons,
  masteryMap,
  unlockedAchievements,
  stampedCountries,
  notifHistory,
  postNotifPrefs,
  onUpdatePostNotifPrefs,
  onRequestPush,
  onNavigate,
  onChallengeCountryBot,
  onNoticeAction,
}: HomeWidgetsModuleProps) {
  const [customizing, setCustomizing] = useState(false);
  const [widgetPrefs, setWidgetPrefs] = useState<HomeWidgetPref[]>(loadHomeWidgetPrefs);
  const [puzzleOffset, setPuzzleOffset] = useState(0);
  const [permState, setPermState] = useState<PushPermissionState>(() => getNotificationPermission());
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();

  const activeReligion = settings.religion ?? 'secular';
  const brand = getReligionBrand(activeReligion);

  const savePrefs = (next: HomeWidgetPref[]) => {
    setWidgetPrefs(next);
    try {
      localStorage.setItem(HOME_WIDGETS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const moveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgetPrefs.length) return;
    const copy = [...widgetPrefs];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    savePrefs(copy);
  };

  const toggleWidget = (id: HomeWidgetId) => {
    savePrefs(widgetPrefs.map((w) => (w.id === id ? {...w, visible: !w.visible} : w)));
  };

  const dailyPuzzle = useMemo(() => {
    const idx = (getDailyPuzzleIndex() + puzzleOffset) % Math.max(1, PUZZLE_BANK.length);
    return PUZZLE_BANK[idx] ?? PUZZLE_BANK[0];
  }, [puzzleOffset]);

  const studyPlan = useMemo(
    () => buildPersonalizedLessonPlan(masteryMap, completedLessons, [], ratings.rapid),
    [completedLessons, masteryMap, ratings.rapid],
  );

  const countryPassports = useMemo(
    () => buildCountryPassports(activeReligion),
    [activeReligion],
  );
  const stampedSet = useMemo(
    () => new Set(stampedCountries.map((c) => c.toUpperCase())),
    [stampedCountries],
  );
  const nextCountry =
    countryPassports.find((c) => !stampedSet.has(c.code)) ?? countryPassports[0];

  const dailyList = RELIGION_DAILY_READINGS[activeReligion] ?? RELIGION_DAILY_READINGS.secular;
  const dailyRead = dailyList[new Date().getDate() % dailyList.length] ?? dailyList[0];

  const totalGames = ratings.wins + ratings.draws + ratings.losses;
  const winRate = totalGames > 0 ? Math.round((ratings.wins / totalGames) * 100) : 0;

  const handleEnablePostNotifs = async () => {
    const perm = await onRequestPush();
    setPermState(perm);
    if (perm === 'granted') {
      onUpdatePostNotifPrefs({...postNotifPrefs, enabled: true});
      notifyApp({
        kind: 'win',
        title: 'Post Notifications Enabled!',
        subtitle: `Daily reminder set for ${postNotifPrefs.dailyReminderTime}. Wins, puzzles, and streaks are live.`,
        push: true,
        channel: 'puzzles',
        url: '/?tab=home',
      });
    } else if (perm === 'denied') {
      notifyApp({
        kind: 'warning',
        title: 'Browser Blocked OS Alerts',
        subtitle: 'Allow notifications in your browser/device site settings. Top in-app popups stay active!',
      });
    } else {
      notifyApp({
        kind: 'info',
        title: 'In-App Popups Active',
        subtitle: 'OS alerts require browser support or opening ChessEon in its own tab.',
      });
    }
  };

  const handleToggleChannel = (channel: PostNotifChannel) => {
    onUpdatePostNotifPrefs({
      ...postNotifPrefs,
      channels: {
        ...postNotifPrefs.channels,
        [channel]: !postNotifPrefs.channels[channel],
      },
    });
  };

  const handleSendSample = (channel: PostNotifChannel = 'puzzles') => {
    const meta = POST_NOTIF_CHANNEL_META.find((c) => c.id === channel) ?? POST_NOTIF_CHANNEL_META[0];
    notifyApp({
      kind: channel === 'wins' ? 'win' : channel === 'passports' ? 'country' : channel === 'streak' ? 'streak' : 'correct',
      title: meta.sampleTitle,
      subtitle: meta.sampleBody,
      actionLabel: channel === 'puzzles' ? 'Solve' : channel === 'passports' ? 'Passports' : undefined,
      actionType: channel === 'puzzles' ? 'puzzles' : channel === 'passports' ? 'passports' : undefined,
      channel,
      url: meta.url,
    });
    void dispatchAppNotification({
      title: meta.sampleTitle,
      body: meta.sampleBody,
      tag: `sample-${channel}`,
      channel,
      url: meta.url,
      bypassChannelCheck: true,
    });
  };

  const renderWidget = (id: HomeWidgetId) => {
    if (id === 'post-notifs') {
      const enabledCount = Object.values(postNotifPrefs.channels).filter(Boolean).length;
      return (
        <section
          key={id}
          className="md:col-span-2 rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  postNotifPrefs.enabled && permState === 'granted'
                    ? 'bg-[#1D2E25] border-[#22C55E]/60 text-[#22C55E]'
                    : 'bg-[#21262D] border-[#30363D] text-[#D4A135]'
                }`}
              >
                {postNotifPrefs.enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6]">
                    Post Notifications
                  </h2>
                  <span
                    className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full ${
                      permState === 'granted' && postNotifPrefs.enabled
                        ? 'bg-[#1D2E25] text-[#86EFAC]'
                        : permState === 'denied'
                          ? 'bg-[#2A181A] text-[#FCA5A5]'
                          : 'bg-[#21262D] text-[#FACC15]'
                    }`}
                  >
                    {permState === 'granted' && postNotifPrefs.enabled
                      ? 'OS Alerts On'
                      : permState === 'denied'
                        ? 'Blocked in Browser'
                        : permState === 'unsupported'
                          ? 'In-App Alerts On'
                          : 'Tap to Enable OS'}
                  </span>
                </div>
                <p className="text-[11px] text-[#8B949E] mt-0.5">
                  {enabledCount}/6 channels active · Daily reminder at{' '}
                  <span className="font-mono text-[#FACC15]">{postNotifPrefs.dailyReminderTime}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {permState !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void handleEnablePostNotifs()}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
                >
                  Enable Post Notifs
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSendSample('puzzles')}
                className="min-h-[40px] px-3 rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold text-[#FACC15] flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Test Alert
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdatePostNotifPrefs({...postNotifPrefs, enabled: !postNotifPrefs.enabled})
                }
                className="min-h-[40px] px-3 rounded-xl bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#C9D1D9] cursor-pointer"
              >
                {postNotifPrefs.enabled ? 'Pause All' : 'Resume All'}
              </button>
            </div>
          </div>

          {/* Daily Reminder Schedule Row */}
          <div className="rounded-xl border border-[#242B35] bg-[#0D1117] p-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[#EEF2F6] cursor-pointer">
              <input
                type="checkbox"
                checked={postNotifPrefs.dailyReminderEnabled}
                onChange={(e) =>
                  onUpdatePostNotifPrefs({
                    ...postNotifPrefs,
                    dailyReminderEnabled: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-[#22C55E] cursor-pointer"
              />
              <Clock className="w-4 h-4 text-[#D4A135]" />
              <span>Daily Puzzle & Streak Reminder</span>
            </label>
            <input
              type="time"
              aria-label="Daily post notification time"
              value={postNotifPrefs.dailyReminderTime}
              onChange={(e) =>
                onUpdatePostNotifPrefs({
                  ...postNotifPrefs,
                  dailyReminderTime: e.target.value || '18:00',
                })
              }
              className="min-h-[36px] px-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] font-mono text-xs text-[#F0F3F6]"
            />
          </div>

          {/* 6 Notification Channels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {POST_NOTIF_CHANNEL_META.map((ch) => {
              const on = postNotifPrefs.channels[ch.id];
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleToggleChannel(ch.id)}
                  className={`min-h-[54px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                    on
                      ? 'bg-[#1D2E25]/65 border-[#22C55E]/45 text-[#F0FDF4]'
                      : 'bg-[#0D1117] border-[#242B35] text-[#8B949E]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{ch.label}</div>
                    <div className="text-[10px] opacity-80 truncate">{ch.desc}</div>
                  </div>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 shrink-0 transition-colors ${
                      on ? 'bg-[#22C55E]' : 'bg-[#30363D]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                        on ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    if (id === 'daily-puzzle' && dailyPuzzle) {
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <Puzzle className="w-4 h-4 text-[#FB923C]" />
              Daily Puzzle
            </span>
            <button
              type="button"
              onClick={() => setPuzzleOffset((v) => v + 1)}
              aria-label="Preview another puzzle"
              className="p-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-[#9BA6B2] hover:text-[#F0F3F6] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <MiniPuzzleBoard
              fen={dailyPuzzle.fen}
              boardTheme={settings.boardTheme}
              pieceStyle={settings.pieceStyle}
              sizeClass="w-28 h-28 sm:w-32 sm:h-32"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-mono font-bold text-[#FB923C] tabular-nums">
                {dailyPuzzle.rating} Elo · {dailyPuzzle.theme}
              </div>
              <div className="text-sm font-bold text-[#F0F3F6] leading-snug">
                {dailyPuzzle.title}
              </div>
              <p className="text-[11px] text-[#8B949E] line-clamp-2">
                Find the winning move right now to boost your puzzle rating.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('puzzles')}
            className="w-full min-h-[44px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
          >
            Solve Puzzle Now
          </button>
        </section>
      );
    }

    if (id === 'ratings') {
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#FACC15]" />
              Ratings & Streak
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#FACC15] tabular-nums">
              <Flame className="w-4 h-4" />
              {ratings.streakDays}d streak
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono">
            {[
              {label: 'Blitz', value: ratings.blitz, color: 'text-[#22C55E]'},
              {label: 'Rapid', value: ratings.rapid, color: 'text-[#F0F3F6]'},
              {label: 'Bullet', value: ratings.bullet, color: 'text-[#38BDF8]'},
              {label: 'Puzzle', value: ratings.puzzle, color: 'text-[#FB923C]'},
              {label: 'Win Rate', value: `${winRate}%`, color: 'text-[#FACC15]'},
              {label: 'Badges', value: `${unlockedAchievements.length}/${ACHIEVEMENTS.length}`, color: 'text-[#A78BFA]'},
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[#242B35] bg-[#0D1117] px-2.5 py-2.5 text-center"
              >
                <div className="text-[10px] font-sans text-[#8B949E]">{stat.label}</div>
                <div className={`text-sm sm:text-base font-bold tabular-nums mt-0.5 ${stat.color}`}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('online')}
              className="min-h-[44px] rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
            >
              Play Online
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bots')}
              className="min-h-[44px] rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#F0F3F6] text-xs font-bold cursor-pointer"
            >
              Play Bots
            </button>
          </div>
        </section>
      );
    }

    if (id === 'study-plan') {
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#FACC15]" />
              Personalized Plan
            </span>
            <span className="text-[11px] font-mono font-bold text-[#D4A135] tabular-nums">
              {studyPlan.calibratedElo} Elo
            </span>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#EEF2F6]">{studyPlan.headline}</div>
            <div className="space-y-1.5">
              {studyPlan.recommendedLessons.slice(0, 3).map((item) => (
                <button
                  key={item.lesson.id}
                  type="button"
                  onClick={() => onNavigate('lessons')}
                  className="w-full px-3 py-2 rounded-xl border border-[#242B35] bg-[#0D1117] hover:bg-[#1A2029] text-left cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#F0F3F6] truncate">{item.lesson.title}</div>
                  <div className="text-[10px] text-[#8B949E] truncate">{item.reason}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('lessons')}
            className="w-full min-h-[44px] rounded-xl bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold cursor-pointer"
          >
            {studyPlan.hasQuiz ? 'Continue Study Plan' : 'Take 16-Puzzle Skill Check'}
          </button>
        </section>
      );
    }

    if (id === 'activity') {
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#22C55E]" />
              Recent Activity
            </span>
            <span className="text-[11px] font-mono text-[#8B949E]">{notifHistory.length} posts</span>
          </div>

          {notifHistory.length === 0 ? (
            <div className="flex-1 rounded-xl border border-dashed border-[#2A323D] bg-[#0D1117]/60 p-5 flex flex-col items-center justify-center text-center gap-1.5">
              <p className="text-xs font-bold text-[#C9D1D9]">No activity posts yet</p>
              <p className="text-[11px] text-[#8B949E]">
                Wins, puzzles solved, badges, and passport stamps show up live right here.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
              {notifHistory.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-xl border border-[#242B35] bg-[#0D1117] flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F0F3F6] truncate">{item.title}</div>
                    {item.subtitle && (
                      <div className="text-[10px] text-[#8B949E] truncate">{item.subtitle}</div>
                    )}
                    {item.actionLabel && item.actionType && (
                      <button
                        type="button"
                        onClick={() => onNoticeAction(item)}
                        className="mt-1 text-[10px] font-bold text-[#FACC15] hover:underline cursor-pointer"
                      >
                        {item.actionLabel} →
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-[#6E7681] shrink-0">
                    {formatRelativeTime(item.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (id === 'passports' && nextCountry) {
      const pct = countryPassports.length
        ? Math.round((stampedSet.size / countryPassports.length) * 100)
        : 0;
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[#38BDF8]" />
              Country Passports
            </span>
            <span className="text-xs font-mono font-bold text-[#FACC15] tabular-nums">
              {stampedSet.size}/{countryPassports.length}
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-[#0D1117] overflow-hidden border border-[#242B35]">
            <div className="h-full bg-[#38BDF8] transition-all" style={{width: `${pct}%`}} />
          </div>

          <div className="rounded-xl border border-[#242B35] bg-[#0D1117] p-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl leading-none" aria-hidden="true">
                {nextCountry.flag}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F0F3F6] truncate">
                  {nextCountry.name}
                </div>
                <div className="text-[10px] text-[#8B949E] truncate">
                  {nextCountry.featuredBot.name} ({nextCountry.featuredBot.elo === 'Infinity' ? '∞' : nextCountry.featuredBot.elo})
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChallengeCountryBot(nextCountry.featuredBot.id)}
              className="min-h-[36px] px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Play
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="w-full min-h-[40px] rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Stamp className="w-3.5 h-3.5 text-[#FACC15]" />
            Open Passport Book
          </button>
        </section>
      );
    }

    if (id === 'reading' && dailyRead) {
      return (
        <section
          key={id}
          className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-extrabold text-[#F0F3F6] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#FACC15]" />
              Daily Reading
            </span>
            <span className="text-[10px] font-mono text-[#8B949E] truncate max-w-[140px]">
              {dailyRead.reference}
            </span>
          </div>

          <p className="text-xs text-[#C9D1D9] leading-relaxed line-clamp-4">
            {dailyRead.text}
          </p>

          <button
            type="button"
            onClick={() => onNavigate('reading')}
            className="w-full min-h-[40px] rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold text-[#FACC15] cursor-pointer"
          >
            Open Reading & Free Books
          </button>
        </section>
      );
    }

    if (id === 'pin-home') {
      const shortcuts: Array<{id: NavModule; label: string; sub: string}> = [
        {id: 'puzzles', label: 'Daily Puzzle', sub: 'Quick icon shortcut'},
        {id: 'bots', label: 'Play Bots', sub: '197 voiced rivals'},
        {id: 'lessons', label: 'Learn', sub: 'Personalized plan'},
        {id: 'online', label: 'Online', sub: 'Live arena & rooms'},
      ];
      return (
        <section
          key={id}
          className="md:col-span-2 rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#21262D] border border-[#30363D] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-[#38BDF8]" />
              </div>
              <div>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6]">
                  Home Screen App & Quick-Launch Shortcuts
                </h2>
                <p className="text-[11px] text-[#8B949E]">
                  Install {brand.appName} to get 4 long-press home screen shortcuts on Android, Windows, macOS & iOS
                </p>
              </div>
            </div>

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => void install()}
                className="min-h-[42px] px-4 rounded-xl bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Install to Home Screen
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {shortcuts.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => onNavigate(sc.id)}
                className="min-h-[60px] p-3 rounded-xl border border-[#242B35] bg-[#0D1117] hover:bg-[#1A2029] hover:border-[#444C56] flex items-center gap-2.5 text-left cursor-pointer"
              >
                <ChessComNavIcon id={sc.id} className="w-7 h-7 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F0F3F6] truncate">{sc.label}</div>
                  <div className="text-[10px] text-[#8B949E] truncate">{sc.sub}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] text-[#9BA6B2]">
            <div className="rounded-xl bg-[#0D1117] border border-[#242B35] p-3 space-y-1">
              <div className="font-bold text-[#F0F3F6]">Android / Chrome / Edge</div>
              <p>
                Tap <strong>Install to Home Screen</strong> (or browser menu <strong>⋮ → Install app</strong>). Long-press the ChessEon icon on your home screen for instant Puzzles, Bots, Learn & Online shortcuts.
              </p>
            </div>
            <div className="rounded-xl bg-[#0D1117] border border-[#242B35] p-3 space-y-1">
              <div className="font-bold text-[#F0F3F6]">Apple iPhone & iPad (Safari)</div>
              <p>
                {isIOS ? 'Tap the Safari Share icon → Add to Home Screen.' : 'In Safari on iPhone/iPad, tap Share → Add to Home Screen.'} Launches full-screen with your saved account, themes & custom widgets.
              </p>
            </div>
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Greeting & Customize Strip */}
      <div className="rounded-2xl border border-[#2A323D] bg-[#161B22] px-4 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-[#F0F3F6] truncate">
              Welcome back, {accountProfile.displayName}
            </h1>
            {equippedBadgeId && <EquippedBadgeTag badgeId={equippedBadgeId} compact />}
          </div>
          <p className="text-xs text-[#9BA6B2]">
            Your customizable {brand.appName} home screen widgets & post notifications hub
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('midgame')}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5 cursor-pointer"
          >
            <Swords className="w-3.5 h-3.5 text-[#D4A135]" />
            Quick Battle
          </button>
          <button
            type="button"
            onClick={() => setCustomizing((v) => !v)}
            className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              customizing
                ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                : 'bg-[#0D1117] hover:bg-[#21262D] border-[#2A323D] text-[#EEF2F6]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {customizing ? 'Done Editing' : 'Edit Widgets'}
          </button>
        </div>
      </div>

      {/* Reorder / Show-Hide Drawer */}
      {customizing && (
        <div className="rounded-2xl border border-[#D4A135]/60 bg-[#2A210D]/35 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#FACC15] flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4" />
              Arrange Home Screen Widgets
            </span>
            <button
              type="button"
              onClick={() => savePrefs(DEFAULT_HOME_WIDGETS)}
              className="text-xs font-semibold text-[#C9D1D9] hover:text-white underline cursor-pointer"
            >
              Reset Default
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {widgetPrefs.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0D1117] border border-[#2A323D]"
              >
                <span
                  className={`text-xs font-semibold truncate ${
                    w.visible ? 'text-[#F0F3F6]' : 'text-[#6E7681] line-through'
                  }`}
                >
                  {w.label}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveWidget(idx, -1)}
                    aria-label={`Move ${w.label} up`}
                    className="p-1 rounded bg-[#161B22] hover:bg-[#21262D] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === widgetPrefs.length - 1}
                    onClick={() => moveWidget(idx, 1)}
                    aria-label={`Move ${w.label} down`}
                    className="p-1 rounded bg-[#161B22] hover:bg-[#21262D] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidget(w.id)}
                    aria-label={w.visible ? `Hide ${w.label}` : `Show ${w.label}`}
                    className={`p-1 rounded border cursor-pointer ${
                      w.visible
                        ? 'bg-[#1D2E25] border-[#22C55E]/60 text-[#86EFAC]'
                        : 'bg-[#161B22] border-[#2A323D] text-[#6E7681]'
                    }`}
                  >
                    {w.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Responsive Widget Grid (1 col Phone, 2 col Tablet, 2-3 col PC) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {widgetPrefs.filter((w) => w.visible).map((w) => renderWidget(w.id))}
      </div>
    </div>
  );
}
