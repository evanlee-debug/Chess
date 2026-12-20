import {useMemo} from 'react';
import {Chess} from 'chess.js';
import type {BoardThemeId, PieceStyleId} from '../types/chess';
import {BOARD_THEMES} from './InteractiveChessboard';
import {PieceSvg} from './PieceSvg';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export function MiniPuzzleBoard({
  fen,
  boardTheme = 'obsidian-gold',
  pieceStyle = 'angelic',
  sizeClass = 'w-28 h-28',
}: {
  fen: string;
  boardTheme?: BoardThemeId;
  pieceStyle?: PieceStyleId;
  sizeClass?: string;
}) {
  const theme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES['obsidian-gold'];

  const {cells, turn} = useMemo(() => {
    try {
      const c = new Chess(fen);
      const t = c.turn();
      const b = c.board();
      const list: Array<{
        sq: string;
        isLight: boolean;
        piece: {type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: 'w' | 'b'} | null;
      }> = [];
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const fileIdx = t === 'b' ? 7 - col : col;
          const rankIdx = t === 'b' ? row : 7 - row;
          const boardRow = 7 - rankIdx;
          const p = b[boardRow]?.[fileIdx] ?? null;
          list.push({
            sq: `${FILES[fileIdx]}${rankIdx + 1}`,
            isLight: (fileIdx + rankIdx) % 2 !== 0,
            piece: p ? {type: p.type, color: p.color} : null,
          });
        }
      }
      return {cells: list, turn: t};
    } catch {
      return {cells: [], turn: 'w' as const};
    }
  }, [fen]);

  return (
    <div
      className={`relative ${sizeClass} rounded-xl overflow-hidden border border-[#30363D] grid grid-cols-8 grid-rows-8 shadow-md shrink-0 select-none`}
      aria-label={`Chess puzzle preview, ${turn === 'w' ? 'White' : 'Black'} to move`}
    >
      {cells.map((cell) => (
        <div
          key={cell.sq}
          className="relative flex items-center justify-center"
          style={{backgroundColor: cell.isLight ? theme.light : theme.dark}}
        >
          {cell.piece && (
            <div className="w-[86%] h-[86%]">
              <PieceSvg type={cell.piece.type} color={cell.piece.color} styleId={pieceStyle} />
            </div>
          )}
        </div>
      ))}
      <span
        className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[9px] font-bold leading-none shadow ${
          turn === 'w'
            ? 'bg-white/90 text-[#11151C]'
            : 'bg-[#11151C]/90 text-[#F7F5F0] border border-white/20'
        }`}
      >
        {turn === 'w' ? 'W' : 'B'}
      </span>
    </div>
  );
}
