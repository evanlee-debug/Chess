import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {Chess, type Color, type Move, type PieceSymbol, type Square} from 'chess.js';
import {BookOpen, Crown, PenTool, RotateCcw, Sparkles, Star, Trash2, X} from 'lucide-react';
import type {
  BoardArrow,
  BoardThemeId,
  ChessSettings,
  EditFxPresetId,
  HighlightColor,
  MoveClassification,
} from '../types/chess';
import {formatEvalDisplay} from '../engine/chessEngine';
import {describeChessMove} from '../utils/hintPolicy';
import {playEditFxSound} from '../utils/editFxAudio';
import {playChessSound} from '../utils/sound';
import {PieceSvg} from './PieceSvg';

export interface BoardThemeColors {
  label: string;
  light: string;
  dark: string;
  coordLight: string;
  coordDark: string;
  lastMove: string;
}

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeColors> = {
  'obsidian-gold': {
    label: 'Obsidian & Gold',
    light: '#3A3D45',
    dark: '#1E2026',
    coordLight: '#D4A135',
    coordDark: '#D4A135',
    lastMove: 'rgba(212, 161, 53, 0.36)',
  },
  'heavenly-gold': {
    label: 'Heavenly Gold & Pearl',
    light: '#FAF7EE',
    dark: '#C7A969',
    coordLight: '#8E6D29',
    coordDark: '#FAF7EE',
    lastMove: 'rgba(234, 179, 8, 0.42)',
  },
  'celestial-silver': {
    label: 'Celestial Silver & Cloud',
    light: '#F4F7FB',
    dark: '#8FA1B8',
    coordLight: '#475569',
    coordDark: '#F8FAFC',
    lastMove: 'rgba(217, 160, 40, 0.36)',
  },
  'cathedral-marble': {
    label: 'Cathedral Marble & Gold',
    light: '#F4EFE6',
    dark: '#6E5239',
    coordLight: '#6E5239',
    coordDark: '#F4EFE6',
    lastMove: 'rgba(217, 119, 6, 0.42)',
  },
  'stained-glass': {
    label: 'Stained Glass Sanctuary',
    light: '#DCE7F3',
    dark: '#3B4E76',
    coordLight: '#3B4E76',
    coordDark: '#DCE7F3',
    lastMove: 'rgba(234, 179, 8, 0.42)',
  },
  'olive-grove': {
    label: 'Olive Grove Parchment',
    light: '#ECE7D5',
    dark: '#5B6E4A',
    coordLight: '#5B6E4A',
    coordDark: '#ECE7D5',
    lastMove: 'rgba(234, 179, 8, 0.42)',
  },
  'classic-green': {
    label: 'Classic Green',
    light: '#EEEED2',
    dark: '#769656',
    coordLight: '#769656',
    coordDark: '#EEEED2',
    lastMove: 'rgba(246, 246, 105, 0.45)',
  },
  'tournament-brown': {
    label: 'Tournament Brown',
    light: '#F0D9B5',
    dark: '#B58863',
    coordLight: '#B58863',
    coordDark: '#F0D9B5',
    lastMove: 'rgba(255, 223, 89, 0.45)',
  },
  'ocean-blue': {
    label: 'Ocean Blue',
    light: '#DEE3E6',
    dark: '#6F8FAF',
    coordLight: '#6F8FAF',
    coordDark: '#DEE3E6',
    lastMove: 'rgba(56, 189, 248, 0.35)',
  },
  'midnight-dark': {
    label: 'Midnight Dark',
    light: '#4B5563',
    dark: '#27303F',
    coordLight: '#9CA3AF',
    coordDark: '#9CA3AF',
    lastMove: 'rgba(16, 185, 129, 0.3)',
  },
  'wood-grain': {
    label: 'Wood Grain',
    light: '#E6C99C',
    dark: '#8C5A32',
    coordLight: '#8C5A32',
    coordDark: '#E6C99C',
    lastMove: 'rgba(250, 204, 21, 0.4)',
  },
  'chesscom-walnut': {
    label: 'Chess.com Walnut',
    light: '#EDE0CE',
    dark: '#9E734B',
    coordLight: '#9E734B',
    coordDark: '#EDE0CE',
    lastMove: 'rgba(246, 246, 105, 0.48)',
  },
  'chesscom-bubblegum': {
    label: 'Rose Quartz',
    light: '#F9EAEF',
    dark: '#C46D8B',
    coordLight: '#9D4564',
    coordDark: '#F9EAEF',
    lastMove: 'rgba(250, 204, 21, 0.42)',
  },
  'chesscom-icy': {
    label: 'Arctic Ice',
    light: '#EDF4FA',
    dark: '#7EA8CE',
    coordLight: '#4E79A1',
    coordDark: '#EDF4FA',
    lastMove: 'rgba(56, 189, 248, 0.36)',
  },
  'royal-amethyst': {
    label: 'Royal Amethyst',
    light: '#EFEAF8',
    dark: '#7C5CA8',
    coordLight: '#5E4188',
    coordDark: '#EFEAF8',
    lastMove: 'rgba(234, 179, 8, 0.42)',
  },
  'emerald-jade': {
    label: 'Emerald Jade',
    light: '#E4F0E8',
    dark: '#3E7C59',
    coordLight: '#2E6144',
    coordDark: '#E4F0E8',
    lastMove: 'rgba(246, 246, 105, 0.42)',
  },
};

const ANNOTATION_FILL: Record<HighlightColor, string> = {
  red: 'rgba(235, 97, 80, 0.65)',
  green: 'rgba(129, 182, 76, 0.62)',
  yellow: 'rgba(245, 158, 11, 0.65)',
  blue: 'rgba(82, 176, 220, 0.65)',
};

const ARROW_STROKE: Record<HighlightColor, string> = {
  red: '#EB6150',
  green: '#81B64C',
  yellow: '#F59E0B',
  blue: '#52B0DC',
};

const HINT_ARROW_PALETTES = {
  'chesscom-orange': ['#F59E0B', '#81B64C', '#52B0DC'],
  'chesscom-green': ['#81B64C', '#F59E0B', '#52B0DC'],
  'heaven-gold': ['#EAB308', '#60A5FA', '#34D399'],
  'celestial-blue': ['#38BDF8', '#F59E0B', '#A855F7'],
} as const;

const HAND_LINE_COLORS: HighlightColor[] = ['yellow', 'blue', 'green', 'red'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const PIECE_LETTER: Record<string, string> = {
  n: 'N',
  b: 'B',
  r: 'R',
  q: 'Q',
  k: 'K',
};

export type BoardSquareBadge = MoveClassification | 'winner' | 'loser';

export interface EditFxOverlayState {
  preset: EditFxPresetId;
  focusSq?: string;
  targetSqs?: string[];
  beamFrom?: string;
  classification?: MoveClassification;
  evalText?: string;
  isMate?: boolean;
  seq?: number;
}

export interface PremoveData {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
}

interface HandDrawnStep {
  from: Square;
  to: Square;
  color: HighlightColor;
  stepText: string;
}

export interface CustomBoardMove {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  isCapture?: boolean;
}

interface InteractiveChessboardProps {
  fen: string;
  settings: ChessSettings;
  orientation?: Color;
  interactive?: boolean;
  allowedColor?: Color | 'both';
  lastMove?: {from: string; to: string} | null;
  hideLastMoveHighlight?: boolean;
  blindfoldMode?: 'none' | 'own-only' | 'empty';
  fogVisibleSquares?: Set<Square> | null;
  duckSquare?: Square | null;
  duckPlacementPending?: boolean;
  customLegalMovesForSquare?: (sq: Square) => CustomBoardMove[];
  premove?: PremoveData | null;
  onSetPremove?: (pm: PremoveData | null) => void;
  onMove?: (move: {from: Square; to: Square; promotion?: PieceSymbol}) => boolean | void;
  onSquareClickOverride?: (square: Square) => void;
  extraArrows?: BoardArrow[];
  extraSquareHighlights?: Record<string, string>;
  moveBadges?: Record<string, BoardSquareBadge>;
  editFx?: EditFxOverlayState | null;
  evalCp?: number;
  mateIn?: number;
  skipValidation?: boolean;
  freeMoveMode?: boolean;
  onFreeMove?: (from: Square, to: Square) => void;
  onEmptySquareClick?: (square: Square) => void;
  onExternalDrop?: (square: Square, payload: string) => void;
  maxWidthClass?: string;
}

function getAnimationDurationMs(speed?: ChessSettings['animationSpeed']): number {
  switch (speed) {
    case 'instant':
      return 0;
    case 'fast':
      return 180;
    case 'smooth':
      return 460;
    case 'normal':
    default:
      return 320;
  }
}

function snapshotPieceMap(chess: Chess): Record<string, string> {
  const out: Record<string, string> = {};
  const b = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = b[r][f];
      if (p) {
        const sq = `${FILES[f]}${8 - r}`;
        out[sq] = `${p.color}-${p.type}`;
      }
    }
  }
  return out;
}

