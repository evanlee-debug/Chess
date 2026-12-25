import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Chess, type Color, type PieceSymbol} from 'chess.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogIn,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {auth, signInWithGooglePopup} from '../firebase';
import {
  authenticateWithFirebaseToken,
  registerWebsiteAccount,
  sanitizeUsername,
  signInWebsiteAccount,
  type AuthSessionResult,
} from '../services/accountService';
import {loadUserCloudBundle} from '../services/firestoreSync';
import type {
  ChessSettings,
  ExperienceTier,
  PieceStyleId,
  ReligionId,
  UiThemeId,
} from '../types/chess';
import {
  saveQuizDetailLocal,
  type QuizResultSummary,
} from '../utils/quizPersonalization';
import {getReligionBrand, RELIGION_OPTIONS} from '../utils/religionBrand';
import {PWAInstallButton} from './AndroidInstallCard';
import {ChessComBrandLogo} from './ChessComIcons';
import {PieceSvg} from './PieceSvg';
import {PlacementQuiz} from './PlacementQuiz';

const EMBLEM_OPTIONS = [
  {id: 'k', label: 'King'},
  {id: 'q', label: 'Queen'},
  {id: 'n', label: 'Knight'},
  {id: 'b', label: 'Bishop'},
  {id: 'r', label: 'Rook'},
  {id: 'p', label: 'Pawn'},
] as const;

const PIECE_STYLE_CHOICES: Array<{id: PieceStyleId; label: string}> = [
  {id: 'angelic', label: 'Angelic'},
  {id: 'staunton', label: 'Staunton'},
  {id: 'neo', label: 'Neo'},
];

const STARTER_THEMES: Array<{
  id: UiThemeId;
  label: string;
  swatch: string;
  lightSq: string;
  darkSq: string;
  highlight: string;
}> = [
  {
    id: 'eon-gold',
    label: 'Black & Gold',
    swatch: '#D4A135',
    lightSq: '#ECE3D2',
    darkSq: '#5E4E35',
    highlight: 'rgba(212, 161, 53, 0.48)',
  },
  {
    id: 'chesscom',
    label: 'Classic Green',
    swatch: '#81B64C',
    lightSq: '#EBECD0',
    darkSq: '#739552',
    highlight: 'rgba(246, 246, 105, 0.55)',
  },
  {
    id: 'heaven',
    label: 'Ivory & Gold',
    swatch: '#F0CA65',
    lightSq: '#FAF6EB',
    darkSq: '#B59B5E',
    highlight: 'rgba(234, 179, 8, 0.42)',
  },
  {
    id: 'royal-purple',
    label: 'Amethyst',
    swatch: '#A855F7',
    lightSq: '#EBE4F7',
    darkSq: '#664B8F',
    highlight: 'rgba(192, 132, 252, 0.48)',
  },
  {
    id: 'emerald-cathedral',
    label: 'Emerald',
    swatch: '#10B981',
    lightSq: '#DDEFE7',
    darkSq: '#2A6F56',
    highlight: 'rgba(52, 211, 153, 0.44)',
  },
  {
    id: 'crimson-rosewood',
    label: 'Rosewood',
    swatch: '#F43F5E',
    lightSq: '#F6E6E9',
    darkSq: '#8C3B4F',
    highlight: 'rgba(251, 113, 133, 0.46)',
  },
];

interface ClassicShowcaseGame {
  id: string;
  label: string;
  event: string;
  moves: string[];
  startPly: number;
  note: string;
}

const SHOWCASE_GAMES: ClassicShowcaseGame[] = [
  {
    id: 'opera',
    label: 'Opera Game',
    event: 'Morphy · Paris 1858',
    moves: [
      'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5',
      'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6', 'Bg5', 'b5', 'Nxb5', 'cxb5',
      'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+',
      'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#',
    ],
    startPly: 25,
    note: 'Queen sacrifice for mate',
  },
  {
    id: 'legall',
    label: "Légal's Mate",
    event: 'Paris · 1750',
    moves: [
      'e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1',
      'Bxf7+', 'Ke7', 'Nd5#',
    ],
    startPly: 5,
    note: 'Classic 7-move trap',
  },
  {
    id: 'italian',
    label: 'Italian Attack',
    event: 'ECO C54 · Classical Line',
    moves: [
      'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4',
      'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O', 'Bxc3', 'd5', 'Bf6', 'Re1', 'Ne7',
      'Rxe4', 'd6', 'Bg5', 'Bxg5', 'Nxg5', 'O-O', 'Nxh7',
    ],
    startPly: 14,
    note: 'Tactical kingside storm',
  },
];

function computeBoardSnapshot(moves: string[], ply: number) {
  const chess = new Chess();
  const clamped = Math.max(0, Math.min(moves.length, ply));
  let lastMove: {from: string; to: string; san: string} | null = null;
  for (let i = 0; i < clamped; i++) {
    try {
      const m = chess.move(moves[i]);
      if (m) lastMove = {from: m.from, to: m.to, san: m.san};
    } catch {
      break;
    }
  }
  const moveNum = clamped === 0 ? 0 : Math.ceil(clamped / 2);
  const sideLabel = clamped % 2 === 1 ? '.' : '...';
  return {
    board: chess.board(),
    fen: chess.fen(),
    lastMove,
    label: lastMove ? `${moveNum}${sideLabel} ${lastMove.san}` : 'Starting Position',
    isMate: chess.isCheckmate(),
    isCheck: chess.isCheck(),
    ply: clamped,
  };
}

