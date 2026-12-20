import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  CheckCircle2,
  Compass,
  Flag,
  GraduationCap,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {PRESET_BOTS} from '../../catalog/bots';
import {
  COACH_PLAYBOOKS,
  COACH_STYLE_CATEGORIES,
  type CoachStyleCategory,
} from '../../catalog/coachPlaybooks';
import {evaluateStatic, getEngineMove} from '../../engine/chessEngine';
import type {ArchivedGame, BoardArrow, BotProfile, ChessSettings} from '../../types/chess';
import {
  loadBotVoiceEnabled,
  saveBotVoiceEnabled,
  speakBotLine,
  stopBotVoice,
} from '../../utils/botVoice';
import {getCapturedSummary} from '../../utils/material';
import {isBotVisibleForReligion} from '../../utils/religionBrand';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {BotPortraitAvatar} from '../ChessComIcons';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

type CoachQuality = 'brilliant' | 'great' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

interface CoachFeedbackEntry {
  id: string;
  moveNumber: number;
  playedSan: string;
  bestSan: string;
  quality: CoachQuality;
  title: string;
  explanation: string;
  bestArrow?: BoardArrow;
}

const QUALITY_STYLES: Record<
  CoachQuality,
  {label: string; bgClass: string; textClass: string}
> = {
  brilliant: {
    label: 'Brilliant !!',
    bgClass: 'bg-[#1D2E25] border-[#22C55E]',
    textClass: 'text-[#22C55E]',
  },
  great: {
    label: 'Great !',
    bgClass: 'bg-[#1D283A] border-[#3B82F6]/50',
    textClass: 'text-[#60A5FA]',
  },
  good: {
    label: 'Good Move',
    bgClass: 'bg-[#0D1117] border-[#2A323D]',
    textClass: 'text-[#22C55E]',
  },
  inaccuracy: {
    label: 'Inaccuracy ?!',
    bgClass: 'bg-[#2A2416] border-[#FACC15]/50',
    textClass: 'text-[#FACC15]',
  },
  mistake: {
    label: 'Mistake ?',
    bgClass: 'bg-[#2B1F16] border-[#FB923C]/50',
    textClass: 'text-[#FB923C]',
  },
  blunder: {
    label: 'Blunder ??',
    bgClass: 'bg-[#2A181A] border-[#F87171]/60',
    textClass: 'text-[#F87171]',
  },
};

