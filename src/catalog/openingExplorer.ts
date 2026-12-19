import {Chess} from 'chess.js';
import {GAMBIT_LIBRARY} from './gambits';
import type {GambitLine} from '../types/chess';

export type ExplorerDbSource = 'masters' | 'lichess' | 'local';

export interface ExplorerMoveStat {
  san: string;
  uci: string;
  eco?: string;
  openingName?: string;
  averageRating?: number;
  white: number;
  draws: number;
  black: number;
  total: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
}

export interface ExplorerTopGame {
  id: string;
  whiteName: string;
  whiteRating: number;
  blackName: string;
  blackRating: number;
  winner: 'white' | 'black' | 'draw';
  year?: number;
  month?: string;
}

export interface ExplorerSnapshot {
  source: ExplorerDbSource;
  live: boolean;
  fen: string;
  eco: string;
  openingName: string;
  white: number;
  draws: number;
  black: number;
  total: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
  moves: ExplorerMoveStat[];
  topGames: ExplorerTopGame[];
}

export interface EcoOpeningPreset {
  id: string;
  eco: string;
  volume: 'A' | 'B' | 'C' | 'D' | 'E';
  name: string;
  moves: string[];
  white: number;
  draws: number;
  black: number;
  description: string;
}

export const COMMON_ECO_OPENINGS: EcoOpeningPreset[] = [
  {
    id: 'eco-sicilian',
    eco: 'B20',
    volume: 'B',
    name: 'Sicilian Defense',
    moves: ['e4', 'c5'],
    white: 194269,
    draws: 273851,
    black: 159166,
    description: 'Sharpest fighting reply to 1.e4, contesting d4 asymmetrically.',
  },
  {
    id: 'eco-italian',
    eco: 'C50',
    volume: 'C',
    name: 'Italian Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    white: 22150,
    draws: 24800,
    black: 16420,
    description: 'Classical development aiming directly at the sensitive f7 square.',
  },
  {
    id: 'eco-ruy-lopez',
    eco: 'C60',
    volume: 'C',
    name: 'Ruy Lopez (Spanish)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    white: 62400,
    draws: 78150,
    black: 41080,
    description: 'Enduring strategic pressure on the defender of Black’s e5 pawn.',
  },
  {
    id: 'eco-french',
    eco: 'C00',
    volume: 'C',
    name: 'French Defense',
    moves: ['e4', 'e6'],
    white: 52340,
    draws: 64120,
    black: 39810,
    description: 'Resilient pawn chain inviting central counterplay with ...d5 and ...c5.',
  },
  {
    id: 'eco-caro-kann',
    eco: 'B10',
    volume: 'B',
    name: 'Caro-Kann Defense',
    moves: ['e4', 'c6'],
    white: 34820,
    draws: 44110,
    black: 25690,
    description: 'Rock-solid structure supporting ...d5 without trapping the light bishop.',
  },
  {
    id: 'eco-queens-gambit',
    eco: 'D06',
    volume: 'D',
    name: "Queen's Gambit",
    moves: ['d4', 'd5', 'c4'],
    white: 74200,
    draws: 91500,
    black: 42300,
    description: 'Offers the c-pawn to fight for full central supremacy.',
  },
  {
    id: 'eco-london',
    eco: 'D02',
    volume: 'D',
    name: 'London System',
    moves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    white: 14120,
    draws: 16240,
    black: 9480,
    description: 'Universal setup developing the dark-squared bishop cleanly outside the chain.',
  },
  {
    id: 'eco-kid',
    eco: 'E60',
    volume: 'E',
    name: "King's Indian Defense",
    moves: ['d4', 'Nf6', 'c4', 'g6'],
    white: 48600,
    draws: 52400,
    black: 36100,
    description: 'Hypermodern fianchetto counterattack targeting White’s castled king.',
  },
  {
    id: 'eco-nimzo',
    eco: 'E20',
    volume: 'E',
    name: 'Nimzo-Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    white: 28910,
    draws: 39200,
    black: 21450,
    description: 'Pins the c3 knight to battle dynamically for the central e4 square.',
  },
  {
    id: 'eco-english',
    eco: 'A10',
    volume: 'A',
    name: 'English Opening',
    moves: ['c4'],
    white: 51800,
    draws: 67200,
    black: 36900,
    description: 'Flexible flank opening fighting for d5 from afar with rich transpositions.',
  },
  {
    id: 'eco-reti',
    eco: 'A04',
    volume: 'A',
    name: 'Réti Opening',
    moves: ['Nf3'],
    white: 64200,
    draws: 82400,
    black: 44100,
    description: 'Fluid knight development keeping central pawn tension wide open.',
  },
  {
    id: 'eco-slav',
    eco: 'D10',
    volume: 'D',
    name: 'Slav Defense',
    moves: ['d4', 'd5', 'c4', 'c6'],
    white: 29400,
    draws: 40800,
    black: 19650,
    description: 'Defends d5 solidly while preserving the light-squared bishop’s diagonal.',
  },
  {
    id: 'eco-petroff',
    eco: 'C42',
    volume: 'C',
    name: 'Petroff Defense',
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
    white: 21300,
    draws: 34200,
    black: 14120,
    description: 'Counter-attacks e4 immediately in one of chess’s most trusted defenses.',
  },
  {
    id: 'eco-scotch',
    eco: 'C45',
    volume: 'C',
    name: 'Scotch Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    white: 15840,
    draws: 17910,
    black: 11260,
    description: 'Breaks open the center early for quick piece play and open lines.',
  },
  {
    id: 'eco-scandinavian',
    eco: 'B01',
    volume: 'B',
    name: 'Scandinavian Defense',
    moves: ['e4', 'd5'],
    white: 14800,
    draws: 13200,
    black: 9850,
    description: 'Direct central challenge on move one leading to active queen play.',
  },
  {
    id: 'eco-grunfeld',
    eco: 'D80',
    volume: 'D',
    name: 'Grünfeld Defense',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'],
    white: 19200,
    draws: 26800,
    black: 14500,
    description: 'Invites a big white pawn center then attacks it relentlessly with pieces.',
  },
  {
    id: 'eco-catalan',
    eco: 'E01',
    volume: 'E',
    name: 'Catalan Opening',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'],
    white: 16450,
    draws: 21900,
    black: 9240,
    description: 'Pairs the Queen’s Gambit with a razor-sharp long-diagonal bishop.',
  },
  {
    id: 'eco-dutch',
    eco: 'A80',
    volume: 'A',
    name: 'Dutch Defense',
    moves: ['d4', 'f5'],
    white: 11600,
    draws: 10900,
    black: 8250,
    description: 'Ambitious flank counter aiming to clamp down on e4 and launch kingside play.',
  },
];

