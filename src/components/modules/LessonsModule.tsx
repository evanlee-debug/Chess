import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Crown,
  GraduationCap,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
  Unlock,
  X,
} from 'lucide-react';
import {GAMBIT_LIBRARY} from '../../catalog/gambits';
import {CHESS_LESSONS, TACTIC_PATTERNS_20, type TacticPatternLesson} from '../../catalog/lessons';
import {
  TREE_OF_LIFE_MAP,
  TREE_OF_LIFE_NODES,
  getTreeNodeStatus,
  type TreeNodeDef,
} from '../../catalog/skillTree';
import type {BoardArrow, ChessLesson, ChessSettings, GambitLine} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {
  buildPersonalizedLessonPlan,
  saveQuizDetailLocal,
  type QuizResultSummary,
} from '../../utils/quizPersonalization';
import {playChessSound} from '../../utils/sound';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';
import {PlacementQuiz} from '../PlacementQuiz';
import {TreeGambitDrill} from '../TreeGambitDrill';
import {TreeOfLifeGraph} from '../TreeOfLifeGraph';

const TACTICS_20_STORAGE_KEY = 'chess_tactics_20_learned_v1';
const TREE_GAMBITS_STORAGE_KEY = 'chesseon_tree_gambits_v1';

function loadLearnedTactics(): string[] {
  try {
    const raw = window.localStorage.getItem(TACTICS_20_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadMasteredGambits(): string[] {
  try {
    const raw = window.localStorage.getItem(TREE_GAMBITS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseFenPlacement(fen: string): Array<{type: PieceSymbol; color: 'w' | 'b'} | null> {
  const boardPart = fen.split(' ')[0] ?? '';
  const cells: Array<{type: PieceSymbol; color: 'w' | 'b'} | null> = [];
  for (const ch of boardPart) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') {
      const n = Number(ch);
      for (let i = 0; i < n; i++) cells.push(null);
    } else {
      const lower = ch.toLowerCase();
      if (lower === 'p' || lower === 'r' || lower === 'n' || lower === 'b' || lower === 'q' || lower === 'k') {
        cells.push({
          type: lower as PieceSymbol,
          color: ch === ch.toUpperCase() ? 'w' : 'b',
        });
      }
    }
  }
  while (cells.length < 64) cells.push(null);
  return cells.slice(0, 64);
}

function MiniTacticBoard({fen}: {fen: string}) {
  const cells = useMemo(() => parseFenPlacement(fen), [fen]);
  return (
    <div
      className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-lg overflow-hidden border border-[#2A323D] grid grid-cols-8 grid-rows-8 shadow-inner"
      aria-hidden="true"
    >
      {cells.map((piece, idx) => {
        const rank = Math.floor(idx / 8);
        const file = idx % 8;
        const isLight = (rank + file) % 2 === 0;
        return (
          <div
            key={idx}
            className="flex items-center justify-center"
            style={{backgroundColor: isLight ? '#EEEED2' : '#769656'}}
          >
            {piece && (
              <div className="w-[88%] h-[88%]">
                <PieceSvg type={piece.type} color={piece.color} styleId="staunton" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

function randomSquare(): Square {
  const f = FILES[Math.floor(Math.random() * 8)];
  const r = Math.floor(Math.random() * 8) + 1;
  return `${f}${r}` as Square;
}

interface BasicTopic {
  id: string;
  title: string;
  category: 'Pieces' | 'Special Rules' | 'Winning & Draws';
  piece?: PieceSymbol;
  points?: string;
  fen: string;
  summary: string;
  rules: string[];
  tryPrompt: string;
  arrows?: BoardArrow[];
}

const BASIC_TOPICS: BasicTopic[] = [
  {
    id: 'pawn',
    title: 'The Pawn',
    category: 'Pieces',
    piece: 'p',
    points: '1 pt',
    fen: '4k3/8/8/3p4/8/8/4P3/4K3 w - - 0 1',
    summary:
      'Pawns move straight forward, capture diagonally forward, and never move backward.',
    rules: [
      'Moves 1 square forward at a time (or 2 squares forward on its very first move from rank 2).',
      'Captures 1 square diagonally forward — it cannot capture straight ahead.',
      'Reaching the 8th rank promotes the Pawn into a Queen, Rook, Bishop, or Knight.',
    ],
    tryPrompt: 'Click the White pawn on e2 to see its 1-square or 2-square opening step!',
    arrows: [{from: 'e2', to: 'e4', color: 'green'}],
  },
  {
    id: 'rook',
    title: 'The Rook',
    category: 'Pieces',
    piece: 'r',
    points: '5 pts',
    fen: '4k3/8/8/3p4/8/8/3R4/4K3 w - - 0 1',
    summary:
      'Rooks command open files and ranks, sliding any number of unobstructed squares horizontally or vertically.',
    rules: [
      'Moves straight up, down, left, or right as many open squares as desired.',
      'Cannot jump over friendly or enemy pieces; stops on the square of an enemy piece to capture it.',
      'Works together with the King in the special Castling move.',
    ],
    tryPrompt: 'Move the White Rook on d2 up the d-file to capture the Black pawn on d5.',
    arrows: [{from: 'd2', to: 'd5', color: 'green'}],
  },
  {
    id: 'knight',
    title: 'The Knight',
    category: 'Pieces',
    piece: 'n',
    points: '3 pts',
    fen: '4k3/8/8/3p4/3PPP2/3PNP2/3PPP2/4K3 w - - 0 1',
    summary:
      'The Knight leaps in an L-shape and is the only piece on the board that can jump over other pieces.',
    rules: [
      'Moves 2 squares in one direction and 1 square perpendicular (an "L" shape).',
      'Always lands on the opposite square color from where it started.',
      'Can leap directly over friendly and enemy pieces blocking its path.',
    ],
    tryPrompt: 'Even surrounded by friendly pawns, the e3 Knight can jump out to capture d5 or reach c4/g4!',
    arrows: [{from: 'e3', to: 'd5', color: 'green'}],
  },
  {
    id: 'bishop',
    title: 'The Bishop',
    category: 'Pieces',
    piece: 'b',
    points: '3 pts',
    fen: '4k3/8/8/5p2/8/3B4/8/4K3 w - - 0 1',
    summary:
      'Bishops glide diagonally across the board and stay on their starting square color for the entire game.',
    rules: [
      'Moves any number of empty squares diagonally.',
      'A light-squared Bishop can never reach dark squares (and vice versa).',
      'Two Bishops working together cover all 64 squares.',
    ],
    tryPrompt: 'Slide the light-squared Bishop from d3 diagonally to capture the pawn on f5.',
    arrows: [{from: 'd3', to: 'f5', color: 'green'}],
  },
  {
    id: 'queen',
    title: 'The Queen',
    category: 'Pieces',
    piece: 'q',
    points: '9 pts',
    fen: '4k3/8/8/5p2/8/3Q4/8/4K3 w - - 0 1',
    summary:
      'The most powerful piece on the board, combining the straight lines of a Rook and the diagonals of a Bishop.',
    rules: [
      'Moves any number of unobstructed squares horizontally, vertically, or diagonally.',
      'Cannot jump over pieces like a Knight.',
      'Worth 9 points — avoid exposing her early to enemy minor pieces.',
    ],
    tryPrompt: 'Click the Queen on d3 to see all 8 directions she controls across the board.',
    arrows: [{from: 'd3', to: 'f5', color: 'green'}],
  },
  {
    id: 'king',
    title: 'The King',
    category: 'Pieces',
    piece: 'k',
    points: 'Vital',
    fen: '4k3/8/8/8/8/3K4/8/8 w - - 0 1',
    summary:
      'The King moves 1 square in any direction and must never step into check.',
    rules: [
      'Moves 1 square horizontally, vertically, or diagonally.',
      'Can never move onto a square attacked by an enemy piece (and two Kings can never touch).',
      'If your King is attacked and cannot escape, it is Checkmate and the game ends.',
    ],
    tryPrompt: 'Move the King on d3 one square in any safe direction.',
  },
  {
    id: 'castling',
    title: 'Castling (O-O & O-O-O)',
    category: 'Special Rules',
    piece: 'r',
    fen: '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1',
    summary:
      'Castling is the only move where two pieces move at once — tucking your King into safety and activating a Rook.',
    rules: [
      'Move your King 2 squares toward either Rook (e1→g1 for Kingside O-O, or e1→c1 for Queenside O-O-O); the Rook hops over the King.',
      'Neither the King nor the chosen Rook may have moved previously in the game.',
      'All squares between the King and Rook must be completely empty.',
      'Your King cannot currently be in check, pass through check, or land in check.',
    ],
    tryPrompt: 'Drag or click your King from e1 to g1 (or c1) to castle!',
    arrows: [
      {from: 'e1', to: 'g1', color: 'green'},
      {from: 'e1', to: 'c1', color: 'blue'},
    ],
  },
  {
    id: 'en-passant',
    title: 'En Passant (In Passing)',
    category: 'Special Rules',
    piece: 'p',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    summary:
      'A special pawn capture when an enemy pawn uses its two-square first move to skip right past your pawn.',
    rules: [
      'When your pawn sits on the 5th rank (for White) and an enemy pawn moves 2 squares from its start to land directly beside you (e.g., d7→d5 next to e5)...',
      'You may capture that pawn diagonally onto the square it skipped over (e5→d6), removing the d5 pawn.',
      'You MUST make the En Passant capture immediately on the very next turn, or the right is lost.',
    ],
    tryPrompt: 'Black just moved d7→d5. Capture en passant by moving your e5 pawn to d6!',
    arrows: [{from: 'e5', to: 'd6', color: 'yellow'}],
  },
  {
    id: 'promotion',
    title: 'Pawn Promotion',
    category: 'Special Rules',
    piece: 'q',
    fen: '4k3/2P5/8/8/8/8/8/4K3 w - - 0 1',
    summary:
      'A humble pawn that reaches the far end of the board transforms into a major or minor piece.',
    rules: [
      'Reach the 8th rank (White) or 1st rank (Black) with any Pawn.',
      'Choose to promote into a Queen, Rook, Bishop, or Knight — even if you already have a Queen on the board!',
      'Promote to a Knight ("underpromotion") in rare cases to give an immediate fork or avoid stalemate.',
    ],
    tryPrompt: 'Push the c7 pawn to c8 and choose your promotion piece in the modal!',
    arrows: [{from: 'c7', to: 'c8', color: 'green'}],
  },
  {
    id: 'checkmate-draws',
    title: 'Check, Checkmate & Draws',
    category: 'Winning & Draws',
    piece: 'k',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    summary:
      'Learn how games are won by Checkmate and the 4 official ways a chess game ends in a Draw.',
    rules: [
      'Check: The King is attacked. You must get out of check by moving the King, blocking, or capturing the attacker.',
      'Checkmate (Win): The King is in check and has zero legal moves to escape.',
      'Stalemate (Draw): The player to move is NOT in check, yet has zero legal moves.',
      'Other Draws: Threefold Repetition (same position 3 times), 50-Move Rule (50 moves without pawn push or capture), and Insufficient Material (e.g., King vs King).',
    ],
    tryPrompt: 'Deliver a classic back-rank Checkmate right now by moving Rook e1 → e8!',
    arrows: [{from: 'e1', to: 'e8', color: 'red'}],
  },
];

interface LessonRowGroup {
  rowId: string;
  rowTitle: string;
  rowSubtitle: string;
  rowOrder: number;
  lessons: ChessLesson[];
}

interface LessonsModuleProps {
  settings: ChessSettings;
  completedLessons: string[];
  masteryMap?: Record<string, number>;
  playerElo?: number;
  userUid?: string;
  onCompleteLesson: (lessonId: string) => void;
  onSaveQuizResult?: (summary: QuizResultSummary) => void;
  onOpenCheckmates?: () => void;
}

export function LessonsModule({
  settings,
  completedLessons,
  masteryMap = {},
  playerElo = 600,
  userUid,
  onCompleteLesson,
  onSaveQuizResult,
  onOpenCheckmates,
}: LessonsModuleProps) {
  const [tab, setTab] = useState<'path' | 'tactics20' | 'basics' | 'vision'>('path');
  const [freeBrowseMode, setFreeBrowseMode] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);

  // 20 Tactical Patterns & Tree Gambits State
  const [learnedTactics, setLearnedTactics] = useState<string[]>(() => loadLearnedTactics());
  const [masteredGambits, setMasteredGambits] = useState<string[]>(() => loadMasteredGambits());
  const [activeTreeNodeId, setActiveTreeNodeId] = useState<string | null>(null);
  const [activeStageKind, setActiveStageKind] = useState<'lesson' | 'gambit'>('lesson');

  useEffect(() => {
    try {
      window.localStorage.setItem(TREE_GAMBITS_STORAGE_KEY, JSON.stringify(masteredGambits));
    } catch {
      // ignore storage failure
    }
  }, [masteredGambits]);

  const markGambitMastered = useCallback((lineId: string) => {
    setMasteredGambits((prev) => (prev.includes(lineId) ? prev : [...prev, lineId]));
  }, []);

  const completedTreeNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (const node of TREE_OF_LIFE_NODES) {
      if (node.kind === 'lesson' && completedLessons.includes(node.refId)) set.add(node.id);
      if (node.kind === 'tactic' && learnedTactics.includes(node.refId)) set.add(node.id);
      if (node.kind === 'gambit' && masteredGambits.includes(node.refId)) set.add(node.id);
    }
    return set;
  }, [completedLessons, learnedTactics, masteredGambits]);

  // Personalized study plan derived from synced quiz profile + completed progress
  const personalizedPlan = useMemo(
    () => buildPersonalizedLessonPlan(masteryMap, completedLessons, learnedTactics, playerElo),
    [completedLessons, learnedTactics, masteryMap, playerElo],
  );
  const recommendedLessonIds = useMemo(
    () => new Set(personalizedPlan.recommendedLessons.filter((r) => !r.completed).slice(0, 3).map((r) => r.lesson.id)),
    [personalizedPlan.recommendedLessons],
  );
  const [activeTacticIdx, setActiveTacticIdx] = useState(0);
  const activeTactic: TacticPatternLesson =
    TACTIC_PATTERNS_20[activeTacticIdx] ?? TACTIC_PATTERNS_20[0];
  const tacticOrientation = useMemo<'w' | 'b'>(
    () => new Chess(activeTactic.fen).turn(),
    [activeTactic.fen],
  );
  const tacticChessRef = useRef(new Chess(activeTactic.fen));
  const [tacticFen, setTacticFen] = useState(activeTactic.fen);
  const [tacticPly, setTacticPly] = useState(0);
  const [tacticSolved, setTacticSolved] = useState(false);
  const [tacticFeedback, setTacticFeedback] = useState<string>(activeTactic.subtitle);
  const [tacticHintArrows, setTacticHintArrows] = useState<BoardArrow[]>([]);
  const [tacticLastMove, setTacticLastMove] = useState<{from: string; to: string} | null>(null);
  const tacticStageRef = useRef<HTMLDivElement | null>(null);
  const tacticReplyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(TACTICS_20_STORAGE_KEY, JSON.stringify(learnedTactics));
    } catch {
      // ignore storage failure
    }
  }, [learnedTactics]);

  useEffect(() => {
    if (tacticReplyTimerRef.current !== null) {
      window.clearTimeout(tacticReplyTimerRef.current);
      tacticReplyTimerRef.current = null;
    }
    const c = new Chess(activeTactic.fen);
    tacticChessRef.current = c;
    setTacticFen(c.fen());
    setTacticPly(0);
    setTacticSolved(false);
    setTacticFeedback(activeTactic.subtitle);
    setTacticHintArrows([]);
    setTacticLastMove(null);
    return () => {
      if (tacticReplyTimerRef.current !== null) {
        window.clearTimeout(tacticReplyTimerRef.current);
        tacticReplyTimerRef.current = null;
      }
    };
  }, [activeTactic]);

  const markTacticLearned = useCallback((id: string) => {
    setLearnedTactics((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const selectTacticPattern = useCallback((idx: number) => {
    setActiveTacticIdx(idx);
    window.setTimeout(() => {
      tacticStageRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }, 60);
  }, []);

  const resetActiveTactic = useCallback(() => {
    if (tacticReplyTimerRef.current !== null) {
      window.clearTimeout(tacticReplyTimerRef.current);
      tacticReplyTimerRef.current = null;
    }
    const c = new Chess(activeTactic.fen);
    tacticChessRef.current = c;
    setTacticFen(c.fen());
    setTacticPly(0);
    setTacticSolved(false);
    setTacticFeedback(activeTactic.subtitle);
    setTacticHintArrows([]);
    setTacticLastMove(null);
  }, [activeTactic]);

  const handleTacticMove = useCallback(
    (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
      if (tacticSolved || tacticPly % 2 === 1) return false;
      const expectedSan = activeTactic.line[tacticPly];
      if (!expectedSan) return false;

      const c = tacticChessRef.current;
      const probe = new Chess(c.fen());
      let attempted;
      try {
        attempted = probe.move(moveInput);
      } catch {
        return false;
      }
      if (!attempted) return false;

      if (attempted.san !== expectedSan) {
        playChessSound('wrong', settings);
        setTacticFeedback(`Not quite (${attempted.san}). Hint: ${activeTactic.hint}`);
        notifyApp({
          kind: 'warning',
          title: `Try Again (${attempted.san})`,
          subtitle: activeTactic.hint,
        });
        return false;
      }

      c.move(moveInput);
      setTacticFen(c.fen());
      setTacticLastMove({from: attempted.from, to: attempted.to});
      setTacticHintArrows([]);

      const nextPly = tacticPly + 1;
      if (nextPly >= activeTactic.line.length) {
        setTacticPly(nextPly);
        setTacticSolved(true);
        setTacticFeedback(activeTactic.explanation);
        playChessSound('correct', settings);
        markTacticLearned(activeTactic.id);
        notifyApp({
          kind: 'win',
          title: `Tactic Mastered: ${activeTactic.title}!`,
          subtitle: activeTactic.explanation,
        });
        return true;
      }

      setTacticPly(nextPly);
      setTacticFeedback(`Nice! ${attempted.san} played — watch the forced response...`);
      playChessSound('correct', settings);
      notifyApp({
        kind: 'correct',
        title: `Correct: ${attempted.san}!`,
        subtitle: 'Nice tactical eye — finish the sequence.',
      });

      const replySan = activeTactic.line[nextPly];
      tacticReplyTimerRef.current = window.setTimeout(() => {
        tacticReplyTimerRef.current = null;
        try {
          const replyMove = c.move(replySan);
          if (!replyMove) return;
          setTacticFen(c.fen());
          setTacticLastMove({from: replyMove.from, to: replyMove.to});
          const afterReplyPly = nextPly + 1;
          setTacticPly(afterReplyPly);
          playChessSound(replyMove.captured ? 'capture' : 'move', settings);
          if (afterReplyPly >= activeTactic.line.length) {
            setTacticSolved(true);
            setTacticFeedback(activeTactic.explanation);
            markTacticLearned(activeTactic.id);
            notifyApp({
              kind: 'win',
              title: `Tactic Mastered: ${activeTactic.title}!`,
              subtitle: activeTactic.explanation,
            });
          } else {
            setTacticFeedback(`Opponent forced: ${replyMove.san}. Now find the winning follow-up!`);
          }
        } catch {
          // ignore
        }
      }, 320);

      return true;
    },
    [activeTactic, markTacticLearned, settings, tacticPly, tacticSolved],
  );

  const showTacticHint = useCallback(() => {
    if (tacticSolved || tacticPly % 2 === 1) return;
    const expectedSan = activeTactic.line[tacticPly];
    if (!expectedSan) return;
    const probe = new Chess(tacticChessRef.current.fen());
    try {
      const m = probe.move(expectedSan);
      if (m) {
        setTacticHintArrows([{from: m.from, to: m.to, color: 'green'}]);
        setTacticFeedback(`Hint: ${activeTactic.hint}`);
      }
    } catch {
      // ignore
    }
  }, [activeTactic.hint, activeTactic.line, tacticPly, tacticSolved]);

  // Group lessons by sequential Row
  const rows = useMemo<LessonRowGroup[]>(() => {
    const map = new Map<string, LessonRowGroup>();
    for (const lesson of CHESS_LESSONS) {
      const existing = map.get(lesson.rowId);
      if (existing) {
        existing.lessons.push(lesson);
      } else {
        map.set(lesson.rowId, {
          rowId: lesson.rowId,
          rowTitle: lesson.rowTitle,
          rowSubtitle: lesson.rowSubtitle,
          rowOrder: lesson.rowOrder,
          lessons: [lesson],
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.rowOrder - b.rowOrder)
      .map((r) => ({
        ...r,
        lessons: [...r.lessons].sort((a, b) => a.nodeOrder - b.nodeOrder),
      }));
  }, []);

  // Compute current sequential frontier (first uncompleted lesson in order)
  const frontierIdx = useMemo(() => {
    const idx = CHESS_LESSONS.findIndex((l) => !completedLessons.includes(l.id));
    return idx === -1 ? CHESS_LESSONS.length - 1 : idx;
  }, [completedLessons]);

  const isLessonUnlocked = useCallback(
    (idx: number) => {
      if (freeBrowseMode || idx === 0) return true;
      const lesson = CHESS_LESSONS[idx];
      if (completedLessons.includes(lesson.id)) return true;
      // Unlocked if previous lesson is complete OR it sits at/before current frontier
      const prev = CHESS_LESSONS[idx - 1];
      return Boolean(prev && completedLessons.includes(prev.id));
    },
    [completedLessons, freeBrowseMode],
  );

  // Interactive Lesson Player State (defaults to top personalized lesson when quiz exists)
  const [lessonIdx, setLessonIdx] = useState(() => {
    if (personalizedPlan.hasQuiz) {
      const topRec = personalizedPlan.recommendedLessons.find((r) => !r.completed);
      if (topRec) return topRec.lessonIndex;
    }
    return frontierIdx;
  });
  const [stepIdx, setStepIdx] = useState(0);
  const activeLesson = CHESS_LESSONS[lessonIdx] ?? CHESS_LESSONS[0];
  const activeStep = activeLesson.steps[stepIdx] ?? activeLesson.steps[0];
  const stepOrientation = useMemo<'w' | 'b'>(
    () => new Chess(activeStep.fen).turn(),
    [activeStep.fen],
  );

  const chessRef = useRef(new Chess(activeStep.fen));
  const [fen, setFen] = useState(activeStep.fen);
  const [stepSolved, setStepSolved] = useState(false);
  const [feedback, setFeedback] = useState<string>(activeStep.instruction);
  const [hintArrows, setHintArrows] = useState<BoardArrow[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const lessonStageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const c = new Chess(activeStep.fen);
    chessRef.current = c;
    setFen(c.fen());
    setStepSolved(false);
    setFeedback(activeStep.instruction);
    setHintArrows([]);
    setLastMove(null);
  }, [activeStep]);

  const selectLesson = (idx: number) => {
    setLessonIdx(idx);
    setStepIdx(0);
    window.setTimeout(() => {
      lessonStageRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }, 60);
  };

  const handleLessonMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (stepSolved) return false;
    const c = chessRef.current;
    const probe = new Chess(c.fen());
    let attempted;
    try {
      attempted = probe.move(moveInput);
    } catch {
      return false;
    }
    if (!attempted) return false;

    const isMatch = activeStep.targetMoves.includes(attempted.san);
    if (isMatch) {
      c.move(moveInput);
      setFen(c.fen());
      setLastMove({from: attempted.from, to: attempted.to});
      setHintArrows([]);
      setStepSolved(true);
      setFeedback(activeStep.successNote);
      playChessSound('correct', settings);

      if (stepIdx === activeLesson.steps.length - 1) {
        onCompleteLesson(activeLesson.id);
        notifyApp({
          kind: 'win',
          title: `Lesson Complete: ${activeLesson.title}!`,
          subtitle: activeStep.successNote,
          push: true,
        });
      } else {
        notifyApp({
          kind: 'correct',
          title: `Right Move: ${attempted.san}!`,
          subtitle: activeStep.successNote,
        });
      }
      return true;
    } else {
      playChessSound('wrong', settings);
      setFeedback(`Not quite (${attempted.san}). Hint: ${activeStep.hint}`);
      notifyApp({
        kind: 'warning',
        title: `Not Quite (${attempted.san})`,
        subtitle: activeStep.hint,
      });
      return false;
    }
  };

  const showHint = () => {
    const targetSan = activeStep.targetMoves[0];
    const probe = new Chess(chessRef.current.fen());
    try {
      const m = probe.move(targetSan);
      if (m) {
        setHintArrows([{from: m.from, to: m.to, color: 'green'}]);
      }
    } catch {
      // ignore
    }
  };

  // Basics Guide State
  const [selectedBasicId, setSelectedBasicId] = useState<string>(BASIC_TOPICS[0].id);
  const activeBasic = useMemo(
    () => BASIC_TOPICS.find((t) => t.id === selectedBasicId) ?? BASIC_TOPICS[0],
    [selectedBasicId],
  );
  const basicChessRef = useRef(new Chess(activeBasic.fen));
  const [basicFen, setBasicFen] = useState(activeBasic.fen);
  const [basicLastMove, setBasicLastMove] = useState<{from: string; to: string} | null>(null);
  const [basicStatus, setBasicStatus] = useState<string>(activeBasic.tryPrompt);

  useEffect(() => {
    const c = new Chess(activeBasic.fen);
    basicChessRef.current = c;
    setBasicFen(c.fen());
    setBasicLastMove(null);
    setBasicStatus(activeBasic.tryPrompt);
  }, [activeBasic]);

  const handleBasicMove = (moveInput: {
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
  }) => {
    const c = basicChessRef.current;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setBasicFen(c.fen());
      setBasicLastMove({from: m.from, to: m.to});

      if (c.isCheckmate()) {
        playChessSound('gameEnd', settings);
        setBasicStatus(`Checkmate with ${m.san}! Click Reset Demo to try again.`);
        notifyApp({
          kind: 'win',
          title: `Checkmate (${m.san})!`,
          subtitle: 'You nailed the basics demo!',
        });
      } else if (c.isCheck()) {
        playChessSound('check', settings);
        setBasicStatus(`Played ${m.san} — Check!`);
      } else if (m.san.startsWith('O-O')) {
        playChessSound('castle', settings);
        setBasicStatus(`Castled (${m.san})! Notice how both King and Rook moved together.`);
      } else if (m.captured) {
        playChessSound('capture', settings);
        setBasicStatus(`Captured with ${m.san}!`);
      } else {
        playChessSound('move', settings);
        setBasicStatus(`Moved ${m.san}. Click Reset Demo anytime to practice again.`);
      }
      return true;
    } catch {
      return false;
    }
  };

  // Vision / Coordinate Trainer State (30-second drill)
  const [visionActive, setVisionActive] = useState(false);
  const [visionFinished, setVisionFinished] = useState(false);
  const [visionTime, setVisionTime] = useState(30);
  const [targetSq, setTargetSq] = useState<Square>(() => randomSquare());
  const [visionHits, setVisionHits] = useState(0);
  const [visionAttempts, setVisionAttempts] = useState(0);
  const [visionBest, setVisionBest] = useState(0);
  const [visionFlash, setVisionFlash] = useState<Record<string, string>>({});
  const [visionPerspective, setVisionPerspective] = useState<'w' | 'b'>('w');

  useEffect(() => {
    if (!visionActive || visionFinished) return;
    const id = window.setInterval(() => {
      setVisionTime((t) => {
        if (t <= 1) {
          setVisionActive(false);
          setVisionFinished(true);
          setVisionBest((b) => Math.max(b, visionHits));
          playChessSound('gameEnd', settings);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [settings, visionActive, visionFinished, visionHits]);

  const startVision = () => {
    setVisionActive(true);
    setVisionFinished(false);
    setVisionTime(30);
    setVisionHits(0);
    setVisionAttempts(0);
    setVisionFlash({});
    setTargetSq(randomSquare());
    playChessSound('gameStart', settings);
  };

  const handleVisionSquareClick = useCallback(
    (sq: Square) => {
      if (!visionActive || visionFinished) return;
      setVisionAttempts((a) => a + 1);
      if (sq === targetSq) {
        const nextHits = visionHits + 1;
        setVisionHits(nextHits);
        setVisionBest((b) => Math.max(b, nextHits));
        setVisionFlash({[sq]: 'rgba(34, 197, 94, 0.58)'});
        playChessSound('correct', settings);
        setTargetSq(randomSquare());
      } else {
        setVisionFlash({
          [sq]: 'rgba(239, 68, 68, 0.58)',
          [targetSq]: 'rgba(234, 179, 8, 0.45)',
        });
        playChessSound('wrong', settings);
      }
      window.setTimeout(() => setVisionFlash({}), 260);
    },
    [settings, targetSq, visionActive, visionFinished, visionHits],
  );

  const visionEmptyFen = useMemo(() => '8/8/8/8/8/8/8/8 w - - 0 1', []);

  const validCompletedCount = useMemo(
    () => CHESS_LESSONS.filter((l) => completedLessons.includes(l.id)).length,
    [completedLessons],
  );
  const completedRowsCount = useMemo(
    () =>
      rows.filter((r) => r.lessons.every((l) => completedLessons.includes(l.id))).length,
    [completedLessons, rows],
  );

  return (
    <div className="space-y-5">
      {/* Sub-mode Toggle & Curriculum Progress */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-[#161B22] border border-[#2A323D] rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('path')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'path'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'bg-[#0D1117] text-[#9BA6B2] border border-[#242B35] hover:text-[#F0F3F6]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Mastery Path ({CHESS_LESSONS.length} Lessons)
          </button>
          <button
            type="button"
            onClick={() => setTab('tactics20')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'tactics20'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'bg-[#0D1117] text-[#9BA6B2] border border-[#242B35] hover:text-[#F0F3F6]'
            }`}
          >
            <Lightbulb className="w-4 h-4" />
            20 Patterns (Tactics)
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                tab === 'tactics20'
                  ? 'bg-[#052E16]/20 text-[#052E16]'
                  : 'bg-[#161B22] text-[#FACC15]'
              }`}
            >
              {learnedTactics.length}/20
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('basics')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'basics'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'bg-[#0D1117] text-[#9BA6B2] border border-[#242B35] hover:text-[#F0F3F6]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Piece Sandbox & Rules
          </button>
          <button
            type="button"
            onClick={() => setTab('vision')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'vision'
                ? 'bg-[#22C55E] text-[#052E16]'
                : 'bg-[#0D1117] text-[#9BA6B2] border border-[#242B35] hover:text-[#F0F3F6]'
            }`}
          >
            <Compass className="w-4 h-4" />
            Vision / Coordinate Trainer
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {tab === 'path' && (
            <button
              type="button"
              onClick={() => setFreeBrowseMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                freeBrowseMode
                  ? 'bg-[#2A2210] border-[#D4A135] text-[#FACC15]'
                  : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6]'
              }`}
              title="Sequential mode unlocks each lesson as you finish the previous one. Free Browse opens every lesson immediately."
            >
              {freeBrowseMode ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {freeBrowseMode ? 'All Rows Unlocked' : 'Sequential Progression'}
            </button>
          )}
          <span className="text-xs font-mono text-[#FACC15] tabular-nums font-bold">
            {tab === 'tactics20'
              ? `${learnedTactics.length} / 20 Patterns Learned`
              : `${validCompletedCount} / ${CHESS_LESSONS.length} Completed · ${completedRowsCount}/${rows.length} Crowns`}
          </span>
        </div>
      </div>

      {/* Personalized Quiz Study Plan Banner */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#FACC15]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{personalizedPlan.hasQuiz ? 'Personalized For You' : 'Diagnostic Calibration'}</span>
              {personalizedPlan.hasQuiz && (
                <span className="text-[#9BA6B2] normal-case tracking-normal">
                  · {personalizedPlan.calibratedElo} Elo · {personalizedPlan.goalLabel}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#F0F3F6] leading-snug">
              {personalizedPlan.headline}
            </h2>
            <p className="text-xs text-[#9BA6B2] leading-relaxed max-w-2xl">
              {personalizedPlan.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowQuizModal(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#141005] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer touch-manipulation"
          >
            <Target className="w-4 h-4" />
            {personalizedPlan.hasQuiz ? 'Retake 40-Puzzle Quiz' : 'Take 40-Puzzle Skill Quiz'}
          </button>
        </div>

        {personalizedPlan.hasQuiz && (
          <div className="space-y-3 pt-1">
            {/* Compact 6-Domain Skill Meters */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {personalizedPlan.domainRows.map((row) => (
                <div
                  key={row.domain}
                  className="p-2.5 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                    <span className="text-[#C9D1D9] truncate">{row.shortLabel}</span>
                    <span className="font-mono tabular-nums" style={{color: row.accentColor}}>
                      {row.quizScore}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1E242D] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, row.quizScore)}%`,
                        backgroundColor: row.accentColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-1 text-[9px] font-semibold">
                    {row.status === 'gap' ? (
                      <span className="text-[#F87171] flex items-center gap-0.5 truncate">
                        <ShieldAlert className="w-3 h-3 shrink-0" />
                        Blind Spot
                      </span>
                    ) : row.status === 'needs-work' ? (
                      <span className="text-[#FBBF24] truncate">Focus First</span>
                    ) : row.status === 'hidden-strength' ? (
                      <span className="text-[#38BDF8] truncate">Hidden Strength</span>
                    ) : row.status === 'strong' ? (
                      <span className="text-[#4ADE80] truncate">Strong</span>
                    ) : (
                      <span className="text-[#8B949E] truncate">Building</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Top 3 Recommended Lessons Quick Launch */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {personalizedPlan.recommendedLessons.slice(0, 3).map((item, idx) => (
                <button
                  key={item.lesson.id}
                  type="button"
                  onClick={() => {
                    setTab('path');
                    selectLesson(item.lessonIndex);
                  }}
                  className="min-h-[68px] p-3 rounded-xl bg-[#0D1117] hover:bg-[#1C222B] border border-[#2A323D] hover:border-[#D4A135]/70 text-left flex items-start gap-2.5 cursor-pointer touch-manipulation"
                >
                  <div className="w-6 h-6 rounded-lg bg-[#2A2210] border border-[#D4A135]/60 text-[#FACC15] font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#F0F3F6] truncate">
                        {item.lesson.title}
                      </span>
                      {item.completed && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-[#9BA6B2] leading-snug mt-0.5 line-clamp-2">
                      {item.reason}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {personalizedPlan.showBasicsFirst && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#13222E] border border-[#38BDF8]/40 text-xs text-[#BAE6FD]">
                <span>
                  Tip: Start with our interactive Piece Rules & Special Moves sandbox to lock in fundamentals.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTab('basics');
                    if (personalizedPlan.recommendedBasics[0]) {
                      setSelectedBasicId(personalizedPlan.recommendedBasics[0]);
                    }
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-[#38BDF8] text-[#082F49] text-[11px] font-extrabold cursor-pointer touch-manipulation"
                >
                  Open Rules Sandbox
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full-Screen Responsive Skill Quiz Modal */}
      {showQuizModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Adaptive Chess Placement & Lesson Quiz"
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm overflow-y-auto animate-backdrop-in"
        >
          <div className="min-h-dvh flex items-start sm:items-center justify-center p-2.5 sm:p-5 lg:p-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="w-full max-w-[1040px] rounded-2xl bg-[#161B22] border border-[#30363D] shadow-2xl p-4 sm:p-6 lg:p-8 space-y-4 animate-modal-in">
              <div className="flex items-center justify-between gap-2 border-b border-[#242B35] pb-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#F0F3F6]">
                    Adaptive 40-Puzzle Skill Check
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[#9BA6B2]">
                    Re-calibrates your strengths and updates your personalized lesson order
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuizModal(false)}
                  aria-label="Close quiz"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0D1117] hover:bg-[#21262D] border border-[#30363D] flex items-center justify-center text-[#9BA6B2] hover:text-white cursor-pointer touch-manipulation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <PlacementQuiz
                settings={settings}
                busy={false}
                backLabel="Cancel"
                confirmLabel={(elo) => `Save ${elo} Elo Profile & Update My Lessons`}
                onBackToDetails={() => setShowQuizModal(false)}
                onCompleteQuiz={(summary) => {
                  saveQuizDetailLocal(userUid, summary);
                  onSaveQuizResult?.(summary);
                  setShowQuizModal(false);
                  const nextPlan = buildPersonalizedLessonPlan(
                    {...masteryMap, ...summary.masteryPatch},
                    completedLessons,
                    learnedTactics,
                    summary.calibratedElo,
                  );
                  const firstRec = nextPlan.recommendedLessons.find((r) => !r.completed);
                  if (firstRec) {
                    setTab('path');
                    selectLesson(firstRec.lessonIndex);
                  }
                  notifyApp({
                    kind: 'win',
                    title: 'Lessons Personalized!',
                    subtitle: `Calibrated at ${summary.calibratedElo} Elo · #1 Focus: ${nextPlan.focusDomains[0]?.label ?? 'Tactics'}.`,
                  });
                }}
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'path' ? (
        <div className="space-y-6">
          {/* Interactive Active Node Studio (Lesson OR Gambit Variation Drill) */}
          {(() => {
            const activeGambitNode =
              activeStageKind === 'gambit' && activeTreeNodeId
                ? TREE_OF_LIFE_MAP[activeTreeNodeId] ?? null
                : null;
            const activeGambitLine: GambitLine | null = activeGambitNode
              ? GAMBIT_LIBRARY.find((g) => g.id === activeGambitNode.refId) ?? null
              : null;

            if (activeGambitNode && activeGambitLine) {
              const nextUnlockedAfterGambit = TREE_OF_LIFE_NODES.find((n) => {
                if (n.id === activeGambitNode.id) return false;
                if (completedTreeNodeIds.has(n.id)) return false;
                const st = getTreeNodeStatus(
                  n,
                  new Set([...completedTreeNodeIds, activeGambitNode.id]),
                  null,
                  new Set(),
                  !freeBrowseMode,
                );
                return st.unlocked && n.requires.includes(activeGambitNode.id);
              }) ?? TREE_OF_LIFE_NODES.find((n) => !completedTreeNodeIds.has(n.id) && n.id !== activeGambitNode.id);

              return (
                <div ref={lessonStageRef}>
                  <TreeGambitDrill
                    line={activeGambitLine}
                    variationTag={activeGambitNode.variationTag}
                    settings={settings}
                    alreadyMastered={masteredGambits.includes(activeGambitLine.id)}
                    onMastered={markGambitMastered}
                    nextNodeTitle={nextUnlockedAfterGambit?.title}
                    onNextNode={
                      nextUnlockedAfterGambit
                        ? () => {
                            setActiveTreeNodeId(nextUnlockedAfterGambit.id);
                            if (nextUnlockedAfterGambit.kind === 'lesson') {
                              const idx = CHESS_LESSONS.findIndex(
                                (l) => l.id === nextUnlockedAfterGambit.refId,
                              );
                              if (idx >= 0) {
                                setActiveStageKind('lesson');
                                selectLesson(idx);
                              }
                            } else if (nextUnlockedAfterGambit.kind === 'tactic') {
                              const idx = TACTIC_PATTERNS_20.findIndex(
                                (t) => t.id === nextUnlockedAfterGambit.refId,
                              );
                              if (idx >= 0) {
                                setTab('tactics20');
                                selectTacticPattern(idx);
                              }
                            } else {
                              setActiveStageKind('gambit');
                            }
                          }
                        : undefined
                    }
                  />
                </div>
              );
            }

            return (
          <div
            ref={lessonStageRef}
            className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-6 space-y-2.5">
              <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
                  <span className="font-bold text-[#22C55E]">
                    {activeLesson.title} · Exercise {stepIdx + 1}/{activeLesson.steps.length}
                  </span>
                  <span className="text-[#FACC15] inline-flex items-center gap-1 normal-case tracking-normal font-bold">
                    <span
                      className={`w-2.5 h-2.5 rounded-sm border border-[#4B5563] ${
                        stepOrientation === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
                      }`}
                    />
                    {stepOrientation === 'w' ? 'White' : 'Black'} to move
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-[#F0F3F6] leading-snug">
                  {activeStep.title}
                </div>
                {!stepSolved && (
                  <p className="text-[11px] text-[#C9D1D9] leading-snug">{feedback}</p>
                )}
              </div>

              {stepSolved && (
                <div className="p-3 rounded-xl bg-[#12261C] border border-[#22C55E]/60 text-[#BBF7D0] flex flex-wrap items-center justify-between gap-2 animate-modal-in">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <div className="min-w-0 text-xs">
                      <div className="font-extrabold">Correct!</div>
                      <div className="text-[11px] opacity-90 line-clamp-2">{feedback}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (stepIdx + 1 < activeLesson.steps.length) {
                        setStepIdx((s) => s + 1);
                      } else if (lessonIdx + 1 < CHESS_LESSONS.length) {
                        setLessonIdx((l) => l + 1);
                        setStepIdx(0);
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {stepIdx + 1 < activeLesson.steps.length ? (
                      <>
                        Next ({stepIdx + 2}/{activeLesson.steps.length})
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    ) : lessonIdx + 1 < CHESS_LESSONS.length ? (
                      <>
                        Next Lesson
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <Award className="w-3.5 h-3.5" />
                        Mastered!
                      </>
                    )}
                  </button>
                </div>
              )}

              <InteractiveChessboard
                fen={fen}
                settings={settings}
                orientation={stepOrientation}
                interactive={!stepSolved}
                allowedColor={stepOrientation}
                lastMove={lastMove}
                extraArrows={hintArrows}
                onMove={handleLessonMove}
              />
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#242B35]">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E]">
                    {activeLesson.rowTitle} · {activeLesson.level}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#F0F3F6] mt-0.5">
                    {activeLesson.title}
                  </h2>
                </div>
                <div className="text-xs font-mono text-[#8B949E] tabular-nums">
                  Exercise {stepIdx + 1} / {activeLesson.steps.length}
                </div>
              </div>

              <div>
                <div className="text-sm font-bold text-[#FACC15]">{activeStep.title}</div>
                <p className="text-xs text-[#9BA6B2] mt-0.5">{activeLesson.summary}</p>
              </div>

              <div
                className={`p-4 rounded-xl border text-xs leading-relaxed ${
                  stepSolved
                    ? 'bg-[#12261C] border-[#22C55E]/50 text-[#BBF7D0]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#EEF2F6]'
                }`}
              >
                {feedback}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-[#8B949E]">
                <span>Side to move:</span>
                <span className="font-bold text-[#F0F3F6]">
                  {stepOrientation === 'w' ? 'White' : 'Black'}
                </span>
                {completedLessons.includes(activeLesson.id) && (
                  <span className="inline-flex items-center gap-1 text-[#22C55E] ml-auto font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Lesson Completed
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={showHint}
                  disabled={stepSolved}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
                  Show Hint
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const c = new Chess(activeStep.fen);
                    chessRef.current = c;
                    setFen(c.fen());
                    setStepSolved(false);
                    setFeedback(activeStep.instruction);
                    setHintArrows([]);
                    setLastMove(null);
                  }}
                  className="py-2.5 px-3.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {stepSolved && (
                <button
                  type="button"
                  onClick={() => {
                    if (stepIdx + 1 < activeLesson.steps.length) {
                      setStepIdx((s) => s + 1);
                    } else if (lessonIdx + 1 < CHESS_LESSONS.length) {
                      setLessonIdx((l) => l + 1);
                      setStepIdx(0);
                    }
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {stepIdx + 1 < activeLesson.steps.length ? (
                    <>
                      Next Exercise ({stepIdx + 2}/{activeLesson.steps.length})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : lessonIdx + 1 < CHESS_LESSONS.length ? (
                    <>
                      Unlock & Continue: {CHESS_LESSONS[lessonIdx + 1].title}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Award className="w-4 h-4" />
                      All 5 Rows Mastered!
                    </>
                  )}
                </button>
              )}

              {/* Quick Exercise Pager dots inside current lesson */}
              <div className="flex items-center gap-1.5 pt-1">
                {activeLesson.steps.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`flex-1 h-1.5 rounded-full transition-colors cursor-pointer ${
                      idx === stepIdx
                        ? 'bg-[#FACC15]'
                        : idx < stepIdx || completedLessons.includes(activeLesson.id)
                          ? 'bg-[#22C55E]'
                          : 'bg-[#2A323D]'
                    }`}
                    title={st.title}
                  />
                ))}
              </div>
            </div>
          </div>
            );
          })()}

          {/* Interactive 54-Node Tree of Life Skill Tree */}
          {(() => {
            const recommendedTreeNodeIds = new Set<string>();
            for (const n of TREE_OF_LIFE_NODES) {
              if (n.kind === 'lesson' && recommendedLessonIds.has(n.refId)) {
                recommendedTreeNodeIds.add(n.id);
              }
            }
            const effectiveActiveNodeId =
              activeTreeNodeId ??
              TREE_OF_LIFE_NODES.find(
                (n) => n.kind === 'lesson' && n.refId === activeLesson.id,
              )?.id ??
              null;

            const handleSelectTreeNode = (node: TreeNodeDef) => {
              setActiveTreeNodeId(node.id);
              if (node.kind === 'lesson') {
                const idx = CHESS_LESSONS.findIndex((l) => l.id === node.refId);
                if (idx >= 0) {
                  setActiveStageKind('lesson');
                  selectLesson(idx);
                }
              } else if (node.kind === 'gambit') {
                setActiveStageKind('gambit');
                window.setTimeout(() => {
                  lessonStageRef.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'});
                }, 60);
              } else if (node.kind === 'tactic') {
                const idx = TACTIC_PATTERNS_20.findIndex((t) => t.id === node.refId);
                if (idx >= 0) {
                  setTab('tactics20');
                  selectTacticPattern(idx);
                }
              }
            };

            return (
              <TreeOfLifeGraph
                completedNodeIds={completedTreeNodeIds}
                activeNodeId={effectiveActiveNodeId}
                recommendedNodeIds={recommendedTreeNodeIds}
                strictGating={!freeBrowseMode}
                onToggleStrictGating={() => setFreeBrowseMode((v) => !v)}
                onSelectNode={handleSelectTreeNode}
              />
            );
          })()}
        </div>
      ) : tab === 'tactics20' ? (
        <div className="space-y-6">
          {/* TACTICS · Learn the patterns Hero & Progress Dots */}
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#F5C451]">
                TACTICS
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F0F3F6] tracking-tight">
                Learn the patterns
              </h2>
              <p className="text-xs sm:text-sm text-[#9BA6B2] max-w-2xl leading-relaxed">
                Most games are decided by a handful of patterns. Learn each one in a short lesson on
                the board, then practice until you see it at a glance.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5" aria-label="Pattern completion">
                {TACTIC_PATTERNS_20.map((pat, idx) => {
                  const isLearned = learnedTactics.includes(pat.id);
                  const isCurrent = idx === activeTacticIdx;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => selectTacticPattern(idx)}
                      title={`Tactic ${pat.number}: ${pat.title}`}
                      className={`w-2.5 h-2.5 rounded-full transition-all cursor-pointer ${
                        isCurrent
                          ? 'bg-[#FACC15] scale-125 ring-2 ring-[#FACC15]/30'
                          : isLearned
                            ? 'bg-[#22C55E]'
                            : 'bg-[#30363D] hover:bg-[#484F58]'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-mono font-bold text-[#C9D1D9] tabular-nums">
                {learnedTactics.length} of 20 learned
              </span>
            </div>
          </div>

          {/* Interactive Pattern Stage */}
          <div
            ref={tacticStageRef}
            className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-6 space-y-2.5">
              <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
                  <span className="font-bold text-[#F5C451]">
                    Tactic {activeTactic.number}/20 · {activeTactic.title}
                  </span>
                  <span className="text-[#FACC15] inline-flex items-center gap-1 normal-case tracking-normal font-bold">
                    <span
                      className={`w-2.5 h-2.5 rounded-sm border border-[#4B5563] ${
                        tacticOrientation === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
                      }`}
                    />
                    {tacticOrientation === 'w' ? 'White' : 'Black'} to move
                  </span>
                </div>
                {!tacticSolved && (
                  <p className="text-xs text-[#C9D1D9] leading-snug">{tacticFeedback}</p>
                )}
              </div>

              {tacticSolved && (
                <div className="p-3 rounded-xl bg-[#12261C] border border-[#22C55E]/60 text-[#BBF7D0] flex flex-wrap items-center justify-between gap-2 animate-modal-in">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <div className="min-w-0 text-xs">
                      <div className="font-extrabold">Pattern Learned!</div>
                      <div className="text-[11px] opacity-90 line-clamp-2">{tacticFeedback}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeTacticIdx + 1 < TACTIC_PATTERNS_20.length) {
                        setActiveTacticIdx((i) => i + 1);
                      } else {
                        setActiveTacticIdx(0);
                      }
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {activeTacticIdx + 1 < TACTIC_PATTERNS_20.length ? (
                      <>
                        Next Tactic
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <Award className="w-3.5 h-3.5" />
                        Practice Again
                      </>
                    )}
                  </button>
                </div>
              )}

              <InteractiveChessboard
                fen={tacticFen}
                settings={settings}
                orientation={tacticOrientation}
                interactive={!tacticSolved && tacticPly % 2 === 0}
                allowedColor={tacticOrientation}
                lastMove={tacticLastMove}
                extraArrows={tacticHintArrows}
                onMove={handleTacticMove}
              />
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#242B35]">
                <div>
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#F5C451]">
                    TACTIC {activeTactic.number} OF 20
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F0F3F6] mt-0.5">
                    {activeTactic.title}
                  </h3>
                </div>
                <div className="text-xs font-mono text-[#8B949E] tabular-nums">
                  {Math.ceil(activeTactic.line.length / 2)}{' '}
                  {Math.ceil(activeTactic.line.length / 2) === 1 ? 'move' : 'moves'} · Free
                </div>
              </div>

              <div
                className={`p-4 rounded-xl border text-xs leading-relaxed ${
                  tacticSolved
                    ? 'bg-[#12261C] border-[#22C55E]/50 text-[#BBF7D0]'
                    : 'bg-[#0D1117] border-[#2A323D] text-[#EEF2F6]'
                }`}
              >
                {tacticFeedback}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-[#8B949E]">
                <span>Side to move:</span>
                <span className="font-bold text-[#F0F3F6]">
                  {tacticOrientation === 'w' ? 'White' : 'Black'}
                </span>
                {learnedTactics.includes(activeTactic.id) && (
                  <span className="inline-flex items-center gap-1 text-[#22C55E] ml-auto font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Pattern Learned
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={showTacticHint}
                  disabled={tacticSolved || tacticPly % 2 === 1}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
                  Show Hint
                </button>
                <button
                  type="button"
                  onClick={resetActiveTactic}
                  className="py-2.5 px-3.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>

              {tacticSolved && (
                <button
                  type="button"
                  onClick={() => {
                    if (activeTacticIdx + 1 < TACTIC_PATTERNS_20.length) {
                      setActiveTacticIdx((i) => i + 1);
                    } else {
                      setActiveTacticIdx(0);
                    }
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {activeTacticIdx + 1 < TACTIC_PATTERNS_20.length ? (
                    <>
                      Next Tactic: {TACTIC_PATTERNS_20[activeTacticIdx + 1].title}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Award className="w-4 h-4" />
                      All 20 Tactical Patterns Completed! Practice Again
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* All 20 Pattern Cards Grid (100% Free) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {TACTIC_PATTERNS_20.map((pattern, idx) => {
              const isSelected = idx === activeTacticIdx;
              const isLearned = learnedTactics.includes(pattern.id);
              const playerMovesCount = Math.ceil(pattern.line.length / 2);

              return (
                <div
                  key={pattern.id}
                  onClick={() => selectTacticPattern(idx)}
                  className={`flex items-center justify-between gap-4 p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#19241E] border-[#22C55E] ring-1 ring-[#22C55E]/40'
                      : isLearned
                        ? 'bg-[#131C18] border-[#22C55E]/40 hover:border-[#22C55E]'
                        : 'bg-[#161B22] border-[#2A323D] hover:border-[#444C56]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <MiniTacticBoard fen={pattern.fen} />
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#8B949E]">
                        TACTIC {pattern.number}
                      </div>
                      <div className="font-display text-base font-bold text-[#F0F3F6] leading-snug truncate">
                        {pattern.title}
                      </div>
                      <div className="text-xs text-[#8B949E] truncate">
                        Lesson · {playerMovesCount} {playerMovesCount === 1 ? 'move' : 'moves'} · Free
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectTacticPattern(idx);
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isLearned
                        ? 'bg-[#143322] text-[#86EFAC] border border-[#22C55E]/40 hover:bg-[#1A422C]'
                        : 'bg-[#214D32] hover:bg-[#22C55E] text-[#BBF7D0] hover:text-[#052E16]'
                    }`}
                  >
                    {isLearned ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Learned
                      </>
                    ) : (
                      'Start'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : tab === 'basics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Topic Selector List */}
          <div className="lg:col-span-4 bg-[#161B22] border border-[#2A323D] rounded-xl p-4 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                Piece & Rule Sandbox
              </h3>
              <p className="text-xs text-[#8B949E]">
                Every piece, Castling, En Passant, Promotion, and Draws with free-play demos.
              </p>
            </div>

            {(['Pieces', 'Special Rules', 'Winning & Draws'] as const).map((cat) => (
              <div key={cat} className="space-y-1.5">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#8B949E] px-1">
                  {cat}
                </div>
                <div className="space-y-1.5">
                  {BASIC_TOPICS.filter((t) => t.category === cat).map((topic) => {
                    const active = topic.id === activeBasic.id;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => setSelectedBasicId(topic.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1A2D23] border-[#22C55E]'
                            : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4654]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {topic.piece && (
                            <div className="w-7 h-7 shrink-0">
                              <PieceSvg
                                type={topic.piece}
                                color="w"
                                styleId={settings.pieceStyle}
                              />
                            </div>
                          )}
                          <span className="text-xs font-semibold text-[#EEF2F6] truncate">
                            {topic.title}
                          </span>
                        </div>
                        {topic.points && (
                          <span className="font-mono text-[11px] text-[#8B949E] tabular-nums shrink-0">
                            {topic.points}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Playable Rule Breakdown & Board */}
          <div className="lg:col-span-8 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#0D1117] border border-[#242B35] text-xs text-[#C9D1D9]">
                <div className="min-w-0">
                  <div className="font-bold text-[#22C55E] text-[10px] font-mono uppercase tracking-wider">
                    Try It · {activeBasic.title}
                  </div>
                  <div className="text-xs text-[#EEF2F6] leading-snug">{basicStatus}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const c = new Chess(activeBasic.fen);
                    basicChessRef.current = c;
                    setBasicFen(c.fen());
                    setBasicLastMove(null);
                    setBasicStatus(activeBasic.tryPrompt);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] font-semibold shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset Demo
                </button>
              </div>
              <InteractiveChessboard
                fen={basicFen}
                settings={{...settings, legalMoveDots: true}}
                orientation="w"
                interactive={true}
                allowedColor="both"
                lastMove={basicLastMove}
                extraArrows={basicLastMove ? [] : activeBasic.arrows}
                onMove={handleBasicMove}
              />
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                {activeBasic.piece && (
                  <div className="w-12 h-12 rounded-lg bg-[#0D1117] border border-[#2A323D] p-1.5 shrink-0">
                    <PieceSvg
                      type={activeBasic.piece}
                      color="w"
                      styleId={settings.pieceStyle}
                    />
                  </div>
                )}
                <div>
                  <div className="text-[11px] font-mono text-[#22C55E]">
                    {activeBasic.category}
                    {activeBasic.points ? ` · ${activeBasic.points}` : ''}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F0F3F6]">
                    {activeBasic.title}
                  </h3>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#C9D1D9]">{activeBasic.summary}</p>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#8B949E]">
                  Key Rules
                </div>
                <ul className="space-y-2">
                  {activeBasic.rules.map((rule, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs text-[#EEF2F6] leading-relaxed flex gap-2"
                    >
                      <span className="font-mono text-[#22C55E] font-bold shrink-0">
                        {i + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {onOpenCheckmates && (
                <button
                  type="button"
                  onClick={onOpenCheckmates}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  Explore All Checkmates (Every Piece & Random W/B)
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Vision / Coordinate Trainer */
        <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <InteractiveChessboard
              fen={visionEmptyFen}
              settings={{...settings, coordinates: !visionActive}}
              orientation={visionPerspective}
              interactive={visionActive && !visionFinished}
              onSquareClickOverride={handleVisionSquareClick}
              extraSquareHighlights={visionFlash}
              skipValidation
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div>
              <h3 className="font-display text-xl font-bold text-[#F0F3F6]">
                30-Second Coordinate Trainer
              </h3>
              <p className="text-xs text-[#8B949E] mt-1">
                Coordinates hide during the drill. Click the prompted algebraic square as quickly as possible!
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisionPerspective('w')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  visionPerspective === 'w'
                    ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                    : 'bg-[#0D1117] border-[#242B35] text-[#9BA6B2]'
                }`}
              >
                White Side
              </button>
              <button
                type="button"
                onClick={() => setVisionPerspective('b')}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  visionPerspective === 'b'
                    ? 'bg-[#1D2E25] border-[#22C55E] text-[#86EFAC]'
                    : 'bg-[#0D1117] border-[#242B35] text-[#9BA6B2]'
                }`}
              >
                Black Side
              </button>
            </div>

            {/* Target Square Prompt */}
            <div className="p-6 rounded-xl bg-[#0D1117] border border-[#2A323D] text-center space-y-2">
              <div className="text-xs font-mono text-[#8B949E]">
                {visionActive ? 'Click Square' : visionFinished ? 'Final Score' : 'Ready'}
              </div>
              <div className="font-mono text-5xl font-bold tracking-wider text-[#FACC15] tabular-nums">
                {visionActive ? targetSq : visionFinished ? visionHits : 'e4'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35]">
                <div className="text-[11px] text-[#8B949E] flex items-center justify-center gap-1">
                  <Timer className="w-3 h-3" />
                  Time
                </div>
                <div className="font-mono text-lg font-bold tabular-nums">{visionTime}s</div>
              </div>
              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35]">
                <div className="text-[11px] text-[#8B949E]">Accuracy</div>
                <div className="font-mono text-lg font-bold tabular-nums text-[#22C55E]">
                  {visionAttempts > 0 ? Math.round((visionHits / visionAttempts) * 100) : 100}%
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35]">
                <div className="text-[11px] text-[#8B949E]">Best</div>
                <div className="font-mono text-lg font-bold tabular-nums text-[#FACC15]">
                  {visionBest}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startVision}
              className="w-full py-3 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {visionActive ? 'Restart 30s Drill' : 'Start 30s Vision Drill'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
