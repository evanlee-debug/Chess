import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  Check,
  Crown,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Lightbulb,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {PRESET_BOTS} from '../../catalog/bots';
import {BOT_ART_ATTRIBUTIONS} from '../../catalog/portraitAssets';
import {evaluateStatic, getEngineMove} from '../../engine/chessEngine';
import type {
  ArchivedGame,
  BoardArrow,
  BotPersonality,
  BotProfile,
  BotTier,
  ChessSettings,
  ReligionId,
} from '../../types/chess';
import {
  fetchBotChatReply,
  formatChatTime,
  generateBotChatResponse,
  type BotChatMessage,
} from '../../utils/botChat';
import {
  computePracticeHintLine,
  getHintPolicy,
  type HintLineStep,
} from '../../utils/hintPolicy';
import {
  type BlindfoldMode,
  buildLimiterFen,
  formatClockSeconds,
  ODDS_PRESETS,
  ODDS_SLOT_LABELS,
  type OddsPieceSlot,
} from '../../utils/limiters';
import {getCapturedSummary} from '../../utils/material';
import {
  loadBotVoiceEnabled,
  saveBotVoiceEnabled,
  speakBotLine,
  stopBotVoice,
} from '../../utils/botVoice';
import {countryCodeToFlag} from '../../catalog/countryPassports';
import {detectBotWinAchievements, detectMoveAchievements} from '../../utils/achievementEngine';
import {getReligionBrand, isBotVisibleForReligion, RELIGION_OPTIONS} from '../../utils/religionBrand';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {BotPortraitAvatar} from '../ChessComIcons';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {EquippedBadgeTag} from '../EquippedBadgeTag';
import {InteractiveChessboard, type PremoveData} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

const BOT_GROUPS: Array<{
  label: string;
  nonChristianLabel?: string;
  tier: BotTier;
  short: string;
  nonChristianShort?: string;
  useBrandScripture?: boolean;
}> = [
  {label: 'BEGINNERS & LEARNERS (1–700 ELO)', tier: 'Beginner', short: 'Beginners (1–700)'},
  {label: 'CHESS.COM CLUB & FAVORITES', tier: 'Chess.com Club', short: 'Chess.com Club'},
  {
    label: 'SCRIPTURE & FAITH TRADITION',
    tier: 'Scripture & Faith',
    short: 'Scripture',
    useBrandScripture: true,
  },
  {label: 'HISTORICAL PIONEERS & THINKERS', tier: 'Historical', short: 'Historical'},
  {label: 'CREATORS & IMs', tier: 'Advanced', short: 'Creators'},
  {label: 'COACHES & MENTORS', tier: 'Coach', short: 'Coaches'},
  {
    label: 'PASTORS, IMAMS & FAITH COMMUNITY',
    nonChristianLabel: 'FAITH & COMMUNITY ELDERS',
    tier: 'Pastors & Faith',
    short: 'Pastors & Faith',
    nonChristianShort: 'Elders',
  },
  {label: 'INDIAN, MUSLIM & BLACK GMs', tier: 'Global Masters', short: 'Global GMs'},
  {label: 'WORLD CHAMPIONS & ICONS', tier: 'Master & GM', short: 'Champions'},
  {label: 'CANONICAL SAINTS (OLD MASTERS)', tier: 'Intermediate', short: 'Saints'},
  {label: 'ARCHANGELS & CELESTIAL HOST', tier: 'Superhuman', short: 'Angels'},
];

const AVATAR_PIECE_MAP: Record<string, PieceSymbol> = {
  Pawn: 'p',
  Knight: 'n',
  Bishop: 'b',
  Rook: 'r',
  Queen: 'q',
  King: 'k',
};

const QUICK_CHATS = [
  "I'm gonna play Caro-Kann!",
  'Try the Alien Gambit!',
  'Good game!',
  'Give me a tip',
];

interface BotsModuleProps {
  settings: ChessSettings;
  customBots: BotProfile[];
  equippedBadgeId?: string | null;
  botsDefeated?: string[];
  initialBotId?: string | null;
  onClearInitialBot?: () => void;
  onCountryStamped?: (countryCode: string, countryName: string) => void;
  onSaveCustomBot: (bot: BotProfile) => void;
  onDeleteCustomBot: (id: string) => void;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
  onOpenSettings?: () => void;
  onChangeReligion?: (religion: ReligionId) => void;
  onAchievementUnlock?: (ids: string[]) => void;
  onBotDefeated?: (botId: string) => void;
}

