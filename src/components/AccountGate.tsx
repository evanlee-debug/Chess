import {useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Globe,
  Lock,
  LogIn,
  ShieldCheck,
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

const STARTER_THEMES: Array<{id: UiThemeId; label: string; swatch: string}> = [
  {id: 'eon-gold', label: 'Black & Gold', swatch: '#D4A135'},
  {id: 'chesscom', label: 'Chess.com Dark', swatch: '#81B64C'},
  {id: 'heaven', label: 'White & Gold', swatch: '#F0CA65'},
  {id: 'royal-purple', label: 'Royal Amethyst', swatch: '#A855F7'},
  {id: 'emerald-cathedral', label: 'Emerald Jade', swatch: '#10B981'},
  {id: 'crimson-rosewood', label: 'Rosewood', swatch: '#F43F5E'},
];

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
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [registerStep, setRegisterStep] = useState<'details' | 'quiz'>('details');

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
    <div className="min-h-dvh bg-[#0D1117] text-[#EEF2F6] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#2A323D] bg-[#161B22] shadow-2xl">
        {/* Left Feature Column */}
        <div className="lg:col-span-5 bg-[#131820] border-b lg:border-b-0 lg:border-r border-[#242B35] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <ChessComBrandLogo uiTheme={starterTheme} religion={starterReligion} />

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E5B845]">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span>{brand.appName} · {brand.subtitle}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F0F3F6] leading-tight">
                {pendingGoogle
                  ? 'Finish Google Setup'
                  : mode === 'login'
                    ? `Sign In to ${brand.appName}`
                    : registerStep === 'quiz'
                      ? 'Starting Rank Quiz'
                      : 'Sign In or Create Account'}
              </h1>
              <p className="text-xs sm:text-sm text-[#9BA6B2] leading-relaxed">
                {pendingGoogle || (mode === 'register' && registerStep === 'quiz')
                  ? 'Solve 6 quick piece & checkmate puzzles to earn your starting Elo (100–700). Takebacks are available if you misclick!'
                  : `Sign in with Google or create your free ${brand.appName} username and password.`}
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {[
                'One-tap Google Sign-In or free local account',
                '100–700 Elo placement quiz with 3 takebacks',
                'Diverse historical figures, coaches & 1–3000+ bots',
                'Clean Chess.com-style hint arrows & black-gold dark UI',
              ].map((perk) => (
                <div key={perk} className="flex items-start gap-2 text-xs text-[#C9D1D9]">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                  <span>{perk}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#242B35] space-y-2.5">
            <div className="flex items-center gap-2 text-[11px] text-[#8B949E]">
              <Globe className="w-4 h-4 text-[#D4A135] shrink-0" />
              <span>Standalone website & installable app</span>
            </div>
            <PWAInstallButton compact religion={starterReligion} />
          </div>
        </div>

        {/* Right Gate Form Column */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#2A181A] border border-[#EF4444]/60 text-xs text-[#FCA5A5]">
              {errorMsg}
            </div>
          )}

          {/* First-time Google Onboarding + Placement Quiz */}
          {pendingGoogle ? (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-2">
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
                    className="text-[11px] text-[#8B949E] hover:text-white underline cursor-pointer"
                  >
                    Switch Account
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#9BA6B2]">
                      {brand.appName} Username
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#9BA6B2]">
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs"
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
              {/* Google Sign-In Button */}
              {!(mode === 'register' && registerStep === 'quiz') && (
                <div className="space-y-3 mb-5">
                  <button
                    type="button"
                    disabled={googleBusy || busy}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F3F4F6] disabled:opacity-60 text-[#111827] text-sm font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <GoogleBrandIcon />
                    <span>{googleBusy ? 'Signing in with Google...' : 'Continue with Google'}</span>
                  </button>

                  <div className="flex items-center gap-3 text-[11px] text-[#6E7681]">
                    <div className="h-px flex-1 bg-[#242B35]" />
                    <span>or use a {brand.appName} username</span>
                    <div className="h-px flex-1 bg-[#242B35]" />
                  </div>
                </div>
              )}

              {/* Switch between Create Account & Sign In */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0D1117] border border-[#242B35] mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#22C55E] text-[#052E16]'
                      : 'text-[#C9D1D9] hover:text-white'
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
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#22C55E] text-[#052E16]'
                      : 'text-[#C9D1D9] hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign In
                </button>
              </div>

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Username</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                      placeholder="Your username"
                      autoComplete="username"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Password</label>
                    <div className="relative">
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        required
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm pr-10"
                      />
                      <Lock className="w-4 h-4 text-[#6E7681] absolute right-3 top-3" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] font-display text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {busy ? 'Signing In...' : 'Sign In & Play'}
                  </button>

                  <p className="text-[11px] text-center text-[#8B949E]">
                    New here?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setRegisterStep('details');
                        setErrorMsg(null);
                      }}
                      className="text-[#FACC15] font-semibold hover:underline cursor-pointer"
                    >
                      Create a free {brand.appName} account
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
                <form onSubmit={handleContinueToQuiz} className="space-y-3.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#FACC15] px-3 py-2 rounded-lg bg-[#0D1117] border border-[#242B35]">
                    <span>Step 1 of 2: Account Details</span>
                    <span className="text-[#8B949E]">Next: Starter Rank Quiz (100–700 Elo)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#9BA6B2]">
                        Username
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(sanitizeUsername(e.target.value))}
                        placeholder="e.g. SaintKnight77"
                        maxLength={24}
                        autoComplete="username"
                        required
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm font-mono"
                      />
                      <span className="text-[10px] text-[#8B949E]">3–24 chars (letters, numbers, _)</span>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#9BA6B2]">
                        Password
                      </label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        minLength={6}
                        maxLength={128}
                        autoComplete="new-password"
                        required
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                      />
                      <span className="text-[10px] text-[#8B949E]">Stored encrypted on server</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#9BA6B2]">
                        Display Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your name on the board"
                        maxLength={40}
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#9BA6B2]">
                        Personal Motto (Optional)
                      </label>
                      <input
                        type="text"
                        value={guildMotto}
                        onChange={(e) => setGuildMotto(e.target.value)}
                        maxLength={140}
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm"
                      />
                    </div>
                  </div>

                  {/* Worldview / Religion Name Selector */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#9BA6B2]" htmlFor="gate-religion">
                      Worldview & Arena Name (changeable anytime in Settings)
                    </label>
                    <select
                      id="gate-religion"
                      value={starterReligion}
                      onChange={(e) => setStarterReligion(e.target.value as ReligionId)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#F0F3F6] cursor-pointer"
                    >
                      {RELIGION_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Piece Emblem */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Choose Piece Emblem</label>
                    <div className="grid grid-cols-6 gap-2">
                      {EMBLEM_OPTIONS.map((opt) => {
                        const active = avatarEmblem === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setAvatarEmblem(opt.id)}
                            className={`p-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#1D2E25] border-[#22C55E]'
                                : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                            }`}
                          >
                            <div className="w-7 h-7">
                              <PieceSvg type={opt.id} color="w" styleId="angelic" />
                            </div>
                            <span className="text-[10px] font-semibold">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Starter App Theme */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#9BA6B2]">Choose App Theme</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {STARTER_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setStarterTheme(t.id)}
                          className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center gap-2 cursor-pointer ${
                            starterTheme === t.id
                              ? 'bg-[#1D2E25] border-[#22C55E] text-[#F0FDF4]'
                              : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{backgroundColor: t.swatch}}
                          />
                          <span className="truncate">{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] font-display text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Next: Starting Rank Quiz (100–700 Elo)
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
