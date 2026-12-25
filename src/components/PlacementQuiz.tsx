import {useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Eye,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Undo2,
  XCircle,
} from 'lucide-react';
import {
  QUIZ_LENGTH,
  SELF_CHECK_CONCEPTS,
  pickNextAdaptiveQuestion,
  type PlacementQuestion,
} from '../catalog/placementQuiz';
import type {ChessSettings} from '../types/chess';
import {
  ALL_QUIZ_DOMAINS,
  QUIZ_DOMAIN_META,
  QUIZ_GOAL_OPTIONS,
  blendBoardAndSelfElo,
  buildPersonalizedLessonPlan,
  buildQuizMasteryPatch,
  computeAdaptiveEloStep,
  computeCalibratedBoardElo,
  eloToExperienceTier,
  getPlacementRankLabel,
  type QuizGoalId,
  type QuizQuestionOutcome,
  type QuizResultSummary,
  type QuizSkillDomain,
  type SelfConfidence,
  type SelfExperienceLevel,
} from '../utils/quizPersonalization';
import {playChessSound} from '../utils/sound';
import {InteractiveChessboard} from './InteractiveChessboard';

const MAX_TAKEBACKS = 3;
const INITIAL_ELO_ESTIMATE = 320;

const EXPERIENCE_OPTIONS: Array<{
  id: SelfExperienceLevel;
  label: string;
  desc: string;
}> = [
  {id: 'new', label: 'Brand New', desc: 'Still learning rules & piece moves'},
  {id: 'casual', label: 'Casual', desc: 'Played games with friends or apps'},
  {id: 'club', label: 'Club Player', desc: 'Know openings, mates & basic tactics'},
  {id: 'experienced', label: 'Experienced', desc: 'Comfortable in competitive games'},
];

const DEFAULT_CONFIDENCE: Record<QuizSkillDomain, SelfConfidence> = {
  rules: 'learning',
  mates: 'learning',
  tactics: 'learning',
  defense: 'learning',
  openings: 'learning',
  endgames: 'learning',
};

function makeEmptyCounts(): Record<QuizSkillDomain, number> {
  return {rules: 0, mates: 0, tactics: 0, defense: 0, openings: 0, endgames: 0};
}

function deriveInitialExperience(boardElo: number): SelfExperienceLevel {
  if (boardElo < 400) return 'new';
  if (boardElo < 850) return 'casual';
  if (boardElo < 1250) return 'club';
  return 'experienced';
}

function deriveDomainScores(outcomes: QuizQuestionOutcome[]): {
  scores: Record<QuizSkillDomain, number>;
  counts: Record<QuizSkillDomain, number>;
} {
  const sums = makeEmptyCounts();
  const counts = makeEmptyCounts();
  for (const o of outcomes) {
    sums[o.domain] += o.score;
    counts[o.domain] += 1;
  }
  const scores: Record<QuizSkillDomain, number> = {
    rules: 50,
    mates: 50,
    tactics: 50,
    defense: 50,
    openings: 50,
    endgames: 50,
  };
  for (const domain of ALL_QUIZ_DOMAINS) {
    if (counts[domain] > 0) {
      scores[domain] = Math.round((sums[domain] / counts[domain]) * 100);
    }
  }
  return {scores, counts};
}

export interface PlacementQuizProps {
  settings: ChessSettings;
  busy: boolean;
  onBackToDetails: () => void;
  onCompleteQuiz: (summary: QuizResultSummary) => void;
  backLabel?: string;
  confirmLabel?: (elo: number) => string;
  initialGoal?: QuizGoalId;
}

