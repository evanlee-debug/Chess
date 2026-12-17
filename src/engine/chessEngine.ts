import {Chess, type Move, type PieceSymbol} from 'chess.js';
import type {
  AnalyzedMove,
  BotPersonality,
  MoveClassification,
  VariantType,
} from '../types/chess';
import {
  evaluateCharacterBias,
  getCharacterBookMove,
  getPlaystyleWeights,
  type PlaystyleWeights,
} from './botPlaystyles';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (index 0 = a8, 63 = h1)
const PAWN_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5, 5, 10, 27, 27, 10, 5, 5,
  0, 0, 0, 24, 24, 0, 0, 0,
  5, -5, -10, 0, 0, -10, -5, 5,
  5, 10, 10, -22, -22, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 0, 0, 0, -20, -40,
  -30, 0, 10, 15, 15, 10, 0, -30,
  -30, 5, 15, 20, 20, 15, 5, -30,
  -30, 0, 15, 20, 20, 15, 0, -30,
  -30, 5, 10, 15, 15, 10, 5, -30,
  -40, -20, 0, 5, 5, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 10, 10, 5, 0, -10,
  -10, 5, 5, 10, 10, 5, 5, -10,
  -10, 0, 10, 10, 10, 10, 0, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 5, 0, 0, 0, 0, 5, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST = [
  0, 0, 0, 0, 0, 0, 0, 0,
  5, 10, 10, 10, 10, 10, 10, 5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  -5, 0, 0, 0, 0, 0, 0, -5,
  0, 0, 0, 5, 5, 0, 0, 0,
];

const QUEEN_PST = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 5, 5, 5, 0, -5,
  0, 0, 5, 5, 5, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 30, 10, 0, 0, 10, 30, 20,
];

const PST_MAP: Record<PieceSymbol, number[]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_MID_PST,
};

// Lightweight curated Opening Book (keyed by piece placement + turn)
const OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w': ['e4', 'd4', 'c4', 'Nf3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b': ['e5', 'c5', 'e6', 'c6', 'd5'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b': ['d5', 'Nf6', 'f5', 'e6'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nf3', 'Bc4', 'Nc3', 'f4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b': ['Nc6', 'Nf6', 'd6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w': ['Bb5', 'Bc4', 'd4', 'Nc3'],
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w': ['Nf3', 'Nc3', 'c3', 'd4'],
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nf3', 'Bf4'],
  'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b': ['e6', 'c6', 'dxc4'],
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w': ['c4', 'Nf3', 'Bg5'],
};

/**
 * External engine hook interface so stockfish.js / WASM can be plugged in easily later.
 */
export interface ExternalEngineAdapter {
  getBestMove: (fen: string, elo: number | 'Infinity') => Promise<string | null>;
}

let externalEngine: ExternalEngineAdapter | null = null;

export function registerExternalEngine(adapter: ExternalEngineAdapter | null): void {
  externalEngine = adapter;
}

export function evaluateStatic(
  chess: Chess,
  personality: BotPersonality = 'engine',
  variant: VariantType = 'standard',
  weights?: PlaystyleWeights,
): number {
  const skipCheckEval =
    variant === 'atomic' ||
    variant === 'antichess' ||
    variant === 'fog-of-war' ||
    variant === 'duck' ||
    variant === 'horde';

  if (!skipCheckEval) {
    try {
      if (chess.isCheckmate()) {
        return chess.turn() === 'w' ? -99999 : 99999;
      }
      if (chess.isDraw()) {
        return 0;
      }
    } catch {
      // Fall back to material count on custom setups
    }
  }

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r][f];
      if (!piece) continue;

      const idx = piece.color === 'w' ? r * 8 + f : (7 - r) * 8 + f;
      const base = PIECE_VALUES[piece.type];
      const pst = PST_MAP[piece.type][idx] ?? 0;

      let bonus = 0;
      if (personality === 'aggressive' && (piece.type === 'q' || piece.type === 'n' || piece.type === 'b')) {
        // Reward forward activity
        const advancement = piece.color === 'w' ? 7 - r : r;
        bonus += advancement * 3;
      }

      if (variant === 'koth' && piece.type === 'k') {
        const distCenter = Math.abs(3.5 - r) + Math.abs(3.5 - f);
        bonus += Math.round((7 - distCenter) * 35);
      }

      const total = base + pst + bonus;
      score += piece.color === 'w' ? total : -total;
    }
  }

  if (weights && variant === 'standard') {
    score += evaluateCharacterBias(chess, weights);
  }

  if (!skipCheckEval) {
    try {
      if (chess.isCheck()) {
        score += chess.turn() === 'w' ? -28 : 28;
      }
    } catch {
      // Ignore on custom positions
    }
  }

  return variant === 'antichess' ? -score : score;
}

