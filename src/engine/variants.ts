import {Chess, type Color, type Move, type PieceSymbol, type Square} from 'chess.js';
import type {BotPersonality, VariantType} from '../types/chess';

export const KOTH_HILL_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);

export const HORDE_START_FEN =
  'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1';

export const RACING_KINGS_START_FEN =
  '8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w - - 0 1';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

export interface VariantCatalogItem {
  id: VariantType;
  name: string;
  tagline: string;
  desc: string;
}

export const VARIANT_CATALOG: VariantCatalogItem[] = [
  {
    id: 'standard',
    name: 'Standard Chess',
    tagline: 'Classical FIDE rules',
    desc: 'Traditional tournament rules with castling, en passant, and checkmate.',
  },
  {
    id: 'chess960',
    name: 'Chess960 (Fischer Random)',
    tagline: '960 random back ranks',
    desc: 'Randomized back-rank starting setup among 960 legal permutations.',
  },
  {
    id: 'koth',
    name: 'King of the Hill',
    tagline: 'Reach the center d4-e5',
    desc: 'Bring your King safely to d4, e4, d5, or e5—or deliver checkmate—to win.',
  },
  {
    id: 'three-check',
    name: 'Three-Check',
    tagline: '3 checks = instant win',
    desc: 'Deliver 3 checks to your opponent’s King to win immediately.',
  },
  {
    id: 'atomic',
    name: 'Atomic Chess',
    tagline: '3×3 capture explosions',
    desc: 'Every capture explodes a 3×3 blast destroying all non-pawns (even adjacent kings). Blow up the enemy King to win!',
  },
  {
    id: 'antichess',
    name: 'Antichess (Giveaway)',
    tagline: 'Lose all pieces to win',
    desc: 'Captures are mandatory! Kings have no royalty and can be captured. First player with 0 pieces or stalemate wins.',
  },
  {
    id: 'crazyhouse',
    name: 'Crazyhouse (Revival)',
    tagline: 'Drop captured pieces back',
    desc: 'Captured pieces flip color into your reserve pocket and can be dropped onto empty squares on your turn.',
  },
  {
    id: 'racing-kings',
    name: 'Racing Kings',
    tagline: 'First King to rank 8 wins',
    desc: 'Both armies start on ranks 1–2. Checks are forbidden; race your King to the 8th rank first!',
  },
  {
    id: 'horde',
    name: 'Horde Chess',
    tagline: '36 Pawns vs Full Army',
    desc: 'White leads 36 pawns against Black’s standard army. White checkmates; Black captures every White piece.',
  },
  {
    id: 'fog-of-war',
    name: 'Fog of War (Dark Chess)',
    tagline: 'Hidden unseen squares',
    desc: 'You only see squares your pieces occupy or can move to. Capture the enemy King directly to win.',
  },
  {
    id: 'duck',
    name: 'Duck Chess',
    tagline: 'Move piece, then place Duck',
    desc: 'After each move, place the golden Duck on any empty square to block movement. Capture the enemy King to win!',
  },
  {
    id: 'marseillais',
    name: 'Double Move (Marseillais)',
    tagline: '2 moves per turn',
    desc: 'White opens with 1 move; then each player makes 2 consecutive moves per turn (turn ends immediately on check).',
  },
];

export interface VariantState {
  variant: VariantType;
  checksWhite: number;
  checksBlack: number;
  chess960Id?: number;
  // Crazyhouse reserve pockets & promoted pawn tracking
  pocket: {w: PieceSymbol[]; b: PieceSymbol[]};
  promotedSquares: string[];
  // Duck Chess
  duckSquare: Square | null;
  awaitingDuckPlacement: boolean;
  // Marseillais double-move
  movesLeftInTurn: number;
  firstTurnDone: boolean;
  // Racing Kings last-chance tie rule
  racingWhiteReachedRank8: boolean;
}

export interface VariantMove {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  san: string;
  piece: PieceSymbol;
  color: Color;
  captured?: PieceSymbol;
  castling?: 'k' | 'q';
  enPassant?: boolean;
}

export interface VariantOutcome {
  over: boolean;
  winner?: 'w' | 'b' | 'draw';
  reason?: string;
}

export function createInitialVariantState(variant: VariantType, chess960Id?: number): VariantState {
  return {
    variant,
    checksWhite: 0,
    checksBlack: 0,
    chess960Id,
    pocket: {w: [], b: []},
    promotedSquares: [],
    duckSquare: null,
    awaitingDuckPlacement: false,
    movesLeftInTurn: variant === 'marseillais' ? 1 : 1,
    firstTurnDone: false,
    racingWhiteReachedRank8: false,
  };
}

export function generateChess960BackRank(): {fen: string; id: number} {
  const rank = new Array<string>(8).fill('');
  const lightCols = [1, 3, 5, 7];
  const darkCols = [0, 2, 4, 6];
  rank[lightCols[Math.floor(Math.random() * lightCols.length)]] = 'b';
  rank[darkCols[Math.floor(Math.random() * darkCols.length)]] = 'b';

  const emptyCols = () => rank.map((p, idx) => (p === '' ? idx : -1)).filter((i) => i !== -1);

  let avail = emptyCols();
  rank[avail[Math.floor(Math.random() * avail.length)]] = 'q';

  avail = emptyCols();
  rank[avail[Math.floor(Math.random() * avail.length)]] = 'n';
  avail = emptyCols();
  rank[avail[Math.floor(Math.random() * avail.length)]] = 'n';

  avail = emptyCols();
  rank[avail[0]] = 'r';
  rank[avail[1]] = 'k';
  rank[avail[2]] = 'r';

  const blackBack = rank.join('');
  const whiteBack = blackBack.toUpperCase();
  const id = Math.floor(Math.random() * 960) + 1;
  const standardCastle =
    rank[4] === 'k' && rank[0] === 'r' && rank[7] === 'r' ? 'KQkq' : '-';

  return {
    fen: `${blackBack}/pppppppp/8/8/8/8/PPPPPPPP/${whiteBack} w ${standardCastle} - 0 1`,
    id,
  };
}

