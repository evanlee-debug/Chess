import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BookOpen,
  Flame,
  Globe2,
  Keyboard,
  LayoutGrid,
  Menu,
  MoreHorizontal,
  Puzzle,
  Search,
  Settings,
  X,
} from 'lucide-react';
import {ACHIEVEMENT_MAP} from './catalog/achievements';
import {buildCountryPassports, countryCodeToFlag} from './catalog/countryPassports';
import {CHESS_LESSONS} from './catalog/lessons';
import {AccountGate} from './components/AccountGate';
import {OfflineIndicator, PWAInstallButton} from './components/AndroidInstallCard';
import {ChessComBrandLogo, ChessComNavIcon} from './components/ChessComIcons';
import {CommandPalette} from './components/CommandPalette';
import {EquippedBadgeTag} from './components/EquippedBadgeTag';
import {PieceSvg} from './components/PieceSvg';
import {SettingsDrawer} from './components/SettingsDrawer';
import {ShortcutsModal} from './components/ShortcutsModal';
import {
  NotificationCenterPopover,
  TopNotificationOverlay,
} from './components/TopNotificationOverlay';
import {WidgetsPanel} from './components/WidgetsPanel';
import {AnalysisModule} from './components/modules/AnalysisModule';
import {BotsModule} from './components/modules/BotsModule';
import {CheckmatesModule} from './components/modules/CheckmatesModule';
import {CoachModule} from './components/modules/CoachModule';
import {CommunityModule} from './components/modules/CommunityModule';
import {GambitsModule} from './components/modules/GambitsModule';
import {HomeWidgetsModule} from './components/modules/HomeWidgetsModule';
import {LessonsModule} from './components/modules/LessonsModule';
import {MidgameModule} from './components/modules/MidgameModule';
import {OnlinePlayModule} from './components/modules/OnlinePlayModule';
import {PassAndPlayModule} from './components/modules/PassAndPlayModule';
import {PuzzlesModule} from './components/modules/PuzzlesModule';
import {ReadingModule} from './components/modules/ReadingModule';
import {SandboxModule} from './components/modules/SandboxModule';
import {VariantsModule} from './components/modules/VariantsModule';
import {onAuthStateChanged} from 'firebase/auth';
import {auth, signOutAccount} from './firebase';
import {
  authenticateWithFirebaseToken,
  deleteCustomBotFromAccount,
  deleteCustomLineFromAccount,
  fetchMySession,
  saveArchivedGameToAccount,
  saveCustomBotToAccount,
  saveCustomLineToAccount,
  syncWebsiteProgress,
  updateWebsiteProfileDetails,
  type AuthSessionResult,
} from './services/accountService';
import {
  deleteCloudCustomBot,
  deleteCloudCustomLine,
  ensureUserCloudProfile,
  loadUserCloudBundle,
  saveCloudCustomBot,
  saveCloudCustomLine,
  saveCloudGame,
  saveUserCloudProgress,
  syncLeaderboardToFirestore,
} from './services/firestoreSync';
import {
  loadNoticeHistory,
  notifyApp,
  saveNoticeHistory,
  subscribeAppNotices,
  type AppNotice,
} from './utils/appNotify';
import {
  loadPostNotifPrefs,
  maybeFireScheduledDailyReminder,
  requestPushPermission,
  savePostNotifPrefs,
  type PostNotifPrefs,
} from './utils/notifications';
import {getReligionBrand} from './utils/religionBrand';
import type {
  ArchivedGame,
  BotProfile,
  ChessSettings,
  ExperienceTier,
  GambitLine,
  NavModule,
  PlayerRatings,
  UserAccountProfile,
} from './types/chess';

const DEFAULT_SETTINGS: ChessSettings = {
  religion: 'secular',
  uiTheme: 'eon-gold',
  boardTheme: 'obsidian-gold',
  pieceStyle: 'angelic',
  legalMoveDots: true,
  liveEvalBar: false,
  coordinates: true,
  premoves: true,
  autoQueen: false,
  rightClickDraw: true,
  handDrawHintLines: true,
  soundEnabled: true,
  soundVolume: 0.7,
  flipped: false,
  animationSpeed: 'normal',
  showMoveClassification: true,
  confirmResign: false,
  highlightLastMove: true,
  highlightCheck: true,
  hintArrowStyle: 'chesscom-orange',
  editFxPreset: 'off',
  voiceAutoPlay: true,
  showSuggestionArrows: true,
  showThreatArrows: false,
  analysisMaxTimeMs: 1200,
};

const DEFAULT_RATINGS: PlayerRatings = {
  bullet: 380,
  blitz: 400,
  rapid: 400,
  puzzle: 400,
  puzzleRushHigh: 0,
  streakDays: 1,
  wins: 0,
  draws: 0,
  losses: 0,
};

const ALL_THEME_CLASSES = [
  'theme-eon-gold',
  'theme-chesscom',
  'theme-heaven',
  'theme-royal-purple',
  'theme-emerald-cathedral',
  'theme-midnight-sapphire',
  'theme-crimson-rosewood',
  'dark',
] as const;

type NavSection = 'Play' | 'Train' | 'Study' | 'Club';

const NAV_SECTIONS: NavSection[] = ['Play', 'Train', 'Study', 'Club'];

