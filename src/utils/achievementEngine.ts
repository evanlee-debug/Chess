import {Chess, type Color, type Move, type PieceSymbol, type Square} from 'chess.js';
import type {BotProfile} from '../types/chess';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function sqToCoords(sq: string): [number, number] {
  return [FILES.indexOf(sq[0]), RANKS.indexOf(sq[1])];
}

function coordsToSq(f: number, r: number): Square | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${RANKS[r]}` as Square;
}

function getPseudoAttackedSquares(chess: Chess, sq: Square, color: Color, type: PieceSymbol): Square[] {
  const [f0, r0] = sqToCoords(sq);
  const targets: Square[] = [];

  if (type === 'p') {
    const dir = color === 'w' ? 1 : -1;
    for (const df of [-1, 1]) {
      const t = coordsToSq(f0 + df, r0 + dir);
      if (t) targets.push(t);
    }
    return targets;
  }

  if (type === 'n') {
    const jumps = [
      [1, 2], [2, 1], [2, -1], [1, -2],
      [-1, -2], [-2, -1], [-2, 1], [-1, 2],
    ];
    for (const [df, dr] of jumps) {
      const t = coordsToSq(f0 + df, r0 + dr);
      if (t) targets.push(t);
    }
    return targets;
  }

  if (type === 'k') {
    for (let df = -1; df <= 1; df += 1) {
      for (let dr = -1; dr <= 1; dr += 1) {
        if (df === 0 && dr === 0) continue;
        const t = coordsToSq(f0 + df, r0 + dr);
        if (t) targets.push(t);
      }
    }
    return targets;
  }

  const dirs: Array<[number, number]> = [];
  if (type === 'b' || type === 'q') {
    dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
  }
  if (type === 'r' || type === 'q') {
    dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
  }

  for (const [df, dr] of dirs) {
    let f = f0 + df;
    let r = r0 + dr;
    while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
      const t = coordsToSq(f, r)!;
      targets.push(t);
      if (chess.get(t)) break;
      f += df;
      r += dr;
    }
  }
  return targets;
}

function findEnemyKingSquare(chess: Chess, enemyColor: Color): Square | null {
  for (const f of FILES) {
    for (const r of RANKS) {
      const sq = `${f}${r}` as Square;
      const p = chess.get(sq);
      if (p && p.color === enemyColor && p.type === 'k') return sq;
    }
  }
  return null;
}

/**
 * Inspects a player's committed move for tactical motifs and special chess rules
 * (En Passant, Castling, Underpromotion, Fork, Pin, Skewer, Discovered Check,
 * Smothered/Back-Rank Mate, Brilliant Sacrifice).
 */
export function detectMoveAchievements(
  chessBefore: Chess,
  move: Move,
  chessAfter: Chess,
): string[] {
  const unlocked: string[] = [];
  const playerColor = move.color;
  const enemyColor: Color = playerColor === 'w' ? 'b' : 'w';
  const movedType = (move.promotion ?? move.piece) as PieceSymbol;

  if (move.isEnPassant()) {
    unlocked.push('first-en-passant');
    if (chessAfter.isCheckmate()) {
      unlocked.push('en-passant-mate');
    }
  }

  if (move.isKingsideCastle()) {
    unlocked.push('kingside-castle');
  }
  if (move.isQueensideCastle()) {
    unlocked.push('queenside-castle');
  }

  if (move.promotion && move.promotion !== 'q') {
    unlocked.push('underpromotion');
  }

  // Discovered check: chessAfter is in check, and the piece that moved does NOT attack the enemy king directly
  if (chessAfter.isCheck()) {
    const enemyKingSq = findEnemyKingSquare(chessAfter, enemyColor);
    if (enemyKingSq) {
      const directAttacks = getPseudoAttackedSquares(chessAfter, move.to, playerColor, movedType);
      if (!directAttacks.includes(enemyKingSq)) {
        unlocked.push('discovered-check');
      }
    }
  }

  // Checkmate patterns (Smothered / Back-Rank)
  if (chessAfter.isCheckmate()) {
    const enemyKingSq = findEnemyKingSquare(chessAfter, enemyColor);
    if (enemyKingSq) {
      if (movedType === 'n') {
        const [kf, kr] = sqToCoords(enemyKingSq);
        let surrounded = true;
        for (let df = -1; df <= 1; df += 1) {
          for (let dr = -1; dr <= 1; dr += 1) {
            if (df === 0 && dr === 0) continue;
            const adj = coordsToSq(kf + df, kr + dr);
            if (!adj) continue;
            const occ = chessAfter.get(adj);
            if (!occ || occ.color !== enemyColor) {
              surrounded = false;
              break;
            }
          }
          if (!surrounded) break;
        }
        if (surrounded) unlocked.push('smothered-mate');
      }

      if (movedType === 'r' || movedType === 'q') {
        const backRank = enemyColor === 'b' ? '8' : '1';
        const shieldRank = enemyColor === 'b' ? '7' : '2';
        if (enemyKingSq[1] === backRank && move.to[1] === backRank) {
          const [kf] = sqToCoords(enemyKingSq);
          let blockedEscape = true;
          for (let df = -1; df <= 1; df += 1) {
            const shieldSq = coordsToSq(kf + df, RANKS.indexOf(shieldRank));
            if (!shieldSq) continue;
            const shieldPiece = chessAfter.get(shieldSq);
            if (!shieldPiece || shieldPiece.color !== enemyColor) {
              blockedEscape = false;
              break;
            }
          }
          if (blockedEscape) unlocked.push('back-rank-mate');
        }
      }
    }
  }

  // Fork detection: moved piece attacks >= 2 valuable enemy pieces (or King + >=3 piece)
  const attacked = getPseudoAttackedSquares(chessAfter, move.to, playerColor, movedType);
  const attackedEnemies: Array<{sq: Square; type: PieceSymbol}> = [];
  for (const sq of attacked) {
    const occ = chessAfter.get(sq);
    if (occ && occ.color === enemyColor && PIECE_VALUES[occ.type] >= 3) {
      attackedEnemies.push({sq, type: occ.type});
    }
  }
  const hasKingTarget = attackedEnemies.some((e) => e.type === 'k');
  const majorTargets = attackedEnemies.filter((e) => PIECE_VALUES[e.type] >= 5);
  if (
    attackedEnemies.length >= 2 &&
    (hasKingTarget || majorTargets.length >= 2 || movedType === 'p' || movedType === 'n')
  ) {
    unlocked.push('royal-fork');
  }

  // Pin & Skewer detection along rays from moved sliding piece (B/R/Q)
  if (movedType === 'b' || movedType === 'r' || movedType === 'q') {
    const [f0, r0] = sqToCoords(move.to);
    const dirs: Array<[number, number]> = [];
    if (movedType === 'b' || movedType === 'q') {
      dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    }
    if (movedType === 'r' || movedType === 'q') {
      dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
    }

    for (const [df, dr] of dirs) {
      let f = f0 + df;
      let r = r0 + dr;
      let firstEnemy: PieceSymbol | null = null;
      let secondEnemy: PieceSymbol | null = null;
      let blockedByFriendly = false;
      while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
        const sq = coordsToSq(f, r)!;
        const occ = chessAfter.get(sq);
        if (occ) {
          if (occ.color === playerColor) {
            blockedByFriendly = true;
            break;
          }
          if (!firstEnemy) {
            firstEnemy = occ.type;
          } else {
            secondEnemy = occ.type;
            break;
          }
        }
        f += df;
        r += dr;
      }
      if (!blockedByFriendly && firstEnemy && secondEnemy) {
        if (
          (firstEnemy === 'k' || firstEnemy === 'q') &&
          PIECE_VALUES[secondEnemy] >= 3
        ) {
          unlocked.push('skewer-strike');
        } else if (
          PIECE_VALUES[secondEnemy] > PIECE_VALUES[firstEnemy] &&
          (secondEnemy === 'k' || secondEnemy === 'q')
        ) {
          unlocked.push('pin-winner');
        }
      }
    }
  }

  // Brilliant Sacrifice heuristic: moved a N/B/R/Q onto an enemy-attacked square with capture/check/mate
  if (PIECE_VALUES[movedType] >= 3) {
    const attackedByEnemy = chessAfter.isAttacked(move.to, enemyColor);
    const capturedVal = move.captured ? PIECE_VALUES[move.captured] : 0;
    const isRealSac =
      attackedByEnemy &&
      PIECE_VALUES[movedType] - capturedVal >= 2 &&
      (chessAfter.isCheck() || chessAfter.isCheckmate() || move.to[1] === '7' || move.to[1] === '2');
    if (isRealSac && chessBefore.fen() !== chessAfter.fen()) {
      unlocked.push('brilliant-sac');
    }
  }

  return Array.from(new Set(unlocked));
}

export function detectBotWinAchievements(opts: {
  bot: BotProfile;
  previousDefeated: string[];
  hadPieceOdds: boolean;
  wasBlindfold: boolean;
}): {unlocked: string[]; nextDefeated: string[]} {
  const unlocked: string[] = [];
  const nextDefeated = opts.previousDefeated.includes(opts.bot.id)
    ? opts.previousDefeated
    : [...opts.previousDefeated, opts.bot.id];

  unlocked.push('first-bot-win');
  if (nextDefeated.length >= 5) unlocked.push('beat-5-bots');
  if (nextDefeated.length >= 15) unlocked.push('beat-15-bots');
  if (nextDefeated.length >= 25) unlocked.push('beat-25-bots');

  const numericElo = opts.bot.elo === 'Infinity' ? 4000 : Number(opts.bot.elo) || 0;
  if (numericElo >= 2400) {
    unlocked.push('beat-gm-bot');
  }

  if (
    opts.bot.id === 'bot-mittens' ||
    opts.bot.id === 'bot-scaredy-cat' ||
    opts.bot.id === 'bot-catspaw' ||
    opts.bot.id === 'bot-angry-cat' ||
    opts.bot.id === 'bot-mr-grumpers'
  ) {
    unlocked.push('chesscom-cat-slayer');
  }

  if (opts.hadPieceOdds) unlocked.push('piece-odds-win');
  if (opts.wasBlindfold) unlocked.push('blindfold-win');

  return {unlocked: Array.from(new Set(unlocked)), nextDefeated};
}