function orderMoves(moves: Move[], personality: BotPersonality, weights?: PlaystyleWeights): Move[] {
  return [...moves].sort((a, b) => {
    const scoreMove = (m: Move) => {
      let s = 0;
      if (m.captured) {
        s += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
      }
      if (m.promotion) s += PIECE_VALUES[m.promotion];
      if (m.san.includes('+')) s += (weights?.kingAttack ?? 0) > 15 || personality === 'aggressive' ? 120 : 60;
      if (m.san === 'O-O' || m.san === 'O-O-O') s += (weights?.arkFortress ?? 6) > 12 ? 75 : 45;
      return s;
    };
    return scoreMove(b) - scoreMove(a);
  });
}

function quiesce(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  qDepth: number,
  deadline: number,
  personality: BotPersonality,
  variant: VariantType,
  weights?: PlaystyleWeights,
): number {
  const standPat = evaluateStatic(chess, personality, variant, weights);
  if (qDepth <= 0 || Date.now() > deadline) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = orderMoves(
      chess.moves({verbose: true}).filter((m) => m.captured || m.promotion),
      personality,
      weights,
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiesce(chess, alpha, beta, false, qDepth - 1, deadline, personality, variant, weights);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const captures = orderMoves(
      chess.moves({verbose: true}).filter((m) => m.captured || m.promotion),
      personality,
      weights,
    );
    for (const move of captures) {
      chess.move(move);
      const score = quiesce(chess, alpha, beta, true, qDepth - 1, deadline, personality, variant, weights);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  deadline: number,
  personality: BotPersonality,
  variant: VariantType,
  weights?: PlaystyleWeights,
): number {
  try {
    if (chess.isGameOver()) {
      if (chess.isCheckmate()) {
        // Prefer faster mates
        return chess.turn() === 'w' ? -90000 - depth * 100 : 90000 + depth * 100;
      }
      return 0;
    }
  } catch {
    return evaluateStatic(chess, personality, variant, weights);
  }

  if (depth <= 0 || Date.now() > deadline) {
    return quiesce(chess, alpha, beta, maximizing, 2, deadline, personality, variant, weights);
  }

  const moves = orderMoves(chess.moves({verbose: true}), personality, weights);

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphaBeta(chess, depth - 1, alpha, beta, false, deadline, personality, variant, weights);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphaBeta(chess, depth - 1, alpha, beta, true, deadline, personality, variant, weights);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export interface EngineMoveResult {
  move: Move;
  evalCp: number;
  source: 'book' | 'search' | 'external';
}

export async function getEngineMove(
  fen: string,
  elo: number | 'Infinity',
  personality: BotPersonality = 'engine',
  options?: {variant?: VariantType; skipBook?: boolean; botId?: string},
): Promise<EngineMoveResult | null> {
  const variant = options?.variant ?? 'standard';
  const botId = options?.botId;
  const weights = botId && variant === 'standard' ? getPlaystyleWeights(botId, personality) : undefined;
  const chess = new Chess(fen, {skipValidation: variant === 'horde' || variant === 'chess960'});
  const legalMoves = chess.moves({verbose: true});
  if (legalMoves.length === 0) return null;

  // Hook for external Stockfish.js WASM adapter
  if (externalEngine && (elo === 'Infinity' || elo >= 2400)) {
    const uci = await externalEngine.getBestMove(fen, elo);
    if (uci) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? (uci[4] as PieceSymbol) : undefined;
      const found = legalMoves.find(
        (m) => m.from === from && m.to === to && (!promotion || m.promotion === promotion),
      );
      if (found) {
        return {
          move: found,
          evalCp: evaluateStatic(chess, personality, variant, weights),
          source: 'external',
        };
      }
    }
  }

  // Character-specific opening book first, then general opening book
  const numericElo = elo === 'Infinity' ? 4000 : elo;
  if (!options?.skipBook && variant === 'standard' && numericElo >= 650) {
    const charBookMove = getCharacterBookMove(chess, botId);
    if (charBookMove && Math.random() < 0.92) {
      return {
        move: charBookMove,
        evalCp: 20,
        source: 'book',
      };
    }
    if (numericElo >= 900) {
      const key = fen.split(' ').slice(0, 2).join(' ');
      const bookSans = OPENING_BOOK[key];
      if (bookSans && bookSans.length > 0 && Math.random() < 0.85) {
        const candidateSan = bookSans[Math.floor(Math.random() * bookSans.length)];
        const found = legalMoves.find((m) => m.san === candidateSan);
        if (found) {
          return {
            move: found,
            evalCp: 20,
            source: 'book',
          };
        }
      }
    }
  }

  // Yield briefly so React UI paints smoothly before search
  await new Promise((r) => setTimeout(r, 16));

  // Ultra-low Elo (1-350): calibrated authentic beginner behavior
  if (numericElo <= 350) {
    const maximizing = chess.turn() === 'w';
    if (numericElo <= 25) {
      // 1-25 Elo ("Sleepy Sprout", "Wandering Pip", "Goofy Barnaby", "Bumbling Benny"):
      // Actively prefers quiet/non-mating or weaker 1-ply moves 80% of the time so beginners can practice safely.
      const nonMateMoves = legalMoves.filter((m) => !m.san.includes('#'));
      const pool = nonMateMoves.length > 0 ? nonMateMoves : legalMoves;
      if (Math.random() < 0.8) {
        const scored = pool.map((m) => {
          chess.move(m);
          const ev = evaluateStatic(chess, personality, variant);
          chess.undo();
          return {move: m, ev};
        });
        scored.sort((a, b) => (maximizing ? a.ev - b.ev : b.ev - a.ev));
        const bottomSlice = scored.slice(0, Math.max(1, Math.ceil(scored.length * 0.45)));
        const pick = bottomSlice[Math.floor(Math.random() * bottomSlice.length)].move;
        return {
          move: pick,
          evalCp: evaluateStatic(chess, personality, variant),
          source: 'search',
        };
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return {
        move: pick,
        evalCp: evaluateStatic(chess, personality, variant),
        source: 'search',
      };
    }

    if (numericElo <= 90) {
      // ~50 Elo: Purely wandering random moves (avoids accidental captures most of the time)
      const quietMoves = legalMoves.filter((m) => !m.captured && !m.san.includes('#'));
      const pool = quietMoves.length > 0 && Math.random() < 0.72 ? quietMoves : legalMoves;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return {
        move: pick,
        evalCp: evaluateStatic(chess, personality, variant),
        source: 'search',
      };
    }

    if (numericElo <= 180) {
      // ~100-150 Elo: Random legal moves, occasionally spotting an obvious capture (~25%)
      const captures = legalMoves.filter((m) => m.captured);
      if (captures.length > 0 && Math.random() < 0.25) {
        const pick = captures[Math.floor(Math.random() * captures.length)];
        return {
          move: pick,
          evalCp: evaluateStatic(chess, personality, variant),
          source: 'search',
        };
      }
      const pick = legalMoves[Math.floor(Math.random() * legalMoves.length)];
      return {
        move: pick,
        evalCp: evaluateStatic(chess, personality, variant),
        source: 'search',
      };
    }

    // ~200-350 Elo: Spots obvious captures/checks ~45% of the time, otherwise random
    const tactical = legalMoves.filter((m) => m.captured || m.san.includes('+'));
    if (tactical.length > 0 && Math.random() < 0.45) {
      const pick = tactical[Math.floor(Math.random() * tactical.length)];
      return {
        move: pick,
        evalCp: evaluateStatic(chess, personality, variant),
        source: 'search',
      };
    }
    const pick = legalMoves[Math.floor(Math.random() * legalMoves.length)];
    return {
      move: pick,
      evalCp: evaluateStatic(chess, personality, variant),
      source: 'search',
    };
  }

  const maximizing = chess.turn() === 'w';
  let depth = 2;
  let timeBudgetMs = 160;
  let noiseCp = 0;

  if (elo === 'Infinity' || numericElo >= 2900) {
    depth = 3;
    timeBudgetMs = 420;
    noiseCp = 0;
  } else if (numericElo >= 2000) {
    depth = 3;
    timeBudgetMs = 280;
    noiseCp = 12;
  } else if (numericElo >= 1300) {
    depth = 2;
    timeBudgetMs = 160;
    noiseCp = 55;
  } else if (numericElo >= 750) {
    depth = 2;
    timeBudgetMs = 100;
    noiseCp = 140;
  } else {
    depth = 1;
    timeBudgetMs = 60;
    noiseCp = 260;
  }

  if (personality === 'chaotic') {
    noiseCp = Math.max(noiseCp, 85);
  }

  const deadline = Date.now() + timeBudgetMs;
  const ordered = orderMoves(legalMoves, personality, weights);

  const scoredMoves: Array<{move: Move; score: number}> = [];

  for (const move of ordered) {
    chess.move(move);
    const rawEval = alphaBeta(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      !maximizing,
      deadline,
      personality,
      variant,
      weights,
    );
    chess.undo();

    const jitter = noiseCp > 0 ? (Math.random() - 0.5) * 2 * noiseCp : 0;
    scoredMoves.push({
      move,
      score: rawEval + (maximizing ? jitter : -jitter),
    });

    if (Date.now() > deadline && scoredMoves.length >= 3) break;
  }

  scoredMoves.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
  const best = scoredMoves[0];

  return {
    move: best.move,
    evalCp: Math.round(best.score),
    source: 'search',
  };
}

export interface EnginePvLine {
  rank: number;
  evalCp: number;
  mateIn?: number;
  pvSan: string[];
  firstMoveUci: string;
}

export function getMultiPvAnalysis(
  fen: string,
  count = 3,
  depth = 2,
  variant: VariantType = 'standard',
): EnginePvLine[] {
  let chess: Chess;
  let legal: Move[];
  try {
    chess = new Chess(fen, {skipValidation: true});
    legal = chess.moves({verbose: true});
  } catch {
    return [];
  }
  if (legal.length === 0) return [];

  const maximizing = chess.turn() === 'w';
  const deadline = Date.now() + 260;
  const ordered = orderMoves(legal, 'engine');
  const results: Array<{move: Move; score: number; pv: string[]}> = [];

  for (const move of ordered) {
    try {
      chess.move(move);
      const score = alphaBeta(
        chess,
        depth - 1,
        -Infinity,
        Infinity,
        !maximizing,
        deadline,
        'engine',
        variant,
      );

      // Extract 2-ply greedy PV continuation for display
      const pv = [move.san];
      if (!chess.isGameOver()) {
        const replies = orderMoves(chess.moves({verbose: true}), 'engine').slice(0, 4);
        if (replies.length > 0) {
          let bestReply = replies[0];
          let bestReplyScore = maximizing ? Infinity : -Infinity;
          for (const r of replies) {
            chess.move(r);
            const s = evaluateStatic(chess, 'engine', variant);
            chess.undo();
            if ((maximizing && s < bestReplyScore) || (!maximizing && s > bestReplyScore)) {
              bestReplyScore = s;
              bestReply = r;
            }
          }
          pv.push(bestReply.san);
        }
      }

      chess.undo();
      results.push({move, score, pv});
    } catch {
      // Reset board position if a variant move/undo fails mid-search
      try {
        chess = new Chess(fen, {skipValidation: true});
      } catch {
        break;
      }
    }
    if (Date.now() > deadline && results.length >= count) break;
  }

  results.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  return results.slice(0, count).map((item, idx) => {
    const isMate = Math.abs(item.score) > 80000;
    const mateIn = isMate ? Math.max(1, Math.round((90500 - Math.abs(item.score)) / 100)) : undefined;
    return {
      rank: idx + 1,
      evalCp: Math.round(item.score),
      mateIn: mateIn ? (item.score > 0 ? mateIn : -mateIn) : undefined,
      pvSan: item.pv,
      firstMoveUci: `${item.move.from}${item.move.to}${item.move.promotion ?? ''}`,
    };
  });
}

export function classifyGameMoves(
  pgn: string,
  startingFen?: string,
): {
  moves: AnalyzedMove[];
  whiteAccuracy: number;
  blackAccuracy: number;
  startingFen?: string;
} {
  let sourceChess: Chess;
  try {
    sourceChess = new Chess(startingFen, {skipValidation: true});
  } catch {
    return {moves: [], whiteAccuracy: 0, blackAccuracy: 0, startingFen};
  }

  if (pgn.trim()) {
    try {
      sourceChess.loadPgn(pgn);
    } catch {
      return {moves: [], whiteAccuracy: 0, blackAccuracy: 0, startingFen};
    }
  }

  const headers = sourceChess.getHeaders?.() ?? {};
  const headerFen = typeof headers.FEN === 'string' && headers.FEN.trim() ? headers.FEN.trim() : undefined;
  const effectiveStartFen = startingFen || headerFen || undefined;

  const history = sourceChess.history({verbose: true});
  let replay: Chess;
  try {
    replay = new Chess(effectiveStartFen, {skipValidation: true});
  } catch {
    return {moves: [], whiteAccuracy: 0, blackAccuracy: 0, startingFen: effectiveStartFen};
  }
  const analyzed: AnalyzedMove[] = [];

  let whiteAccSum = 0;
  let whiteCount = 0;
  let blackAccSum = 0;
  let blackCount = 0;

  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    const fenBefore = replay.fen();
    const pvLines = getMultiPvAnalysis(fenBefore, 1, 2);
    const bestLine = pvLines[0];
    const evalBeforeCp = bestLine ? bestLine.evalCp : evaluateStatic(replay);
    const bestMoveSan = bestLine?.pvSan[0] ?? m.san;
    const bestMoveUci = bestLine?.firstMoveUci ?? `${m.from}${m.to}`;

    let moved = false;
    try {
      replay.move({from: m.from, to: m.to, promotion: m.promotion});
      moved = true;
    } catch {
      try {
        replay.move(m.san);
        moved = true;
      } catch {
        break;
      }
    }
    if (!moved) break;

    const fenAfter = replay.fen();
    const afterLine = getMultiPvAnalysis(fenAfter, 1, 1);
    const evalAfterCp = afterLine[0] ? afterLine[0].evalCp : evaluateStatic(replay);

    // Centipawn loss from the mover's perspective
    const rawDelta =
      m.color === 'w' ? evalBeforeCp - evalAfterCp : evalAfterCp - evalBeforeCp;
    const cpLoss = Math.max(0, Math.min(1200, Math.round(rawDelta)));

    let classification: MoveClassification = 'best';
    if (i < 4 && cpLoss <= 25) {
      classification = 'book';
    } else if (m.san === bestMoveSan || cpLoss <= 15) {
      // Reward non-obvious sacrifices that maintain or gain advantage as brilliant/great
      if (m.captured === undefined && m.san.includes('+') && cpLoss === 0 && i > 6) {
        classification = 'great';
      } else {
        classification = 'best';
      }
    } else if (cpLoss <= 55) {
      classification = 'inaccuracy';
    } else if (cpLoss <= 145) {
      classification = 'mistake';
    } else {
      classification = 'blunder';
    }

    // Standard Lichess-style accuracy curve per move
    const moveAcc = Math.max(10, Math.min(100, Math.round(103.16 * Math.exp(-0.0042 * cpLoss))));
    if (m.color === 'w') {
      whiteAccSum += moveAcc;
      whiteCount++;
    } else {
      blackAccSum += moveAcc;
      blackCount++;
    }

    analyzed.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: m.color,
      san: m.san,
      from: m.from,
      to: m.to,
      fenBefore,
      fenAfter,
      evalBeforeCp,
      evalAfterCp,
      cpLoss,
      bestMoveSan,
      bestMoveUci,
      classification,
    });
  }

  return {
    moves: analyzed,
    whiteAccuracy: whiteCount > 0 ? Math.round(whiteAccSum / whiteCount) : 100,
    blackAccuracy: blackCount > 0 ? Math.round(blackAccSum / blackCount) : 100,
    startingFen: effectiveStartFen,
  };
}

export function formatEvalDisplay(evalCp: number, mateIn?: number): string {
  if (mateIn !== undefined) {
    return `${mateIn > 0 ? '+' : '-'}M${Math.abs(mateIn)}`;
  }
  if (Math.abs(evalCp) > 80000) {
    return evalCp > 0 ? '+M1' : '-M1';
  }
  const pawns = evalCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}