function pctTriple(w: number, d: number, b: number): {
  total: number;
  whitePct: number;
  drawPct: number;
  blackPct: number;
} {
  const total = w + d + b;
  if (total <= 0) return {total: 0, whitePct: 34, drawPct: 33, blackPct: 33};
  const whitePct = Math.round((w / total) * 100);
  const drawPct = Math.round((d / total) * 100);
  const blackPct = Math.max(0, 100 - whitePct - drawPct);
  return {total, whitePct, drawPct, blackPct};
}

interface TreeNode {
  eco: string;
  openingName: string;
  moves: Map<
    string,
    {
      san: string;
      uci: string;
      eco: string;
      openingName: string;
      white: number;
      draws: number;
      black: number;
      avgRating: number;
    }
  >;
}

let cachedLocalTree: Map<string, TreeNode> | null = null;

function fenKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

function getLocalTree(extraLines: GambitLine[] = []): Map<string, TreeNode> {
  if (extraLines.length === 0 && cachedLocalTree) return cachedLocalTree;

  const tree = new Map<string, TreeNode>();

  const seedSequence = (
    sanMoves: string[],
    eco: string,
    openingName: string,
    w: number,
    d: number,
    b: number,
    avgRating: number,
  ) => {
    const chess = new Chess();
    for (let i = 0; i < sanMoves.length; i++) {
      const key = fenKey(chess.fen());
      let node = tree.get(key);
      if (!node) {
        node = {
          eco: i === 0 ? 'A00' : eco,
          openingName: i === 0 ? 'Starting Position' : openingName,
          moves: new Map(),
        };
        tree.set(key, node);
      }
      const san = sanMoves[i];
      let mv;
      try {
        mv = chess.move(san);
      } catch {
        break;
      }
      if (!mv) break;
      const uci = `${mv.from}${mv.to}${mv.promotion ?? ''}`;
      const existing = node.moves.get(mv.san);
      if (existing) {
        existing.white += w;
        existing.draws += d;
        existing.black += b;
        existing.avgRating = Math.round((existing.avgRating + avgRating) / 2);
      } else {
        node.moves.set(mv.san, {
          san: mv.san,
          uci,
          eco,
          openingName,
          white: w,
          draws: d,
          black: b,
          avgRating,
        });
      }
      // Stamp child node ECO label if not yet assigned
      const childKey = fenKey(chess.fen());
      if (!tree.has(childKey)) {
        tree.set(childKey, {eco, openingName, moves: new Map()});
      }
    }
  };

  for (const preset of COMMON_ECO_OPENINGS) {
    seedSequence(
      preset.moves,
      preset.eco,
      preset.name,
      preset.white,
      preset.draws,
      preset.black,
      2410,
    );
  }

  for (const line of [...GAMBIT_LIBRARY, ...extraLines]) {
    const w = line.side === 'w' ? (line.style === 'aggressive' ? 4200 : 3600) : 2900;
    const d = line.style === 'solid' ? 4100 : 2100;
    const b = line.side === 'b' ? (line.style === 'aggressive' ? 3700 : 3100) : 2400;
    seedSequence(
      line.moves.map((m) => m.san),
      line.eco,
      line.name,
      w,
      d,
      b,
      2260,
    );
  }

  if (extraLines.length === 0) cachedLocalTree = tree;
  return tree;
}

