import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {Crown, ExternalLink, Flag, RotateCcw, Users} from 'lucide-react';
import {evaluateStatic, getEngineMove} from '../../engine/chessEngine';
import {
  applyCrazyhouseDrop,
  applyDuckPlacement,
  applyVariantMove,
  createVariantChess,
  evaluateVariantOutcome,
  getCrazyhouseDropTargets,
  getFogVisibleSquares,
  getVariantLegalMoves,
  KOTH_HILL_SQUARES,
  pickSmartVariantAction,
  VARIANT_CATALOG,
  type VariantState,
} from '../../engine/variants';
import type {ArchivedGame, ChessSettings, VariantType} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {type CustomBoardMove, InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

const POCKET_ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

interface VariantsModuleProps {
  settings: ChessSettings;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
}

export function VariantsModule({
  settings,
  onSaveArchive,
  onOpenAnalysis,
}: VariantsModuleProps) {
  const [selectedVariant, setSelectedVariant] = useState<VariantType>('atomic');
  const [opponentMode, setOpponentMode] = useState<'bot' | 'local'>('bot');

  const initialBundle = useMemo(() => createVariantChess('atomic'), []);
  const chessRef = useRef<Chess>(initialBundle.chess);
  const [variantState, setVariantState] = useState<VariantState>(initialBundle.state);
  const [startingFen, setStartingFen] = useState<string>(initialBundle.startingFen);
  const [fen, setFen] = useState<string>(initialBundle.chess.fen());
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [blastSquares, setBlastSquares] = useState<Square[]>([]);
  const [selectedDropPiece, setSelectedDropPiece] = useState<PieceSymbol | null>(null);
  const [outcome, setOutcome] = useState<{winner: 'w' | 'b' | 'draw'; reason: string} | null>(
    null,
  );
  const [thinking, setThinking] = useState(false);

  const activeCatalogMeta = useMemo(
    () => VARIANT_CATALOG.find((v) => v.id === selectedVariant) ?? VARIANT_CATALOG[0],
    [selectedVariant],
  );

  const startVariant = useCallback(
    (variant: VariantType) => {
      const {chess, state, startingFen: sFen} = createVariantChess(variant);
      chessRef.current = chess;
      setSelectedVariant(variant);
      setVariantState(state);
      setStartingFen(sFen);
      setFen(chess.fen());
      setMoveHistory([]);
      setLastMove(null);
      setBlastSquares([]);
      setSelectedDropPiece(null);
      setOutcome(null);
      setThinking(false);
      playChessSound('gameStart', settings);
    },
    [settings],
  );

  const finishVariantGame = useCallback(
    (winner: 'w' | 'b' | 'draw', reason: string) => {
      setOutcome({winner, reason});
      playChessSound('gameEnd', settings);
      notifyApp({
        kind: winner === 'w' ? 'win' : winner === 'draw' ? 'info' : 'warning',
        title:
          winner === 'w'
            ? `White Wins (${activeCatalogMeta.name})!`
            : winner === 'b'
              ? `Black Wins (${activeCatalogMeta.name})`
              : `${activeCatalogMeta.name} Draw`,
        subtitle: reason,
        push: winner === 'w',
      });
      onSaveArchive({
        id: `var-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        mode: `Variant: ${activeCatalogMeta.name}`,
        whiteName: 'White',
        blackName: opponentMode === 'bot' ? 'Variant Bot' : 'Black',
        whiteElo: 'VAR',
        blackElo: opponentMode === 'bot' ? '1450' : 'VAR',
        playerColor: 'w',
        result: winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2',
        reason,
        pgn: moveHistory.join(' '),
        startingFen,
        variant: selectedVariant,
      });
    },
    [
      activeCatalogMeta.name,
      moveHistory,
      onSaveArchive,
      opponentMode,
      selectedVariant,
      settings,
      startingFen,
    ],
  );

  const triggerBlastFlash = useCallback((sqs: Square[]) => {
    if (sqs.length === 0) return;
    setBlastSquares(sqs);
    window.setTimeout(() => setBlastSquares([]), 650);
  }, []);

  const handleMove = useCallback(
    (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
      if (outcome || variantState.awaitingDuckPlacement) return false;
      const c = chessRef.current;
      if (opponentMode === 'bot' && c.turn() !== 'w') return false;

      const applied = applyVariantMove(c, variantState, moveInput);
      if (!applied) return false;

      chessRef.current = applied.nextChess;
      setVariantState(applied.nextState);
      setFen(applied.nextChess.fen());
      setLastMove({from: applied.move.from, to: applied.move.to});
      setMoveHistory((prev) => [...prev, applied.move.san]);
      setSelectedDropPiece(null);

      if (applied.explodedSquares.length > 0) {
        triggerBlastFlash(applied.explodedSquares);
        playChessSound('capture', settings);
      } else if (applied.isCheck) {
        playChessSound('check', settings);
      } else if (applied.move.captured) {
        playChessSound('capture', settings);
      } else {
        playChessSound('move', settings);
      }

      const res = evaluateVariantOutcome(applied.nextChess, applied.nextState, applied.move);
      if (res.over && res.winner && res.reason) {
        finishVariantGame(res.winner, res.reason);
      }
      return true;
    },
    [finishVariantGame, opponentMode, outcome, settings, triggerBlastFlash, variantState],
  );

  const handleSquareClickOverride = useMemo(() => {
    if (outcome) return undefined;

    if (variantState.variant === 'duck' && variantState.awaitingDuckPlacement) {
      if (opponentMode === 'bot' && chessRef.current.turn() !== 'w') return undefined;
      return (sq: Square) => {
        const res = applyDuckPlacement(chessRef.current, variantState, sq);
        if (!res) {
          playChessSound('illegal', settings);
          return;
        }
        chessRef.current = res.nextChess;
        setVariantState(res.nextState);
        setFen(res.nextChess.fen());
        playChessSound('move', settings);

        const check = evaluateVariantOutcome(res.nextChess, res.nextState);
        if (check.over && check.winner && check.reason) {
          finishVariantGame(check.winner, check.reason);
        }
      };
    }

    if (variantState.variant === 'crazyhouse' && selectedDropPiece) {
      if (opponentMode === 'bot' && chessRef.current.turn() !== 'w') return undefined;
      return (sq: Square) => {
        const res = applyCrazyhouseDrop(chessRef.current, variantState, selectedDropPiece, sq);
        if (!res) {
          setSelectedDropPiece(null);
          return;
        }
        chessRef.current = res.nextChess;
        setVariantState(res.nextState);
        setFen(res.nextChess.fen());
        setSelectedDropPiece(null);
        setLastMove({from: sq, to: sq});
        setMoveHistory((prev) => [...prev, res.san]);
        playChessSound('move', settings);

        const check = evaluateVariantOutcome(res.nextChess, res.nextState);
        if (check.over && check.winner && check.reason) {
          finishVariantGame(check.winner, check.reason);
        }
      };
    }

    return undefined;
  }, [finishVariantGame, opponentMode, outcome, selectedDropPiece, settings, variantState]);

  // Bot reply in variant mode
  useEffect(() => {
    if (opponentMode !== 'bot' || outcome) return;
    const c = chessRef.current;
    if (c.turn() !== 'b') return;

    let cancelled = false;
    setThinking(true);

    const timer = window.setTimeout(async () => {
      // Standard-compatible variants can use deeper search from chessEngine when appropriate
      if (
        selectedVariant === 'standard' ||
        selectedVariant === 'chess960' ||
        selectedVariant === 'koth' ||
        selectedVariant === 'three-check'
      ) {
        const res = await getEngineMove(c.fen(), 1450, 'aggressive', {
          variant: selectedVariant,
          skipBook: selectedVariant !== 'standard',
        });
        if (!cancelled && res) {
          const applied = applyVariantMove(c, variantState, {
            from: res.move.from,
            to: res.move.to,
            promotion: res.move.promotion,
          });
          if (applied) {
            chessRef.current = applied.nextChess;
            setVariantState(applied.nextState);
            setFen(applied.nextChess.fen());
            setLastMove({from: applied.move.from, to: applied.move.to});
            setMoveHistory((prev) => [...prev, applied.move.san]);
            setThinking(false);
            if (applied.isCheck) playChessSound('check', settings);
            else if (applied.move.captured) playChessSound('capture', settings);
            else playChessSound('move', settings);

            const check = evaluateVariantOutcome(applied.nextChess, applied.nextState, applied.move);
            if (check.over && check.winner && check.reason) {
              finishVariantGame(check.winner, check.reason);
            }
            return;
          }
        }
      }

      // Custom variant tactical picker (Atomic, Antichess, Crazyhouse, Racing Kings, Horde, Fog, Duck, Marseillais)
      const action = pickSmartVariantAction(c, variantState, 'aggressive');
      if (cancelled || !action) {
        setThinking(false);
        return;
      }

      if (action.kind === 'duck') {
        const res = applyDuckPlacement(c, variantState, action.target);
        if (res) {
          chessRef.current = res.nextChess;
          setVariantState(res.nextState);
          setFen(res.nextChess.fen());
          playChessSound('move', settings);
          const check = evaluateVariantOutcome(res.nextChess, res.nextState);
          if (check.over && check.winner && check.reason) {
            finishVariantGame(check.winner, check.reason);
          }
        }
        setThinking(false);
        return;
      }

      if (action.kind === 'drop') {
        const res = applyCrazyhouseDrop(c, variantState, action.pieceType, action.target);
        if (res) {
          chessRef.current = res.nextChess;
          setVariantState(res.nextState);
          setFen(res.nextChess.fen());
          setLastMove({from: action.target, to: action.target});
          setMoveHistory((prev) => [...prev, res.san]);
          playChessSound('move', settings);
          const check = evaluateVariantOutcome(res.nextChess, res.nextState);
          if (check.over && check.winner && check.reason) {
            finishVariantGame(check.winner, check.reason);
          }
        }
        setThinking(false);
        return;
      }

      const applied = applyVariantMove(c, variantState, {
        from: action.move.from,
        to: action.move.to,
        promotion: action.move.promotion,
      });
      if (applied) {
        chessRef.current = applied.nextChess;
        setVariantState(applied.nextState);
        setFen(applied.nextChess.fen());
        setLastMove({from: applied.move.from, to: applied.move.to});
        setMoveHistory((prev) => [...prev, applied.move.san]);
        if (applied.explodedSquares.length > 0) {
          triggerBlastFlash(applied.explodedSquares);
          playChessSound('capture', settings);
        } else if (applied.isCheck) {
          playChessSound('check', settings);
        } else if (applied.move.captured) {
          playChessSound('capture', settings);
        } else {
          playChessSound('move', settings);
        }
        const check = evaluateVariantOutcome(applied.nextChess, applied.nextState, applied.move);
        if (check.over && check.winner && check.reason) {
          finishVariantGame(check.winner, check.reason);
        }
      }
      setThinking(false);
    }, 340);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    fen,
    finishVariantGame,
    opponentMode,
    outcome,
    selectedVariant,
    settings,
    triggerBlastFlash,
    variantState,
  ]);

  const customLegalMovesForSquare = useCallback(
    (sq: Square): CustomBoardMove[] =>
      getVariantLegalMoves(chessRef.current, variantState, sq).map((m) => ({
        from: m.from,
        to: m.to,
        promotion: m.promotion,
        isCapture: Boolean(m.captured),
      })),
    [variantState],
  );

  const fogVisibleSquares = useMemo(() => {
    if (selectedVariant !== 'fog-of-war' || outcome) return null;
    const viewer = opponentMode === 'bot' ? 'w' : chessRef.current.turn();
    return getFogVisibleSquares(chessRef.current, viewer);
  }, [fen, opponentMode, outcome, selectedVariant]);

  const extraSquareHighlights = useMemo(() => {
    const map: Record<string, string> = {};
    if (selectedVariant === 'koth') {
      for (const sq of KOTH_HILL_SQUARES) {
        map[sq] = 'rgba(234, 179, 8, 0.34)';
      }
    }
    if (selectedVariant === 'racing-kings') {
      for (const f of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
        map[`${f}8`] = 'rgba(234, 179, 8, 0.28)';
      }
    }
    if (selectedVariant === 'crazyhouse' && selectedDropPiece) {
      for (const sq of getCrazyhouseDropTargets(chessRef.current, variantState, selectedDropPiece)) {
        map[sq] = 'rgba(34, 197, 94, 0.36)';
      }
    }
    for (const sq of blastSquares) {
      map[sq] = 'rgba(239, 68, 68, 0.65)';
    }
    return map;
  }, [blastSquares, fen, selectedDropPiece, selectedVariant, variantState]);

  const evalCp = useMemo(
    () => evaluateStatic(chessRef.current, 'engine', selectedVariant),
    [fen, selectedVariant],
  );

  const countPocket = (pocketList: PieceSymbol[]) =>
    POCKET_ORDER.map((type) => ({
      type,
      count: pocketList.filter((p) => p === type).length,
    })).filter((x) => x.count > 0);

  const whitePocketCounts = countPocket(variantState.pocket.w);
  const blackPocketCounts = countPocket(variantState.pocket.b);
  const currentTurn = chessRef.current.turn();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Board Column */}
      <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
        {/* Variant HUD */}
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
          <div className="font-semibold text-[#F0F3F6] flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-[#FACC15] shrink-0" />
            <span className="truncate">{activeCatalogMeta.name}</span>
            {variantState.chess960Id && (
              <span className="font-mono text-[#8B949E] shrink-0">#{variantState.chess960Id}</span>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono font-bold tabular-nums shrink-0">
            {selectedVariant === 'three-check' && (
              <>
                <span className="text-[#86EFAC]">W: {variantState.checksWhite}/3</span>
                <span className="text-[#FCA5A5]">B: {variantState.checksBlack}/3</span>
              </>
            )}
            {selectedVariant === 'koth' && (
              <span className="text-[#FACC15]">Hill: d4 · e4 · d5 · e5</span>
            )}
            {selectedVariant === 'marseillais' && (
              <span className="text-[#FACC15]">
                {currentTurn === 'w' ? 'White' : 'Black'}: {variantState.movesLeftInTurn}{' '}
                {variantState.movesLeftInTurn === 1 ? 'move left' : 'moves left'}
              </span>
            )}
            {selectedVariant === 'duck' && (
              <span className="text-[#FACC15]">
                {variantState.awaitingDuckPlacement
                  ? 'Place Golden Duck on Empty Square'
                  : variantState.duckSquare
                    ? `Duck on ${variantState.duckSquare}`
                    : 'Move Piece First'}
              </span>
            )}
            {selectedVariant === 'antichess' && (
              <span className="text-[#FCA5A5]">Captures Mandatory</span>
            )}
            {selectedVariant === 'racing-kings' && (
              <span className="text-[#FACC15]">Finish Line: Rank 8 · No Checks</span>
            )}
            {selectedVariant === 'atomic' && (
              <span className="text-[#FCA5A5]">3×3 Blast on Captures</span>
            )}
            {selectedVariant === 'fog-of-war' && (
              <span className="text-[#93C5FD]">Capture King to Win</span>
            )}
          </div>
        </div>

        {/* Crazyhouse Black Reserve Pocket */}
        {selectedVariant === 'crazyhouse' && (
          <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#161B22] border border-[#2A323D]">
            <span className="text-[11px] font-mono font-bold text-[#9BA6B2]">Black Reserve:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {blackPocketCounts.length === 0 ? (
                <span className="text-[11px] text-[#6E7681]">Empty</span>
              ) : (
                blackPocketCounts.map((item) => {
                  const canDrop =
                    opponentMode === 'local' && currentTurn === 'b' && !outcome;
                  const active = selectedDropPiece === item.type && currentTurn === 'b';
                  return (
                    <button
                      key={`bp-${item.type}`}
                      type="button"
                      disabled={!canDrop}
                      onClick={() =>
                        setSelectedDropPiece((prev) => (prev === item.type ? null : item.type))
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-mono font-bold ${
                        active
                          ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                          : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9]'
                      } ${canDrop ? 'cursor-pointer' : 'opacity-75'}`}
                    >
                      <span className="w-5 h-5">
                        <PieceSvg type={item.type} color="b" styleId={settings.pieceStyle} />
                      </span>
                      ×{item.count}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation="w"
          interactive={!outcome}
          allowedColor={opponentMode === 'bot' ? 'w' : 'both'}
          lastMove={lastMove}
          onMove={handleMove}
          onSquareClickOverride={handleSquareClickOverride}
          customLegalMovesForSquare={customLegalMovesForSquare}
          fogVisibleSquares={fogVisibleSquares}
          duckSquare={variantState.duckSquare}
          duckPlacementPending={
            selectedVariant === 'duck' &&
            variantState.awaitingDuckPlacement &&
            (opponentMode === 'local' || currentTurn === 'w')
          }
          extraSquareHighlights={extraSquareHighlights}
          evalCp={evalCp}
          skipValidation={true}
        />

        {/* Crazyhouse White Reserve Pocket */}
        {selectedVariant === 'crazyhouse' && (
          <div className="w-full max-w-[540px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#161B22] border border-[#2A323D]">
            <span className="text-[11px] font-mono font-bold text-[#9BA6B2]">
              White Reserve {currentTurn === 'w' && whitePocketCounts.length > 0 ? '(Click to Drop)' : ''}:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {whitePocketCounts.length === 0 ? (
                <span className="text-[11px] text-[#6E7681]">Empty</span>
              ) : (
                whitePocketCounts.map((item) => {
                  const canDrop = currentTurn === 'w' && !outcome;
                  const active = selectedDropPiece === item.type && currentTurn === 'w';
                  return (
                    <button
                      key={`wp-${item.type}`}
                      type="button"
                      disabled={!canDrop}
                      onClick={() =>
                        setSelectedDropPiece((prev) => (prev === item.type ? null : item.type))
                      }
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-mono font-bold ${
                        active
                          ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                          : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9]'
                      } ${canDrop ? 'cursor-pointer hover:border-[#22C55E]' : 'opacity-75'}`}
                    >
                      <span className="w-5 h-5">
                        <PieceSvg type={item.type} color="w" styleId={settings.pieceStyle} />
                      </span>
                      ×{item.count}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Variant Selector & Info */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
              All Chess Variants ({VARIANT_CATALOG.length})
            </h2>
            <p className="text-[11px] text-[#8B949E]">
              Lichess & Classic Modes · Bot & 2P Local
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1117] border border-[#242B35]">
            <button
              type="button"
              onClick={() => {
                setOpponentMode('bot');
                startVariant(selectedVariant);
              }}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                opponentMode === 'bot'
                  ? 'bg-[#22C55E] text-[#052E16]'
                  : 'text-[#8B949E] hover:text-[#F0F3F6]'
              }`}
            >
              vs Bot
            </button>
            <button
              type="button"
              onClick={() => {
                setOpponentMode('local');
                startVariant(selectedVariant);
              }}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                opponentMode === 'local'
                  ? 'bg-[#22C55E] text-[#052E16]'
                  : 'text-[#8B949E] hover:text-[#F0F3F6]'
              }`}
            >
              <Users className="w-3 h-3 inline mr-1" />
              2P Local
            </button>
          </div>
        </div>

        {/* Direct Live Lichess Variant Launcher */}
        {(() => {
          const lichessMap: Partial<Record<VariantType, string>> = {
            atomic: 'atomic',
            crazyhouse: 'crazyhouse',
            antichess: 'antichess',
            koth: 'kingOfTheHill',
            'three-check': 'threeCheck',
            horde: 'horde',
            'racing-kings': 'racingKings',
            chess960: 'chess960',
          };
          const slug = lichessMap[selectedVariant];
          const url = slug ? `https://lichess.org/variant/${slug}` : 'https://lichess.org/variant';
          return (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#16263A] hover:bg-[#1E334D] border border-[#38BDF8]/50 text-[#BAE6FD] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#38BDF8]" />
              Play {activeCatalogMeta.name} Live on Lichess
            </a>
          );
        })()}

        {/* Scrollable Grid of all 12 Variants */}
        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
          {VARIANT_CATALOG.map((v) => {
            const active = selectedVariant === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => startVariant(v.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A2D23] border-[#22C55E]'
                    : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4654]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[#EEF2F6]">{v.name}</span>
                  <span className="text-[11px] font-mono text-[#D4A135] shrink-0">
                    {v.tagline}
                  </span>
                </div>
                <p className="text-xs text-[#8B949E] mt-0.5 leading-snug">{v.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Variant Move List */}
        {moveHistory.length > 0 && (
          <div className="h-24 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] px-3 py-2 font-mono text-xs text-[#C9D1D9]">
            <div className="flex flex-wrap gap-x-2 gap-y-1">
              {moveHistory.map((san, idx) => (
                <span key={`${san}-${idx}`}>
                  {idx % 2 === 0 && (
                    <span className="text-[#6E7681] mr-1">{Math.floor(idx / 2) + 1}.</span>
                  )}
                  <span className="font-semibold">{san}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {outcome ? (
          <div className="p-4 rounded-lg bg-[#0D1117] border border-[#30363D] space-y-3">
            <div className="font-display text-base font-bold text-[#F0F3F6]">
              {outcome.winner === 'w'
                ? 'White Wins!'
                : outcome.winner === 'b'
                  ? 'Black Wins!'
                  : 'Draw'}{' '}
              · {outcome.reason}
            </div>
            <ChurchQuoteCard
              religion={settings.religion}
              outcome={
                outcome.winner === 'draw' ? 'draw' : outcome.winner === 'w' ? 'win' : 'loss'
              }
            />
            <div className="flex gap-2">
              {selectedVariant === 'standard' && (
                <button
                  type="button"
                  onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] text-[#052E16] text-xs font-bold cursor-pointer"
                >
                  Analyze
                </button>
              )}
              <button
                type="button"
                onClick={() => startVariant(selectedVariant)}
                className="flex-1 py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
              >
                Play Again
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => startVariant(selectedVariant)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {selectedVariant === 'chess960' ? 'New 960 Setup' : 'Reset'}
            </button>
            <button
              type="button"
              onClick={() => finishVariantGame('b', 'Resignation')}
              className="py-2.5 px-4 rounded-lg bg-[#2A181A] hover:bg-[#3D2024] border border-[#7F1D1D] text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              Resign
            </button>
          </div>
        )}

        {thinking && (
          <div className="text-xs font-mono text-[#86EFAC]">Variant bot is thinking...</div>
        )}
      </div>
    </div>
  );
}