function buildCoachExplanation({
  coach,
  playedSan,
  bestSan,
  quality,
  plyCount,
  isCheck,
  isCapture,
  isCastle,
}: {
  coach: BotProfile;
  playedSan: string;
  bestSan: string;
  quality: CoachQuality;
  plyCount: number;
  isCheck: boolean;
  isCapture: boolean;
  isCastle: boolean;
}): {title: string; explanation: string} {
  const sameAsBest = playedSan === bestSan;
  const phase = plyCount <= 10 ? 'opening' : plyCount <= 36 ? 'middlegame' : 'endgame';
  const playbook = COACH_PLAYBOOKS[coach.id];

  if (quality === 'brilliant' || (sameAsBest && isCheck)) {
    return {
      title: `${playedSan} — Top Master Precision`,
      explanation: playbook
        ? `${playedSan} hits the mark! ${playbook.praiseNote}`
        : `Outstanding find! ${playedSan} was the coach’s top move, seizing immediate initiative in the ${phase}.`,
    };
  }

  if (quality === 'great' || quality === 'good') {
    if (isCastle) {
      return {
        title: `${playedSan} — Safe King Sanctuary`,
        explanation:
          coach.id === 'bot-coach-noah'
            ? 'Smart castling! Your Ark is sealed and your rooks stand connected.'
            : coach.id === 'bot-coach-jesus'
              ? 'Well done protecting your king! A peaceful foundation gives every piece room to shine.'
              : 'Smart castling! Tucking your king away connects your rooks and prepares clean central play.',
      };
    }
    if (isCapture) {
      return {
        title: `${playedSan} — Sound Material Exchange`,
        explanation: sameAsBest
          ? `Spot on! Capturing with ${playedSan} advances your ${playbook?.styleName ?? phase} plan cleanly.`
          : `Solid capture with ${playedSan}. (${bestSan} was also a sharp alternative.)`,
      };
    }
    return {
      title: sameAsBest ? `${playedSan} — Best Move` : `${playedSan} — Solid ${phase} choice`,
      explanation: sameAsBest
        ? `${playedSan} fits our ${playbook?.styleName ?? 'strategic'} blueprint cleanly! ${playbook?.praiseNote ?? ''}`
        : `Very playable move with ${playedSan}. For even tighter ${playbook?.styleName ?? phase} control, keep an eye on ${bestSan}.`,
    };
  }

  if (quality === 'inaccuracy') {
    return {
      title: `${playedSan} allows a slight edge`,
      explanation:
        coach.id === 'bot-coach-jesus'
          ? `No worries at all—every move teaches us something. Take a gentle look at ${bestSan} next time to keep your pieces united.`
          : `Not bad, though ${bestSan} kept stronger ${playbook?.styleName ?? phase} pressure. Remember Rule #1: ${playbook?.goldenRules[0] ?? 'check undefended pieces.'}`,
    };
  }

  if (quality === 'mistake') {
    return {
      title: `${playedSan} missed a cleaner plan`,
      explanation:
        coach.id === 'bot-coach-jesus'
          ? `Take heart, friend! Even masters slip. ${bestSan} offered calmer protection—feel free to click Retry Move and try it out.`
          : `${bestSan} was noticeably stronger here—it defends better and supports our ${playbook?.styleName ?? 'plan'}. Click Retry Move to test ${bestSan}!`,
    };
  }

  return {
    title: `${playedSan} drops key material or safety`,
    explanation:
      coach.id === 'bot-coach-levy'
        ? `Watch those danger levels! Always scan checks, captures, and undefended pieces first—${bestSan} kept everything protected.`
        : coach.id === 'bot-coach-jesus'
          ? `Stay encouraged—one tough moment never defines your game! Pause, breathe, and hit Retry Move to test ${bestSan}.`
          : `Careful! That lets the opponent gain a big advantage. Hit Retry Move and test ${bestSan} instead.`,
  };
}

interface CoachModuleProps {
  settings: ChessSettings;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
}

