import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {ArrowLeftRight, Flag, Handshake, RotateCcw, Undo2} from 'lucide-react';
import {MIDGAME_OPENING_JUMPINS, MIDGAME_SCENARIOS} from '../../catalog/midgames';
import {evaluateStatic} from '../../engine/chessEngine';
import type {ArchivedGame, ChessSettings} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {InteractiveChessboard} from '../InteractiveChessboard';

interface PassAndPlayModuleProps {
  settings: ChessSettings;
  onFlipBoard: () => void;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
}

const CLOCK_PRESETS = [
  {id: 'none', label: 'No Clock', minutes: 0, inc: 0},
  {id: '3+2', label: '3+2', minutes: 3, inc: 2},
  {id: '5+0', label: '5+0', minutes: 5, inc: 0},
  {id: '10+0', label: '10+0', minutes: 10, inc: 0},
];

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export function PassAndPlayModule({
  settings,
  onFlipBoard,
  onSaveArchive,
  onOpenAnalysis,
}: PassAndPlayModuleProps) {
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [clockPreset, setClockPreset] = useState(CLOCK_PRESETS[0]);
  const [startType, setStartType] = useState<'standard' | 'opening' | 'midgame'>('standard');
  const [autoFlip, setAutoFlip] = useState(false);
  const [activeLabel, setActiveLabel] = useState('Standard Setup');
  const [whiteMs, setWhiteMs] = useState(0);
  const [blackMs, setBlackMs] = useState(0);
  const [outcome, setOutcome] = useState<{result: '1-0' | '0-1' | '1/2-1/2'; reason: string} | null>(
    null,
  );

  const endGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      setOutcome({result, reason});
      playChessSound('gameEnd', settings);
      notifyApp({
        kind: result === '1/2-1/2' ? 'info' : 'win',
        title:
          result === '1-0'
            ? 'White Wins!'
            : result === '0-1'
              ? 'Black Wins!'
              : 'Game Drawn',
        subtitle: `Pass & Play • ${reason}`,
      });
      onSaveArchive({
        id: `otb-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        mode: 'Pass & Play',
        whiteName: 'White (Local)',
        blackName: 'Black (Local)',
        whiteElo: 'OTB',
        blackElo: 'OTB',
        playerColor: 'w',
        result,
        reason,
        pgn: chessRef.current.pgn(),
      });
    },
    [onSaveArchive, settings],
  );

  // Optional touch clocks
  useEffect(() => {
    if (clockPreset.minutes === 0 || outcome || chessRef.current.history().length === 0) return;
    const id = window.setInterval(() => {
      if (chessRef.current.turn() === 'w') {
        setWhiteMs((m) => {
          if (m <= 100) {
            endGame('0-1', 'White out of time');
            return 0;
          }
          return m - 100;
        });
      } else {
        setBlackMs((m) => {
          if (m <= 100) {
            endGame('1-0', 'Black out of time');
            return 0;
          }
          return m - 100;
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [clockPreset.minutes, endGame, outcome, fen]);

  const startNewGame = (preset = clockPreset, type = startType) => {
    let nextFen: string | undefined;
    let label = 'Standard Setup';
    if (type === 'midgame') {
      const pick = MIDGAME_SCENARIOS[Math.floor(Math.random() * MIDGAME_SCENARIOS.length)];
      nextFen = pick.fen;
      label = `Midgame: ${pick.title}`;
    } else if (type === 'opening') {
      const pick = MIDGAME_OPENING_JUMPINS[Math.floor(Math.random() * MIDGAME_OPENING_JUMPINS.length)];
      nextFen = pick.fen;
      label = `Opening: ${pick.label}`;
    }
    chessRef.current = nextFen ? new Chess(nextFen) : new Chess();
    setFen(chessRef.current.fen());
    setLastMove(null);
    setOutcome(null);
    setClockPreset(preset);
    setStartType(type);
    setActiveLabel(label);
    setWhiteMs(preset.minutes * 60 * 1000);
    setBlackMs(preset.minutes * 60 * 1000);
    playChessSound('gameStart', settings);
  };

  const handleMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (outcome) return false;
    const c = chessRef.current;
    const moverColor = c.turn();
    try {
      const m = c.move(moveInput);
      if (!m) return false;

      if (clockPreset.minutes > 0) {
        if (moverColor === 'w') setWhiteMs((v) => v + clockPreset.inc * 1000);
        else setBlackMs((v) => v + clockPreset.inc * 1000);
      }

      setFen(c.fen());
      setLastMove({from: m.from, to: m.to});

      if (c.isCheck()) playChessSound('check', settings);
      else if (m.captured) playChessSound('capture', settings);
      else if (m.san.startsWith('O-O')) playChessSound('castle', settings);
      else playChessSound('move', settings);

      if (c.isCheckmate()) {
        endGame(moverColor === 'w' ? '1-0' : '0-1', 'Checkmate');
      } else if (c.isThreefoldRepetition()) {
        endGame('1/2-1/2', 'Threefold repetition');
      } else if (c.isDrawByFiftyMoves()) {
        endGame('1/2-1/2', '50-move rule');
      } else if (c.isDraw()) {
        endGame('1/2-1/2', c.isStalemate() ? 'Stalemate' : 'Draw');
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleTakeback = () => {
    if (outcome) return;
    const undone = chessRef.current.undo();
    if (undone) {
      setFen(chessRef.current.fen());
      const hist = chessRef.current.history({verbose: true});
      const prev = hist[hist.length - 1];
      setLastMove(prev ? {from: prev.from, to: prev.to} : null);
      playChessSound('move', settings);
    }
  };

  const evalCp = useMemo(() => evaluateStatic(chessRef.current), [fen]);
  const turn = chessRef.current.turn();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Stationary Board Column */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {/* Turn Banner (stationary board never auto-flips) */}
        <div className="w-full max-w-[540px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D]">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-3.5 h-3.5 rounded-sm border border-[#4B5563] ${
                turn === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
              }`}
            />
            <span className="text-sm font-semibold text-[#F0F3F6]">
              {outcome
                ? `Game Over · ${outcome.result}`
                : `${turn === 'w' ? 'White' : 'Black'} to Move`}
            </span>
          </div>

          {clockPreset.minutes > 0 && (
            <div className="flex items-center gap-3 font-mono text-sm tabular-nums">
              <span className={turn === 'w' ? 'text-[#22C55E] font-bold' : 'text-[#8B949E]'}>
                W {fmtClock(whiteMs)}
              </span>
              <span className="text-[#4B5563]">|</span>
              <span className={turn === 'b' ? 'text-[#22C55E] font-bold' : 'text-[#8B949E]'}>
                B {fmtClock(blackMs)}
              </span>
            </div>
          )}
        </div>

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation={autoFlip ? turn : 'w'}
          interactive={!outcome}
          allowedColor="both"
          lastMove={lastMove}
          onMove={handleMove}
          evalCp={evalCp}
        />
      </div>

      {/* Controls Panel */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
            Pass & Play (Over-the-Board)
          </h2>
          <p className="text-xs text-[#8B949E]">
            Stationary board for two players sharing one screen. Never auto-flips between moves.
          </p>
        </div>

        {/* Starting Format */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9BA6B2]">Starting Position</span>
            <span className="text-[10px] font-mono text-[#FACC15] truncate max-w-[160px]">{activeLabel}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {id: 'standard', label: 'Standard'},
                {id: 'opening', label: 'Opening'},
                {id: 'midgame', label: 'Midgame'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => startNewGame(clockPreset, opt.id)}
                className={`py-2 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                  startType === opt.id
                    ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Clock Presets */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9BA6B2]">Optional Touch Clock</span>
            <button
              type="button"
              onClick={() => setAutoFlip((v) => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                autoFlip
                  ? 'bg-[#1D2E25] border-[#22C55E]/70 text-[#86EFAC]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#8B949E]'
              }`}
            >
              Auto-Flip: {autoFlip ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {CLOCK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => startNewGame(p)}
                className={`py-2 px-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  clockPreset.id === p.id
                    ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#444C56]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Move List */}
        <div className="h-44 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] p-3 font-mono text-xs text-[#C9D1D9]">
          {chessRef.current.history().length === 0 ? (
            <span className="text-[#6E7681]">Play 1. e4, 1. d4, or any legal opening move.</span>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {Array.from(
                {length: Math.ceil(chessRef.current.history().length / 2)},
                (_, i) => {
                  const hist = chessRef.current.history();
                  return (
                    <div key={i} className="contents">
                      <span className="tabular-nums">
                        <span className="text-[#6E7681] mr-1.5">{i + 1}.</span>
                        {hist[i * 2]}
                      </span>
                      <span>{hist[i * 2 + 1] ?? ''}</span>
                    </div>
                  );
                },
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onFlipBoard}
            className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
            Flip Board
          </button>
          <button
            type="button"
            onClick={handleTakeback}
            disabled={chessRef.current.history().length === 0 || Boolean(outcome)}
            className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
            Takeback
          </button>
          <button
            type="button"
            onClick={() => endGame('1/2-1/2', 'Draw by agreement')}
            disabled={Boolean(outcome)}
            className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Handshake className="w-4 h-4" />
            Agree Draw
          </button>
          <button
            type="button"
            onClick={() => endGame(turn === 'w' ? '0-1' : '1-0', `${turn === 'w' ? 'White' : 'Black'} resigned`)}
            disabled={Boolean(outcome)}
            className="py-2.5 px-3 rounded-lg bg-[#2A181A] hover:bg-[#3D2024] disabled:opacity-40 border border-[#7F1D1D] text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Flag className="w-4 h-4" />
            Resign
          </button>
        </div>

        {outcome ? (
          <div className="p-4 rounded-lg bg-[#0D1117] border border-[#30363D] space-y-3">
            <div className="text-sm font-bold text-[#F0F3F6]">
              {outcome.result} · {outcome.reason}
            </div>
            <ChurchQuoteCard
              religion={settings.religion}
              outcome={outcome.result === '1/2-1/2' ? 'draw' : 'win'}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
              >
                Analyze Game
              </button>
              <button
                type="button"
                onClick={() => startNewGame()}
                className="flex-1 py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
              >
                New Game
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => startNewGame()}
            className="w-full py-2.5 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Board
          </button>
        )}
      </div>
    </div>
  );
}
