import {Chess, type PieceSymbol} from 'chess.js';

const START_COUNTS: Record<PieceSymbol, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
};

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

export interface CapturedSummary {
  /** Enemy Black pieces captured by White */
  byWhite: PieceSymbol[];
  /** Enemy White pieces captured by Black */
  byBlack: PieceSymbol[];
  /** Positive = White up in material, Negative = Black up in material */
  whiteAdvantage: number;
}

export function getCapturedSummary(fen: string): CapturedSummary {
  try {
    const chess = new Chess(fen);
    const onBoardW: Record<PieceSymbol, number> = {p: 0, n: 0, b: 0, r: 0, q: 0, k: 0};
    const onBoardB: Record<PieceSymbol, number> = {p: 0, n: 0, b: 0, r: 0, q: 0, k: 0};

    for (const row of chess.board()) {
      for (const cell of row) {
        if (!cell) continue;
        if (cell.color === 'w') onBoardW[cell.type] += 1;
        else onBoardB[cell.type] += 1;
      }
    }

    const byWhite: PieceSymbol[] = [];
    const byBlack: PieceSymbol[] = [];
    let whiteMat = 0;
    let blackMat = 0;

    for (const sym of ORDER) {
      const lostB = Math.max(0, START_COUNTS[sym] - onBoardB[sym]);
      const lostW = Math.max(0, START_COUNTS[sym] - onBoardW[sym]);
      for (let i = 0; i < lostB; i++) byWhite.push(sym);
      for (let i = 0; i < lostW; i++) byBlack.push(sym);
      whiteMat += onBoardW[sym] * PIECE_VALUES[sym];
      blackMat += onBoardB[sym] * PIECE_VALUES[sym];
    }

    return {
      byWhite,
      byBlack,
      whiteAdvantage: whiteMat - blackMat,
    };
  } catch {
    return {byWhite: [], byBlack: [], whiteAdvantage: 0};
  }
}
