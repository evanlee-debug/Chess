import {useMemo, useState} from 'react';
import {Chess} from 'chess.js';
import {
  ArrowLeftRight,
  Bell,
  Check,
  Copy,
  Cpu,
  Edit3,
  Globe,
  Grid,
  Keyboard,
  LayoutGrid,
  LogOut,
  Palette,
  Share2,
  Sliders,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AnimationSpeedId,
  BoardThemeId,
  ChessSettings,
  EditFxPresetId,
  ExperienceTier,
  HintArrowStyleId,
  PieceStyleId,
  ReligionId,
  UiThemeId,
  UserAccountProfile,
} from '../types/chess';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {getReligionBrand, RELIGION_OPTIONS} from '../utils/religionBrand';
import {PWAInstallButton} from './AndroidInstallCard';
import {EquippedBadgeTag} from './EquippedBadgeTag';
import {BOARD_THEMES} from './InteractiveChessboard';
import {PieceSvg} from './PieceSvg';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: ChessSettings;
  onChange: (updater: (prev: ChessSettings) => ChessSettings) => void;
  accountProfile?: UserAccountProfile | null;
  onUpdateAccountProfile?: (patch: {
    username: string;
    displayName: string;
    avatarEmblem: string;
    experienceTier: ExperienceTier;
    guildMotto: string;
  }) => Promise<void>;
  onSignOut?: () => void;
  onOpenWidgets?: () => void;
  onOpenShortcuts?: () => void;
  onSendTestNotification?: () => void;
}

const UI_THEMES: Array<{id: UiThemeId; label: string; swatch: string}> = [
  {id: 'eon-gold', label: 'Eon Black & Gold', swatch: '#D4A135'},
  {id: 'chesscom', label: 'Chess.com Dark', swatch: '#81B64C'},
  {id: 'heaven', label: 'Heaven White & Gold', swatch: '#F0CA65'},
  {id: 'dark', label: 'Midnight Dark', swatch: '#22C55E'},
  {id: 'royal-purple', label: 'Royal Amethyst', swatch: '#A855F7'},
  {id: 'emerald-cathedral', label: 'Emerald Cathedral', swatch: '#10B981'},
  {id: 'midnight-sapphire', label: 'Sapphire Sky', swatch: '#38BDF8'},
  {id: 'crimson-rosewood', label: 'Crimson Rosewood', swatch: '#F43F5E'},
];

const HINT_ARROW_STYLES: Array<{
  id: HintArrowStyleId;
  label: string;
  color: string;
}> = [
  {id: 'chesscom-orange', label: 'Chess.com Amber', color: '#F59E0B'},
  {id: 'chesscom-green', label: 'Chess.com Green', color: '#81B64C'},
  {id: 'heaven-gold', label: 'Heavenly Gold', color: '#D4A135'},
  {id: 'celestial-blue', label: 'Celestial Blue', color: '#38BDF8'},
];

const ANIMATION_SPEEDS: Array<{id: AnimationSpeedId; label: string}> = [
  {id: 'instant', label: 'Instant'},
  {id: 'fast', label: 'Fast'},
  {id: 'normal', label: 'Normal'},
  {id: 'smooth', label: 'Smooth'},
];

const PIECE_STYLES: Array<{id: PieceStyleId; label: string; desc: string}> = [
  {id: 'angelic', label: 'Angelic Gold & Silver', desc: 'Luminous gold ivory & polished sterling silver'},
  {id: 'biblical', label: 'Biblical Sanctuary', desc: 'Cathedral crosses, halos & mitres'},
  {id: 'staunton', label: 'Classic Staunton', desc: 'Warm tournament ivory & charcoal'},
  {id: 'neo', label: 'Neo Modern', desc: 'Clean rounded contemporary shapes'},
  {id: 'high-contrast', label: 'Minimalist High-Contrast', desc: 'Maximum edge clarity'},
];

const EDIT_FX_PRESETS: Array<{id: EditFxPresetId; label: string; desc: string}> = [
  {id: 'off', label: 'Off (Clean)', desc: 'Classic tournament animations only'},
  {id: 'skyfall', label: 'Skyfall FX', desc: 'Tactical target lock & drop impact on checks/captures'},
  {id: 'fork-laser', label: 'Fork Laser FX', desc: 'Neon crimson ray sweeps on tactical captures & mates'},
  {id: 'hud-bracket', label: 'HUD Bracket FX', desc: 'Tracking reticles + x/y coordinate readouts'},
];

