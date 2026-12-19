import {useMemo, useState} from 'react';
import {Chess} from 'chess.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogIn,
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
import type {
  ChessSettings,
  ExperienceTier,
  ReligionId,
  UiThemeId,
} from '../types/chess';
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

const STARTER_THEMES: Array<{id: UiThemeId; label: string; swatch: string; lightSq: string; darkSq: string}> = [
  {id: 'eon-gold', label: 'Black & Gold', swatch: '#D4A135', lightSq: '#E7DFCE', darkSq: '#5E5038'},
  {id: 'chesscom', label: 'Classic Green', swatch: '#81B64C', lightSq: '#EBECD0', darkSq: '#739552'},
  {id: 'heaven', label: 'Ivory & Gold', swatch: '#F0CA65', lightSq: '#FAF6EB', darkSq: '#B59B5E'},
  {id: 'royal-purple', label: 'Amethyst', swatch: '#A855F7', lightSq: '#E9E2F5', darkSq: '#664B8F'},
  {id: 'emerald-cathedral', label: 'Emerald', swatch: '#10B981', lightSq: '#DCEEE6', darkSq: '#2A6F56'},
  {id: 'crimson-rosewood', label: 'Rosewood', swatch: '#F43F5E', lightSq: '#F5E4E7', darkSq: '#8C3B4F'},
];

const SHOWCASE_POSITIONS = [
  {
    id: 'opera',
    title: 'The Opera Game',
    subtitle: 'Morphy · 1858 · 16. Qb8+!',
    fen: '1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 0 16',
    highlight: ['b8', 'd8', 'e8'],
    theme: 'Sacrifice for mate',
  },
  {
    id: 'scholars',
    title: 'Italian Giuoco Piano',
    subtitle: 'ECO C50 · Classical Center',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5',
    highlight: ['c4', 'f7'],
    theme: 'Harmonious development',
  },
  {
    id: 'sicilian',
    title: 'Sicilian Dragon',
    subtitle: 'ECO B76 · Opposite Castling',
    fen: 'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/2KR1B1R w - - 2 9',
    highlight: ['d2', 'h6', 'g7'],
    theme: 'Razor-sharp attack',
  },
] as const;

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