function squareToGridColRow(sq: string, flipped: boolean): {col: number; row: number} {
  const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rankIdx = Number(sq[1]) - 1;
  return {
    col: flipped ? 7 - fileIdx : fileIdx,
    row: flipped ? rankIdx : 7 - rankIdx,
  };
}

function renderMoveBadge(badge: BoardSquareBadge) {
  switch (badge) {
    case 'brilliant':
      return (
        <span
          title="Brilliant Move !!"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#1BACA6] text-white font-display font-black text-[10px] sm:text-[11px] flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          !!
        </span>
      );
    case 'great':
      return (
        <span
          title="Great Move !"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#5C8BB0] text-white font-display font-black text-[11px] sm:text-[12px] flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          !
        </span>
      );
    case 'best':
      return (
        <span
          title="Best Move"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#96BC4B] text-white flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          <Star className="w-3 h-3 fill-white" />
        </span>
      );
    case 'book':
      return (
        <span
          title="Theory / Book Move"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#A88865] text-white flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          <BookOpen className="w-3 h-3" />
        </span>
      );
    case 'inaccuracy':
      return (
        <span
          title="Inaccuracy ?!"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#F0C15C] text-[#1A160B] font-display font-black text-[10px] flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          ?!
        </span>
      );
    case 'mistake':
      return (
        <span
          title="Mistake ?"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#E58F2A] text-white font-display font-black text-[11px] flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          ?
        </span>
      );
    case 'blunder':
      return (
        <span
          title="Blunder ??"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#CA3431] text-white font-display font-black text-[10px] flex items-center justify-center shadow-md ring-2 ring-white/85 animate-badge-pop"
        >
          ??
        </span>
      );
    case 'winner':
      return (
        <span
          title="Checkmate Winner"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#96BC4B] text-white flex items-center justify-center shadow-md ring-2 ring-white animate-badge-pop"
        >
          <Crown className="w-3 h-3 fill-white" />
        </span>
      );
    case 'loser':
      return (
        <span
          title="Checkmated King"
          className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#CA3431] text-white font-mono font-black text-[11px] flex items-center justify-center shadow-md ring-2 ring-white animate-badge-pop"
        >
          #
        </span>
      );
  }
}

function buildHandStepDescription(
  baseFen: string,
  priorSteps: HandDrawnStep[],
  from: Square,
  to: Square,
): string {
  try {
    const sim = new Chess(baseFen, {skipValidation: true});
    for (const step of priorSteps) {
      let ok = false;
      try {
        const m = sim.move({from: step.from, to: step.to, promotion: 'q'});
        if (m) ok = true;
      } catch {
        ok = false;
      }
      if (!ok) {
        const p = sim.get(step.from);
        if (p) {
          sim.remove(step.from);
          sim.put(p, step.to);
        }
      }
    }

    const movingPiece = sim.get(from);
    if (!movingPiece) {
      return `${from} -> ${to}`;
    }

    const targetBefore = sim.get(to);
    try {
      const legalMove = sim.move({from, to, promotion: 'q'});
      if (legalMove) {
        return describeChessMove(legalMove.piece, legalMove.captured, legalMove.san, legalMove.to);
      }
    } catch {
      // Fall through to hypothetical sequence description
    }

    const prefix = PIECE_LETTER[movingPiece.type] ?? '';
    const captureMark = targetBefore ? 'x' : '';
    const sanApprox =
      movingPiece.type === 'p' && targetBefore
        ? `${from[0]}x${to}`
        : `${prefix}${captureMark}${to}`;
    return describeChessMove(movingPiece.type, targetBefore?.type, sanApprox, to);
  } catch {
    return `${from} -> ${to}`;
  }
}

