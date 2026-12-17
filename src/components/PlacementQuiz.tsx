import {useMemo, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Undo2,
  XCircle,
} from 'lucide-react';
import type {ChessSettings} from '../types/chess';
import {InteractiveChessboard} from './InteractiveChessboard';

interface QuizQuestion {
  id: string;
  tier: 1 | 2 | 3 | 4;
  eloPoints: number;
  badge: string;
  title: string;
  prompt: string;
  fen: string;
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
  wrongHint: string;
  successNote: string;
  requireMate?: boolean;
}

const QUIZ_BANK: QuizQuestion[] = [
  // === TIER 1: Fundamentals (+120 Elo each) ===
  {
    id: 't1-rook-cap',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · Rook Lines',
    title: 'File Capture',
    prompt: 'Rooks sweep open files and ranks. Capture the undefended black pawn cleanly.',
    fen: '4k3/3p4/8/8/3R4/8/8/4K3 w - - 0 1',
    from: 'd4',
    to: 'd7',
    wrongHint: 'Slide your d4 Rook straight north along the d-file to d7.',
    successNote: 'Clean file control! Rooks belong on open central files.',
  },
  {
    id: 't1-bishop-cap',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · Bishop Snipers',
    title: 'Long Diagonal Strike',
    prompt: 'Bishops cut across same-colored diagonals. Capture the loose black knight!',
    fen: '4k3/8/8/6n1/8/8/8/2B1K3 w - - 0 1',
    from: 'c1',
    to: 'g5',
    wrongHint: 'Follow the dark diagonal up and right from c1 to take on g5.',
    successNote: 'Sharp vision along the long diagonal!',
  },
  {
    id: 't1-knight-hop',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · Knight Leaps',
    title: 'Jump Over Pawns',
    prompt: 'Knights are the only pieces that leap over pawns. Snatch the black Queen!',
    fen: '4k3/8/8/8/8/5q2/5PPP/4K1N1 w - - 0 1',
    from: 'g1',
    to: 'f3',
    wrongHint: 'Jump in a 2-by-1 L-shape from g1 right over f2 to capture on f3.',
    successNote: 'Great knight leap! Always watch out for hidden L-shape jumps.',
  },
  {
    id: 't1-pawn-diag',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · Pawn Rule',
    title: 'Diagonal Pawn Capture',
    prompt: 'Pawns step straight forward, but capture 1 square diagonally. Take the center pawn!',
    fen: '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1',
    from: 'e4',
    to: 'd5',
    wrongHint: 'Step 1 square diagonally forward-left from e4 onto d5.',
    successNote: 'Spot on—forward to march, diagonal to strike!',
  },
  {
    id: 't1-en-passant',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · Special Rule',
    title: 'En Passant Capture',
    prompt: 'Black just leaped d7–d5 past your e5 pawn! Capture en passant before it is too late.',
    fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1',
    from: 'e5',
    to: 'd6',
    wrongHint: 'Move your e5 pawn diagonally onto the empty d6 square right behind Black’s pawn.',
    successNote: 'Nice En Passant reflex! You get only one turn to take en passant.',
  },
  {
    id: 't1-castle-oo',
    tier: 1,
    eloPoints: 120,
    badge: 'Tier 1 · King Safety',
    title: 'Castle to Safety',
    prompt: 'Both minor pieces are developed. Tuck your King safely behind pawns with O-O!',
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    from: 'e1',
    to: 'g1',
    wrongHint: 'Move your White King two squares right toward the Rook (e1 to g1) to castle.',
    successNote: 'King tucked safely and Rook activated cleanly!',
  },

  // === TIER 2: Core Mates & Forks (+160 Elo each) ===
  {
    id: 't2-backrank',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Back-Rank Mate',
    title: 'Corridor Execution',
    prompt: 'Black’s pawns trap their own King on rank 8. Deliver instant checkmate in 1!',
    fen: '6k1/5ppp/8/8/8/4Q3/5PPP/6K1 w - - 0 1',
    from: 'e3',
    to: 'e8',
    requireMate: true,
    wrongHint: 'Launch your Queen down the open e-file straight onto e8!',
    successNote: 'Back-rank checkmate! Always check whether a King has a loft square.',
  },
  {
    id: 't2-scholar',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Battery Strike',
    title: 'Target Weak f7',
    prompt: 'Your c4 Bishop shields f7—find Checkmate in 1!',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    from: 'f3',
    to: 'f7',
    requireMate: true,
    wrongHint: 'Fly your f3 Queen onto the unprotected f7 square protected by your c4 Bishop.',
    successNote: 'Clean battery checkmate on f7!',
  },
  {
    id: 't2-royal-fork',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Double Attack',
    title: 'C7 Royal Fork',
    prompt: 'Find the single knight jump attacking Black’s King and corner Rook simultaneously!',
    fen: 'r3k2r/pppq1ppp/2n5/3N4/8/8/PPPP1PPP/R1BQK2R w KQkq - 0 1',
    from: 'd5',
    to: 'c7',
    wrongHint: 'Leap from d5 onto c7 with check—forking e8 King and a8 Rook!',
    successNote: 'Crisp fork winning a full corner Rook!',
  },
  {
    id: 't2-smothered',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Knight Trap',
    title: 'Philidor Smothered Mate',
    prompt: 'Black’s own pieces box in the corner King. Deliver Knight checkmate in 1 move!',
    fen: '6rk/6pp/8/4N3/8/8/8/6K1 w - - 0 1',
    from: 'e5',
    to: 'f7',
    requireMate: true,
    wrongHint: 'No piece can block a Knight check—leap e5 to f7!',
    successNote: 'Textbook smothered mate!',
  },
  {
    id: 't2-double-rook',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Heavy Battery',
    title: 'Crash Through d8',
    prompt: 'Break through Black’s lonely back-rank defender with checkmate in 1!',
    fen: '3r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
    from: 'd2',
    to: 'd8',
    requireMate: true,
    wrongHint: 'Capture on d8 with your Queen—your d1 Rook backs her up completely.',
    successNote: 'Queen + Rook batteries crush single defenders!',
  },
  {
    id: 't2-pin-win',
    tier: 2,
    eloPoints: 160,
    badge: 'Tier 2 · Absolute Pin',
    title: 'Strike the Pinned Rook',
    prompt: 'Black’s rook cannot move off the e-file without exposing its King. Win it with check!',
    fen: '4k3/4r3/8/8/8/8/4R3/4K3 w - - 0 1',
    from: 'e2',
    to: 'e7',
    wrongHint: 'Slide up the e-file to take the frozen rook on e7.',
    successNote: 'Pins freeze defenders solid!',
  },

  // === TIER 3: Club-Advanced Tactics (+200 Elo each) ===
  {
    id: 't3-skewer',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Line Skewer',
    title: '7th Rank King-Rook Skewer',
    prompt: 'Force the Black King off the 7th rank so its Rook behind it falls!',
    fen: '8/3k3r/8/8/8/8/8/R5K1 w - - 0 1',
    from: 'a1',
    to: 'a7',
    wrongHint: 'Climb from a1 up to a7 checking the King straight through to the h7 Rook!',
    successNote: 'Clean skewer—win the full Rook next move!',
  },
  {
    id: 't3-disc-queen',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Discovered Check',
    title: 'Unmask Check & Grab Queen',
    prompt: 'Your e4 Knight blocks your Rook’s check—snatch Black’s loose Queen with tempo!',
    fen: '4k3/8/8/2q5/4N3/8/4R3/7K w - - 0 1',
    from: 'e4',
    to: 'c5',
    wrongHint: 'Capture c5 with your Knight—revealing discovered check from Re2!',
    successNote: 'Deadly discovered check winning the whole Queen!',
  },
  {
    id: 't3-fried-liver',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Italian Sacrifice',
    title: 'Fried Liver Opening Blow',
    prompt: 'Unleash the famous f7 sacrifice to drag Black’s King out into the open!',
    fen: 'r1bqkb1r/pppp1ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6',
    from: 'g5',
    to: 'f7',
    wrongHint: 'Sacrifice the g5 Knight straight onto f7 forking Queen and Rook!',
    successNote: 'Textbook Fried Liver—after Kxf7 comes Qf3+ piling onto d5!',
  },
  {
    id: 't3-alien-sac',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Cosmic Gambit',
    title: 'Alien Gambit 6.Nxf7!!',
    prompt: 'Black tried kicking your g5 Knight out of the Caro-Kann. Detonate the Alien Gambit!',
    fen: 'r1bqkb1r/pp1npppp/2p2n2/6N1/3P4/8/PPP2PPP/R1BQKBNR w KQkq - 2 6',
    from: 'g5',
    to: 'f7',
    wrongHint: 'Strike f7 with your g5 Knight—ripping open the entire Black kingside!',
    successNote: '6.Nxf7!! Cosmic initiative unlocked!',
  },
  {
    id: 't3-englund-fork',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Black Triple Fork',
    title: 'Englund Counter-Check',
    prompt: 'Playing Black—check White’s King while hitting both b2 and the undefended f4 Bishop!',
    fen: 'rnb1kbnr/ppppqppp/2n5/4P3/5B2/5N2/PPP1PPPP/RN1QKB1R b KQkq - 2 4',
    from: 'e7',
    to: 'b4',
    wrongHint: 'Swing your e7 Queen onto b4 giving check and threatening both b2 and f4!',
    successNote: 'Triple fork! Notice you spotted threats from Black’s side cleanly too.',
  },
  {
    id: 't3-arabian',
    tier: 3,
    eloPoints: 200,
    badge: 'Tier 3 · Arabian Mate',
    title: 'Rook & Knight Corner Trap',
    prompt: 'Coordinate Rook + Knight against the cornered King for Checkmate in 1!',
    fen: '7k/7p/5N2/8/8/8/6R1/6K1 w - - 0 1',
    from: 'g2',
    to: 'g8',
    requireMate: true,
    wrongHint: 'Slide your Rook up to g8—your f6 Knight guards g8 and seals h7!',
    successNote: 'Classic Arabian Mate mastery!',
  },

  // === TIER 4: Master Combinations → up to 1500 Elo (+220 Elo each) ===
  {
    id: 't4-boden',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · 1500 Challenge',
    title: 'Boden’s Twin-Bishop Criss-Cross',
    prompt: 'Find Checkmate in 1 using your pair of Bishops cutting across opposing diagonals!',
    fen: '2kr4/3p4/8/8/8/6B1/8/5B1K w - - 0 1',
    from: 'f1',
    to: 'a6',
    requireMate: true,
    wrongHint: 'Slice your f1 Bishop onto a6 while your g3 Bishop seals b8!',
    successNote: 'Brilliant Boden’s Mate—dual bishops slice boards apart!',
  },
  {
    id: 't4-anastasia',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · 1500 Challenge',
    title: 'Anastasia’s Rook Sacrifice',
    prompt: 'Your e7 Knight guards both g8 and g6. Deliver a ruthless Checkmate in 1!',
    fen: '7k/4N1pp/6P1/8/8/7R/8/6K1 w - - 0 1',
    from: 'h3',
    to: 'h7',
    requireMate: true,
    wrongHint: 'Capture h7 directly with your Rook—Knight e7 seals every flight square!',
    successNote: 'Master-level Anastasia’s Mate!',
  },
  {
    id: 't4-opera',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · 1500 Challenge',
    title: 'Morphy’s Opera Mate',
    prompt: 'Channel Paul Morphy’s 1858 Paris Opera masterpiece for Checkmate in 1!',
    fen: '3rkb2/5p2/8/6B1/8/8/8/3R2K1 w - - 0 1',
    from: 'd1',
    to: 'd8',
    requireMate: true,
    wrongHint: 'Smash through d8 with your Rook—the g5 Bishop covers both d8 and e7!',
    successNote: 'Clean historical Opera Mate finish!',
  },
  {
    id: 't4-underpromo',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · Master Underpromotion',
    title: 'Promote to a Knight for Mate!',
    prompt: 'A Queen fails here—underpromote on f8 to a Knight for instant Checkmate!',
    fen: '6nr/5Ppk/8/6K1/8/8/8/8 w - - 0 1',
    from: 'f7',
    to: 'f8',
    promotion: 'n',
    requireMate: true,
    wrongHint: 'Push f7 to f8 and choose KNIGHT in the promotion picker for instant checkmate!',
    successNote: 'Grandmaster alertness! Underpromotions win when Queens cannot!',
  },
  {
    id: 't4-philidor-q',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · Decoy Sacrifice',
    title: 'Force the Smothered Corner',
    prompt: 'Start Philidor’s famous forcing decoy sacrifice on move 1 to set up Nf7# next!',
    fen: '5r1k/6pp/7N/8/8/8/Q7/6K1 w - - 0 1',
    from: 'a2',
    to: 'g8',
    wrongHint: 'Sacrifice your Queen on g8 (`Qg8+`)—King cannot capture because Nh6 guards g8!',
    successNote: 'Forcing 1.Qg8+ Rxg8 2.Nf7# mastery!',
  },
  {
    id: 't4-deflect',
    tier: 4,
    eloPoints: 220,
    badge: 'Tier 4 · Back-Rank Deflection',
    title: 'Overload the Guard',
    prompt: 'Black’s c8 Rook guards rank 8. Play the forcing decoy sacrifice to overload it!',
    fen: '2r3k1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1',
    from: 'd3',
    to: 'd8',
    wrongHint: 'Infiltrate with 1.Qd8+! After 1...Rxd8 comes 2.Rxd8#!',
    successNote: 'Surgical deflection tactic—master-class calculation!',
  },
];