export function createVariantChess(variant: VariantType): {
  chess: Chess;
  state: VariantState;
  startingFen: string;
} {
  if (variant === 'horde') {
    const chess = new Chess(HORDE_START_FEN, {skipValidation: true});
    return {
      chess,
      state: createInitialVariantState(variant),
      startingFen: HORDE_START_FEN,
    };
  }
  if (variant === 'racing-kings') {
    const chess = new Chess(RACING_KINGS_START_FEN, {skipValidation: true});
    return {
      chess,
      state: createInitialVariantState(variant),
      startingFen: RACING_KINGS_START_FEN,
    };
  }
  if (variant === 'chess960') {
    const {fen, id} = generateChess960BackRank();
    const chess = new Chess(fen, {skipValidation: true});
    return {
      chess,
      state: createInitialVariantState(variant, id),
      startingFen: fen,
    };
  }
  const chess = new Chess();
  return {
    chess,
    state: createInitialVariantState(variant),
    startingFen: chess.fen(),
  };
}

// ============================================================================
// LOW-LEVEL PSEUDO-LEGAL & VARIANT RULE ENGINE (CRASH-SAFE FOR KINGLESS BOARDS)
// ============================================================================

function sqToCoords(sq: Square): {f: number; r: number} {
  return {
    f: FILES.indexOf(sq[0] as (typeof FILES)[number]),
    r: Number(sq[1]) - 1,
  };
}

