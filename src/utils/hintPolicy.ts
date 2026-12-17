import {Chess} from 'chess.js';
import {getEngineMove} from '../engine/chessEngine';
import type {BoardArrow, HighlightColor} from '../types/chess';

export interface HintPolicy {
  allowed: boolean;
  maxHints: number;
  cooldownSeconds: number;
  arrowsAllowed: boolean;
  tierLabel: string;
  lockedReason?: string;
}

export function getHintPolicy(
  elo: number | 'Infinity',
  mode: 'practice' | 'match' = 'match',
): HintPolicy {
  if (mode === 'practice') {
    return {
      allowed: true,
      maxHints: Infinity,
      cooldownSeconds: 0,
      arrowsAllowed: true,
      tierLabel: 'Bots Practice · Unlimited Hint Arrows · No Cooldown',
    };
  }

  if (elo === 'Infinity' || elo > 700) {
    return {
      allowed: false,
      maxHints: 0,
      cooldownSeconds: 0,
      arrowsAllowed: false,
      tierLabel: 'Ranked (700+ Elo) · No Hints',
      lockedReason:
        'Hints are turned off above 700 Elo in Rated/Online play. Switch to Bots Practice for unlimited hint arrows!',
    };
  }

  return {
    allowed: true,
    maxHints: 5,
    cooldownSeconds: 0,
    arrowsAllowed: false,
    tierLabel: 'Beginner (≤700 Elo) · 5 Move Hints · No Cooldown',
  };
}

export interface HintLineStep {
  ply: number;
  san: string;
  description: string;
  from: string;
  to: string;
  color: HighlightColor;
}

const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export function describeChessMove(
  pieceType: string,
  capturedType: string | undefined,
  san: string,
  toSquare: string,
): string {
  const mover = PIECE_NAMES[pieceType] ?? 'Piece';
  if (san.startsWith('O-O-O')) return `Castle Queenside (${san})`;
  if (san.startsWith('O-O')) return `Castle Kingside (${san})`;
  if (capturedType) {
    const victim = PIECE_NAMES[capturedType] ?? 'piece';
    return `${mover} takes ${victim} (${san})`;
  }
  return `${mover} to ${toSquare} (${san})`;
}

/**
 * Generates a 2- to 3-ply Practice Hint Line ("Nf3 · Nc6 · Bb5")
 * showing clean board arrows (when in Practice) and readable descriptions.
 */
export async function computePracticeHintLine(
  fen: string,
  stepsCount = 3,
): Promise<{arrows: BoardArrow[]; steps: HintLineStep[]}> {
  const sim = new Chess(fen);
  const arrows: BoardArrow[] = [];
  const steps: HintLineStep[] = [];
  const colors: HighlightColor[] = ['yellow', 'green', 'blue'];

  for (let i = 0; i < stepsCount; i++) {
    if (sim.isGameOver()) break;
    const res = await getEngineMove(sim.fen(), 2200, 'engine');
    if (!res) break;
    const moved = sim.move(res.move);
    if (!moved) break;

    const arrowColor = colors[i % colors.length];
    arrows.push({
      from: moved.from,
      to: moved.to,
      color: arrowColor,
    });
    steps.push({
      ply: i + 1,
      san: moved.san,
      description: describeChessMove(moved.piece, moved.captured, moved.san, moved.to),
      from: moved.from,
      to: moved.to,
      color: arrowColor,
    });
  }

  return {arrows, steps};
}