function getPasswordStrength(pw: string): {score: number; label: string; colorClass: string} {
  if (!pw) return {score: 0, label: '', colorClass: 'bg-[#353028]'};
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return {score: 1, label: 'Weak', colorClass: 'bg-[#EF4444]'};
  if (score === 2) return {score: 2, label: 'Fair', colorClass: 'bg-[#F59E0B]'};
  if (score === 3) return {score: 3, label: 'Good', colorClass: 'bg-[#D4A135]'};
  return {score: 4, label: 'Strong', colorClass: 'bg-[#22C55E]'};
}

function GoogleBrandIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.45c-.24 1.25-.96 2.31-2.05 3.02l3.31 2.57c1.93-1.78 3.04-4.4 3.04-7.5 0-.72-.06-1.41-.19-2.09H12z"
      />
      <path
        fill="#4285F4"
        d="M12 22c2.7 0 4.96-.9 6.61-2.43l-3.31-2.57c-.92.62-2.1.99-3.3.99-2.54 0-4.69-1.71-5.46-4.01H3.12v2.65C4.76 19.9 8.12 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.54 13.98A5.99 5.99 0 0 1 6.23 12c0-.69.12-1.36.31-1.98V7.37H3.12A9.97 9.97 0 0 0 2 12c0 1.61.39 3.13 1.12 4.63l3.42-2.65z"
      />
      <path
        fill="#34A853"
        d="M12 6.01c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 3.02 14.7 2 12 2 8.12 2 4.76 4.1 3.12 7.37l3.42 2.65C7.31 7.72 9.46 6.01 12 6.01z"
      />
    </svg>
  );
}

interface PendingGoogleOnboarding {
  idToken: string;
  username: string;
  displayName: string;
}

interface AccountGateProps {
  defaultSettings: ChessSettings;
  onAuthenticated: (session: AuthSessionResult) => void;
}