function coordsToSq(f: number, r: number): Square | null {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${r + 1}` as Square;
}

function buildFenWithBoard(
  boardCopy: Chess,
  nextTurn: Color,
  castlingRights: string,
  epSquare: string,
  halfmove: number,
  fullmove: number,
): string {
  const placement = boardCopy.fen().split(' ')[0];
  return `${placement} ${nextTurn} ${castlingRights || '-'} ${epSquare || '-'} ${halfmove} ${fullmove}`;
}

export function isSquareAttackedCustom(
  chess: Chess,
  targetSq: Square,
  byColor: Color,
  duckSquare: Square | null = null,
): boolean {
  const {f: tf, r: tr} = sqToCoords(targetSq);

  // Pawn attacks
  const pawnFromRank = byColor === 'w' ? tr - 1 : tr + 1;
  for (const df of [-1, 1]) {
    const pSq = coordsToSq(tf + df, pawnFromRank);
    if (pSq && pSq !== duckSquare) {
      const p = chess.get(pSq);
      if (p && p.color === byColor && p.type === 'p') return true;
    }
  }

  // Knight attacks
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [df, dr] of knightDeltas) {
    const nSq = coordsToSq(tf + df, tr + dr);
    if (nSq && nSq !== duckSquare) {
      const p = chess.get(nSq);
      if (p && p.color === byColor && p.type === 'n') return true;
    }
  }

  // King attacks
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const kSq = coordsToSq(tf + df, tr + dr);
      if (kSq && kSq !== duckSquare) {
        const p = chess.get(kSq);
        if (p && p.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (R / Q)
  for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let cf = tf + df;
    let cr = tr + dr;
    while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
      const sq = coordsToSq(cf, cr)!;
      if (sq === duckSquare) break;
      const p = chess.get(sq);
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      cf += df;
      cr += dr;
    }
  }

  // Diagonal rays (B / Q)
  for (const [df, dr] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let cf = tf + df;
    let cr = tr + dr;
    while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
      const sq = coordsToSq(cf, cr)!;
      if (sq === duckSquare) break;
      const p = chess.get(sq);
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      cf += df;
      cr += dr;
    }
  }

  return false;
}

export function isKingInCheckCustom(
  chess: Chess,
  kingColor: Color,
  duckSquare: Square | null = null,
): boolean {
  const kings = chess.findPiece({type: 'k', color: kingColor});
  if (kings.length === 0) return false;
  return isSquareAttackedCustom(chess, kings[0], kingColor === 'w' ? 'b' : 'w', duckSquare);
}

function generatePseudoMoves(chess: Chess, state: VariantState): VariantMove[] {
  const {variant, duckSquare} = state;
  const turn = chess.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';
  const fenParts = chess.fen().split(' ');
  const castling = fenParts[2] ?? '-';
  const epSquare = fenParts[3] !== '-' ? (fenParts[3] as Square) : null;

  const allowKingCapture =
    variant === 'antichess' || variant === 'fog-of-war' || variant === 'duck';
  const allowCastling =
    variant !== 'antichess' && variant !== 'racing-kings' && variant !== 'horde';
  const promoChoices: PieceSymbol[] =
    variant === 'antichess' ? ['q', 'r', 'b', 'n', 'k'] : ['q', 'r', 'b', 'n'];

  const moves: VariantMove[] = [];
  const pieceMap: Array<{sq: Square; type: PieceSymbol}> = [];

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = coordsToSq(f, r)!;
      const p = chess.get(sq);
      if (p && p.color === turn) {
        pieceMap.push({sq, type: p.type});
      }
    }
  }

  const pushMove = (
    from: Square,
    to: Square,
    piece: PieceSymbol,
    captured?: PieceSymbol,
    promotion?: PieceSymbol,
    castlingSide?: 'k' | 'q',
    enPassant?: boolean,
  ) => {
    if (to === duckSquare) return;
    if (captured === 'k' && !allowKingCapture) return;
    if (variant === 'atomic' && piece === 'k' && captured) return; // Atomic: kings cannot capture

    const prefix =
      castlingSide === 'k'
        ? 'O-O'
        : castlingSide === 'q'
          ? 'O-O-O'
          : piece === 'p'
            ? captured
              ? `${from[0]}x${to}`
              : to
            : `${piece.toUpperCase()}${captured ? 'x' : ''}${to}`;
    const san = promotion ? `${prefix}=${promotion.toUpperCase()}` : prefix;

    moves.push({
      from,
      to,
      promotion,
      san,
      piece,
      color: turn,
      captured,
      castling: castlingSide,
      enPassant,
    });
  };

  for (const {sq, type} of pieceMap) {
    const {f, r} = sqToCoords(sq);

    if (type === 'p') {
      const dir = turn === 'w' ? 1 : -1;
      const startRank = turn === 'w' ? 1 : 6;
      const promoRank = turn === 'w' ? 7 : 0;

      const oneStep = coordsToSq(f, r + dir);
      if (oneStep && oneStep !== duckSquare && !chess.get(oneStep)) {
        if (r + dir === promoRank) {
          for (const pr of promoChoices) pushMove(sq, oneStep, 'p', undefined, pr);
        } else {
          pushMove(sq, oneStep, 'p');
          // 2-step advance from starting rank (including rank 1/2 for Horde pawns!)
          const hordeSecondRank = variant === 'horde' && turn === 'w' && r === 0;
          if (r === startRank || hordeSecondRank) {
            const twoStep = coordsToSq(f, r + 2 * dir);
            if (twoStep && twoStep !== duckSquare && !chess.get(twoStep)) {
              pushMove(sq, twoStep, 'p');
            }
          }
        }
      }

      // Captures & En Passant
      for (const df of [-1, 1]) {
        const capSq = coordsToSq(f + df, r + dir);
        if (!capSq || capSq === duckSquare) continue;
        const target = chess.get(capSq);
        if (target && target.color === opp) {
          if (r + dir === promoRank) {
            for (const pr of promoChoices) pushMove(sq, capSq, 'p', target.type, pr);
          } else {
            pushMove(sq, capSq, 'p', target.type);
          }
        } else if (epSquare && capSq === epSquare) {
          pushMove(sq, capSq, 'p', 'p', undefined, undefined, true);
        }
      }
      continue;
    }

    if (type === 'n') {
      for (const [df, dr] of [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ]) {
        const t = coordsToSq(f + df, r + dr);
        if (!t || t === duckSquare) continue;
        const occ = chess.get(t);
        if (!occ) pushMove(sq, t, 'n');
        else if (occ.color === opp) pushMove(sq, t, 'n', occ.type);
      }
      continue;
    }

    if (type === 'k') {
      for (let df = -1; df <= 1; df++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (df === 0 && dr === 0) continue;
          const t = coordsToSq(f + df, r + dr);
          if (!t || t === duckSquare) continue;
          const occ = chess.get(t);
          if (!occ) pushMove(sq, t, 'k');
          else if (occ.color === opp) pushMove(sq, t, 'k', occ.type);
        }
      }

      // Standard Castling if king is on e1/e8
      if (allowCastling && sq === (turn === 'w' ? 'e1' : 'e8')) {
        const rankStr = turn === 'w' ? '1' : '8';
        const kFlag = turn === 'w' ? 'K' : 'k';
        const qFlag = turn === 'w' ? 'Q' : 'q';

        if (castling.includes(kFlag)) {
          const fSq = `f${rankStr}` as Square;
          const gSq = `g${rankStr}` as Square;
          const rookSq = `h${rankStr}` as Square;
          const rPiece = chess.get(rookSq);
          if (
            rPiece?.type === 'r' &&
            rPiece.color === turn &&
            !chess.get(fSq) &&
            !chess.get(gSq) &&
            fSq !== duckSquare &&
            gSq !== duckSquare &&
            !isSquareAttackedCustom(chess, sq, opp, duckSquare) &&
            !isSquareAttackedCustom(chess, fSq, opp, duckSquare)
          ) {
            pushMove(sq, gSq, 'k', undefined, undefined, 'k');
          }
        }
        if (castling.includes(qFlag)) {
          const dSq = `d${rankStr}` as Square;
          const cSq = `c${rankStr}` as Square;
          const bSq = `b${rankStr}` as Square;
          const rookSq = `a${rankStr}` as Square;
          const rPiece = chess.get(rookSq);
          if (
            rPiece?.type === 'r' &&
            rPiece.color === turn &&
            !chess.get(dSq) &&
            !chess.get(cSq) &&
            !chess.get(bSq) &&
            dSq !== duckSquare &&
            cSq !== duckSquare &&
            !isSquareAttackedCustom(chess, sq, opp, duckSquare) &&
            !isSquareAttackedCustom(chess, dSq, opp, duckSquare)
          ) {
            pushMove(sq, cSq, 'k', undefined, undefined, 'q');
          }
        }
      }
      continue;
    }

    // Sliding pieces: b, r, q
    const dirs: Array<[number, number]> = [];
    if (type === 'b' || type === 'q') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    if (type === 'r' || type === 'q') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);

    for (const [df, dr] of dirs) {
      let cf = f + df;
      let cr = r + dr;
      while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
        const t = coordsToSq(cf, cr)!;
        if (t === duckSquare) break;
        const occ = chess.get(t);
        if (!occ) {
          pushMove(sq, t, type);
        } else {
          if (occ.color === opp) pushMove(sq, t, type, occ.type);
          break;
        }
        cf += df;
        cr += dr;
      }
    }
  }

  return moves;
}

function simulateBoardMove(
  chess: Chess,
  move: VariantMove,
  variant: VariantType,
): {nextChess: Chess; explodedSquares: Square[]; selfKingExploded: boolean; oppKingExploded: boolean} {
  const sim = new Chess(chess.fen(), {skipValidation: true});
  const fenParts = sim.fen().split(' ');
  const turn = sim.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';
  let castling = fenParts[2] === '-' ? '' : fenParts[2];
  let ep = '-';
  const halfmove = move.piece === 'p' || move.captured ? 0 : Number(fenParts[4] ?? '0') + 1;
  const fullmove = Number(fenParts[5] ?? '1') + (turn === 'b' ? 1 : 0);

  const moving = sim.get(move.from);
  sim.remove(move.from);

  if (move.enPassant) {
    const epTargetRank = turn === 'w' ? '5' : '4';
    sim.remove(`${move.to[0]}${epTargetRank}` as Square);
  }

  if (move.castling) {
    const rankStr = turn === 'w' ? '1' : '8';
    const rookFrom = (move.castling === 'k' ? `h${rankStr}` : `a${rankStr}`) as Square;
    const rookTo = (move.castling === 'k' ? `f${rankStr}` : `d${rankStr}`) as Square;
    const rook = sim.get(rookFrom);
    sim.remove(rookFrom);
    if (rook) sim.put(rook, rookTo);
  }

  const explodedSquares: Square[] = [];
  let selfKingExploded = false;
  let oppKingExploded = false;

  if (variant === 'atomic' && move.captured) {
    // 3x3 Explosion on move.to! Capturer & captured vanish + all adjacent non-pawns vanish!
    sim.remove(move.to);
    explodedSquares.push(move.to);
    const {f: tf, r: tr} = sqToCoords(move.to);
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const adj = coordsToSq(tf + df, tr + dr);
        if (!adj) continue;
        const adjPiece = sim.get(adj);
        if (adjPiece && adjPiece.type !== 'p') {
          if (adjPiece.type === 'k') {
            if (adjPiece.color === turn) selfKingExploded = true;
            else oppKingExploded = true;
          }
          sim.remove(adj);
          explodedSquares.push(adj);
        }
      }
    }
  } else if (moving) {
    sim.put({type: move.promotion ?? moving.type, color: turn}, move.to);
  }

  // En passant target square for 2-square pawn push
  if (move.piece === 'p') {
    const r1 = Number(move.from[1]);
    const r2 = Number(move.to[1]);
    if (Math.abs(r2 - r1) === 2) {
      ep = `${move.from[0]}${(r1 + r2) / 2}`;
    }
  }

  // Update castling flags cleanly
  if (move.piece === 'k') {
    castling = castling.replace(turn === 'w' ? /[KQ]/g : /[kq]/g, '');
  }
  if (move.from === 'a1' || move.to === 'a1') castling = castling.replace('Q', '');
  if (move.from === 'h1' || move.to === 'h1') castling = castling.replace('K', '');
  if (move.from === 'a8' || move.to === 'a8') castling = castling.replace('q', '');
  if (move.from === 'h8' || move.to === 'h8') castling = castling.replace('k', '');

  const nextFen = buildFenWithBoard(sim, opp, castling, ep, halfmove, fullmove);
  return {
    nextChess: new Chess(nextFen, {skipValidation: true}),
    explodedSquares,
    selfKingExploded,
    oppKingExploded,
  };
}

export function getVariantLegalMoves(
  chess: Chess,
  state: VariantState,
  fromSquare?: Square,
): VariantMove[] {
  const {variant, awaitingDuckPlacement, duckSquare} = state;
  if (awaitingDuckPlacement) return [];

  // Standard Chess960 / KOTH / Three-Check / Standard / Crazyhouse board moves can use standard legality checks
  if (
    variant === 'standard' ||
    variant === 'koth' ||
    variant === 'three-check' ||
    variant === 'chess960' ||
    variant === 'crazyhouse'
  ) {
    try {
      const ms = chess.moves({square: fromSquare, verbose: true}) as Move[];
      return ms.map((m) => ({
        from: m.from,
        to: m.to,
        promotion: m.promotion,
        san: m.san,
        piece: m.piece,
        color: m.color,
        captured: m.captured,
        castling: m.san === 'O-O' ? 'k' : m.san === 'O-O-O' ? 'q' : undefined,
        enPassant: m.flags.includes('e'),
      }));
    } catch {
      // Fallback below
    }
  }

  const turn = chess.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';
  let pseudo = generatePseudoMoves(chess, state);
  if (fromSquare) {
    pseudo = pseudo.filter((m) => m.from === fromSquare);
  }

  // Antichess: Mandatory Captures, No Check restrictions!
  if (variant === 'antichess') {
    const allPseudo = fromSquare ? generatePseudoMoves(chess, state) : pseudo;
    const anyCapture = allPseudo.some((m) => Boolean(m.captured));
    return anyCapture ? pseudo.filter((m) => Boolean(m.captured)) : pseudo;
  }

  // Fog of War & Duck Chess: Kings can stay in or walk into check (capture king directly!)
  if (variant === 'fog-of-war' || variant === 'duck') {
    return pseudo;
  }

  // Atomic: Cannot blow up own King; if enemy King isn't exploded, own King cannot be left in check (unless adjacent kings!)
  if (variant === 'atomic') {
    return pseudo.filter((m) => {
      const {nextChess, selfKingExploded, oppKingExploded} = simulateBoardMove(chess, m, 'atomic');
      if (selfKingExploded) return false;
      if (oppKingExploded) return true; // Exploding enemy king immediately wins!
      const myKings = nextChess.findPiece({type: 'k', color: turn});
      const oppKings = nextChess.findPiece({type: 'k', color: opp});
      if (myKings.length === 0) return false;
      // Adjacent kings don't attack each other fatally in Atomic because neither king can capture!
      if (oppKings.length > 0) {
        const c1 = sqToCoords(myKings[0]);
        const c2 = sqToCoords(oppKings[0]);
        if (Math.abs(c1.f - c2.f) <= 1 && Math.abs(c1.r - c2.r) <= 1) {
          // Check only non-king attackers
          return !isKingInCheckIgnoringEnemyKing(nextChess, turn);
        }
      }
      return !isKingInCheckCustom(nextChess, turn);
    });
  }

  // Racing Kings: Cannot leave own king in check AND CANNOT GIVE CHECK to opponent king!
  if (variant === 'racing-kings') {
    return pseudo.filter((m) => {
      const {nextChess} = simulateBoardMove(chess, m, 'racing-kings');
      if (isKingInCheckCustom(nextChess, turn)) return false;
      if (isKingInCheckCustom(nextChess, opp)) return false;
      return true;
    });
  }

  // Horde & Marseillais: Protect own king (if turn has a king)
  return pseudo.filter((m) => {
    const {nextChess} = simulateBoardMove(chess, m, variant);
    const myKings = nextChess.findPiece({type: 'k', color: turn});
    if (myKings.length === 0) return true; // White Horde has no king!
    return !isKingInCheckCustom(nextChess, turn, duckSquare);
  });
}

function isKingInCheckIgnoringEnemyKing(chess: Chess, kingColor: Color): boolean {
  const kings = chess.findPiece({type: 'k', color: kingColor});
  if (kings.length === 0) return false;
  const opp: Color = kingColor === 'w' ? 'b' : 'w';
  const oppKings = chess.findPiece({type: 'k', color: opp});
  if (oppKings.length === 0) return isKingInCheckCustom(chess, kingColor);

  const tmp = new Chess(chess.fen(), {skipValidation: true});
  tmp.remove(oppKings[0]);
  return isSquareAttackedCustom(tmp, kings[0], opp);
}

// ============================================================================
// CRAZYHOUSE POCKET DROPS
// ============================================================================

export function getCrazyhouseDropTargets(
  chess: Chess,
  state: VariantState,
  pieceType: PieceSymbol,
): Square[] {
  if (state.variant !== 'crazyhouse') return [];
  const turn = chess.turn();
  if (!state.pocket[turn].includes(pieceType)) return [];

  const targets: Square[] = [];
  for (let r = 0; r < 8; r++) {
    if (pieceType === 'p' && (r === 0 || r === 7)) continue;
    for (let f = 0; f < 8; f++) {
      const sq = coordsToSq(f, r)!;
      if (chess.get(sq)) continue;

      // Drop must not leave own king in check
      const sim = new Chess(chess.fen(), {skipValidation: true});
      sim.put({type: pieceType, color: turn}, sq);
      if (!isKingInCheckCustom(sim, turn)) {
        targets.push(sq);
      }
    }
  }
  return targets;
}

export function applyCrazyhouseDrop(
  chess: Chess,
  state: VariantState,
  pieceType: PieceSymbol,
  targetSquare: Square,
): {nextChess: Chess; nextState: VariantState; san: string} | null {
  const validTargets = getCrazyhouseDropTargets(chess, state, pieceType);
  if (!validTargets.includes(targetSquare)) return null;

  const turn = chess.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';
  const fenParts = chess.fen().split(' ');
  const sim = new Chess(chess.fen(), {skipValidation: true});
  sim.put({type: pieceType, color: turn}, targetSquare);
  const fullmove = Number(fenParts[5] ?? '1') + (turn === 'b' ? 1 : 0);
  const nextFen = buildFenWithBoard(sim, opp, fenParts[2] ?? '-', '-', Number(fenParts[4] ?? '0') + 1, fullmove);
  const nextChess = new Chess(nextFen, {skipValidation: true});

  const idx = state.pocket[turn].indexOf(pieceType);
  const updatedOwnPocket = [...state.pocket[turn]];
  if (idx >= 0) updatedOwnPocket.splice(idx, 1);

  const nextState: VariantState = {
    ...state,
    pocket: {
      ...state.pocket,
      [turn]: updatedOwnPocket,
    },
  };

  const prefix = pieceType === 'p' ? '' : pieceType.toUpperCase();
  const inCheck = isKingInCheckCustom(nextChess, opp);
  return {
    nextChess,
    nextState,
    san: `${prefix}@${targetSquare}${inCheck ? '+' : ''}`,
  };
}

// ============================================================================
// APPLY MOVE / DUCK PLACEMENT / FOG OF WAR MASK / OUTCOME CHECK
// ============================================================================

export function applyVariantMove(
  chess: Chess,
  state: VariantState,
  moveInput: {from: Square; to: Square; promotion?: PieceSymbol},
): {
  nextChess: Chess;
  nextState: VariantState;
  move: VariantMove;
  explodedSquares: Square[];
  isCheck: boolean;
} | null {
  if (state.awaitingDuckPlacement) return null;
  const legal = getVariantLegalMoves(chess, state, moveInput.from);
  const matched =
    legal.find(
      (m) =>
        m.to === moveInput.to &&
        (!moveInput.promotion || m.promotion === moveInput.promotion),
    ) ?? legal.find((m) => m.to === moveInput.to);

  if (!matched) return null;

  const turn = chess.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';
  let nextChess: Chess;
  let explodedSquares: Square[] = [];

  if (
    state.variant === 'standard' ||
    state.variant === 'koth' ||
    state.variant === 'three-check' ||
    state.variant === 'chess960' ||
    state.variant === 'crazyhouse'
  ) {
    const sim = new Chess(chess.fen(), {skipValidation: state.variant === 'chess960'});
    sim.move({from: matched.from, to: matched.to, promotion: matched.promotion});
    nextChess = sim;
  } else {
    const res = simulateBoardMove(chess, matched, state.variant);
    nextChess = res.nextChess;
    explodedSquares = res.explodedSquares;
  }

  let nextState: VariantState = {...state};

  // Three-Check tracking
  const gaveCheck =
    state.variant !== 'antichess' &&
    state.variant !== 'fog-of-war' &&
    state.variant !== 'duck' &&
    state.variant !== 'racing-kings' &&
    isKingInCheckCustom(nextChess, opp, state.duckSquare);

  if (state.variant === 'three-check' && gaveCheck) {
    nextState = {
      ...nextState,
      checksWhite: nextState.checksWhite + (turn === 'w' ? 1 : 0),
      checksBlack: nextState.checksBlack + (turn === 'b' ? 1 : 0),
    };
  }

  // Crazyhouse capture pocket tracking (demotes promoted pieces back to pawn!)
  if (state.variant === 'crazyhouse') {
    let nextPromoted = nextState.promotedSquares.filter((sq) => sq !== matched.from && sq !== matched.to);
    if (matched.promotion) {
      nextPromoted = [...nextPromoted, matched.to];
    }
    const nextPocket = {
      w: [...nextState.pocket.w],
      b: [...nextState.pocket.b],
    };
    if (matched.captured) {
      const wasPromoted = nextState.promotedSquares.includes(matched.to);
      const pocketPiece: PieceSymbol = wasPromoted ? 'p' : matched.captured;
      nextPocket[turn].push(pocketPiece);
    }
    nextState = {
      ...nextState,
      promotedSquares: nextPromoted,
      pocket: nextPocket,
    };
  }

  // Duck Chess: if enemy king wasn't captured, pause turn change until active player places Duck!
  if (state.variant === 'duck') {
    const oppKings = nextChess.findPiece({type: 'k', color: opp});
    if (oppKings.length > 0) {
      // Revert active turn temporarily so player who just moved places the Duck next
      const p = nextChess.fen().split(' ');
      p[1] = turn;
      nextChess = new Chess(p.join(' '), {skipValidation: true});
      nextState = {
        ...nextState,
        awaitingDuckPlacement: true,
      };
    }
  }

  // Marseillais Double Move: White moves once on turn 1; afterward 2 moves per turn unless check!
  if (state.variant === 'marseillais') {
    const oppHasMoves =
      getVariantLegalMoves(nextChess, {...nextState, movesLeftInTurn: 1}).length > 0;
    if (!state.firstTurnDone) {
      // White's first move completes turn 1 -> hand over 2 moves to Black
      nextState = {
        ...nextState,
        firstTurnDone: true,
        movesLeftInTurn: 2,
      };
    } else if (state.movesLeftInTurn > 1 && !gaveCheck && oppHasMoves) {
      // Check if side just moved still has moves if keeping turn
      const p = nextChess.fen().split(' ');
      p[1] = turn;
      const keepTurnChess = new Chess(p.join(' '), {skipValidation: true});
      const selfMore = getVariantLegalMoves(keepTurnChess, {
        ...nextState,
        movesLeftInTurn: 1,
      });
      if (selfMore.length > 0) {
        nextChess = keepTurnChess;
        nextState = {
          ...nextState,
          movesLeftInTurn: state.movesLeftInTurn - 1,
        };
      } else {
        nextState = {
          ...nextState,
          movesLeftInTurn: 2,
        };
      }
    } else {
      nextState = {
        ...nextState,
        movesLeftInTurn: 2,
      };
    }
  }

  // Racing Kings rank-8 tie tracking
  if (state.variant === 'racing-kings') {
    const wKings = nextChess.findPiece({type: 'k', color: 'w'});
    if (turn === 'w' && wKings[0]?.endsWith('8')) {
      nextState = {...nextState, racingWhiteReachedRank8: true};
    }
  }

  return {
    nextChess,
    nextState,
    move: matched,
    explodedSquares,
    isCheck: gaveCheck,
  };
}

export function applyDuckPlacement(
  chess: Chess,
  state: VariantState,
  targetSquare: Square,
): {nextChess: Chess; nextState: VariantState} | null {
  if (state.variant !== 'duck' || !state.awaitingDuckPlacement) return null;
  if (chess.get(targetSquare) || targetSquare === state.duckSquare) return null;

  const currentTurn = chess.turn();
  const nextTurn: Color = currentTurn === 'w' ? 'b' : 'w';
  const parts = chess.fen().split(' ');
  parts[1] = nextTurn;

  return {
    nextChess: new Chess(parts.join(' '), {skipValidation: true}),
    nextState: {
      ...state,
      duckSquare: targetSquare,
      awaitingDuckPlacement: false,
    },
  };
}

export function getFogVisibleSquares(chess: Chess, viewerColor: Color): Set<Square> {
  const visible = new Set<Square>();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = coordsToSq(f, r)!;
      const p = chess.get(sq);
      if (!p || p.color !== viewerColor) continue;
      visible.add(sq);

      if (p.type === 'p') {
        const dir = viewerColor === 'w' ? 1 : -1;
        const startRank = viewerColor === 'w' ? 1 : 6;
        const fwd1 = coordsToSq(f, r + dir);
        if (fwd1) {
          visible.add(fwd1);
          if (r === startRank && !chess.get(fwd1)) {
            const fwd2 = coordsToSq(f, r + 2 * dir);
            if (fwd2) visible.add(fwd2);
          }
        }
        for (const df of [-1, 1]) {
          const diag = coordsToSq(f + df, r + dir);
          if (diag) visible.add(diag);
        }
      } else if (p.type === 'n') {
        for (const [df, dr] of [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1],
        ]) {
          const t = coordsToSq(f + df, r + dr);
          if (t) visible.add(t);
        }
      } else if (p.type === 'k') {
        for (let df = -1; df <= 1; df++) {
          for (let dr = -1; dr <= 1; dr++) {
            const t = coordsToSq(f + df, r + dr);
            if (t) visible.add(t);
          }
        }
      } else {
        const dirs: Array<[number, number]> = [];
        if (p.type === 'b' || p.type === 'q') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
        if (p.type === 'r' || p.type === 'q') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
        for (const [df, dr] of dirs) {
          let cf = f + df;
          let cr = r + dr;
          while (cf >= 0 && cf <= 7 && cr >= 0 && cr <= 7) {
            const t = coordsToSq(cf, cr)!;
            visible.add(t);
            if (chess.get(t)) break;
            cf += df;
            cr += dr;
          }
        }
      }
    }
  }
  return visible;
}

export function evaluateVariantOutcome(
  chess: Chess,
  variantState: VariantState,
  lastMove?: {color: Color; piece: PieceSymbol; to: Square} | null,
): VariantOutcome {
  const {variant} = variantState;
  const whiteKings = chess.findPiece({type: 'k', color: 'w'});
  const blackKings = chess.findPiece({type: 'k', color: 'b'});

  // 1. Atomic / Duck / Fog of War King Destruction
  if (variant === 'atomic' || variant === 'duck' || variant === 'fog-of-war') {
    if (blackKings.length === 0) {
      return {
        over: true,
        winner: 'w',
        reason: variant === 'atomic' ? 'Black King was blown up!' : 'Black King was captured!',
      };
    }
    if (whiteKings.length === 0) {
      return {
        over: true,
        winner: 'b',
        reason: variant === 'atomic' ? 'White King was blown up!' : 'White King was captured!',
      };
    }
    if (variant === 'duck' && variantState.awaitingDuckPlacement) {
      return {over: false};
    }
  }

  // 2. Antichess: Lose all pieces OR Stalemate = WIN!
  if (variant === 'antichess') {
    let wCount = 0;
    let bCount = 0;
    for (const row of chess.board()) {
      for (const sq of row) {
        if (!sq) continue;
        if (sq.color === 'w') wCount++;
        else bCount++;
      }
    }
    if (wCount === 0) return {over: true, winner: 'w', reason: 'White lost all pieces!'};
    if (bCount === 0) return {over: true, winner: 'b', reason: 'Black lost all pieces!'};

    const legal = getVariantLegalMoves(chess, variantState);
    if (legal.length === 0) {
      const winner = chess.turn();
      return {
        over: true,
        winner,
        reason: `${winner === 'w' ? 'White' : 'Black'} has no moves left (Antichess win!)`,
      };
    }
    return {over: false};
  }

  // 3. Racing Kings: First to rank 8 (Black gets 1 reply turn if White reaches rank 8 first)
  if (variant === 'racing-kings') {
    const wOn8 = whiteKings[0]?.endsWith('8');
    const bOn8 = blackKings[0]?.endsWith('8');
    if (wOn8 && bOn8) {
      return {over: true, winner: 'draw', reason: 'Both Kings crossed rank 8 on the same turn'};
    }
    if (variantState.racingWhiteReachedRank8 && chess.turn() === 'w') {
      return {over: true, winner: 'w', reason: 'White King reached the 8th rank first!'};
    }
    if (bOn8 && !wOn8) {
      return {over: true, winner: 'b', reason: 'Black King reached the 8th rank first!'};
    }
    if (wOn8 && chess.turn() === 'b') {
      // Check if Black can immediately reach rank 8 on this single reply
      const blackReplies = getVariantLegalMoves(chess, variantState);
      const canTie = blackReplies.some((m) => m.piece === 'k' && m.to.endsWith('8'));
      if (!canTie) {
        return {over: true, winner: 'w', reason: 'White King reached the 8th rank first!'};
      }
    }
    const legal = getVariantLegalMoves(chess, variantState);
    if (legal.length === 0) {
      return {over: true, winner: 'draw', reason: 'Stalemate'};
    }
    return {over: false};
  }

  // 4. Horde: Black wins if White has 0 pieces left
  if (variant === 'horde') {
    let whiteCount = 0;
    for (const row of chess.board()) {
      for (const sq of row) {
        if (sq && sq.color === 'w') whiteCount++;
      }
    }
    if (whiteCount === 0) {
      return {
        over: true,
        winner: 'b',
        reason: 'All White Horde pieces were eliminated',
      };
    }
  }

  // 5. King of the Hill: King reaching d4, e4, d5, or e5 wins immediately
  if (variant === 'koth' && lastMove && lastMove.piece === 'k') {
    if (KOTH_HILL_SQUARES.has(lastMove.to)) {
      return {
        over: true,
        winner: lastMove.color,
        reason: `${lastMove.color === 'w' ? 'White' : 'Black'} reached the hill (${lastMove.to})`,
      };
    }
  }

  // 6. Three-Check: 3 checks wins immediately
  if (variant === 'three-check') {
    if (variantState.checksWhite >= 3) {
      return {over: true, winner: 'w', reason: 'White delivered 3 checks'};
    }
    if (variantState.checksBlack >= 3) {
      return {over: true, winner: 'b', reason: 'Black delivered 3 checks'};
    }
  }

  // 7. Crazyhouse: Check board moves AND drops before declaring mate/stalemate
  if (variant === 'crazyhouse') {
    const boardMoves = getVariantLegalMoves(chess, variantState);
    const turn = chess.turn();
    let hasDrop = false;
    for (const pt of Array.from(new Set(variantState.pocket[turn]))) {
      if (getCrazyhouseDropTargets(chess, variantState, pt).length > 0) {
        hasDrop = true;
        break;
      }
    }
    if (boardMoves.length === 0 && !hasDrop) {
      if (isKingInCheckCustom(chess, turn)) {
        return {over: true, winner: turn === 'w' ? 'b' : 'w', reason: 'Checkmate'};
      }
      return {over: true, winner: 'draw', reason: 'Stalemate'};
    }
    return {over: false};
  }

  // 8. General custom move/checkmate check (Atomic, Horde, Marseillais, Chess960, etc.)
  const legal = getVariantLegalMoves(chess, variantState);
  if (legal.length === 0) {
    const turn = chess.turn();
    if (isKingInCheckCustom(chess, turn, variantState.duckSquare)) {
      return {over: true, winner: turn === 'w' ? 'b' : 'w', reason: 'Checkmate'};
    }
    return {over: true, winner: 'draw', reason: 'Stalemate'};
  }

  if (variant !== 'horde' && variant !== 'atomic' && variant !== 'duck' && variant !== 'fog-of-war') {
    try {
      if (chess.isThreefoldRepetition()) {
        return {over: true, winner: 'draw', reason: 'Threefold repetition'};
      }
      if (chess.isDrawByFiftyMoves()) {
        return {over: true, winner: 'draw', reason: '50-move rule'};
      }
      if (chess.isInsufficientMaterial()) {
        return {over: true, winner: 'draw', reason: 'Insufficient material'};
      }
    } catch {
      // Ignore chess.js checks on non-standard kingless positions
    }
  }

  return {over: false};
}

// ============================================================================
// VARIANT-AWARE BOT MOVE SELECTOR
// ============================================================================

const VAL_MAP: Record<PieceSymbol, number> = {
  p: 100,
  n: 310,
  b: 330,
  r: 500,
  q: 900,
  k: 12000,
};

export function pickSmartVariantAction(
  chess: Chess,
  state: VariantState,
  _personality: BotPersonality = 'aggressive',
):
  | {kind: 'move'; move: VariantMove}
  | {kind: 'drop'; pieceType: PieceSymbol; target: Square}
  | {kind: 'duck'; target: Square}
  | null {
  const turn = chess.turn();
  const opp: Color = turn === 'w' ? 'b' : 'w';

  if (state.variant === 'duck' && state.awaitingDuckPlacement) {
    // Pick empty square adjacent to opponent's queen/king/rooks or central files to block them!
    const empties: Square[] = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = coordsToSq(f, r)!;
        if (!chess.get(sq) && sq !== state.duckSquare) empties.push(sq);
      }
    }
    if (empties.length === 0) return null;
    const oppKings = chess.findPiece({type: 'k', color: opp});
    const kCoord = oppKings[0] ? sqToCoords(oppKings[0]) : {f: 4, r: 0};
    empties.sort((a, b) => {
      const ca = sqToCoords(a);
      const cb = sqToCoords(b);
      const da = Math.abs(ca.f - kCoord.f) + Math.abs(ca.r - kCoord.r);
      const db = Math.abs(cb.f - kCoord.f) + Math.abs(cb.r - kCoord.r);
      return da - db;
    });
    const topSlice = empties.slice(0, Math.min(4, empties.length));
    return {kind: 'duck', target: topSlice[Math.floor(Math.random() * topSlice.length)]};
  }

  const legalMoves = getVariantLegalMoves(chess, state);

  // Crazyhouse: Consider drops if pocket has pieces
  if (state.variant === 'crazyhouse' && state.pocket[turn].length > 0 && Math.random() < 0.35) {
    const uniquePocket = Array.from(new Set(state.pocket[turn])).sort(
      (a, b) => VAL_MAP[b] - VAL_MAP[a],
    );
    for (const pt of uniquePocket) {
      const targets = getCrazyhouseDropTargets(chess, state, pt);
      if (targets.length > 0) {
        // Prefer drops giving check or near enemy king
        const oppKings = chess.findPiece({type: 'k', color: opp});
        const kCoord = oppKings[0] ? sqToCoords(oppKings[0]) : {f: 4, r: 7};
        targets.sort((a, b) => {
          const ca = sqToCoords(a);
          const cb = sqToCoords(b);
          return (
            Math.abs(ca.f - kCoord.f) +
            Math.abs(ca.r - kCoord.r) -
            (Math.abs(cb.f - kCoord.f) + Math.abs(cb.r - kCoord.r))
          );
        });
        return {kind: 'drop', pieceType: pt, target: targets[0]};
      }
    }
  }

  if (legalMoves.length === 0) return null;

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const m of legalMoves) {
    let score = (Math.random() - 0.5) * 18;
    const {nextChess, oppKingExploded} = simulateBoardMove(chess, m, state.variant);

    if (oppKingExploded) score += 90000;

    if (state.variant === 'antichess') {
      // Giveaway chess: favor losing high-value pieces or getting captured!
      if (m.captured) score -= VAL_MAP[m.piece] * 0.2;
      if (isSquareAttackedCustom(nextChess, m.to, opp)) {
        score += VAL_MAP[m.piece] * 1.4;
      }
      if (m.promotion) score -= 300; // Prefer promoting to pawn-weight / weak piece like k/n
    } else if (state.variant === 'racing-kings') {
      if (m.piece === 'k') {
        const {r} = sqToCoords(m.to);
        score += r * 140;
        if (r === 7) score += 80000;
      }
      if (m.captured) score += VAL_MAP[m.captured] * 0.5;
    } else {
      if (m.captured) score += VAL_MAP[m.captured] - VAL_MAP[m.piece] * 0.15;
      if (m.promotion) score += VAL_MAP[m.promotion];
      if (isKingInCheckCustom(nextChess, opp, state.duckSquare)) {
        score += state.variant === 'three-check' ? 650 : 120;
      }
      if (state.variant === 'koth' && m.piece === 'k') {
        if (KOTH_HILL_SQUARES.has(m.to)) score += 90000;
        const {f, r} = sqToCoords(m.to);
        score += (7 - (Math.abs(3.5 - f) + Math.abs(3.5 - r))) * 75;
      }
      if ((state.variant === 'fog-of-war' || state.variant === 'duck') && m.captured === 'k') {
        score += 95000;
      }
      // Avoid hanging pieces softly
      if (isSquareAttackedCustom(nextChess, m.to, opp, state.duckSquare) && !m.captured) {
        score -= VAL_MAP[m.piece] * 0.45;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }

  return {kind: 'move', move: bestMove};
}
