import {Chess, type Square} from 'chess.js';

export type BlindfoldMode = 'none' | 'own-only' | 'empty';

export type OddsPieceSlot =
  | 'pawn_f'
  | 'knight_b'
  | 'knight_g'
  | 'bishop_c'
  | 'bishop_f'
  | 'rook_a'
  | 'rook_h'
  | 'queen';

export interface OddsPreset {
  id: string;
  label: string;
  desc: string;
  removed: OddsPieceSlot[];
}

export const ODDS_PRESETS: OddsPreset[] = [
  {id: 'full', label: 'Full Army', desc: 'Standard 16 pieces', removed: []},
  {id: 'pawn', label: 'Pawn Odds', desc: 'Start without f-pawn', removed: ['pawn_f']},
  {id: 'knight', label: 'Knight Odds', desc: 'Give a Knight', removed: ['knight_b']},
  {id: 'bishop', label: 'Bishop Odds', desc: 'Give a Bishop', removed: ['bishop_c']},
  {id: 'rook', label: 'Rook Odds', desc: 'Give a Rook', removed: ['rook_a']},
  {id: 'queen', label: 'Queen Odds', desc: 'Hustler Queen odds', removed: ['queen']},
  {
    id: 'hustler',
    label: 'Hustler Extreme',
    desc: 'Give Queen + Rook',
    removed: ['queen', 'rook_a'],
  },
];

export const ODDS_SLOT_LABELS: Record<OddsPieceSlot, string> = {
  pawn_f: 'f-Pawn',
  knight_b: 'b-Knight',
  knight_g: 'g-Knight',
  bishop_c: 'c-Bishop',
  bishop_f: 'f-Bishop',
  rook_a: 'a-Rook',
  rook_h: 'h-Rook',
  queen: 'Queen',
};

function slotToSquare(slot: OddsPieceSlot, color: 'w' | 'b'): Square {
  const pawnRank = color === 'w' ? '2' : '7';
  const backRank = color === 'w' ? '1' : '8';
  switch (slot) {
    case 'pawn_f':
      return `f${pawnRank}` as Square;
    case 'knight_b':
      return `b${backRank}` as Square;
    case 'knight_g':
      return `g${backRank}` as Square;
    case 'bishop_c':
      return `c${backRank}` as Square;
    case 'bishop_f':
      return `f${backRank}` as Square;
    case 'rook_a':
      return `a${backRank}` as Square;
    case 'rook_h':
      return `h${backRank}` as Square;
    case 'queen':
      return `d${backRank}` as Square;
  }
}

export function buildLimiterFen({
  playerColor,
  removedSlots,
  noCastling,
}: {
  playerColor: 'w' | 'b';
  removedSlots: OddsPieceSlot[];
  noCastling: boolean;
}): string {
  const c = new Chess();
  for (const slot of removedSlots) {
    const sq = slotToSquare(slot, playerColor);
    c.remove(sq);
  }

  // Reconstruct FEN with properly sanitized castling rights
  const parts = c.fen().split(' ');
  let castling = parts[2] === '-' ? '' : parts[2];

  const whiteA = c.get('a1');
  const whiteH = c.get('h1');
  const whiteK = c.get('e1');
  if (!whiteK || whiteK.type !== 'k' || whiteK.color !== 'w' || (playerColor === 'w' && noCastling)) {
    castling = castling.replace(/[KQ]/g, '');
  } else {
    if (!whiteH || whiteH.type !== 'r' || whiteH.color !== 'w') castling = castling.replace('K', '');
    if (!whiteA || whiteA.type !== 'r' || whiteA.color !== 'w') castling = castling.replace('Q', '');
  }

  const blackA = c.get('a8');
  const blackH = c.get('h8');
  const blackK = c.get('e8');
  if (!blackK || blackK.type !== 'k' || blackK.color !== 'b' || (playerColor === 'b' && noCastling)) {
    castling = castling.replace(/[kq]/g, '');
  } else {
    if (!blackH || blackH.type !== 'r' || blackH.color !== 'b') castling = castling.replace('k', '');
    if (!blackA || blackA.type !== 'r' || blackA.color !== 'b') castling = castling.replace('q', '');
  }

  parts[2] = castling.length > 0 ? castling : '-';
  return parts.join(' ');
}

export function formatClockSeconds(total: number): string {
  const clamped = Math.max(0, Math.floor(total));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