const PREVIEW_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const PREVIEW_FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4';
const HINT_ARROW_HEX: Record<HintArrowStyleId, string> = {
  'chesscom-orange': '#F59E0B',
  'chesscom-green': '#81B64C',
  'heaven-gold': '#D4A135',
  'celestial-blue': '#38BDF8',
};

function LiveThemePreviewBoard({settings}: {settings: ChessSettings}) {
  const theme = BOARD_THEMES[settings.boardTheme] ?? BOARD_THEMES['obsidian-gold'];
  const arrowColor = HINT_ARROW_HEX[settings.hintArrowStyle ?? 'chesscom-orange'];

  const boardCells = useMemo(() => {
    const c = new Chess(PREVIEW_FEN);
    const b = c.board();
    const cells: Array<{
      sq: string;
      isLight: boolean;
      piece: {type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b'} | null;
      isLast: boolean;
      showFile: string | null;
      showRank: string | null;
    }> = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = settings.flipped ? 7 - col : col;
        const rankIdx = settings.flipped ? row : 7 - row;
        const boardRow = 7 - rankIdx;
        const p = b[boardRow]?.[fileIdx] ?? null;
        const sq = `${PREVIEW_FILES[fileIdx]}${rankIdx + 1}`;
        cells.push({
          sq,
          isLight: (fileIdx + rankIdx) % 2 !== 0,
          piece: p ? {type: p.type, color: p.color} : null,
          isLast: sq === 'f1' || sq === 'c4',
          showRank: settings.coordinates && col === 0 ? String(rankIdx + 1) : null,
          showFile: settings.coordinates && row === 7 ? PREVIEW_FILES[fileIdx] : null,
        });
      }
    }
    return cells;
  }, [settings.coordinates, settings.flipped]);

  return (
    <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-[#9BA6B2]">
        <span className="font-semibold text-[#F0F3F6]">Live Board & Theme Preview</span>
        <span className="font-mono text-[#D4A135]">{theme.label}</span>
      </div>
      <div className="relative w-44 h-44 mx-auto rounded-lg overflow-hidden border border-[#30363D] grid grid-cols-8 grid-rows-8 shadow-md">
        {boardCells.map((cell) => (
          <div
            key={cell.sq}
            className="relative flex items-center justify-center"
            style={{backgroundColor: cell.isLight ? theme.light : theme.dark}}
          >
            {settings.highlightLastMove !== false && cell.isLast && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{backgroundColor: theme.lastMove}}
              />
            )}
            {cell.showRank && (
              <span
                className="absolute top-0 left-0.5 text-[7px] font-bold leading-none pointer-events-none"
                style={{color: cell.isLight ? theme.coordLight : theme.coordDark}}
              >
                {cell.showRank}
              </span>
            )}
            {cell.showFile && (
              <span
                className="absolute bottom-0 right-0.5 text-[7px] font-bold leading-none pointer-events-none"
                style={{color: cell.isLight ? theme.coordLight : theme.coordDark}}
              >
                {cell.showFile}
              </span>
            )}
            {cell.piece && (
              <div className="w-[82%] h-[82%] relative z-10">
                <PieceSvg
                  type={cell.piece.type}
                  color={cell.piece.color}
                  styleId={settings.pieceStyle}
                />
              </div>
            )}
          </div>
        ))}
        {/* Live Hint Arrow Preview (Ng5) */}
        {settings.showSuggestionArrows !== false && (
          <svg viewBox="0 0 800 800" className="absolute inset-0 w-full h-full pointer-events-none z-20">
            <g opacity="0.85">
              <path
                d={settings.flipped ? 'M 250 550 L 150 550 L 150 370' : 'M 550 250 L 650 250 L 650 430'}
                fill="none"
                stroke={arrowColor}
                strokeWidth="22"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <circle
                cx={settings.flipped ? 250 : 550}
                cy={settings.flipped ? 550 : 250}
                r="11"
                fill={arrowColor}
              />
              <polygon
                points={
                  settings.flipped
                    ? '150,335 120,385 180,385'
                    : '650,465 620,415 680,415'
                }
                fill={arrowColor}
              />
            </g>
          </svg>
        )}
      </div>
    </div>
  );
}

type SettingsTabId = 'theme' | 'board' | 'play' | 'analysis' | 'account';

const SETTINGS_TABS: Array<{id: SettingsTabId; label: string; icon: typeof Palette}> = [
  {id: 'theme', label: 'Theme', icon: Palette},
  {id: 'board', label: 'Board', icon: Grid},
  {id: 'play', label: 'Play', icon: Sliders},
  {id: 'analysis', label: 'Analysis', icon: Cpu},
  {id: 'account', label: 'Account', icon: User},
];

