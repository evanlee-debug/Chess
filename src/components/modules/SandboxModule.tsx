import {useMemo, useRef, useState} from 'react';
import {Chess, type Color, type PieceSymbol, type Square} from 'chess.js';
import {
  Cpu,
  Eraser,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {ChessSettings} from '../../types/chess';
import {playChessSound} from '../../utils/sound';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1';
const CASTLING_DEMO_FEN = '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1';
const EN_PASSANT_DEMO_FEN = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
const PROMOTION_DEMO_FEN = '4k3/2P5/8/8/8/8/8/4K3 w - - 0 1';

const PALETTE_PIECES: Array<{color: Color; type: PieceSymbol; label: string}> = [
  {color: 'w', type: 'k', label: 'White King'},
  {color: 'w', type: 'q', label: 'White Queen'},
  {color: 'w', type: 'r', label: 'White Rook'},
  {color: 'w', type: 'b', label: 'White Bishop'},
  {color: 'w', type: 'n', label: 'White Knight'},
  {color: 'w', type: 'p', label: 'White Pawn'},
  {color: 'b', type: 'k', label: 'Black King'},
  {color: 'b', type: 'q', label: 'Black Queen'},
  {color: 'b', type: 'r', label: 'Black Rook'},
  {color: 'b', type: 'b', label: 'Black Bishop'},
  {color: 'b', type: 'n', label: 'Black Knight'},
  {color: 'b', type: 'p', label: 'Black Pawn'},
];

interface SandboxModuleProps {
  settings: ChessSettings;
  onOpenAnalysis: (pgn: string) => void;
}

export function SandboxModule({settings, onOpenAnalysis}: SandboxModuleProps) {
  const chessRef = useRef(new Chess(EMPTY_FEN, {skipValidation: true}));
  const [fen, setFen] = useState(EMPTY_FEN);
  const [mode, setMode] = useState<'teach' | 'legal'>('teach');
  const [selectedBrush, setSelectedBrush] = useState<
    {color: Color; type: PieceSymbol} | 'eraser' | null
  >({color: 'w', type: 'n'});
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [statusMsg, setStatusMsg] = useState(
    'Empty board ready! Drag pieces from the tray onto any square, or click squares to place pieces and show moves to friends.',
  );

  const loadPosition = (targetFen: string, msg: string, switchToLegal = false) => {
    const c = new Chess(targetFen, {skipValidation: true});
    chessRef.current = c;
    setFen(c.fen());
    setLastMove(null);
    setMode(switchToLegal ? 'legal' : 'teach');
    setStatusMsg(msg);
    playChessSound('move', settings);
  };

  const placePieceOnSquare = (sq: Square, color: Color, type: PieceSymbol) => {
    const c = new Chess(fen, {skipValidation: true});
    c.put({color, type}, sq);
    chessRef.current = c;
    setFen(c.fen());
    playChessSound('move', settings);
  };

  const handleEmptySquareOrBrushClick = (sq: Square) => {
    if (mode !== 'teach') return;
    const c = new Chess(fen, {skipValidation: true});
    const existing = c.get(sq);

    if (selectedBrush === 'eraser') {
      if (existing) {
        c.remove(sq);
        chessRef.current = c;
        setFen(c.fen());
        playChessSound('capture', settings);
      }
      return;
    }

    if (selectedBrush) {
      if (existing && existing.color === selectedBrush.color && existing.type === selectedBrush.type) {
        c.remove(sq);
      } else {
        c.put(selectedBrush, sq);
      }
      chessRef.current = c;
      setFen(c.fen());
      playChessSound('move', settings);
    }
  };

  const handleFreeDragMove = (from: Square, to: Square) => {
    const c = new Chess(fen, {skipValidation: true});
    const moving = c.get(from);
    if (!moving) return;
    const captured = c.get(to);
    c.remove(from);
    c.put(moving, to);
    chessRef.current = c;
    setFen(c.fen());
    setLastMove({from, to});
    playChessSound(captured ? 'capture' : 'move', settings);
    setStatusMsg(`Demonstrated move: ${from} → ${to}`);
  };

  const handleExternalDrop = (sq: Square, payload: string) => {
    const [color, type] = payload.split(':') as [Color, PieceSymbol];
    if (!color || !type) return;
    placePieceOnSquare(sq, color, type);
    setStatusMsg(`Placed ${color === 'w' ? 'White' : 'Black'} piece on ${sq}`);
  };

  const handleLegalMove = (moveInput: {
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
  }) => {
    const c = chessRef.current;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setFen(c.fen());
      setLastMove({from: m.from, to: m.to});
      playChessSound(m.captured ? 'capture' : 'move', settings);
      setStatusMsg(`Played legal move: ${m.san}`);
      return true;
    } catch {
      return false;
    }
  };

  const canPlayLegal = useMemo(() => {
    try {
      const c = new Chess(fen, {skipValidation: true});
      const wk = c.findPiece({type: 'k', color: 'w'});
      const bk = c.findPiece({type: 'k', color: 'b'});
      return wk.length === 1 && bk.length === 1;
    } catch {
      return false;
    }
  }, [fen]);

  const toggleLegalMode = () => {
    if (mode === 'teach') {
      if (!canPlayLegal) {
        setStatusMsg(
          'To test legal chess rules, place 1 White King and 1 Black King on the board (or load a preset demo).',
        );
        playChessSound('illegal', settings);
        return;
      }
      setMode('legal');
      setSelectedBrush(null);
      setStatusMsg('Legal Rules Mode active! Try making legal moves to test this setup.');
    } else {
      setMode('teach');
      setStatusMsg('Free Demo Mode active! Drag any piece freely to demonstrate moves.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Empty / Interactive Teaching Board */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
          <span className="font-semibold text-[#F0F3F6]">
            {mode === 'teach'
              ? 'Teaching Sandbox · Free Placement & Drag'
              : 'Testing Legal Rules from Custom Position'}
          </span>
          <button
            type="button"
            onClick={toggleLegalMode}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-bold cursor-pointer ${
              mode === 'legal'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#EEF2F6]'
            }`}
          >
            <Play className="w-3 h-3" />
            {mode === 'legal' ? 'Back to Free Drag' : 'Test Legal Moves'}
          </button>
        </div>

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation="w"
          interactive={true}
          lastMove={lastMove}
          skipValidation
          freeMoveMode={mode === 'teach'}
          onFreeMove={handleFreeDragMove}
          onEmptySquareClick={mode === 'teach' ? handleEmptySquareOrBrushClick : undefined}
          onExternalDrop={mode === 'teach' ? handleExternalDrop : undefined}
          onMove={mode === 'legal' ? handleLegalMove : undefined}
        />

        <p className="w-full max-w-[540px] text-xs text-[#9BA6B2] bg-[#161B22] border border-[#2A323D] rounded-lg px-4 py-2.5">
          {statusMsg}
        </p>
      </div>

      {/* Right: Piece Palette & Teaching Presets */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
            Empty Board Teaching Sandbox
          </h2>
          <p className="text-xs text-[#8B949E] mt-0.5">
            Drag any piece onto the board (or click a piece below then click squares) to demonstrate moves, draw right-click arrows, or set up custom positions for friends.
          </p>
        </div>

        {/* Piece Tray */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#9BA6B2]">
              Piece Tray (Drag or Click to Place)
            </span>
            <button
              type="button"
              onClick={() => {
                setMode('teach');
                setSelectedBrush('eraser');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                selectedBrush === 'eraser'
                  ? 'bg-[#2A181A] border-[#EF4444] text-[#FCA5A5]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              Eraser
            </button>
          </div>

          <div className="grid grid-cols-6 gap-2 p-3 rounded-lg bg-[#0D1117] border border-[#242B35]">
            {PALETTE_PIECES.map((item) => {
              const active =
                selectedBrush !== 'eraser' &&
                selectedBrush?.color === item.color &&
                selectedBrush?.type === item.type;
              return (
                <button
                  key={`${item.color}-${item.type}`}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', `${item.color}:${item.type}`);
                    setMode('teach');
                    setSelectedBrush({color: item.color, type: item.type});
                  }}
                  onClick={() => {
                    setMode('teach');
                    setSelectedBrush(
                      active ? null : {color: item.color, type: item.type},
                    );
                  }}
                  title={item.label}
                  className={`aspect-square p-1.5 rounded-lg border transition-colors cursor-grab active:cursor-grabbing ${
                    active
                      ? 'bg-[#1D2E25] border-[#22C55E]'
                      : 'bg-[#161B22] border-[#2A323D] hover:border-[#444C56]'
                  }`}
                >
                  <PieceSvg
                    type={item.type}
                    color={item.color}
                    styleId={settings.pieceStyle}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Teaching Presets */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#9BA6B2] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
            Quick Teaching Presets
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                loadPosition(
                  EMPTY_FEN,
                  'Board cleared! Place pieces anywhere to show your friends.',
                )
              }
              className="py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#F87171]" />
              Empty Board
            </button>
            <button
              type="button"
              onClick={() =>
                loadPosition(
                  new Chess().fen(),
                  'Standard starting chess setup loaded.',
                  true,
                )
              }
              className="py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#22C55E]" />
              Starting Setup
            </button>
            <button
              type="button"
              onClick={() =>
                loadPosition(
                  CASTLING_DEMO_FEN,
                  'Castling Demo: Move King e1 → g1 (Kingside) or e1 → c1 (Queenside).',
                  true,
                )
              }
              className="py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold cursor-pointer"
            >
              Castling Demo
            </button>
            <button
              type="button"
              onClick={() =>
                loadPosition(
                  EN_PASSANT_DEMO_FEN,
                  'En Passant Demo: Black just pushed d7→d5. Move White pawn e5 → d6!',
                  true,
                )
              }
              className="py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold cursor-pointer"
            >
              En Passant Demo
            </button>
            <button
              type="button"
              onClick={() =>
                loadPosition(
                  PROMOTION_DEMO_FEN,
                  'Promotion Demo: Push the c7 pawn to c8 to promote into a Queen, Rook, Bishop, or Knight!',
                  true,
                )
              }
              className="py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold cursor-pointer col-span-2"
            >
              Pawn Promotion Demo
            </button>
          </div>
        </div>

        {/* Send to Analysis */}
        <button
          type="button"
          disabled={!canPlayLegal}
          onClick={() => {
            try {
              const c = new Chess(fen);
              onOpenAnalysis(c.pgn());
            } catch {
              // ignore
            }
          }}
          className="w-full py-2.5 px-4 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Cpu className="w-4 h-4 text-[#22C55E]" />
          Send Legal Position to Engine Analysis
        </button>
      </div>
    </div>
  );
}