export function PlacementQuiz({
  settings,
  busy,
  onBackToDetails,
  onCompleteQuiz,
  backLabel = 'Back',
  confirmLabel,
  initialGoal = 'tactics',
}: PlacementQuizProps) {
  const [phase, setPhase] = useState<'quiz' | 'selfcheck' | 'results'>('quiz');

  // Adaptive quiz engine state
  const [currentQuestion, setCurrentQuestion] = useState<PlacementQuestion>(() => {
    const first = pickNextAdaptiveQuestion(INITIAL_ELO_ESTIMATE, new Set(), makeEmptyCounts());
    return first!;
  });
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(() => new Set());
  const [domainCounts, setDomainCounts] = useState<Record<QuizSkillDomain, number>>(() =>
    makeEmptyCounts(),
  );
  const [outcomes, setOutcomes] = useState<QuizQuestionOutcome[]>([]);
  const [estimatedElo, setEstimatedElo] = useState<number>(INITIAL_ELO_ESTIMATE);
  const [consecutiveWrong, setConsecutiveWrong] = useState<number>(0);
  const [consecutiveRight, setConsecutiveRight] = useState<number>(0);

  // Per-question board state
  const [stepIdx, setStepIdx] = useState(0);
  const [boardFen, setBoardFen] = useState(() => currentQuestion.fen);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [activePrompt, setActivePrompt] = useState(() => currentQuestion.prompt);
  const [waitingReply, setWaitingReply] = useState(false);
  const [attemptState, setAttemptState] = useState<'playing' | 'correct' | 'wrong' | 'revealed'>(
    'playing',
  );
  const [wrongAttemptsThisQ, setWrongAttemptsThisQ] = useState(0);
  const [usedHintThisQ, setUsedHintThisQ] = useState(false);
  const [showHintBox, setShowHintBox] = useState(false);
  const [takebacksLeft, setTakebacksLeft] = useState(MAX_TAKEBACKS);
  const [solutionText, setSolutionText] = useState<string | null>(null);

  // Post-quiz "What do you really know?" state
  const [selfExperience, setSelfExperience] = useState<SelfExperienceLevel>('casual');
  const [selfGoal, setSelfGoal] = useState<QuizGoalId>(initialGoal);
  const [selfDomainConfidence, setSelfDomainConfidence] =
    useState<Record<QuizSkillDomain, SelfConfidence>>(DEFAULT_CONFIDENCE);
  const [familiarConcepts, setFamiliarConcepts] = useState<string[]>([]);

  const replyTimerRef = useRef<number | null>(null);
  const stageTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const turnSide = useMemo<'w' | 'b'>(
    () => (currentQuestion.fen.split(' ')[1] === 'b' ? 'b' : 'w'),
    [currentQuestion.fen],
  );

  const quizBoardSettings = useMemo<ChessSettings>(
    () => ({
      ...settings,
      legalMoveDots: true,
      coordinates: true,
      liveEvalBar: false,
      rightClickDraw: false,
      autoQueen: false,
      highlightLastMove: true,
      highlightCheck: true,
    }),
    [settings],
  );

  // Confidence margin tightens down to ±45 Elo across the full 40-puzzle diagnostic
  const confidenceMargin = useMemo(() => {
    const n = outcomes.length;
    return Math.max(45, Math.round(260 - n * 5.4));
  }, [outcomes.length]);

  const accuracyLabel = useMemo(() => {
    const n = outcomes.length;
    if (n >= 32) return 'Pinpoint';
    if (n >= 20) return 'High';
    if (n >= 10) return 'Good';
    return 'Calibrating';
  }, [outcomes.length]);

  const currentQNumber = Math.min(QUIZ_LENGTH, outcomes.length + 1);
  const progressPct = Math.round((outcomes.length / QUIZ_LENGTH) * 100);

  const recordOutcomeAndAdvance = (score: number, usedHint: boolean, wrongAttempts: number) => {
    const nextIdx = outcomes.length;
    const stepElo = computeAdaptiveEloStep(
      estimatedElo,
      currentQuestion.difficultyElo,
      score,
      nextIdx,
    );

    const newOutcome: QuizQuestionOutcome = {
      questionId: currentQuestion.id,
      title: currentQuestion.title,
      domain: currentQuestion.domain,
      difficultyElo: currentQuestion.difficultyElo,
      isBasicMovement: Boolean(currentQuestion.isBasicMovement),
      score,
      usedHint,
      wrongAttempts,
      ratingBefore: estimatedElo,
      ratingAfter: stepElo,
    };

    const nextOutcomes = [...outcomes, newOutcome];
    const nextElo = computeCalibratedBoardElo(nextOutcomes);
    newOutcome.ratingAfter = nextElo;
    const nextAnswered = new Set(answeredIds);
    nextAnswered.add(currentQuestion.id);
    const nextCounts = {
      ...domainCounts,
      [currentQuestion.domain]: (domainCounts[currentQuestion.domain] ?? 0) + 1,
    };

    setOutcomes(nextOutcomes);
    setAnsweredIds(nextAnswered);
    setDomainCounts(nextCounts);
    setEstimatedElo(nextElo);

    if (nextOutcomes.length >= QUIZ_LENGTH) {
      // Pre-fill self-check defaults honestly from board results
      const {scores} = deriveDomainScores(nextOutcomes);
      setSelfExperience(deriveInitialExperience(nextElo));
      setSelfDomainConfidence({
        rules: scores.rules >= 75 ? 'confident' : scores.rules >= 40 ? 'learning' : 'unsure',
        mates: scores.mates >= 75 ? 'confident' : scores.mates >= 40 ? 'learning' : 'unsure',
        tactics: scores.tactics >= 75 ? 'confident' : scores.tactics >= 40 ? 'learning' : 'unsure',
        defense: scores.defense >= 75 ? 'confident' : scores.defense >= 40 ? 'learning' : 'unsure',
        openings:
          scores.openings >= 75 ? 'confident' : scores.openings >= 40 ? 'learning' : 'unsure',
        endgames:
          scores.endgames >= 75 ? 'confident' : scores.endgames >= 40 ? 'learning' : 'unsure',
      });
      setPhase('selfcheck');
      stageTopRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }

    const nextConsecWrong = score < 0.99 ? consecutiveWrong + 1 : 0;
    const nextConsecRight = score >= 0.99 ? consecutiveRight + 1 : 0;
    setConsecutiveWrong(nextConsecWrong);
    setConsecutiveRight(nextConsecRight);

    const nextQ = pickNextAdaptiveQuestion(nextElo, nextAnswered, nextCounts, {
      lastScore: score,
      consecutiveWrong: nextConsecWrong,
      consecutiveRight: nextConsecRight,
      outcomes: nextOutcomes,
    });
    if (!nextQ) {
      setSelfExperience(deriveInitialExperience(nextElo));
      setPhase('selfcheck');
      return;
    }

    setCurrentQuestion(nextQ);
    setStepIdx(0);
    setBoardFen(nextQ.fen);
    setLastMove(null);
    setActivePrompt(nextQ.prompt);
    setWaitingReply(false);
    setAttemptState('playing');
    setWrongAttemptsThisQ(0);
    setUsedHintThisQ(false);
    setShowHintBox(false);
    setSolutionText(null);
  };

  const handleRestartQuiz = () => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    const emptyCounts = makeEmptyCounts();
    const first = pickNextAdaptiveQuestion(INITIAL_ELO_ESTIMATE, new Set(), emptyCounts)!;
    setPhase('quiz');
    setCurrentQuestion(first);
    setAnsweredIds(new Set());
    setDomainCounts(emptyCounts);
    setOutcomes([]);
    setEstimatedElo(INITIAL_ELO_ESTIMATE);
    setConsecutiveWrong(0);
    setConsecutiveRight(0);
    setStepIdx(0);
    setBoardFen(first.fen);
    setLastMove(null);
    setActivePrompt(first.prompt);
    setWaitingReply(false);
    setAttemptState('playing');
    setWrongAttemptsThisQ(0);
    setUsedHintThisQ(false);
    setShowHintBox(false);
    setTakebacksLeft(MAX_TAKEBACKS);
    setSolutionText(null);
    setFamiliarConcepts([]);
  };

  const handleBoardMove = (move: {from: Square; to: Square; promotion?: PieceSymbol}): boolean => {
    if (attemptState !== 'playing' || waitingReply || phase !== 'quiz') return false;

    const currentStep = currentQuestion.steps[stepIdx];
    if (!currentStep) return false;

    try {
      const sim = new Chess(boardFen);
      const played = sim.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
      if (!played) return false;

      const isMateAccepted = Boolean(currentStep.acceptAnyMate && sim.isCheckmate());
      // Compare sanitized SAN (handles check/mate symbols gracefully)
      const norm = (s: string) => s.replace(/[+#!?]+$/g, '');
      const isRightSan = currentStep.acceptedSan.some(
        (san) => san === played.san || norm(san) === norm(played.san),
      );
      const isCorrectMove = isMateAccepted || isRightSan;

      setBoardFen(sim.fen());
      setLastMove({from: move.from, to: move.to});

      if (!isCorrectMove) {
        playChessSound('wrong', settings);
        setWrongAttemptsThisQ((n) => n + 1);
        setAttemptState('wrong');
        return true;
      }

      // Check if there is an automatic opponent reply and another player step
      if (currentStep.replySan && stepIdx + 1 < currentQuestion.steps.length) {
        playChessSound(played.captured ? 'capture' : 'move', settings);
        setWaitingReply(true);
        setActivePrompt(`Nice move (${played.san})! Watch the response…`);

        const replySan = currentStep.replySan;
        replyTimerRef.current = window.setTimeout(() => {
          replyTimerRef.current = null;
          try {
            const afterReply = new Chess(sim.fen());
            const replyMove = afterReply.move(replySan);
            if (!replyMove) {
              setWaitingReply(false);
              setAttemptState('correct');
              return;
            }
            setBoardFen(afterReply.fen());
            setLastMove({from: replyMove.from, to: replyMove.to});
            setStepIdx((s) => s + 1);
            setActivePrompt(
              currentStep.followUpPrompt ?? `Response played (${replyMove.san}). Finish the move!`,
            );
            playChessSound(replyMove.captured ? 'capture' : 'move', settings);
          } catch {
            setAttemptState('correct');
          } finally {
            setWaitingReply(false);
          }
        }, 480);
        return true;
      }

      playChessSound('correct', settings);
      setAttemptState('correct');
      return true;
    } catch {
      return false;
    }
  };

  const handleUseTakeback = () => {
    if (attemptState !== 'wrong' || takebacksLeft <= 0) return;
    setTakebacksLeft((n) => n - 1);
    // Reset to the start of the current ply
    const replay = new Chess(currentQuestion.fen);
    let prevLast: {from: string; to: string} | null = null;
    for (let i = 0; i < stepIdx; i++) {
      const st = currentQuestion.steps[i];
      const m1 = replay.move(st.acceptedSan[0]);
      if (m1) prevLast = {from: m1.from, to: m1.to};
      if (st.replySan) {
        const m2 = replay.move(st.replySan);
        if (m2) prevLast = {from: m2.from, to: m2.to};
      }
    }
    setBoardFen(replay.fen());
    setLastMove(prevLast);
    setAttemptState('playing');
  };

  const handleRevealHint = () => {
    setUsedHintThisQ(true);
    setShowHintBox(true);
  };

  const handleRevealSolution = () => {
    const line = currentQuestion.steps
      .map((s) => (s.replySan ? `${s.acceptedSan[0]} … ${s.replySan}` : s.acceptedSan[0]))
      .join(' · ');
    setSolutionText(line);
    setAttemptState('revealed');
  };

  const getScoreForCorrect = () => {
    if (usedHintThisQ) return 0.1;
    if (wrongAttemptsThisQ > 0) return 0.2;
    return 1.0;
  };

  const toggleConcept = (id: string) => {
    const concept = SELF_CHECK_CONCEPTS.find((c) => c.id === id);
    setFamiliarConcepts((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      // Gently align domain confidence if user selects concepts in that domain
      if (concept && !exists) {
        setSelfDomainConfidence((curr) =>
          curr[concept.domain] === 'unsure' ? {...curr, [concept.domain]: 'learning'} : curr,
        );
      }
      return next;
    });
  };

  // Build final summary once in 'results'
  const finalSummary = useMemo<QuizResultSummary | null>(() => {
    if (phase !== 'results') return null;
    const {scores, counts} = deriveDomainScores(outcomes);
    const calibratedElo = blendBoardAndSelfElo(estimatedElo, selfExperience);
    const firstTrySolved = outcomes.filter((o) => o.score >= 0.99).length;
    const assistedSolved = outcomes.filter((o) => o.score > 0 && o.score < 0.99).length;
    const missedCount = outcomes.filter((o) => o.score === 0).length;
    const selfCheck = {
      experienceLevel: selfExperience,
      goal: selfGoal,
      domainConfidence: selfDomainConfidence,
      familiarConcepts,
    };
    const masteryPatch = buildQuizMasteryPatch({
      calibratedElo,
      questionsAnswered: outcomes.length,
      domainScores: scores,
      selfCheck,
    });
    return {
      calibratedElo,
      boardElo: estimatedElo,
      confidenceMargin: Math.max(45, Math.round(260 - outcomes.length * 5.4)),
      derivedTier: eloToExperienceTier(calibratedElo),
      questionsAnswered: outcomes.length,
      firstTrySolved,
      assistedSolved,
      missedCount,
      domainScores: scores,
      domainCounts: counts,
      selfCheck,
      masteryPatch,
      outcomes,
      completedAt: new Date().toISOString(),
    };
  }, [
    estimatedElo,
    familiarConcepts,
    outcomes,
    phase,
    selfDomainConfidence,
    selfExperience,
    selfGoal,
  ]);

  const personalizedPreview = useMemo(() => {
    if (!finalSummary) return null;
    return buildPersonalizedLessonPlan(
      finalSummary.masteryPatch,
      [],
      [],
      finalSummary.calibratedElo,
    );
  }, [finalSummary]);

  // =========================================================================
  // PHASE 3: CALIBRATED RESULTS + BLIND SPOTS + PERSONALIZED LESSON PREVIEW
  // =========================================================================
  if (phase === 'results' && finalSummary && personalizedPreview) {
    const rankInfo = getPlacementRankLabel(finalSummary.calibratedElo);
    const blindSpots = personalizedPreview.domainRows.filter((d) => d.status === 'gap');
    const hiddenStrengths = personalizedPreview.domainRows.filter(
      (d) => d.status === 'hidden-strength',
    );

    return (
      <div ref={stageTopRef} className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPhase('selfcheck')}
            disabled={busy}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#9BA6B2] hover:text-white flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <ArrowLeft className="w-4 h-4" />
            Edit What I Know
          </button>
          <button
            type="button"
            onClick={handleRestartQuiz}
            disabled={busy}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[#FACC15] hover:bg-[#2A2210] flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <RotateCcw className="w-4 h-4" />
            Retake {QUIZ_LENGTH}-Puzzle Test
          </button>
        </div>

        {/* Elo Hero Summary */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[#0D1117] border border-[#D4A135]/60 text-center space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2A2210] text-[#FACC15] text-[11px] font-bold">
            <Award className="w-3.5 h-3.5" />
            {finalSummary.questionsAnswered}-Puzzle Diagnostic Complete
          </div>
          <div className="flex flex-wrap items-baseline justify-center gap-2">
            <span className="font-mono text-4xl sm:text-5xl font-black text-[#FACC15] tabular-nums">
              {finalSummary.calibratedElo}
            </span>
            <span className="font-mono text-sm sm:text-base font-bold text-[#9BA6B2]">
              Elo ±{finalSummary.confidenceMargin}
            </span>
          </div>
          <div className="font-display text-lg font-bold text-[#F0F3F6]">{rankInfo.title}</div>
          <p className="text-xs sm:text-sm text-[#9BA6B2] max-w-xl mx-auto leading-relaxed">
            {rankInfo.note}
          </p>

          <div className="grid grid-cols-3 gap-2 pt-2 max-w-md mx-auto">
            <div className="p-2.5 rounded-xl bg-[#13261B] border border-[#22C55E]/40">
              <div className="font-mono text-lg font-extrabold text-[#4ADE80] tabular-nums">
                {finalSummary.firstTrySolved}
              </div>
              <div className="text-[10px] font-semibold text-[#BBF7D0]">Clean First-Try</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#2A2210] border border-[#F59E0B]/40">
              <div className="font-mono text-lg font-extrabold text-[#FACC15] tabular-nums">
                {finalSummary.assistedSolved}
              </div>
              <div className="text-[10px] font-semibold text-[#FDE68A]">Retry / Hint</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#26181A] border border-[#EF4444]/40">
              <div className="font-mono text-lg font-extrabold text-[#F87171] tabular-nums">
                {finalSummary.missedCount}
              </div>
              <div className="text-[10px] font-semibold text-[#FECACA]">Missed</div>
            </div>
          </div>
        </div>

        {/* Quiz Score vs What You Said */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1117] border border-[#2A323D] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#F0F3F6] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#FACC15]" />
                Skill Breakdown vs Self-Check
              </h4>
              <span className="text-[10px] font-mono text-[#8B949E]">Board %</span>
            </div>

            <div className="space-y-2.5">
              {personalizedPreview.domainRows.map((row) => (
                <div key={row.domain} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#E6EDF3]">{row.label}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold ${
                          row.status === 'gap'
                            ? 'text-[#F87171]'
                            : row.status === 'needs-work'
                              ? 'text-[#FBBF24]'
                              : row.status === 'hidden-strength'
                                ? 'text-[#38BDF8]'
                                : row.status === 'strong'
                                  ? 'text-[#4ADE80]'
                                  : 'text-[#9BA6B2]'
                        }`}
                      >
                        {row.statusLabel}
                      </span>
                      <span className="font-mono font-bold text-[#F0F3F6] tabular-nums w-9 text-right">
                        {row.quizScore}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-[#1E242D] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, row.quizScore)}%`,
                        backgroundColor: row.accentColor,
                      }}
                    />
                  </div>
                  <div className="text-[10px] text-[#8B949E]">
                    You rated yourself:{' '}
                    <span className="font-semibold text-[#C9D1D9] capitalize">
                      {row.selfConfidence}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1117] border border-[#2A323D] space-y-3">
            <h4 className="font-display text-sm font-bold text-[#F0F3F6] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#22C55E]" />
              Your Personalized Lesson Queue
            </h4>

            {(blindSpots.length > 0 || hiddenStrengths.length > 0) && (
              <div className="space-y-1.5">
                {blindSpots.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#2A181A] border border-[#EF4444]/40 text-[11px] text-[#FECACA] flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                    <span>
                      <strong>Blind spot spotted:</strong>{' '}
                      {blindSpots.map((b) => b.shortLabel).join(', ')} — we moved these lessons right
                      to the top!
                    </span>
                  </div>
                )}
                {hiddenStrengths.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#102436] border border-[#38BDF8]/40 text-[11px] text-[#BAE6FD] flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
                    <span>
                      <strong>Stronger than you thought:</strong>{' '}
                      {hiddenStrengths.map((b) => b.shortLabel).join(', ')}!
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              {personalizedPreview.recommendedLessons.slice(0, 4).map((item, idx) => (
                <div
                  key={item.lesson.id}
                  className="p-2.5 rounded-xl bg-[#161B22] border border-[#2A323D] flex items-start gap-2.5"
                >
                  <div className="w-6 h-6 rounded-lg bg-[#2A2210] border border-[#D4A135]/50 text-[#FACC15] font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F0F3F6] truncate">
                      {item.lesson.title}
                    </div>
                    <div className="text-[11px] text-[#9BA6B2] leading-snug">{item.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => onCompleteQuiz(finalSummary)}
          className="w-full min-h-[52px] py-3.5 px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#052E16] font-display text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
        >
          <Sparkles className="w-4 h-4" />
          {busy
            ? 'Saving Your Personalized Plan…'
            : confirmLabel
              ? confirmLabel(finalSummary.calibratedElo)
              : `Start at ${finalSummary.calibratedElo} Elo & Personalize Lessons`}
        </button>
      </div>
    );
  }

  // =========================================================================
  // PHASE 2: "WHAT DO YOU REALLY KNOW?" POST-QUIZ SELF-ASSESSMENT
  // =========================================================================
  if (phase === 'selfcheck') {
    return (
      <div ref={stageTopRef} className="space-y-4 sm:space-y-5">
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1117] border border-[#D4A135]/50 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2A2210] text-[#FACC15] text-[11px] font-bold">
              <Compass className="w-3.5 h-3.5" />
              Step 2 of 2 · What You Really Know
            </span>
            <span className="font-mono text-xs font-bold text-[#9BA6B2] tabular-nums">
              Board Est: ~{estimatedElo} Elo
            </span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#F0F3F6]">
            Tell us honestly what you know — we’ll compare it to your board results
          </h3>
          <p className="text-xs sm:text-sm text-[#9BA6B2]">
            This never cheats your rank — it catches blind spots and reorders your Lessons path to
            match what you actually want to improve.
          </p>
        </div>

        {/* 1. Honest experience */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#E6EDF3]">
            1. Which describes your real chess experience?
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {EXPERIENCE_OPTIONS.map((opt) => {
              const active = selfExperience === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelfExperience(opt.id)}
                  className={`min-h-[58px] p-3 rounded-xl border text-left cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-[#2A2210] border-[#D4A135] text-[#FEF9C3]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#484F58]'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px] opacity-80 leading-snug mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Domain confidence */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#E6EDF3]">
            2. How confident do you truly feel in each skill?
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ALL_QUIZ_DOMAINS.map((domain) => {
              const meta = QUIZ_DOMAIN_META[domain];
              const current = selfDomainConfidence[domain];
              return (
                <div
                  key={domain}
                  className="p-3 rounded-xl bg-[#0D1117] border border-[#2A323D] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#F0F3F6]">{meta.label}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{backgroundColor: meta.accentColor}}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['unsure', 'learning', 'confident'] as SelfConfidence[]).map((level) => {
                      const active = current === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() =>
                            setSelfDomainConfidence((prev) => ({...prev, [domain]: level}))
                          }
                          className={`min-h-[40px] px-2 rounded-lg text-[11px] font-bold capitalize border cursor-pointer touch-manipulation ${
                            active
                              ? level === 'confident'
                                ? 'bg-[#13261B] border-[#22C55E] text-[#86EFAC]'
                                : level === 'learning'
                                  ? 'bg-[#2A2210] border-[#D4A135] text-[#FDE047]'
                                  : 'bg-[#2A181A] border-[#EF4444]/70 text-[#FCA5A5]'
                              : 'bg-[#161B22] border-[#2A323D] text-[#8B949E] hover:text-[#F0F3F6]'
                          }`}
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Familiar concept checklist */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#E6EDF3]">
            3. Tap everything you genuinely know how to do in a live game (optional)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {SELF_CHECK_CONCEPTS.map((c) => {
              const checked = familiarConcepts.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleConcept(c.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-[11px] font-semibold flex items-center gap-2 cursor-pointer touch-manipulation ${
                    checked
                      ? 'bg-[#13261B] border-[#22C55E]/70 text-[#DCFCE7]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#484F58]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${checked ? 'text-[#22C55E]' : 'text-[#484F58]'}`}
                  />
                  <span className="leading-snug">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Primary Goal */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#E6EDF3]">
            4. What should your personalized lessons prioritize first?
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {QUIZ_GOAL_OPTIONS.map((g) => {
              const active = selfGoal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelfGoal(g.id)}
                  className={`min-h-[56px] p-3 rounded-xl border text-left cursor-pointer touch-manipulation ${
                    active
                      ? 'bg-[#13261B] border-[#22C55E] text-[#DCFCE7]'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#C9D1D9] hover:border-[#484F58]'
                  }`}
                >
                  <div className="text-xs font-bold">{g.label}</div>
                  <div className="text-[11px] opacity-80 mt-0.5">{g.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleRestartQuiz}
            className="min-h-[48px] px-4 rounded-xl bg-[#161B22] hover:bg-[#21262D] border border-[#30363D] text-xs font-bold text-[#C9D1D9] flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Quiz
          </button>
          <button
            type="button"
            onClick={() => {
              setPhase('results');
              stageTopRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
            }}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-display text-sm sm:text-base font-extrabold flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
          >
            See My Calibrated Rank & Personalized Lessons
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PHASE 1: 16-PUZZLE ADAPTIVE INTERACTIVE CHESSBOARD
  // =========================================================================
  const domainMeta = QUIZ_DOMAIN_META[currentQuestion.domain];

  return (
    <div ref={stageTopRef} className="space-y-4">
      {/* Responsive Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToDetails}
          className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-[#9BA6B2] hover:text-white flex items-center gap-1.5 cursor-pointer touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRestartQuiz}
            title="Start over with a fresh adaptive set"
            className="min-h-[40px] px-3 rounded-xl bg-[#1E232B] hover:bg-[#2A323D] border border-[#2A323D] text-[11px] font-semibold text-[#C9D1D9] flex items-center gap-1.5 cursor-pointer touch-manipulation"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D4A135]" />
            Reset
          </button>
          <span className="min-h-[40px] px-3 rounded-xl bg-[#0D1117] border border-[#2A323D] text-[11px] font-bold text-[#FACC15] font-mono tabular-nums inline-flex items-center">
            ~{estimatedElo} Elo ±{confidenceMargin}
          </span>
          <span
            className={`min-h-[40px] px-3 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 tabular-nums ${
              takebacksLeft > 0
                ? 'bg-[#2A2210] border-[#D4A135]/50 text-[#FDE047]'
                : 'bg-[#1E232B] border-[#2A323D] text-[#8B949E]'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            {takebacksLeft}/{MAX_TAKEBACKS}
          </span>
        </div>
      </div>

      {/* Progress Track + 40 Compact Segments */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span className="text-[#F0F3F6] font-bold">
            Puzzle {currentQNumber} of {QUIZ_LENGTH}
          </span>
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded-md bg-[#18202C] border border-[#2A3648] text-[10px] font-semibold text-[#38BDF8]">
              Accuracy: {accuracyLabel}
            </span>
            <span className="text-[#8B949E] tabular-nums">{progressPct}% complete</span>
          </div>
        </div>
        <div className="flex items-center gap-[2px] w-full">
          {Array.from({length: QUIZ_LENGTH}, (_, idx) => {
            const out = outcomes[idx];
            const isCurrent = idx === outcomes.length;
            const bg = out
              ? out.score >= 0.99
                ? 'bg-[#22C55E] shadow-[0_0_5px_rgba(16,185,129,0.45)]'
                : out.score > 0
                  ? 'bg-[#FACC15]'
                  : 'bg-[#F43F5E]'
              : isCurrent
                ? 'bg-[#38BDF8] shadow-[0_0_6px_rgba(56,189,248,0.65)]'
                : 'bg-[#263244]';
            return <div key={idx} className={`flex-1 h-2 rounded-full transition-all duration-300 ${bg}`} />;
          })}
        </div>
      </div>

      {/* Adaptive Tablet/PC 2-Column Stage (Stacks Cleanly on Phones) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 items-start">
        {/* Board Column */}
        <div className="md:col-span-7 flex flex-col items-center">
          {/* Always-visible Objective Card directly above the chessboard */}
          <div
            className="w-full max-w-[min(92vw,440px)] md:max-w-[460px] mb-2.5 p-3.5 rounded-2xl bg-[#0D1117] border border-[#2A3648] space-y-1 shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
            style={{borderLeftWidth: '3px', borderLeftColor: domainMeta.accentColor}}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide">
              <span style={{color: domainMeta.accentColor}}>
                {domainMeta.shortLabel} · {currentQuestion.badge}
              </span>
              <span className="font-mono text-[#FACC15] inline-flex items-center gap-1.5 normal-case tracking-normal">
                <span
                  className={`w-2.5 h-2.5 rounded-sm border border-[#4B5563] ${
                    turnSide === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
                  }`}
                />
                {turnSide === 'w' ? 'White' : 'Black'} to move
              </span>
            </div>
            <div className="font-display text-sm sm:text-base font-extrabold text-[#F0F3F6] leading-snug">
              {currentQuestion.title}
            </div>
            <p className="text-xs text-[#C9D1D9] leading-snug">{activePrompt}</p>
          </div>

          {attemptState !== 'playing' && (
            <div
              className={`w-full max-w-[min(92vw,440px)] md:max-w-[460px] mb-2.5 p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2 animate-modal-in ${
                attemptState === 'correct'
                  ? 'bg-[#13261B] border-[#22C55E]/70 text-[#DCFCE7]'
                  : attemptState === 'wrong'
                    ? 'bg-[#2A1D12] border-[#F59E0B]/70 text-[#FEF3C7]'
                    : 'bg-[#1E1B24] border-[#A78BFA]/70 text-[#DDD6FE]'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1 text-xs">
                {attemptState === 'correct' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                ) : attemptState === 'wrong' ? (
                  <XCircle className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" />
                ) : (
                  <Eye className="w-4 h-4 text-[#C4B5FD] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-extrabold">
                    {attemptState === 'correct'
                      ? getScoreForCorrect() >= 0.99
                        ? 'Correct! Full Credit'
                        : 'Solved!'
                      : attemptState === 'wrong'
                        ? 'Not the best move'
                        : `Best Line: ${solutionText}`}
                  </div>
                  <div className="text-[11px] opacity-90 line-clamp-2">
                    {attemptState === 'wrong'
                      ? currentQuestion.wrongNudge
                      : currentQuestion.successNote}
                  </div>
                </div>
              </div>
              {attemptState === 'correct' ? (
                <button
                  type="button"
                  onClick={() =>
                    recordOutcomeAndAdvance(
                      getScoreForCorrect(),
                      usedHintThisQ,
                      wrongAttemptsThisQ,
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 touch-manipulation"
                >
                  {outcomes.length + 1 >= QUIZ_LENGTH ? 'Finish Quiz' : 'Next'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : attemptState === 'revealed' ? (
                <button
                  type="button"
                  onClick={() => recordOutcomeAndAdvance(0, usedHintThisQ, wrongAttemptsThisQ)}
                  className="px-3.5 py-2 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#141005] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 touch-manipulation"
                >
                  {outcomes.length + 1 >= QUIZ_LENGTH ? 'Finish Quiz' : 'Next'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : takebacksLeft > 0 ? (
                <button
                  type="button"
                  onClick={handleUseTakeback}
                  className="px-3 py-2 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#1C1404] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 touch-manipulation"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Retry
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => recordOutcomeAndAdvance(0, usedHintThisQ, wrongAttemptsThisQ)}
                  className="px-3.5 py-2 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0 touch-manipulation"
                >
                  {outcomes.length + 1 >= QUIZ_LENGTH ? 'Finish Quiz' : 'Next'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="w-full max-w-[min(92vw,440px)] md:max-w-[460px] mx-auto">
            <InteractiveChessboard
              fen={boardFen}
              settings={quizBoardSettings}
              orientation={turnSide}
              interactive={attemptState === 'playing' && !waitingReply}
              allowedColor={turnSide}
              lastMove={lastMove}
              onMove={handleBoardMove}
              maxWidthClass="max-w-full"
            />
          </div>
          <div className="mt-2 text-[11px] text-[#8B949E] text-center">
            Tap or drag to move · Playing as{' '}
            <span className="font-bold text-[#F0F3F6]">
              {turnSide === 'w' ? 'White' : 'Black'}
            </span>
            {currentQuestion.steps.length > 1 && (
              <span className="ml-1.5 text-[#FACC15] font-semibold">
                · Move {Math.min(stepIdx + 1, currentQuestion.steps.length)}/
                {currentQuestion.steps.length}
              </span>
            )}
          </div>
        </div>

        {/* Info + Feedback + Actions Column */}
        <div className="md:col-span-5 space-y-3.5">
          {/* Question Header Card */}
          <div className="p-4 rounded-2xl bg-[#0D1117] border border-[#242B35] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
              <span style={{color: domainMeta.accentColor}}>
                {domainMeta.label} · {currentQuestion.badge}
              </span>
              <span className="font-mono text-[#8B949E] tabular-nums">
                Target {currentQuestion.difficultyElo}
              </span>
            </div>
            <h3 className="font-display text-lg font-extrabold text-[#F0F3F6] leading-snug">
              {currentQuestion.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#C9D1D9] leading-relaxed">{activePrompt}</p>
          </div>

          {/* Domain Coverage Mini Strip */}
          <div className="grid grid-cols-3 gap-1.5">
            {ALL_QUIZ_DOMAINS.map((d) => {
              const meta = QUIZ_DOMAIN_META[d];
              const count = domainCounts[d] ?? 0;
              const isActive = d === currentQuestion.domain;
              return (
                <div
                  key={d}
                  className={`px-2 py-1.5 rounded-lg border text-[10px] font-semibold flex items-center justify-between gap-1 ${
                    isActive
                      ? 'bg-[#1F2937] border-[#D4A135]/70 text-[#F0F3F6]'
                      : 'bg-[#0D1117] border-[#242B35] text-[#8B949E]'
                  }`}
                >
                  <span className="truncate">{meta.shortLabel}</span>
                  <span className="font-mono tabular-nums" style={{color: meta.accentColor}}>
                    {count}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Hint Box */}
          {showHintBox && (
            <div className="p-3 rounded-xl bg-[#1A2433] border border-[#38BDF8]/50 text-xs text-[#E0F2FE] flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
              <span>
                <strong>Hint:</strong> {currentQuestion.hint}
              </span>
            </div>
          )}

          {/* Playing Controls */}
          {attemptState === 'playing' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={waitingReply || showHintBox}
                  onClick={handleRevealHint}
                  className="min-h-[44px] px-3 rounded-xl bg-[#161B22] hover:bg-[#21262D] disabled:opacity-50 border border-[#30363D] text-xs font-bold text-[#E6EDF3] flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <Lightbulb className="w-4 h-4 text-[#FACC15]" />
                  {showHintBox ? 'Hint Shown' : 'Hint (less Elo)'}
                </button>
                <button
                  type="button"
                  disabled={waitingReply}
                  onClick={handleRevealSolution}
                  className="min-h-[44px] px-3 rounded-xl bg-[#161B22] hover:bg-[#21262D] disabled:opacity-50 border border-[#30363D] text-xs font-bold text-[#9BA6B2] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <Eye className="w-4 h-4" />
                  Skip / Show
                </button>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#8B949E] px-1">
                <HelpCircle className="w-3.5 h-3.5 text-[#D4A135] shrink-0" />
                <span>Clean first-try answers move your rating fastest.</span>
              </div>
            </div>
          )}

          {/* Correct State */}
          {attemptState === 'correct' && (
            <div className="p-4 rounded-2xl bg-[#13261B] border border-[#22C55E]/60 space-y-3">
              <div className="flex items-start gap-2 text-xs sm:text-sm text-[#DCFCE7]">
                <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">
                    {getScoreForCorrect() >= 0.99
                      ? 'Clean Solve! Full Credit'
                      : usedHintThisQ
                        ? 'Solved With Hint (Partial Credit)'
                        : 'Solved on Retry (Partial Credit)'}
                  </div>
                  <p className="text-xs text-[#BBF7D0] leading-relaxed">
                    {currentQuestion.successNote}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  recordOutcomeAndAdvance(
                    getScoreForCorrect(),
                    usedHintThisQ,
                    wrongAttemptsThisQ,
                  )
                }
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                {outcomes.length + 1 >= QUIZ_LENGTH
                  ? 'Continue to What You Know'
                  : 'Next Adaptive Puzzle'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Wrong State (no exact spoilers!) */}
          {attemptState === 'wrong' && (
            <div className="p-4 rounded-2xl bg-[#2A1D12] border border-[#F59E0B]/60 space-y-3">
              <div className="flex items-start gap-2 text-xs sm:text-sm text-[#FEF3C7]">
                <XCircle className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">Not the best move</div>
                  <p className="text-xs text-[#FDE68A] leading-relaxed">
                    {currentQuestion.wrongNudge}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                {takebacksLeft > 0 && (
                  <button
                    type="button"
                    onClick={handleUseTakeback}
                    className="flex-1 min-h-[46px] px-3 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#1C1404] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <Undo2 className="w-4 h-4" />
                    Retry ({takebacksLeft} left)
                  </button>
                )}
                {!showHintBox && (
                  <button
                    type="button"
                    onClick={handleRevealHint}
                    className="min-h-[46px] px-3 rounded-xl bg-[#1A2433] hover:bg-[#233247] border border-[#38BDF8]/40 text-xs font-bold text-[#BAE6FD] flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <Lightbulb className="w-4 h-4" />
                    Hint
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRevealSolution}
                  className="min-h-[46px] px-3 rounded-xl bg-[#161B22] hover:bg-[#21262D] border border-[#30363D] text-xs font-bold text-[#E6EDF3] flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  Show Answer
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Solution Revealed */}
          {attemptState === 'revealed' && (
            <div className="p-4 rounded-2xl bg-[#1E1B24] border border-[#A78BFA]/50 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#DDD6FE]">Best Line</div>
                <div className="font-mono text-sm font-extrabold text-[#FACC15]">{solutionText}</div>
                <p className="text-xs text-[#C9D1D9] leading-relaxed">
                  {currentQuestion.successNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => recordOutcomeAndAdvance(0, usedHintThisQ, wrongAttemptsThisQ)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#141005] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
              >
                {outcomes.length + 1 >= QUIZ_LENGTH
                  ? 'Continue to What You Know'
                  : 'Next Adaptive Puzzle'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