const ENGINE_MAX_TIME_OPTIONS = [
  {ms: 500, label: '0.5s Fast'},
  {ms: 1200, label: '1.2s Balanced'},
  {ms: 2500, label: '2.5s Deep'},
  {ms: 4000, label: '4.0s Max'},
];

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onChange,
  accountProfile,
  onUpdateAccountProfile,
  onSignOut,
  onOpenWidgets,
  onOpenShortcuts,
  onSendTestNotification,
}: SettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('theme');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editMotto, setEditMotto] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const {isInstalled} = usePWAInstall();
  const activeReligion: ReligionId = settings.religion ?? 'secular';
  const brand = getReligionBrand(activeReligion);
  const appOriginUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyAppUrl = () => {
    if (!appOriginUrl) return;
    navigator.clipboard?.writeText(appOriginUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const handleShareApp = async () => {
    if (!appOriginUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${brand.appName} — Interactive Chess Arena`,
          text: `Come play ${brand.appName}: live multiplayer, bots, coaches, and Chess.com-style puzzles!`,
          url: appOriginUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyAppUrl();
  };

  if (!open) return null;

  const toggle = (key: keyof ChessSettings) => {
    onChange((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const startEditProfile = () => {
    if (!accountProfile) return;
    setEditDisplayName(accountProfile.displayName);
    setEditUsername(accountProfile.username);
    setEditMotto(accountProfile.guildMotto);
    setProfileErr(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountProfile || !onUpdateAccountProfile) return;
    const cleanUser = editUsername.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 24);
    if (cleanUser.length < 3) {
      setProfileErr('Username must be at least 3 characters (letters, numbers, _).');
      return;
    }
    setSavingProfile(true);
    setProfileErr(null);
    try {
      await onUpdateAccountProfile({
        username: cleanUser,
        displayName: editDisplayName.trim() || cleanUser,
        avatarEmblem: accountProfile.avatarEmblem,
        experienceTier: accountProfile.experienceTier,
        guildMotto: editMotto.trim(),
      });
      setEditingProfile(false);
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Unable to save profile changes.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[3px] animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        className="relative z-10 w-full max-w-md bg-[#161B22] border-l border-[#2A323D] shadow-2xl h-full flex flex-col text-[#EEF2F6] animate-drawer-in"
        aria-label="Board and gameplay settings"
      >
        <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3 border-b border-[#2A323D] space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold">Arena & Board Settings</h2>
              <p className="text-xs text-[#8B949E]">Synced to your {brand.appName} account</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="w-9 h-9 rounded-lg border border-[#30363D] bg-[#21262D] hover:bg-[#2C333C] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Categorized Settings Navigation */}
          <div className="grid grid-cols-5 gap-1 bg-[#0D1117] border border-[#242B35] rounded-lg p-1">
            {SETTINGS_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 px-1 rounded-md text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#D4A135] text-[#11151C]'
                      : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5">
          {activeTab === 'theme' && (
            <>
              <LiveThemePreviewBoard settings={settings} />

              {/* App Atmosphere Theme (8 Themes) */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">
                  App Theme ({UI_THEMES.length})
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {UI_THEMES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange((p) => ({...p, uiTheme: opt.id}))}
                      className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                        settings.uiTheme === opt.id
                          ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                          : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/25"
                        style={{backgroundColor: opt.swatch}}
                      />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Religion / Worldview & App Name Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#9BA6B2]" htmlFor="religion-select">
                    Worldview & Arena Name
                  </label>
                  <span className="text-[11px] font-bold text-[#22C55E]">{brand.appName}</span>
                </div>
                <select
                  id="religion-select"
                  value={activeReligion}
                  onChange={(e) =>
                    onChange((p) => ({...p, religion: e.target.value as ReligionId}))
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-semibold text-[#F0F3F6] cursor-pointer"
                >
                  {RELIGION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#8B949E] leading-relaxed">
                  {activeReligion === 'christian'
                    ? 'Includes Christian coaches, Jesus, canonized saints, and scripture reflections.'
                    : `${brand.appName} highlights diverse historical figures, coaches, and wisdom quotes tailored to your choice.`}
                </p>
              </div>

              {/* Hint Arrow Style */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">
                  Hint Arrow Color (Chess.com Style)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {HINT_ARROW_STYLES.map((opt) => {
                    const active = (settings.hintArrowStyle ?? 'chesscom-orange') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange((p) => ({...p, hintArrowStyle: opt.id}))}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{backgroundColor: opt.color}}
                        />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'board' && (
            <>
              <LiveThemePreviewBoard settings={settings} />

              <button
                type="button"
                onClick={() => toggle('flipped')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#30363D] bg-[#21262D] hover:bg-[#2D333B] text-sm font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Flip Board Orientation
              </button>

              {/* Piece Styles */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Piece Style</label>
                <div className="grid grid-cols-1 gap-2">
                  {PIECE_STYLES.map((style) => {
                    const active = settings.pieceStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => onChange((p) => ({...p, pieceStyle: style.id}))}
                        className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-medium">{style.label}</div>
                          <div className="text-xs text-[#8B949E]">{style.desc}</div>
                        </div>
                        <div className="w-7 h-7 shrink-0">
                          <PieceSvg type="n" color="w" styleId={style.id} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Board Themes (16 Themes) */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">
                  Board Theme ({Object.keys(BOARD_THEMES).length})
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((themeId) => {
                    const t = BOARD_THEMES[themeId];
                    const active = settings.boardTheme === themeId;
                    return (
                      <button
                        key={themeId}
                        type="button"
                        onClick={() => onChange((p) => ({...p, boardTheme: themeId}))}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        <span className="font-medium">{t.label}</span>
                        <div className="flex items-center rounded overflow-hidden border border-black/30">
                          <span className="w-5 h-5" style={{backgroundColor: t.light}} />
                          <span className="w-5 h-5" style={{backgroundColor: t.dark}} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'play' && (
            <>
              {/* Piece Animation Speed */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Piece Animation Speed</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ANIMATION_SPEEDS.map((spd) => {
                    const active = (settings.animationSpeed ?? 'normal') === spd.id;
                    return (
                      <button
                        key={spd.id}
                        type="button"
                        onClick={() => onChange((p) => ({...p, animationSpeed: spd.id}))}
                        className={`py-2 px-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        {spd.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sound Volume */}
              <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Sound Effects</span>
                  <button
                    type="button"
                    onClick={() => toggle('soundEnabled')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#30363D] bg-[#21262D] hover:bg-[#2C333C] text-xs font-medium cursor-pointer"
                  >
                    {settings.soundEnabled ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#22C55E]" />
                        On
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-[#F87171]" />
                        Muted
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.soundVolume}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      soundVolume: Number(e.target.value),
                      soundEnabled: Number(e.target.value) > 0,
                    }))
                  }
                  className="w-full accent-[#22C55E] cursor-pointer"
                  aria-label="Sound effects volume"
                />
              </div>

              {/* Default Color Preference */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Default Side (Play As)</label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'w', label: 'White'},
                      {id: 'b', label: 'Black'},
                      {id: 'random', label: 'Random'},
                    ] as const
                  ).map((opt) => {
                    const active = (settings.playAs ?? 'w') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChange((p) => ({...p, playAs: opt.id}))}
                        className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Gameplay & Visual Toggles */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Board & Controls</label>
                <div className="divide-y divide-[#242B35] rounded-lg border border-[#2A323D] bg-[#0D1117]">
                  {[
                    {
                      key: 'handDrawHintLines',
                      label: 'Hand-Drawn Calculation Hint Lines',
                      desc: 'Draw move chains by hand (Knight takes Pawn → Queen takes Knight)',
                    },
                    {key: 'legalMoveDots', label: 'Legal Move Dots', desc: 'Show candidate move circles'},
                    {
                      key: 'highlightLastMove',
                      label: 'Highlight Last Move',
                      desc: 'Shade the origin and destination squares of the previous move',
                    },
                    {
                      key: 'highlightCheck',
                      label: 'Highlight King in Check',
                      desc: 'Show crimson warning glow on the checked King',
                    },
                    {key: 'coordinates', label: 'Board Coordinates (a–h, 1–8)', desc: 'Show algebraic labels on edges'},
                    {key: 'premoves', label: 'Enable Premoves', desc: 'Queue moves in red while opponent thinks'},
                    {key: 'autoQueen', label: 'Auto-Queen on Promotion', desc: 'Skip modal and promote directly to Queen'},
                    {
                      key: 'confirmResign',
                      label: 'Confirm Before Resigning',
                      desc: 'Require a second tap before resigning a match',
                    },
                    {
                      key: 'voiceAutoPlay',
                      label: 'Auto-Speak Bot & Coach Voice Lines',
                      desc: 'Automatically play voice audio when bots or coaches reply',
                    },
                    {
                      key: 'rightClickDraw',
                      label: 'Right-Click Arrows & Highlights',
                      desc: 'Right-drag arrows (Shift=Green, Alt=Yellow, Ctrl=Blue)',
                    },
                    {
                      key: 'vibration',
                      label: 'Vibration & Haptics',
                      desc: 'Subtle tactile feedback on captures, checks, and clock taps',
                    },
                    {
                      key: 'emotes',
                      label: 'In-Game Emotes',
                      desc: 'Allow quick friendly emotes during live matches',
                    },
                    {
                      key: 'zenMode',
                      label: 'Zen Mode (Distraction-Free Board)',
                      desc: 'Hide clutter for calm, focused play — 100% free',
                    },
                  ].map((item) => {
                    const rawVal = settings[item.key as keyof ChessSettings];
                    const checked =
                      item.key === 'zenMode'
                        ? Boolean(rawVal)
                        : rawVal === undefined
                          ? true
                          : Boolean(rawVal);
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#EEF2F6]">{item.label}</div>
                          <div className="text-xs text-[#8B949E]">{item.desc}</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          onClick={() => toggle(item.key as keyof ChessSettings)}
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            checked ? 'bg-[#22C55E]' : 'bg-[#30363D]'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              checked ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'analysis' && (
            <>
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Analysis & Review Overlay</label>
                <div className="divide-y divide-[#242B35] rounded-lg border border-[#2A323D] bg-[#0D1117]">
                  {[
                    {
                      key: 'showSuggestionArrows',
                      label: 'Suggestion Arrows',
                      desc: 'Highlight the engine’s top candidate move on the analysis board',
                      defaultVal: true,
                    },
                    {
                      key: 'showThreatArrows',
                      label: 'Threat Arrows',
                      desc: 'Draw red arrows showing opponent’s strongest immediate threat',
                      defaultVal: false,
                    },
                    {
                      key: 'liveEvalBar',
                      label: 'Live Evaluation Bar',
                      desc: 'Display engine advantage bar beside the chessboard',
                      defaultVal: false,
                    },
                    {
                      key: 'showMoveClassification',
                      label: 'Move Classification Badges',
                      desc: 'Display Brilliant, Best, Great, Inaccuracy & Blunder move badges',
                      defaultVal: true,
                    },
                  ].map((item) => {
                    const rawVal = settings[item.key as keyof ChessSettings];
                    const checked = rawVal === undefined ? item.defaultVal : Boolean(rawVal);
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 px-3.5 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#EEF2F6]">{item.label}</div>
                          <div className="text-xs text-[#8B949E]">{item.desc}</div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              [item.key]: !checked,
                            }))
                          }
                          className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            checked ? 'bg-[#22C55E]' : 'bg-[#30363D]'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              checked ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Engine Max Time Stepper */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">Engine Max Time</label>
                <div className="grid grid-cols-2 gap-2">
                  {ENGINE_MAX_TIME_OPTIONS.map((opt) => {
                    const active = (settings.analysisMaxTimeMs ?? 1200) === opt.ms;
                    return (
                      <button
                        key={opt.ms}
                        type="button"
                        onClick={() => onChange((p) => ({...p, analysisMaxTimeMs: opt.ms}))}
                        className={`py-2 px-3 rounded-lg border text-xs font-mono font-bold cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1D2D24] border-[#22C55E] text-[#F0FDF4]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TikTok-Style Chess Edit FX Preset */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#9BA6B2]">
                  Chess Edit FX (Tactical Overlay)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {EDIT_FX_PRESETS.map((fx) => {
                    const active = (settings.editFxPreset ?? 'off') === fx.id;
                    return (
                      <button
                        key={fx.id}
                        type="button"
                        onClick={() => onChange((p) => ({...p, editFxPreset: fx.id}))}
                        className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2A210D] border-[#D4A135] text-[#FEF3C7]'
                            : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                        }`}
                      >
                        <span className="text-xs font-bold">{fx.label}</span>
                        <span className="text-[10px] text-[#8B949E] leading-snug mt-0.5">{fx.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {activeTab === 'account' && (
            <>
              {/* Account Profile Card */}
              {accountProfile && (
                <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#21262D] border border-[#30363D] flex items-center justify-center shrink-0">
                        <PieceSvg
                          type={
                            (['k', 'q', 'n', 'b', 'r', 'p'].find((c) =>
                              accountProfile.avatarEmblem.toLowerCase().startsWith(c),
                            ) as 'k' | 'q' | 'n' | 'b' | 'r' | 'p') ?? 'k'
                          }
                          color="w"
                          styleId={settings.pieceStyle}
                          className="w-7 h-7"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[#F0F3F6] truncate">
                            {accountProfile.displayName}
                          </span>
                          <EquippedBadgeTag badgeId={accountProfile.equippedBadgeId} compact />
                        </div>
                        <div className="text-xs text-[#8B949E] truncate">
                          @{accountProfile.username}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onUpdateAccountProfile && !editingProfile && (
                        <button
                          type="button"
                          onClick={startEditProfile}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                      {onSignOut && (
                        <button
                          type="button"
                          onClick={onSignOut}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#2A181A] hover:bg-[#3D2024] border border-[#7F1D1D] text-xs font-semibold text-[#FCA5A5] cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sign Out
                        </button>
                      )}
                    </div>
                  </div>

                  {accountProfile.guildMotto && !editingProfile && (
                    <p className="text-xs text-[#9BA6B2] italic border-t border-[#242B35] pt-2">
                      “{accountProfile.guildMotto}”
                    </p>
                  )}

                  {editingProfile && (
                    <form onSubmit={handleSaveProfile} className="space-y-2.5 pt-2 border-t border-[#242B35]">
                      {profileErr && <p className="text-xs text-[#FCA5A5]">{profileErr}</p>}
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          placeholder="Display name"
                          maxLength={40}
                          className="px-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#2A323D] text-xs"
                        />
                        <input
                          type="text"
                          value={editUsername}
                          onChange={(e) => setEditUsername(e.target.value)}
                          placeholder="username"
                          maxLength={24}
                          className="px-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#2A323D] text-xs font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        value={editMotto}
                        onChange={(e) => setEditMotto(e.target.value)}
                        placeholder="Personal motto"
                        maxLength={140}
                        className="w-full px-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#2A323D] text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="flex-1 py-1.5 rounded-md bg-[#22C55E] text-[#052E16] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {savingProfile ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingProfile(false)}
                          className="px-3 py-1.5 rounded-md bg-[#21262D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Share App & Custom URL Card */}
              <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#F0F3F6]">
                    <Globe className="w-4 h-4 text-[#D4A135]" />
                    <span>Share {brand.appName} Link</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#86EFAC]">Live URL</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appOriginUrl}
                    aria-label="Shareable app URL"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#2A323D] text-[11px] font-mono text-[#C9D1D9]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyAppUrl}
                    className="px-2.5 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareApp()}
                    className="px-2.5 py-1.5 rounded-md bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#8B949E] leading-relaxed">
                  Want a custom domain (like <span className="font-mono text-[#D4A135]">chesseon.com</span>)? Publish the app and point your domain via Cloud Run Domain Mappings or Firebase Hosting, and add it to Firebase Auth authorized domains.
                </p>
              </div>

              {/* Widgets & Post Notifications Quick Card */}
              {(onOpenWidgets || onSendTestNotification) && (
                <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#22C55E]" />
                    <span>Widgets & Post Notifications</span>
                  </div>
                  <p className="text-[11px] text-[#8B949E] leading-relaxed">
                    Open quick daily puzzle/reading/passport widgets or trigger a live push alert.
                  </p>
                  <div className="flex gap-2">
                    {onOpenWidgets && (
                      <button
                        type="button"
                        onClick={onOpenWidgets}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LayoutGrid className="w-3.5 h-3.5 text-[#FACC15]" />
                        Open Widgets
                      </button>
                    )}
                    {onSendTestNotification && (
                      <button
                        type="button"
                        onClick={onSendTestNotification}
                        className="flex-1 py-2 px-3 rounded-lg bg-[#1D2E25] hover:bg-[#23392D] border border-[#22C55E]/60 text-[#86EFAC] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        Test Alert
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Shortcuts & Cross-Device Guide */}
              {onOpenShortcuts && (
                <button
                  type="button"
                  onClick={onOpenShortcuts}
                  className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-[#0D1117] hover:bg-[#1A2029] border border-[#2A323D] text-xs font-bold text-[#F0F3F6] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Keyboard className="w-4 h-4 text-[#D4A135]" />
                  <span>Keyboard Shortcuts & Device Guide</span>
                </button>
              )}

              {/* Standalone App Install (iPhone, Android & Computer) */}
              {!isInstalled && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[#9BA6B2]">Put App on iPhone, Android, or Computer</label>
                  <PWAInstallButton religion={activeReligion} />
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
