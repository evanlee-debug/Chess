import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Flame,
  Globe2,
  LayoutGrid,
  Menu,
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
import {AchievementGlyph, EquippedBadgeTag} from './components/EquippedBadgeTag';
import {PieceSvg} from './components/PieceSvg';
import {SettingsDrawer} from './components/SettingsDrawer';
import {WidgetsPanel} from './components/WidgetsPanel';
import {AnalysisModule} from './components/modules/AnalysisModule';
import {BotsModule} from './components/modules/BotsModule';
import {CheckmatesModule} from './components/modules/CheckmatesModule';
import {CoachModule} from './components/modules/CoachModule';
import {CommunityModule} from './components/modules/CommunityModule';
import {GambitsModule} from './components/modules/GambitsModule';
import {LessonsModule} from './components/modules/LessonsModule';
import {MidgameModule} from './components/modules/MidgameModule';
import {OnlinePlayModule} from './components/modules/OnlinePlayModule';
import {PassAndPlayModule} from './components/modules/PassAndPlayModule';
import {PuzzlesModule} from './components/modules/PuzzlesModule';
import {ReadingModule} from './components/modules/ReadingModule';
import {SandboxModule} from './components/modules/SandboxModule';
import {VariantsModule} from './components/modules/VariantsModule';
import {signOutAccount} from './firebase';
import {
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
import {syncLeaderboardToFirestore} from './services/firestoreSync';
import {
  dispatchAppNotification,
  loadPushEnabled,
  requestPushPermission,
  savePushEnabled,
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

interface TopBarNotice {
  id: string;
  kind: 'achievement' | 'country' | 'info';
  title: string;
  subtitle: string;
  achievementId?: string;
  flag?: string;
}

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
    return 'bots';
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
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => loadPushEnabled());
  const [topNotice, setTopNotice] = useState<TopBarNotice | null>(null);
  const [archive, setArchive] = useState<ArchivedGame[]>([]);
  const [analysisPgn, setAnalysisPgn] = useState<string | null>(null);

  const hydratedUidRef = useRef<string | null>(null);
  const lastSyncedSnapshotRef = useRef<string>('');
  const unlockedRef = useRef<string[]>([]);
  const stampedRef = useRef<string[]>([]);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    unlockedRef.current = unlockedAchievements;
  }, [unlockedAchievements]);

  useEffect(() => {
    stampedRef.current = stampedCountries;
  }, [stampedCountries]);

  const showTopNotice = useCallback(
    (notice: Omit<TopBarNotice, 'id'>, alsoPush = false) => {
      const id = `notice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setTopNotice({...notice, id});
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => {
        setTopNotice((curr) => (curr?.id === id ? null : curr));
      }, 6500);

      if (alsoPush && pushEnabled) {
        void dispatchAppNotification({
          title: notice.title,
          body: notice.subtitle,
          tag: notice.kind,
        });
      }
    },
    [pushEnabled],
  );

  const unlockAchievements = useCallback(
    (ids: string[]) => {
      if (!ids || ids.length === 0) return;
      const validNew = ids.filter(
        (id) => Boolean(ACHIEVEMENT_MAP[id]) && !unlockedRef.current.includes(id),
      );
      if (validNew.length === 0) return;

      const merged = Array.from(new Set([...unlockedRef.current, ...validNew]));
      unlockedRef.current = merged;
      setUnlockedAchievements(merged);
      const first = ACHIEVEMENT_MAP[validNew[0]];
      showTopNotice(
        {
          kind: 'achievement',
          title: `Achievement Unlocked: ${first.title}`,
          subtitle: `Badge earned: ${first.badgeLabel}`,
          achievementId: validNew[0],
        },
        true,
      );
    },
    [showTopNotice],
  );

  const handleCountryStamped = useCallback(
    (countryCode: string, countryName: string) => {
      const code = countryCode.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || stampedRef.current.includes(code)) return;

      const merged = [...stampedRef.current, code];
      stampedRef.current = merged;
      setStampedCountries(merged);

      const flag = countryCodeToFlag(code);
      showTopNotice(
        {
          kind: 'country',
          title: `${flag} ${countryName} Passport Stamped!`,
          subtitle: `${merged.length} ${merged.length === 1 ? 'nation' : 'nations'} stamped in your World Passport`,
          flag,
        },
        true,
      );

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
    [showTopNotice],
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

  // Debounced account progress sync to website server + optional Firestore public leaderboard mirror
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
      void syncLeaderboardToFirestore({
        ...accountProfile,
        ratings,
        unlockedAchievements,
        equippedBadgeId,
        botsDefeated,
        stampedCountries,
      });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    accountProfile,
    authToken,
    botsDefeated,
    completedLessons,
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

    const mergedSettings: ChessSettings = {
      ...DEFAULT_SETTINGS,
      ...session.profile.settings,
    };
    const mergedRatings: PlayerRatings = {
      ...DEFAULT_RATINGS,
      ...session.profile.ratings,
    };
    const lessons = session.profile.completedLessons ?? [];
    const mastery = session.profile.masteryMap ?? {};
    const unlocked = session.profile.unlockedAchievements ?? [];
    const equipped = session.profile.equippedBadgeId ?? null;
    const defeated = session.profile.botsDefeated ?? [];
    const countries = session.profile.stampedCountries ?? [];

    lastSyncedSnapshotRef.current = JSON.stringify({
      settings: mergedSettings,
      ratings: mergedRatings,
      completedLessons: lessons,
      masteryMap: mastery,
      unlockedAchievements: unlocked,
      equippedBadgeId: equipped,
      botsDefeated: defeated,
      stampedCountries: countries,
    });
    hydratedUidRef.current = session.profile.uid;
    unlockedRef.current = unlocked;
    stampedRef.current = countries;

    setAuthToken(session.token);
    setAccountProfile(session.profile);
    setSettings(mergedSettings);
    setRatings(mergedRatings);
    setCompletedLessons(lessons);
    setMasteryMap(mastery);
    setUnlockedAchievements(unlocked);
    setEquippedBadgeId(equipped);
    setBotsDefeated(defeated);
    setStampedCountries(countries);
    setArchive(session.games ?? []);
    setCustomBots(session.customBots ?? []);
    setCustomLines(session.customLines ?? []);
  }, []);

  // Restore active session on page reload or shared link launch
  useEffect(() => {
    let savedToken: string | null = null;
    try {
      savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      savedToken = null;
    }
    if (!savedToken) {
      setRestoringSession(false);
      return;
    }
    let cancelled = false;
    fetchMySession(savedToken)
      .then((session) => {
        if (!cancelled) {
          handleAuthenticated(session);
        }
      })
      .catch(() => {
        try {
          localStorage.removeItem(AUTH_TOKEN_KEY);
        } catch {
          // Ignore
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRestoringSession(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [handleAuthenticated]);

  const handleEquipBadge = (badgeId: string | null) => {
    if (badgeId && !unlockedAchievements.includes(badgeId)) return;
    setEquippedBadgeId(badgeId);
    setAccountProfile((prev) => (prev ? {...prev, equippedBadgeId: badgeId} : prev));
  };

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
    setAccountProfile(res.profile);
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
  };

  const handleOpenAnalysis = (pgn: string) => {
    setAnalysisPgn(pgn);
    setActiveNav('analysis');
  };

  const handleSaveCustomBot = (bot: BotProfile) => {
    setCustomBots((prev) => [bot, ...prev]);
    if (authToken) {
      void saveCustomBotToAccount(authToken, bot).catch((err) =>
        console.error('Failed saving custom bot:', err),
      );
    }
  };

  const handleDeleteCustomBot = (id: string) => {
    setCustomBots((prev) => prev.filter((b) => b.id !== id));
    if (authToken) {
      void deleteCustomBotFromAccount(authToken, id).catch((err) =>
        console.error('Failed deleting custom bot:', err),
      );
    }
  };

  const handleSaveCustomLine = (line: GambitLine) => {
    setCustomLines((prev) => [line, ...prev]);
    unlockAchievements(['custom-repertoire']);
    if (authToken) {
      void saveCustomLineToAccount(authToken, line).catch((err) =>
        console.error('Failed saving custom line:', err),
      );
    }
  };

  const handleDeleteCustomLine = (id: string) => {
    setCustomLines((prev) => prev.filter((l) => l.id !== id));
    if (authToken) {
      void deleteCustomLineFromAccount(authToken, id).catch((err) =>
        console.error('Failed deleting custom line:', err),
      );
    }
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

  const handleTogglePush = useCallback(async () => {
    if (!pushEnabled) {
      const perm = await requestPushPermission();
      setPushEnabled(true);
      savePushEnabled(true);
      showTopNotice(
        {
          kind: 'info',
          title: perm === 'granted' ? 'Post Notifications Enabled' : 'Top Bar Alerts Active',
          subtitle:
            perm === 'granted'
              ? 'Browser & widget alerts are turned on for daily puzzles and passports.'
              : 'Live alerts enabled in your top status bar.',
        },
        false,
      );
    } else {
      setPushEnabled(false);
      savePushEnabled(false);
      showTopNotice({
        kind: 'info',
        title: 'Push Alerts Paused',
        subtitle: 'You can resume post notifications anytime from the top bell.',
      });
    }
  }, [pushEnabled, showTopNotice]);

  const handleSendTestNotification = useCallback(() => {
    void requestPushPermission().then((perm) => {
      showTopNotice(
        {
          kind: 'info',
          title: 'ChessEon Live Notification',
          subtitle:
            perm === 'granted'
              ? 'Test push sent! Daily puzzles, verses, and passports notify here.'
              : 'Alert active in Top Little Bar (grant browser notifications for background popups).',
        },
        true,
      );
    });
  }, [showTopNotice]);

  const handleChallengeCountryBot = useCallback((botId: string) => {
    setTargetBotId(botId);
    setActiveNav('bots');
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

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

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#131820] border-r border-[#242B35] h-full p-4 overflow-y-auto flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <ChessComBrandLogo uiTheme={settings.uiTheme} religion={settings.religion} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg bg-[#21262D] cursor-pointer"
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
                              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left cursor-pointer ${
                                active
                                  ? 'bg-[#21262D] text-[#F0F3F6] font-bold shadow-[inset_0_0_0_1px_rgba(212,161,53,0.28)]'
                                  : 'text-[#C9D1D9] hover:bg-[#1A2029]'
                              }`}
                            >
                              <ChessComNavIcon id={item.id} className="w-5 h-5 shrink-0" />
                              <span className="text-xs font-semibold">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2 border-t border-[#242B35] pt-3">
              <div className="flex items-center gap-1.5 flex-wrap text-xs font-bold text-[#F0F3F6]">
                <span className="truncate">{accountProfile.displayName} (@{accountProfile.username})</span>
                <EquippedBadgeTag badgeId={equippedBadgeId} compact />
              </div>
              <PWAInstallButton religion={settings.religion} />
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Mobile menu + compact context strip) */}
        <header className={`h-12 border-b border-[#242B35] bg-[#131820] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 ${settings.zenMode ? 'hidden' : 'lg:hidden'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 rounded-md bg-[#21262D] border border-[#30363D] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-sm font-bold text-[#F0F3F6] truncate">
              {activeMeta.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton compact religion={settings.religion} />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open board and gameplay settings"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#21262D] border border-[#30363D] text-xs font-semibold text-[#EEF2F6] cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#9BA6B2]" />
              <span>Settings</span>
            </button>
          </div>
        </header>

        {/* Top Context Bar */}
        <div className="sticky top-0 z-30 border-b border-[#242B35] bg-[#131820]/90 backdrop-blur-md px-4 sm:px-6 h-12 flex items-center justify-between gap-3 shrink-0">
          {topNotice ? (
            <div
              role="status"
              className="flex items-center justify-between gap-2.5 flex-1 min-w-0 rounded-lg bg-[#2A210D]/90 border border-[#D4A135]/60 px-3 py-1"
            >
              <div className="flex items-center gap-2 min-w-0">
                {topNotice.achievementId && ACHIEVEMENT_MAP[topNotice.achievementId] ? (
                  <AchievementGlyph
                    iconKey={ACHIEVEMENT_MAP[topNotice.achievementId].icon}
                    className="w-4 h-4 text-[#FACC15] shrink-0"
                  />
                ) : topNotice.flag ? (
                  <span className="text-base leading-none shrink-0" aria-hidden="true">
                    {topNotice.flag}
                  </span>
                ) : (
                  <Bell className="w-4 h-4 text-[#22C55E] shrink-0" />
                )}
                <div className="flex items-baseline gap-2 min-w-0 truncate text-xs">
                  <span className="font-bold text-[#FEF3C7] truncate">{topNotice.title}</span>
                  <span className="hidden sm:inline text-[#D4A135] truncate">{topNotice.subtitle}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {topNotice.achievementId && (
                  <button
                    type="button"
                    onClick={() => {
                      handleEquipBadge(topNotice.achievementId!);
                      setTopNotice(null);
                    }}
                    className="px-2 py-0.5 rounded bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-[11px] font-extrabold cursor-pointer"
                  >
                    Equip
                  </button>
                )}
                {topNotice.kind === 'country' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveNav('community');
                      setTopNotice(null);
                    }}
                    className="px-2 py-0.5 rounded bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-[11px] font-extrabold cursor-pointer"
                  >
                    Passports
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTopNotice(null)}
                  aria-label="Dismiss notification"
                  className="p-0.5 rounded text-[#D4A135] hover:text-[#FEF3C7] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 min-w-0 overflow-x-auto text-xs">
              <span className="hidden md:inline text-[10px] font-semibold uppercase tracking-[0.1em] text-[#6E7681] shrink-0">
                {activeMeta.section}
              </span>
              <span className="hidden md:inline text-[#30363D]" aria-hidden="true">/</span>
              <span className="hidden md:inline font-display text-sm font-bold text-[#F0F3F6] shrink-0">
                {activeMeta.label}
              </span>
              <span className="hidden md:inline text-[#30363D]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#FACC15] tabular-nums shrink-0">
                <Flame className="w-3.5 h-3.5" />
                {ratings.streakDays}d
              </span>
              <span className="text-[#30363D]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('community')}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer tabular-nums"
              >
                <Globe2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>
                  {stampedCountries.length}/{totalCountriesAvailable} Nations
                </span>
              </button>
              <span className="text-[#30363D]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('puzzles')}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer"
              >
                <Puzzle className="w-3.5 h-3.5 text-[#FB923C]" />
                <span className="hidden sm:inline">Daily Puzzle</span>
              </button>
              <span className="text-[#30363D]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveNav('reading')}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#9BA6B2] hover:text-[#F0F3F6] shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="hidden sm:inline">
                  {settings.religion === 'christian'
                    ? 'Bible'
                    : settings.religion === 'islam'
                      ? 'Quran'
                      : 'Free Books'}
                </span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdPaletteOpen(true)}
              aria-label="Quick search and jump (Cmd+K)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D1117]/80 hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-medium text-[#9BA6B2] hover:text-[#F0F3F6] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[#D4A135]" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[9px] text-[#6E7681] ml-0.5">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setWidgetsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[11px] font-bold text-[#F0F3F6] cursor-pointer shrink-0 whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#FACC15]" />
              <span className="hidden sm:inline">Widgets</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTogglePush()}
              title={pushEnabled ? 'Notifications On (Click to pause)' : 'Notifications Off (Click to enable)'}
              aria-label="Toggle post notifications"
              className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                pushEnabled
                  ? 'bg-[#1D2E25] border-[#22C55E]/50 text-[#86EFAC]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#8B949E] hover:text-[#F0F3F6]'
              }`}
            >
              {pushEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Module Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-7">
          <div key={activeNav} className="max-w-[1360px] mx-auto animate-panel-in">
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
                    const masteredCount = Object.values(nextMap).filter((v) => v >= 100).length;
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

      {/* Comprehensive Settings Drawer */}
      <CommandPalette
        open={cmdPaletteOpen}
        onClose={() => setCmdPaletteOpen(false)}
        navItems={resolvedNavItems}
        zenMode={Boolean(settings.zenMode)}
        onNavigate={(id) => setActiveNav(id)}
        onChallengeBot={handleChallengeCountryBot}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenWidgets={() => setWidgetsOpen(true)}
        onToggleZen={() => setSettings((p) => ({...p, zenMode: !p.zenMode}))}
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
        onSendTestNotification={handleSendTestNotification}
      />

      <OfflineIndicator />
    </div>
  );
}
