import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Compass,
  CornerDownLeft,
  Eye,
  Keyboard,
  LayoutGrid,
  Search,
  Settings,
  Swords,
  User,
  X,
} from 'lucide-react';
import {PRESET_BOTS} from '../catalog/bots';
import {COMMON_ECO_OPENINGS} from '../catalog/openingExplorer';
import type {NavModule} from '../types/chess';
import {ChessComNavIcon} from './ChessComIcons';

interface PaletteAction {
  id: string;
  group: 'Navigate' | 'Quick Actions' | 'Bots' | 'ECO Openings';
  title: string;
  subtitle: string;
  keywords?: string;
  badge?: string;
  icon: 'nav' | 'bot' | 'eco' | 'settings' | 'widgets' | 'zen' | 'midgame' | 'shortcuts' | 'flip' | 'learn';
  navId?: NavModule;
  run: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  navItems: Array<{id: NavModule; label: string; section: string}>;
  zenMode: boolean;
  onNavigate: (id: NavModule) => void;
  onChallengeBot: (botId: string) => void;
  onOpenSettings: () => void;
  onOpenWidgets: () => void;
  onOpenShortcuts: () => void;
  onFlipBoard: () => void;
  onToggleZen: () => void;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  zenMode,
  onNavigate,
  onChallengeBot,
  onOpenSettings,
  onOpenWidgets,
  onOpenShortcuts,
  onFlipBoard,
  onToggleZen,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const actions = useMemo<PaletteAction[]>(() => {
    const navActions: PaletteAction[] = navItems.map((item) => ({
      id: `nav-${item.id}`,
      group: 'Navigate',
      title: item.label,
      subtitle: `${item.section} section`,
      keywords: `${item.id} ${item.section} ${item.label}`,
      icon: 'nav',
      navId: item.id,
      run: () => onNavigate(item.id),
    }));

    const quickActions: PaletteAction[] = [
      {
        id: 'qa-widgets',
        group: 'Quick Actions',
        title: 'Open Widgets Drawer',
        subtitle: 'Arena snapshot, Opening Explorer, Daily Puzzle & Passports',
        keywords: 'widgets drawer explorer snapshot passports',
        icon: 'widgets',
        run: onOpenWidgets,
      },
      {
        id: 'qa-settings',
        group: 'Quick Actions',
        title: 'Open Settings & Themes',
        subtitle: 'Board themes, piece styles, Play As, sounds & animations',
        keywords: 'settings themes colors pieces board sound flip',
        icon: 'settings',
        run: onOpenSettings,
      },
      {
        id: 'qa-zen',
        group: 'Quick Actions',
        title: zenMode ? 'Exit Zen Mode' : 'Enter Zen Mode',
        subtitle: zenMode
          ? 'Restore sidebar and header navigation'
          : 'Hide chrome for distraction-free focus',
        keywords: 'zen focus hide sidebar fullscreen distraction free',
        icon: 'zen',
        run: onToggleZen,
      },
      {
        id: 'qa-midgame',
        group: 'Quick Actions',
        title: 'Jump into Midgame Battle',
        subtitle: 'Insta (+2), Quick (10 moves), Classic (3:00), or Study',
        keywords: 'midgame battle tactical positional random',
        icon: 'midgame',
        run: () => onNavigate('midgame'),
      },
      {
        id: 'qa-learn-quiz',
        group: 'Quick Actions',
        title: 'Personalized Lessons & 16-Puzzle Quiz',
        subtitle: 'Adaptive study plan built from your diagnostic results',
        keywords: 'quiz placement personalized lessons study plan learn test',
        icon: 'learn',
        run: () => onNavigate('lessons'),
      },
      {
        id: 'qa-flip',
        group: 'Quick Actions',
        title: 'Flip Board Orientation',
        subtitle: 'Switch perspective between White and Black',
        keywords: 'flip rotate perspective white black board F',
        badge: 'F',
        icon: 'flip',
        run: onFlipBoard,
      },
      {
        id: 'qa-shortcuts',
        group: 'Quick Actions',
        title: 'Shortcuts & Device Guide',
        subtitle: 'PC keys, iPhone/iPad & Android tablet touch controls',
        keywords: 'shortcuts keyboard help guide tablet phone ipad android apple ?',
        badge: '?',
        icon: 'shortcuts',
        run: onOpenShortcuts,
      },
    ];

    const botActions: PaletteAction[] = PRESET_BOTS.slice(0, 60).map((bot) => ({
      id: `bot-${bot.id}`,
      group: 'Bots',
      title: bot.name,
      subtitle: `${bot.playstyleLabel ?? bot.personality} · ${bot.tagline}`,
      keywords: `${bot.name} ${bot.elo} ${bot.tier} ${bot.countryName ?? ''}`,
      badge: bot.elo === 'Infinity' ? '∞' : String(bot.elo),
      icon: 'bot',
      run: () => onChallengeBot(bot.id),
    }));

    const ecoActions: PaletteAction[] = COMMON_ECO_OPENINGS.map((op) => ({
      id: `eco-${op.id}`,
      group: 'ECO Openings',
      title: op.name,
      subtitle: op.moves.join(' '),
      keywords: `${op.eco} ${op.name} ${op.description} ${op.moves.join(' ')}`,
      badge: op.eco,
      icon: 'eco',
      run: () => onNavigate('gambits'),
    }));

    return [...quickActions, ...navActions, ...botActions, ...ecoActions];
  }, [navItems, onChallengeBot, onFlipBoard, onNavigate, onOpenSettings, onOpenShortcuts, onOpenWidgets, onToggleZen, zenMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return actions.filter((a) => a.group === 'Navigate' || a.group === 'Quick Actions').slice(0, 14);
    }
    return actions
      .filter((a) => {
        const hay = `${a.title} ${a.subtitle} ${a.keywords ?? ''} ${a.badge ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 18);
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      const id = window.setTimeout(() => inputRef.current?.focus(), 20);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({block: 'nearest'});
    }
  }, [activeIndex, open]);

  if (!open) return null;

  const grouped = filtered.reduce<Array<{group: string; items: Array<{action: PaletteAction; flatIdx: number}>}>>(
    (acc, action, flatIdx) => {
      const last = acc[acc.length - 1];
      if (last && last.group === action.group) {
        last.items.push({action, flatIdx});
      } else {
        acc.push({group: action.group, items: [{action, flatIdx}]});
      }
      return acc;
    },
    [],
  );

  const renderIcon = (action: PaletteAction) => {
    if (action.icon === 'nav' && action.navId) {
      return <ChessComNavIcon id={action.navId} className="w-5 h-5 shrink-0" />;
    }
    if (action.icon === 'widgets') return <LayoutGrid className="w-4 h-4 text-[#FACC15] shrink-0" />;
    if (action.icon === 'settings') return <Settings className="w-4 h-4 text-[#9BA6B2] shrink-0" />;
    if (action.icon === 'zen') return <Eye className="w-4 h-4 text-[#38BDF8] shrink-0" />;
    if (action.icon === 'midgame') return <Swords className="w-4 h-4 text-[#22C55E] shrink-0" />;
    if (action.icon === 'eco') return <Compass className="w-4 h-4 text-[#D4A135] shrink-0" />;
    if (action.icon === 'shortcuts') return <Keyboard className="w-4 h-4 text-[#FACC15] shrink-0" />;
    if (action.icon === 'flip') return <ArrowLeftRight className="w-4 h-4 text-[#38BDF8] shrink-0" />;
    if (action.icon === 'learn') return <BookOpen className="w-4 h-4 text-[#FACC15] shrink-0" />;
    return <User className="w-4 h-4 text-[#C9D1D9] shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[max(1.25rem,env(safe-area-inset-top))] sm:pt-[10vh] px-3 sm:px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
    >
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-[3px] animate-backdrop-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-[#2A323D] bg-[#161B22] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden animate-modal-in">
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#242B35]">
          <Search className="w-4 h-4 text-[#D4A135] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a mode, bot, ECO opening, or setting…"
            className="flex-1 bg-transparent text-sm text-[#F0F3F6] placeholder-[#6E7681] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 rounded-md text-[#8B949E] hover:text-[#F0F3F6] hover:bg-[#21262D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[58vh] overflow-y-auto p-2 space-y-3">
          {grouped.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8B949E]">
              No matches for “{query}”. Try searching <span className="font-mono text-[#D4A135]">midgame</span>,{' '}
              <span className="font-mono text-[#D4A135]">B20</span>, or a bot name.
            </div>
          ) : (
            grouped.map((sec) => (
              <div key={sec.group} className="space-y-0.5">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E7681]">
                  {sec.group}
                </div>
                {sec.items.map(({action, flatIdx}) => {
                  const selected = flatIdx === activeIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      data-idx={flatIdx}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => {
                        action.run();
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer ${
                        selected ? 'bg-[#21262D] text-[#F0F3F6]' : 'text-[#C9D1D9] hover:bg-[#1C222B]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[#0D1117]/80 flex items-center justify-center shrink-0">
                          {renderIcon(action)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{action.title}</div>
                          <div className="text-[11px] text-[#8B949E] truncate">{action.subtitle}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {action.badge && (
                          <span className="font-mono text-[10px] font-bold text-[#D4A135] tabular-nums">
                            {action.badge}
                          </span>
                        )}
                        {selected && <CornerDownLeft className="w-3.5 h-3.5 text-[#8B949E]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2.5 border-t border-[#242B35] bg-[#131820]/70 flex items-center justify-between text-[10px] font-mono text-[#6E7681]">
          <span>↑↓ Navigate · Enter Open · Esc Close</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