function ShowcaseBoard({
  fen,
  lightSq,
  darkSq,
  highlights,
}: {
  fen: string;
  lightSq: string;
  darkSq: string;
  highlights: readonly string[];
}) {
  const squares = useMemo(() => {
    const files = 'abcdefgh';
    let board;
    try {
      board = new Chess(fen).board();
    } catch {
      board = new Chess().board();
    }
    const highlightSet = new Set(highlights);
    const out: Array<{
      sq: string;
      isLight: boolean;
      highlighted: boolean;
      piece: {type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b'} | null;
    }> = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = `${files[c]}${8 - r}`;
        const p = board[r][c];
        out.push({
          sq,
          isLight: (r + c) % 2 === 0,
          highlighted: highlightSet.has(sq),
          piece: p ? {type: p.type, color: p.color} : null,
        });
      }
    }
    return out;
  }, [fen, highlights]);

  return (
    <div className="w-full max-w-[300px] aspect-square rounded-xl overflow-hidden border border-[#D4A135]/40 shadow-[0_22px_50px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.04)] grid grid-cols-8 grid-rows-8 select-none">
      {squares.map((cell) => (
        <div
          key={cell.sq}
          className="relative flex items-center justify-center"
          style={{backgroundColor: cell.isLight ? lightSq : darkSq}}
        >
          {cell.highlighted && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{backgroundColor: 'rgba(212, 161, 53, 0.42)'}}
            />
          )}
          {cell.piece && (
            <div className="w-[82%] h-[82%] relative z-10 drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]">
              <PieceSvg type={cell.piece.type} color={cell.piece.color} styleId="angelic" />
            </div>
          )}
        </div>
      ))}
    </div>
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
  const [showcaseIdx, setShowcaseIdx] = useState(0);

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

  const activeShowcase = SHOWCASE_POSITIONS[showcaseIdx] ?? SHOWCASE_POSITIONS[0];
  const activeThemeMeta =
    STARTER_THEMES.find((t) => t.id === starterTheme) ?? STARTER_THEMES[0];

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

  const handleCompleteGoogleQuiz = async (startingElo: number) => {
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
        startingElo,
        guildMotto: guildMotto.trim() || 'Clarity guides every square.',
        settings: {
          ...defaultSettings,
          religion: starterReligion,
          uiTheme: starterTheme,
        },
      });
      if (res.status === 'authenticated') {
        onAuthenticated(res);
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

  const handleCompleteWithQuizElo = async (startingElo: number) => {
    setErrorMsg(null);
    const cleanUser = sanitizeUsername(username);
    const cleanDisplay = (displayName.trim() || cleanUser).slice(0, 40);
    const derivedTier: ExperienceTier =
      startingElo <= 250 ? 'beginner' : startingElo <= 550 ? 'club' : 'advanced';

    setBusy(true);
    try {
      const session = await registerWebsiteAccount({
        username: cleanUser,
        password,
        displayName: cleanDisplay,
        avatarEmblem,
        experienceTier: derivedTier,
        startingElo,
        guildMotto: guildMotto.trim() || 'Clarity guides every square.',
        settings: {
          ...defaultSettings,
          religion: starterReligion,
          uiTheme: starterTheme,
        },
      });
      onAuthenticated(session);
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

  return (
    <div
      className="min-h-dvh text-[#F5F3EE] flex flex-col items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden"
      style={{
        background:
          'radial-gradient(1000px 540px at 16% 12%, rgba(212, 161, 53, 0.16), transparent 62%), radial-gradient(760px 480px at 88% 85%, rgba(212, 161, 53, 0.08), transparent 60%), linear-gradient(180deg, #171512 0%, #100F0D 100%)',
      }}
    >
      {/* Subtle geometric board horizon grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #D4A135 1px, transparent 1px), linear-gradient(to bottom, #D4A135 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[#353028] bg-[#1B1916]/95 backdrop-blur-md shadow-[0_32px_96px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(240,201,94,0.12)] animate-panel-in">
        {/* Left Editorial Hero + Interactive Classic Game Tableau */}
        <div className="lg:col-span-6 relative bg-[#151310] border-b lg:border-b-0 lg:border-r border-[#2E2922] p-7 sm:p-9 lg:p-10 flex flex-col justify-between gap-7 overflow-hidden">
          <div className="flex items-center justify-between gap-3">
            <ChessComBrandLogo uiTheme={starterTheme} religion={starterReligion} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4A135] font-semibold">
              100% Free
            </span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FBF9F4] leading-[1.08]">
              Master every square.
              <span className="block text-[#D4A135]">Zero paywalls.</span>
            </h1>
            <p className="text-sm text-[#A5A096] leading-relaxed max-w-md">
              Live online arenas, voiced historical bots, an interactive Opening Explorer, Midgame battles, and full engine analysis — all free in one place.
            </p>
          </div>

          {/* Interactive Classic Position Preview */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-center sm:items-end lg:items-center gap-5 pt-1">
            <ShowcaseBoard
              fen={activeShowcase.fen}
              lightSq={activeThemeMeta.lightSq}
              darkSq={activeThemeMeta.darkSq}
              highlights={activeShowcase.highlight}
            />

            <div className="w-full max-w-[300px] space-y-2.5">
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-display font-bold text-[#F5F3EE] truncate">
                  {activeShowcase.title}
                </span>
                <span className="font-mono text-[10px] text-[#D4A135] shrink-0">
                  {activeShowcase.theme}
                </span>
              </div>
              <div className="text-[11px] font-mono text-[#8E887E]">
                {activeShowcase.subtitle}
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                {SHOWCASE_POSITIONS.map((pos, idx) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => setShowcaseIdx(idx)}
                    aria-label={`Preview ${pos.title}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === showcaseIdx
                        ? 'w-8 bg-[#D4A135]'
                        : 'w-2.5 bg-[#3B352D] hover:bg-[#5E5447]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Quiet Editorial Proof Bar */}
          <div className="pt-5 border-t border-[#2E2922] grid grid-cols-3 divide-x divide-[#2E2922] text-center">
            <div className="px-2">
              <div className="font-mono text-lg font-bold text-[#FBF9F4] tabular-nums">99</div>
              <div className="text-[10px] uppercase tracking-[0.08em] text-[#8E887E]">Openings</div>
            </div>
            <div className="px-2">
              <div className="font-mono text-lg font-bold text-[#FBF9F4] tabular-nums">16</div>
              <div className="text-[10px] uppercase tracking-[0.08em] text-[#8E887E]">Midgames</div>
            </div>
            <div className="px-2">
              <div className="font-mono text-lg font-bold text-[#D4A135] tabular-nums">49+</div>
              <div className="text-[10px] uppercase tracking-[0.08em] text-[#8E887E]">Puzzles</div>
            </div>
          </div>
        </div>

        {/* Right Clean Authentication Column */}
        <div className="lg:col-span-6 p-7 sm:p-9 lg:p-11 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-5">
            {/* Concise Form Heading */}
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-[#FBF9F4]">
                {pendingGoogle
                  ? 'Finish Google Setup'
                  : registerStep === 'quiz' && mode === 'register'
                    ? 'Starting Rank Quiz'
                    : mode === 'login'
                      ? 'Welcome back'
                      : `Join ${brand.appName}`}
              </h2>
              <p className="text-xs text-[#9E988E] leading-relaxed">
                {pendingGoogle || (mode === 'register' && registerStep === 'quiz')
                  ? 'Solve 6 quick puzzles to set your starting Elo (100–700). Takebacks enabled.'
                  : mode === 'login'
                    ? `Sign in to continue your streak, ratings, and games.`
                    : `Create your free player profile in seconds — synced across devices.`}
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
                  settings={{...defaultSettings, religion: starterReligion, uiTheme: starterTheme}}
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
                      className="w-full py-3 px-4 rounded-xl bg-[#FAF8F4] hover:bg-white disabled:opacity-60 text-[#16130E] text-sm font-bold flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
                    >
                      <GoogleBrandIcon />
                      <span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
                    </button>

                    <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[#787268]">
                      <div className="h-px flex-1 bg-[#2E2922]" />
                      <span>or</span>
                      <div className="h-px flex-1 bg-[#2E2922]" />
                    </div>
                  </div>
                )}

                {/* Unified Gold Segmented Auth Switcher */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#13110F] border border-[#2E2922]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setRegisterStep('details');
                      setErrorMsg(null);
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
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
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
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
                      <label htmlFor="login-username" className="text-xs font-semibold text-[#C9C4BA]">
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#13110F] border border-[#353028] focus:border-[#D4A135] text-sm font-mono text-[#FBF9F4] placeholder-[#6B665D] outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="login-password" className="text-xs font-semibold text-[#C9C4BA]">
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
                          className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-[#13110F] border border-[#353028] focus:border-[#D4A135] text-sm text-[#FBF9F4] placeholder-[#6B665D] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E887E] hover:text-[#FBF9F4] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#D4A135] hover:bg-[#E5B84B] disabled:opacity-50 text-[#141005] font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_3px_0_#8A6210] cursor-pointer"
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
                    settings={{...defaultSettings, religion: starterReligion, uiTheme: starterTheme}}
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
                        <label htmlFor="reg-username" className="text-xs font-semibold text-[#C9C4BA]">
                          Username
                        </label>
                        <input
                          id="reg-username"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                          placeholder="e.g. KnightRunner99"
                          maxLength={24}
                          autoComplete="username"
                          required
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#13110F] border border-[#353028] focus:border-[#D4A135] text-sm font-mono text-[#FBF9F4] placeholder-[#6B665D] outline-none"
                        />
                        <div className="text-[11px] text-[#787268]">
                          3–24 characters · letters, numbers, or underscores
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="reg-password" className="text-xs font-semibold text-[#C9C4BA]">
                          Password
                        </label>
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
                            className="w-full px-3.5 py-2.5 pr-11 rounded-xl bg-[#13110F] border border-[#353028] focus:border-[#D4A135] text-sm text-[#FBF9F4] placeholder-[#6B665D] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8E887E] hover:text-[#FBF9F4] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-[#787268]">
                          <Lock className="w-3 h-3" />
                          <span>Encrypted on server</span>
                        </div>
                      </div>
                    </div>

                    {/* Collapsible Profile & Theme Customization */}
                    <div className="rounded-xl border border-[#2E2922] bg-[#13110F]/70 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setShowCustomize((v) => !v)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-[#C9C4BA] hover:text-[#FBF9F4] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-[#D4A135]" />
                          Customize piece, theme & profile
                          <span className="text-[10px] font-normal text-[#787268]">(optional)</span>
                        </span>
                        {showCustomize ? (
                          <ChevronUp className="w-4 h-4 text-[#8E887E]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#8E887E]" />
                        )}
                      </button>

                      {showCustomize && (
                        <div className="px-3.5 pb-3.5 pt-2 border-t border-[#2E2922] space-y-3.5">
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
                            <label className="text-[11px] font-semibold text-[#A5A096]" htmlFor="gate-religion">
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
                            <div className="text-[11px] font-semibold text-[#A5A096]">Piece Emblem</div>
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
                                      <PieceSvg type={opt.id} color="w" styleId="angelic" />
                                    </div>
                                    <span className="text-[9px] font-medium text-[#C9C4BA]">{opt.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[11px] font-semibold text-[#A5A096]">Board & UI Theme</div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {STARTER_THEMES.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setStarterTheme(t.id)}
                                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                                    starterTheme === t.id
                                      ? 'bg-[#2A210D] border-[#D4A135] text-[#FBF9F4]'
                                      : 'bg-[#1B1916] border-[#2E2922] text-[#C9C4BA] hover:border-[#52493D]'
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{backgroundColor: t.swatch}}
                                  />
                                  <span className="truncate">{t.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#D4A135] hover:bg-[#E5B84B] disabled:opacity-50 text-[#141005] font-display text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_3px_0_#8A6210] cursor-pointer"
                    >
                      Continue to Rank Quiz
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <p className="text-[11px] text-center text-[#787268]">
                      Step 1 of 2 · Next you’ll solve 6 quick puzzles (100–700 Elo)
                    </p>
                  </form>
                )}
              </>
            )}

            {/* Quiet Install Footer */}
            <div className="pt-4 border-t border-[#2E2922] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[11px] text-[#8E887E]">
                <Globe className="w-3.5 h-3.5 text-[#D4A135] shrink-0" />
                <span>Play on web or install app</span>
              </div>
              <PWAInstallButton compact religion={starterReligion} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