export function CoachModule({settings, onSaveArchive, onOpenAnalysis}: CoachModuleProps) {
  const activeReligion = settings.religion ?? 'secular';
  const coaches = useMemo(
    () =>
      PRESET_BOTS.filter(
        (b) => b.tier === 'Coach' && isBotVisibleForReligion(b, activeReligion),
      ),
    [activeReligion],
  );
  const [styleFilter, setStyleFilter] = useState<'all' | CoachStyleCategory>('all');
  const filteredCoaches = useMemo(() => {
    if (styleFilter === 'all') return coaches;
    return coaches.filter((c) => COACH_PLAYBOOKS[c.id]?.styleCategory === styleFilter);
  }, [coaches, styleFilter]);

  const [selectedCoach, setSelectedCoach] = useState<BotProfile>(coaches[0] ?? PRESET_BOTS[0]);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [sideChoice, setSideChoice] = useState<'w' | 'random' | 'b'>('w');
  const [autoShowBestArrow, setAutoShowBestArrow] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => loadBotVoiceEnabled());

  const activePlaybook = COACH_PLAYBOOKS[selectedCoach.id];

  const chessRef = useRef(new Chess());
  const [startingFen, setStartingFen] = useState<string | undefined>(undefined);
  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [coachArrows, setCoachArrows] = useState<BoardArrow[]>([]);
  const [thinking, setThinking] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [outcome, setOutcome] = useState<{result: '1-0' | '0-1' | '1/2-1/2'; reason: string} | null>(
    null,
  );
  const [feedbackLog, setFeedbackLog] = useState<CoachFeedbackEntry[]>([]);
  const [coachTipBanner, setCoachTipBanner] = useState<string>(
    'Pick a playstyle and coach above—practice their signature setup or start a fresh coached game!',
  );

  useEffect(() => {
    if (!coaches.some((c) => c.id === selectedCoach.id) && coaches[0]) {
      const next = coaches[0];
      const fresh = new Chess();
      chessRef.current = fresh;
      setSelectedCoach(next);
      setStartingFen(undefined);
      setFen(fresh.fen());
      setLastMove(null);
      setCoachArrows([]);
      setOutcome(null);
      setFeedbackLog([]);
      setThinking(false);
      setEvaluating(false);
      setCoachTipBanner(`${next.name} is ready on the bench! ${next.trashTalk[0] ?? next.tagline}`);
    }
  }, [coaches, selectedCoach.id]);

  useEffect(() => {
    return () => stopBotVoice();
  }, []);

  const toggleVoiceEnabled = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      saveBotVoiceEnabled(next);
      if (!next) stopBotVoice();
      return next;
    });
  }, []);

  const startSession = useCallback(
    (coach: BotProfile, color: 'w' | 'b', customFen?: string, customBanner?: string) => {
      const fresh = customFen ? new Chess(customFen) : new Chess();
      chessRef.current = fresh;
      setSelectedCoach(coach);
      setPlayerColor(color);
      setStartingFen(customFen);
      setFen(fresh.fen());
      setLastMove(null);
      setCoachArrows([]);
      setOutcome(null);
      setFeedbackLog([]);
      setThinking(false);
      setEvaluating(false);
      const introLine = customBanner ?? coach.trashTalk[0] ?? coach.tagline;
      setCoachTipBanner(`${coach.name}: ${introLine}`);
      playChessSound('gameStart', settings);
      speakBotLine(introLine, coach, {
        enabled: voiceEnabled && settings.voiceAutoPlay !== false,
        soundEnabled: settings.soundEnabled,
      });
    },
    [settings, voiceEnabled],
  );

  const handleTrainSignatureSetup = useCallback(() => {
    const pb = COACH_PLAYBOOKS[selectedCoach.id];
    if (!pb) {
      startSession(selectedCoach, playerColor);
      return;
    }
    startSession(
      selectedCoach,
      pb.trainingOrientation,
      pb.trainingFen,
      `${pb.trainingTitle}! Rule #1: ${pb.goldenRules[0]}`,
    );
  }, [playerColor, selectedCoach, startSession]);

  const finishCoachGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      setOutcome({result, reason});
      playChessSound('gameEnd', settings);
      const won =
        (result === '1-0' && playerColor === 'w') ||
        (result === '0-1' && playerColor === 'b');
      const draw = result === '1/2-1/2';
      notifyApp({
        kind: won ? 'win' : draw ? 'info' : 'warning',
        title: won
          ? `You Beat Coach ${selectedCoach.name}!`
          : draw
            ? `Draw vs Coach ${selectedCoach.name}`
            : `Session Complete vs ${selectedCoach.name}`,
        subtitle: reason,
        push: won,
      });
      onSaveArchive({
        id: `coach-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        mode: `Coached vs ${selectedCoach.name}`,
        whiteName: playerColor === 'w' ? 'You' : selectedCoach.name,
        blackName: playerColor === 'b' ? 'You' : selectedCoach.name,
        whiteElo: playerColor === 'w' ? 'Student' : String(selectedCoach.elo),
        blackElo: playerColor === 'b' ? 'Student' : String(selectedCoach.elo),
        playerColor,
        result,
        reason,
        pgn: chessRef.current.pgn(),
        startingFen,
      });
    },
    [onSaveArchive, playerColor, selectedCoach, settings, startingFen],
  );

  const checkGameEnd = useCallback((): boolean => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      finishCoachGame(c.turn() === 'w' ? '0-1' : '1-0', 'Checkmate');
    } else if (c.isThreefoldRepetition()) {
      finishCoachGame('1/2-1/2', 'Threefold repetition');
    } else if (c.isDrawByFiftyMoves()) {
      finishCoachGame('1/2-1/2', '50-move rule');
    } else {
      finishCoachGame('1/2-1/2', c.isStalemate() ? 'Stalemate' : 'Draw');
    }
    return true;
  }, [finishCoachGame]);

  const handlePlayerMove = useCallback(
    (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
      if (outcome || thinking) return false;
      const c = chessRef.current;
      if (c.turn() !== playerColor) return false;

      const fenBefore = c.fen();
      const evalBeforeWhite = evaluateStatic(c);

      let playedMove;
      try {
        playedMove = c.move(moveInput);
      } catch {
        return false;
      }
      if (!playedMove) return false;

      setFen(c.fen());
      setLastMove({from: playedMove.from, to: playedMove.to});
      setCoachArrows([]);

      if (c.isCheck()) playChessSound('check', settings);
      else if (playedMove.captured) playChessSound('capture', settings);
      else if (playedMove.san.startsWith('O-O')) playChessSound('castle', settings);
      else playChessSound('move', settings);

      const gameJustEnded = checkGameEnd();
      const plyNow = c.history().length;
      const evalAfterWhite = evaluateStatic(c);

      setEvaluating(true);
      void getEngineMove(fenBefore, 1950, 'engine').then((bestRes) => {
        setEvaluating(false);
        const sign = playerColor === 'w' ? 1 : -1;
        const bestSan = bestRes?.move.san ?? playedMove.san;
        let bestAfterWhite = evalAfterWhite;
        if (bestRes) {
          const probe = new Chess(fenBefore);
          try {
            probe.move(bestRes.move);
            bestAfterWhite = evaluateStatic(probe);
          } catch {
            // ignore
          }
        }
        const playerBefore = evalBeforeWhite * sign;
        const playerBest = bestAfterWhite * sign;
        const playerActual = evalAfterWhite * sign;
        const cpLoss = Math.max(0, Math.round(Math.max(playerBefore, playerBest) - playerActual));

        let quality: CoachQuality = 'good';
        if (playedMove.san === bestSan && (playedMove.captured || playedMove.san.includes('+'))) {
          quality = 'great';
        } else if (cpLoss <= 25) {
          quality = 'good';
        } else if (cpLoss <= 95) {
          quality = 'inaccuracy';
        } else if (cpLoss <= 220) {
          quality = 'mistake';
        } else {
          quality = 'blunder';
        }

        const msg = buildCoachExplanation({
          coach: selectedCoach,
          playedSan: playedMove.san,
          bestSan,
          quality,
          plyCount: plyNow,
          isCheck: playedMove.san.includes('+'),
          isCapture: Boolean(playedMove.captured),
          isCastle: playedMove.san.startsWith('O-O'),
        });

        const arrow: BoardArrow | undefined =
          bestRes && playedMove.san !== bestSan
            ? {from: bestRes.move.from, to: bestRes.move.to, color: 'green'}
            : undefined;

        if (
          autoShowBestArrow &&
          arrow &&
          (quality === 'inaccuracy' || quality === 'mistake' || quality === 'blunder')
        ) {
          setCoachArrows([arrow]);
        }

        const entry: CoachFeedbackEntry = {
          id: `fb-${Date.now()}-${plyNow}`,
          moveNumber: Math.ceil(plyNow / 2),
          playedSan: playedMove.san,
          bestSan,
          quality,
          title: msg.title,
          explanation: msg.explanation,
          bestArrow: arrow,
        };
        setFeedbackLog((prev) => [entry, ...prev]);
        setCoachTipBanner(msg.explanation);
        speakBotLine(msg.explanation, selectedCoach, {
          enabled: voiceEnabled && settings.voiceAutoPlay !== false,
          soundEnabled: settings.soundEnabled,
        });
      });

      return !gameJustEnded || true;
    },
    [
      autoShowBestArrow,
      checkGameEnd,
      outcome,
      playerColor,
      selectedCoach,
      settings,
      thinking,
      voiceEnabled,
    ],
  );

  useEffect(() => {
    if (outcome) return;
    const c = chessRef.current;
    if (c.turn() === playerColor || c.isGameOver()) return;

    let cancelled = false;
    setThinking(true);
    const coachSparringElo =
      typeof selectedCoach.elo === 'number' ? Math.max(850, selectedCoach.elo - 300) : 1400;

    const timer = window.setTimeout(async () => {
      const res = await getEngineMove(c.fen(), coachSparringElo, selectedCoach.personality, {
        botId: selectedCoach.id,
      });
      if (cancelled || !res) {
        setThinking(false);
        return;
      }
      const reply = c.move(res.move);
      setFen(c.fen());
      setLastMove({from: reply.from, to: reply.to});
      setThinking(false);

      if (c.isCheck()) playChessSound('check', settings);
      else if (reply.captured) playChessSound('capture', settings);
      else playChessSound('move', settings);

      checkGameEnd();
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [checkGameEnd, fen, outcome, playerColor, selectedCoach, settings]);

  const handleRetryLastMove = () => {
    if (outcome || thinking) return;
    const c = chessRef.current;
    if (c.turn() === playerColor && c.history().length >= 2) {
      c.undo();
      c.undo();
    } else if (c.turn() !== playerColor && c.history().length >= 1) {
      c.undo();
    } else {
      return;
    }
    setFen(c.fen());
    setCoachArrows([]);
    const hist = c.history({verbose: true});
    const prev = hist[hist.length - 1];
    setLastMove(prev ? {from: prev.from, to: prev.to} : null);
    setCoachTipBanner('Position restored! Take your time and test a stronger continuation.');
    playChessSound('move', settings);
  };

  const handleAskCoachBestMove = async () => {
    if (outcome || chessRef.current.turn() !== playerColor) return;
    setEvaluating(true);
    const res = await getEngineMove(chessRef.current.fen(), 2200, 'engine');
    setEvaluating(false);
    if (!res) return;
    setCoachArrows([{from: res.move.from, to: res.move.to, color: 'yellow'}]);
    const tip = `${selectedCoach.name} recommends ${res.move.san} (${res.move.from} to ${res.move.to}) to maximize ${activePlaybook?.styleName ?? 'piece activity'}.`;
    setCoachTipBanner(tip);
    playChessSound('move', settings);
    speakBotLine(tip, selectedCoach, {
      enabled: voiceEnabled,
      soundEnabled: settings.soundEnabled,
    });
  };

  const handleCoachCheckPlan = () => {
    const c = chessRef.current;
    const score = evaluateStatic(c) * (playerColor === 'w' ? 1 : -1);
    const moves = c.history().length;
    let planTip = '';
    if (activePlaybook && moves < 10) {
      planTip = `${activePlaybook.styleName} Plan: ${activePlaybook.goldenRules[0]}`;
    } else if (score > 150) {
      planTip = `Winning Edge (${activePlaybook?.styleName ?? 'Plan'}): ${activePlaybook?.goldenRules[2] ?? 'Trade pieces cleanly and eliminate counterplay.'}`;
    } else if (score < -150) {
      planTip =
        'Defensive Plan: Keep pawns intact near your king, trade attacking pieces, and target overextended enemy pawns.';
    } else {
      planTip = `Middlegame (${activePlaybook?.styleName ?? 'Plan'}): ${activePlaybook?.goldenRules[1] ?? 'Improve your least active piece.'}`;
    }
    setCoachTipBanner(planTip);
    speakBotLine(planTip, selectedCoach, {
      enabled: voiceEnabled,
      soundEnabled: settings.soundEnabled,
    });
  };

  const accuracyPct = useMemo(() => {
    if (feedbackLog.length === 0) return 100;
    const pts = feedbackLog.reduce((sum, item) => {
      if (item.quality === 'brilliant' || item.quality === 'great') return sum + 100;
      if (item.quality === 'good') return sum + 92;
      if (item.quality === 'inaccuracy') return sum + 72;
      if (item.quality === 'mistake') return sum + 42;
      return sum + 12;
    }, 0);
    return Math.round(pts / feedbackLog.length);
  }, [feedbackLog]);

  const evalCp = useMemo(() => evaluateStatic(chessRef.current), [fen]);
  const capturedSummary = useMemo(() => getCapturedSummary(fen), [fen]);
  const topColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
  const topCaptured = topColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const bottomCaptured = playerColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const latestFeedback = feedbackLog[0];

  return (
    <div className="space-y-5">
      {/* Chess.com-Style Coach Spotlight Hero & Playstyle Roster */}
      <div className="bg-[#161B22] border border-[#2A323D] rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 bg-[#131820]/80 border-b border-[#242B35] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-[#FACC15]" />
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#F0F3F6]">
                  Play with a Coach · {coaches.length} Mentors
                </h2>
                <p className="text-xs text-[#8B949E]">
                  Pick a coach and playstyle—train their signature openings, golden rules, and live move feedback.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceEnabled}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  voiceEnabled
                    ? 'bg-[#2A2210] border-[#D4A135] text-[#FACC15]'
                    : 'bg-[#0D1117] border-[#30363D] text-[#8B949E]'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {voiceEnabled ? 'Voice On' : 'Voice Off'}
              </button>

              {/* 3-Way White | ? Random | Black Selector */}
              <div className="flex items-center gap-1" role="group" aria-label="Choose coaching side">
                <button
                  type="button"
                  title="Play as White"
                  onClick={() => {
                    setSideChoice('w');
                    startSession(selectedCoach, 'w');
                  }}
                  className={`w-9 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                    sideChoice === 'w'
                      ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/70'
                      : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                  }`}
                >
                  <span className="w-4 h-4">
                    <PieceSvg type="k" color="w" styleId={settings.pieceStyle} />
                  </span>
                </button>
                <button
                  type="button"
                  title="Random Side"
                  onClick={() => {
                    const resolved: 'w' | 'b' = Math.random() < 0.5 ? 'w' : 'b';
                    setSideChoice('random');
                    startSession(selectedCoach, resolved);
                  }}
                  className={`w-9 h-8 rounded-lg border font-display font-black text-xs flex items-center justify-center cursor-pointer transition-colors ${
                    sideChoice === 'random'
                      ? 'bg-[#1D2E25] border-[#22C55E] text-[#F0F3F6] ring-1 ring-[#22C55E]/70'
                      : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2] hover:border-[#444C56]'
                  }`}
                >
                  ?
                </button>
                <button
                  type="button"
                  title="Play as Black"
                  onClick={() => {
                    setSideChoice('b');
                    startSession(selectedCoach, 'b');
                  }}
                  className={`w-9 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                    sideChoice === 'b'
                      ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/70'
                      : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                  }`}
                >
                  <span className="w-4 h-4">
                    <PieceSvg type="k" color="b" styleId={settings.pieceStyle} />
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const resolved =
                    sideChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sideChoice;
                  startSession(selectedCoach, resolved);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Play Coach
              </button>
            </div>
          </div>

          {/* Spotlight Coach Portrait + Speech Bubble */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <BotPortraitAvatar bot={selectedCoach} sizeClass="w-20 h-20" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="rounded-xl bg-[#0D1117] border border-[#2A323D] px-3.5 py-2.5 text-xs text-[#E6EDF3] leading-relaxed">
                “{selectedCoach.trashTalk[0] ?? selectedCoach.tagline}”
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-display text-base font-extrabold text-[#F0F3F6]">
                    {selectedCoach.name}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                    {selectedCoach.elo}
                  </span>
                  <span className="text-xs text-[#9BA6B2]">
                    · {activePlaybook?.styleName ?? selectedCoach.playstyleLabel ?? 'Balanced Mastery'}
                  </span>
                </div>
                {activePlaybook && (
                  <button
                    type="button"
                    onClick={handleTrainSignatureSetup}
                    className="px-3 py-1 rounded-md bg-[#21262D] hover:bg-[#30363D] border border-[#D4A135]/50 text-[#FACC15] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    Train {activePlaybook.trainingTitle}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {/* Playstyle Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {COACH_STYLE_CATEGORIES.map((cat) => {
              const active = styleFilter === cat.id;
              const count =
                cat.id === 'all'
                  ? coaches.length
                  : coaches.filter((c) => COACH_PLAYBOOKS[c.id]?.styleCategory === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setStyleFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#22C55E] text-[#052E16] border-[#22C55E]'
                      : 'bg-[#0D1117] text-[#9BA6B2] border-[#242B35] hover:text-[#F0F3F6]'
                  }`}
                >
                  {cat.label} <span className="font-mono opacity-80 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Coach Picker Grid */}
          <div className="max-h-56 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {filteredCoaches.map((coach) => {
              const active = selectedCoach.id === coach.id;
              const pb = COACH_PLAYBOOKS[coach.id];
              return (
                <button
                  key={coach.id}
                  type="button"
                  onClick={() => {
                    const resolved =
                      sideChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sideChoice;
                    startSession(coach, resolved);
                  }}
                  className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D2E25] border-[#22C55E] ring-1 ring-[#22C55E]/60'
                      : 'bg-[#0D1117] border-[#2A323D] hover:border-[#444C56]'
                  }`}
                >
                  <BotPortraitAvatar bot={coach} sizeClass="w-11 h-11" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F0F3F6] truncate">{coach.name}</div>
                    <div className="text-[11px] font-medium text-[#FACC15] truncate">
                      {pb?.styleName ?? coach.playstyleLabel ?? 'Balanced Mastery'}
                    </div>
                    <div className="text-[10px] font-mono text-[#8B949E] tabular-nums">
                      Elo {coach.elo}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Board + Coach Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
          {/* Coach Strip */}
          <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#161B22] border border-[#2A323D]">
            <div className="flex items-center gap-2.5 min-w-0">
              <BotPortraitAvatar bot={selectedCoach} sizeClass="w-9 h-9" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F0F3F6] truncate">
                  {selectedCoach.name}{' '}
                  <span className="font-mono text-xs text-[#8B949E] tabular-nums">
                    ({selectedCoach.elo})
                  </span>
                </div>
                {topCaptured.length > 0 && (
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {topCaptured.slice(0, 8).map((sym, idx) => (
                      <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                        <PieceSvg type={sym} color={playerColor} styleId={settings.pieceStyle} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <span className="text-xs font-mono text-[#8B949E] shrink-0">
              {thinking ? 'Coach moving...' : evaluating ? 'Analyzing...' : 'Live Coaching'}
            </span>
          </div>

          <InteractiveChessboard
            fen={fen}
            settings={settings}
            orientation={playerColor}
            interactive={!outcome && !thinking && chessRef.current.turn() === playerColor}
            allowedColor={playerColor}
            lastMove={lastMove}
            onMove={handlePlayerMove}
            extraArrows={coachArrows}
            evalCp={evalCp}
          />

          {/* Student Strip */}
          <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#161B22] border border-[#2A323D]">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-md bg-[#21262D] border border-[#30363D] p-1 shrink-0">
                <PieceSvg type="k" color={playerColor} styleId={settings.pieceStyle} />
              </div>
              <div>
                <div className="text-sm font-bold text-[#F0F3F6]">
                  You ({playerColor === 'w' ? 'White' : 'Black'})
                </div>
                {bottomCaptured.length > 0 && (
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {bottomCaptured.slice(0, 8).map((sym, idx) => (
                      <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                        <PieceSvg type={sym} color={topColor} styleId={settings.pieceStyle} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-[#8B949E]">Session Accuracy</div>
              <div className="font-mono text-sm font-bold tabular-nums text-[#22C55E]">
                {accuracyPct}%
              </div>
            </div>
          </div>
        </div>

        {/* Right: Playstyle Playbook & Live Classroom */}
        <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
          {/* Playstyle Playbook Card */}
          {activePlaybook && (
            <div className="p-3.5 rounded-xl bg-[#0D1117] border border-[#D4A135]/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#FACC15] flex items-center gap-1">
                    <Target className="w-3 h-3" />
                    Playstyle Curriculum
                  </div>
                  <div className="text-sm font-bold text-[#F0F3F6]">{activePlaybook.styleName}</div>
                </div>
                <button
                  type="button"
                  onClick={handleTrainSignatureSetup}
                  className="px-2.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Train Signature Setup
                </button>
              </div>

              <div className="text-[11px] text-[#9BA6B2]">
                <span className="font-semibold text-[#EEF2F6]">Openings: </span>
                {activePlaybook.signatureOpenings.join(' · ')}
              </div>

              <ul className="space-y-1 text-[11px] text-[#C9D1D9] leading-relaxed">
                {activePlaybook.goldenRules.map((rule, i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="font-mono font-bold text-[#22C55E] shrink-0">{i + 1}.</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Active Coach Speech Bubble */}
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#0D1117] border border-[#242B35]">
            <BotPortraitAvatar bot={selectedCoach} sizeClass="w-12 h-12" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#F0F3F6]">{selectedCoach.name}</div>
                <button
                  type="button"
                  onClick={() =>
                    speakBotLine(coachTipBanner, selectedCoach, {enabled: true, soundEnabled: true})
                  }
                  aria-label="Hear coach speak"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[10px] font-bold text-[#FACC15] cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                  Speak
                </button>
              </div>
              <p className="text-xs text-[#C9D1D9] leading-relaxed">{coachTipBanner}</p>
            </div>
          </div>

          {/* Latest Move Grade Card */}
          {latestFeedback && (
            <div
              className={`p-3.5 rounded-xl border space-y-2 ${
                QUALITY_STYLES[latestFeedback.quality].bgClass
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {settings.showMoveClassification !== false ? (
                  <span
                    className={`text-xs font-bold flex items-center gap-1.5 ${
                      QUALITY_STYLES[latestFeedback.quality].textClass
                    }`}
                  >
                    {latestFeedback.quality === 'blunder' || latestFeedback.quality === 'mistake' ? (
                      <ShieldAlert className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    {QUALITY_STYLES[latestFeedback.quality].label}
                  </span>
                ) : (
                  <span className="text-xs font-bold text-[#9BA6B2]">Coach Note</span>
                )}
                <span className="font-mono text-xs font-bold text-[#9BA6B2] tabular-nums">
                  Move {latestFeedback.moveNumber} · {latestFeedback.playedSan}
                </span>
              </div>
              <div className="text-xs font-bold text-[#F0F3F6]">{latestFeedback.title}</div>
              <p className="text-xs text-[#C9D1D9] leading-relaxed">{latestFeedback.explanation}</p>

              {latestFeedback.bestArrow && !outcome && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleRetryLastMove}
                    className="px-3 py-1.5 rounded-md bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Retry Move ({latestFeedback.bestSan})
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Coach Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleAskCoachBestMove}
              disabled={Boolean(outcome) || thinking || chessRef.current.turn() !== playerColor}
              className="py-2.5 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Show Best Move
            </button>
            <button
              type="button"
              onClick={handleCoachCheckPlan}
              className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              Explain the Plan
            </button>
          </div>

          {/* Toggle auto arrows */}
          <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs cursor-pointer">
            <span className="font-medium text-[#C9D1D9] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
              Auto-draw arrow on mistakes
            </span>
            <input
              type="checkbox"
              checked={autoShowBestArrow}
              onChange={(e) => setAutoShowBestArrow(e.target.checked)}
              className="accent-[#22C55E] cursor-pointer"
            />
          </label>

          {/* Move Coaching Log */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#9BA6B2]">Coaching Breakdown</div>
            <div className="h-36 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] divide-y divide-[#242B35]">
              {feedbackLog.length === 0 ? (
                <div className="p-3 text-xs text-[#6E7681]">
                  Play your first move (or click Train Signature Setup above) and your coach will grade every turn!
                </div>
              ) : (
                feedbackLog.map((item) => (
                  <div key={item.id} className="px-3 py-2 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-[#F0F3F6] mr-1.5 tabular-nums">
                        {item.moveNumber}. {item.playedSan}
                      </span>
                      <span className="text-[#8B949E] truncate">{item.title}</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-bold shrink-0 ${
                        QUALITY_STYLES[item.quality].textClass
                      }`}
                    >
                      {QUALITY_STYLES[item.quality].label}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {outcome ? (
            <div className="p-4 rounded-xl bg-[#0D1117] border border-[#30363D] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-display text-lg font-bold text-[#F0F3F6]">
                    {outcome.result === '1/2-1/2'
                      ? 'Coached Draw'
                      : (outcome.result === '1-0' && playerColor === 'w') ||
                          (outcome.result === '0-1' && playerColor === 'b')
                        ? 'Victory!'
                        : 'Lesson Complete'}
                  </div>
                  <div className="text-xs text-[#8B949E]">
                    {outcome.reason} · Accuracy {accuracyPct}%
                  </div>
                </div>
              </div>

              <ChurchQuoteCard
                religion={settings.religion}
                outcome={
                  outcome.result === '1/2-1/2'
                    ? 'draw'
                    : (outcome.result === '1-0' && playerColor === 'w') ||
                        (outcome.result === '0-1' && playerColor === 'b')
                      ? 'win'
                      : 'loss'
                }
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
                >
                  Full Analysis
                </button>
                <button
                  type="button"
                  onClick={() => startSession(selectedCoach, playerColor)}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleRetryLastMove}
                disabled={thinking || chessRef.current.history().length === 0}
                className="flex-1 py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-45 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Retry Turn
              </button>
              <button
                type="button"
                onClick={() =>
                  finishCoachGame(playerColor === 'w' ? '0-1' : '1-0', 'Session ended')
                }
                className="flex-1 py-2 px-3 rounded-lg bg-[#2A181A] hover:bg-[#3D2024] border border-[#7F1D1D] text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Finish Session
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
