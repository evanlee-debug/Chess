import {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  BookOpen,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Globe2,
  LayoutGrid,
  Puzzle,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Swords,
  Target,
  X,
} from 'lucide-react';
import {ACHIEVEMENTS} from '../catalog/achievements';
import {buildCountryPassports} from '../catalog/countryPassports';
import {PUZZLE_BANK} from '../catalog/puzzles';
import {RELIGION_DAILY_READINGS} from '../catalog/readingLibrary';
import type {ChessSettings, NavModule, PlayerRatings} from '../types/chess';
import {getNotificationPermission, type PushPermissionState} from '../utils/notifications';
import {getReligionBrand} from '../utils/religionBrand';
import {OpeningExplorerWidget} from './OpeningExplorerWidget';
import {MiniPuzzleBoard} from './MiniPuzzleBoard';

type WidgetId = 'goals' | 'snapshot' | 'midgame' | 'explorer' | 'puzzle' | 'reading' | 'passports' | 'notifications';

interface WidgetPref {
  id: WidgetId;
  label: string;
  visible: boolean;
}

const WIDGETS_PREF_KEY = 'chesseon_widgets_order_v1';

const DEFAULT_WIDGET_PREFS: WidgetPref[] = [
  {id: 'goals', label: 'Daily Training Goals', visible: true},
  {id: 'snapshot', label: 'Arena Snapshot', visible: true},
  {id: 'midgame', label: 'Midgame Mode Quick Battle', visible: true},
  {id: 'explorer', label: 'Opening Explorer (ECO & Masters)', visible: true},
  {id: 'puzzle', label: 'Daily Random Puzzle', visible: true},
  {id: 'reading', label: 'Daily Reading & Free Books', visible: true},
  {id: 'passports', label: 'World Country Passports', visible: true},
  {id: 'notifications', label: 'Post & Push Notifications', visible: true},
];