export function AccountGate({
  defaultSettings,
  onAuthenticated,
}: AccountGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [registerStep, setRegisterStep] = useState<'details' | 'quiz'>('details');
  const [showCustomize, setShowCustomize] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Live Replay Board state
  const [gameIdx, setGameIdx] = useState(0);
  const [ply, setPly] = useState(SHOWCASE_GAMES[0].startPly);
  const [autoPlay, setAutoPlay] = useState(true);
  const [pieceStyle, setPieceStyle] = useState<PieceStyleId>(
    defaultSettings.pieceStyle === 'staunton' || defaultSettings.pieceStyle === 'neo'
      ? defaultSettings.pieceStyle
      : 'angelic',
  );

  // Shared credentials
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Registration-only fields
  const [displayName, setDisplayName] = useState('');
  const [avatarEmblem, setAvatarEmblem] = useState<string>('k');
  const [starterTheme, setStarterTheme] = useState<UiThemeId>(defaultSettings.uiTheme);
  const [starterReligion, setStarterReligion] = useState<ReligionId>(
    defaultSettings.religion ?? 'secular',
  );
  const [guildMotto, setGuildMotto] = useState('Clarity guides every square.');
  const brand = getReligionBrand(starterReligion);

  // Google Sign-In state
  const [googleBusy, setGoogleBusy] = useState(false);
  const [pendingGoogle, setPendingGoogle] = useState<PendingGoogleOnboarding | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeGame = SHOWCASE_GAMES[gameIdx] ?? SHOWCASE_GAMES[0];
  const activeThemeMeta =
    STARTER_THEMES.find((t) => t.id === starterTheme) ?? STARTER_THEMES[0];

  const snapshot = useMemo(
    () => computeBoardSnapshot(activeGame.moves, ply),
    [activeGame.moves, ply],
  );

  // Smooth GPU glide animation tracking for the login showcase board
  interface ShowcaseGlideItem {
    key: string;
    toSq: string;
    toCol: number;
    toRow: number;
    fromDxPct: number;
    fromDyPct: number;
    color: Color;
    type: PieceSymbol;
    isKnight: boolean;
  }
  interface ShowcaseCaptureGhost {
    key: string;
    col: number;
    row: number;
    color: Color;
    type: PieceSymbol;
  }
  const prevShowcaseRef = useRef<{
    gameId: string;
    ply: number;
    pieces: Record<string, string>;
  } | null>(null);
  const glideRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const glideSeqRef = useRef(0);
  const [showcaseGlides, setShowcaseGlides] = useState<ShowcaseGlideItem[]>([]);
  const [showcaseCapture, setShowcaseCapture] = useState<ShowcaseCaptureGhost | null>(null);

  useLayoutEffect(() => {
    const fileOrder = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const currentPieces: Record<string, string> = {};
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = snapshot.board[r][c];
        if (cell) currentPieces[`${fileOrder[c]}${8 - r}`] = `${cell.color}-${cell.type}`;
      }
    }

    const prev = prevShowcaseRef.current;
    prevShowcaseRef.current = {gameId: activeGame.id, ply, pieces: currentPieces};

    if (!prev || prev.gameId !== activeGame.id || prev.ply === ply) {
      setShowcaseGlides([]);
      setShowcaseCapture(null);
      return;
    }

    const toCoords = (sq: string) => ({
      col: fileOrder.indexOf(sq[0]),
      row: 8 - Number(sq[1]),
    });

    const seq = ++glideSeqRef.current;
    const glides: ShowcaseGlideItem[] = [];
    let cap: ShowcaseCaptureGhost | null = null;

    const pushMove = (fromSq: string, toSq: string, code: string) => {
      const f = toCoords(fromSq);
      const t = toCoords(toSq);
      if (f.col < 0 || t.col < 0) return;
      const [color, type] = code.split('-') as [Color, PieceSymbol];
      glides.push({
        key: `sg-${seq}-${toSq}`,
        toSq,
        toCol: t.col,
        toRow: t.row,
        fromDxPct: (f.col - t.col) * 100,
        fromDyPct: (f.row - t.row) * 100,
        color,
        type,
        isKnight: type === 'n',
      });
    };

    if (ply === prev.ply + 1 && snapshot.lastMove && currentPieces[snapshot.lastMove.to]) {
      const {from, to} = snapshot.lastMove;
      const code = currentPieces[to];
      pushMove(from, to, code);

      if (prev.pieces[to] && prev.pieces[to][0] !== code[0]) {
        const [cc, ct] = prev.pieces[to].split('-') as [Color, PieceSymbol];
        const tc = toCoords(to);
        cap = {key: `sc-${seq}-${to}`, col: tc.col, row: tc.row, color: cc, type: ct};
      }

      if (code.endsWith('-k')) {
        const castles: Array<[string, string, string, string]> = [
          ['e1', 'g1', 'h1', 'f1'],
          ['e1', 'c1', 'a1', 'd1'],
          ['e8', 'g8', 'h8', 'f8'],
          ['e8', 'c8', 'a8', 'd8'],
        ];
        for (const [kf, kt, rf, rt] of castles) {
          if (from === kf && to === kt && currentPieces[rt]?.endsWith('-r')) {
            pushMove(rf, rt, currentPieces[rt]);
          }
        }
      }
    } else {
      const disappeared: Array<{sq: string; code: string}> = [];
      const appeared: Array<{sq: string; code: string}> = [];
      for (const sq of Object.keys(prev.pieces)) {
        if (currentPieces[sq] !== prev.pieces[sq]) disappeared.push({sq, code: prev.pieces[sq]});
      }
      for (const sq of Object.keys(currentPieces)) {
        if (currentPieces[sq] !== prev.pieces[sq]) appeared.push({sq, code: currentPieces[sq]});
      }
      if (appeared.length > 0 && appeared.length <= 2) {
        for (const dest of appeared) {
          const orig = disappeared.find((d) => d.code === dest.code);
          if (orig) pushMove(orig.sq, dest.sq, dest.code);
        }
      }
    }

    setShowcaseGlides(glides);
    setShowcaseCapture(cap);

    const timer = window.setTimeout(() => {
      setShowcaseGlides((cur) => (cur.some((g) => g.key.startsWith(`sg-${seq}-`)) ? [] : cur));
      setShowcaseCapture((cur) => (cur?.key.startsWith(`sc-${seq}-`) ? null : cur));
    }, 520);
    return () => window.clearTimeout(timer);
  }, [activeGame.id, ply, snapshot.board, snapshot.lastMove]);

  useLayoutEffect(() => {
    if (showcaseGlides.length === 0) return;
    const anims: Animation[] = [];
    for (const g of showcaseGlides) {
      const el = glideRefs.current.get(g.key);
      if (!el || typeof el.animate !== 'function') continue;
      const keyframes: Keyframe[] = g.isKnight
        ? [
            {transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0) scale(1)`},
            {
              transform: `translate3d(${g.fromDxPct * 0.5}%, ${g.fromDyPct * 0.5}%, 0) scale(1.05)`,
              offset: 0.5,
            },
            {transform: 'translate3d(0%, 0%, 0) scale(1)'},
          ]
        : [
            {transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0)`},
            {transform: 'translate3d(0%, 0%, 0)'},
          ];
      anims.push(
        el.animate(keyframes, {
          duration: 480,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'both',
        }),
      );
    }
    return () => {
      for (const a of anims) a.cancel();
    };
  }, [showcaseGlides]);

  const showcaseGlideSet = useMemo(
    () => new Set(showcaseGlides.map((g) => g.toSq)),
    [showcaseGlides],
  );

  const pwStrength = useMemo(() => getPasswordStrength(password), [password]);

  // Smooth, unhurried auto-playback loop through classic masterpieces
  useEffect(() => {
    if (!autoPlay) return undefined;
    const isEnd = ply >= activeGame.moves.length;
    const delay = isEnd ? 3200 : 1650;
    const timer = window.setTimeout(() => {
      if (isEnd) {
        const nextIdx = (gameIdx + 1) % SHOWCASE_GAMES.length;
        setGameIdx(nextIdx);
        setPly(SHOWCASE_GAMES[nextIdx].startPly);
      } else {
        setPly((p) => p + 1);
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [activeGame.moves.length, autoPlay, gameIdx, ply]);

  const selectShowcaseGame = (idx: number) => {
    setGameIdx(idx);
    setPly(SHOWCASE_GAMES[idx].startPly);
    setAutoPlay(true);
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithGooglePopup();
      const idToken = await cred.user.getIdToken();
      const result = await authenticateWithFirebaseToken({idToken, mode: 'check'});
      if (result.status === 'authenticated') {
        onAuthenticated(result);
        return;
      }

      // Server may have been updated/restarted with fresh disk — seamlessly restore from Firestore cloud!
      const cloud = await loadUserCloudBundle();
      if (cloud) {
        const restored = await authenticateWithFirebaseToken({
          idToken,
          mode: 'complete',
          username: cloud.profile.username || result.suggestedUsername,
          displayName: cloud.profile.displayName || result.suggestedDisplayName,
          avatarEmblem: cloud.profile.avatarEmblem || 'k',
          startingElo: cloud.profile.ratings?.rapid ?? 1200,
          guildMotto: cloud.profile.guildMotto || 'Clarity guides every square.',
          settings: {
            ...defaultSettings,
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
          onAuthenticated(restored);
          return;
        }
      }

      setPendingGoogle({
        idToken,
        username: result.suggestedUsername,
        displayName: result.suggestedDisplayName,
      });
    } catch (err) {
      const code = (err as {code?: string})?.code;
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Popup was blocked by your browser. Allow popups for this site and try again.');
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to sign in with Google right now.',
        );
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleCompleteGoogleQuiz = async (summary: QuizResultSummary) => {
    if (!pendingGoogle) return;
    setErrorMsg(null);
    const cleanUser = sanitizeUsername(pendingGoogle.username);
    if (cleanUser.length < 3) {
      setErrorMsg('Please enter a username with at least 3 characters.');
      return;
    }

    setBusy(true);
    try {
      const freshToken =
        (await auth.currentUser?.getIdToken().catch(() => null)) || pendingGoogle.idToken;
      const res = await authenticateWithFirebaseToken({
        idToken: freshToken,
        mode: 'complete',
        username: cleanUser,
        displayName: pendingGoogle.displayName.trim() || cleanUser,
        avatarEmblem,
        startingElo: summary.calibratedElo,
        guildMotto: guildMotto.trim() || 'Clarity guides every square.',
        settings: {
          ...defaultSettings,
          religion: starterReligion,
          uiTheme: starterTheme,
          pieceStyle,
        },
        cloudSeed: {
          masteryMap: summary.masteryPatch,
        },
      });
      if (res.status === 'authenticated') {
        saveQuizDetailLocal(res.profile.uid, summary);
        onAuthenticated({
          ...res,
          profile: {
            ...res.profile,
            masteryMap: {...(res.profile.masteryMap ?? {}), ...summary.masteryPatch},
          },
        });
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete Google account setup.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleContinueToQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUser = sanitizeUsername(username);
    if (cleanUser.length < 3) {
      setErrorMsg('Username must be at least 3 characters (letters, numbers, or underscores).');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setRegisterStep('quiz');
  };

  const handleCompleteWithQuizElo = async (summary: QuizResultSummary) => {
    setErrorMsg(null);
    const cleanUser = sanitizeUsername(username);
    const cleanDisplay = (displayName.trim() || cleanUser).slice(0, 40);
    const derivedTier: ExperienceTier = summary.derivedTier;

    setBusy(true);
    try {
      const session = await registerWebsiteAccount({
        username: cleanUser,
        password,
        displayName: cleanDisplay,
        avatarEmblem,
        experienceTier: derivedTier,
        startingElo: summary.calibratedElo,
        guildMotto: guildMotto.trim() || 'Clarity guides every square.',
        settings: {
          ...defaultSettings,
          religion: starterReligion,
          uiTheme: starterTheme,
          pieceStyle,
        },
        masteryMap: summary.masteryPatch,
      });
      saveQuizDetailLocal(session.profile.uid, summary);
      onAuthenticated({
        ...session,
        profile: {
          ...session.profile,
          masteryMap: {...(session.profile.masteryMap ?? {}), ...summary.masteryPatch},
        },
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create your account right now.',
      );
      setRegisterStep('details');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMsg('Enter both your username and password.');
      return;
    }

    setBusy(true);
    try {
      const session = await signInWebsiteAccount(cleanUser, password);
      onAuthenticated(session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to sign in right now.',
      );
    } finally {
      setBusy(false);
    }
  };

  const files = 'abcdefgh';
  const isQuizFocus = Boolean(pendingGoogle) || (mode === 'register' && registerStep === 'quiz');

  return (
    <div
      className="min-h-dvh text-[#F5F7FA] flex flex-col justify-between relative overflow-x-hidden"
      style={{
        background:
          'radial-gradient(1080px 560px at 12% 8%, rgba(212, 161, 53, 0.16), transparent 60%), radial-gradient(920px 520px at 90% 14%, rgba(56, 189, 248, 0.14), transparent 58%), radial-gradient(880px 460px at 52% 96%, rgba(16, 185, 129, 0.12), transparent 62%), linear-gradient(180deg, #0F141C 0%, #0A0E14 100%)',
      }}
    >
      {/* Subtle architectural chessboard horizon grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.032]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #38BDF8 1px, transparent 1px), linear-gradient(to bottom, #D4A135 1px, transparent 1px)',
          backgroundSize: '72px 72px',
        }}
      />

      {/* Main Split Showcase & Auth Surface (expands full width during Skill Quiz for tablets/PC/phones) */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-3 sm:px-6 lg:px-10 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
        {isQuizFocus ? (
          <div className="w-full max-w-[1040px] rounded-[24px] sm:rounded-[28px] overflow-hidden border border-[#2C3A4E] bg-[#141B25]/95 backdrop-blur-md shadow-[0_38px_110px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(148,184,232,0.12)] animate-panel-in p-4 sm:p-7 lg:p-9 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253244] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <ChessComBrandLogo uiTheme={starterTheme} religion={starterReligion} />
              </div>
              <div className="text-right">
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#FCFBF7] leading-tight">
                  {pendingGoogle ? 'Finish Google Setup' : 'Adaptive Placement & Lesson Quiz'}
                </h2>
                <p className="text-[11px] sm:text-xs text-[#9BA6B2]">
                  40 adaptive puzzles + quick self-check · Pinpoint online Elo (100–1800)
                </p>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2D1719] border border-[#EF4444]/50 text-xs text-[#FCA5A5] leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            {pendingGoogle ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[#13110F] border border-[#2E2922] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#22C55E] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Connected with Google
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingGoogle(null);
                        setErrorMsg(null);
                      }}
                      className="text-[11px] text-[#9E988E] hover:text-white underline cursor-pointer touch-manipulation"
                    >
                      Switch Account
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#A5A096]">Username</label>
                      <input
                        type="text"
                        value={pendingGoogle.username}
                        onChange={(e) =>
                          setPendingGoogle((prev) =>
                            prev ? {...prev, username: sanitizeUsername(e.target.value)} : null,
                          )
                        }
                        maxLength={24}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs font-mono text-[#FBF9F4]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#A5A096]">
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={pendingGoogle.displayName}
                        onChange={(e) =>
                          setPendingGoogle((prev) =>
                            prev ? {...prev, displayName: e.target.value} : null,
                          )
                        }
                        maxLength={40}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs text-[#FBF9F4]"
                      />
                    </div>
                  </div>
                </div>

                <PlacementQuiz
                  settings={{
                    ...defaultSettings,
                    religion: starterReligion,
                    uiTheme: starterTheme,
                    pieceStyle,
                  }}
                  busy={busy}
                  backLabel="Switch Account"
                  confirmLabel={(elo) => `Finish Google Setup at ${elo} Elo`}
                  onBackToDetails={() => setPendingGoogle(null)}
                  onCompleteQuiz={handleCompleteGoogleQuiz}
                />
              </div>
            ) : (
              <PlacementQuiz
                settings={{
                  ...defaultSettings,
                  religion: starterReligion,
                  uiTheme: starterTheme,
                  pieceStyle,
                }}
                busy={busy}
                backLabel="Edit Account"
                confirmLabel={(elo) => `Create Account & Start at ${elo} Elo`}
                onBackToDetails={() => {
                  setRegisterStep('details');
                  setErrorMsg(null);
                }}
                onCompleteQuiz={handleCompleteWithQuizElo}
              />
            )}
          </div>
        ) : (
        <div className="w-full max-w-[1120px] grid grid-cols-1 lg:grid-cols-12 rounded-[28px] overflow-hidden border border-[#3B3429] bg-[#191714]/95 backdrop-blur-md shadow-[0_38px_110px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(246,213,119,0.16)] animate-panel-in">
          {/* LEFT: Live Classic Masterpiece Stage */}
          <div className="lg:col-span-6 relative bg-gradient-to-b from-[#151310] via-[#12100D] to-[#0F0E0B] border-b lg:border-b-0 lg:border-r border-[#2E2921] p-7 sm:p-9 lg:p-10 flex flex-col justify-between gap-7">
            {/* Brand + Status Line */}
            <div className="flex items-center justify-between gap-3">
              <ChessComBrandLogo uiTheme={starterTheme} religion={starterReligion} />
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D4A135] font-semibold">
                100% Free Forever
              </div>
            </div>

            {/* Bold Editorial Headline */}
            <div className="space-y-2.5">
              <h1 className="font-display text-3xl sm:text-[40px] font-extrabold tracking-tight text-[#FCFBF7] leading-[1.04]">
                Play like history.
                <span className="block text-[#D4A135]">Own every square.</span>
              </h1>
              <p className="text-sm text-[#A6A095] leading-relaxed max-w-md">
                Live arenas, voiced historical bots, an Opening Explorer, Midgame battles, and full engine review — zero locked features.
              </p>
            </div>

            {/* Interactive Auto-Playing Masterpiece Chessboard */}
            <div className="space-y-3.5">
              {/* Game Selector Tabs */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="inline-flex items-center gap-1 rounded-xl bg-[#0D0C0A] border border-[#2E2921] p-1">
                  {SHOWCASE_GAMES.map((g, idx) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectShowcaseGame(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        idx === gameIdx
                          ? 'bg-[#D4A135] text-[#141005]'
                          : 'text-[#9E988E] hover:text-[#FBF9F4]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div className="font-mono text-[11px] font-bold tabular-nums text-[#FBF9F4]">
                  {snapshot.label}
                  {snapshot.isMate ? (
                    <span className="text-[#22C55E] ml-1.5">MATE</span>
                  ) : snapshot.isCheck ? (
                    <span className="text-[#FACC15] ml-1.5">CHECK</span>
                  ) : null}
                </div>
              </div>

              {/* Framed Tournament Board with Coordinates */}
              <div className="relative mx-auto w-full max-w-[336px]">
                <div
                  className="relative aspect-square w-full rounded-2xl overflow-hidden border-2 shadow-[0_24px_56px_rgba(0,0,0,0.65)] select-none"
                  style={{borderColor: `${activeThemeMeta.swatch}66`}}
                >
                  <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                    {snapshot.board.map((row, r) =>
                      row.map((cell, c) => {
                        const sq = `${files[c]}${8 - r}`;
                        const isLight = (r + c) % 2 === 0;
                        const isLast =
                          snapshot.lastMove &&
                          (snapshot.lastMove.from === sq || snapshot.lastMove.to === sq);
                        const isGliding = showcaseGlideSet.has(sq);
                        return (
                          <div
                            key={sq}
                            className="relative flex items-center justify-center"
                            style={{
                              backgroundColor: isLight
                                ? activeThemeMeta.lightSq
                                : activeThemeMeta.darkSq,
                            }}
                          >
                            {isLast && (
                              <div
                                className="absolute inset-0 pointer-events-none animate-last-move"
                                style={{backgroundColor: activeThemeMeta.highlight}}
                              />
                            )}
                            {c === 0 && (
                              <span
                                className="absolute top-0.5 left-1 text-[8px] font-mono font-bold leading-none opacity-65 pointer-events-none"
                                style={{color: isLight ? activeThemeMeta.darkSq : activeThemeMeta.lightSq}}
                              >
                                {8 - r}
                              </span>
                            )}
                            {r === 7 && (
                              <span
                                className="absolute bottom-0.5 right-1 text-[8px] font-mono font-bold leading-none opacity-65 pointer-events-none"
                                style={{color: isLight ? activeThemeMeta.darkSq : activeThemeMeta.lightSq}}
                              >
                                {files[c]}
                              </span>
                            )}
                            {cell && !isGliding && (
                              <div className="w-[82%] h-[82%] relative z-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.38)]">
                                <PieceSvg type={cell.type} color={cell.color} styleId={pieceStyle} />
                              </div>
                            )}
                          </div>
                        );
                      }),
                    )}
                  </div>

                  {showcaseCapture && (
                    <div
                      key={showcaseCapture.key}
                      className="absolute pointer-events-none z-15 flex items-center justify-center animate-capture-fade"
                      style={{
                        left: `${showcaseCapture.col * 12.5}%`,
                        top: `${showcaseCapture.row * 12.5}%`,
                        width: '12.5%',
                        height: '12.5%',
                      }}
                    >
                      <div className="w-[82%] h-[82%]">
                        <PieceSvg
                          type={showcaseCapture.type}
                          color={showcaseCapture.color}
                          styleId={pieceStyle}
                        />
                      </div>
                    </div>
                  )}

                  {showcaseGlides.length > 0 && (
                    <div className="absolute inset-0 pointer-events-none z-20">
                      {showcaseGlides.map((g) => (
                        <div
                          key={g.key}
                          ref={(el) => {
                            if (el) glideRefs.current.set(g.key, el);
                            else glideRefs.current.delete(g.key);
                          }}
                          className="absolute flex items-center justify-center will-change-transform"
                          style={{
                            left: `${g.toCol * 12.5}%`,
                            top: `${g.toRow * 12.5}%`,
                            width: '12.5%',
                            height: '12.5%',
                            transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0)`,
                          }}
                        >
                          <div className="w-[82%] h-[82%] drop-shadow-[0_4px_8px_rgba(0,0,0,0.36)]">
                            <PieceSvg type={g.type} color={g.color} styleId={pieceStyle} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Playback Control Strip */}
                <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#F5F3EE] truncate text-[11px]">
                      {activeGame.event}
                    </div>
                    <div className="text-[10px] text-[#8E887E] truncate">{activeGame.note}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        setPly((p) => Math.max(0, p - 1));
                      }}
                      aria-label="Previous move"
                      className="p-1.5 rounded-lg bg-[#1F1C18] hover:bg-[#2E2A24] border border-[#322C24] text-[#C9C4BA] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoPlay((v) => !v)}
                      aria-label={autoPlay ? 'Pause replay' : 'Play replay'}
                      className="p-1.5 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#141005] cursor-pointer"
                    >
                      {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        setPly((p) => Math.min(activeGame.moves.length, p + 1));
                      }}
                      aria-label="Next move"
                      className="p-1.5 rounded-lg bg-[#1F1C18] hover:bg-[#2E2A24] border border-[#322C24] text-[#C9C4BA] cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Theme + Piece Style Swatches */}
              <div className="pt-3 border-t border-[#2E2921] flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  {STARTER_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStarterTheme(t.id)}
                      title={`Preview ${t.label} theme`}
                      aria-label={`Preview ${t.label} theme`}
                      className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                        starterTheme === t.id
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#12100D] scale-110'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      style={{backgroundColor: t.swatch}}
                    />
                  ))}
                </div>
                <div className="inline-flex items-center gap-0.5 rounded-lg bg-[#0D0C0A] border border-[#2E2921] p-0.5">
                  {PIECE_STYLE_CHOICES.map((ps) => (
                    <button
                      key={ps.id}
                      type="button"
                      onClick={() => setPieceStyle(ps.id)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                        pieceStyle === ps.id
                          ? 'bg-[#2E2921] text-[#FBF9F4]'
                          : 'text-[#8E887E] hover:text-[#FBF9F4]'
                      }`}
                    >
                      {ps.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Streamlined Auth Panel */}
          <div className="lg:col-span-6 p-7 sm:p-9 lg:p-11 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto space-y-5">
              {/* Heading */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#D4A135]">
                  <span>{brand.appName}</span>
                  <span className="text-[#4A4236]" aria-hidden="true">·</span>
                  <span className="text-[#9E988E]">99 Openings · 16 Midgames</span>
                </div>
                <h2 className="font-display text-2xl sm:text-[28px] font-extrabold text-[#FCFBF7] leading-tight">
                  {pendingGoogle
                    ? 'Finish Google Setup'
                    : registerStep === 'quiz' && mode === 'register'
                      ? 'Starting Rank Quiz'
                      : mode === 'login'
                        ? 'Welcome back'
                        : 'Create your free account'}
                </h2>
                <p className="text-xs sm:text-[13px] text-[#9E988E] leading-relaxed">
                  {pendingGoogle || (mode === 'register' && registerStep === 'quiz')
                    ? 'Take the 40-puzzle adaptive diagnostic to earn a pinpoint starting Elo (100–1800).'
                    : mode === 'login'
                      ? 'Pick up your ratings, streak, openings, and saved games.'
                      : 'Sign in with Google in one tap, or pick a username below.'}
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#2D1719] border border-[#EF4444]/50 text-xs text-[#FCA5A5] leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              {/* First-time Google Onboarding + Placement Quiz */}
              {pendingGoogle ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-[#13110F] border border-[#2E2922] space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#22C55E] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Connected with Google
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingGoogle(null);
                          setErrorMsg(null);
                        }}
                        className="text-[11px] text-[#9E988E] hover:text-white underline cursor-pointer"
                      >
                        Switch Account
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#A5A096]">
                          Username
                        </label>
                        <input
                          type="text"
                          value={pendingGoogle.username}
                          onChange={(e) =>
                            setPendingGoogle((prev) =>
                              prev
                                ? {...prev, username: sanitizeUsername(e.target.value)}
                                : null,
                            )
                          }
                          maxLength={24}
                          className="w-full px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs font-mono text-[#FBF9F4]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#A5A096]">
                          Display Name
                        </label>
                        <input
                          type="text"
                          value={pendingGoogle.displayName}
                          onChange={(e) =>
                            setPendingGoogle((prev) =>
                              prev ? {...prev, displayName: e.target.value} : null,
                            )
                          }
                          maxLength={40}
                          className="w-full px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs text-[#FBF9F4]"
                        />
                      </div>
                    </div>
                  </div>

                  <PlacementQuiz
                    settings={{
                      ...defaultSettings,
                      religion: starterReligion,
                      uiTheme: starterTheme,
                      pieceStyle,
                    }}
                    busy={busy}
                    onBackToDetails={() => setPendingGoogle(null)}
                    onCompleteQuiz={handleCompleteGoogleQuiz}
                  />
                </div>
              ) : (
                <>
                  {/* Google One-Tap Button */}
                  {!(mode === 'register' && registerStep === 'quiz') && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        disabled={googleBusy || busy}
                        onClick={() => void handleGoogleSignIn()}
                        className="w-full py-3.5 px-4 rounded-xl bg-[#FCFBF7] hover:bg-white disabled:opacity-60 text-[#15120E] text-sm font-bold flex items-center justify-center gap-2.5 shadow-[0_2px_12px_rgba(0,0,0,0.28)] cursor-pointer"
                      >
                        <GoogleBrandIcon />
                        <span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
                      </button>

                      <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.12em] text-[#787268]">
                        <div className="h-px flex-1 bg-[#2E2922]" />
                        <span>or username</span>
                        <div className="h-px flex-1 bg-[#2E2922]" />
                      </div>
                    </div>
                  )}

                  {/* Unified Gold Segmented Auth Switcher */}
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#12100D] border border-[#2E2922]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setRegisterStep('details');
                        setErrorMsg(null);
                      }}
                      className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'register'
                          ? 'bg-[#D4A135] text-[#141005]'
                          : 'text-[#A5A096] hover:text-[#FBF9F4]'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Create Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setErrorMsg(null);
                      }}
                      className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        mode === 'login'
                          ? 'bg-[#D4A135] text-[#141005]'
                          : 'text-[#A5A096] hover:text-[#FBF9F4]'
                      }`}
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign In
                    </button>
                  </div>

                  {mode === 'login' ? (
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-username"
                          className="text-xs font-semibold text-[#C9C4BA]"
                        >
                          Username
                        </label>
                        <input
                          id="login-username"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                          placeholder="e.g. GrandmasterAlex"
                          autoComplete="username"
                          required
                          className="w-full px-3.5 py-3 rounded-xl bg-[#12100D] border border-[#353028] focus:border-[#D4A135] text-sm font-mono text-[#FBF9F4] placeholder-[#666057] outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-password"
                          className="text-xs font-semibold text-[#C9C4BA]"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <input
                            id="login-password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            required
                            className="w-full px-3.5 py-3 pr-11 rounded-xl bg-[#12100D] border border-[#353028] focus:border-[#D4A135] text-sm text-[#FBF9F4] placeholder-[#666057] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E887E] hover:text-[#FBF9F4] cursor-pointer"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-b from-[#F0C95E] to-[#CF9826] hover:from-[#F6D577] hover:to-[#DCA530] disabled:opacity-50 text-[#141005] font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_3px_0_#8A6210,0_10px_24px_rgba(212,161,53,0.18)] cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        {busy ? 'Signing In…' : 'Sign In & Play'}
                      </button>

                      <p className="text-xs text-center text-[#8E887E]">
                        New to {brand.appName}?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('register');
                            setRegisterStep('details');
                            setErrorMsg(null);
                          }}
                          className="text-[#D4A135] font-semibold hover:underline cursor-pointer"
                        >
                          Create a free account
                        </button>
                      </p>
                    </form>
                  ) : registerStep === 'quiz' ? (
                    <PlacementQuiz
                      settings={{
                        ...defaultSettings,
                        religion: starterReligion,
                        uiTheme: starterTheme,
                        pieceStyle,
                      }}
                      busy={busy}
                      onBackToDetails={() => {
                        setRegisterStep('details');
                        setErrorMsg(null);
                      }}
                      onCompleteQuiz={handleCompleteWithQuizElo}
                    />
                  ) : (
                    <form onSubmit={handleContinueToQuiz} className="space-y-4">
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <label
                              htmlFor="reg-username"
                              className="text-xs font-semibold text-[#C9C4BA]"
                            >
                              Username
                            </label>
                            {username.trim().length > 0 && (
                              <span className="font-mono text-[10px] text-[#D4A135] truncate">
                                @{sanitizeUsername(username)}
                              </span>
                            )}
                          </div>
                          <input
                            id="reg-username"
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                            placeholder="e.g. KnightRunner99"
                            maxLength={24}
                            autoComplete="username"
                            required
                            className="w-full px-3.5 py-3 rounded-xl bg-[#12100D] border border-[#353028] focus:border-[#D4A135] text-sm font-mono text-[#FBF9F4] placeholder-[#666057] outline-none"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <label
                              htmlFor="reg-password"
                              className="text-xs font-semibold text-[#C9C4BA]"
                            >
                              Password
                            </label>
                            {pwStrength.label && (
                              <span className="font-mono text-[10px] font-semibold text-[#A5A096]">
                                {pwStrength.label}
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <input
                              id="reg-password"
                              type={showPassword ? 'text' : 'password'}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="At least 6 characters"
                              minLength={6}
                              maxLength={128}
                              autoComplete="new-password"
                              required
                              className="w-full px-3.5 py-3 pr-11 rounded-xl bg-[#12100D] border border-[#353028] focus:border-[#D4A135] text-sm text-[#FBF9F4] placeholder-[#666057] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E887E] hover:text-[#FBF9F4] cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          {/* 4-segment password strength meter */}
                          {password.length > 0 && (
                            <div className="grid grid-cols-4 gap-1 pt-0.5" aria-hidden="true">
                              {[1, 2, 3, 4].map((lvl) => (
                                <div
                                  key={lvl}
                                  className={`h-1 rounded-full transition-colors ${
                                    lvl <= pwStrength.score ? pwStrength.colorClass : 'bg-[#2E2922]'
                                  }`}
                                />
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 text-[11px] text-[#787268]">
                            <Lock className="w-3 h-3" />
                            <span>Encrypted on server · 6+ characters</span>
                          </div>
                        </div>
                      </div>

                      {/* Collapsible Profile & Piece Emblem Customization */}
                      <div className="rounded-xl border border-[#2E2922] bg-[#12100D]/80 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setShowCustomize((v) => !v)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#C9C4BA] hover:text-[#FBF9F4] cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-[#D4A135]" />
                            Customize emblem & profile
                            <span className="text-[10px] font-normal text-[#787268]">
                              (optional)
                            </span>
                          </span>
                          {showCustomize ? (
                            <ChevronUp className="w-4 h-4 text-[#8E887E]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#8E887E]" />
                          )}
                        </button>

                        {showCustomize && (
                          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[#2E2922] space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-[#A5A096]">
                                  Display Name
                                </label>
                                <input
                                  type="text"
                                  value={displayName}
                                  onChange={(e) => setDisplayName(e.target.value)}
                                  placeholder="Your name on the board"
                                  maxLength={40}
                                  className="w-full px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs text-[#FBF9F4]"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[11px] font-semibold text-[#A5A096]">
                                  Personal Motto
                                </label>
                                <input
                                  type="text"
                                  value={guildMotto}
                                  onChange={(e) => setGuildMotto(e.target.value)}
                                  maxLength={140}
                                  className="w-full px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs text-[#FBF9F4]"
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label
                                className="text-[11px] font-semibold text-[#A5A096]"
                                htmlFor="gate-religion"
                              >
                                Worldview & Arena Name
                              </label>
                              <select
                                id="gate-religion"
                                value={starterReligion}
                                onChange={(e) => setStarterReligion(e.target.value as ReligionId)}
                                className="w-full px-3 py-2 rounded-lg bg-[#1B1916] border border-[#353028] text-xs font-semibold text-[#FBF9F4] cursor-pointer"
                              >
                                {RELIGION_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold text-[#A5A096]">
                                Piece Emblem
                              </div>
                              <div className="grid grid-cols-6 gap-1.5">
                                {EMBLEM_OPTIONS.map((opt) => {
                                  const active = avatarEmblem === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => setAvatarEmblem(opt.id)}
                                      className={`p-1.5 rounded-lg border flex flex-col items-center gap-0.5 cursor-pointer ${
                                        active
                                          ? 'bg-[#2A210D] border-[#D4A135]'
                                          : 'bg-[#1B1916] border-[#2E2922] hover:border-[#52493D]'
                                      }`}
                                    >
                                      <div className="w-6 h-6">
                                        <PieceSvg type={opt.id} color="w" styleId={pieceStyle} />
                                      </div>
                                      <span className="text-[9px] font-medium text-[#C9C4BA]">
                                        {opt.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-b from-[#F0C95E] to-[#CF9826] hover:from-[#F6D577] hover:to-[#DCA530] disabled:opacity-50 text-[#141005] font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_3px_0_#8A6210,0_10px_24px_rgba(212,161,53,0.18)] cursor-pointer"
                      >
                        Continue to Rank Quiz
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <p className="text-[11px] text-center text-[#787268]">
                        Step 1 of 2 · Next: 40 adaptive puzzles + self-check for pinpoint Elo & lessons
                      </p>
                    </form>
                  )}
                </>
              )}

              {/* Quiet Install Footer */}
              <div className="pt-4 border-t border-[#2E2922] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[11px] text-[#8E887E]">
                  <Globe className="w-3.5 h-3.5 text-[#D4A135] shrink-0" />
                  <span>Web & installable app</span>
                </div>
                <PWAInstallButton compact religion={starterReligion} />
              </div>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