function sampleRandomQuestions(): QuizQuestion[] {
  const picked: QuizQuestion[] = [];
  for (const tier of [1, 2, 3, 4] as const) {
    const pool = [...QUIZ_BANK.filter((q) => q.tier === tier)];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    picked.push(...pool.slice(0, 2));
  }
  return picked;
}

const MAX_TAKEBACKS = 2;

function getRankTitle(elo: number): {title: string; note: string} {
  if (elo >= 1450) {
    return {
      title: 'Candidate Master Prodigy (1500 Cap)',
      note: 'You conquered every tactical & endgame combination without breaking stride! Start right at top placement rank.',
    };
  }
  if (elo >= 1100) {
    return {
      title: 'Sharp Advanced Tactician',
      note: 'Strong tactical vision across sacrifices, forks, skewers, and mating patterns.',
    };
  }
  if (elo >= 700) {
    return {
      title: 'Solid Club Competitor',
      note: 'Reliable fundamentals and tactical awareness. Ready to challenge intermediate bots & Chess.com clubs!',
    };
  }
  if (elo >= 400) {
    return {
      title: 'Rising Apprentice',
      note: 'You know piece rules and early tactics—use Coaches and the sequential Learn rows to surge past 1000 Elo.',
    };
  }
  return {
    title: 'Fresh Starter',
    note: 'Awesome starting spot! Row 1 lessons and friendly 250–600 Elo bots will help you level up fast.',
  };
}