function loadWidgetPrefs(): WidgetPref[] {
  try {
    const raw = localStorage.getItem(WIDGETS_PREF_KEY);
    if (!raw) return DEFAULT_WIDGET_PREFS;
    const parsed = JSON.parse(raw) as WidgetPref[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WIDGET_PREFS;
    const seen = new Set<WidgetId>();
    const out: WidgetPref[] = [];
    for (const item of parsed) {
      const def = DEFAULT_WIDGET_PREFS.find((d) => d.id === item.id);
      if (def && !seen.has(def.id)) {
        seen.add(def.id);
        out.push({id: def.id, label: def.label, visible: item.visible !== false});
      }
    }
    for (const def of DEFAULT_WIDGET_PREFS) {
      if (!seen.has(def.id)) out.push(def);
    }
    return out;
  } catch {
    return DEFAULT_WIDGET_PREFS;
  }
}

interface WidgetsPanelProps {
  open: boolean;
  onClose: () => void;
  settings: ChessSettings;
  ratings: PlayerRatings;
  stampedCountries: string[];
  unlockedAchievements: string[];
  pushEnabled: boolean;
  onTogglePushEnabled: () => void;
  onRequestPush: () => Promise<PushPermissionState>;
  onSendTestNotification: () => void;
  onNavigate: (tab: NavModule) => void;
  onChallengeCountryBot: (botId: string) => void;
}

export function WidgetsPanel({
  open,
  onClose,
  settings,
  ratings,
  stampedCountries,
  unlockedAchievements,
  pushEnabled,
  onTogglePushEnabled,
  onRequestPush,
  onSendTestNotification,
  onNavigate,
  onChallengeCountryBot,
}: WidgetsPanelProps) {
  const [customizing, setCustomizing] = useState(false);
  const [widgetPrefs, setWidgetPrefs] = useState<WidgetPref[]>(loadWidgetPrefs);

  const savePrefs = (next: WidgetPref[]) => {
    setWidgetPrefs(next);
    try {
      localStorage.setItem(WIDGETS_PREF_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const toggleWidget = (id: WidgetId) => {
    savePrefs(widgetPrefs.map((w) => (w.id === id ? {...w, visible: !w.visible} : w)));
  };

  const moveWidget = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= widgetPrefs.length) return;
    const copy = [...widgetPrefs];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    savePrefs(copy);
  };

  const activeReligion = settings.religion ?? 'secular';
  const brand = getReligionBrand(activeReligion);

  const featuredPuzzle = useMemo(() => {
    const idx = Math.floor(Math.random() * PUZZLE_BANK.length);
    return PUZZLE_BANK[idx] ?? PUZZLE_BANK[0];
  }, [open]);

  const dailyList = RELIGION_DAILY_READINGS[activeReligion] ?? RELIGION_DAILY_READINGS.secular;
  const dailyRead = dailyList[0];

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

  if (!open) return null;

  const permState = getNotificationPermission();
  const totalGames = ratings.wins + ratings.draws + ratings.losses;
  const winRate = totalGames > 0 ? Math.round((ratings.wins / totalGames) * 100) : 0;

  const renderWidget = (id: WidgetId) => {
    if (id === 'goals') {
      const quickGoals: Array<{tab: NavModule; label: string; sub: string; accent: string}> = [
        {tab: 'puzzles', label: 'Daily Puzzle', sub: 'Tactics & Rush', accent: 'text-[#FB923C]'},
        {tab: 'lessons', label: 'Study Plan', sub: 'Personalized lessons', accent: 'text-[#FACC15]'},
        {tab: 'bots', label: 'Beat a Bot', sub: '197 unique rivals', accent: 'text-[#22C55E]'},
        {tab: 'midgame', label: 'Midgame Battle', sub: '16 sharp positions', accent: 'text-[#38BDF8]'},
        {tab: 'reading', label: 'Daily Reading', sub: 'Free books & wisdom', accent: 'text-[#D4A135]'},
        {tab: 'analysis', label: 'Game Review', sub: 'Engine analysis', accent: 'text-[#A78BFA]'},
      ];
      return (
        <div key={id} className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[#22C55E]" />
              Daily Training Hub
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#FACC15] tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              {ratings.streakDays}d
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {quickGoals.map((g) => (
              <button
                key={g.tab}
                type="button"
                onClick={() => {
                  onNavigate(g.tab);
                  onClose();
                }}
                className="min-h-[48px] px-3 py-2 rounded-xl border border-[#2A323D] bg-[#0D1117] hover:bg-[#1A2029] hover:border-[#444C56] text-left cursor-pointer"
              >
                <div className={`text-xs font-bold truncate ${g.accent}`}>{g.label}</div>
                <div className="text-[10px] text-[#8B949E] truncate">{g.sub}</div>
              </button>
            ))}
          </div>
        </div>
      );
    }
    if (id === 'snapshot') {
      return (
        <div key={id} className="rounded-2xl border border-[#2A323D] bg-[#161B22] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#FACC15]" />
              Arena Snapshot
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#FACC15] tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              {ratings.streakDays}d streak
            </span>
          </div>
          <div className="grid grid-cols-4 divide-x divide-[#242B35] text-center font-mono pt-1">
            <div className="px-1">
              <div className="text-[10px] font-sans text-[#8B949E]">Blitz</div>
              <div className="text-base font-bold text-[#22C55E] tabular-nums mt-0.5">{ratings.blitz}</div>
            </div>
            <div className="px-1">
              <div className="text-[10px] font-sans text-[#8B949E]">Rapid</div>
              <div className="text-base font-bold text-[#F0F3F6] tabular-nums mt-0.5">{ratings.rapid}</div>
            </div>
            <div className="px-1">
              <div className="text-[10px] font-sans text-[#8B949E]">Win %</div>
              <div className="text-base font-bold text-[#60A5FA] tabular-nums mt-0.5">{winRate}%</div>
            </div>
            <div className="px-1">
              <div className="text-[10px] font-sans text-[#8B949E]">Badges</div>
              <div className="text-base font-bold text-[#FACC15] tabular-nums mt-0.5">
                {unlockedAchievements.length}/{ACHIEVEMENTS.length}
              </div>
            </div>
          </div>
        </div>
      );
    }
    if (id === 'midgame') {
      return (
        <div key={id} className="rounded-xl border border-[#2A323D] bg-[#161B22] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-[#D4A135]" />
              Midgame Mode
            </span>
            <span className="text-[10px] font-mono text-[#22C55E]">16 Battles · Free</span>
          </div>
          <p className="text-xs text-[#9BA6B2] leading-relaxed">
            Jump straight into tactical & positional midgames with Insta (+2 lead), Quick (10 moves), or Classic (3:00).
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate('midgame');
              onClose();
            }}
            className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
          >
            Launch Midgame Mode
          </button>
        </div>
      );
    }
    if (id === 'explorer') {
      return (
        <OpeningExplorerWidget
          key={id}
          compact
          onOpenFullExplorer={() => {
            onNavigate('gambits');
            onClose();
          }}
        />
      );
    }
    if (id === 'puzzle' && featuredPuzzle) {
      return (
        <div key={id} className="rounded-xl border border-[#2A323D] bg-[#161B22] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <Puzzle className="w-4 h-4 text-[#FB923C]" />
              Daily Random Puzzle
            </span>
            <span className="text-[11px] font-mono text-[#FB923C] tabular-nums">
              {featuredPuzzle.rating} Elo · {featuredPuzzle.theme}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <MiniPuzzleBoard
              fen={featuredPuzzle.fen}
              boardTheme={settings.boardTheme}
              pieceStyle={settings.pieceStyle}
              sizeClass="w-20 h-20"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-semibold text-[#C9D1D9] leading-snug">{featuredPuzzle.title}</div>
              <div className="text-[11px] font-mono text-[#FB923C] tabular-nums">
                {featuredPuzzle.rating} Elo · {featuredPuzzle.theme}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('puzzles');
              onClose();
            }}
            className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
          >
            Open Puzzles & Solve
          </button>
        </div>
      );
    }
    if (id === 'reading' && dailyRead) {
      return (
        <div key={id} className="rounded-xl border border-[#2A323D] bg-[#161B22] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#FACC15]" />
              {activeReligion === 'christian'
                ? 'Daily Bible Reading'
                : activeReligion === 'islam'
                  ? 'Daily Quran Reflection'
                  : activeReligion === 'secular'
                    ? 'Daily Book & Focus'
                    : 'Daily Wisdom Study'}
            </span>
            <span className="text-[10px] font-mono text-[#8B949E]">{dailyRead.reference}</span>
          </div>
          <p className="text-xs text-[#C9D1D9] line-clamp-2 leading-relaxed">
            {dailyRead.text}
          </p>
          <button
            type="button"
            onClick={() => {
              onNavigate('reading');
              onClose();
            }}
            className="w-full py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold cursor-pointer"
          >
            Open Reading & Free Books
          </button>
        </div>
      );
    }
    if (id === 'passports' && nextCountry) {
      return (
        <div key={id} className="rounded-xl border border-[#2A323D] bg-[#161B22] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              <Globe2 className="w-4 h-4 text-[#38BDF8]" />
              World Country Passports
            </span>
            <span className="text-xs font-mono font-bold text-[#FACC15] tabular-nums">
              {stampedSet.size}/{countryPassports.length} Stamped
            </span>
          </div>
          <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-2xl leading-none" aria-hidden="true">
                {nextCountry.flag}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F0F3F6] truncate">
                  {stampedSet.has(nextCountry.code) ? 'Featured Nation:' : 'Next Passport Stamp:'}{' '}
                  {nextCountry.name}
                </div>
                <div className="text-[11px] text-[#8B949E] truncate">
                  Play {nextCountry.featuredBot.name} ({nextCountry.featuredBot.elo === 'Infinity' ? '∞' : nextCountry.featuredBot.elo})
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onChallengeCountryBot(nextCountry.featuredBot.id);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Challenge
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate('community');
              onClose();
            }}
            className="w-full py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Stamp className="w-3.5 h-3.5 text-[#FACC15]" />
            View All Country Passports
          </button>
        </div>
      );
    }
    if (id === 'notifications') {
      return (
        <div key={id} className="rounded-xl border border-[#2A323D] bg-[#161B22] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
              {pushEnabled ? (
                <Bell className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <BellOff className="w-4 h-4 text-[#8B949E]" />
              )}
              Post & Push Notifications
            </span>
            <span className="text-[10px] font-mono uppercase text-[#8B949E]">
              {permState === 'granted' ? 'Browser Granted' : permState}
            </span>
          </div>
          <p className="text-xs text-[#8B949E] leading-relaxed">
            Receive post notifications for daily puzzles, achievements, reading reminders, and Country Passport stamps.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void onRequestPush()}
              className="flex-1 py-2 px-3 rounded-lg bg-[#1D2E25] hover:bg-[#23392D] border border-[#22C55E]/60 text-[#86EFAC] text-xs font-bold cursor-pointer"
            >
              {permState === 'granted' ? 'Notifications Ready' : 'Enable Browser Alerts'}
            </button>
            <button
              type="button"
              onClick={onTogglePushEnabled}
              className="px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#C9D1D9] cursor-pointer"
            >
              {pushEnabled ? 'Pause' : 'Resume'}
            </button>
          </div>
          <button
            type="button"
            onClick={onSendTestNotification}
            className="w-full py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            Send Test Notification (Top Bar + Push)
          </button>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[3px] animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="ChessEon interactive widgets"
        className="relative z-10 w-full max-w-md bg-[#131820] border-l border-[#2A323D] shadow-2xl h-full flex flex-col text-[#EEF2F6] animate-drawer-in"
      >
        <div className="px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 border-b border-[#242B35] flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <LayoutGrid className="w-5 h-5 text-[#FACC15] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-[#F0F3F6] truncate">
                {brand.appName} Widgets
              </h2>
              <p className="text-[11px] text-[#8B949E] truncate">
                Quick daily jumps, passports & push notifications
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              title="Customize widgets"
              className={`h-8 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                customizing
                  ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                  : 'bg-[#21262D] hover:bg-[#30363D] border-[#30363D] text-[#EEF2F6]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {customizing ? 'Done' : 'Edit'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close widgets"
              className="w-8 h-8 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          <button
            type="button"
            onClick={() => {
              onNavigate('home');
              onClose();
            }}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#2A210D] hover:bg-[#3A2E14] border border-[#D4A135]/60 text-[#FACC15] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
            Open Full Home Screen Widgets & Post Notifs
          </button>
          {customizing && (
            <div className="rounded-xl border border-[#D4A135]/60 bg-[#2A210D]/40 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FACC15]">Customize Layout</span>
                <button
                  type="button"
                  onClick={() => savePrefs(DEFAULT_WIDGET_PREFS)}
                  className="text-[11px] font-semibold text-[#C9D1D9] hover:text-white underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-1.5">
                {widgetPrefs.map((w, idx) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D]"
                  >
                    <span className={`text-xs font-medium truncate ${w.visible ? 'text-[#F0F3F6]' : 'text-[#6E7681] line-through'}`}>
                      {w.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(idx, -1)}
                        className="p-1 rounded bg-[#161B22] hover:bg-[#21262D] disabled:opacity-30 cursor-pointer"
                        aria-label={`Move ${w.label} up`}
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === widgetPrefs.length - 1}
                        onClick={() => moveWidget(idx, 1)}
                        className="p-1 rounded bg-[#161B22] hover:bg-[#21262D] disabled:opacity-30 cursor-pointer"
                        aria-label={`Move ${w.label} down`}
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWidget(w.id)}
                        className={`p-1 rounded border cursor-pointer ${
                          w.visible
                            ? 'bg-[#1D2E25] border-[#22C55E]/60 text-[#86EFAC]'
                            : 'bg-[#161B22] border-[#2A323D] text-[#6E7681]'
                        }`}
                        aria-label={w.visible ? `Hide ${w.label}` : `Show ${w.label}`}
                      >
                        {w.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {widgetPrefs.filter((w) => w.visible).map((w) => renderWidget(w.id))}
        </div>
      </aside>
    </div>
  );
}
