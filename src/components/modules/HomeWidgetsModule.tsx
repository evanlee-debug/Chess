import {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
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
import heroArenaImg from '../../assets/images/hero_royal_chess_arena_1797898535463.jpg';
import onlineArenaImg from '../../assets/images/card_online_arena_1797898536280.jpg';
import variantsAtomicImg from '../../assets/images/card_variants_atomic_1797898536279.jpg';
import skillTreeImg from '../../assets/images/card_skill_tree_1797898537027.jpg';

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

const HOME_WIDGETS_KEY = 'chesseon_home_widgets_v2';

const DEFAULT_HOME_WIDGETS: HomeWidgetPref[] = [
  {id: 'daily-puzzle', label: 'Daily Puzzle Board', visible: true},
  {id: 'ratings', label: 'Ratings & Rank Track', visible: true},
  {id: 'study-plan', label: 'Personalized Study Plan', visible: true},
  {id: 'passports', label: 'Country Passports', visible: true},
  {id: 'activity', label: 'Recent Activity Feed', visible: true},
  {id: 'reading', label: 'Daily Reading', visible: true},
  {id: 'pin-home', label: 'Pin to Home Screen', visible: true},
  {id: 'post-notifs', label: 'Post Notifications', visible: true},
];

const RANK_TIERS: Array<{name: string; min: number; max: number; color: string}> = [
  {name: 'Beginner', min: 0, max: 350, color: '#94A3B8'},
  {name: 'Novice', min: 350, max: 600, color: '#38BDF8'},
  {name: 'Club Player', min: 600, max: 900, color: '#34D399'},
  {name: 'Tactician', min: 900, max: 1200, color: '#FACC15'},
  {name: 'Strategist', min: 1200, max: 1500, color: '#FB923C'},
  {name: 'Expert', min: 1500, max: 1850, color: '#C084FC'},
  {name: 'Master', min: 1850, max: 2400, color: '#F43F5E'},
];

function getRankProgress(elo: number) {
  const tier =
    RANK_TIERS.find((t) => elo >= t.min && elo < t.max) ??
    RANK_TIERS[RANK_TIERS.length - 1];
  const span = Math.max(1, tier.max - tier.min);
  const pct = Math.max(4, Math.min(100, Math.round(((elo - tier.min) / span) * 100)));
  const toNext = Math.max(0, tier.max - elo);
  const idx = RANK_TIERS.indexOf(tier);
  const nextName = RANK_TIERS[idx + 1]?.name ?? 'Grandmaster';
  return {tier, pct, toNext, nextName};
}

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
  const peakElo = Math.max(ratings.rapid, ratings.blitz, ratings.bullet);
  const rankInfo = useMemo(() => getRankProgress(peakElo), [peakElo]);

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
          className="eon-card-interactive rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#F0F3F6] flex items-center gap-2">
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
              sizeClass="w-32 h-32 sm:w-36 sm:h-36"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-[11px] font-mono font-bold text-[#FB923C] tabular-nums">
                {dailyPuzzle.rating} Elo · {dailyPuzzle.theme}
              </div>
              <div className="text-sm font-bold text-[#F0F3F6] leading-snug">
                {dailyPuzzle.title}
              </div>
              <p className="text-[11px] text-[#9BA6B2] line-clamp-2">
                Find the winning move to sharpen your tactics and extend your streak.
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
          className="eon-card-interactive rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#F0F3F6] flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#FACC15]" />
              Ratings & Rank Track
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-[#FACC15] tabular-nums">
              <Flame className="w-4 h-4" />
              {ratings.streakDays}d streak
            </span>
          </div>

          {/* Inline Rank Progression Meter */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-bold text-[#F0F3F6]" style={{color: rankInfo.tier.color}}>
                {rankInfo.tier.name}
              </span>
              <span className="font-mono text-[11px] text-[#9BA6B2] tabular-nums">
                {rankInfo.toNext > 0
                  ? `${rankInfo.toNext} Elo to ${rankInfo.nextName}`
                  : 'Top tier reached'}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#0D1117] border border-[#242B35] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${rankInfo.pct}%`,
                  background: `linear-gradient(90deg, ${rankInfo.tier.color}, #FACC15)`,
                }}
              />
            </div>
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
                className="rounded-xl border border-[#242B35] bg-[#0D1117] px-2.5 py-2 text-center"
              >
                <div className="text-[10px] font-sans text-[#8B949E]">{stat.label}</div>
                <div className={`text-sm font-bold tabular-nums mt-0.5 ${stat.color}`}>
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
            {studyPlan.hasQuiz ? 'Continue Study Plan' : 'Take 40-Puzzle Skill Check'}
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
    <div className="space-y-5 sm:space-y-6">
      {/* Cinematic Grandmaster Hero Command Center */}
      <section className="relative rounded-2xl overflow-hidden border border-[#2E3C50] bg-[#0E141E] shadow-[0_20px_48px_rgba(0,0,0,0.45)] min-h-[240px] sm:min-h-[270px] flex flex-col justify-between">
        <img
          src={heroArenaImg}
          alt="Handcrafted obsidian and gold marble chessboard in a sunlit grandmaster study hall"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />
        <div className="absolute inset-0 eon-hero-scrim" aria-hidden="true" />

        <div className="relative z-10 p-5 sm:p-8 flex flex-col justify-between gap-6 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs text-[#E5EBF5]/85 font-medium">
                <span>{rankInfo.tier.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#FACC15]">{peakElo} Peak Elo</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums inline-flex items-center gap-1 text-[#FB923C]">
                  <Flame className="w-3.5 h-3.5" />
                  {ratings.streakDays}d
                </span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1
                  className="font-display text-2xl sm:text-4xl font-bold text-[#FFFFFF] tracking-tight leading-tight"
                  style={{textWrap: 'balance'}}
                >
                  Welcome back, {accountProfile.displayName}
                </h1>
                {equippedBadgeId && <EquippedBadgeTag badgeId={equippedBadgeId} compact />}
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-lg">
                Play live or auto-matched bots, explore 8 wild variants, climb the branching skill tree, or sharpen your tactics right now.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-md whitespace-nowrap shrink-0 ${
                customizing
                  ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                  : 'bg-[#0D131D]/70 hover:bg-[#1A2433]/90 border-white/20 text-[#F4F7FB]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {customizing ? 'Done Editing' : 'Edit Widgets'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('online')}
                className="min-h-[46px] px-6 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-display text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                Play Live Now
              </button>
              <button
                type="button"
                onClick={() => onNavigate('puzzles')}
                className="min-h-[46px] px-4 rounded-xl bg-[#0D131D]/75 hover:bg-[#1A2433]/90 border border-white/20 text-[#F4F7FB] text-xs font-bold inline-flex items-center gap-2 backdrop-blur-md cursor-pointer whitespace-nowrap"
              >
                <Puzzle className="w-4 h-4 text-[#FB923C]" />
                Daily Puzzle
              </button>
              <button
                type="button"
                onClick={() => onNavigate('lessons')}
                className="min-h-[46px] px-4 rounded-xl bg-[#0D131D]/75 hover:bg-[#1A2433]/90 border border-white/20 text-[#F4F7FB] text-xs font-bold inline-flex items-center gap-2 backdrop-blur-md cursor-pointer whitespace-nowrap"
              >
                <GraduationCap className="w-4 h-4 text-[#FACC15]" />
                Skill Tree
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-5 font-mono text-xs tabular-nums text-[#E2E8F0]">
              <div>
                <div className="text-[10px] font-sans text-[#94A3B8]">Blitz</div>
                <div className="text-base font-bold text-[#4ADE80]">{ratings.blitz}</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-[#94A3B8]">Rapid</div>
                <div className="text-base font-bold text-white">{ratings.rapid}</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-[#94A3B8]">Puzzle</div>
                <div className="text-base font-bold text-[#FB923C]">{ratings.puzzle}</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-[#94A3B8]">Win Rate</div>
                <div className="text-base font-bold text-[#FACC15]">{winRate}%</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Signature Visual Mode Showcase Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Featured chess modes">
        {[
          {
            id: 'online' as NavModule,
            title: 'Live Arena & Partner Sites',
            meta: 'Chess.com · Zapp Chess · 6s Auto-Match',
            desc: 'Instant opponents inside ChessEon or one-tap launchers to live regular and midgame battles.',
            img: onlineArenaImg,
            alt: 'Two carved chess knights facing off under emerald and sapphire rim lighting',
            cta: 'Enter Arena',
            accent: '#34D399',
          },
          {
            id: 'variants' as NavModule,
            title: 'Atomic & Fun Variants',
            meta: '8 Wild Modes · Lichess Live',
            desc: 'Explosive Atomic, Crazyhouse drops, Antichess, Horde, Three-check, and King of the Hill.',
            img: variantsAtomicImg,
            alt: 'Carved chess pieces rising above a glowing golden shockwave square on a midnight board',
            cta: 'Play Variants',
            accent: '#38BDF8',
          },
          {
            id: 'lessons' as NavModule,
            title: 'Tree of Life Mastery',
            meta: '54 Nodes · 40-Puzzle Skill Check',
            desc: 'Branching gambit and technique tree from fundamentals to advanced variations.',
            img: skillTreeImg,
            alt: 'Luminous golden and emerald branching tree rising above obsidian chess pieces',
            cta: 'Open Skill Tree',
            accent: '#FACC15',
          },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.id)}
            className="eon-card-interactive group relative rounded-2xl overflow-hidden border border-[#2A323D] bg-[#101620] text-left aspect-[16/11] sm:aspect-[4/3] flex flex-col justify-end cursor-pointer"
          >
            <img
              src={card.img}
              alt={card.alt}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 eon-showcase-scrim" aria-hidden="true" />
            <div className="relative z-10 p-4 sm:p-5 space-y-1.5 w-full">
              <div className="text-[11px] font-medium text-[#CBD5E1]">{card.meta}</div>
              <h2 className="font-display text-lg font-bold text-white leading-snug">
                {card.title}
              </h2>
              <p className="text-xs text-[#CBD5E1]/90 leading-relaxed line-clamp-2">
                {card.desc}
              </p>
              <div
                className="pt-1.5 inline-flex items-center gap-1.5 text-xs font-bold"
                style={{color: card.accent}}
              >
                <span>{card.cta}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </div>
          </button>
        ))}
      </section>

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