interface PlacementQuizProps {
  settings: ChessSettings;
  busy: boolean;
  onBackToDetails: () => void;
  onCompleteQuiz: (startingElo: number) => void;
}

export function PlacementQuiz({
  settings,
  busy,
  onBackToDetails,
  onCompleteQuiz,
}: PlacementQuizProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(() => sampleRandomQuestions());
  const [questionIdx, setQuestionIdx] = useState(0);
  const [boardFen, setBoardFen] = useState(() => questions[0].fen);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [takebacksLeft, setTakebacksLeft] = useState(MAX_TAKEBACKS);
  const [takebacksUsed, setTakebacksUsed] = useState(0);
  const [attemptState, setAttemptState] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [results, setResults] = useState<Array<'correct' | 'missed' | null>>(() =>
    questions.map(() => null),
  );
  const [finished, setFinished] = useState(false);

  const currentQuestion = questions[questionIdx];
  const turnSide = useMemo<'w' | 'b'>(
    () => (currentQuestion.fen.split(' ')[1] === 'b' ? 'b' : 'w'),
    [currentQuestion.fen],
  );

  const solvedCount = useMemo(
    () => results.filter((r) => r === 'correct').length,
    [results],
  );
  const currentElo = useMemo(() => {
    const gained = questions.reduce(
      (sum, q, i) => (results[i] === 'correct' ? sum + q.eloPoints : sum),
      100,
    );
    return Math.min(1500, gained);
  }, [questions, results]);

  const quizBoardSettings = useMemo<ChessSettings>(
    () => ({
      ...settings,
      legalMoveDots: true,
      coordinates: true,
      liveEvalBar: false,
      rightClickDraw: false,
      autoQueen: false,
    }),
    [settings],
  );

  const handleBoardMove = (move: {from: Square; to: Square; promotion?: PieceSymbol}): boolean => {
    if (attemptState !== 'playing' || finished) return false;

    try {
      const sim = new Chess(boardFen);
      const played = sim.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
      if (!played) return false;

      const promoOk =
        !currentQuestion.promotion || move.promotion === currentQuestion.promotion;
      const isRightMove = currentQuestion.requireMate
        ? sim.isCheckmate() ||
          (move.from === currentQuestion.from && move.to === currentQuestion.to && promoOk)
        : move.from === currentQuestion.from && move.to === currentQuestion.to && promoOk;

      setBoardFen(sim.fen());
      setLastMove({from: move.from, to: move.to});

      if (isRightMove) {
        setAttemptState('correct');
        setResults((prev) => prev.map((r, i) => (i === questionIdx ? 'correct' : r)));
      } else {
        setAttemptState('wrong');
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleUseTakeback = () => {
    if (attemptState !== 'wrong' || takebacksLeft <= 0) return;
    setTakebacksLeft((n) => n - 1);
    setTakebacksUsed((n) => n + 1);
    setBoardFen(currentQuestion.fen);
    setLastMove(null);
    setAttemptState('playing');
  };

  const advanceQuestion = (markMissed: boolean) => {
    if (markMissed) {
      setResults((prev) => prev.map((r, i) => (i === questionIdx ? 'missed' : r)));
    }

    if (questionIdx + 1 >= questions.length) {
      setFinished(true);
      return;
    }

    const nextIdx = questionIdx + 1;
    setQuestionIdx(nextIdx);
    setBoardFen(questions[nextIdx].fen);
    setLastMove(null);
    setAttemptState('playing');
  };

  const handleReshuffleQuiz = () => {
    const nextSet = sampleRandomQuestions();
    setQuestions(nextSet);
    setQuestionIdx(0);
    setBoardFen(nextSet[0].fen);
    setLastMove(null);
    setTakebacksLeft(MAX_TAKEBACKS);
    setTakebacksUsed(0);
    setAttemptState('playing');
    setResults(nextSet.map(() => null));
    setFinished(false);
  };

  if (finished) {
    const rankInfo = getRankTitle(currentElo);
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToDetails}
            disabled={busy}
            className="text-xs font-semibold text-[#9BA6B2] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Edit Account Info
          </button>
          <button
            type="button"
            onClick={handleReshuffleQuiz}
            disabled={busy}
            className="text-xs font-semibold text-[#FACC15] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Random Test
          </button>
        </div>

        <div className="p-5 rounded-xl bg-[#0D1117] border border-[#D4A135]/60 text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2A2210] text-[#FACC15] text-[11px] font-bold">
            <Award className="w-3.5 h-3.5" />
            Randomized Placement Calibrated
          </div>
          <div className="font-mono text-4xl font-black text-[#FACC15] tabular-nums">
            {currentElo} ELO
          </div>
          <div className="font-display text-base font-bold text-[#F0F3F6]">
            {rankInfo.title}
          </div>
          <p className="text-xs text-[#9BA6B2] max-w-md mx-auto">
            {rankInfo.note}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {questions.map((q, idx) => {
            const ok = results[idx] === 'correct';
            return (
              <div
                key={q.id}
                className={`p-2 rounded-lg border text-xs flex items-center gap-1.5 ${
                  ok
                    ? 'bg-[#13261B] border-[#22C55E]/50 text-[#DCFCE7]'
                    : 'bg-[#26181A] border-[#EF4444]/40 text-[#FECACA]'
                }`}
              >
                {ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-bold truncate">{q.title}</div>
                  <div className="text-[10px] opacity-80 tabular-nums">
                    {ok ? `+${q.eloPoints} Elo` : '+0 Elo'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-[11px] text-center text-[#8B949E] tabular-nums">
          Solved {solvedCount}/{questions.length} randomized puzzles · Used {takebacksUsed} of{' '}
          {MAX_TAKEBACKS} takebacks
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => onCompleteQuiz(currentElo)}
          className="w-full py-3.5 px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] font-display text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {busy ? 'Creating Your Account...' : `Create Account & Start at ${currentElo} Elo`}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Top Quiz Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToDetails}
          className="text-xs font-semibold text-[#9BA6B2] hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReshuffleQuiz}
            title="Generate a fresh random set of 8 puzzles"
            className="px-2 py-1 rounded-md bg-[#1E232B] hover:bg-[#2A323D] border border-[#2A323D] text-[11px] font-semibold text-[#C9D1D9] flex items-center gap-1 cursor-pointer"
          >
            <Shuffle className="w-3 h-3 text-[#D4A135]" />
            Shuffle Set
          </button>
          <span className="px-2.5 py-1 rounded-md bg-[#0D1117] border border-[#2A323D] text-[11px] font-bold text-[#FACC15] font-mono tabular-nums">
            Rank: {currentElo} Elo
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border text-[11px] font-bold flex items-center gap-1 tabular-nums ${
              takebacksLeft > 0
                ? 'bg-[#2A2210] border-[#D4A135]/50 text-[#FDE047]'
                : 'bg-[#1E232B] border-[#2A323D] text-[#8B949E]'
            }`}
          >
            <Undo2 className="w-3 h-3" />
            Takebacks: {takebacksLeft}/{MAX_TAKEBACKS}
          </span>
        </div>
      </div>

      {/* Question Progress Dots */}
      <div className="grid grid-cols-8 gap-1.5">
        {questions.map((q, idx) => {
          const status = results[idx];
          const isCurrent = idx === questionIdx;
          return (
            <div
              key={q.id}
              className={`h-1.5 rounded-full transition-colors ${
                status === 'correct'
                  ? 'bg-[#22C55E]'
                  : status === 'missed'
                    ? 'bg-[#EF4444]'
                    : isCurrent
                      ? 'bg-[#FACC15]'
                      : 'bg-[#2A323D]'
              }`}
            />
          );
        })}
      </div>

      {/* Question Header */}
      <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35]">
        <div className="flex items-center justify-between text-[11px] font-bold text-[#FACC15]">
          <span>{currentQuestion.badge}</span>
          <span className="text-[#8B949E] tabular-nums">
            {questionIdx + 1} / {questions.length} · +{currentQuestion.eloPoints} Elo
          </span>
        </div>
        <h3 className="font-display text-base font-extrabold text-[#F0F3F6] mt-0.5">
          {currentQuestion.title}
        </h3>
        <p className="text-xs text-[#9BA6B2] mt-0.5">{currentQuestion.prompt}</p>
      </div>

      {/* Interactive Quiz Board */}
      <div className="flex justify-center">
        <InteractiveChessboard
          fen={boardFen}
          settings={quizBoardSettings}
          orientation={turnSide}
          interactive={attemptState === 'playing'}
          allowedColor={turnSide}
          lastMove={lastMove}
          onMove={handleBoardMove}
          maxWidthClass="max-w-[330px]"
        />
      </div>

      {/* Feedback & Takeback Actions */}
      {attemptState === 'playing' && (
        <div className="flex items-center justify-between text-[11px] text-[#8B949E] px-1">
          <span className="flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-[#D4A135]" />
            Play for {turnSide === 'w' ? 'White' : 'Black'} on the board.
          </span>
          <button
            type="button"
            onClick={() => advanceQuestion(true)}
            className="text-[#9BA6B2] hover:text-white underline cursor-pointer"
          >
            Skip puzzle
          </button>
        </div>
      )}

      {attemptState === 'correct' && (
        <div className="p-3 rounded-xl bg-[#13261B] border border-[#22C55E]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 text-xs text-[#DCFCE7]">
            <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Correct! (+{currentQuestion.eloPoints} Elo)</span>{' '}
              <span className="text-[#BBF7D0]">{currentQuestion.successNote}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => advanceQuestion(false)}
            className="px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            {questionIdx + 1 >= questions.length ? 'See Calibrated Rank' : 'Next Puzzle'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {attemptState === 'wrong' && (
        <div className="p-3 rounded-xl bg-[#2A1D12] border border-[#F59E0B]/60 space-y-2.5">
          <div className="flex items-start gap-2 text-xs text-[#FEF3C7]">
            <XCircle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Not quite!</span>{' '}
              <span className="text-[#FDE68A]">{currentQuestion.wrongHint}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {takebacksLeft > 0 ? (
              <button
                type="button"
                onClick={handleUseTakeback}
                className="flex-1 py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#EAB308] text-[#1C1404] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Use Takeback ({takebacksLeft} left)
              </button>
            ) : (
              <span className="text-[11px] text-[#FCA5A5] self-center">
                No takebacks left
              </span>
            )}

            <button
              type="button"
              onClick={() => advanceQuestion(true)}
              className="py-2 px-3 rounded-lg bg-[#161B22] hover:bg-[#21262D] border border-[#30363D] text-xs font-bold text-[#E6EDF3] flex items-center justify-center gap-1 cursor-pointer"
            >
              Continue ({currentElo} Elo)
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
