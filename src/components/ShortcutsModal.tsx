import {
  BookOpen,
  Compass,
  Keyboard,
  Laptop,
  Puzzle,
  Smartphone,
  Sparkles,
  Swords,
  Tablet,
  X,
} from 'lucide-react';
import type {NavModule} from '../types/chess';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavModule) => void;
  onFlipBoard: () => void;
  onToggleZen: () => void;
  onOpenCommandPalette: () => void;
}

const KEYBOARD_SHORTCUTS = [
  {keys: ['⌘K', 'Ctrl K'], label: 'Quick Search & Jump', desc: 'Find bots, ECO openings, or any mode'},
  {keys: ['?'], label: 'Shortcuts & Device Guide', desc: 'Open this controls & help panel'},
  {keys: ['F'], label: 'Flip Chessboard', desc: 'Rotate board perspective White ↔ Black'},
  {keys: ['Z'], label: 'Toggle Zen Mode', desc: 'Hide sidebars & bars for full focus'},
  {keys: ['Esc'], label: 'Close Overlays', desc: 'Dismiss menus, drawers, or modals'},
  {keys: ['↑ ↓'], label: 'Navigate Search Results', desc: 'Move selection in Quick Search'},
];

const QUICK_LAUNCH_ITEMS: Array<{
  id: NavModule;
  label: string;
  desc: string;
  icon: typeof Puzzle;
  accent: string;
}> = [
  {id: 'online', label: 'Play Online', desc: 'Live arena & room links', icon: Swords, accent: 'text-[#22C55E]'},
  {id: 'puzzles', label: 'Daily Puzzle', desc: 'Tactics, Rush & Vision', icon: Puzzle, accent: 'text-[#FB923C]'},
  {id: 'lessons', label: 'Personalized Learn', desc: 'Adaptive lessons & quiz', icon: BookOpen, accent: 'text-[#FACC15]'},
  {id: 'midgame', label: 'Midgame Battle', desc: 'Jump straight into action', icon: Sparkles, accent: 'text-[#38BDF8]'},
  {id: 'analysis', label: 'Game Review', desc: 'Engine eval & accuracy', icon: Compass, accent: 'text-[#A78BFA]'},
  {id: 'bots', label: '197 Voiced Bots', desc: 'Global & themed roster', icon: Swords, accent: 'text-[#D4A135]'},
];

export function ShortcutsModal({
  open,
  onClose,
  onNavigate,
  onFlipBoard,
  onToggleZen,
  onOpenCommandPalette,
}: ShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts and device controls"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[3px] animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full sm:max-w-2xl max-h-[90dvh] rounded-t-2xl sm:rounded-2xl border border-[#2A323D] bg-[#161B22] shadow-[0_24px_70px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden text-[#EEF2F6] animate-modal-in pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#242B35] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#21262D] border border-[#30363D] flex items-center justify-center shrink-0">
              <Keyboard className="w-4 h-4 text-[#D4A135]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-[#F0F3F6] truncate">
                Controls, Shortcuts & Devices
              </h2>
              <p className="text-[11px] text-[#8B949E] truncate">
                Optimized for PC, iPad, Android tablets, iPhone & Android phones
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts guide"
            className="w-9 h-9 min-h-[36px] min-w-[36px] rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-5">
          {/* Quick Mode Launcher */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8B949E]">
              Quick Launch
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {QUICK_LAUNCH_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      onClose();
                    }}
                    className="min-h-[54px] px-3 py-2.5 rounded-xl border border-[#2A323D] bg-[#0D1117] hover:bg-[#1A2029] hover:border-[#444C56] text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${item.accent}`} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#F0F3F6] truncate">{item.label}</div>
                      <div className="text-[10px] text-[#8B949E] truncate">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Device Tips (Phone / Tablet / PC) */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8B949E]">
              Works Smoothly Everywhere
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#F0F3F6]">
                  <Smartphone className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span>iPhone & Android</span>
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-relaxed">
                  Thumb-friendly bottom tabs, safe notch & gesture bar spacing, tap-or-drag moves with zero accidental zoom.
                </p>
              </div>
              <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#F0F3F6]">
                  <Tablet className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <span>iPad & Tablets</span>
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-relaxed">
                  Dedicated slim side rail in portrait or landscape, roomy board proportions, and full hardware keyboard shortcuts.
                </p>
              </div>
              <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#F0F3F6]">
                  <Laptop className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>Desktop / PC</span>
                </div>
                <p className="text-[11px] text-[#9BA6B2] leading-relaxed">
                  Full sidebar navigation, right-click calculation arrows, instant Command Palette (⌘K), and Zen focus mode.
                </p>
              </div>
            </div>
          </div>

          {/* Keyboard Shortcuts List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#8B949E]">
                Keyboard Shortcuts
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onFlipBoard();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[11px] font-semibold text-[#C9D1D9] cursor-pointer"
                >
                  Flip Board
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleZen();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[11px] font-semibold text-[#C9D1D9] cursor-pointer"
                >
                  Zen Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCommandPalette();
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-[11px] font-extrabold cursor-pointer"
                >
                  Search ⌘K
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-[#2A323D] bg-[#0D1117] divide-y divide-[#242B35]">
              {KEYBOARD_SHORTCUTS.map((sc) => (
                <div
                  key={sc.label}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F0F3F6]">{sc.label}</div>
                    <div className="text-[11px] text-[#8B949E]">{sc.desc}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {sc.keys.map((k) => (
                      <kbd
                        key={k}
                        className="px-2 py-1 rounded-md bg-[#21262D] border border-[#30363D] font-mono text-[10px] font-bold text-[#FACC15]"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Home Screen Install Reference (User-Opened Only) */}
          <div className="rounded-xl border border-[#2A323D] bg-[#131820] p-3.5 space-y-1.5 text-[11px] text-[#9BA6B2] leading-relaxed">
            <div className="text-xs font-bold text-[#F0F3F6]">Full-Screen App Tip (Optional)</div>
            <p>
              <strong className="text-[#EEF2F6]">Android / Chrome / Edge:</strong> Open the browser menu (or tap Install App in the sidebar) to launch ChessEon full-screen with offline support.
            </p>
            <p>
              <strong className="text-[#EEF2F6]">Apple iPhone / iPad (Safari):</strong> Tap the Share button and choose “Add to Home Screen” anytime to play in full-screen app mode.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