export function InteractiveChessboard({
  fen,
  settings,
  orientation = 'w',
  interactive = true,
  allowedColor = 'both',
  lastMove = null,
  hideLastMoveHighlight = false,
  blindfoldMode = 'none',
  fogVisibleSquares = null,
  duckSquare = null,
  duckPlacementPending = false,
  customLegalMovesForSquare,
  premove = null,
  onSetPremove,
  onMove,
  onSquareClickOverride,
  extraArrows = [],
  extraSquareHighlights = {},
  moveBadges = {},
  editFx = null,
  evalCp = 0,
  mateIn,
  skipValidation = false,
  freeMoveMode = false,
  onFreeMove,
  onEmptySquareClick,
  onExternalDrop,
  maxWidthClass = 'max-w-[540px]',
}: InteractiveChessboardProps) {
  const boardRef = useRef<HTMLDivElement>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen, {skipValidation});
    } catch {
      return new Chess();
    }
  }, [fen, skipValidation]);

  const flipped = orientation === 'b' ? !settings.flipped : settings.flipped;
  const theme = BOARD_THEMES[settings.boardTheme] ?? BOARD_THEMES['obsidian-gold'];

  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [draggingFrom, setDraggingFrom] = useState<Square | null>(null);
  const dragElRef = useRef<HTMLDivElement | null>(null);
  const dragPosRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const hoverDropRef = useRef<Square | null>(null);
  const lastDragReleaseRef = useRef<{
    to: Square;
    x: number;
    y: number;
    ts: number;
  } | null>(null);
  const [hoverDropSquare, setHoverDropSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);

  // Pixel-exact GPU Piece Glide Overlay + Capture Ghost + Shockwave tracking
  interface GlidePieceItem {
    key: string;
    toSq: string;
    toCol: number;
    toRow: number;
    fromDxPct: number;
    fromDyPct: number;
    color: Color;
    type: PieceSymbol;
    isKnight: boolean;
    durationMs: number;
  }
  interface CaptureGhostItem {
    key: string;
    sq: string;
    col: number;
    row: number;
    color: Color;
    type: PieceSymbol;
  }
  const prevBoardRef = useRef<Record<string, string> | null>(null);
  const prevFenRef = useRef<string>(fen);
  const glideNodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const glideSeqRef = useRef(0);
  const [glidingPieces, setGlidingPieces] = useState<GlidePieceItem[]>([]);
  const [captureGhost, setCaptureGhost] = useState<CaptureGhostItem | null>(null);
  const [captureRippleSq, setCaptureRippleSq] = useState<string | null>(null);
  const [impactTick, setImpactTick] = useState(0);

  // User right-click annotations
  const [userSquares, setUserSquares] = useState<Record<string, HighlightColor>>({});
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [rightDragStart, setRightDragStart] = useState<{
    sq: Square;
    color: HighlightColor;
  } | null>(null);
  const [rightDragHover, setRightDragHover] = useState<Square | null>(null);

  // Hand-drawn calculation hint lines
  const [drawLineMode, setDrawLineMode] = useState(false);
  const [handLines, setHandLines] = useState<HandDrawnStep[]>([]);
  const [handDragStart, setHandDragStart] = useState<{
    sq: Square;
    color: HighlightColor;
  } | null>(null);
  const [handDragHover, setHandDragHover] = useState<Square | null>(null);

  // Compute pixel-exact piece glide trajectories before paint (zero teleport flash)
  useLayoutEffect(() => {
    const currentSnapshot = snapshotPieceMap(chess);
    const prevSnapshot = prevBoardRef.current;
    const prevFen = prevFenRef.current;

    prevBoardRef.current = currentSnapshot;
    prevFenRef.current = fen;

    setSelectedSquare(null);
    setDraggingFrom(null);
    setHoverDropSquare(null);
    hoverDropRef.current = null;
    setPendingPromotion(null);
    setHandLines([]);
    setHandDragStart(null);
    setHandDragHover(null);

    if (!prevSnapshot || prevFen === fen) return;
    const durationMs = getAnimationDurationMs(settings.animationSpeed);
    if (durationMs <= 0) {
      setGlidingPieces([]);
      setCaptureGhost(null);
      return;
    }

    const seq = ++glideSeqRef.current;
    const nextGlides: GlidePieceItem[] = [];
    let detectedCaptureSq: string | null = null;
    let detectedCaptureCode: string | null = null;

    const pushGlide = (fromSq: string, toSq: string, code: string) => {
      const [color, type] = code.split('-') as [Color, PieceSymbol];
      const toGrid = squareToGridColRow(toSq, flipped);
      const fromGrid = squareToGridColRow(fromSq, flipped);
      let fromDxPct = (fromGrid.col - toGrid.col) * 100;
      let fromDyPct = (fromGrid.row - toGrid.row) * 100;
      let effectiveMs = durationMs;

      // Magnetic drag-release snap: start from where the user actually dropped the piece
      const release = lastDragReleaseRef.current;
      if (release && release.to === toSq && Date.now() - release.ts < 350 && boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const sqW = rect.width / 8;
        const sqH = rect.height / 8;
        if (sqW > 0 && sqH > 0) {
          const targetCx = rect.left + (toGrid.col + 0.5) * sqW;
          const targetCy = rect.top + (toGrid.row + 0.5) * sqH;
          fromDxPct = ((release.x - targetCx) / sqW) * 100;
          fromDyPct = ((release.y - targetCy) / sqH) * 100;
          effectiveMs = Math.max(150, Math.round(durationMs * 0.72));
        }
        lastDragReleaseRef.current = null;
      }

      if (Math.abs(fromDxPct) < 1 && Math.abs(fromDyPct) < 1) return;

      nextGlides.push({
        key: `g-${seq}-${toSq}`,
        toSq,
        toCol: toGrid.col,
        toRow: toGrid.row,
        fromDxPct,
        fromDyPct,
        color,
        type,
        isKnight: type === 'n',
        durationMs: effectiveMs,
      });
    };

    if (lastMove && currentSnapshot[lastMove.to]) {
      const code = currentSnapshot[lastMove.to];
      pushGlide(lastMove.from, lastMove.to, code);

      if (
        prevSnapshot[lastMove.to] &&
        prevSnapshot[lastMove.to][0] !== code[0]
      ) {
        detectedCaptureSq = lastMove.to;
        detectedCaptureCode = prevSnapshot[lastMove.to];
      } else if (
        // En passant capture detection
        code.endsWith('-p') &&
        lastMove.from[0] !== lastMove.to[0] &&
        !prevSnapshot[lastMove.to]
      ) {
        const epSq = `${lastMove.to[0]}${lastMove.from[1]}`;
        if (prevSnapshot[epSq] && prevSnapshot[epSq][0] !== code[0]) {
          detectedCaptureSq = epSq;
          detectedCaptureCode = prevSnapshot[epSq];
        }
      }

      // Detect castling rook glide
      const movedType = code.split('-')[1];
      if (movedType === 'k') {
        const castles: Array<[string, string, string, string]> = [
          ['e1', 'g1', 'h1', 'f1'],
          ['e1', 'c1', 'a1', 'd1'],
          ['e8', 'g8', 'h8', 'f8'],
          ['e8', 'c8', 'a8', 'd8'],
        ];
        for (const [kf, kt, rf, rt] of castles) {
          if (lastMove.from === kf && lastMove.to === kt && currentSnapshot[rt]?.endsWith('-r')) {
            pushGlide(rf, rt, currentSnapshot[rt]);
          }
        }
      }
    } else {
      // Infer moved pieces cleanly for replay / puzzle / lesson stepping
      const disappeared: Array<{sq: string; piece: string}> = [];
      const appeared: Array<{sq: string; piece: string}> = [];
      for (const sq of Object.keys(prevSnapshot)) {
        if (currentSnapshot[sq] !== prevSnapshot[sq]) {
          disappeared.push({sq, piece: prevSnapshot[sq]});
        }
      }
      for (const sq of Object.keys(currentSnapshot)) {
        if (currentSnapshot[sq] !== prevSnapshot[sq]) {
          appeared.push({sq, piece: currentSnapshot[sq]});
        }
      }
      if (appeared.length > 0 && appeared.length <= 2) {
        for (const dest of appeared) {
          const origin = disappeared.find((d) => d.piece === dest.piece);
          if (origin) {
            pushGlide(origin.sq, dest.sq, dest.piece);
            if (prevSnapshot[dest.sq] && prevSnapshot[dest.sq][0] !== dest.piece[0]) {
              detectedCaptureSq = dest.sq;
              detectedCaptureCode = prevSnapshot[dest.sq];
            }
          }
        }
      }
    }

    let captureTimer: number | undefined;
    if (detectedCaptureSq && detectedCaptureCode) {
      const [capColor, capType] = detectedCaptureCode.split('-') as [Color, PieceSymbol];
      const capGrid = squareToGridColRow(detectedCaptureSq, flipped);
      setCaptureRippleSq(detectedCaptureSq);
      setCaptureGhost({
        key: `cap-${seq}-${detectedCaptureSq}`,
        sq: detectedCaptureSq,
        col: capGrid.col,
        row: capGrid.row,
        color: capColor,
        type: capType,
      });
      setImpactTick((t) => t + 1);
      captureTimer = window.setTimeout(() => {
        setCaptureRippleSq((cur) => (cur === detectedCaptureSq ? null : cur));
        setCaptureGhost((cur) => (cur?.key === `cap-${seq}-${detectedCaptureSq}` ? null : cur));
      }, Math.max(320, durationMs));
    }

    let clearTimer: number | undefined;
    if (nextGlides.length > 0) {
      setGlidingPieces(nextGlides);
      const longest = Math.max(...nextGlides.map((g) => g.durationMs));
      clearTimer = window.setTimeout(() => {
        setGlidingPieces((curr) => (curr.some((g) => g.key.startsWith(`g-${seq}-`)) ? [] : curr));
      }, longest + 40);
    } else {
      setGlidingPieces([]);
    }

    return () => {
      if (clearTimer) window.clearTimeout(clearTimer);
      if (captureTimer) window.clearTimeout(captureTimer);
    };
  }, [chess, fen, flipped, lastMove, settings.animationSpeed]);

  // Run silky GPU Web Animations API glide on mount before paint
  useLayoutEffect(() => {
    if (glidingPieces.length === 0) return;
    const anims: Animation[] = [];
    for (const g of glidingPieces) {
      const el = glideNodeRefs.current.get(g.key);
      if (!el || typeof el.animate !== 'function') continue;
      const keyframes: Keyframe[] = g.isKnight
        ? [
            {transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0) scale(1)`},
            {
              transform: `translate3d(${g.fromDxPct * 0.5}%, ${g.fromDyPct * 0.5}%, 0) scale(1.05)`,
              offset: 0.5,
            },
            {transform: 'translate3d(0%, 0%, 0) scale(1)'},
          ]
        : [
            {transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0)`},
            {transform: 'translate3d(0%, 0%, 0)'},
          ];
      const anim = el.animate(keyframes, {
        duration: g.durationMs,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
        fill: 'both',
      });
      anims.push(anim);
    }
    return () => {
      for (const a of anims) a.cancel();
    };
  }, [glidingPieces]);

  // Sync floating drag element immediately when drag begins
  useLayoutEffect(() => {
    if (draggingFrom && dragElRef.current) {
      const {x, y} = dragPosRef.current;
      dragElRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(1.12)`;
    }
  }, [draggingFrom]);

  // Turn off pen mode if disabled in settings
  useEffect(() => {
    if (!settings.handDrawHintLines) {
      setDrawLineMode(false);
      setHandLines([]);
    }
  }, [settings.handDrawHintLines]);

  const legalMovesForSelected = useMemo((): CustomBoardMove[] => {
    if (!selectedSquare || freeMoveMode) return [];
    if (customLegalMovesForSquare) {
      return customLegalMovesForSquare(selectedSquare);
    }
    try {
      return (chess.moves({square: selectedSquare, verbose: true}) as Move[]).map((m) => ({
        from: m.from,
        to: m.to,
        promotion: m.promotion,
        isCapture: Boolean(m.captured),
      }));
    } catch {
      return [];
    }
  }, [chess, customLegalMovesForSquare, freeMoveMode, selectedSquare]);

  const legalTargetMap = useMemo(() => {
    const map = new Map<Square, CustomBoardMove>();
    for (const m of legalMovesForSelected) {
      map.set(m.to, m);
    }
    return map;
  }, [legalMovesForSelected]);

  const checkedKingSquare = useMemo(() => {
    if (freeMoveMode || blindfoldMode === 'empty' || fogVisibleSquares) return null;
    try {
      if (!chess.isCheck()) return null;
      const kings = chess.findPiece({type: 'k', color: chess.turn()});
      return kings[0] ?? null;
    } catch {
      return null;
    }
  }, [blindfoldMode, chess, fogVisibleSquares, freeMoveMode]);

  const effectiveBadges = useMemo(() => {
    const combined: Record<string, BoardSquareBadge> = {...moveBadges};
    if (!freeMoveMode && blindfoldMode !== 'empty' && !fogVisibleSquares) {
      try {
        if (chess.isCheckmate()) {
          const losingColor = chess.turn();
          const winningColor: Color = losingColor === 'w' ? 'b' : 'w';
          const losingKing = chess.findPiece({type: 'k', color: losingColor})[0];
          const winningKing = chess.findPiece({type: 'k', color: winningColor})[0];
          if (losingKing && !combined[losingKing]) combined[losingKing] = 'loser';
          if (winningKing && !combined[winningKing]) combined[winningKing] = 'winner';
        }
      } catch {
        // ignore checkmate inspection failures in custom fen modes
      }
    }
    return combined;
  }, [blindfoldMode, chess, fogVisibleSquares, freeMoveMode, moveBadges]);

  // Derive live Edit FX overlay automatically when user toggles Edit FX preset in Settings
  const resolvedEditFx = useMemo((): EditFxOverlayState | null => {
    if (editFx && editFx.preset !== 'off') return editFx;
    const preset = settings.editFxPreset ?? 'off';
    if (preset === 'off' || !lastMove) return null;

    const targetSqs: string[] = [];
    if (checkedKingSquare) targetSqs.push(checkedKingSquare);
    try {
      const piece = chess.get(lastMove.to as Square);
      if (piece) {
        const attacks = (chess.moves({square: lastMove.to as Square, verbose: true}) as Move[])
          .filter((m) => m.captured && m.to !== checkedKingSquare)
          .slice(0, 2)
          .map((m) => m.to);
        targetSqs.push(...attacks);
      }
    } catch {
      // ignore
    }

    return {
      preset,
      focusSq: lastMove.to,
      beamFrom: lastMove.to,
      targetSqs,
      isMate: checkedKingSquare ? chess.isCheckmate() : false,
      evalText: formatEvalDisplay(evalCp, mateIn),
    };
  }, [checkedKingSquare, chess, editFx, evalCp, lastMove, mateIn, settings.editFxPreset]);

  // Play optional Edit FX impact sound when checkmate or check triggers while Edit FX is active
  const lastEditFxSeqRef = useRef<string>('');
  useEffect(() => {
    if (!resolvedEditFx || resolvedEditFx.preset === 'off' || !settings.soundEnabled) return;
    const key = `${resolvedEditFx.preset}:${resolvedEditFx.focusSq}:${resolvedEditFx.seq ?? ''}:${resolvedEditFx.isMate}`;
    if (key === lastEditFxSeqRef.current) return;
    lastEditFxSeqRef.current = key;
    if (resolvedEditFx.isMate) {
      playEditFxSound('mate', settings.soundVolume);
    } else if (resolvedEditFx.classification === 'brilliant') {
      playEditFxSound('brilliant', settings.soundVolume);
    } else if (resolvedEditFx.classification === 'blunder') {
      playEditFxSound('blunder', settings.soundVolume);
    } else if (resolvedEditFx.preset === 'fork-laser' && (resolvedEditFx.targetSqs?.length ?? 0) > 0) {
      playEditFxSound('laser', settings.soundVolume);
    } else if (resolvedEditFx.preset === 'hud-bracket') {
      playEditFxSound('hud', settings.soundVolume);
    }
  }, [resolvedEditFx, settings.soundEnabled, settings.soundVolume]);

  const getSquareFromClient = useCallback(
    (clientX: number, clientY: number): Square | null => {
      const el = boardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const relX = clientX - rect.left;
      const relY = clientY - rect.top;
      if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) return null;

      const col = Math.floor((relX / rect.width) * 8);
      const row = Math.floor((relY / rect.height) * 8);
      const fileIdx = flipped ? 7 - col : col;
      const rankIdx = flipped ? row : 7 - row;
      if (fileIdx < 0 || fileIdx > 7 || rankIdx < 0 || rankIdx > 7) return null;
      return `${FILES[fileIdx]}${rankIdx + 1}` as Square;
    },
    [flipped],
  );

  const getRightClickColor = (e: {
    shiftKey?: boolean;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
  }): HighlightColor => {
    if (e.shiftKey) return 'green';
    if (e.altKey) return 'yellow';
    if (e.ctrlKey || e.metaKey) return 'blue';
    return 'red';
  };

  const canControlPiece = useCallback(
    (pieceColor: Color): boolean => {
      if (!interactive) return false;
      if (freeMoveMode) return true;
      if (allowedColor === 'both') return pieceColor === chess.turn();
      if (pieceColor !== allowedColor) return false;
      if (pieceColor === chess.turn()) return true;
      return settings.premoves && Boolean(onSetPremove);
    },
    [allowedColor, chess, freeMoveMode, interactive, onSetPremove, settings.premoves],
  );

  const tryCommitMove = useCallback(
    (from: Square, to: Square) => {
      if (from === to) return false;
      if (freeMoveMode) {
        onFreeMove?.(from, to);
        setSelectedSquare(null);
        return true;
      }
      const piece = chess.get(from);
      if (!piece) return false;

      // Premove queue if it's opponent's turn
      if (
        allowedColor !== 'both' &&
        piece.color === allowedColor &&
        chess.turn() !== allowedColor &&
        settings.premoves &&
        onSetPremove
      ) {
        const isPromo =
          piece.type === 'p' &&
          ((piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1'));
        onSetPremove({
          from,
          to,
          promotion: isPromo ? 'q' : undefined,
        });
        setSelectedSquare(null);
        return true;
      }

      const moves: CustomBoardMove[] = customLegalMovesForSquare
        ? customLegalMovesForSquare(from)
        : (chess.moves({square: from, verbose: true}) as Move[]).map((m) => ({
            from: m.from,
            to: m.to,
            promotion: m.promotion,
            isCapture: Boolean(m.captured),
          }));
      const matching = moves.filter((m) => m.to === to);
      if (matching.length === 0) {
        playChessSound('illegal', settings);
        return false;
      }

      const needsPromo = matching.some((m) => Boolean(m.promotion));
      if (needsPromo && !settings.autoQueen) {
        setPendingPromotion({from, to, color: piece.color});
        setSelectedSquare(null);
        return true;
      }

      const promoChoice = matching.find((m) => m.promotion === 'q')?.promotion ?? matching[0]?.promotion;
      onMove?.({
        from,
        to,
        promotion: needsPromo ? promoChoice : undefined,
      });
      setSelectedSquare(null);
      return true;
    },
    [
      allowedColor,
      chess,
      customLegalMovesForSquare,
      freeMoveMode,
      onFreeMove,
      onMove,
      onSetPremove,
      settings,
    ],
  );

  // Pointer listeners for drag-and-drop, right-click arrows, and hand-drawn hint lines
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (draggingFrom) {
        dragPosRef.current = {x: e.clientX, y: e.clientY};
        if (dragElRef.current) {
          dragElRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1.12)`;
        }
        const sq = getSquareFromClient(e.clientX, e.clientY);
        if (sq !== hoverDropRef.current) {
          hoverDropRef.current = sq;
          setHoverDropSquare(sq);
        }
      }
      if (rightDragStart) {
        const sq = getSquareFromClient(e.clientX, e.clientY);
        setRightDragHover(sq);
      }
      if (handDragStart) {
        const sq = getSquareFromClient(e.clientX, e.clientY);
        setHandDragHover(sq);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (draggingFrom) {
        const targetSq = getSquareFromClient(e.clientX, e.clientY);
        if (targetSq && targetSq !== draggingFrom) {
          lastDragReleaseRef.current = {
            to: targetSq,
            x: e.clientX,
            y: e.clientY,
            ts: Date.now(),
          };
          tryCommitMove(draggingFrom, targetSq);
        }
        setDraggingFrom(null);
        hoverDropRef.current = null;
        setHoverDropSquare(null);
      }

      if (handDragStart) {
        const endSq = getSquareFromClient(e.clientX, e.clientY);
        if (endSq && endSq !== handDragStart.sq) {
          setHandLines((prev) => {
            const stepText = buildHandStepDescription(fen, prev, handDragStart.sq, endSq);
            return [
              ...prev,
              {
                from: handDragStart.sq,
                to: endSq,
                color: handDragStart.color,
                stepText,
              },
            ];
          });
        }
        setHandDragStart(null);
        setHandDragHover(null);
      }

      if (rightDragStart) {
        const endSq = getSquareFromClient(e.clientX, e.clientY);
        if (endSq) {
          if (endSq === rightDragStart.sq) {
            setUserSquares((prev) => {
              const next = {...prev};
              if (next[endSq] === rightDragStart.color) {
                delete next[endSq];
              } else {
                next[endSq] = rightDragStart.color;
              }
              return next;
            });
          } else {
            setUserArrows((prev) => {
              const existsIdx = prev.findIndex(
                (a) =>
                  a.from === rightDragStart.sq &&
                  a.to === endSq &&
                  a.color === rightDragStart.color,
              );
              if (existsIdx >= 0) {
                return prev.filter((_, i) => i !== existsIdx);
              }
              return [
                ...prev.filter((a) => !(a.from === rightDragStart.sq && a.to === endSq)),
                {from: rightDragStart.sq, to: endSq, color: rightDragStart.color},
              ];
            });
          }
        }
        setRightDragStart(null);
        setRightDragHover(null);
      }
    };

    const handlePointerCancel = () => {
      setDraggingFrom(null);
      hoverDropRef.current = null;
      setHoverDropSquare(null);
      setRightDragStart(null);
      setRightDragHover(null);
      setHandDragStart(null);
      setHandDragHover(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('blur', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('blur', handlePointerCancel);
    };
  }, [draggingFrom, fen, getSquareFromClient, handDragStart, rightDragStart, tryCommitMove]);

  const handleSquarePointerDown = (sq: Square, e: React.PointerEvent) => {
    if (e.button === 2) {
      if (premove && onSetPremove) {
        onSetPremove(null);
      }
      if (settings.handDrawHintLines && drawLineMode) {
        const color = HAND_LINE_COLORS[handLines.length % HAND_LINE_COLORS.length];
        setHandDragStart({sq, color});
        setHandDragHover(sq);
        return;
      }
      if (!settings.rightClickDraw) return;
      const color = getRightClickColor(e);
      setRightDragStart({sq, color});
      setRightDragHover(sq);
      return;
    }

    if (e.pointerType === 'mouse' && e.button !== 0) return;

    if (settings.handDrawHintLines && drawLineMode) {
      const color = HAND_LINE_COLORS[handLines.length % HAND_LINE_COLORS.length];
      setHandDragStart({sq, color});
      setHandDragHover(sq);
      return;
    }

    if (Object.keys(userSquares).length > 0 || userArrows.length > 0) {
      setUserSquares({});
      setUserArrows([]);
    }

    if (onSquareClickOverride) {
      onSquareClickOverride(sq);
      return;
    }

    if (!interactive) return;

    if (selectedSquare && selectedSquare !== sq) {
      const moved = tryCommitMove(selectedSquare, sq);
      if (moved) return;
    }

    const piece = chess.get(sq);
    if (freeMoveMode && onEmptySquareClick && !piece && !selectedSquare) {
      onEmptySquareClick(sq);
      return;
    }

    if (piece && canControlPiece(piece.color)) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
      } else {
        setSelectedSquare(sq);
      }
      setDraggingFrom(sq);
      dragPosRef.current = {x: e.clientX, y: e.clientY};
      hoverDropRef.current = sq;
      setHoverDropSquare(sq);
    } else {
      if (freeMoveMode && onEmptySquareClick && !selectedSquare) {
        onEmptySquareClick(sq);
      }
      setSelectedSquare(null);
    }
  };

  // Helper to get SVG arrow coordinates (0..800 viewBox)
  const squareToCenter = (sq: string): {x: number; y: number} => {
    const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
    const rankIdx = Number(sq[1]) - 1;
    const col = flipped ? 7 - fileIdx : fileIdx;
    const row = flipped ? rankIdx : 7 - rankIdx;
    return {x: col * 100 + 50, y: row * 100 + 50};
  };

  // Eval bar percentage (White height % from 3 to 97)
  const whiteEvalPct = useMemo(() => {
    if (mateIn !== undefined) return mateIn > 0 ? 97 : 3;
    if (Math.abs(evalCp) > 80000) return evalCp > 0 ? 97 : 3;
    const clamped = Math.max(-1200, Math.min(1200, evalCp));
    return 50 + (50 * (2 / (1 + Math.exp(-0.0038 * clamped)) - 1)) * 0.94;
  }, [evalCp, mateIn]);

  const evalLabel = formatEvalDisplay(evalCp, mateIn);
  const draggingPiece = draggingFrom ? chess.get(draggingFrom) : null;
  const glidingTargetSet = useMemo(
    () => new Set(glidingPieces.map((g) => g.toSq)),
    [glidingPieces],
  );

  const allArrows = useMemo(() => {
    const handArrows: BoardArrow[] = handLines.map((h) => ({
      from: h.from,
      to: h.to,
      color: h.color,
    }));
    const list: BoardArrow[] = [...extraArrows, ...handArrows, ...userArrows];
    if (rightDragStart && rightDragHover && rightDragHover !== rightDragStart.sq) {
      list.push({
        from: rightDragStart.sq,
        to: rightDragHover,
        color: rightDragStart.color,
      });
    }
    if (handDragStart && handDragHover && handDragHover !== handDragStart.sq) {
      list.push({
        from: handDragStart.sq,
        to: handDragHover,
        color: handDragStart.color,
      });
    }
    return list;
  }, [extraArrows, handDragHover, handDragStart, handLines, rightDragHover, rightDragStart, userArrows]);

  // Compute Chess.com File-Anchored Promotion Strip Positioning
  const promotionAnchor = useMemo(() => {
    if (!pendingPromotion) return null;
    const toGrid = squareToGridColRow(pendingPromotion.to, flipped);
    const fromTop = toGrid.row <= 3;
    return {
      col: toGrid.col,
      fromTop,
    };
  }, [flipped, pendingPromotion]);

  return (
    <div className={`w-full ${maxWidthClass} mx-auto flex flex-col gap-2 select-none`}>
      <div className="w-full flex items-stretch gap-2.5">
        {/* Live Evaluation Bar */}
        {settings.liveEvalBar && (
          <div
            className="w-6 sm:w-7 rounded-md overflow-hidden border border-[#C89B3C]/50 bg-[#1F242B] flex flex-col justify-between relative shrink-0 shadow-sm"
            title={`Evaluation: ${evalLabel}`}
          >
            <div
              className="w-full transition-all duration-500 ease-out bg-[#272D38]"
              style={{
                height: `${flipped ? whiteEvalPct : 100 - whiteEvalPct}%`,
              }}
            />
            <div
              className="w-full transition-all duration-500 ease-out bg-[#FAF7EE]"
              style={{
                height: `${flipped ? 100 - whiteEvalPct : whiteEvalPct}%`,
              }}
            />
            <span
              className={`absolute left-0 right-0 text-center font-mono text-[9px] font-bold tabular-nums px-0.5 ${
                evalCp >= 0
                  ? 'bottom-1 text-[#171E2B]'
                  : 'top-1 text-[#FAF7EE]'
              }`}
            >
              {evalLabel}
            </span>
          </div>
        )}

        {/* 8x8 Chessboard Grid */}
        <div
          ref={boardRef}
          data-impact={impactTick}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative w-full aspect-square overflow-hidden touch-none select-none [-webkit-touch-callout:none] ${
            resolvedEditFx?.preset && resolvedEditFx.preset !== 'off' && (resolvedEditFx.isMate || resolvedEditFx.classification === 'brilliant' || captureRippleSq)
              ? 'animate-editfx-impact'
              : ''
          } ${
            settings.uiTheme === 'heaven'
              ? `rounded-xl border-2 shadow-[0_14px_38px_rgba(120,96,42,0.16)] ${
                  drawLineMode
                    ? 'border-[#EAB308] ring-2 ring-[#EAB308]/45 cursor-crosshair'
                    : 'border-[#C89B3C]/70 ring-1 ring-[#E2E8F0]/75'
                }`
              : settings.uiTheme === 'eon-gold'
                ? `rounded-lg border shadow-[0_14px_36px_rgba(0,0,0,0.55)] ${
                    drawLineMode
                      ? 'border-[#F0C95E] ring-2 ring-[#D4A135]/55 cursor-crosshair'
                      : 'border-[#D4A135]/45'
                  }`
                : `rounded-[4px] shadow-[0_8px_28px_rgba(0,0,0,0.45)] ${
                    drawLineMode
                      ? 'ring-2 ring-[#81B64C] cursor-crosshair'
                      : 'border border-[#262421]'
                  }`
          }`}
        >
          <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
            {Array.from({length: 64}, (_, cellIdx) => {
              const row = Math.floor(cellIdx / 8);
              const col = cellIdx % 8;
              const fileIdx = flipped ? 7 - col : col;
              const rankIdx = flipped ? row : 7 - row;
              const sq = `${FILES[fileIdx]}${rankIdx + 1}` as Square;
              const isLight = (fileIdx + rankIdx) % 2 !== 0;
              const piece = chess.get(sq);
              const isFogHidden = fogVisibleSquares ? !fogVisibleSquares.has(sq) : false;
              const isDuckHere = duckSquare === sq;
              const isPieceBlindfolded =
                blindfoldMode === 'empty' ||
                (blindfoldMode === 'own-only' &&
                  piece &&
                  allowedColor !== 'both' &&
                  piece.color !== allowedColor);

              const isSelected = selectedSquare === sq;
              const isLastMove =
                settings.highlightLastMove !== false &&
                !hideLastMoveHighlight &&
                !isFogHidden &&
                lastMove &&
                (lastMove.from === sq || lastMove.to === sq);
              const isPremove = premove && (premove.from === sq || premove.to === sq);
              const isChecked = settings.highlightCheck !== false && checkedKingSquare === sq;
              const legalTarget = legalTargetMap.get(sq);
              const userHighlight = userSquares[sq];
              const extraHighlight = extraSquareHighlights[sq];
              const isBeingDragged = draggingFrom === sq;
              const isDropHovered = Boolean(draggingFrom && hoverDropSquare === sq);
              const sqBadge = effectiveBadges[sq];
              const isGlidingTarget = glidingTargetSet.has(sq);
              const isDefeatedKing = sqBadge === 'loser';
              const isHudFocus =
                resolvedEditFx?.preset === 'hud-bracket' &&
                (resolvedEditFx.focusSq === sq || resolvedEditFx.targetSqs?.includes(sq));
              const isLaserTarget =
                resolvedEditFx?.preset === 'fork-laser' &&
                (resolvedEditFx.targetSqs?.includes(sq) || resolvedEditFx.focusSq === sq);

              const showFileLabel = settings.coordinates && row === 7;
              const showRankLabel = settings.coordinates && col === 0;

              return (
                <div
                  key={sq}
                  data-square={sq}
                  onPointerDown={(e) => handleSquarePointerDown(sq, e)}
                  onDragOver={(e) => {
                    if (onExternalDrop) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    if (onExternalDrop) {
                      e.preventDefault();
                      const payload = e.dataTransfer.getData('text/plain');
                      if (payload) onExternalDrop(sq, payload);
                    }
                  }}
                  className={`relative w-full h-full flex items-center justify-center ${
                    drawLineMode ? 'cursor-crosshair' : 'cursor-pointer'
                  }`}
                  style={{
                    backgroundColor: isLight ? theme.light : theme.dark,
                  }}
                >
                  {/* Last Move Highlight */}
                  {isLastMove && (
                    <div
                      className="absolute inset-0 pointer-events-none animate-last-move"
                      style={{backgroundColor: theme.lastMove}}
                    />
                  )}

                  {/* Extra Highlight */}
                  {extraHighlight && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{backgroundColor: extraHighlight}}
                    />
                  )}

                  {/* Selected Square */}
                  {isSelected && (
                    <div className="absolute inset-0 bg-[#EAB308]/45 pointer-events-none" />
                  )}

                  {/* Drag Hover Drop Ring */}
                  {isDropHovered && (
                    <div className="absolute inset-0 border-[3px] border-white/65 pointer-events-none z-15" />
                  )}

                  {/* Premove Highlight (Red) */}
                  {isPremove && (
                    <div className="absolute inset-0 bg-[#DC2626]/55 pointer-events-none" />
                  )}

                  {/* Right-click square color annotation */}
                  {userHighlight && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{backgroundColor: ANNOTATION_FILL[userHighlight]}}
                    />
                  )}

                  {/* Check glow */}
                  {isChecked && (
                    <div
                      className="absolute inset-0 pointer-events-none animate-check-breathe"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(239,68,68,0.88) 0%, rgba(220,38,38,0.45) 55%, rgba(220,38,38,0) 78%)',
                      }}
                    />
                  )}

                  {/* Capture Impact Shockwave */}
                  {captureRippleSq === sq && (
                    <div className="absolute inset-1 rounded-full border-[3px] border-[#FACC15] animate-capture-shockwave pointer-events-none z-20" />
                  )}

                  {/* Skyfall Impact Glow */}
                  {resolvedEditFx?.preset === 'skyfall' && resolvedEditFx.focusSq === sq && (
                    <div
                      className="absolute inset-0 pointer-events-none z-15"
                      style={{
                        background: resolvedEditFx.isMate
                          ? 'radial-gradient(circle, rgba(239,68,68,0.68) 0%, rgba(239,68,68,0) 75%)'
                          : 'radial-gradient(circle, rgba(250,204,21,0.52) 0%, rgba(250,204,21,0) 75%)',
                      }}
                    />
                  )}

                  {/* Laser Target Crimson Ring */}
                  {isLaserTarget && (
                    <div className="absolute inset-1 rounded-full border-2 border-[#EF4444] shadow-[0_0_12px_rgba(239,68,68,0.85)] pointer-events-none z-20 animate-editfx-hud" />
                  )}

                  {/* HUD Targeting Corner Brackets */}
                  {isHudFocus && (
                    <div className="absolute inset-0.5 pointer-events-none z-25 animate-editfx-hud">
                      <span className="absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-[#F8FAFC]" />
                      <span className="absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-[#F8FAFC]" />
                      <span className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-[#F8FAFC]" />
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-[#F8FAFC]" />
                      <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 px-1 bg-black/80 text-[8px] font-mono font-bold text-[#F0C95E] rounded">
                        x:{sq[0]} y:{sq[1]}
                      </span>
                    </div>
                  )}

                  {/* Algebraic Coordinates */}
                  {showRankLabel && (
                    <span
                      className="absolute top-0.5 left-1 font-sans text-[11px] font-bold leading-none pointer-events-none z-20"
                      style={{color: isLight ? theme.coordLight : theme.coordDark}}
                    >
                      {rankIdx + 1}
                    </span>
                  )}
                  {showFileLabel && (
                    <span
                      className="absolute bottom-0.5 right-1 font-sans text-[11px] font-bold leading-none pointer-events-none z-20"
                      style={{color: isLight ? theme.coordLight : theme.coordDark}}
                    >
                      {FILES[fileIdx]}
                    </span>
                  )}

                  {/* Fog of War Mist Veil */}
                  {isFogHidden && (
                    <div
                      className="absolute inset-0 z-15 pointer-events-none"
                      style={{
                        background:
                          'repeating-linear-gradient(135deg, rgba(15,23,42,0.88), rgba(15,23,42,0.88) 8px, rgba(30,41,59,0.92) 8px, rgba(30,41,59,0.92) 16px)',
                      }}
                    />
                  )}

                  {/* Duck Chess Golden Blocker Token */}
                  {isDuckHere && !isFogHidden && (
                    <div
                      className="w-[74%] h-[74%] relative z-15 pointer-events-none flex items-center justify-center"
                      title="Chess Duck (blocks movement & capture)"
                    >
                      <svg viewBox="0 0 48 48" className="w-full h-full drop-shadow-md">
                        <ellipse cx="23" cy="30" rx="14" ry="10" fill="#FACC15" stroke="#854D0E" strokeWidth="2.2" />
                        <circle cx="31" cy="17" r="7.5" fill="#FDE047" stroke="#854D0E" strokeWidth="2.2" />
                        <path d="M37 16L44 18.5L37 21Z" fill="#EA580C" stroke="#9A3412" strokeWidth="1.2" />
                        <circle cx="33" cy="15.5" r="1.4" fill="#1E293B" />
                        <path d="M15 28C19 25 25 26 27 31" stroke="#CA8A04" strokeWidth="2" strokeLinecap="round" fill="none" />
                      </svg>
                    </div>
                  )}

                  {/* Duck Placement Prompt Target Ring */}
                  {duckPlacementPending && !piece && !isDuckHere && !isFogHidden && (
                    <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
                      <div className="w-[26%] h-[26%] rounded-full border-2 border-[#FACC15]/75 bg-[#FACC15]/20" />
                    </div>
                  )}

                  {/* Static Chess Piece (hidden while actively dragged or gliding on overlay) */}
                  {piece && !isBeingDragged && !isGlidingTarget && !isPieceBlindfolded && !isFogHidden && (
                    <div
                      className={`w-[84%] h-[84%] relative pointer-events-none z-10 transition-transform duration-200 ease-out ${
                        isSelected ? 'scale-[1.03]' : ''
                      } ${isDefeatedKing ? 'animate-checkmate-tilt' : ''}`}
                    >
                      <PieceSvg
                        type={piece.type}
                        color={piece.color}
                        styleId={settings.pieceStyle}
                      />
                    </div>
                  )}

                  {/* Legal Move Indicator Dot / Capture Ring */}
                  {settings.legalMoveDots &&
                    legalTarget &&
                    !drawLineMode &&
                    blindfoldMode !== 'empty' &&
                    !duckPlacementPending && (
                      <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
                        {piece && !isFogHidden ? (
                          <div className="w-[86%] h-[86%] rounded-full border-[4px] border-black/25 animate-dot-pop" />
                        ) : (
                          <div className="w-[30%] h-[30%] rounded-full bg-black/25 animate-dot-pop" />
                        )}
                      </div>
                    )}

                  {/* On-Board Chess.com Move Classification / Mate Badges */}
                  {sqBadge && (
                    <div className="absolute top-0.5 right-0.5 z-30 pointer-events-none">
                      {renderMoveBadge(sqBadge)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Captured Piece Fade-Out Ghost */}
          {captureGhost && blindfoldMode !== 'empty' && (
            <div
              key={captureGhost.key}
              className="absolute pointer-events-none z-15 flex items-center justify-center animate-capture-fade"
              style={{
                left: `${captureGhost.col * 12.5}%`,
                top: `${captureGhost.row * 12.5}%`,
                width: '12.5%',
                height: '12.5%',
              }}
            >
              <div className="w-[84%] h-[84%]">
                <PieceSvg
                  type={captureGhost.type}
                  color={captureGhost.color}
                  styleId={settings.pieceStyle}
                />
              </div>
            </div>
          )}

          {/* Pixel-Exact GPU Glide Overlay (zero undershoot, zero flash, knight arc lift) */}
          {glidingPieces.length > 0 && blindfoldMode !== 'empty' && (
            <div className="absolute inset-0 pointer-events-none z-25">
              {glidingPieces.map((g) => (
                <div
                  key={g.key}
                  ref={(el) => {
                    if (el) glideNodeRefs.current.set(g.key, el);
                    else glideNodeRefs.current.delete(g.key);
                  }}
                  className="absolute flex items-center justify-center will-change-transform"
                  style={{
                    left: `${g.toCol * 12.5}%`,
                    top: `${g.toRow * 12.5}%`,
                    width: '12.5%',
                    height: '12.5%',
                    transform: `translate3d(${g.fromDxPct}%, ${g.fromDyPct}%, 0)`,
                  }}
                >
                  <div className="w-[84%] h-[84%] drop-shadow-[0_6px_10px_rgba(0,0,0,0.32)]">
                    <PieceSvg
                      type={g.type}
                      color={g.color}
                      styleId={settings.pieceStyle}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TikTok Fork & Check Crimson Laser Beams Overlay */}
          {resolvedEditFx?.preset === 'fork-laser' &&
            resolvedEditFx.beamFrom &&
            (resolvedEditFx.targetSqs?.length ?? 0) > 0 && (
              <svg
                viewBox="0 0 800 800"
                className="absolute inset-0 w-full h-full pointer-events-none z-25"
              >
                <defs>
                  <filter id="laser-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                {resolvedEditFx.targetSqs!.map((targetSq) => {
                  const p1 = squareToCenter(resolvedEditFx.beamFrom!);
                  const p2 = squareToCenter(targetSq);
                  return (
                    <g key={`beam-${resolvedEditFx.beamFrom}-${targetSq}`}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#EF4444"
                        strokeWidth="7"
                        strokeLinecap="round"
                        filter="url(#laser-glow)"
                        className="animate-editfx-laser"
                      />
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#FEE2E2"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        className="animate-editfx-laser"
                      />
                    </g>
                  );
                })}
              </svg>
            )}

          {/* Skyfall Corner Floating Eval Chip */}
          {resolvedEditFx?.preset === 'skyfall' && resolvedEditFx.evalText && (
            <div className="absolute top-2 left-2 z-30 pointer-events-none inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-black/80 border border-[#D4A135]/60 text-[11px] font-mono font-bold text-[#F3CF6A] shadow-lg animate-toast-in">
              <Sparkles className="w-3 h-3" />
              <span>{resolvedEditFx.isMate ? 'CHECKMATE' : `EVAL ${resolvedEditFx.evalText}`}</span>
            </div>
          )}

          {/* Chess.com-Style Flat Translucent Polygon & Knight L-Bend SVG Arrow Overlay */}
          {allArrows.length > 0 && (
            <svg
              viewBox="0 0 800 800"
              className="absolute inset-0 w-full h-full pointer-events-none z-30"
            >
              {allArrows.map((arrow, idx) => {
                const p1 = squareToCenter(arrow.from);
                const p2 = squareToCenter(arrow.to);
                const df =
                  FILES.indexOf(arrow.to[0] as (typeof FILES)[number]) -
                  FILES.indexOf(arrow.from[0] as (typeof FILES)[number]);
                const dr = Number(arrow.to[1]) - Number(arrow.from[1]);
                const isKnightHop =
                  (Math.abs(df) === 1 && Math.abs(dr) === 2) ||
                  (Math.abs(df) === 2 && Math.abs(dr) === 1);

                const hintPalette =
                  HINT_ARROW_PALETTES[settings.hintArrowStyle ?? 'chesscom-orange'] ??
                  HINT_ARROW_PALETTES['chesscom-orange'];
                const fill =
                  idx < extraArrows.length
                    ? hintPalette[idx % hintPalette.length]
                    : ARROW_STROKE[arrow.color];

                const headLen = 38;
                const headHalfW = 24;
                const shaftHalfW = 10.5;
                const startOffset = 28;
                const tipInset = 14;

                if (isKnightHop) {
                  const longHoriz = Math.abs(p2.x - p1.x) > Math.abs(p2.y - p1.y);
                  const elbow = longHoriz ? {x: p2.x, y: p1.y} : {x: p1.x, y: p2.y};

                  const l1x = elbow.x - p1.x;
                  const l1y = elbow.y - p1.y;
                  const l1Len = Math.hypot(l1x, l1y) || 1;
                  const u1x = l1x / l1Len;
                  const u1y = l1y / l1Len;
                  const startPt = {
                    x: p1.x + u1x * startOffset,
                    y: p1.y + u1y * startOffset,
                  };

                  const l2x = p2.x - elbow.x;
                  const l2y = p2.y - elbow.y;
                  const l2Len = Math.hypot(l2x, l2y) || 1;
                  const u2x = l2x / l2Len;
                  const u2y = l2y / l2Len;
                  const tipPt = {
                    x: p2.x - u2x * tipInset,
                    y: p2.y - u2y * tipInset,
                  };
                  const neckPt = {
                    x: tipPt.x - u2x * headLen,
                    y: tipPt.y - u2y * headLen,
                  };
                  const perp2x = -u2y;
                  const perp2y = u2x;
                  const headPoints = `${tipPt.x},${tipPt.y} ${neckPt.x + perp2x * headHalfW},${neckPt.y + perp2y * headHalfW} ${neckPt.x - perp2x * headHalfW},${neckPt.y - perp2y * headHalfW}`;

                  return (
                    <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity="0.84">
                      <circle cx={startPt.x} cy={startPt.y} r={shaftHalfW} fill={fill} />
                      <path
                        d={`M ${startPt.x} ${startPt.y} L ${elbow.x} ${elbow.y} L ${neckPt.x} ${neckPt.y}`}
                        fill="none"
                        stroke={fill}
                        strokeWidth={shaftHalfW * 2}
                        strokeLinejoin="round"
                        strokeLinecap="butt"
                      />
                      <polygon points={headPoints} fill={fill} />
                    </g>
                  );
                }

                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy) || 1;
                const ux = dx / len;
                const uy = dy / len;
                const px = -uy;
                const py = ux;

                const sx = p1.x + ux * startOffset;
                const sy = p1.y + uy * startOffset;
                const tx = p2.x - ux * tipInset;
                const ty = p2.y - uy * tipInset;
                const nx = tx - ux * headLen;
                const ny = ty - uy * headLen;

                const polyPoints = [
                  `${sx + px * shaftHalfW},${sy + py * shaftHalfW}`,
                  `${nx + px * shaftHalfW},${ny + py * shaftHalfW}`,
                  `${nx + px * headHalfW},${ny + py * headHalfW}`,
                  `${tx},${ty}`,
                  `${nx - px * headHalfW},${ny - py * headHalfW}`,
                  `${nx - px * shaftHalfW},${ny - py * shaftHalfW}`,
                  `${sx - px * shaftHalfW},${sy - py * shaftHalfW}`,
                ].join(' ');

                return (
                  <g key={`${arrow.from}-${arrow.to}-${idx}`} opacity="0.84">
                    <circle cx={sx} cy={sy} r={shaftHalfW} fill={fill} />
                    <polygon points={polyPoints} fill={fill} />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Chess.com File-Anchored Vertical Pawn Promotion Selector */}
          {pendingPromotion && promotionAnchor && (
            <div
              className="absolute inset-0 z-40 bg-black/30"
              onClick={() => setPendingPromotion(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute w-[12.5%] bg-[#F8FAFC] dark:bg-[#262421] rounded-md shadow-2xl border border-[#D4A135]/70 overflow-hidden flex flex-col items-center animate-promo-pop"
                style={{
                  left: `${promotionAnchor.col * 12.5}%`,
                  ...(promotionAnchor.fromTop ? {top: 0} : {bottom: 0}),
                  flexDirection: promotionAnchor.fromTop ? 'column' : 'column-reverse',
                }}
              >
                {(['q', 'n', 'r', 'b'] as PieceSymbol[]).map((promoPiece) => (
                  <button
                    key={promoPiece}
                    type="button"
                    aria-label={`Promote to ${promoPiece}`}
                    onClick={() => {
                      onMove?.({
                        from: pendingPromotion.from,
                        to: pendingPromotion.to,
                        promotion: promoPiece,
                      });
                      setPendingPromotion(null);
                    }}
                    className="w-full aspect-square p-1.5 hover:bg-[#D4A135]/25 transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <PieceSvg
                      type={promoPiece}
                      color={pendingPromotion.color}
                      styleId={settings.pieceStyle}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPendingPromotion(null)}
                  className="w-full py-1.5 bg-[#E5E7EB] hover:bg-[#CBD5E1] text-[#334155] flex items-center justify-center cursor-pointer"
                  title="Cancel promotion"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hand-Drawn Calculation Hint Line Controls & Step Readout */}
      {settings.handDrawHintLines && (
        <div className="flex flex-col gap-1.5 px-2.5 py-2 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawLineMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  drawLineMode
                    ? 'bg-[#EAB308] border-[#CA8A04] text-[#171E2B]'
                    : 'bg-[#21262D] border-[#30363D] text-[#C9D1D9] hover:border-[#EAB308]/60'
                }`}
              >
                <PenTool className="w-3 h-3" />
                {drawLineMode ? 'Drawing Hint Line (Click to Move)' : 'Draw Hint Line'}
              </button>
              <span className="text-[11px] text-[#8B949E] hidden sm:inline">
                {drawLineMode
                  ? 'Drag square to square to sketch your variation.'
                  : 'Sketch calculation arrows by hand.'}
              </span>
            </div>

            {handLines.length > 0 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHandLines((prev) => prev.slice(0, -1))}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#21262D] border border-[#30363D] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  title="Undo last drawn arrow"
                >
                  <RotateCcw className="w-3 h-3" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={() => setHandLines([])}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#21262D] border border-[#30363D] text-[11px] font-semibold text-[#F87171] cursor-pointer whitespace-nowrap"
                  title="Clear drawn line"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>
            )}
          </div>

          {handLines.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#242B35]">
              {handLines.map((step, i) => (
                <span
                  key={`${step.from}-${step.to}-${i}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0D1117] border border-[#2A323D] font-mono text-[11px]"
                >
                  <span className="font-bold text-[#FACC15]">{i + 1}.</span>
                  <span>{step.stepText}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Zero-Rerender 120fps Floating Dragged Piece */}
      {draggingPiece && blindfoldMode !== 'empty' && (
        <div
          ref={dragElRef}
          className="fixed left-0 top-0 z-50 pointer-events-none w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_14px_24px_rgba(0,0,0,0.58)] will-change-transform"
          style={{
            transform: `translate3d(${dragPosRef.current.x}px, ${dragPosRef.current.y}px, 0) translate(-50%, -50%) scale(1.12)`,
          }}
        >
          <PieceSvg
            type={draggingPiece.type}
            color={draggingPiece.color}
            styleId={settings.pieceStyle}
          />
        </div>
      )}
    </div>
  );
}