export function buildLocalExplorerSnapshot(
  fen: string,
  extraLines: GambitLine[] = [],
  sourceLabel: ExplorerDbSource = 'local',
): ExplorerSnapshot {
  const tree = getLocalTree(extraLines);
  const node = tree.get(fenKey(fen));
  if (!node) {
    return {
      source: sourceLabel,
      live: false,
      fen,
      eco: '—',
      openingName: 'Custom / Out-of-Book Position',
      white: 0,
      draws: 0,
      black: 0,
      total: 0,
      whitePct: 34,
      drawPct: 33,
      blackPct: 33,
      moves: [],
      topGames: [],
    };
  }

  let totalW = 0;
  let totalD = 0;
  let totalB = 0;
  const moves: ExplorerMoveStat[] = Array.from(node.moves.values())
    .map((m) => {
      totalW += m.white;
      totalD += m.draws;
      totalB += m.black;
      const pcts = pctTriple(m.white, m.draws, m.black);
      return {
        san: m.san,
        uci: m.uci,
        eco: m.eco,
        openingName: m.openingName,
        averageRating: m.avgRating,
        white: m.white,
        draws: m.draws,
        black: m.black,
        ...pcts,
      };
    })
    .sort((a, b) => b.total - a.total);

  const agg = pctTriple(totalW, totalD, totalB);
  return {
    source: sourceLabel,
    live: false,
    fen,
    eco: node.eco,
    openingName: node.openingName,
    white: totalW,
    draws: totalD,
    black: totalB,
    ...agg,
    moves,
    topGames: [],
  };
}

interface RawLichessExplorerResponse {
  white?: number;
  draws?: number;
  black?: number;
  opening?: {eco?: string; name?: string} | null;
  moves?: Array<{
    uci?: string;
    san?: string;
    averageRating?: number;
    white?: number;
    draws?: number;
    black?: number;
    opening?: {eco?: string; name?: string} | null;
  }>;
  topGames?: Array<{
    id?: string;
    winner?: 'white' | 'black' | null;
    white?: {name?: string; rating?: number};
    black?: {name?: string; rating?: number};
    year?: number;
    month?: string;
  }>;
}

export async function fetchOpeningExplorer(
  fen: string,
  db: ExplorerDbSource,
  extraLines: GambitLine[] = [],
): Promise<ExplorerSnapshot> {
  if (db === 'local') {
    return buildLocalExplorerSnapshot(fen, extraLines, 'local');
  }

  try {
    const res = await fetch(
      `/api/openings/explorer?db=${encodeURIComponent(db)}&fen=${encodeURIComponent(fen)}`,
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as RawLichessExplorerResponse;

    const w = Number(data.white ?? 0);
    const d = Number(data.draws ?? 0);
    const b = Number(data.black ?? 0);
    const agg = pctTriple(w, d, b);

    const localFallback = buildLocalExplorerSnapshot(fen, extraLines, 'local');

    const moves: ExplorerMoveStat[] = (data.moves ?? []).map((m) => {
      const mw = Number(m.white ?? 0);
      const md = Number(m.draws ?? 0);
      const mb = Number(m.black ?? 0);
      const mp = pctTriple(mw, md, mb);
      return {
        san: String(m.san ?? ''),
        uci: String(m.uci ?? ''),
        eco: m.opening?.eco,
        openingName: m.opening?.name,
        averageRating: m.averageRating,
        white: mw,
        draws: md,
        black: mb,
        ...mp,
      };
    });

    const topGames: ExplorerTopGame[] = (data.topGames ?? []).slice(0, 6).map((g, i) => ({
      id: String(g.id ?? `tg-${i}`),
      whiteName: String(g.white?.name ?? 'White'),
      whiteRating: Number(g.white?.rating ?? 0),
      blackName: String(g.black?.name ?? 'Black'),
      blackRating: Number(g.black?.rating ?? 0),
      winner: g.winner === 'white' ? 'white' : g.winner === 'black' ? 'black' : 'draw',
      year: g.year,
      month: g.month,
    }));

    return {
      source: db,
      live: true,
      fen,
      eco: data.opening?.eco ?? localFallback.eco,
      openingName: data.opening?.name ?? localFallback.openingName,
      white: w,
      draws: d,
      black: b,
      ...agg,
      moves,
      topGames,
    };
  } catch {
    return buildLocalExplorerSnapshot(fen, extraLines, 'local');
  }
}

export function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return String(n);
}
