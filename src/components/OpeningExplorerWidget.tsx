import {useEffect, useMemo, useState} from 'react';
import {Chess} from 'chess.js';
import {
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Copy,
  Database,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  Trophy,
  Undo2,
} from 'lucide-react';
import {
  buildLocalExplorerSnapshot,
  COMMON_ECO_OPENINGS,
  fetchOpeningExplorer,
  formatCompactCount,
  type EcoOpeningPreset,
  type ExplorerDbSource,
  type ExplorerSnapshot,
} from '../catalog/openingExplorer';
import type {GambitLine} from '../types/chess';

const MINI_GLYPHS: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const ECO_VOLUMES: Array<{id: 'ALL' | 'A' | 'B' | 'C' | 'D' | 'E'; label: string; hint: string}> = [
  {id: 'ALL', label: 'All', hint: 'A00–E99'},
  {id: 'A', label: 'A', hint: 'Flank'},
  {id: 'B', label: 'B', hint: 'Semi-Open'},
  {id: 'C', label: 'C', hint: 'Open / 1.e4'},
  {id: 'D', label: 'D', hint: 'Closed / 1.d4'},
  {id: 'E', label: 'E', hint: 'Indian'},
];

function CompactBoardPreview({
  fen,
  lastMove,
}: {
  fen: string;
  lastMove: {from: string; to: string} | null;
}) {
  const squares = useMemo(() => {
    let board;
    try {
      board = new Chess(fen).board();
    } catch {
      board = new Chess().board();
    }
    const files = 'abcdefgh';
    const cells: Array<{
      sq: string;
      light: boolean;
      pieceKey: string | null;
      color: 'w' | 'b' | null;
      isLast: boolean;
    }> = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        const sq = `${files[c]}${8 - r}`;
        cells.push({
          sq,
          light: (r + c) % 2 === 0,
          pieceKey: piece ? `${piece.color}${piece.type}` : null,
          color: piece ? piece.color : null,
          isLast: Boolean(lastMove && (lastMove.from === sq || lastMove.to === sq)),
        });
      }
    }
    return cells;
  }, [fen, lastMove]);

  return (
    <div className="grid grid-cols-8 w-24 h-24 rounded-lg overflow-hidden border border-[#2A323D] shrink-0">
      {squares.map((cell) => (
        <div
          key={cell.sq}
          className={`relative flex items-center justify-center text-[11px] leading-none select-none ${
            cell.light ? 'bg-[#EBECD0]' : 'bg-[#739552]'
          }`}
        >
          {cell.isLast && (
            <div className="absolute inset-0 bg-[#FACC15]/45 pointer-events-none" />
          )}
          {cell.pieceKey && (
            <span
              className={`relative z-10 ${
                cell.color === 'w'
                  ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)]'
                  : 'text-[#111827]'
              }`}
            >
              {MINI_GLYPHS[cell.pieceKey]}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function WdlBar({
  whitePct,
  drawPct,
  blackPct,
  heightClass = 'h-2.5',
  showLabels = true,
}: {
  whitePct: number;
  drawPct: number;
  blackPct: number;
  heightClass?: string;
  showLabels?: boolean;
}) {
  return (
    <div
      className={`w-full ${heightClass} rounded overflow-hidden flex text-[9px] font-mono font-bold tabular-nums bg-[#0D1117]`}
      aria-label={`White ${whitePct}%, Draw ${drawPct}%, Black ${blackPct}%`}
    >
      <div
        style={{width: `${whitePct}%`}}
        className="bg-[#EEF2F6] text-[#11151C] flex items-center justify-center transition-all duration-300 overflow-hidden"
      >
        {showLabels && whitePct >= 18 ? `${whitePct}%` : ''}
      </div>
      <div
        style={{width: `${drawPct}%`}}
        className="bg-[#64748B] text-white flex items-center justify-center transition-all duration-300 overflow-hidden"
      >
        {showLabels && drawPct >= 16 ? `${drawPct}%` : ''}
      </div>
      <div
        style={{width: `${blackPct}%`}}
        className="bg-[#1F242B] text-[#F0F3F6] flex items-center justify-center transition-all duration-300 overflow-hidden"
      >
        {showLabels && blackPct >= 18 ? `${blackPct}%` : ''}
      </div>
    </div>
  );
}

export interface OpeningExplorerWidgetProps {
  /** Compact mode fits inside the Widgets drawer with its own built-in mini board */
  compact?: boolean;
  /** Controlled FEN (used when paired with a full interactive chessboard) */
  fen?: string;
  /** Controlled SAN move list */
  moves?: string[];
  /** Extra custom repertoire lines for the local fallback book */
  extraLines?: GambitLine[];
  /** Matching ChessEon drill lines for the current position */
  matchingLines?: GambitLine[];
  /** Callback when user clicks a continuation move */
  onPlaySan?: (san: string) => void;
  /** Callback when user selects a preset ECO opening */
  onLoadMoves?: (sanMoves: string[]) => void;
  /** Callback to step back one move */
  onBack?: () => void;
  /** Callback to reset to start position */
  onReset?: () => void;
  /** Callback to launch a matching drill line */
  onDrillLine?: (line: GambitLine) => void;
  /** Optional jump button for compact widget mode */
  onOpenFullExplorer?: () => void;
}

export function OpeningExplorerWidget({
  compact = false,
  fen: controlledFen,
  moves: controlledMoves,
  extraLines = [],
  matchingLines = [],
  onPlaySan,
  onLoadMoves,
  onBack,
  onReset,
  onDrillLine,
  onOpenFullExplorer,
}: OpeningExplorerWidgetProps) {
  const isControlled = typeof controlledFen === 'string';

  // Internal state for standalone / compact widget mode
  const [internalMoves, setInternalMoves] = useState<string[]>([]);
  const [internalFen, setInternalFen] = useState(START_FEN);
  const [internalLastMove, setInternalLastMove] = useState<{from: string; to: string} | null>(null);

  const activeFen = isControlled ? controlledFen! : internalFen;
  const activeMoves = isControlled ? (controlledMoves ?? []) : internalMoves;

  const [dbSource, setDbSource] = useState<ExplorerDbSource>('masters');
  const [snapshot, setSnapshot] = useState<ExplorerSnapshot>(() =>
    buildLocalExplorerSnapshot(activeFen, extraLines, 'local'),
  );
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [ecoVolume, setEcoVolume] = useState<'ALL' | 'A' | 'B' | 'C' | 'D' | 'E'>('ALL');
  const [showPresets, setShowPresets] = useState<boolean>(activeMoves.length === 0);
  const [copiedPgn, setCopiedPgn] = useState(false);

  // Sync live master database whenever FEN or selected source changes
  useEffect(() => {
    let cancelled = false;
    // Immediately populate instant local preview while live query runs
    if (dbSource === 'local') {
      setSnapshot(buildLocalExplorerSnapshot(activeFen, extraLines, 'local'));
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchOpeningExplorer(activeFen, dbSource, extraLines)
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSnapshot(buildLocalExplorerSnapshot(activeFen, extraLines, 'local'));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeFen, dbSource, extraLines]);

  const applyInternalSequence = (seq: string[]) => {
    const c = new Chess();
    let last: {from: string; to: string} | null = null;
    for (const san of seq) {
      try {
        const m = c.move(san);
        if (m) last = {from: m.from, to: m.to};
      } catch {
        break;
      }
    }
    setInternalMoves(c.history());
    setInternalFen(c.fen());
    setInternalLastMove(last);
  };

  const handlePlayMove = (san: string) => {
    setShowPresets(false);
    if (isControlled) {
      onPlaySan?.(san);
      return;
    }
    const c = new Chess();
    for (const prev of internalMoves) {
      try {
        c.move(prev);
      } catch {
        break;
      }
    }
    try {
      const m = c.move(san);
      if (m) {
        setInternalMoves(c.history());
        setInternalFen(c.fen());
        setInternalLastMove({from: m.from, to: m.to});
      }
    } catch {
      // ignore invalid SAN
    }
  };

  const handleLoadPreset = (preset: EcoOpeningPreset) => {
    setShowPresets(false);
    if (isControlled) {
      onLoadMoves?.(preset.moves);
      return;
    }
    applyInternalSequence(preset.moves);
  };

  const handleBack = () => {
    if (isControlled) {
      onBack?.();
      return;
    }
    applyInternalSequence(internalMoves.slice(0, -1));
  };

  const handleReset = () => {
    setShowPresets(true);
    if (isControlled) {
      onReset?.();
      return;
    }
    setInternalMoves([]);
    setInternalFen(START_FEN);
    setInternalLastMove(null);
  };

  const pgnString = useMemo(
    () =>
      activeMoves
        .map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ${m}` : m))
        .join(' '),
    [activeMoves],
  );

  const handleCopyPgn = () => {
    const text = pgnString || 'Starting Position';
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedPgn(true);
      window.setTimeout(() => setCopiedPgn(false), 1600);
    });
  };

  const filteredPresets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMON_ECO_OPENINGS.filter((op) => {
      if (ecoVolume !== 'ALL' && op.volume !== ecoVolume) return false;
      if (!q) return true;
      return (
        op.name.toLowerCase().includes(q) ||
        op.eco.toLowerCase().includes(q) ||
        op.moves.join(' ').toLowerCase().includes(q) ||
        op.description.toLowerCase().includes(q)
      );
    });
  }, [ecoVolume, query]);

  return (
    <div
      className={`rounded-2xl border border-[#2A323D] bg-[#161B22] flex flex-col ${
        compact ? 'p-4 space-y-3' : 'p-5 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#242B35]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#D4A135] shrink-0" />
            <h3
              className={`font-display font-bold text-[#F0F3F6] truncate ${
                compact ? 'text-sm' : 'text-lg'
              }`}
            >
              Opening Explorer
            </h3>
          </div>
          <p className="text-[11px] text-[#8B949E] mt-0.5">
            {snapshot.live
              ? dbSource === 'masters'
                ? 'Live GM/IM master database'
                : 'Live 2000–2500 online games'
              : 'ChessEon ECO master & repertoire book'}
          </p>
        </div>

        {/* Source Switcher */}
        <div className="inline-flex rounded-lg border border-[#2A323D] bg-[#0D1117] p-0.5 shrink-0">
          {(
            [
              {id: 'masters', label: 'Masters'},
              {id: 'lichess', label: 'Club'},
              {id: 'local', label: 'Book'},
            ] as const
          ).map((src) => (
            <button
              key={src.id}
              type="button"
              onClick={() => setDbSource(src.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                dbSource === src.id
                  ? 'bg-[#D4A135] text-[#11151C]'
                  : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
              }`}
            >
              {src.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Board Preview + Active Opening Summary */}
      <div className="flex items-start gap-3">
        {compact && <CompactBoardPreview fen={activeFen} lastMove={internalLastMove} />}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[11px] font-extrabold text-[#D4A135] shrink-0">
                {snapshot.eco}
              </span>
              <span className="text-[#444C56] shrink-0" aria-hidden="true">·</span>
              <span className="text-xs font-bold text-[#F0F3F6] truncate">
                {snapshot.openingName}
              </span>
            </div>
            {loading && <RefreshCw className="w-3.5 h-3.5 text-[#D4A135] animate-spin shrink-0" />}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#8B949E] tabular-nums">
              <span>
                W {snapshot.whitePct}% · D {snapshot.drawPct}% · B {snapshot.blackPct}%
              </span>
              <span>{formatCompactCount(snapshot.total)} games</span>
            </div>
            <WdlBar
              whitePct={snapshot.whitePct}
              drawPct={snapshot.drawPct}
              blackPct={snapshot.blackPct}
              heightClass="h-2"
              showLabels={false}
            />
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleBack}
              disabled={activeMoves.length === 0}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0D1117] hover:bg-[#21262D] disabled:opacity-40 border border-[#2A323D] text-[10px] font-semibold text-[#EEF2F6] cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              Back
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[10px] font-semibold text-[#EEF2F6] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Start
            </button>
            <button
              type="button"
              onClick={handleCopyPgn}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[10px] font-semibold text-[#C9D1D9] cursor-pointer"
            >
              {copiedPgn ? (
                <>
                  <Check className="w-3 h-3 text-[#22C55E]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  PGN
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowPresets((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                showPresets
                  ? 'bg-[#1D2E25] border-[#22C55E]/60 text-[#86EFAC]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              ECO Lines
            </button>
          </div>
        </div>
      </div>

      {/* Active Move Sequence */}
      {activeMoves.length > 0 && (
        <div className="px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#242B35] font-mono text-[11px] text-[#E2E8F0] leading-relaxed">
          {pgnString}
        </div>
      )}

      {/* Searchable ECO Opening Directory */}
      {showPresets && (
        <div className="rounded-xl bg-[#0D1117] border border-[#242B35] p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#6E7681] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ECO (B20, C50) or opening…"
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#2A323D] text-xs text-[#EEF2F6] placeholder-[#6E7681]"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {ECO_VOLUMES.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setEcoVolume(v.id)}
                title={v.hint}
                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                  ecoVolume === v.id
                    ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                    : 'bg-[#161B22] border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6]'
                }`}
              >
                {v.label}
                {!compact && v.id !== 'ALL' ? ` · ${v.hint}` : ''}
              </button>
            ))}
          </div>
          <div className={`space-y-1.5 overflow-y-auto pr-1 ${compact ? 'max-h-40' : 'max-h-56'}`}>
            {filteredPresets.map((op) => {
              const tot = op.white + op.draws + op.black;
              const wp = Math.round((op.white / tot) * 100);
              const dp = Math.round((op.draws / tot) * 100);
              const bp = Math.max(0, 100 - wp - dp);
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => handleLoadPreset(op)}
                  className="w-full p-2 rounded-lg bg-[#161B22] hover:bg-[#1E2530] border border-[#242B35] hover:border-[#D4A135]/70 text-left space-y-1 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] font-bold text-[#FACC15] shrink-0">
                        {op.eco}
                      </span>
                      <span className="font-semibold text-[#F0F3F6] truncate">{op.name}</span>
                    </div>
                    <span className="font-mono text-[10px] text-[#8B949E] shrink-0 tabular-nums">
                      {formatCompactCount(tot)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[#8B949E]">
                    <span className="font-mono truncate">{op.moves.join(' ')}</span>
                    <ChevronRight className="w-3 h-3 shrink-0 text-[#6E7681]" />
                  </div>
                  <WdlBar
                    whitePct={wp}
                    drawPct={dp}
                    blackPct={bp}
                    heightClass="h-1.5"
                    showLabels={false}
                  />
                </button>
              );
            })}
            {filteredPresets.length === 0 && (
              <div className="text-[11px] text-[#8B949E] text-center py-3">
                No ECO openings match “{query}”.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Master Continuation Lines */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-[#9BA6B2] flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-[#D4A135]" />
            Master Continuation Lines
          </span>
          <span className="font-mono text-[10px] text-[#6E7681] tabular-nums">
            {snapshot.moves.length} moves
          </span>
        </div>

        {snapshot.moves.length === 0 && !loading ? (
          <div className="p-3.5 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs text-[#8B949E]">
            Out of book for this database. Step back, pick an ECO opening above, or switch to{' '}
            <button
              type="button"
              onClick={() => setDbSource('local')}
              className="text-[#FACC15] underline cursor-pointer"
            >
              ChessEon Book
            </button>
            .
          </div>
        ) : (
          <div
            className={`rounded-xl border border-[#242B35] bg-[#0D1117]/75 divide-y divide-[#242B35] overflow-y-auto ${
              compact ? 'max-h-56' : 'max-h-80'
            }`}
          >
            {snapshot.moves.slice(0, compact ? 6 : 12).map((cand) => (
              <button
                key={`${cand.uci}-${cand.san}`}
                type="button"
                onClick={() => handlePlayMove(cand.san)}
                className="w-full px-3 py-2.5 hover:bg-[#1E242D] text-left space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-extrabold text-[#FACC15] shrink-0 w-10">
                      {cand.san}
                    </span>
                    {cand.eco && (
                      <span className="font-mono text-[10px] text-[#8B949E] shrink-0">
                        {cand.eco}
                      </span>
                    )}
                    <span className="text-[#C9D1D9] truncate text-[11px]">
                      {cand.openingName ?? 'Continuation'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10px] tabular-nums text-[#8B949E] shrink-0">
                    {!compact && cand.averageRating ? (
                      <span className="text-[#9BA6B2]">{cand.averageRating}</span>
                    ) : null}
                    <span>{formatCompactCount(cand.total)}</span>
                  </div>
                </div>
                <WdlBar
                  whitePct={cand.whitePct}
                  drawPct={cand.drawPct}
                  blackPct={cand.blackPct}
                  heightClass={compact ? 'h-1.5' : 'h-2'}
                  showLabels={!compact}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top Master Games (Full Mode when live data is available) */}
      {!compact && snapshot.topGames.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[#242B35]">
          <div className="text-xs font-semibold text-[#9BA6B2] flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
            Top Master Games
          </div>
          <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
            {snapshot.topGames.map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#242B35] text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#EEF2F6] truncate">
                    {g.whiteName} <span className="font-mono text-[#8B949E]">({g.whiteRating})</span>
                    <span className="text-[#6E7681]"> vs </span>
                    {g.blackName} <span className="font-mono text-[#8B949E]">({g.blackRating})</span>
                  </div>
                  {g.year && (
                    <div className="text-[10px] font-mono text-[#6E7681]">{g.year}</div>
                  )}
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 tabular-nums ${
                    g.winner === 'white'
                      ? 'bg-[#EEF2F6] text-[#11151C]'
                      : g.winner === 'black'
                        ? 'bg-[#1F242B] text-[#F0F3F6] border border-[#30363D]'
                        : 'bg-[#334155] text-[#E2E8F0]'
                  }`}
                >
                  {g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Matching ChessEon Drill Lines */}
      {!compact && matchingLines.length > 0 && onDrillLine && (
        <div className="space-y-2 pt-2 border-t border-[#242B35]">
          <div className="text-xs font-semibold text-[#9BA6B2]">Matching ChessEon Drills</div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {matchingLines.slice(0, 6).map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[#EEF2F6] truncate">{line.name}</div>
                  <div className="font-mono text-[10px] text-[#8B949E]">
                    {line.eco} · {line.style}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDrillLine(line)}
                  className="px-2.5 py-1 rounded bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  Drill Line
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Compact CTA */}
      {compact && onOpenFullExplorer && (
        <button
          type="button"
          onClick={onOpenFullExplorer}
          className="w-full py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open Full Opening Explorer
        </button>
      )}
    </div>
  );
}