export function BotsModule({
  settings,
  customBots,
  equippedBadgeId,
  botsDefeated = [],
  initialBotId,
  onClearInitialBot,
  onCountryStamped,
  onSaveCustomBot,
  onDeleteCustomBot,
  onSaveArchive,
  onOpenAnalysis,
  onOpenSettings,
  onChangeReligion,
  onAchievementUnlock,
  onBotDefeated,
}: BotsModuleProps) {
  const activeReligion = settings.religion ?? 'secular';
  const allBots = useMemo(
    () => [
      ...PRESET_BOTS.filter((b) => isBotVisibleForReligion(b, activeReligion)),
      ...customBots,
    ],
    [activeReligion, customBots],
  );

  const [selectedBot, setSelectedBot] = useState<BotProfile>(
    PRESET_BOTS.find((b) => b.id === 'bot-witty-alien') ?? PRESET_BOTS[0],
  );
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [sideChoice, setSideChoice] = useState<'w' | 'random' | 'b'>('w');
  const [showCreator, setShowCreator] = useState(false);

  // Filter & Search
  const [tierFilter, setTierFilter] = useState<BotTier | 'All'>('All');
  const [botSearch, setBotSearch] = useState('');

  // Practice Mode (auto hint arrows, toggleable On/Off, no cooldown/limit), Bot Voice & Self-Imposed Limiters
  const [practiceMode, setPracticeMode] = useState(true);
  const [hintsEnabled, setHintsEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => loadBotVoiceEnabled());
  const [confirmingResign, setConfirmingResign] = useState(false);
  const [showLimitersPanel, setShowLimitersPanel] = useState(false);
  const [blindfoldMode, setBlindfoldMode] = useState<BlindfoldMode>('none');
  const [removedOddsSlots, setRemovedOddsSlots] = useState<OddsPieceSlot[]>([]);
  const [noCastling, setNoCastling] = useState(false);
  const [speedClockSec, setSpeedClockSec] = useState<0 | 60 | 180 | 300>(0);

  // Preview Starting FEN based on Piece Odds & No Castling
  const setupPreviewFen = useMemo(
    () =>
      buildLimiterFen({
        playerColor,
        removedSlots: removedOddsSlots,
        noCastling,
      }),
    [noCastling, playerColor, removedOddsSlots],
  );

  const defeatedSet = useMemo(() => new Set(botsDefeated), [botsDefeated]);
  const visibleDefeatedCount = useMemo(
    () => allBots.filter((b) => defeatedSet.has(b.id)).length,
    [allBots, defeatedSet],
  );

  // Custom Bot Form State
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState<string>('Knight');
  const [newElo, setNewElo] = useState<number>(1250);
  const [isInfinityElo, setIsInfinityElo] = useState(false);
  const [newPersonality, setNewPersonality] = useState<BotPersonality>('aggressive');
  const [newTrashTalk, setNewTrashTalk] = useState(
    'May wisdom guide your opening!\nTake heart, even in a sharp position.\nWell played, friend!',
  );

  // Active Game State
  const chessRef = useRef(new Chess());
  const [inGame, setInGame] = useState(false);

  useEffect(() => {
    if (initialBotId) {
      const target = allBots.find((b) => b.id === initialBotId) ?? PRESET_BOTS.find((b) => b.id === initialBotId);
      if (target) {
        setSelectedBot(target);
        setInGame(false);
        setOutcome(null);
      }
      onClearInitialBot?.();
    }
  }, [allBots, initialBotId, onClearInitialBot]);

  useEffect(() => {
    if (!isBotVisibleForReligion(selectedBot, activeReligion)) {
      const fallback = allBots.find((b) => b.id === 'bot-witty-alien') ?? allBots[0];
      if (fallback) setSelectedBot(fallback);
      setInGame(false);
    }
    if (
      tierFilter !== 'All' &&
      !allBots.some((b) => b.tier === tierFilter)
    ) {
      setTierFilter('All');
    }
  }, [activeReligion, allBots, selectedBot, tierFilter]);
  const [startingFen, setStartingFen] = useState(() => new Chess().fen());
  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [lastOpponentAnnounce, setLastOpponentAnnounce] = useState<string | null>(null);
  const [premove, setPremove] = useState<PremoveData | null>(null);
  const [thinking, setThinking] = useState(false);
  const [outcome, setOutcome] = useState<{result: '1-0' | '0-1' | '1/2-1/2'; reason: string} | null>(
    null,
  );

  // Blindfold Helpers (Quick SAN Entry + 3s Memory Peek)
  const [blindSanInput, setBlindSanInput] = useState('');
  const [blindSanError, setBlindSanError] = useState<string | null>(null);
  const [peekActive, setPeekActive] = useState(false);
  const [peekCount, setPeekCount] = useState(0);

  // Optional Speed Clock State
  const [playerClockLeft, setPlayerClockLeft] = useState<number>(0);

  // Chess.com Sidebar Tabs & Live Chat
  const [sidebarTab, setSidebarTab] = useState<'moves' | 'chat' | 'hints'>('moves');
  const [chatMessages, setChatMessages] = useState<BotChatMessage[]>([]);
  const chatMessagesRef = useRef<BotChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatReplying, setChatReplying] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [unreadChat, setUnreadChat] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);

  // Practice Hint Lines & Elo-Gated Hint State (No Cooldowns)
  const hintPolicy = useMemo(
    () => getHintPolicy(selectedBot.elo, practiceMode ? 'practice' : 'match'),
    [practiceMode, selectedBot.elo],
  );
  const [hintsLeft, setHintsLeft] = useState(() =>
    Number.isFinite(hintPolicy.maxHints) ? hintPolicy.maxHints : 5,
  );
  const [hintBusy, setHintBusy] = useState(false);
  const [practiceArrows, setPracticeArrows] = useState<BoardArrow[]>([]);
  const [practiceSteps, setPracticeSteps] = useState<HintLineStep[]>([]);

  const toggleVoiceEnabled = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      saveBotVoiceEnabled(next);
      if (!next) stopBotVoice();
      return next;
    });
  }, []);

  useEffect(() => {
    return () => stopBotVoice();
  }, []);

  const pushBotChat = useCallback(
    (sender: 'bot' | 'user' | 'system', text: string, botForVoice?: BotProfile) => {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender,
          text,
          timestamp: formatChatTime(),
        },
      ]);
      if (sender === 'bot') {
        setUnreadChat(true);
        speakBotLine(text, botForVoice ?? selectedBot, {
          enabled: voiceEnabled && settings.voiceAutoPlay !== false,
          soundEnabled: settings.soundEnabled,
        });
      }
    },
    [selectedBot, settings.soundEnabled, settings.voiceAutoPlay, voiceEnabled],
  );

  useEffect(() => {
    if (sidebarTab === 'chat') {
      setUnreadChat(false);
      chatScrollRef.current?.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [chatMessages, sidebarTab]);

  const finishBotGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      setOutcome({result, reason});
      playChessSound('gameEnd', settings);

      const playerWon =
        (result === '1-0' && playerColor === 'w') ||
        (result === '0-1' && playerColor === 'b');
      if (selectedBot.countryCode) {
        onCountryStamped?.(
          selectedBot.countryCode,
          selectedBot.countryName ?? selectedBot.countryCode,
        );
      }
      if (playerWon) {
        onBotDefeated?.(selectedBot.id);
        const {unlocked} = detectBotWinAchievements({
          bot: selectedBot,
          previousDefeated: botsDefeated,
          hadPieceOdds: removedOddsSlots.length > 0,
          wasBlindfold: blindfoldMode !== 'none',
        });
        if (unlocked.length > 0) {
          onAchievementUnlock?.(unlocked);
        }
      }
      const eventType = result === '1/2-1/2' ? 'draw' : playerWon ? 'win' : 'loss';
      notifyApp({
        kind: playerWon ? 'win' : result === '1/2-1/2' ? 'info' : 'warning',
        title: playerWon
          ? `You Beat ${selectedBot.name}!`
          : result === '1/2-1/2'
            ? `Draw vs ${selectedBot.name}`
            : `${selectedBot.name} Won`,
        subtitle: reason,
        push: playerWon,
      });
      const recentBotLines = chatMessagesRef.current
        .filter((m) => m.sender === 'bot')
        .map((m) => m.text);
      pushBotChat(
        'bot',
        generateBotChatResponse({bot: selectedBot, eventType, recentBotLines}),
      );

      onSaveArchive({
        id: `bot-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        mode: `vs ${selectedBot.name}`,
        whiteName: playerColor === 'w' ? 'You' : selectedBot.name,
        blackName: playerColor === 'b' ? 'You' : selectedBot.name,
        whiteElo: playerColor === 'w' ? 'You' : selectedBot.elo === 'Infinity' ? '∞' : String(selectedBot.elo),
        blackElo: playerColor === 'b' ? 'You' : selectedBot.elo === 'Infinity' ? '∞' : String(selectedBot.elo),
        playerColor,
        result,
        reason,
        pgn: chessRef.current.pgn(),
        startingFen: startingFen !== new Chess().fen() ? startingFen : undefined,
      });
    },
    [
      blindfoldMode,
      botsDefeated,
      onAchievementUnlock,
      onBotDefeated,
      onCountryStamped,
      onSaveArchive,
      playerColor,
      pushBotChat,
      removedOddsSlots.length,
      selectedBot,
      settings,
      startingFen,
    ],
  );

  // Speed Clock Countdown on Player Turn
  useEffect(() => {
    if (!inGame || outcome || speedClockSec === 0) return;
    if (chessRef.current.turn() !== playerColor) return;

    const timer = window.setInterval(() => {
      setPlayerClockLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishBotGame(playerColor === 'w' ? '0-1' : '1-0', 'Time Flagged (Speed Challenge)');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [fen, finishBotGame, inGame, outcome, playerColor, speedClockSec]);

  const startVsBot = (bot: BotProfile, color: 'w' | 'b' = playerColor) => {
    const startFen = buildLimiterFen({
      playerColor: color,
      removedSlots: removedOddsSlots,
      noCastling,
    });
    const fresh = new Chess(startFen, {skipValidation: true});
    chessRef.current = fresh;
    const nextPolicy = getHintPolicy(bot.elo, practiceMode ? 'practice' : 'match');

    setSelectedBot(bot);
    setPlayerColor(color);
    setStartingFen(startFen);
    setFen(fresh.fen());
    setLastMove(null);
    setLastOpponentAnnounce(null);
    setPremove(null);
    setOutcome(null);
    setPracticeArrows([]);
    setPracticeSteps([]);
    setHintsLeft(Number.isFinite(nextPolicy.maxHints) ? nextPolicy.maxHints : 5);
    setBlindSanInput('');
    setBlindSanError(null);
    setPeekActive(false);
    setPeekCount(0);
    setPlayerClockLeft(speedClockSec);
    setSidebarTab('moves');
    setUnreadChat(false);
    setChatError(null);
    setChatReplying(false);
    const startGreeting = generateBotChatResponse({bot, eventType: 'start'});
    setChatMessages([
      {
        id: `init-${Date.now()}`,
        sender: 'bot',
        text: startGreeting,
        timestamp: formatChatTime(),
      },
    ]);
    setInGame(true);
    setConfirmingResign(false);
    playChessSound('gameStart', settings);
    speakBotLine(startGreeting, bot, {
      enabled: voiceEnabled && settings.voiceAutoPlay !== false,
      soundEnabled: settings.soundEnabled,
    });
  };

  const checkGameEnd = useCallback((): boolean => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      finishBotGame(c.turn() === 'w' ? '0-1' : '1-0', 'Checkmate');
    } else if (c.isThreefoldRepetition()) {
      finishBotGame('1/2-1/2', 'Threefold repetition');
    } else if (c.isDrawByFiftyMoves()) {
      finishBotGame('1/2-1/2', '50-move rule');
    } else {
      finishBotGame('1/2-1/2', c.isStalemate() ? 'Stalemate' : 'Draw');
    }
    return true;
  }, [finishBotGame]);

  const handlePlayerMove = useCallback(
    (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
      if (outcome || !inGame) return false;
      const c = chessRef.current;
      if (c.turn() !== playerColor) return false;
      try {
        const beforeSnapshot = new Chess(c.fen(), {skipValidation: true});
        const m = c.move(moveInput);
        if (!m) return false;
        setFen(c.fen());
        setLastMove({from: m.from, to: m.to});
        setPracticeArrows([]);
        setPracticeSteps([]);
        setBlindSanError(null);

        const moveBadges = detectMoveAchievements(beforeSnapshot, m, c);
        if (moveBadges.length > 0) {
          onAchievementUnlock?.(moveBadges);
        }

        if (c.isCheck()) playChessSound('check', settings);
        else if (m.captured) playChessSound('capture', settings);
        else if (m.san.startsWith('O-O')) playChessSound('castle', settings);
        else playChessSound('move', settings);

        checkGameEnd();
        return true;
      } catch {
        return false;
      }
    },
    [checkGameEnd, inGame, onAchievementUnlock, outcome, playerColor, settings],
  );

  const handleBlindSanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (outcome || !inGame) return;
    const c = chessRef.current;
    if (c.turn() !== playerColor) return;
    const cleaned = blindSanInput.trim();
    if (!cleaned) return;
    try {
      const beforeSnapshot = new Chess(c.fen(), {skipValidation: true});
      const m = c.move(cleaned);
      if (!m) {
        setBlindSanError(`Illegal or ambiguous move: "${cleaned}"`);
        playChessSound('illegal', settings);
        return;
      }
      setFen(c.fen());
      setLastMove({from: m.from, to: m.to});
      setBlindSanInput('');
      setBlindSanError(null);
      setPracticeArrows([]);
      setPracticeSteps([]);

      const moveBadges = detectMoveAchievements(beforeSnapshot, m, c);
      if (moveBadges.length > 0) {
        onAchievementUnlock?.(moveBadges);
      }

      if (c.isCheck()) playChessSound('check', settings);
      else if (m.captured) playChessSound('capture', settings);
      else playChessSound('move', settings);

      checkGameEnd();
    } catch {
      setBlindSanError(`Could not play "${cleaned}". Try SAN (e.g. e4, Nf3, Qxd5).`);
      playChessSound('illegal', settings);
    }
  };

  const triggerTemporaryPeek = () => {
    if (peekActive) return;
    setPeekActive(true);
    setPeekCount((n) => n + 1);
    window.setTimeout(() => setPeekActive(false), 3000);
  };

  useEffect(() => {
    if (!inGame || outcome) return;
    const c = chessRef.current;
    if (c.turn() === playerColor || c.isGameOver()) return;

    let cancelled = false;
    setThinking(true);

    const timer = window.setTimeout(async () => {
      const res = await getEngineMove(c.fen(), selectedBot.elo, selectedBot.personality, {
        skipBook: startingFen !== new Chess().fen(),
        botId: selectedBot.id,
      });
      if (cancelled || !res) {
        setThinking(false);
        return;
      }
      const moveNum = Math.ceil((c.history().length + 1) / 2);
      const botMove = c.move(res.move);
      setFen(c.fen());
      setLastMove({from: botMove.from, to: botMove.to});
      setLastOpponentAnnounce(
        `${moveNum}${botMove.color === 'b' ? '...' : '.'}${botMove.san}`,
      );
      setThinking(false);

      const recentBotLines = chatMessagesRef.current
        .filter((m) => m.sender === 'bot')
        .map((m) => m.text);

      if (c.isCheck()) {
        playChessSound('check', settings);
        pushBotChat(
          'bot',
          generateBotChatResponse({
            bot: selectedBot,
            eventType: 'check',
            moveSan: botMove.san,
            recentBotLines,
          }),
        );
      } else if (botMove.captured) {
        playChessSound('capture', settings);
        if (Math.random() < 0.7) {
          pushBotChat(
            'bot',
            generateBotChatResponse({
              bot: selectedBot,
              eventType: 'capture',
              moveSan: botMove.san,
              recentBotLines,
            }),
          );
        }
      } else {
        playChessSound('move', settings);
      }

      if (checkGameEnd()) return;

      if (premove) {
        const pm = premove;
        setPremove(null);
        window.setTimeout(() => handlePlayerMove(pm), 50);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    checkGameEnd,
    fen,
    handlePlayerMove,
    inGame,
    outcome,
    playerColor,
    premove,
    pushBotChat,
    selectedBot,
    settings,
    startingFen,
  ]);

  // Automatically compute & show hint arrows on your turn in Bots Practice when Hints are On
  useEffect(() => {
    if (!inGame || outcome || thinking || !practiceMode || !hintsEnabled) {
      setPracticeArrows([]);
      if (!practiceMode || !hintsEnabled) {
        setPracticeSteps([]);
      }
      return;
    }
    const c = chessRef.current;
    if (c.turn() !== playerColor || c.isGameOver()) {
      setPracticeArrows([]);
      return;
    }

    let cancelled = false;
    const fenSnapshot = c.fen();
    setHintBusy(true);
    void computePracticeHintLine(fenSnapshot, 3)
      .then((line) => {
        if (cancelled) return;
        setPracticeArrows(line.arrows);
        setPracticeSteps(line.steps);
      })
      .finally(() => {
        if (!cancelled) setHintBusy(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fen, hintsEnabled, inGame, outcome, playerColor, practiceMode, thinking]);

  const handleRequestPracticeHint = async () => {
    if (!hintsEnabled || !hintPolicy.allowed || hintBusy || outcome) {
      return;
    }
    if (!practiceMode && hintsLeft <= 0) return;
    if (chessRef.current.turn() !== playerColor) return;
    setHintBusy(true);
    try {
      const line = await computePracticeHintLine(chessRef.current.fen(), 3);
      setPracticeArrows(hintPolicy.arrowsAllowed ? line.arrows : []);
      setPracticeSteps(line.steps);
      if (!practiceMode) {
        setHintsLeft((h) => Math.max(0, h - 1));
      }
      playChessSound('move', settings);
    } finally {
      setHintBusy(false);
    }
  };

  const handleSendChat = async (textToSend?: string) => {
    const clean = (textToSend ?? chatInput).trim();
    if (!clean || chatReplying) return;
    const botAtSend = selectedBot;
    const snapshotMessages = chatMessagesRef.current;

    setChatError(null);
    pushBotChat('user', clean);
    if (!textToSend) setChatInput('');

    setChatReplying(true);
    try {
      const evalScore = evaluateStatic(chessRef.current);
      const historySan = chessRef.current.history();
      const result = await fetchBotChatReply({
        bot: botAtSend,
        userText: clean,
        historySan,
        lastMove: historySan[historySan.length - 1] ?? null,
        evalCp: evalScore,
        playerColor,
        recentMessages: snapshotMessages,
      });

      if (result.error) {
        const recentBotLines = snapshotMessages
          .filter((m) => m.sender === 'bot')
          .map((m) => m.text);
        const fallbackReply = generateBotChatResponse({
          bot: botAtSend,
          userText: clean,
          eventType: 'user_chat',
          evalCp: evalScore,
          recentBotLines,
        });
        pushBotChat('bot', fallbackReply, botAtSend);
        return;
      }

      if (result.reply) {
        pushBotChat('bot', result.reply, botAtSend);
      }
    } finally {
      setChatReplying(false);
    }
  };

  const handleCreateBot = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim() || 'Custom Challenger';
    const lines = newTrashTalk
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const bot: BotProfile = {
      id: `custom-bot-${Date.now()}`,
      name: cleanName,
      elo: isInfinityElo ? 'Infinity' : Math.max(1, newElo),
      tier: 'Custom',
      avatar: newAvatar,
      tagline: `Custom ${newPersonality} personality`,
      personality: newPersonality,
      trashTalk: lines.length > 0 ? lines : ['Let us play!'],
      isCustom: true,
    };
    onSaveCustomBot(bot);
    setSelectedBot(bot);
    setShowCreator(false);
    setNewName('');
  };

  const handleTakeback = () => {
    if (outcome || thinking) return;
    const c = chessRef.current;
    if (c.history().length >= 2) {
      c.undo();
      c.undo();
      setFen(c.fen());
      setPracticeArrows([]);
      setPracticeSteps([]);
      const hist = c.history({verbose: true});
      const prev = hist[hist.length - 1];
      setLastMove(prev ? {from: prev.from, to: prev.to} : null);
      setLastOpponentAnnounce(prev ? prev.san : null);
      playChessSound('move', settings);
    }
  };

  const toggleOddsSlot = (slot: OddsPieceSlot) => {
    setRemovedOddsSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot],
    );
  };

  const activeLimiterCount =
    (blindfoldMode !== 'none' ? 1 : 0) +
    (removedOddsSlots.length > 0 ? 1 : 0) +
    (noCastling ? 1 : 0) +
    (speedClockSec > 0 ? 1 : 0) +
    (!hintsEnabled ? 1 : 0);

  const evalCp = useMemo(() => evaluateStatic(chessRef.current), [fen]);
  const capturedSummary = useMemo(() => getCapturedSummary(fen), [fen]);
  const latestBotChat = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i--) {
      if (chatMessages[i].sender === 'bot') return chatMessages[i].text;
    }
    return selectedBot.tagline;
  }, [chatMessages, selectedBot.tagline]);

  const effectiveBlindfoldMode: BlindfoldMode = peekActive ? 'none' : blindfoldMode;

  const activeBrand = useMemo(() => getReligionBrand(activeReligion), [activeReligion]);

  const visibleGroupsMeta = useMemo(
    () =>
      BOT_GROUPS.filter((g) => allBots.some((b) => b.tier === g.tier)).map((g) => ({
        ...g,
        displayLabel: g.useBrandScripture
          ? activeBrand.scriptureTierLabel
          : activeReligion !== 'christian' && g.nonChristianLabel
            ? g.nonChristianLabel
            : g.label,
        displayShort: g.useBrandScripture
          ? activeBrand.scriptureTierShort
          : activeReligion !== 'christian' && g.nonChristianShort
            ? g.nonChristianShort
            : g.short,
      })),
    [activeBrand.scriptureTierLabel, activeBrand.scriptureTierShort, activeReligion, allBots],
  );

  const filteredGroups = useMemo(() => {
    const q = botSearch.trim().toLowerCase();
    return visibleGroupsMeta
      .filter((g) => tierFilter === 'All' || g.tier === tierFilter)
      .map((g) => ({
        ...g,
        bots: allBots.filter(
          (b) =>
            b.tier === g.tier &&
            (!q ||
              b.name.toLowerCase().includes(q) ||
              b.tagline.toLowerCase().includes(q) ||
              (b.playstyleLabel && b.playstyleLabel.toLowerCase().includes(q))),
        ),
      }));
  }, [allBots, botSearch, tierFilter, visibleGroupsMeta]);

  const artCredit = BOT_ART_ATTRIBUTIONS[selectedBot.id];

  // ============================================================================
  // CHESS.COM PRE-GAME "Play vs..." VIEW
  // ============================================================================
  if (!inGame) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Crisp Board + Opponent Top Strip */}
        <div className="lg:col-span-6 flex flex-col items-center gap-2.5">
          {/* Top Opponent Header above Board */}
          <div className="w-full max-w-[540px] flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <BotPortraitAvatar bot={selectedBot} sizeClass="w-8 h-8" />
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-sm text-[#F0F3F6] truncate">
                  {selectedBot.name}
                </span>
                <span className="font-mono text-xs text-[#8B949E] tabular-nums shrink-0">
                  ({selectedBot.elo === 'Infinity' ? '∞' : selectedBot.elo})
                </span>
              </div>
            </div>

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open board settings"
                className="p-1.5 rounded-md text-[#8B949E] hover:text-[#F0F3F6] hover:bg-[#21262D] transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>

          <InteractiveChessboard
            fen={setupPreviewFen}
            settings={settings}
            orientation={playerColor}
            allowedColor={playerColor}
            blindfoldMode={blindfoldMode}
            interactive={false}
            skipValidation={true}
            evalCp={0}
          />

          {/* Bottom Player Strip */}
          <div className="w-full max-w-[540px] flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-md bg-[#21262D] border border-[#30363D] p-1 shrink-0">
                <PieceSvg type="k" color={playerColor} styleId={settings.pieceStyle} />
              </div>
              <span className="font-bold text-sm text-[#F0F3F6]">You</span>
              <EquippedBadgeTag badgeId={equippedBadgeId} compact />
              <span className="text-xs text-[#8B949E]">
                ({playerColor === 'w' ? 'White' : 'Black'})
              </span>
            </div>
            <span className="text-xs font-mono text-[#8B949E] tabular-nums">
              {practiceMode
                ? hintsEnabled
                  ? 'Practice · Hints On (Unlimited Arrows)'
                  : 'Practice · Hints Off'
                : hintPolicy.allowed
                  ? `Rated · ${hintPolicy.maxHints} Hints`
                  : 'Rated (700+ Elo) · No Hints'}
              {removedOddsSlots.length > 0 ? ` · -${removedOddsSlots.length} Odds` : ''}
              {blindfoldMode !== 'none'
                ? ` · ${blindfoldMode === 'empty' ? 'Empty Board' : 'Own Only'}`
                : ''}
            </span>
          </div>
        </div>

        {/* Right: "Play vs..." Selector Panel with Visible Names & Limiters */}
        <div className="lg:col-span-6 bg-[#161B22] border border-[#2A323D] rounded-xl overflow-hidden flex flex-col max-h-[820px]">
          {showCreator ? (
            <form onSubmit={handleCreateBot} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center justify-between border-b border-[#242B35] pb-3">
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  Create Custom Bot
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreator(false)}
                  className="p-1.5 rounded-md bg-[#21262D] text-[#8B949E] hover:text-[#F0F3F6] cursor-pointer"
                  aria-label="Close creator"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#9BA6B2]">Bot Name</label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Gambit Challenger"
                    className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Piece Emblem</label>
                    <select
                      value={newAvatar}
                      onChange={(e) => setNewAvatar(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                    >
                      {Object.keys(AVATAR_PIECE_MAP).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Playstyle</label>
                    <select
                      value={newPersonality}
                      onChange={(e) => setNewPersonality(e.target.value as BotPersonality)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                    >
                      <option value="aggressive">Aggressive Gambit</option>
                      <option value="positional">Solid Positional</option>
                      <option value="chaotic">Chaotic / Trappy</option>
                      <option value="engine">Cold Engine</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Elo Rating (1 – ∞)</label>
                    <button
                      type="button"
                      onClick={() => setIsInfinityElo((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold cursor-pointer ${
                        isInfinityElo
                          ? 'bg-[#EAB308] text-[#111827]'
                          : 'bg-[#21262D] text-[#C9D1D9] border border-[#30363D]'
                      }`}
                    >
                      Set to ∞
                    </button>
                  </div>
                  {isInfinityElo ? (
                    <div className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#EAB308]/50 text-sm font-mono font-bold text-[#FACC15]">
                      ∞ (Unlimited Depth)
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={1}
                      max={4000}
                      value={newElo}
                      onChange={(e) => setNewElo(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm font-mono tabular-nums"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#9BA6B2]">
                    Chat Lines (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={newTrashTalk}
                    onChange={(e) => setNewTrashTalk(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-sm font-extrabold cursor-pointer"
              >
                Save Custom Bot
              </button>
            </form>
          ) : (
            <>
              {/* Spotlight Header ("Play Bots") */}
              <div className="px-5 pt-4 pb-3.5 space-y-3 border-b border-[#242B35] bg-[#131820]/80 shrink-0">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-display text-xl font-extrabold tracking-tight text-[#F0F3F6]">
                      Play Bots
                    </h2>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#D4A135] tabular-nums">
                      <Trophy className="w-3 h-3" />
                      {visibleDefeatedCount}/{allBots.length} Beaten
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setPracticeMode((prev) => {
                          const next = !prev;
                          if (next) setHintsEnabled(true);
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-bold whitespace-nowrap cursor-pointer ${
                        practiceMode
                          ? 'bg-[#1D283A] border-[#3B82F6] text-[#93C5FD]'
                          : 'bg-[#0D1117] border-[#30363D] text-[#9BA6B2]'
                      }`}
                    >
                      {practiceMode ? 'Bots Practice' : 'Rated Match'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleVoiceEnabled}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold whitespace-nowrap cursor-pointer ${
                        voiceEnabled
                          ? 'bg-[#2A2210] border-[#D4A135] text-[#FACC15]'
                          : 'bg-[#0D1117] border-[#30363D] text-[#8B949E]'
                      }`}
                    >
                      {voiceEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" />
                      )}
                      {voiceEnabled ? 'Voice On' : 'Voice Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setHintsEnabled((h) => !h)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-bold whitespace-nowrap cursor-pointer ${
                        hintsEnabled
                          ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                          : 'bg-[#0D1117] border-[#30363D] text-[#8B949E]'
                      }`}
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      Hints: {hintsEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                {/* Selected Bot Portrait + Speech Bubble */}
                <div className="flex items-start gap-3.5 text-left">
                  <div className="relative shrink-0">
                    <BotPortraitAvatar bot={selectedBot} sizeClass="w-20 h-20" />
                    {defeatedSet.has(selectedBot.id) && (
                      <span
                        title="Defeated!"
                        className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#22C55E] text-[#052E16] border-2 border-[#131820] flex items-center justify-center shadow"
                      >
                        <Crown className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="relative rounded-xl bg-[#0D1117] border border-[#2A323D] px-3 py-2 text-xs text-[#E6EDF3] leading-relaxed">
                      <span className="line-clamp-2">
                        “{selectedBot.trashTalk[0] ?? selectedBot.tagline}”
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {selectedBot.countryCode && (
                          <span
                            title={selectedBot.countryName ?? selectedBot.countryCode}
                            className="text-sm shrink-0"
                          >
                            {countryCodeToFlag(selectedBot.countryCode)}
                          </span>
                        )}
                        <span className="font-display text-base font-extrabold text-[#F0F3F6] truncate">
                          {selectedBot.name}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                          {selectedBot.elo === 'Infinity' ? '∞' : selectedBot.elo}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakBotLine(
                            selectedBot.trashTalk[0] ?? selectedBot.tagline,
                            selectedBot,
                            {enabled: true, soundEnabled: true},
                          )
                        }
                        title="Hear bot voice line"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[10px] font-bold text-[#FACC15] cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-3 h-3" />
                        Hear Voice
                      </button>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap text-[11px] font-mono">
                      <span className="text-[#9BA6B2]">
                        {selectedBot.playstyleLabel ?? selectedBot.personality}
                      </span>
                      {artCredit && (
                        <>
                          <span className="text-[#4B5563]">·</span>
                          <span className="text-[#8B949E] truncate">{artCredit}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Search + Worldview Switcher + Category Filter */}
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={botSearch}
                        onChange={(e) => setBotSearch(e.target.value)}
                        placeholder="Search Jesus, Noah, Mandela, Mittens, Chess.com..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                      />
                    </div>
                    {onChangeReligion && (
                      <select
                        value={activeReligion}
                        onChange={(e) => onChangeReligion(e.target.value as ReligionId)}
                        aria-label="Worldview roster"
                        title="Switch faith or secular roster"
                        className="px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#FACC15] shrink-0 cursor-pointer"
                      >
                        {RELIGION_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.appName} ({opt.label.split(' ')[0]})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => setTierFilter('All')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        tierFilter === 'All'
                          ? 'bg-[#D4A135] text-[#11151C]'
                          : 'bg-[#0D1117]/80 border border-[#242B35] text-[#9BA6B2] hover:text-[#F0F3F6]'
                      }`}
                    >
                      All ({allBots.length})
                    </button>
                    {visibleGroupsMeta.map((g) => (
                      <button
                        key={g.tier}
                        type="button"
                        onClick={() => setTierFilter(g.tier)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          tierFilter === g.tier
                            ? 'bg-[#22C55E] text-[#052E16]'
                            : 'bg-[#0D1117] border border-[#2A323D] text-[#9BA6B2]'
                        }`}
                      >
                        {g.displayShort}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Scrollable Categorized Portrait Grid with Defeated Checkmarks */}
              <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
                {filteredGroups.map((group) => {
                  if (group.bots.length === 0) return null;
                  const groupBeaten = group.bots.filter((b) => defeatedSet.has(b.id)).length;
                  return (
                    <div key={group.tier} className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#9BA6B2]">
                        <span className="inline-flex items-center gap-1.5">
                          <span>{group.displayLabel}</span>
                          <HelpCircle className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-[10px] text-[#8B949E] tabular-nums">
                          {groupBeaten}/{group.bots.length}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {group.bots.map((bot) => {
                          const isSelected = selectedBot.id === bot.id;
                          const isBeaten = defeatedSet.has(bot.id);
                          return (
                            <button
                              key={bot.id}
                              type="button"
                              onClick={() => {
                                setSelectedBot(bot);
                                speakBotLine(bot.trashTalk[0] ?? bot.tagline, bot, {
                                  enabled: voiceEnabled,
                                  soundEnabled: settings.soundEnabled,
                                });
                              }}
                              title={`${bot.name} (${bot.elo === 'Infinity' ? '∞' : bot.elo})`}
                              className={`relative group flex flex-col items-center rounded-lg p-1.5 border text-center transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/60'
                                  : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                              }`}
                            >
                              <div className="relative w-full">
                                <BotPortraitAvatar bot={bot} sizeClass="w-full aspect-square" />
                                {isBeaten && (
                                  <span
                                    title="Defeated"
                                    className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#22C55E] text-[#052E16] flex items-center justify-center shadow"
                                  >
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <span className="mt-1.5 text-[11px] font-bold text-[#F0F3F6] leading-tight line-clamp-1 w-full">
                                {bot.name}
                              </span>
                              <span className="text-[10px] font-mono font-semibold tabular-nums text-[#8B949E] mt-0.5">
                                {bot.elo === 'Infinity' ? '∞' : bot.elo}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Custom Bots Category */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-[#9BA6B2]">
                    <span>CUSTOM BOTS ({customBots.length})</span>
                    <button
                      type="button"
                      onClick={() => setShowCreator(true)}
                      className="inline-flex items-center gap-1 text-[#22C55E] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Bot
                    </button>
                  </div>
                  {customBots.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {customBots.map((bot) => {
                        const isSelected = selectedBot.id === bot.id;
                        const isBeaten = defeatedSet.has(bot.id);
                        return (
                          <div key={bot.id} className="relative group">
                            <button
                              type="button"
                              onClick={() => setSelectedBot(bot)}
                              title={`${bot.name} (${bot.elo === 'Infinity' ? '∞' : bot.elo})`}
                              className={`w-full flex flex-col items-center rounded-lg p-1.5 border text-center transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/60'
                                  : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                              }`}
                            >
                              <div className="relative w-full">
                                <BotPortraitAvatar bot={bot} sizeClass="w-full aspect-square" />
                                {isBeaten && (
                                  <span
                                    title="Defeated"
                                    className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#22C55E] text-[#052E16] flex items-center justify-center shadow"
                                  >
                                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <span className="mt-1.5 text-[11px] font-bold text-[#F0F3F6] leading-tight line-clamp-1 w-full">
                                {bot.name}
                              </span>
                              <span className="text-[10px] font-mono font-semibold tabular-nums text-[#8B949E] mt-0.5">
                                {bot.elo === 'Infinity' ? '∞' : bot.elo}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCustomBot(bot.id)}
                              aria-label={`Delete ${bot.name}`}
                              className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#161B22] border border-[#30363D] text-[#F87171] hidden group-hover:flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Bottom Side Selector (White | Random | Black) + Limiters + Play CTA */}
              <div className="p-4 border-t border-[#242B35] bg-[#131820] space-y-2.5 shrink-0">
                {/* Collapsible Self-Imposed Limiters Panel */}
                {showLimitersPanel && (
                  <div className="p-3 rounded-lg bg-[#0D1117] border border-[#2A323D] space-y-3 max-h-60 overflow-y-auto">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#FACC15]">
                        Challenge Limiters (Hustler & Blindfold)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBlindfoldMode('none');
                          setRemovedOddsSlots([]);
                          setNoCastling(false);
                          setSpeedClockSec(0);
                          setHintsEnabled(true);
                        }}
                        className="text-[11px] text-[#8B949E] hover:text-[#F0F3F6] cursor-pointer"
                      >
                        Reset All
                      </button>
                    </div>

                    {/* 1. Blindfold Empty Board */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#9BA6B2]">
                        Board Visibility (GothamChess Blindfold Challenge)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            {id: 'none', label: 'Normal'},
                            {id: 'own-only', label: 'Own Pieces Only'},
                            {id: 'empty', label: 'Empty Board'},
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setBlindfoldMode(opt.id)}
                            className={`px-2 py-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                              blindfoldMode === opt.id
                                ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                                : 'bg-[#161B22] border-[#2A323D] text-[#9BA6B2]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. Hustler Piece Odds Presets */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#9BA6B2]">
                        Hustler Piece Odds (Start Down Material)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ODDS_PRESETS.map((preset) => {
                          const active =
                            preset.removed.length === removedOddsSlots.length &&
                            preset.removed.every((s) => removedOddsSlots.includes(s));
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setRemovedOddsSlots(preset.removed)}
                              title={preset.desc}
                              className={`px-2 py-1 rounded text-[11px] font-semibold border whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-[#2A2210] border-[#D4A135] text-[#FACC15]'
                                  : 'bg-[#161B22] border-[#2A323D] text-[#C9D1D9]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Piece Checkboxes */}
                      <div className="grid grid-cols-4 gap-1 pt-1">
                        {(Object.keys(ODDS_SLOT_LABELS) as OddsPieceSlot[]).map((slot) => {
                          const removed = removedOddsSlots.includes(slot);
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => toggleOddsSlot(slot)}
                              className={`px-1.5 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                                removed
                                  ? 'bg-[#2A181A] border-[#EF4444]/60 text-[#FCA5A5] line-through'
                                  : 'bg-[#161B22] border-[#2A323D] text-[#9BA6B2]'
                              }`}
                            >
                              {ODDS_SLOT_LABELS[slot]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. No Castling & Speed Clock */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setNoCastling((v) => !v)}
                        className={`px-2.5 py-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                          noCastling
                            ? 'bg-[#2A181A] border-[#EF4444]/60 text-[#FCA5A5]'
                            : 'bg-[#161B22] border-[#2A323D] text-[#C9D1D9]'
                        }`}
                      >
                        {noCastling ? 'No Castling: Active' : 'Allow Castling'}
                      </button>

                      <select
                        value={speedClockSec}
                        onChange={(e) => setSpeedClockSec(Number(e.target.value) as 0 | 60 | 180 | 300)}
                        className="px-2 py-1.5 rounded bg-[#161B22] border border-[#2A323D] text-[11px] font-semibold text-[#C9D1D9]"
                        aria-label="Speed Clock Limiter"
                      >
                        <option value={0}>Clock: Untimed</option>
                        <option value={60}>Speed Clock: 1:00</option>
                        <option value={180}>Speed Clock: 3:00</option>
                        <option value={300}>Speed Clock: 5:00</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setShowLimitersPanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      activeLimiterCount > 0 || showLimitersPanel
                        ? 'bg-[#2A2210] border-[#D4A135] text-[#FACC15]'
                        : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Challenge Setup{activeLimiterCount > 0 ? ` (${activeLimiterCount})` : ''}
                  </button>

                  {/* 3-Way Chess.com Side Selector: White | ? Random | Black */}
                  <div className="flex items-center gap-1.5" role="group" aria-label="Choose side">
                    <button
                      type="button"
                      title="Play as White"
                      onClick={() => {
                        setSideChoice('w');
                        setPlayerColor('w');
                      }}
                      className={`w-10 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                        sideChoice === 'w'
                          ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/70'
                          : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                      }`}
                    >
                      <span className="w-5 h-5">
                        <PieceSvg type="k" color="w" styleId={settings.pieceStyle} />
                      </span>
                    </button>
                    <button
                      type="button"
                      title="Random Side"
                      onClick={() => setSideChoice('random')}
                      className={`w-10 h-9 rounded-lg border font-display font-black text-sm flex items-center justify-center cursor-pointer transition-colors ${
                        sideChoice === 'random'
                          ? 'bg-[#1D2E25] border-[#22C55E] text-[#F0F3F6] ring-1 ring-[#22C55E]/70'
                          : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:border-[#444C56]'
                      }`}
                    >
                      ?
                    </button>
                    <button
                      type="button"
                      title="Play as Black"
                      onClick={() => {
                        setSideChoice('b');
                        setPlayerColor('b');
                      }}
                      className={`w-10 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                        sideChoice === 'b'
                          ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/70'
                          : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                      }`}
                    >
                      <span className="w-5 h-5">
                        <PieceSvg type="k" color="b" styleId={settings.pieceStyle} />
                      </span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const resolvedColor: 'w' | 'b' =
                      sideChoice === 'random'
                        ? Math.random() < 0.5
                          ? 'w'
                          : 'b'
                        : sideChoice;
                    startVsBot(selectedBot, resolvedColor);
                  }}
                  className="w-full py-3.5 px-5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-display text-lg font-extrabold tracking-wide transition-transform active:translate-y-[1px] cursor-pointer"
                >
                  Play
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // ACTIVE IN-GAME CHESS.COM WORKSPACE
  // ============================================================================
  const botColor = playerColor === 'w' ? 'b' : 'w';
  const botCaptured = botColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const playerCaptured = playerColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const playerMatAdv =
    playerColor === 'w' ? capturedSummary.whiteAdvantage : -capturedSummary.whiteAdvantage;
  const botMatAdv = -playerMatAdv;
  const isPlayerTurn = chessRef.current.turn() === playerColor && !outcome;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Board Column */}
      <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
        {/* Blindfold Announcer Banner when Blindfold Mode is active */}
        {blindfoldMode !== 'none' && (
          <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#2A2210] border border-[#D4A135]/60 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <EyeOff className="w-4 h-4 text-[#FACC15] shrink-0" />
              <span className="font-semibold text-[#FEF3C7] truncate">
                {lastOpponentAnnounce
                  ? `${selectedBot.name} played: ${lastOpponentAnnounce}`
                  : `${blindfoldMode === 'empty' ? 'Empty Board Blindfold' : 'Hidden Opponent Pieces'} active`}
              </span>
            </div>
            <button
              type="button"
              onClick={triggerTemporaryPeek}
              disabled={peekActive}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#161B22] border border-[#D4A135]/50 text-[11px] font-bold text-[#FACC15] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              {peekActive ? 'Peeking...' : `3s Peek (${peekCount})`}
            </button>
          </div>
        )}

        {/* Top Opponent Bar */}
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#161B22] border border-[#2A323D]">
          <div className="flex items-center gap-3 min-w-0">
            <BotPortraitAvatar bot={selectedBot} sizeClass="w-9 h-9" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-[#F0F3F6] truncate">
                  {selectedBot.name}
                </span>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#8B949E]">
                  ({selectedBot.elo === 'Infinity' ? '∞' : selectedBot.elo})
                </span>
                {blindfoldMode === 'none' && botCaptured.length > 0 && (
                  <div className="flex items-center gap-0.5">
                    {botCaptured.slice(0, 8).map((sym, idx) => (
                      <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                        <PieceSvg type={sym} color={playerColor} styleId={settings.pieceStyle} />
                      </div>
                    ))}
                    {botMatAdv > 0 && (
                      <span className="text-[10px] font-mono font-bold text-[#8B949E] ml-0.5 tabular-nums">
                        +{botMatAdv}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <p className="text-[11px] text-[#8B949E] truncate">
                  {thinking ? 'Thinking...' : `“${latestBotChat}”`}
                </p>
                {!thinking && (
                  <button
                    type="button"
                    onClick={() =>
                      speakBotLine(latestBotChat, selectedBot, {enabled: true, soundEnabled: true})
                    }
                    aria-label="Replay bot voice line"
                    title="Replay voice line"
                    className="p-0.5 rounded text-[#D4A135] hover:text-[#FACC15] shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceEnabled}
              aria-label={voiceEnabled ? 'Mute bot voice' : 'Unmute bot voice'}
              title={voiceEnabled ? 'Voice: On' : 'Voice: Off'}
              className={`p-1.5 rounded-md border cursor-pointer ${
                voiceEnabled
                  ? 'bg-[#2A2210] border-[#D4A135]/60 text-[#FACC15]'
                  : 'bg-[#21262D] border-[#30363D] text-[#8B949E]'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopBotVoice();
                setInGame(false);
              }}
              className="text-xs font-semibold px-2.5 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#C9D1D9] whitespace-nowrap cursor-pointer"
            >
              Change Bot
            </button>
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open board settings"
                className="p-1.5 rounded-md text-[#8B949E] hover:text-[#F0F3F6] hover:bg-[#21262D] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation={playerColor}
          interactive={!outcome}
          allowedColor={playerColor}
          lastMove={lastMove}
          hideLastMoveHighlight={effectiveBlindfoldMode === 'empty'}
          blindfoldMode={effectiveBlindfoldMode}
          premove={premove}
          onSetPremove={setPremove}
          onMove={handlePlayerMove}
          extraArrows={practiceMode && hintsEnabled ? practiceArrows : []}
          skipValidation={startingFen !== new Chess().fen()}
          evalCp={evalCp}
        />

        {/* Blindfold SAN Quick-Type Bar when empty/hidden board active */}
        {blindfoldMode !== 'none' && !outcome && (
          <form
            onSubmit={handleBlindSanSubmit}
            className="w-full max-w-[540px] flex flex-col gap-1"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={blindSanInput}
                onChange={(e) => setBlindSanInput(e.target.value)}
                placeholder="Blindfold SAN input (e.g. e4, Nf3, Bc4, O-O) or click squares..."
                disabled={!isPlayerTurn}
                className="flex-1 px-3 py-2 rounded-lg bg-[#161B22] border border-[#2A323D] font-mono text-xs"
              />
              <button
                type="submit"
                disabled={!isPlayerTurn}
                className="px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Play Move
              </button>
            </div>
            {blindSanError && (
              <span className="text-[11px] text-[#FCA5A5] font-mono px-1">{blindSanError}</span>
            )}
          </form>
        )}

        {/* Bottom Player Bar */}
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-[#161B22] border border-[#2A323D]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-[#0D1117] border border-[#2A323D] p-1 shrink-0">
              <PieceSvg type="k" color={playerColor} styleId={settings.pieceStyle} />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-sm text-[#F0F3F6]">You</span>
              <EquippedBadgeTag badgeId={equippedBadgeId} compact />
              <span className="text-[11px] font-mono text-[#8B949E]">
                ({playerColor === 'w' ? 'White' : 'Black'})
              </span>
              {blindfoldMode === 'none' && playerCaptured.length > 0 && (
                <div className="flex items-center gap-0.5">
                  {playerCaptured.slice(0, 8).map((sym, idx) => (
                    <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                      <PieceSvg type={sym} color={botColor} styleId={settings.pieceStyle} />
                    </div>
                  ))}
                  {playerMatAdv > 0 && (
                    <span className="text-[10px] font-mono font-bold text-[#22C55E] ml-0.5 tabular-nums">
                      +{playerMatAdv}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {speedClockSec > 0 && (
              <span
                className={`px-2.5 py-1 rounded-md font-mono text-xs font-bold tabular-nums border ${
                  playerClockLeft <= 15
                    ? 'bg-[#2A181A] border-[#EF4444] text-[#FCA5A5]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#FACC15]'
                }`}
              >
                {formatClockSeconds(playerClockLeft)}
              </span>
            )}
            <span
              className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold ${
                isPlayerTurn
                  ? 'bg-[#1D2E25] text-[#86EFAC] border border-[#22C55E]/40'
                  : 'bg-[#0D1117] text-[#8B949E]'
              }`}
            >
              {outcome ? outcome.result : isPlayerTurn ? 'Your Turn' : 'Bot Turn'}
            </span>
          </div>
        </div>
      </div>

      {/* Right Chess.com Sidebar (Moves | Live Chat | Hints & Lines) */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#242B35] pb-3">
          <div>
            <div className="text-[11px] font-mono text-[#8B949E]">
              {selectedBot.tier} · {selectedBot.playstyleLabel ?? selectedBot.personality}
            </div>
            <h3 className="font-display text-base font-bold text-[#F0F3F6]">
              vs {selectedBot.name}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => {
                setPracticeMode((prev) => {
                  const next = !prev;
                  if (next) {
                    setHintsEnabled(true);
                  } else {
                    const ratedPolicy = getHintPolicy(selectedBot.elo, 'match');
                    setHintsLeft(ratedPolicy.maxHints);
                    setPracticeArrows([]);
                    setPracticeSteps([]);
                  }
                  return next;
                });
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                practiceMode
                  ? 'bg-[#1D283A] border-[#3B82F6] text-[#93C5FD]'
                  : 'bg-[#0D1117] border-[#30363D] text-[#8B949E]'
              }`}
            >
              {practiceMode ? 'Practice' : 'Rated'}
            </button>
            <button
              type="button"
              onClick={() => {
                setHintsEnabled((h) => !h);
                setPracticeArrows([]);
                setPracticeSteps([]);
              }}
              className={`px-2 py-1 rounded text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                hintsEnabled
                  ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                  : 'bg-[#0D1117] border-[#30363D] text-[#8B949E]'
              }`}
            >
              Hints: {hintsEnabled ? 'On' : 'Off'}
            </button>
            <span className="font-mono text-xs font-bold tabular-nums text-[#FACC15]">
              {selectedBot.elo === 'Infinity' ? '∞' : selectedBot.elo}
            </span>
          </div>
        </div>

        {/* Prominent Post-Game Summary at Top of Sidebar (No Scroll Away Needed) */}
        {outcome && (
          <div className="p-3.5 rounded-lg bg-[#0D1117] border border-[#D4A135]/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-[#FACC15]">
                {outcome.result} · {outcome.reason}
              </div>
              {selectedBot.countryCode && (
                <span className="text-[11px] font-mono text-[#86EFAC]">
                  {countryCodeToFlag(selectedBot.countryCode)} {selectedBot.countryName ?? selectedBot.countryCode} Stamped
                </span>
              )}
            </div>
            <ChurchQuoteCard
              religion={settings.religion}
              outcome={
                outcome.result === '1/2-1/2'
                  ? 'draw'
                  : (outcome.result === '1-0' && playerColor === 'w') ||
                      (outcome.result === '0-1' && playerColor === 'b')
                    ? 'win'
                    : 'loss'
              }
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
              >
                Game Review
              </button>
              <button
                type="button"
                onClick={() => startVsBot(selectedBot, playerColor)}
                className="flex-1 py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
              >
                Rematch
              </button>
            </div>
          </div>
        )}

        {/* 3 Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#0D1117] border border-[#242B35]">
          <button
            type="button"
            onClick={() => setSidebarTab('moves')}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
              sidebarTab === 'moves'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'text-[#8B949E] hover:text-[#F0F3F6]'
            }`}
          >
            Moves
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('chat')}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              sidebarTab === 'chat'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'text-[#8B949E] hover:text-[#F0F3F6]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
            {unreadChat && sidebarTab !== 'chat' && (
              <span className="w-2 h-2 rounded-full bg-[#EF4444]" aria-label="Unread message" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarTab('hints')}
            className={`py-1.5 px-2 rounded-md text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              sidebarTab === 'hints'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'text-[#8B949E] hover:text-[#F0F3F6]'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Hints
          </button>
        </div>

        {/* Tab 1: Chess.com Alternating Move Sheet */}
        {sidebarTab === 'moves' && (
          <div className="h-60 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] font-mono text-xs text-[#C9D1D9]">
            {chessRef.current.history().length === 0 ? (
              <div className="p-3 text-[#6E7681]">Make your opening move.</div>
            ) : (
              <div>
                {Array.from(
                  {length: Math.ceil(chessRef.current.history().length / 2)},
                  (_, i) => {
                    const hist = chessRef.current.history();
                    return (
                      <div
                        key={i}
                        className={`grid grid-cols-[36px_1fr_1fr] px-3 py-1.5 ${
                          i % 2 === 1 ? 'bg-[#161B22]' : ''
                        }`}
                      >
                        <span className="text-[#6E7681] tabular-nums">{i + 1}.</span>
                        <span className="font-semibold">{hist[i * 2]}</span>
                        <span className="font-semibold">{hist[i * 2 + 1] ?? ''}</span>
                      </div>
                    );
                  },
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Live Bot Chat */}
        {sidebarTab === 'chat' && (
          <div className="space-y-2.5">
            <div
              ref={chatScrollRef}
              className="h-44 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] p-3 space-y-2"
            >
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div className="flex items-center gap-1.5 max-w-[92%]">
                    <div
                      className={`px-3 py-1.5 rounded-lg text-xs leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-[#22C55E] text-[#052E16] font-medium'
                          : 'bg-[#161B22] border border-[#2A323D] text-[#EEF2F6]'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.sender === 'bot' && (
                      <button
                        type="button"
                        onClick={() =>
                          speakBotLine(msg.text, selectedBot, {enabled: true, soundEnabled: true})
                        }
                        aria-label="Speak line"
                        className="p-1 rounded bg-[#161B22] border border-[#2A323D] text-[#D4A135] hover:text-[#FACC15] shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#6E7681] mt-0.5 px-1">
                    {msg.sender === 'user' ? 'You' : selectedBot.name} · {msg.timestamp}
                  </span>
                </div>
              ))}
              {chatReplying && (
                <div className="flex items-center gap-2 text-xs text-[#FACC15] px-1">
                  <span className="italic">{selectedBot.name} is replying...</span>
                </div>
              )}
              {chatError && (
                <div className="px-2.5 py-1.5 rounded bg-[#2A181A] border border-[#EF4444]/60 text-[11px] text-[#FCA5A5]">
                  {chatError}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_CHATS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={chatReplying}
                  onClick={() => void handleSendChat(chip)}
                  className="px-2 py-1 rounded-md bg-[#0D1117] border border-[#2A323D] hover:border-[#81B64C] disabled:opacity-45 text-[11px] font-medium text-[#C9D1D9] cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendChat();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Talk to ${selectedBot.name} (e.g. I'm playing Caro-Kann)...`}
                className="flex-1 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
              />
              <button
                type="submit"
                disabled={chatReplying}
                className="px-3 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] text-xs font-bold flex items-center gap-1 cursor-pointer"
                aria-label="Send chat message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* Tab 3: Hints On/Off & Practice Hint Arrows (No Cooldowns) */}
        {sidebarTab === 'hints' && (
          <div className="space-y-3 rounded-lg bg-[#0D1117] border border-[#242B35] p-3.5">
            {!hintsEnabled ? (
              <div className="py-4 text-center space-y-2.5">
                <Lightbulb className="w-6 h-6 text-[#8B949E] mx-auto" />
                <div className="text-xs font-bold text-[#F0F3F6]">Hints Turned Off</div>
                <p className="text-xs text-[#8B949E] leading-relaxed">
                  You disabled hints for a pure self-reliance match. Toggle Hints back on anytime below.
                </p>
                <button
                  type="button"
                  onClick={() => setHintsEnabled(true)}
                  className="px-3 py-1.5 rounded-md bg-[#1D2E25] border border-[#22C55E] text-xs font-bold text-[#86EFAC] cursor-pointer"
                >
                  Turn Hints On
                </button>
              </div>
            ) : !hintPolicy.allowed ? (
              <div className="py-4 text-center space-y-2.5">
                <Lock className="w-6 h-6 text-[#FACC15] mx-auto" />
                <div className="text-xs font-bold text-[#F0F3F6]">{hintPolicy.tierLabel}</div>
                <p className="text-xs text-[#8B949E] leading-relaxed">
                  {hintPolicy.lockedReason}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeMode(true);
                    setHintsEnabled(true);
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#1D283A] border border-[#3B82F6] text-xs font-bold text-[#93C5FD] cursor-pointer"
                >
                  Switch to Bots Practice (Unlimited Arrows)
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F0F3F6]">
                    {practiceMode ? 'Practice Hint Arrows' : 'Move Hints'}
                  </span>
                  <span className="font-mono font-bold tabular-nums text-[#86EFAC]">
                    {practiceMode ? 'Unlimited · No Cooldown' : `${hintsLeft} / ${hintPolicy.maxHints} left`}
                  </span>
                </div>
                <div className="text-[11px] text-[#8B949E]">{hintPolicy.tierLabel}</div>

                <button
                  type="button"
                  onClick={handleRequestPracticeHint}
                  disabled={
                    hintBusy ||
                    (!practiceMode && hintsLeft <= 0) ||
                    !isPlayerTurn ||
                    Boolean(outcome)
                  }
                  className="w-full py-2.5 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {hintBusy ? (
                    'Calculating Best Line...'
                  ) : !practiceMode && hintsLeft <= 0 ? (
                    'No Hints Remaining This Game'
                  ) : (
                    <>
                      <Lightbulb className="w-3.5 h-3.5" />
                      {practiceMode ? 'Refresh 3-Move Hint Arrows' : 'Show Move Hint (No Arrows)'}
                    </>
                  )}
                </button>

                {practiceSteps.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#242B35]">
                    <div className="text-[11px] font-semibold text-[#FACC15]">
                      {practiceMode ? 'Hint Arrows on Board:' : 'Suggested Line:'}
                    </div>
                    {practiceSteps.map((st) => (
                      <div
                        key={`${st.ply}-${st.san}`}
                        className="px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] font-mono text-[11px] flex items-center gap-2"
                      >
                        <span className="font-bold text-[#FACC15]">{st.ply}.</span>
                        <span>{st.description}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {!outcome && (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleTakeback}
              disabled={chessRef.current.history().length < 2 || thinking}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
              Takeback
            </button>
            <button
              type="button"
              onClick={() => startVsBot(selectedBot, playerColor)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restart
            </button>
            <button
              type="button"
              onClick={() => {
                if (settings.confirmResign && !confirmingResign) {
                  setConfirmingResign(true);
                  return;
                }
                setConfirmingResign(false);
                finishBotGame(playerColor === 'w' ? '0-1' : '1-0', 'Resignation');
              }}
              onBlur={() => setConfirmingResign(false)}
              className="py-2.5 px-4 rounded-lg bg-[#2A181A] hover:bg-[#3D2024] border border-[#7F1D1D] text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              {confirmingResign ? 'Confirm Resign?' : 'Resign'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
