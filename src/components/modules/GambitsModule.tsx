import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  BookMarked,
  CheckCircle2,
  Compass,
  Flame,
  Lightbulb,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react';
import {GAMBIT_LIBRARY} from '../../catalog/gambits';
import type {BoardArrow, ChessSettings, GambitLine, GambitMoveStep} from '../../types/chess';
import {playChessSound} from '../../utils/sound';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {
  formatDueLabel,
  isCardDue,
  loadSrsMap,
  recordSrsReview,
  type SrsCardState,
} from '../../utils/spacedRepetition';

type GambitFilter = 'all' | 'due' | 'niche' | 'white' | 'black' | 'aggressive' | 'solid' | 'custom';

const MINI_GLYPHS: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

function MiniOpeningBoard({moves}: {moves: GambitMoveStep[]}) {
  const board = useMemo(() => {
    const g = new Chess();
    for (const step of moves.slice(0, 8)) {
      try {
        g.move(step.san);
      } catch {
        break;
      }
    }
    return g.board();
  }, [moves]);

  return (
    <div className="grid grid-cols-8 w-14 h-14 rounded-md overflow-hidden border border-[#2A323D] shrink-0">
      {board.map((row, r) =>
        row.map((sq, c) => {
          const light = (r + c) % 2 === 0;
          return (
            <div
              key={`${r}-${c}`}
              className={`flex items-center justify-center text-[7px] leading-none select-none ${
                light ? 'bg-[#EBECD0]' : 'bg-[#739552]'
              }`}
            >
              {sq ? (
                <span className={sq.color === 'w' ? 'text-white drop-shadow-[0_0.5px_0.5px_rgba(0,0,0,0.9)]' : 'text-[#111827]'}>
                  {MINI_GLYPHS[`${sq.color}${sq.type}`]}
                </span>
              ) : null}
            </div>
          );
        }),
      )}
    </div>
  );
}

interface PopularCourseCard {
  id: string;
  label: string;
  subtitle: string;
  lineId: string;
  badgeType: 'e4' | 'caro' | 'f5' | 'london';
}

const POPULAR_COURSES: PopularCourseCard[] = [
  {
    id: 'course-e4',
    label: '1.e4 Part 1',
    subtitle: 'Italian · Giuoco Piano',
    lineId: 'italian-game',
    badgeType: 'e4',
  },
  {
    id: 'course-caro',
    label: 'Caro-Kann',
    subtitle: 'Solid 1...c6 Counter',
    lineId: 'caro-kann-solid',
    badgeType: 'caro',
  },
  {
    id: 'course-gotham-f5',
    label: 'The Gotham f5',
    subtitle: 'Aggressive 1...f5 Strike',
    lineId: 'gotham-f5-counter',
    badgeType: 'f5',
  },
  {
    id: 'course-london',
    label: 'The London',
    subtitle: 'Solid Bf4 Pyramid',
    lineId: 'london-system',
    badgeType: 'london',
  },
];