const NAV_ITEMS: Array<{
  id: NavModule;
  label: string;
  section: NavSection;
}> = [
  {id: 'home', label: 'Home & Widgets', section: 'Play'},
  {id: 'bots', label: 'Play Bots', section: 'Play'},
  {id: 'coach', label: 'Coaches', section: 'Play'},
  {id: 'online', label: 'Play Online', section: 'Play'},
  {id: 'midgame', label: 'Midgame Mode', section: 'Play'},
  {id: 'otb', label: 'Pass & Play', section: 'Play'},
  {id: 'variants', label: 'Variants', section: 'Play'},
  {id: 'puzzles', label: 'Puzzles', section: 'Train'},
  {id: 'lessons', label: 'Learn', section: 'Train'},
  {id: 'gambits', label: 'Gambits & Openings', section: 'Train'},
  {id: 'checkmates', label: 'Checkmates', section: 'Train'},
  {id: 'analysis', label: 'Analysis', section: 'Study'},
  {id: 'sandbox', label: 'Board Editor', section: 'Study'},
  {id: 'reading', label: 'Daily Books', section: 'Study'},
  {id: 'community', label: 'Ranks & Passports', section: 'Club'},
];

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({...fallback, ...(JSON.parse(raw) as object)} as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavModule>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) return 'online';
    const tab = params.get('tab') as NavModule | null;
    if (tab && NAV_ITEMS.some((item) => item.id === tab)) {
      return tab;
    }
    return 'home';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const AUTH_TOKEN_KEY = 'chess_eon_auth_token_v1';

  // Persisted session token & active ChessEon account
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [accountProfile, setAccountProfile] = useState<UserAccountProfile | null>(null);
  const [restoringSession, setRestoringSession] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(AUTH_TOKEN_KEY));
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState<ChessSettings>(() =>
    loadStorage('chess_eon_settings_v1', DEFAULT_SETTINGS),
  );
  const [ratings, setRatings] = useState<PlayerRatings>(DEFAULT_RATINGS);
  const [customBots, setCustomBots] = useState<BotProfile[]>([]);
  const [customLines, setCustomLines] = useState<GambitLine[]>([]);
  const [masteryMap, setMasteryMap] = useState<Record<string, number>>({});
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [equippedBadgeId, setEquippedBadgeId] = useState<string | null>(null);
  const [botsDefeated, setBotsDefeated] = useState<string[]>([]);
  const [stampedCountries, setStampedCountries] = useState<string[]>([]);
  const [targetBotId, setTargetBotId] = useState<string | null>(null);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [postNotifPrefs, setPostNotifPrefs] = useState<PostNotifPrefs>(() => loadPostNotifPrefs());
  const pushEnabled = postNotifPrefs.enabled;
  const [toasts, setToasts] = useState<AppNotice[]>([]);
  const [notifHistory, setNotifHistory] = useState<AppNotice[]>(() => loadNoticeHistory());
  const [notifOpen, setNotifOpen] = useState(false);
  const [archive, setArchive] = useState<ArchivedGame[]>([]);
  const [analysisPgn, setAnalysisPgn] = useState<string | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const lastSyncedSnapshotRef = useRef<string>('');
  const unlockedRef = useRef<string[]>([]);
  const stampedRef = useRef<string[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const t = toastTimersRef.current.get(id);
    if (t) {
      window.clearTimeout(t);
      toastTimersRef.current.delete(id);
    }
    setToasts((curr) => curr.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    const unsub = subscribeAppNotices((notice) => {
      setNotifHistory((prev) => {
        const next = [notice, ...prev].slice(0, 40);
        saveNoticeHistory(next);
        return next;
      });
      setToasts((prev) => [...prev.slice(-2), notice]);
      const ttl =
        notice.kind === 'win' || notice.kind === 'achievement' || notice.kind === 'country'
          ? 5800
          : 4200;
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(notice.id);
        setToasts((curr) => curr.filter((item) => item.id !== notice.id));
      }, ttl);
      timers.set(notice.id, timer);
    });
    return () => {
      unsub();
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const unreadNotifCount = useMemo(
    () => notifHistory.filter((n) => !n.read).length,
    [notifHistory],
  );

  const handleMarkAllNotifsRead = useCallback(() => {
    setNotifHistory((prev) => {
      const next = prev.map((n) => (n.read ? n : {...n, read: true}));
      saveNoticeHistory(next);
      return next;
    });
  }, []);

  const handleClearNotifs = useCallback(() => {
    setNotifHistory([]);
    saveNoticeHistory([]);
  }, []);

  const handleToggleNotifCenter = useCallback(() => {
    setNotifOpen((prev) => {
      const next = !prev;
      if (next) {
        setNotifHistory((curr) => {
          if (curr.every((n) => n.read)) return curr;
          const marked = curr.map((n) => (n.read ? n : {...n, read: true}));
          saveNoticeHistory(marked);
          return marked;
        });
      }
      return next;
    });
  }, []);

  useEffect(() => {
    unlockedRef.current = unlockedAchievements;
  }, [unlockedAchievements]);

  useEffect(() => {
    stampedRef.current = stampedCountries;
  }, [stampedCountries]);

  const unlockAchievements = useCallback((ids: string[]) => {
    if (!ids || ids.length === 0) return;
    const validNew = ids.filter(
      (id) => Boolean(ACHIEVEMENT_MAP[id]) && !unlockedRef.current.includes(id),
    );
    if (validNew.length === 0) return;

    const merged = Array.from(new Set([...unlockedRef.current, ...validNew]));
    unlockedRef.current = merged;
    setUnlockedAchievements(merged);
    const first = ACHIEVEMENT_MAP[validNew[0]];
    notifyApp({
      kind: 'achievement',
      title: `Achievement Unlocked: ${first.title}`,
      subtitle: `Badge earned: ${first.badgeLabel}`,
      achievementId: validNew[0],
      actionLabel: 'Equip',
      actionType: 'equip',
      push: true,
    });
  }, []);

  const handleCountryStamped = useCallback(
    (countryCode: string, countryName: string) => {
      const code = countryCode.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || stampedRef.current.includes(code)) return;

      const merged = [...stampedRef.current, code];
      stampedRef.current = merged;
      setStampedCountries(merged);

      const flag = countryCodeToFlag(code);
      notifyApp({
        kind: 'country',
        title: `${flag} ${countryName} Passport Stamped!`,
        subtitle: `${merged.length} ${merged.length === 1 ? 'nation' : 'nations'} stamped in your World Passport`,
        flag,
        actionLabel: 'Passports',
        actionType: 'passports',
        push: true,
      });

      const earned: string[] = [];
      if (merged.length >= 1) earned.push('country-stamp-1');
      if (merged.length >= 5) earned.push('country-stamp-5');
      if (merged.length >= 15) earned.push('country-stamp-15');
      if (earned.length > 0) {
        const validNew = earned.filter(
          (id) => Boolean(ACHIEVEMENT_MAP[id]) && !unlockedRef.current.includes(id),
        );
        if (validNew.length > 0) {
          const mergedAch = Array.from(new Set([...unlockedRef.current, ...validNew]));
          unlockedRef.current = mergedAch;
          setUnlockedAchievements(mergedAch);
        }
      }
    },
    [],
  );

  // Apply active UI theme, sync document title to active religion brand, and cache preferences
  useEffect(() => {
    localStorage.setItem('chess_eon_settings_v1', JSON.stringify(settings));
    const root = document.documentElement;
    root.classList.remove(...ALL_THEME_CLASSES);

    if (settings.uiTheme === 'eon-gold') {
      root.classList.add('theme-eon-gold', 'dark');
    } else if (settings.uiTheme === 'heaven') {
      root.classList.add('theme-heaven');
    } else if (settings.uiTheme === 'dark') {
      root.classList.add('dark');
    } else if (settings.uiTheme === 'royal-purple') {
      root.classList.add('theme-royal-purple', 'dark');
    } else if (settings.uiTheme === 'emerald-cathedral') {
      root.classList.add('theme-emerald-cathedral', 'dark');
    } else if (settings.uiTheme === 'midnight-sapphire') {
      root.classList.add('theme-midnight-sapphire', 'dark');
    } else if (settings.uiTheme === 'crimson-rosewood') {
      root.classList.add('theme-crimson-rosewood', 'dark');
    } else {
      root.classList.add('theme-chesscom', 'dark');
    }

    const brand = getReligionBrand(settings.religion);
    document.title = `${brand.appName} — Interactive Chess Platform`;
  }, [settings]);

  // Debounced account progress sync to server + Firestore cloud + password-free browser snapshot
  useEffect(() => {
    if (!authToken || !accountProfile || hydratedUidRef.current !== accountProfile.uid) {
      return;
    }
    const nextSnapshot = JSON.stringify({
      settings,
      ratings,
      completedLessons,
      masteryMap,
      unlockedAchievements,
      equippedBadgeId,
      botsDefeated,
      stampedCountries,
    });
    if (nextSnapshot === lastSyncedSnapshotRef.current) return;

    const timer = window.setTimeout(() => {
      lastSyncedSnapshotRef.current = nextSnapshot;
      const mergedProfile: UserAccountProfile = {
        ...accountProfile,
        settings,
        ratings,
        completedLessons,
        masteryMap,
        unlockedAchievements,
        equippedBadgeId,
        botsDefeated,
        stampedCountries,
      };

      // Password-free durable local snapshot so progress survives updates even for local accounts
      try {
        const snapKey = `chess_eon_snap_${accountProfile.username.toLowerCase()}`;
        localStorage.setItem(
          snapKey,
          JSON.stringify({
            ratings,
            settings,
            completedLessons,
            masteryMap,
            unlockedAchievements,
            equippedBadgeId,
            botsDefeated,
            stampedCountries,
            games: archive.slice(0, 30),
            customBots: customBots.slice(0, 30),
            customLines: customLines.slice(0, 30),
            savedAt: Date.now(),
          }),
        );
      } catch {
        // Ignore storage quota errors
      }

      void syncWebsiteProgress(authToken, {
        settings,
        ratings,
        completedLessons,
        masteryMap,
        unlockedAchievements,
        equippedBadgeId,
        botsDefeated,
        stampedCountries,
      }).catch((err) => {
        console.error('Failed syncing account progress:', err);
      });
      void saveUserCloudProgress(mergedProfile);
      void syncLeaderboardToFirestore(mergedProfile);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    accountProfile,
    archive,
    authToken,
    botsDefeated,
    completedLessons,
    customBots,
    customLines,
    equippedBadgeId,
    masteryMap,
    ratings,
    settings,
    stampedCountries,
    unlockedAchievements,
  ]);

  const handleAuthenticated = useCallback((session: AuthSessionResult) => {
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, session.token);
    } catch {
      // Ignore storage quota errors
    }

    const baseSettings: ChessSettings = {
      ...DEFAULT_SETTINGS,
      ...session.profile.settings,
    };
    const baseRatings: PlayerRatings = {
      ...DEFAULT_RATINGS,
      ...session.profile.ratings,
    };
    const baseLessons = session.profile.completedLessons ?? [];
    const baseMastery = session.profile.masteryMap ?? {};
    const baseUnlocked = session.profile.unlockedAchievements ?? [];
    const baseEquipped = session.profile.equippedBadgeId ?? null;
    const baseDefeated = session.profile.botsDefeated ?? [];
    const baseCountries = session.profile.stampedCountries ?? [];
    const baseGames = session.games ?? [];
    const baseCustomBots = session.customBots ?? [];
    const baseCustomLines = session.customLines ?? [];

    // Check password-free local snapshot for any progress saved prior to a server restart
    interface LocalProgressSnapshot {
      ratings?: Partial<PlayerRatings>;
      completedLessons?: string[];
      masteryMap?: Record<string, number>;
      unlockedAchievements?: string[];
      equippedBadgeId?: string | null;
      botsDefeated?: string[];
      stampedCountries?: string[];
      games?: ArchivedGame[];
      customBots?: BotProfile[];
      customLines?: GambitLine[];
    }
    const loadSnap = (): LocalProgressSnapshot | null => {
      try {
        const rawSnap = localStorage.getItem(
          `chess_eon_snap_${session.profile.username.toLowerCase()}`,
        );
        return rawSnap ? (JSON.parse(rawSnap) as LocalProgressSnapshot) : null;
      } catch {
        return null;
      }
    };
    const snap = loadSnap();

    const mergeById = <T extends {id: string}>(primary: T[], extra: T[] | undefined): T[] => {
      if (!extra || extra.length === 0) return primary;
      const seen = new Set(primary.map((i) => i.id));
      return [...primary, ...extra.filter((i) => !seen.has(i.id))].slice(0, 30);
    };
    const mergeMastery = (
      a: Record<string, number>,
      b: Record<string, number> | undefined,
    ): Record<string, number> => {
      if (!b) return a;
      const out = {...a};
      const primaryHasQuiz = (a.quiz_done ?? 0) >= 50;
      for (const [k, v] of Object.entries(b)) {
        // Quiz calibration keys represent the latest assessment result, never Math.max
        if (k.startsWith('quiz_')) {
          if (!primaryHasQuiz || out[k] === undefined) {
            out[k] = Number(v) || 0;
          }
        } else {
          out[k] = Math.max(out[k] ?? 0, Number(v) || 0);
        }
      }
      return out;
    };

    const mergedLessons = Array.from(new Set([...baseLessons, ...(snap?.completedLessons ?? [])]));
    const mergedMastery = mergeMastery(baseMastery, snap?.masteryMap);
    const mergedUnlocked = Array.from(new Set([...baseUnlocked, ...(snap?.unlockedAchievements ?? [])]));
    const mergedEquipped = baseEquipped ?? (snap?.equippedBadgeId && mergedUnlocked.includes(snap.equippedBadgeId) ? snap.equippedBadgeId : null);
    const mergedDefeated = Array.from(new Set([...baseDefeated, ...(snap?.botsDefeated ?? [])]));
    const mergedCountries = Array.from(new Set([...baseCountries, ...(snap?.stampedCountries ?? [])]));
    const mergedRatings: PlayerRatings = snap?.ratings
      ? {
          bullet: Math.max(baseRatings.bullet, Number(snap.ratings.bullet ?? 0) || baseRatings.bullet),
          blitz: Math.max(baseRatings.blitz, Number(snap.ratings.blitz ?? 0) || baseRatings.blitz),
          rapid: Math.max(baseRatings.rapid, Number(snap.ratings.rapid ?? 0) || baseRatings.rapid),
          puzzle: Math.max(baseRatings.puzzle, Number(snap.ratings.puzzle ?? 0) || baseRatings.puzzle),
          puzzleRushHigh: Math.max(baseRatings.puzzleRushHigh, Number(snap.ratings.puzzleRushHigh ?? 0) || 0),
          streakDays: Math.max(baseRatings.streakDays, Number(snap.ratings.streakDays ?? 0) || 1),
          wins: Math.max(baseRatings.wins, Number(snap.ratings.wins ?? 0) || 0),
          draws: Math.max(baseRatings.draws, Number(snap.ratings.draws ?? 0) || 0),
          losses: Math.max(baseRatings.losses, Number(snap.ratings.losses ?? 0) || 0),
        }
      : baseRatings;
    const mergedGames = mergeById(baseGames, snap?.games);
    const mergedBots = mergeById(baseCustomBots, snap?.customBots);
    const mergedLines = mergeById(baseCustomLines, snap?.customLines);

    lastSyncedSnapshotRef.current = JSON.stringify({
      settings: baseSettings,
      ratings: mergedRatings,
      completedLessons: mergedLessons,
      masteryMap: mergedMastery,
      unlockedAchievements: mergedUnlocked,
      equippedBadgeId: mergedEquipped,
      botsDefeated: mergedDefeated,
      stampedCountries: mergedCountries,
    });
    hydratedUidRef.current = session.profile.uid;
    unlockedRef.current = mergedUnlocked;
    stampedRef.current = mergedCountries;

    const fullProfile: UserAccountProfile = {
      ...session.profile,
      settings: baseSettings,
      ratings: mergedRatings,
      completedLessons: mergedLessons,
      masteryMap: mergedMastery,
      unlockedAchievements: mergedUnlocked,
      equippedBadgeId: mergedEquipped,
      botsDefeated: mergedDefeated,
      stampedCountries: mergedCountries,
    };

    setAuthToken(session.token);
    setAccountProfile(fullProfile);
    setSettings(baseSettings);
    setRatings(mergedRatings);
    setCompletedLessons(mergedLessons);
    setMasteryMap(mergedMastery);
    setUnlockedAchievements(mergedUnlocked);
    setEquippedBadgeId(mergedEquipped);
    setBotsDefeated(mergedDefeated);
    setStampedCountries(mergedCountries);
    setArchive(mergedGames);
    setCustomBots(mergedBots);
    setCustomLines(mergedLines);

    // If local snapshot had extra progress after a container restart, push it straight to server
    if (
      mergedLessons.length > baseLessons.length ||
      mergedDefeated.length > baseDefeated.length ||
      mergedUnlocked.length > baseUnlocked.length ||
      mergedCountries.length > baseCountries.length
    ) {
      void syncWebsiteProgress(session.token, {
        settings: baseSettings,
        ratings: mergedRatings,
        completedLessons: mergedLessons,
        masteryMap: mergedMastery,
        unlockedAchievements: mergedUnlocked,
        equippedBadgeId: mergedEquipped,
        botsDefeated: mergedDefeated,
        stampedCountries: mergedCountries,
      }).catch(() => {});
    }

    // For verified Google users, ensure Firestore has their full cloud backup & merge newer cloud progress
    if (auth.currentUser && auth.currentUser.emailVerified) {
      void (async () => {
        const cloud = await loadUserCloudBundle();
        if (!cloud) {
          await ensureUserCloudProfile(fullProfile);
          await syncLeaderboardToFirestore(fullProfile);
          for (const g of mergedGames.slice(0, 15)) {
            await saveCloudGame(g);
          }
          for (const b of mergedBots.slice(0, 15)) {
            await saveCloudCustomBot(b);
          }
          for (const l of mergedLines.slice(0, 15)) {
            await saveCloudCustomLine(l);
          }
          return;
        }

        const cLessons = Array.from(new Set([...mergedLessons, ...cloud.profile.completedLessons]));
        const cUnlocked = Array.from(
          new Set([...mergedUnlocked, ...(cloud.profile.unlockedAchievements ?? [])]),
        );
        const cDefeated = Array.from(
          new Set([...mergedDefeated, ...(cloud.profile.botsDefeated ?? [])]),
        );
        const cCountries = Array.from(
          new Set([...mergedCountries, ...(cloud.profile.stampedCountries ?? [])]),
        );
        const cMastery = mergeMastery(mergedMastery, cloud.profile.masteryMap);
        const cRatings: PlayerRatings = {
          bullet: Math.max(mergedRatings.bullet, cloud.profile.ratings.bullet),
          blitz: Math.max(mergedRatings.blitz, cloud.profile.ratings.blitz),
          rapid: Math.max(mergedRatings.rapid, cloud.profile.ratings.rapid),
          puzzle: Math.max(mergedRatings.puzzle, cloud.profile.ratings.puzzle),
          puzzleRushHigh: Math.max(mergedRatings.puzzleRushHigh, cloud.profile.ratings.puzzleRushHigh),
          streakDays: Math.max(mergedRatings.streakDays, cloud.profile.ratings.streakDays),
          wins: Math.max(mergedRatings.wins, cloud.profile.ratings.wins),
          draws: Math.max(mergedRatings.draws, cloud.profile.ratings.draws),
          losses: Math.max(mergedRatings.losses, cloud.profile.ratings.losses),
        };
        const cGames = mergeById(mergedGames, cloud.games);
        const cBots = mergeById(mergedBots, cloud.customBots);
        const cLines = mergeById(mergedLines, cloud.customLines);
        const cEquipped = mergedEquipped ?? cloud.profile.equippedBadgeId ?? null;

        if (hydratedUidRef.current !== session.profile.uid) return;
        unlockedRef.current = cUnlocked;
        stampedRef.current = cCountries;
        setRatings(cRatings);
        setCompletedLessons(cLessons);
        setMasteryMap(cMastery);
        setUnlockedAchievements(cUnlocked);
        setEquippedBadgeId(cEquipped);
        setBotsDefeated(cDefeated);
        setStampedCountries(cCountries);
        setArchive(cGames);
        setCustomBots(cBots);
        setCustomLines(cLines);

        const reconciled: UserAccountProfile = {
          ...fullProfile,
          ratings: cRatings,
          completedLessons: cLessons,
          masteryMap: cMastery,
          unlockedAchievements: cUnlocked,
          equippedBadgeId: cEquipped,
          botsDefeated: cDefeated,
          stampedCountries: cCountries,
        };
        lastSyncedSnapshotRef.current = JSON.stringify({
          settings: baseSettings,
          ratings: cRatings,
          completedLessons: cLessons,
          masteryMap: cMastery,
          unlockedAchievements: cUnlocked,
          equippedBadgeId: cEquipped,
          botsDefeated: cDefeated,
          stampedCountries: cCountries,
        });
        await saveUserCloudProgress(reconciled);
        await syncLeaderboardToFirestore(reconciled);
        void syncWebsiteProgress(session.token, {
          settings: baseSettings,
          ratings: cRatings,
          completedLessons: cLessons,
          masteryMap: cMastery,
          unlockedAchievements: cUnlocked,
          equippedBadgeId: cEquipped,
          botsDefeated: cDefeated,
          stampedCountries: cCountries,
        }).catch(() => {});
      })();
    }
  }, []);

  // Restore active session on page reload; seamlessly re-authenticate Google users after server updates
  useEffect(() => {
    let cancelled = false;

    const tryRestoreFromFirebase = async (): Promise<boolean> => {
      const fbUser = auth.currentUser;
      if (!fbUser) return false;
      try {
        const idToken = await fbUser.getIdToken();
        const check = await authenticateWithFirebaseToken({idToken, mode: 'check'});
        if (check.status === 'authenticated') {
          if (!cancelled) handleAuthenticated(check);
          return true;
        }
        const cloud = await loadUserCloudBundle();
        if (cloud) {
          const restored = await authenticateWithFirebaseToken({
            idToken,
            mode: 'complete',
            username: cloud.profile.username || check.suggestedUsername,
            displayName: cloud.profile.displayName || check.suggestedDisplayName,
            avatarEmblem: cloud.profile.avatarEmblem || 'k',
            startingElo: cloud.profile.ratings?.rapid ?? 1200,
            guildMotto: cloud.profile.guildMotto || 'Clarity guides every square.',
            settings: {
              ...DEFAULT_SETTINGS,
              ...cloud.profile.settings,
            },
            cloudSeed: {
              ratings: cloud.profile.ratings,
              completedLessons: cloud.profile.completedLessons,
              masteryMap: cloud.profile.masteryMap,
              unlockedAchievements: cloud.profile.unlockedAchievements,
              equippedBadgeId: cloud.profile.equippedBadgeId,
              botsDefeated: cloud.profile.botsDefeated,
              stampedCountries: cloud.profile.stampedCountries,
              games: cloud.games,
              customBots: cloud.customBots,
              customLines: cloud.customLines,
            },
          });
          if (restored.status === 'authenticated') {
            if (!cancelled) handleAuthenticated(restored);
            return true;
          }
        }
      } catch {
        // Fall through to login screen if offline or revoked
      }
      return false;
    };

    let savedToken: string | null = null;
    try {
      savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      savedToken = null;
    }

    const waitForAuthOnce = () =>
      new Promise<void>((resolve) => {
        const unsub = onAuthStateChanged(auth, () => {
          unsub();
          resolve();
        });
      });

    void (async () => {
      if (savedToken) {
        try {
          const session = await fetchMySession(savedToken);
          await waitForAuthOnce();
          if (!cancelled) {
            handleAuthenticated(session);
            setRestoringSession(false);
          }
          return;
        } catch {
          try {
            localStorage.removeItem(AUTH_TOKEN_KEY);
          } catch {
            // Ignore
          }
        }
      }
      await waitForAuthOnce();
      await tryRestoreFromFirebase();
      if (!cancelled) {
        setRestoringSession(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handleAuthenticated]);

  const handleEquipBadge = useCallback(
    (badgeId: string | null) => {
      if (badgeId && !unlockedRef.current.includes(badgeId)) return;
      setEquippedBadgeId(badgeId);
      setAccountProfile((prev) => (prev ? {...prev, equippedBadgeId: badgeId} : prev));
      if (badgeId && ACHIEVEMENT_MAP[badgeId]) {
        notifyApp({
          kind: 'achievement',
          title: `Equipped: ${ACHIEVEMENT_MAP[badgeId].badgeLabel}`,
          subtitle: 'Displayed next to your name across ChessEon.',
          achievementId: badgeId,
        });
      }
    },
    [],
  );

  const handleNoticeAction = useCallback(
    (notice: AppNotice) => {
      if (notice.actionType === 'equip' && notice.achievementId) {
        handleEquipBadge(notice.achievementId);
      } else if (notice.actionType === 'passports') {
        setActiveNav('community');
      } else if (notice.actionType === 'analysis') {
        setActiveNav('analysis');
      } else if (notice.actionType === 'puzzles') {
        setActiveNav('puzzles');
      }
    },
    [handleEquipBadge],
  );

  const handleUpdateAccountProfile = async (patch: {
    username: string;
    displayName: string;
    avatarEmblem: string;
    experienceTier: ExperienceTier;
    guildMotto: string;
  }) => {
    if (!authToken || !accountProfile) return;
    const res = await updateWebsiteProfileDetails(authToken, {
      ...patch,
      equippedBadgeId,
    });
    const nextProfile: UserAccountProfile = {
      ...res.profile,
      settings,
      ratings,
      completedLessons,
      masteryMap,
      unlockedAchievements,
      equippedBadgeId,
      botsDefeated,
      stampedCountries,
    };
    setAccountProfile(nextProfile);
    void saveUserCloudProgress(nextProfile);
    void syncLeaderboardToFirestore(nextProfile);
  };

  const handleSignOut = () => {
    setSettingsOpen(false);
    hydratedUidRef.current = null;
    lastSyncedSnapshotRef.current = '';
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // Ignore
    }
    setAuthToken(null);
    setAccountProfile(null);
    void signOutAccount().catch(() => {});
  };

  const handleSaveArchive = (game: ArchivedGame) => {
    setArchive((prev) => [game, ...prev].slice(0, 30));
    setRatings((prev) => {
      const won =
        (game.result === '1-0' && game.playerColor === 'w') ||
        (game.result === '0-1' && game.playerColor === 'b');
      const draw = game.result === '1/2-1/2';
      return {
        ...prev,
        wins: prev.wins + (won ? 1 : 0),
        draws: prev.draws + (draw ? 1 : 0),
        losses: prev.losses + (!won && !draw ? 1 : 0),
      };
    });
    if (authToken) {
      void saveArchivedGameToAccount(authToken, game).catch((err) =>
        console.error('Failed saving game archive:', err),
      );
    }
    void saveCloudGame(game);
  };

  const handleOnlineGameComplete = (
    game: ArchivedGame,
    category: 'bullet' | 'blitz' | 'rapid',
    delta: number,
  ) => {
    handleSaveArchive(game);
    setRatings((prev) => ({
      ...prev,
      [category]: Math.max(100, prev[category] + delta),
    }));
    const won =
      (game.result === '1-0' && game.playerColor === 'w') ||
      (game.result === '0-1' && game.playerColor === 'b');
    const draw = game.result === '1/2-1/2';
    const sign = delta >= 0 ? `+${delta}` : `${delta}`;
    const opponentLabel = game.playerColor === 'w' ? game.blackName : game.whiteName;
    notifyApp({
      kind: won ? 'win' : draw ? 'info' : 'warning',
      title: won
        ? `Victory vs ${opponentLabel}!`
        : draw
          ? `Draw vs ${opponentLabel}`
          : `Game Over vs ${opponentLabel}`,
      subtitle: `${category.toUpperCase()} rating ${sign} Elo • Saved to archive`,
      push: won,
    });
  };

  const handleOpenAnalysis = (pgn: string) => {
    setAnalysisPgn(pgn);
    setActiveNav('analysis');
  };

  const handleSaveCustomBot = (bot: BotProfile) => {
    setCustomBots((prev) => [bot, ...prev]);
    notifyApp({
      kind: 'correct',
      title: `Bot Saved: ${bot.name}`,
      subtitle: `Rated ${bot.elo} Elo • Ready to challenge anytime`,
    });
    if (authToken) {
      void saveCustomBotToAccount(authToken, bot).catch((err) =>
        console.error('Failed saving custom bot:', err),
      );
    }
    void saveCloudCustomBot(bot);
  };

  const handleDeleteCustomBot = (id: string) => {
    setCustomBots((prev) => prev.filter((b) => b.id !== id));
    notifyApp({
      kind: 'info',
      title: 'Custom Bot Removed',
      subtitle: 'Deleted from your saved roster.',
    });
    if (authToken) {
      void deleteCustomBotFromAccount(authToken, id).catch((err) =>
        console.error('Failed deleting custom bot:', err),
      );
    }
    void deleteCloudCustomBot(id);
  };

  const handleSaveCustomLine = (line: GambitLine) => {
    setCustomLines((prev) => [line, ...prev]);
    notifyApp({
      kind: 'correct',
      title: `Repertoire Line Saved: ${line.name}`,
      subtitle: 'Added to your custom openings & gambits.',
    });
    unlockAchievements(['custom-repertoire']);
    if (authToken) {
      void saveCustomLineToAccount(authToken, line).catch((err) =>
        console.error('Failed saving custom line:', err),
      );
    }
    void saveCloudCustomLine(line);
  };

  const handleDeleteCustomLine = (id: string) => {
    setCustomLines((prev) => prev.filter((l) => l.id !== id));
    notifyApp({
      kind: 'info',
      title: 'Custom Line Deleted',
      subtitle: 'Removed from your repertoire.',
    });
    if (authToken) {
      void deleteCustomLineFromAccount(authToken, id).catch((err) =>
        console.error('Failed deleting custom line:', err),
      );
    }
    void deleteCloudCustomLine(id);
  };

  const resolvedNavItems = useMemo(() => {
    const readingLabel =
      settings.religion === 'christian'
        ? 'Bible & Books'
        : settings.religion === 'islam'
          ? 'Quran & Books'
          : settings.religion === 'secular'
            ? 'Free Books'
            : 'Daily Reading';
    return NAV_ITEMS.map((item) =>
      item.id === 'reading' ? {...item, label: readingLabel} : item,
    );
  }, [settings.religion]);

  const totalCountriesAvailable = useMemo(
    () => buildCountryPassports(settings.religion ?? 'secular').length,
    [settings.religion],
  );

  const handleUpdatePostNotifPrefs = useCallback((next: PostNotifPrefs) => {
    setPostNotifPrefs(next);
    savePostNotifPrefs(next);
  }, []);

  const handleTogglePush = useCallback(async () => {
    if (!pushEnabled) {
      const perm = await requestPushPermission();
      const next: PostNotifPrefs = {...postNotifPrefs, enabled: true};
      setPostNotifPrefs(next);
      savePostNotifPrefs(next);
      notifyApp({
        kind: 'info',
        title: perm === 'granted' ? 'Post Notifications Enabled' : 'Top Bar Alerts Active',
        subtitle:
          perm === 'granted'
            ? 'Browser & popup alerts are turned on for wins, puzzles, and passports.'
            : 'Floating top popups are active across the entire app.',
      });
    } else {
      const next: PostNotifPrefs = {...postNotifPrefs, enabled: false};
      setPostNotifPrefs(next);
      savePostNotifPrefs(next);
      notifyApp({
        kind: 'info',
        title: 'Push Alerts Paused',
        subtitle: 'In-app top popups stay active. Resume push alerts anytime from the bell.',
      });
    }
  }, [postNotifPrefs, pushEnabled]);

  // Quietly check for the user's scheduled daily puzzle/streak post notification
  useEffect(() => {
    const checkReminder = () => {
      if (!accountProfile) return;
      maybeFireScheduledDailyReminder(ratings.streakDays, (title, body) => {
        notifyApp({
          kind: 'streak',
          title,
          subtitle: body,
          actionLabel: 'Puzzles',
          actionType: 'puzzles',
        });
      });
    };
    const initial = window.setTimeout(checkReminder, 4000);
    const interval = window.setInterval(checkReminder, 60_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [accountProfile, postNotifPrefs, ratings.streakDays]);

  const handleSendTestNotification = useCallback(() => {
    void requestPushPermission().then((perm) => {
      notifyApp({
        kind: 'win',
        title: 'ChessEon Live Notification',
        subtitle:
          perm === 'granted'
            ? 'Test alert sent! Wins, correct moves, puzzles, and badges pop up on top.'
            : 'Top popup alert is live across every mode in ChessEon!',
        push: true,
        channel: 'wins',
        url: '/?tab=home',
      });
    });
  }, []);

  const handleChallengeCountryBot = useCallback((botId: string) => {
    setTargetBotId(botId);
    setActiveNav('bots');
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setCmdPaletteOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (notifOpen) {
          setNotifOpen(false);
        } else if (widgetsOpen) {
          setWidgetsOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || cmdPaletteOpen) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setSettings((p) => ({...p, flipped: !p.flipped}));
        notifyApp({kind: 'info', title: 'Board Flipped', subtitle: 'Orientation rotated White ↔ Black.'});
      } else if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setSettings((p) => ({...p, zenMode: !p.zenMode}));
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [cmdPaletteOpen, mobileMenuOpen, notifOpen, settingsOpen, shortcutsOpen, widgetsOpen]);

  if (restoringSession && (!authToken || !accountProfile)) {
    return (
      <div className="min-h-dvh bg-[#0D1117] text-[#EEF2F6] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <ChessComBrandLogo uiTheme={settings.uiTheme} religion={settings.religion} />
          <p className="text-xs text-[#9BA6B2] animate-pulse">Restoring your session...</p>
        </div>
      </div>
    );
  }

  // Mandatory ChessEon Account Sign-In / Registration Gate
  if (!authToken || !accountProfile) {
    return (
      <>
        <TopNotificationOverlay
          toasts={toasts}
          onDismiss={dismissToast}
          onAction={handleNoticeAction}
        />
        <AccountGate
          defaultSettings={settings}
          onAuthenticated={handleAuthenticated}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeMeta = resolvedNavItems.find((n) => n.id === activeNav) ?? resolvedNavItems[0];
  const emblemPiece =
    (['k', 'q', 'n', 'b', 'r', 'p'].find((c) =>
      accountProfile.avatarEmblem.toLowerCase().startsWith(c),
    ) as 'k' | 'q' | 'n' | 'b' | 'r' | 'p') ?? 'k';

  return (
    <div className="min-h-dvh flex bg-[#0D1117] text-[#EEF2F6]">
      {settings.zenMode && (
        <button
          type="button"
          onClick={() => setSettings((p) => ({...p, zenMode: false}))}
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-lg bg-[#161B22]/90 hover:bg-[#21262D] border border-[#D4A135]/70 text-xs font-bold text-[#FACC15] backdrop-blur cursor-pointer"
        >
          Exit Zen Mode
        </button>
      )}
      {/* Desktop Left Sidebar */}
      <aside className={`${settings.zenMode ? 'hidden' : 'hidden lg:flex'} lg:sticky lg:top-0 lg:h-dvh flex-col w-56 shrink-0 bg-[#131820] border-r border-[#242B35] py-4 px-3 justify-between gap-4`}>
        <div className="flex flex-col min-h-0 flex-1 gap-4">
          {/* Brand Wordmark */}
          <div className="px-2 pt-0.5 shrink-0">
            <ChessComBrandLogo uiTheme={settings.uiTheme} religion={settings.religion} />
          </div>

          <nav className="flex-1 overflow-y-auto pr-0.5 space-y-4" aria-label="Main modules">
            {NAV_SECTIONS.map((section) => {
              const items = resolvedNavItems.filter((item) => item.section === section);
              return (
                <div key={section} className="space-y-1">
                  <div className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E7681]">
                    {section}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((item) => {
                      const active = activeNav === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveNav(item.id)}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#21262D] text-[#F0F3F6] font-bold shadow-[inset_0_0_0_1px_rgba(212,161,53,0.28)]'
                              : 'text-[#C9D1D9] hover:bg-[#1A2029] hover:text-[#F0F3F6] font-medium'
                          }`}
                        >
                          <ChessComNavIcon id={item.id} className="w-5 h-5 shrink-0" />
                          <span className="text-[13px] truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Compact Account & Install Card */}
        <div className="space-y-2 shrink-0 pt-2 border-t border-[#242B35]">
          <div className="px-2 py-2 rounded-lg bg-[#0D1117]/80 space-y-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#21262D] flex items-center justify-center shrink-0">
                <PieceSvg
                  type={emblemPiece}
                  color="w"
                  styleId={settings.pieceStyle}
                  className="w-5 h-5"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#F0F3F6] truncate leading-tight">
                  {accountProfile.displayName}
                </div>
                <div className="text-[10px] text-[#8B949E] truncate">
                  @{accountProfile.username}
                </div>
              </div>
            </div>
            {equippedBadgeId && (
              <div className="pl-0.5">
                <EquippedBadgeTag badgeId={equippedBadgeId} compact />
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-[#242B35]/80 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-[#22C55E] font-bold">
                {ratings.blitz} <span className="font-sans font-medium text-[#8B949E]">Blitz</span>
              </span>
              <span className="text-[#8B949E]">
                {ratings.wins}W·{ratings.losses}L
              </span>
            </div>
          </div>

          <PWAInstallButton religion={settings.religion} />

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold text-[#C9D1D9] hover:text-[#F0F3F6] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-[#8B949E]" />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      {/* Tablet Slim Icon Rail (iPad & Android Tablets) */}
      <aside
        aria-label="Tablet navigation"
        className={`${settings.zenMode ? 'hidden' : 'hidden md:flex lg:hidden'} md:sticky md:top-0 md:h-dvh flex-col items-center w-[68px] shrink-0 bg-[#131820] border-r border-[#242B35] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] px-2 justify-between gap-2`}
      >
        <button
          type="button"
          onClick={() => setActiveNav('bots')}
          title={getReligionBrand(settings.religion).appName}
          aria-label="Go to Play Bots"
          className="w-11 h-11 rounded-xl bg-[#21262D] border border-[#30363D] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <PieceSvg
            type={emblemPiece}
            color="w"
            styleId={settings.pieceStyle}
            className="w-6 h-6"
          />
        </button>

        <nav
          className="flex-1 w-full overflow-y-auto no-scrollbar py-1 flex flex-col items-center gap-1"
          aria-label="Modules"
        >
          {resolvedNavItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#21262D] text-[#F0F3F6] shadow-[inset_0_0_0_1px_rgba(212,161,53,0.45)]'
                    : 'text-[#C9D1D9] hover:bg-[#1A2029]'
                }`}
              >
                <ChessComNavIcon id={item.id} className="w-5 h-5" />
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-1.5 shrink-0 pt-2 border-t border-[#242B35] w-full">
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Shortcuts & Device Guide (?)"
            aria-label="Open shortcuts and device guide"
            className="w-11 h-11 rounded-xl bg-[#0D1117]/80 hover:bg-[#21262D] border border-[#2A323D] flex items-center justify-center text-[#9BA6B2] hover:text-[#FACC15] cursor-pointer"
          >
            <Keyboard className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="Settings"
            aria-label="Open settings"
            className="w-11 h-11 rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] flex items-center justify-center text-[#C9D1D9] hover:text-[#F0F3F6] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] animate-backdrop-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[min(18rem,86vw)] bg-[#131820] border-r border-[#242B35] h-full pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-4 overflow-y-auto overscroll-contain flex flex-col justify-between gap-4 animate-drawer-left-in">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <ChessComBrandLogo uiTheme={settings.uiTheme} religion={settings.religion} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-10 h-10 rounded-xl bg-[#21262D] border border-[#30363D] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close navigation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-4">
                {NAV_SECTIONS.map((section) => {
                  const items = resolvedNavItems.filter((item) => item.section === section);
                  return (
                    <div key={section} className="space-y-1">
                      <div className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E7681]">
                        {section}
                      </div>
                      <div className="space-y-0.5">
                        {items.map((item) => {
                          const active = activeNav === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setActiveNav(item.id);
                                setMobileMenuOpen(false);
                              }}
                              aria-current={active ? 'page' : undefined}
                              className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer ${
                                active
                                  ? 'bg-[#21262D] text-[#F0F3F6] font-bold shadow-[inset_0_0_0_1px_rgba(212,161,53,0.28)]'
                                  : 'text-[#C9D1D9] hover:bg-[#1A2029]'
                              }`}
                            >
                              <ChessComNavIcon id={item.id} className="w-5 h-5 shrink-0" />
                              <span className="text-[13px] font-semibold">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2.5 border-t border-[#242B35] pt-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0 font-bold text-[#F0F3F6]">
                  <span className="truncate">{accountProfile.displayName}</span>
                  <EquippedBadgeTag badgeId={equippedBadgeId} compact />
                </div>
                <span className="font-mono text-[11px] font-bold text-[#22C55E] tabular-nums shrink-0">
                  {ratings.blitz}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShortcutsOpen(true);
                  }}
                  className="min-h-[44px] px-2.5 rounded-xl bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#C9D1D9] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Keyboard className="w-3.5 h-3.5 text-[#D4A135]" />
                  <span>Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="min-h-[44px] px-2.5 rounded-xl bg-[#21262D] border border-[#30363D] text-xs font-semibold text-[#F0F3F6] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-[#9BA6B2]" />
                  <span>Settings</span>
                </button>
              </div>
              <PWAInstallButton religion={settings.religion} />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Unified Sticky Top Bar (Phone, Tablet & PC — zero double stacking) */}
        <header
          className={`sticky top-0 z-30 border-b border-[#242B35] bg-[#131820]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] shrink-0 ${
            settings.zenMode ? 'hidden' : 'block'
          }`}
        >
          <div className="px-3 sm:px-5 lg:px-6 h-[52px] flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-x-auto no-scrollbar text-xs">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden w-10 h-10 -ml-1 rounded-xl bg-[#21262D] border border-[#30363D] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <span className="hidden lg:inline text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6E7681] shrink-0">
                {activeMeta.section}
              </span>
              <span className="hidden lg:inline text-[#30363D] shrink-0" aria-hidden="true">/</span>
              <h1 className="font-display text-sm font-bold text-[#F0F3F6] truncate shrink-0">
                {activeMeta.label}
              </h1>

              <span className="hidden sm:inline text-[#30363D] shrink-0" aria-hidden="true">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#FACC15] tabular-nums shrink-0">
                <Flame className="w-3.5 h-3.5" />
                {ratings.streakDays}d
              </span>
              <span className="hidden md:inline text-[#30363D] shrink-0" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('community')}
                className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer tabular-nums"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>
                  {stampedCountries.length}/{totalCountriesAvailable}
                </span>
              </button>
              <span className="hidden xl:inline text-[#30363D] shrink-0" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('puzzles')}
                className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer"
              >
                <Puzzle className="w-3.5 h-3.5 text-[#FB923C]" />
                <span>Daily Puzzle</span>
              </button>
              <span className="hidden xl:inline text-[#30363D] shrink-0" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('reading')}
                className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FACC15]" />
                <span>
                  {settings.religion === 'christian'
                    ? 'Bible'
                    : settings.religion === 'islam'
                      ? 'Quran'
                      : 'Free Books'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCmdPaletteOpen(true)}
                aria-label="Quick search and jump (Cmd+K)"
                className="h-9 min-w-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-lg bg-[#0D1117]/80 hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-medium text-[#9BA6B2] hover:text-[#F0F3F6] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5 text-[#D4A135]" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden lg:inline font-mono text-[9px] text-[#6E7681] ml-0.5">⌘K</kbd>
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                title="Shortcuts & Device Guide (?)"
                aria-label="Shortcuts and device guide"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#0D1117]/80 hover:bg-[#21262D] border border-[#2A323D] text-[#9BA6B2] hover:text-[#FACC15] cursor-pointer shrink-0"
              >
                <Keyboard className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWidgetsOpen(true)}
                aria-label="Open widgets"
                className="h-9 min-w-[36px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[11px] font-bold text-[#F0F3F6] cursor-pointer shrink-0 whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="hidden sm:inline">Widgets</span>
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={handleToggleNotifCenter}
                  title="Notifications"
                  aria-label={`Notifications${unreadNotifCount > 0 ? ` (${unreadNotifCount} unread)` : ''}`}
                  aria-expanded={notifOpen}
                  className={`relative h-9 w-9 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${
                    notifOpen || unreadNotifCount > 0
                      ? 'bg-[#1D2E25] border-[#22C55E]/50 text-[#86EFAC]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6]'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#22C55E] text-[#052E16] text-[9px] font-extrabold flex items-center justify-center leading-none border border-[#131820]">
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </span>
                  )}
                </button>
                <NotificationCenterPopover
                  open={notifOpen}
                  history={notifHistory}
                  pushEnabled={pushEnabled}
                  onClose={() => setNotifOpen(false)}
                  onTogglePush={() => void handleTogglePush()}
                  onSendTest={handleSendTestNotification}
                  onMarkAllRead={handleMarkAllNotifsRead}
                  onClear={handleClearNotifs}
                  onAction={handleNoticeAction}
                />
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open board and gameplay settings"
                className="lg:hidden h-9 w-9 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] flex items-center justify-center text-[#EEF2F6] cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4 text-[#9BA6B2]" />
              </button>
            </div>
          </div>
        </header>

        {/* Module Viewport */}
        <main
          className={`flex-1 overflow-y-auto px-3.5 pt-3.5 sm:p-6 lg:p-7 ${
            settings.zenMode
              ? 'pb-[max(1.5rem,env(safe-area-inset-bottom))]'
              : 'pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-7'
          }`}
        >
          <div key={activeNav} className="max-w-[1360px] mx-auto animate-panel-in">
            {activeNav === 'home' && (
              <HomeWidgetsModule
                settings={settings}
                ratings={ratings}
                accountProfile={accountProfile}
                equippedBadgeId={equippedBadgeId}
                completedLessons={completedLessons}
                masteryMap={masteryMap}
                unlockedAchievements={unlockedAchievements}
                stampedCountries={stampedCountries}
                notifHistory={notifHistory}
                postNotifPrefs={postNotifPrefs}
                onUpdatePostNotifPrefs={handleUpdatePostNotifPrefs}
                onRequestPush={requestPushPermission}
                onNavigate={(tab) => setActiveNav(tab)}
                onChallengeCountryBot={handleChallengeCountryBot}
                onNoticeAction={handleNoticeAction}
              />
            )}

            {activeNav === 'online' && (
              <OnlinePlayModule
                settings={settings}
                ratings={ratings}
                accountProfile={{...accountProfile, equippedBadgeId}}
                onGameComplete={handleOnlineGameComplete}
                onOpenAnalysis={handleOpenAnalysis}
                onAchievementUnlock={unlockAchievements}
              />
            )}

            {activeNav === 'otb' && (
              <PassAndPlayModule
                settings={settings}
                onFlipBoard={() => setSettings((p) => ({...p, flipped: !p.flipped}))}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
              />
            )}

            {activeNav === 'bots' && (
              <BotsModule
                settings={settings}
                customBots={customBots}
                equippedBadgeId={equippedBadgeId}
                botsDefeated={botsDefeated}
                initialBotId={targetBotId}
                onClearInitialBot={() => setTargetBotId(null)}
                onCountryStamped={handleCountryStamped}
                onSaveCustomBot={handleSaveCustomBot}
                onDeleteCustomBot={handleDeleteCustomBot}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
                onOpenSettings={() => setSettingsOpen(true)}
                onChangeReligion={(religion) => setSettings((p) => ({...p, religion}))}
                onAchievementUnlock={unlockAchievements}
                onBotDefeated={(botId) =>
                  setBotsDefeated((prev) => (prev.includes(botId) ? prev : [...prev, botId]))
                }
              />
            )}

            {activeNav === 'coach' && (
              <CoachModule
                settings={settings}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
              />
            )}

            {activeNav === 'midgame' && (
              <MidgameModule
                settings={settings}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
              />
            )}

            {activeNav === 'gambits' && (
              <GambitsModule
                settings={settings}
                customLines={customLines}
                masteryMap={masteryMap}
                streakDays={ratings.streakDays}
                onSaveCustomLine={handleSaveCustomLine}
                onDeleteCustomLine={handleDeleteCustomLine}
                onUpdateMastery={(id, pct) => {
                  const nextMap = {...masteryMap, [id]: pct};
                  setMasteryMap(nextMap);
                  if (pct >= 100) {
                    const earned = ['first-gambit'];
                    if (id === 'alien-gambit') earned.push('alien-gambit-master');
                    const masteredCount = Object.entries(nextMap).filter(
                      ([k, v]) => !k.startsWith('quiz_') && v >= 100,
                    ).length;
                    if (masteredCount >= 5) earned.push('five-gambits');
                    unlockAchievements(earned);
                  }
                }}
              />
            )}

            {activeNav === 'variants' && (
              <VariantsModule
                settings={settings}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
              />
            )}

            {activeNav === 'puzzles' && (
              <PuzzlesModule
                settings={settings}
                puzzleRating={ratings.puzzle}
                puzzleRushHigh={ratings.puzzleRushHigh}
                onUpdatePuzzleRating={(delta) =>
                  setRatings((prev) => ({
                    ...prev,
                    puzzle: Math.max(400, prev.puzzle + delta),
                  }))
                }
                onUpdateRushHigh={(score) => {
                  setRatings((prev) => ({
                    ...prev,
                    puzzleRushHigh: Math.max(prev.puzzleRushHigh, score),
                  }));
                  if (score >= 10) {
                    unlockAchievements(['puzzle-rush-10']);
                  }
                }}
                onDailySolved={() => unlockAchievements(['daily-puzzle-win'])}
                onVisionBest={(score) => {
                  if (score >= 20) unlockAchievements(['vision-20']);
                }}
              />
            )}

            {activeNav === 'lessons' && (
              <LessonsModule
                settings={settings}
                completedLessons={completedLessons}
                masteryMap={masteryMap}
                playerElo={ratings.rapid}
                userUid={accountProfile?.uid}
                onSaveQuizResult={(summary) => {
                  setMasteryMap((prev) => ({...prev, ...summary.masteryPatch}));
                  // If the player hasn't played online games yet, also update their starting ratings
                  // so a recalibrated lower Elo (e.g. 250 instead of 1600) takes effect immediately.
                  setRatings((prev) => {
                    const totalGames = (prev.wins ?? 0) + (prev.draws ?? 0) + (prev.losses ?? 0);
                    if (totalGames > 0) return prev;
                    return {
                      ...prev,
                      rapid: summary.calibratedElo,
                      blitz: summary.calibratedElo,
                      bullet: summary.calibratedElo,
                    };
                  });
                }}
                onCompleteLesson={(id) => {
                  const nextCompleted = completedLessons.includes(id)
                    ? completedLessons
                    : [...completedLessons, id];
                  setCompletedLessons(nextCompleted);

                  const earned = ['first-lesson'];
                  const lessonMeta = CHESS_LESSONS.find((l) => l.id === id);
                  if (lessonMeta) {
                    const rowLessons = CHESS_LESSONS.filter((l) => l.rowId === lessonMeta.rowId);
                    if (rowLessons.every((l) => nextCompleted.includes(l.id))) {
                      earned.push('row-crown');
                    }
                  }
                  unlockAchievements(earned);
                }}
                onOpenCheckmates={() => setActiveNav('checkmates')}
              />
            )}

            {activeNav === 'checkmates' && (
              <CheckmatesModule settings={settings} onOpenAnalysis={handleOpenAnalysis} />
            )}

            {activeNav === 'reading' && (
              <ReadingModule
                settings={settings}
                onChangeReligion={(religion) => setSettings((p) => ({...p, religion}))}
                onReadDaily={() => unlockAchievements(['daily-reader'])}
              />
            )}

            {activeNav === 'sandbox' && (
              <SandboxModule settings={settings} onOpenAnalysis={handleOpenAnalysis} />
            )}

            {activeNav === 'analysis' && (
              <AnalysisModule
                settings={settings}
                initialPgn={analysisPgn}
                onExploreReview={() => unlockAchievements(['game-review-explorer'])}
              />
            )}

            {activeNav === 'community' && (
              <CommunityModule
                settings={settings}
                ratings={ratings}
                archive={archive}
                accountProfile={accountProfile}
                unlockedAchievements={unlockedAchievements}
                equippedBadgeId={equippedBadgeId}
                botsDefeated={botsDefeated}
                stampedCountries={stampedCountries}
                masteryMap={masteryMap}
                completedLessons={completedLessons}
                onEquipBadge={handleEquipBadge}
                onSaveArchive={handleSaveArchive}
                onOpenAnalysis={handleOpenAnalysis}
                onChallengeCountryBot={handleChallengeCountryBot}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (iPhone & Android Phones) */}
      {!settings.zenMode && (
        <nav
          aria-label="Quick mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#242B35] bg-[#131820]/95 backdrop-blur-md pb-[max(0.35rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        >
          <div className="grid grid-cols-5 gap-0.5 px-1 pt-1">
            {(
              [
                {id: 'home', label: 'Home'},
                {id: 'bots', label: 'Bots'},
                {id: 'puzzles', label: 'Puzzles'},
                {id: 'lessons', label: 'Learn'},
              ] as Array<{id: NavModule; label: string}>
            ).map((tab) => {
              const active = activeNav === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveNav(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[50px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    active ? 'text-[#D4A135] bg-[#21262D]/80' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                  }`}
                >
                  <ChessComNavIcon id={tab.id} className="w-5 h-5" />
                  <span className="text-[10px] font-bold leading-none">{tab.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="More modes and menu"
              className={`min-h-[50px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                !['home', 'bots', 'puzzles', 'lessons'].includes(activeNav)
                  ? 'text-[#D4A135] bg-[#21262D]/80'
                  : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
              }`}
            >
              <MoreHorizontal className="w-5 h-5" />
              <span className="text-[10px] font-bold leading-none">More</span>
            </button>
          </div>
        </nav>
      )}

      {/* Interactive Widgets Panel */}
      <WidgetsPanel
        open={widgetsOpen}
        onClose={() => setWidgetsOpen(false)}
        settings={settings}
        ratings={ratings}
        stampedCountries={stampedCountries}
        unlockedAchievements={unlockedAchievements}
        pushEnabled={pushEnabled}
        onTogglePushEnabled={() => void handleTogglePush()}
        onRequestPush={requestPushPermission}
        onSendTestNotification={handleSendTestNotification}
        onNavigate={(tab) => setActiveNav(tab)}
        onChallengeCountryBot={handleChallengeCountryBot}
      />

      {/* Command Palette */}
      <CommandPalette
        open={cmdPaletteOpen}
        onClose={() => setCmdPaletteOpen(false)}
        navItems={resolvedNavItems}
        zenMode={Boolean(settings.zenMode)}
        onNavigate={(id) => setActiveNav(id)}
        onChallengeBot={handleChallengeCountryBot}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenWidgets={() => setWidgetsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onFlipBoard={() => setSettings((p) => ({...p, flipped: !p.flipped}))}
        onToggleZen={() => setSettings((p) => ({...p, zenMode: !p.zenMode}))}
      />

      {/* Keyboard Shortcuts & Cross-Device Guide */}
      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        onNavigate={(tab) => setActiveNav(tab)}
        onFlipBoard={() => setSettings((p) => ({...p, flipped: !p.flipped}))}
        onToggleZen={() => setSettings((p) => ({...p, zenMode: !p.zenMode}))}
        onOpenCommandPalette={() => setCmdPaletteOpen(true)}
      />

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        accountProfile={{...accountProfile, equippedBadgeId}}
        onUpdateAccountProfile={handleUpdateAccountProfile}
        onSignOut={handleSignOut}
        onOpenWidgets={() => {
          setSettingsOpen(false);
          setWidgetsOpen(true);
        }}
        onOpenShortcuts={() => {
          setSettingsOpen(false);
          setShortcutsOpen(true);
        }}
        onSendTestNotification={handleSendTestNotification}
      />

      <TopNotificationOverlay
        toasts={toasts}
        onDismiss={dismissToast}
        onAction={handleNoticeAction}
      />

      <OfflineIndicator />
    </div>
  );
}