function PopularCourseBadge({type}: {type: PopularCourseCard['badgeType']}) {
  if (type === 'e4') {
    return (
      <div
        className="w-11 h-11 rounded-lg shrink-0 flex flex-col items-center justify-center border border-[#F59E0B]/40 shadow-sm overflow-hidden"
        style={{
          backgroundImage:
            'repeating-conic-gradient(#FEF3C7 0% 25%, #FDE68A 0% 50%)',
          backgroundSize: '11px 11px',
        }}
      >
        <span className="font-display font-black text-[13px] leading-none text-[#DC2626] drop-shadow-[0_1px_0_rgba(255,255,255,0.95)]">
          1.e4
        </span>
        <span className="mt-0.5 px-1 py-[1px] rounded bg-[#9A3412] text-[7px] font-mono font-bold text-[#FEF3C7] tracking-wider">
          PART 1
        </span>
      </div>
    );
  }
  if (type === 'caro') {
    return (
      <div
        className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center border border-[#6366F1]/50 shadow-sm overflow-hidden"
        style={{
          backgroundImage:
            'repeating-conic-gradient(#3730A3 0% 25%, #312E81 0% 50%)',
          backgroundSize: '11px 11px',
        }}
      >
        <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
          <path d="M9 12c1-5 17-6 18 1 0 3-1 6-1 8 0 4-3 8-8 8s-8-4-8-8c0-2-1-5-1-9z" fill="#C7D2FE" />
          <path d="M10 11c2-4 14-5 16 0-3 1-12 1-16 0z" fill="#64748B" />
          <rect x="11" y="15" width="6" height="4.5" rx="1.5" fill="#1E1B4B" stroke="#FFFFFF" strokeWidth="1.2" />
          <rect x="19" y="15" width="6" height="4.5" rx="1.5" fill="#1E1B4B" stroke="#FFFFFF" strokeWidth="1.2" />
          <line x1="17" y1="17.2" x2="19" y2="17.2" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M13 24c2.5 2.5 7.5 2.5 10 0-1 3-3 4.5-5 4.5S14 27 13 24z" fill="#475569" />
        </svg>
      </div>
    );
  }
  if (type === 'f5') {
    return (
      <div
        className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center border border-[#14B8A6]/50 shadow-sm overflow-hidden"
        style={{
          backgroundImage:
            'repeating-conic-gradient(#0F766E 0% 25%, #115E59 0% 50%)',
          backgroundSize: '11px 11px',
        }}
      >
        <span className="px-2 py-0.5 rounded-md bg-[#99F6E4]/25 border border-[#5EEAD4]/50 font-display font-black text-base text-white leading-none shadow-sm">
          f5
        </span>
      </div>
    );
  }
  return (
    <div
      className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center border border-[#F472B6]/40 shadow-sm overflow-hidden"
      style={{
        backgroundImage:
          'repeating-conic-gradient(#FCE7F3 0% 25%, #FBCFE8 0% 50%)',
        backgroundSize: '11px 11px',
      }}
    >
      <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
        <polygon points="18,3 22,12 14,12" fill="#9D174D" />
        <rect x="13" y="12" width="10" height="21" rx="1" fill="#FFF1F2" stroke="#9D174D" strokeWidth="1.2" />
        <circle cx="18" cy="18" r="3.4" fill="#FFFFFF" stroke="#831843" strokeWidth="1.1" />
        <line x1="18" y1="18" x2="18" y2="15.8" stroke="#111827" strokeWidth="1" />
        <line x1="18" y1="18" x2="19.8" y2="18.6" stroke="#111827" strokeWidth="1" />
        <line x1="15" y1="24" x2="15" y2="31" stroke="#DB2777" strokeWidth="1.1" />
        <line x1="18" y1="24" x2="18" y2="31" stroke="#DB2777" strokeWidth="1.1" />
        <line x1="21" y1="24" x2="21" y2="31" stroke="#DB2777" strokeWidth="1.1" />
      </svg>
    </div>
  );
}

interface ExplorerCandidate {
  san: string;
  games: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
  eco: string;
  lineName: string;
  lineRef?: GambitLine;
}

function buildExplorerIndex(lines: GambitLine[]) {
  const byFenPrefix = new Map<
    string,
    Map<
      string,
      {
        san: string;
        count: number;
        whiteScore: number;
        drawScore: number;
        blackScore: number;
        eco: string;
        lineName: string;
        lineRef: GambitLine;
      }
    >
  >();

  for (const line of lines) {
    const c = new Chess();
    for (const step of line.moves) {
      const fenKey = c.fen().split(' ').slice(0, 4).join(' ');
      let moveMap = byFenPrefix.get(fenKey);
      if (!moveMap) {
        moveMap = new Map();
        byFenPrefix.set(fenKey, moveMap);
      }

      const prev = moveMap.get(step.san);
      const baseGames = line.niche ? 1280 : line.style === 'solid' ? 9400 : 4100;
      const wShare = line.side === 'w' ? 0.44 : 0.34;
      const dShare = line.style === 'solid' ? 0.31 : 0.19;
      const bShare = 1 - wShare - dShare;

      if (prev) {
        prev.count += baseGames;
      } else {
        moveMap.set(step.san, {
          san: step.san,
          count: baseGames,
          whiteScore: wShare,
          drawScore: dShare,
          blackScore: bShare,
          eco: line.eco,
          lineName: line.name,
          lineRef: line,
        });
      }

      try {
        c.move(step.san);
      } catch {
        break;
      }
    }
  }
  return byFenPrefix;
}

interface GambitsModuleProps {
  settings: ChessSettings;
  customLines: GambitLine[];
  masteryMap: Record<string, number>;
  streakDays: number;
  onSaveCustomLine: (line: GambitLine) => void;
  onDeleteCustomLine: (id: string) => void;
  onUpdateMastery: (lineId: string, pct: number) => void;
}

export function GambitsModule({
  settings,
  customLines,
  masteryMap,
  streakDays,
  onSaveCustomLine,
  onDeleteCustomLine,
  onUpdateMastery,
}: GambitsModuleProps) {
  const allLines = useMemo(() => [...GAMBIT_LIBRARY, ...customLines], [customLines]);
  const explorerIndex = useMemo(() => buildExplorerIndex(allLines), [allLines]);

  const [workspaceMode, setWorkspaceMode] = useState<'drills' | 'explorer' | 'builder'>('drills');
  const [filter, setFilter] = useState<GambitFilter>('all');
  const [search, setSearch] = useState('');
  const [activeLine, setActiveLine] = useState<GambitLine>(GAMBIT_LIBRARY[0]);

  // Drill State
  const drillChessRef = useRef(new Chess());
  const [drillFen, setDrillFen] = useState(() => new Chess().fen());
  const [plyIndex, setPlyIndex] = useState(0);
  const [mistakesInLine, setMistakesInLine] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  }>({type: 'info', text: 'Play the first move of this line.'});
  const [hintArrow, setHintArrow] = useState<BoardArrow[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [lineCompleted, setLineCompleted] = useState(false);

  // Opening Explorer State
  const explorerChessRef = useRef(new Chess());
  const [explorerFen, setExplorerFen] = useState(() => new Chess().fen());
  const [explorerMoves, setExplorerMoves] = useState<string[]>([]);
  const [explorerLastMove, setExplorerLastMove] = useState<{from: string; to: string} | null>(null);
  const [explorerOrientation, setExplorerOrientation] = useState<'w' | 'b'>('w');

  // Custom Line Builder State
  const builderChessRef = useRef(new Chess());
  const [builderFen, setBuilderFen] = useState(() => new Chess().fen());
  const [builderMoves, setBuilderMoves] = useState<GambitMoveStep[]>([]);
  const [builderName, setBuilderName] = useState('');
  const [builderSide, setBuilderSide] = useState<'w' | 'b'>('w');
  const [builderStyle, setBuilderStyle] = useState<'aggressive' | 'solid'>('aggressive');
  const [builderComment, setBuilderComment] = useState('');

  const [srsMap, setSrsMap] = useState<Record<string, SrsCardState>>(() => loadSrsMap());
  const dueCount = useMemo(
    () => allLines.filter((l) => isCardDue(srsMap[l.id])).length,
    [allLines, srsMap],
  );
  const yourOpeningsCount = useMemo(
    () => allLines.filter((l) => Boolean(srsMap[l.id]) || (masteryMap[l.id] ?? 0) > 0).length,
    [allLines, srsMap, masteryMap],
  );

  const filteredLines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLines.filter((line) => {
      if (filter === 'due' && !isCardDue(srsMap[line.id])) return false;
      if (filter === 'niche' && !line.niche) return false;
      if (filter === 'white' && line.side !== 'w') return false;
      if (filter === 'black' && line.side !== 'b') return false;
      if (filter === 'aggressive' && line.style !== 'aggressive') return false;
      if (filter === 'solid' && line.style !== 'solid') return false;
      if (filter === 'custom' && !line.isCustom) return false;
      if (
        q &&
        !line.name.toLowerCase().includes(q) &&
        !line.eco.toLowerCase().includes(q) &&
        !line.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allLines, filter, search, srsMap]);

  const startDrill = useCallback((line: GambitLine) => {
    const fresh = new Chess();
    drillChessRef.current = fresh;
    setActiveLine(line);
    setWorkspaceMode('drills');
    setDrillFen(fresh.fen());
    setPlyIndex(0);
    setMistakesInLine(0);
    setHintArrow([]);
    setLastMove(null);
    setLineCompleted(false);
    setFeedback({
      type: 'info',
      text:
        line.side === 'w'
          ? `Your turn as White: play ${line.name}`
          : `Black repertoire: wait for White’s opening move...`,
    });
  }, []);

  // Auto-play opponent moves when it's opponent's ply in activeLine
  useEffect(() => {
    if (workspaceMode !== 'drills' || lineCompleted) return;
    if (plyIndex >= activeLine.moves.length) {
      setLineCompleted(true);
      const earned = Math.max(40, 100 - mistakesInLine * 20);
      const prev = masteryMap[activeLine.id] ?? 0;
      onUpdateMastery(activeLine.id, Math.max(prev, earned));
      playChessSound('correct', settings);
      return;
    }

    const c = drillChessRef.current;
    if (c.turn() === activeLine.side) return;

    const timer = window.setTimeout(() => {
      const step = activeLine.moves[plyIndex];
      if (!step) return;
      try {
        const m = c.move(step.san);
        if (!m) return;
        setDrillFen(c.fen());
        setLastMove({from: m.from, to: m.to});
        setPlyIndex((p) => p + 1);
        setFeedback({type: 'info', text: step.comment || `Opponent played ${step.san}`});
        playChessSound(m.captured ? 'capture' : 'move', settings);
      } catch {
        // Ignore invalid sequence
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    activeLine,
    lineCompleted,
    masteryMap,
    mistakesInLine,
    onUpdateMastery,
    plyIndex,
    settings,
    workspaceMode,
  ]);

  const showExpectedMoveHint = useCallback(() => {
    const step = activeLine.moves[plyIndex];
    if (!step) return;
    const probe = new Chess(drillChessRef.current.fen());
    try {
      const m = probe.move(step.san);
      if (m) {
        setHintArrow([{from: m.from, to: m.to, color: 'green'}]);
        setFeedback({
          type: 'info',
          text: `Hint: Play ${step.san} — ${step.comment}`,
        });
      }
    } catch {
      // ignore
    }
  }, [activeLine.moves, plyIndex]);

  const handleDrillMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (lineCompleted) return false;
    const c = drillChessRef.current;
    if (c.turn() !== activeLine.side) return false;

    const expected = activeLine.moves[plyIndex];
    if (!expected) return false;

    const probe = new Chess(c.fen());
    let attempted;
    try {
      attempted = probe.move(moveInput);
    } catch {
      return false;
    }
    if (!attempted) return false;

    if (attempted.san === expected.san) {
      c.move(moveInput);
      setDrillFen(c.fen());
      setLastMove({from: attempted.from, to: attempted.to});
      setHintArrow([]);
      setPlyIndex((p) => p + 1);
      setFeedback({type: 'success', text: `✓ ${expected.san}: ${expected.comment}`});
      playChessSound('correct', settings);
      return true;
    } else {
      setMistakesInLine((m) => m + 1);
      playChessSound('wrong', settings);
      const hintProbe = new Chess(c.fen());
      try {
        const expMove = hintProbe.move(expected.san);
        if (expMove) {
          setHintArrow([{from: expMove.from, to: expMove.to, color: 'green'}]);
        }
      } catch {
        // ignore
      }
      setFeedback({
        type: 'error',
        text: `Not ${attempted.san}. Repertoire move is ${expected.san}: ${expected.comment}`,
      });
      return false;
    }
  };

  // Opening Explorer handlers
  const playExplorerSan = useCallback(
    (san: string) => {
      const c = explorerChessRef.current;
      try {
        const m = c.move(san);
        if (!m) return;
        setExplorerFen(c.fen());
        setExplorerMoves((prev) => [...prev, m.san]);
        setExplorerLastMove({from: m.from, to: m.to});
        playChessSound(m.captured ? 'capture' : 'move', settings);
      } catch {
        // ignore
      }
    },
    [settings],
  );

  const handleExplorerBoardMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    const c = explorerChessRef.current;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setExplorerFen(c.fen());
      setExplorerMoves((prev) => [...prev, m.san]);
      setExplorerLastMove({from: m.from, to: m.to});
      playChessSound(m.captured ? 'capture' : 'move', settings);
      return true;
    } catch {
      return false;
    }
  };

  const undoExplorerMove = () => {
    const c = explorerChessRef.current;
    const undone = c.undo();
    if (!undone) return;
    setExplorerFen(c.fen());
    setExplorerMoves((prev) => prev.slice(0, -1));
    setExplorerLastMove(null);
  };

  const resetExplorer = () => {
    explorerChessRef.current = new Chess();
    setExplorerFen(explorerChessRef.current.fen());
    setExplorerMoves([]);
    setExplorerLastMove(null);
  };

  const explorerCandidates: ExplorerCandidate[] = useMemo(() => {
    const fenKey = explorerFen.split(' ').slice(0, 4).join(' ');
    const map = explorerIndex.get(fenKey);
    if (!map) return [];
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        san: item.san,
        games: item.count,
        whitePct: Math.round(item.whiteScore * 100),
        drawPct: Math.round(item.drawScore * 100),
        blackPct: Math.round(item.blackScore * 100),
        eco: item.eco,
        lineName: item.lineName,
        lineRef: item.lineRef,
      }));
  }, [explorerFen, explorerIndex]);

  const matchingRepertoireLines = useMemo(() => {
    if (explorerMoves.length === 0) return allLines.slice(0, 6);
    return allLines.filter((line) =>
      explorerMoves.every((mv, idx) => line.moves[idx]?.san === mv),
    );
  }, [allLines, explorerMoves]);

  // Custom Line Builder handlers
  const handleBuilderMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    const c = builderChessRef.current;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setBuilderFen(c.fen());
      setBuilderMoves((prev) => [
        ...prev,
        {
          san: m.san,
          comment: builderComment.trim() || `Recorded move ${m.san}`,
        },
      ]);
      setBuilderComment('');
      playChessSound(m.captured ? 'capture' : 'move', settings);
      return true;
    } catch {
      return false;
    }
  };

  const saveBuiltLine = (e: React.FormEvent) => {
    e.preventDefault();
    if (builderMoves.length < 2) return;
    const custom: GambitLine = {
      id: `custom-line-${Date.now()}`,
      name: builderName.trim() || 'My Custom Gambit',
      eco: 'CUST',
      side: builderSide,
      style: builderStyle,
      description: 'Custom repertoire line built in ChessEon Forge.',
      moves: builderMoves,
      isCustom: true,
    };
    onSaveCustomLine(custom);
    setBuilderMoves([]);
    builderChessRef.current = new Chess();
    setBuilderFen(builderChessRef.current.fen());
    setBuilderName('');
    startDrill(custom);
  };

  return (
    <div className="space-y-4">
      {/* Top Mode Switch: Repertoire Drills / Opening Explorer / Custom Line Builder */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#12141A] border border-[#252A34] rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWorkspaceMode('drills')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              workspaceMode === 'drills'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            Repertoire Drills
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceMode('explorer')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              workspaceMode === 'explorer'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Opening Explorer
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceMode('builder');
              builderChessRef.current = new Chess();
              setBuilderFen(builderChessRef.current.fen());
              setBuilderMoves([]);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              workspaceMode === 'builder'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Custom Line Builder
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#F0C95E] tabular-nums">
          <Flame className="w-3.5 h-3.5" />
          {streakDays}d repertoire streak
        </span>
      </div>

      {workspaceMode === 'explorer' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <InteractiveChessboard
              fen={explorerFen}
              settings={settings}
              orientation={explorerOrientation}
              lastMove={explorerLastMove}
              onMove={handleExplorerBoardMove}
            />
            <div className="w-full max-w-[540px] flex items-center justify-between gap-2 bg-[#161B22] border border-[#2A323D] rounded-lg p-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={undoExplorerMove}
                  disabled={explorerMoves.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 text-xs font-semibold cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={resetExplorer}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Start Pos
                </button>
              </div>
              <button
                type="button"
                onClick={() => setExplorerOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="px-3 py-1.5 rounded-md bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
              >
                Flip ({explorerOrientation === 'w' ? 'White' : 'Black'})
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            <div className="border-b border-[#242B35] pb-3">
              <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                Opening Explorer & Win-Rate Tree
              </h2>
              <p className="text-xs text-[#8B949E]">
                Click candidate moves or play directly on the board to explore ECO lines & traps.
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] font-mono text-xs text-[#E2E8F0]">
              {explorerMoves.length === 0
                ? 'Starting Position (rnbqkbnr...)'
                : explorerMoves.map((m, i) => `${i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}${m} `)}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#9BA6B2]">Candidate Book Moves</div>
              {explorerCandidates.length === 0 ? (
                <div className="p-4 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs text-[#8B949E]">
                  No indexed repertoire moves from this position. Step back or save a custom line from this setup.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {explorerCandidates.map((cand) => (
                    <button
                      key={cand.san}
                      type="button"
                      onClick={() => playExplorerSan(cand.san)}
                      className="w-full p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] hover:border-[#D4A135] text-left space-y-1.5 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-[#F0C95E]">{cand.san}</span>
                          <span className="font-mono text-[10px] text-[#8B949E]">{cand.eco}</span>
                          <span className="text-[#C9D1D9] truncate">{cand.lineName}</span>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-[#8B949E] shrink-0">
                          {cand.games.toLocaleString()} games
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded overflow-hidden flex text-[9px] font-mono font-bold">
                        <div
                          style={{width: `${cand.whitePct}%`}}
                          className="bg-[#EEF2F6] text-[#111318] flex items-center justify-center"
                        >
                          {cand.whitePct >= 18 ? `${cand.whitePct}%` : ''}
                        </div>
                        <div
                          style={{width: `${cand.drawPct}%`}}
                          className="bg-[#64748B] text-white flex items-center justify-center"
                        >
                          {cand.drawPct >= 16 ? `${cand.drawPct}%` : ''}
                        </div>
                        <div
                          style={{width: `${cand.blackPct}%`}}
                          className="bg-[#1F242B] text-[#F0F3F6] flex items-center justify-center"
                        >
                          {cand.blackPct >= 18 ? `${cand.blackPct}%` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {matchingRepertoireLines.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#242B35]">
                <div className="text-xs font-semibold text-[#9BA6B2]">Matching Gambits & Traps</div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {matchingRepertoireLines.slice(0, 6).map((line) => (
                    <div
                      key={line.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#EEF2F6] truncate">{line.name}</div>
                        <div className="font-mono text-[10px] text-[#8B949E]">{line.eco} · {line.style}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => startDrill(line)}
                        className="px-2.5 py-1 rounded bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] font-bold text-[11px] shrink-0 cursor-pointer"
                      >
                        Drill Line
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {workspaceMode === 'drills' && (
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#F0F3F6]">
                  Our most popular courses, which one will you pick?
                </h2>
                <span className="text-[11px] font-mono font-bold text-[#22C55E]">
                  4 Featured Courses · Free
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                {POPULAR_COURSES.map((course) => {
                  const targetLine = allLines.find((l) => l.id === course.lineId);
                  if (!targetLine) return null;
                  const isActive = activeLine.id === targetLine.id;
                  const mastery = masteryMap[targetLine.id] ?? 0;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => startDrill(targetLine)}
                      className={`flex items-center gap-3 p-2.5 pr-4 rounded-full border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#211C11] border-[#D4A135] ring-1 ring-[#D4A135]/50'
                          : 'bg-[#0D1117] border-[#2A323D] hover:border-[#4B5563]'
                      }`}
                    >
                      <PopularCourseBadge type={course.badgeType} />
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-sm font-bold text-[#F0F3F6] truncate">
                          {course.label}
                        </div>
                        <div className="text-[11px] text-[#8B949E] truncate">
                          {course.subtitle}
                          {mastery > 0 ? ` · ${mastery}%` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Gambit Library */}
          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                Opening Repertoire ({allLines.length} · All Free)
              </h2>
              <p className="text-xs text-[#8B949E]">
                {yourOpeningsCount} started · {dueCount} due · Moves come back right before you’d forget them
              </p>
            </div>

            {/* Search & Filter */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#8B949E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gambits (e.g. Stafford, Danish, ECO)..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs text-[#EEF2F6]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {id: 'all', label: 'All'},
                  {id: 'due', label: `Review Due${dueCount > 0 ? ` (${dueCount})` : ''}`},
                  {id: 'white', label: 'For White'},
                  {id: 'black', label: 'For Black'},
                  {id: 'niche', label: 'Gambits & Traps'},
                  {id: 'aggressive', label: 'Aggressive'},
                  {id: 'solid', label: 'Solid'},
                  {id: 'custom', label: 'Custom'},
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    filter === f.id
                      ? 'bg-[#D4A135] text-[#111318]'
                      : 'bg-[#0D1117] text-[#9BA6B2] hover:text-[#F0F3F6] border border-[#242B35]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Scrollable Gambit List */}
            <div className="max-h-[520px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 pr-1">
              {filteredLines.map((line) => {
                const selected = workspaceMode === 'drills' && activeLine.id === line.id;
                const mastery = masteryMap[line.id] ?? 0;
                const srsCard = srsMap[line.id];
                const level = line.difficulty ?? (line.niche ? 'Intermediate' : line.style === 'solid' ? 'Beginner' : 'Intermediate');
                return (
                  <div
                    key={line.id}
                    onClick={() => startDrill(line)}
                    className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                      selected
                        ? 'bg-[#211C11] border-[#D4A135]'
                        : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4654]'
                    }`}
                  >
                    <MiniOpeningBoard moves={line.moves} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-sm text-[#EEF2F6] truncate">
                          {line.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-[11px] font-bold tabular-nums text-[#22C55E]">
                            {mastery}%
                          </span>
                          {line.isCustom && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteCustomLine(line.id);
                              }}
                              className="text-[#8B949E] hover:text-[#F87171] cursor-pointer"
                              aria-label={`Delete ${line.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="text-[11px] text-[#9BA6B2] tabular-nums">
                        {line.side === 'w' ? '○ White' : '● Black'} · {Math.ceil(line.moves.length / 2)} moves · {level} · {line.eco}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-[#8B949E] truncate">{line.description}</span>
                        {srsCard && (
                          <span className={`shrink-0 font-mono font-bold ${isCardDue(srsCard) ? 'text-[#F59E0B]' : 'text-[#86EFAC]'}`}>
                            {formatDueLabel(srsCard)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Spaced-Repetition Board OR Custom Line Builder */}
          <div className="lg:col-span-7 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            {workspaceMode === 'builder' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#242B35] pb-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#F0F3F6]">
                      Custom Line Builder
                    </h3>
                    <p className="text-xs text-[#8B949E]">
                      Play moves on the board to record your own spaced-repetition line.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      builderChessRef.current = new Chess();
                      setBuilderFen(builderChessRef.current.fen());
                      setBuilderMoves([]);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#21262D] text-xs font-semibold cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-7">
                    <InteractiveChessboard
                      fen={builderFen}
                      settings={settings}
                      orientation={builderSide}
                      onMove={handleBuilderMove}
                    />
                  </div>

                  <form onSubmit={saveBuiltLine} className="md:col-span-5 space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs text-[#9BA6B2]">Line Name</label>
                      <input
                        type="text"
                        value={builderName}
                        onChange={(e) => setBuilderName(e.target.value)}
                        placeholder="e.g. My Sicilian Trap"
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={builderSide}
                        onChange={(e) => setBuilderSide(e.target.value as 'w' | 'b')}
                        className="px-2.5 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                      >
                        <option value="w">Train as White</option>
                        <option value="b">Train as Black</option>
                      </select>
                      <select
                        value={builderStyle}
                        onChange={(e) => setBuilderStyle(e.target.value as 'aggressive' | 'solid')}
                        className="px-2.5 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                      >
                        <option value="aggressive">Aggressive</option>
                        <option value="solid">Solid</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#9BA6B2]">Next Move Note (optional)</label>
                      <input
                        type="text"
                        value={builderComment}
                        onChange={(e) => setBuilderComment(e.target.value)}
                        placeholder="Why play the next move?"
                        className="w-full px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                      />
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] min-h-[84px] max-h-36 overflow-y-auto font-mono text-xs text-[#C9D1D9]">
                      {builderMoves.length === 0
                        ? 'Play at least 2 moves on the board...'
                        : builderMoves.map((m, idx) => `${idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}${m.san} `)}
                    </div>

                    <button
                      type="submit"
                      disabled={builderMoves.length < 2}
                      className="w-full py-2.5 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] disabled:opacity-40 text-[#111318] text-xs font-bold cursor-pointer"
                    >
                      Save & Drill Custom Line
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
                  <div>
                    <div className="text-xs font-mono text-[#8B949E]">
                      {activeLine.eco} · {activeLine.side === 'w' ? 'White' : 'Black'} Repertoire ·{' '}
                      {activeLine.style}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F0F3F6]">
                      {activeLine.name}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={showExpectedMoveHint}
                      disabled={lineCompleted}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
                      Hint
                    </button>
                    <button
                      type="button"
                      onClick={() => startDrill(activeLine)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restart Drill
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  <div className="md:col-span-7">
                    <InteractiveChessboard
                      fen={drillFen}
                      settings={settings}
                      orientation={activeLine.side}
                      interactive={!lineCompleted}
                      allowedColor={activeLine.side}
                      lastMove={lastMove}
                      extraArrows={hintArrow}
                      onMove={handleDrillMove}
                    />
                  </div>

                  <div className="md:col-span-5 space-y-4">
                    <div className="p-3.5 rounded-lg bg-[#0D1117] border border-[#242B35] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#8B949E]">Line Progress</span>
                        <span className="font-mono font-bold tabular-nums text-[#EEF2F6]">
                          {Math.min(plyIndex, activeLine.moves.length)} / {activeLine.moves.length} plies
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#21262D] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D4A135] transition-all duration-200"
                          style={{
                            width: `${(Math.min(plyIndex, activeLine.moves.length) / activeLine.moves.length) * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div
                      className={`p-3.5 rounded-lg border text-xs leading-relaxed ${
                        feedback.type === 'success'
                          ? 'bg-[#12261C] border-[#22C55E]/40 text-[#BBF7D0]'
                          : feedback.type === 'error'
                            ? 'bg-[#2A181A] border-[#EF4444]/40 text-[#FECACA]'
                            : 'bg-[#0D1117] border-[#242B35] text-[#C9D1D9]'
                      }`}
                    >
                      {feedback.text}
                    </div>

                    <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] font-mono text-xs text-[#9BA6B2] space-y-1 max-h-44 overflow-y-auto">
                      <div className="text-[11px] font-sans font-semibold text-[#8B949E] mb-1 flex items-center gap-1.5">
                        <BookMarked className="w-3.5 h-3.5" />
                        Repertoire Moves
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeLine.moves.map((step, i) => {
                          const played = i < plyIndex;
                          return (
                            <span
                              key={i}
                              className={`px-1.5 py-0.5 rounded ${
                                played
                                  ? 'bg-[#21262D] text-[#EEF2F6]'
                                  : 'bg-[#161B22] text-[#484F58]'
                              }`}
                            >
                              {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                              {played ? step.san : '???'}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {lineCompleted && (
                      <div className="p-3.5 rounded-lg bg-[#12261C] border border-[#22C55E]/40 space-y-2.5">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#86EFAC]">
                          <CheckCircle2 className="w-4 h-4" />
                          Line Mastered! ({Math.max(40, 100 - mistakesInLine * 20)}%)
                        </div>
                        <div className="text-[11px] text-[#BBF7D0]">
                          Schedule your spaced-repetition review:
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {([
                            {q: 0 as const, label: 'Again', cls: 'bg-red-500/20 text-red-200 border-red-500/40'},
                            {q: 3 as const, label: 'Hard', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40'},
                            {q: 4 as const, label: 'Good', cls: 'bg-[#22C55E]/20 text-[#86EFAC] border-[#22C55E]/40'},
                            {q: 5 as const, label: 'Easy', cls: 'bg-sky-500/20 text-sky-200 border-sky-500/40'},
                          ]).map((btn) => (
                            <button
                              key={btn.label}
                              type="button"
                              onClick={() => {
                                const updated = recordSrsReview(activeLine.id, btn.q);
                                setSrsMap((prev) => ({...prev, [activeLine.id]: updated}));
                                const idx = allLines.findIndex((l) => l.id === activeLine.id);
                                const next = allLines[(idx + 1) % allLines.length];
                                startDrill(next);
                              }}
                              className={`py-1.5 rounded-md border text-[11px] font-bold cursor-pointer ${btn.cls}`}
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = recordSrsReview(activeLine.id, mistakesInLine === 0 ? 4 : 3);
                            setSrsMap((prev) => ({...prev, [activeLine.id]: updated}));
                            const idx = allLines.findIndex((l) => l.id === activeLine.id);
                            const next = allLines[(idx + 1) % allLines.length];
                            startDrill(next);
                          }}
                          className="w-full py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] text-xs font-bold cursor-pointer"
                        >
                          Drill Next Opening
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
