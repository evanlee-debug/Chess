import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  CalendarCheck2,
  Check,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Timer,
  Trophy,
  Unlock,
  XCircle,
} from 'lucide-react';
import {PUZZLE_BANK} from '../../catalog/puzzles';
import type {BoardArrow, ChessPuzzle, ChessSettings, PuzzleTheme} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {SkillTreePath, type SkillTreeNode, type SkillTreeTier} from '../SkillTreePath';
import {
  loadTrainingStats,
  recordDailyPuzzleDone,
  recordPuzzleStreak,
  todayIso,
} from '../../utils/spacedRepetition';

const SOLVED_PUZZLES_KEY = 'chesseon_solved_puzzles_v1';

const JOURNEY_CHAPTERS: Array<{
  theme: PuzzleTheme;
  title: string;
  subtitle: string;
}> = [
  {theme: 'Mate in 1', title: '1. First Checkmate', subtitle: 'Spot the immediate final blow'},
  {theme: 'Fork', title: '2. Double Attack', subtitle: 'Hit two loose targets at once'},
  {theme: 'Pin', title: '3. Absolute Pins', subtitle: 'Freeze pieces in front of the King'},
  {theme: 'Skewer', title: '4. Line Skewers', subtitle: 'Drive high-value royalty aside'},
  {theme: 'Mate in 2', title: '5. Two-Move Precision', subtitle: 'Force mate past every defense'},
  {theme: 'Discovered Attack', title: '6. Discovered Battery', subtitle: 'Unleash hidden line attacks'},
  {theme: 'Sacrifice', title: '7. Brilliant Sacrifices', subtitle: 'Trade material for king safety collapse'},
  {theme: 'Mate in 3', title: '8. Deep Calculation', subtitle: 'Master three-move mating nets'},
];

const THEMES: Array<'All' | PuzzleTheme> = [
  'All',
  'Mate in 1',
  'Mate in 2',
  'Mate in 3',
  'Mating patterns',
  'Fork',
  'Pin',
  'Skewer',
  'Discovered Attack',
  'Deflection',
  'Attraction',
  'Quiet moves',
  'Sacrifice',
  'Attack the king',
  'Opening tactics',
  'Middlegame tactics',
  'Pawn endgames',
  'Rook endgames',
  'Queen endgames',
  'Bishop endgames',
  'Knight endgames',
  'Pawn promotion',
];

function getDailySixPuzzles(): ChessPuzzle[] {
  const key = todayIso();
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 1000003;
  const sorted = [...PUZZLE_BANK].sort((a, b) => a.rating - b.rating);
  const picks: ChessPuzzle[] = [];
  for (let slot = 0; slot < 6; slot++) {
    const start = Math.floor((slot * sorted.length) / 6);
    const span = Math.max(1, Math.floor(sorted.length / 6));
    picks.push(sorted[start + ((hash + slot * 7) % span)]);
  }
  return picks;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

function getDailyPuzzleIndex(): number {
  const key = new Date().toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 1000003;
  }
  return hash % PUZZLE_BANK.length;
}

function pickRandomSquare(): Square {
  const f = FILES[Math.floor(Math.random() * 8)];
  const r = Math.floor(Math.random() * 8) + 1;
  return `${f}${r}` as Square;
}

interface PuzzlesModuleProps {
  settings: ChessSettings;
  puzzleRating: number;
  puzzleRushHigh: number;
  onUpdatePuzzleRating: (delta: number) => void;
  onUpdateRushHigh: (score: number) => void;
  onDailySolved?: () => void;
  onVisionBest?: (score: number) => void;
}

export function PuzzlesModule({
  settings,
  puzzleRating,
  puzzleRushHigh,
  onUpdatePuzzleRating,
  onUpdateRushHigh,
  onDailySolved,
  onVisionBest,
}: PuzzlesModuleProps) {
  const [mode, setMode] = useState<'rated' | 'journey' | 'daily' | 'rush' | 'streak' | 'vision'>('journey');
  const [themeFilter, setThemeFilter] = useState<'All' | PuzzleTheme>('All');
  const [strictPuzzleGating, setStrictPuzzleGating] = useState(true);
  const dailySix = useMemo(() => getDailySixPuzzles(), []);
  const [dailySlot, setDailySlot] = useState(0);
  const [dailyDoneIds, setDailyDoneIds] = useState<string[]>(() => {
    const st = loadTrainingStats();
    return st.dailyCompleted[todayIso()] || [];
  });
  const [streakCount, setStreakCount] = useState(0);
  const [streakEnded, setStreakEnded] = useState(false);
  const [streakBest, setStreakBest] = useState(() => loadTrainingStats().bestPuzzleStreak);
  const streakPool = useMemo(() => [...PUZZLE_BANK].sort((a, b) => a.rating - b.rating), []);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SOLVED_PUZZLES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const markPuzzleSolved = useCallback((puzzleId: string) => {
    setSolvedPuzzleIds((prev) => {
      if (prev.includes(puzzleId)) return prev;
      const next = [...prev, puzzleId];
      try {
        localStorage.setItem(SOLVED_PUZZLES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const filteredPuzzles = useMemo(
    () =>
      themeFilter === 'All'
        ? PUZZLE_BANK
        : PUZZLE_BANK.filter((p) => p.theme === themeFilter),
    [themeFilter],
  );

  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [dailyPuzzleIdx, setDailyPuzzleIdx] = useState<number>(() => {
    // Mix date seed + session entropy so daily challenge feels fresh every visit
    const base = getDailyPuzzleIndex();
    return (base + Math.floor(Math.random() * PUZZLE_BANK.length)) % PUZZLE_BANK.length;
  });

  const drawRandomDailyPuzzle = useCallback(() => {
    setDailyPuzzleIdx((prev) => {
      if (PUZZLE_BANK.length <= 1) return 0;
      let next = Math.floor(Math.random() * PUZZLE_BANK.length);
      if (next === prev) next = (prev + 1) % PUZZLE_BANK.length;
      return next;
    });
  }, []);

  const activePuzzle: ChessPuzzle =
    mode === 'daily'
      ? dailySix[dailySlot % dailySix.length]
      : mode === 'streak'
        ? streakPool[Math.min(streakCount, streakPool.length - 1)]
        : filteredPuzzles[puzzleIdx % filteredPuzzles.length] ?? PUZZLE_BANK[0];

  // Active Puzzle State
  const chessRef = useRef(new Chess(activePuzzle.fen));
  const [fen, setFen] = useState(activePuzzle.fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [hintArrow, setHintArrow] = useState<BoardArrow[]>([]);
  const [status, setStatus] = useState<'solving' | 'solved' | 'failed'>('solving');
  const [statusMsg, setStatusMsg] = useState('');

  // Puzzle Rush State (3-minute survival sprint, 3 strikes)
  const [rushActive, setRushActive] = useState(false);
  const [rushFinished, setRushFinished] = useState(false);
  const [rushTimeSec, setRushTimeSec] = useState(180);
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushScore, setRushScore] = useState(0);

  // Vision / Coordinate Trainer State (30-second sprint)
  const [visionActive, setVisionActive] = useState(false);
  const [visionFinished, setVisionFinished] = useState(false);
  const [visionTimeSec, setVisionTimeSec] = useState(30);
  const [visionTarget, setVisionTarget] = useState<Square>(() => pickRandomSquare());
  const [visionScore, setVisionScore] = useState(0);
  const [visionAttempts, setVisionAttempts] = useState(0);
  const [visionHigh, setVisionHigh] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('chesseon_vision_high') || '0');
    } catch {
      return 0;
    }
  });
  const [visionFlash, setVisionFlash] = useState<Record<string, string>>({});

  const loadPuzzle = useCallback((puzzle: ChessPuzzle) => {
    const c = new Chess(puzzle.fen);
    chessRef.current = c;
    setFen(c.fen());
    setStepIdx(0);
    setLastMove(null);
    setHintArrow([]);
    setStatus('solving');
    setStatusMsg(`${c.turn() === 'w' ? 'White' : 'Black'} to move · Find the winning tactic`);
  }, []);

  useEffect(() => {
    if (mode !== 'vision') {
      loadPuzzle(activePuzzle);
    }
  }, [activePuzzle, loadPuzzle, mode]);

  // Puzzle Rush Timer
  useEffect(() => {
    if (mode !== 'rush' || !rushActive || rushFinished) return;
    const id = window.setInterval(() => {
      setRushTimeSec((t) => {
        if (t <= 1) {
          setRushActive(false);
          setRushFinished(true);
          onUpdateRushHigh(rushScore);
          playChessSound('gameEnd', settings);
          notifyApp({
            kind: rushScore >= 5 ? 'win' : 'streak',
            title: `Puzzle Rush Complete: ${rushScore}!`,
            subtitle:
              rushScore > puzzleRushHigh
                ? 'New personal best score!'
                : `Best: ${Math.max(puzzleRushHigh, rushScore)} puzzles`,
            push: true,
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, onUpdateRushHigh, puzzleRushHigh, rushActive, rushFinished, rushScore, settings]);

  // Vision Trainer Timer
  useEffect(() => {
    if (mode !== 'vision' || !visionActive || visionFinished) return;
    const id = window.setInterval(() => {
      setVisionTimeSec((t) => {
        if (t <= 1) {
          setVisionActive(false);
          setVisionFinished(true);
          setVisionHigh((prev) => {
            const next = Math.max(prev, visionScore);
            try {
              localStorage.setItem('chesseon_vision_high', String(next));
            } catch {
              // ignore storage errors
            }
            return next;
          });
          onVisionBest?.(visionScore);
          playChessSound('gameEnd', settings);
          notifyApp({
            kind: visionScore >= 15 ? 'win' : 'streak',
            title: `Vision Round Done: ${visionScore} squares!`,
            subtitle:
              visionScore > visionHigh
                ? 'New coordinate speed record!'
                : `Best: ${Math.max(visionHigh, visionScore)} squares`,
          });
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, onVisionBest, settings, visionActive, visionFinished, visionHigh, visionScore]);

  const startPuzzleRush = () => {
    setMode('rush');
    setThemeFilter('All');
    setPuzzleIdx(0);
    setRushTimeSec(180);
    setRushStrikes(0);
    setRushScore(0);
    setRushFinished(false);
    setRushActive(true);
    loadPuzzle(PUZZLE_BANK[0]);
    playChessSound('gameStart', settings);
  };

  const startVisionTrainer = () => {
    setMode('vision');
    setVisionTimeSec(30);
    setVisionScore(0);
    setVisionAttempts(0);
    setVisionFinished(false);
    setVisionActive(true);
    setVisionTarget(pickRandomSquare());
    setVisionFlash({});
    playChessSound('gameStart', settings);
  };

  const handleVisionSquareClick = (sq: Square) => {
    if (!visionActive || visionFinished) return;
    setVisionAttempts((a) => a + 1);
    if (sq === visionTarget) {
      const nextScore = visionScore + 1;
      setVisionScore(nextScore);
      setVisionFlash({[sq]: 'rgba(34, 197, 94, 0.55)'});
      playChessSound('correct', settings);
      setVisionTarget(pickRandomSquare());
      if (nextScore > visionHigh) {
        setVisionHigh(nextScore);
        onVisionBest?.(nextScore);
        try {
          localStorage.setItem('chesseon_vision_high', String(nextScore));
        } catch {
          // ignore
        }
      }
    } else {
      setVisionFlash({[sq]: 'rgba(239, 68, 68, 0.55)'});
      playChessSound('wrong', settings);
    }
    window.setTimeout(() => setVisionFlash({}), 220);
  };

  const handlePuzzleMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (status !== 'solving') return false;
    if (mode === 'rush' && (!rushActive || rushFinished)) return false;

    const c = chessRef.current;
    const expectedSan = activePuzzle.solution[stepIdx];
    if (!expectedSan) return false;

    const probe = new Chess(c.fen());
    let attempted;
    try {
      attempted = probe.move(moveInput);
    } catch {
      return false;
    }
    if (!attempted) return false;

    const isCorrectMove =
      attempted.san === expectedSan ||
      (stepIdx === activePuzzle.solution.length - 1 && probe.isCheckmate());

    if (!isCorrectMove) {
      playChessSound('wrong', settings);
      if (mode === 'rush') {
        const nextStrikes = rushStrikes + 1;
        setRushStrikes(nextStrikes);
        if (nextStrikes >= 3) {
          setRushActive(false);
          setRushFinished(true);
          onUpdateRushHigh(rushScore);
          playChessSound('gameEnd', settings);
          notifyApp({
            kind: rushScore >= 5 ? 'win' : 'warning',
            title: `Rush Ended — ${rushScore} Solved`,
            subtitle: `3 strikes reached • High score: ${Math.max(puzzleRushHigh, rushScore)}`,
            push: true,
          });
        } else {
          notifyApp({
            kind: 'warning',
            title: `Strike ${nextStrikes}/3`,
            subtitle: `${attempted.san} wasn't the best move — next puzzle!`,
          });
          setPuzzleIdx((i) => (i + 1) % PUZZLE_BANK.length);
        }
      } else if (mode === 'streak') {
        setStreakEnded(true);
        const st = recordPuzzleStreak(streakCount);
        setStreakBest(st.bestPuzzleStreak);
        setStatus('failed');
        setStatusMsg(`Streak ended at ${streakCount}! One miss ends Puzzle Streak — hit Retry Streak to beat ${st.bestPuzzleStreak}.`);
        playChessSound('gameEnd', settings);
        notifyApp({
          kind: 'warning',
          title: `Streak Ended at ${streakCount}`,
          subtitle: `Best streak: ${st.bestPuzzleStreak} • Hit Retry Streak to go again`,
        });
      } else {
        setStatus('failed');
        setStatusMsg(`Incorrect (${attempted.san}). Try again or view the solution.`);
        onUpdatePuzzleRating(-11);
        notifyApp({
          kind: 'warning',
          title: `Not Quite (${attempted.san})`,
          subtitle: '-11 puzzle rating • Try again or tap Hint',
        });
      }
      return false;
    }

    c.move(moveInput);
    setFen(c.fen());
    setLastMove({from: attempted.from, to: attempted.to});
    setHintArrow([]);

    const nextStep = stepIdx + 1;
    if (nextStep >= activePuzzle.solution.length) {
      playChessSound('correct', settings);
      markPuzzleSolved(activePuzzle.id);
      if (mode === 'rush') {
        const newScore = rushScore + 1;
        setRushScore(newScore);
        onUpdateRushHigh(newScore);
        notifyApp({
          kind: 'correct',
          title: `Solved! Rush Score: ${newScore}`,
          subtitle: `${attempted.san} • Keep going!`,
        });
        window.setTimeout(() => {
          setPuzzleIdx((i) => (i + 1) % PUZZLE_BANK.length);
        }, 280);
      } else if (mode === 'streak') {
        const nextStreak = streakCount + 1;
        setStreakCount(nextStreak);
        const st = recordPuzzleStreak(nextStreak);
        setStreakBest(st.bestPuzzleStreak);
        setStatus('solved');
        setStatusMsg(`Streak ${nextStreak}! ${activePuzzle.explanation}`);
        notifyApp({
          kind: 'streak',
          title: `Streak ${nextStreak}!`,
          subtitle: activePuzzle.explanation,
        });
      } else {
        setStatus('solved');
        setStatusMsg(activePuzzle.explanation);
        onUpdatePuzzleRating(mode === 'daily' ? 18 : 14);
        if (mode === 'daily') {
          const st = recordDailyPuzzleDone(activePuzzle.id);
          setDailyDoneIds(st.dailyCompleted[todayIso()] || []);
          onDailySolved?.();
          notifyApp({
            kind: 'streak',
            title: 'Daily Puzzle Solved! (+18)',
            subtitle: activePuzzle.explanation,
            push: true,
          });
        } else {
          notifyApp({
            kind: 'win',
            title: 'Puzzle Solved! (+14)',
            subtitle: activePuzzle.explanation,
          });
        }
      }
      return true;
    }

    playChessSound(attempted.captured ? 'capture' : 'move', settings);
    notifyApp({
      kind: 'correct',
      title: `Great Move: ${attempted.san}!`,
      subtitle: 'Keep calculating — find the winning follow-up.',
    });
    const oppSan = activePuzzle.solution[nextStep];
    setStepIdx(nextStep + 1);

    window.setTimeout(() => {
      try {
        const oppMove = c.move(oppSan);
        if (oppMove) {
          setFen(c.fen());
          setLastMove({from: oppMove.from, to: oppMove.to});
          playChessSound(oppMove.captured ? 'capture' : 'move', settings);
        }
      } catch {
        // ignore
      }
    }, 320);

    return true;
  };

  const showHint = () => {
    const expectedSan = activePuzzle.solution[stepIdx];
    if (!expectedSan) return;
    const probe = new Chess(chessRef.current.fen());
    try {
      const m = probe.move(expectedSan);
      if (m) {
        setHintArrow([{from: m.from, to: m.to, color: 'yellow'}]);
      }
    } catch {
      // ignore
    }
  };

  const replaySolution = () => {
    const c = new Chess(activePuzzle.fen);
    chessRef.current = c;
    setFen(c.fen());
    setLastMove(null);
    setStatus('solved');
    setStatusMsg(activePuzzle.explanation);

    activePuzzle.solution.forEach((san, i) => {
      window.setTimeout(() => {
        try {
          const m = c.move(san);
          if (m) {
            setFen(c.fen());
            setLastMove({from: m.from, to: m.to});
            playChessSound(m.captured ? 'capture' : 'move', settings);
          }
        } catch {
          // ignore
        }
      }, (i + 1) * 550);
    });
  };

  const playerSide = useMemo(() => new Chess(activePuzzle.fen).turn(), [activePuzzle.fen]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Board */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {mode === 'vision' ? (
          <>
            <div className="w-full max-w-[540px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D]">
              <span className="text-sm font-semibold text-[#F0F3F6] flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-[#D4A135]" />
                Coordinate Vision Trainer
              </span>
              <span className="font-mono text-xl font-bold text-[#F0C95E] tabular-nums">
                {visionActive ? `Click ${visionTarget}` : 'Ready'}
              </span>
            </div>
            <InteractiveChessboard
              fen="8/8/8/8/8/8/8/8 w - - 0 1"
              settings={{...settings, coordinates: false}}
              skipValidation
              interactive={visionActive && !visionFinished}
              extraSquareHighlights={visionFlash}
              onSquareClickOverride={handleVisionSquareClick}
            />
          </>
        ) : (
          <>
            <div className="w-full max-w-[540px] mb-2 p-3 rounded-xl bg-[#161B22] border border-[#2A323D] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#F0F3F6] truncate">
                  {mode === 'daily' ? `Daily Challenge · ${activePuzzle.title}` : activePuzzle.title}{' '}
                  <span className="font-mono text-xs font-normal text-[#8B949E]">
                    · {activePuzzle.theme}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#FACC15] tabular-nums shrink-0">
                  Elo {activePuzzle.rating}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#C9D1D9]">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#F0F3F6] shrink-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-sm border border-[#4B5563] ${
                      playerSide === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
                    }`}
                  />
                  {playerSide === 'w' ? 'White' : 'Black'} to move
                </span>
                <span className="text-[#4B5563]">·</span>
                <span className="text-[#9BA6B2] leading-snug">
                  {status === 'solving'
                    ? statusMsg || `Find the winning ${activePuzzle.theme.toLowerCase()} move`
                    : `${activePuzzle.theme} (${Math.max(1, Math.ceil(activePuzzle.solution.length / 2))} ${Math.ceil(activePuzzle.solution.length / 2) === 1 ? 'move' : 'moves'})`}
                </span>
              </div>
            </div>

            {status !== 'solving' && (
              <div
                className={`w-full max-w-[540px] mb-2 p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 animate-modal-in ${
                  status === 'solved'
                    ? 'bg-[#12261C] border-[#22C55E]/60 text-[#BBF7D0]'
                    : 'bg-[#2A181A] border-[#EF4444]/60 text-[#FECACA]'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  {status === 'solved' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="font-extrabold">
                      {status === 'solved' ? 'Puzzle Solved!' : 'Incorrect Move'}
                    </div>
                    <p className="text-[11px] opacity-90 leading-snug">{statusMsg}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => loadPuzzle(activePuzzle)}
                      className="px-3 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#F0F3F6] text-xs font-bold cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === 'daily') {
                        setDailySlot((s) => (s + 1) % dailySix.length);
                      } else if (mode === 'streak') {
                        if (streakEnded) {
                          setStreakCount(0);
                          setStreakEnded(false);
                        }
                        loadPuzzle(activePuzzle);
                      } else {
                        setPuzzleIdx((i) => (i + 1) % filteredPuzzles.length);
                      }
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer"
                  >
                    {mode === 'daily'
                      ? `Next Daily (${dailySlot + 1}/6)`
                      : mode === 'streak'
                        ? streakEnded
                          ? 'Retry Streak'
                          : 'Next'
                        : 'Next Puzzle'}
                  </button>
                </div>
              </div>
            )}

            <InteractiveChessboard
              fen={fen}
              settings={settings}
              orientation={playerSide}
              interactive={status === 'solving' && (mode !== 'rush' || (rushActive && !rushFinished))}
              allowedColor={playerSide}
              lastMove={lastMove}
              extraArrows={hintArrow}
              onMove={handlePuzzleMove}
            />
          </>
        )}
      </div>

      {/* Right: Mode Controls & Status */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-2xl p-5 space-y-4">
        {/* 6-Mode Switcher */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 rounded-xl bg-[#0D1117]/80 border border-[#242B35]">
          <button
            type="button"
            onClick={() => {
              setMode('rated');
              setRushActive(false);
              setRushFinished(false);
              setVisionActive(false);
            }}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              mode === 'rated' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            Rated
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('journey');
              setRushActive(false);
              setRushFinished(false);
              setVisionActive(false);
            }}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              mode === 'journey' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Trail
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('daily');
              setRushActive(false);
              setRushFinished(false);
              setVisionActive(false);
            }}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              mode === 'daily' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            <CalendarCheck2 className="w-3.5 h-3.5" />
            Daily 6
          </button>
          <button
            type="button"
            onClick={startPuzzleRush}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              mode === 'rush' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            Storm
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('streak');
              setStreakCount(0);
              setStreakEnded(false);
              setRushActive(false);
              setVisionActive(false);
            }}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              mode === 'streak' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            Streak
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('vision');
              setRushActive(false);
            }}
            className={`py-2 px-1.5 rounded-lg text-xs font-bold cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
              mode === 'vision' ? 'bg-[#D4A135] text-[#111318]' : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Vision
          </button>
        </div>

        {mode === 'vision' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 divide-x divide-[#242B35] rounded-xl bg-[#0D1117]/80 border border-[#242B35] py-3">
              <div className="px-2 text-center">
                <div className="text-[11px] text-[#8B949E]">Time</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#F0F3F6] mt-0.5">
                  {visionTimeSec}s
                </div>
              </div>
              <div className="px-2 text-center">
                <div className="text-[11px] text-[#8B949E]">Hits</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#22C55E] mt-0.5">
                  {visionScore}
                </div>
              </div>
              <div className="px-2 text-center">
                <div className="text-[11px] text-[#8B949E]">Accuracy</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#FACC15] mt-0.5">
                  {visionAttempts > 0 ? Math.round((visionScore / visionAttempts) * 100) : 100}%
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs">
              <span className="text-[#8B949E] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FACC15]" />
                Vision Personal Best
              </span>
              <span className="font-mono font-bold tabular-nums text-[#FACC15]">
                {Math.max(visionHigh, visionScore)} squares
              </span>
            </div>

            <button
              type="button"
              onClick={startVisionTrainer}
              className="w-full py-2.5 px-4 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] text-xs font-bold cursor-pointer"
            >
              {visionActive ? 'Restart 30s Vision Sprint' : 'Start 30s Coordinate Sprint'}
            </button>
          </div>
        ) : mode === 'journey' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#0D1117] border border-[#242B35]">
              <div>
                <div className="text-xs font-bold text-[#F0F3F6]">Puzzle Journey Trail</div>
                <div className="text-[11px] text-[#8B949E]">
                  Step through each tactical motif stone to level up
                </div>
              </div>
              <span className="font-mono text-sm font-bold tabular-nums text-[#FACC15]">
                {solvedPuzzleIds.length}/{PUZZLE_BANK.length} Solved
              </span>
            </div>

            <div className="max-h-[420px] overflow-y-auto pr-1 space-y-2.5">
              {JOURNEY_CHAPTERS.map((chap, idx) => {
                const chapterPuzzles = PUZZLE_BANK.filter((p) => p.theme === chap.theme);
                const solvedInChap = chapterPuzzles.filter((p) =>
                  solvedPuzzleIds.includes(p.id),
                ).length;
                const chapterComplete =
                  chapterPuzzles.length > 0 && solvedInChap === chapterPuzzles.length;
                const isActiveChapter = themeFilter === chap.theme;
                const offsetClass =
                  idx % 3 === 0 ? 'ml-0 mr-6' : idx % 3 === 1 ? 'mx-3' : 'ml-6 mr-0';

                return (
                  <button
                    key={chap.theme}
                    type="button"
                    onClick={() => {
                      setThemeFilter(chap.theme);
                      const firstUnsolvedIdx = chapterPuzzles.findIndex(
                        (p) => !solvedPuzzleIds.includes(p.id),
                      );
                      setPuzzleIdx(firstUnsolvedIdx >= 0 ? firstUnsolvedIdx : 0);
                      setMode('rated');
                    }}
                    className={`w-[calc(100%-1.5rem)] ${offsetClass} flex items-center gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      chapterComplete
                        ? 'bg-[#1D2E25] border-[#22C55E]'
                        : isActiveChapter
                          ? 'bg-[#2A2210] border-[#D4A135]'
                          : 'bg-[#0D1117] border-[#2A323D] hover:border-[#D4A135]/60'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shrink-0 font-mono text-xs font-black tabular-nums ${
                        chapterComplete
                          ? 'bg-[#22C55E] border-[#86EFAC] text-[#052E16]'
                          : solvedInChap > 0
                            ? 'bg-[#D4A135] border-[#FACC15] text-[#11151C]'
                            : 'bg-[#161B22] border-[#30363D] text-[#9BA6B2]'
                      }`}
                    >
                      {chapterComplete ? <Check className="w-5 h-5 stroke-[3]" /> : idx + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#F0F3F6] truncate">{chap.title}</div>
                      <div className="text-[11px] text-[#8B949E] truncate">{chap.subtitle}</div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div
                        className={`text-xs font-bold tabular-nums ${
                          chapterComplete ? 'text-[#22C55E]' : 'text-[#FACC15]'
                        }`}
                      >
                        {solvedInChap}/{chapterPuzzles.length}
                      </div>
                      <div className="text-[10px] text-[#8B949E]">Solve</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : mode === 'rated' || mode === 'daily' || mode === 'streak' ? (
          <>
            <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#0D1117] border border-[#242B35]">
              <span className="text-xs text-[#8B949E]">
                {mode === 'daily'
                  ? `Daily 6 · ${dailyDoneIds.filter((id) => dailySix.some((p) => p.id === id)).length}/6 done`
                  : mode === 'streak'
                    ? `Puzzle Streak · Best ${streakBest}`
                    : 'Your Puzzle Rating'}
              </span>
              <span className="font-mono text-lg font-bold tabular-nums text-[#F0C95E]">
                {mode === 'daily'
                  ? `Puzzle ${dailySlot + 1} / 6`
                  : mode === 'streak'
                    ? `${streakCount} in a row`
                    : puzzleRating}
              </span>
            </div>

            {mode === 'daily' && (
              <div className="grid grid-cols-6 gap-1.5">
                {dailySix.map((pz, i) => {
                  const done = dailyDoneIds.includes(pz.id);
                  return (
                    <button
                      key={pz.id}
                      type="button"
                      onClick={() => setDailySlot(i)}
                      className={`h-8 rounded-lg border text-xs font-bold font-mono cursor-pointer transition ${
                        i === dailySlot
                          ? 'border-[#D4A135] bg-[#D4A135]/20 text-[#F0C95E]'
                          : done
                            ? 'border-[#22C55E]/60 bg-[#22C55E]/20 text-[#86EFAC]'
                            : 'border-[#242B35] bg-[#0D1117] text-[#8B949E]'
                      }`}
                    >
                      {done ? '✓' : i + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {mode === 'rated' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setThemeFilter('All');
                    setPuzzleIdx(Math.floor(Math.random() * PUZZLE_BANK.length));
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] hover:border-[#D4A135]/50 text-xs font-semibold text-[#E5E7EB] cursor-pointer"
                >
                  Healthy Mix
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('daily');
                    setDailySlot(0);
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#D4A135]/15 border border-[#D4A135]/40 text-xs font-semibold text-[#F0C95E] cursor-pointer"
                >
                  Puzzle of the Day
                </button>
              </div>
            )}

            {mode === 'rated' && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#9BA6B2]">Filter by Tactical Theme</span>
                <div className="flex flex-wrap gap-1.5">
                  {THEMES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setThemeFilter(t);
                        setPuzzleIdx(0);
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        themeFilter === t
                          ? 'bg-[#D4A135] text-[#111318]'
                          : 'bg-[#0D1117] text-[#9BA6B2] border border-[#242B35] hover:text-[#F0F3F6]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`p-3.5 rounded-lg border text-xs leading-relaxed ${
                status === 'solved'
                  ? 'bg-[#12261C] border-[#22C55E]/40 text-[#BBF7D0]'
                  : status === 'failed'
                    ? 'bg-[#2A181A] border-[#EF4444]/40 text-[#FECACA]'
                    : 'bg-[#0D1117] border-[#242B35] text-[#C9D1D9]'
              }`}
            >
              <div className="flex items-center gap-2 font-bold mb-1">
                {status === 'solved' && <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />}
                {status === 'failed' && <XCircle className="w-4 h-4 text-[#EF4444]" />}
                <span>
                  {status === 'solved'
                    ? 'Puzzle Solved!'
                    : status === 'failed'
                      ? 'Incorrect Move'
                      : `${playerSide === 'w' ? 'White' : 'Black'} to Move`}
                </span>
              </div>
              <p>{statusMsg}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={showHint}
                disabled={status !== 'solving'}
                className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
                Hint
              </button>
              <button
                type="button"
                onClick={replaySolution}
                className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Replay Solution
              </button>
              <button
                type="button"
                onClick={() => loadPuzzle(activePuzzle)}
                className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'daily') {
                    setDailySlot((s) => (s + 1) % dailySix.length);
                  } else if (mode === 'streak') {
                    if (streakEnded) {
                      setStreakCount(0);
                      setStreakEnded(false);
                    }
                    loadPuzzle(activePuzzle);
                  } else {
                    setPuzzleIdx((i) => (i + 1) % filteredPuzzles.length);
                  }
                }}
                className="py-2.5 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {mode === 'daily' ? (
                  <>
                    <Shuffle className="w-3.5 h-3.5" />
                    Next Daily ({dailySlot + 1}/6)
                  </>
                ) : mode === 'streak' ? (
                  streakEnded ? 'Retry Streak' : 'Next Streak Puzzle'
                ) : (
                  'Next Puzzle'
                )}
              </button>
            </div>
          </>
        ) : (
          /* Puzzle Rush Panel */
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] text-center">
                <div className="text-[11px] text-[#8B949E] flex items-center justify-center gap-1">
                  <Timer className="w-3 h-3" />
                  Time
                </div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#F0F3F6] mt-0.5">
                  {Math.floor(rushTimeSec / 60)}:
                  {(rushTimeSec % 60).toString().padStart(2, '0')}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] text-center">
                <div className="text-[11px] text-[#8B949E]">Solved</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#22C55E] mt-0.5">
                  {rushScore}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] text-center">
                <div className="text-[11px] text-[#8B949E]">Strikes</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#F87171] mt-0.5">
                  {rushStrikes} / 3
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs">
              <span className="text-[#8B949E] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#FACC15]" />
                Personal Best
              </span>
              <span className="font-mono font-bold tabular-nums text-[#FACC15]">
                {Math.max(puzzleRushHigh, rushScore)} puzzles
              </span>
            </div>

            {rushFinished && (
              <div className="p-4 rounded-lg bg-[#1A2D23] border border-[#22C55E]/40 space-y-3">
                <div className="font-display text-lg font-bold text-[#F0F3F6]">
                  Rush Complete! Score: {rushScore}
                </div>
                <p className="text-xs text-[#C9D1D9]">
                  {rushStrikes >= 3 ? '3 strikes reached.' : 'Time expired!'}{' '}
                  Click below to start another 3-minute sprint.
                </p>
                <button
                  type="button"
                  onClick={startPuzzleRush}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[#1F1202] text-xs font-bold cursor-pointer"
                >
                  Play Puzzle Rush Again
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full-Width Interactive Branching Puzzle Skill Tree */}
      {(mode === 'journey' || mode === 'rated') && (() => {
        const themeSolvedCount = (theme: PuzzleTheme) =>
          PUZZLE_BANK.filter((p) => p.theme === theme && solvedPuzzleIds.includes(p.id)).length;

        const themeParents: Partial<Record<PuzzleTheme, PuzzleTheme[]>> = {
          Fork: ['Mate in 1'],
          'Discovered Attack': ['Fork'],
          Pin: ['Mate in 1'],
          Skewer: ['Pin'],
          'Mate in 2': ['Fork', 'Pin'],
          'Mating patterns': ['Mate in 2'],
          'Mate in 3': ['Mating patterns'],
          Deflection: ['Discovered Attack', 'Skewer'],
          Attraction: ['Deflection'],
          Sacrifice: ['Attraction'],
          'Quiet moves': ['Sacrifice'],
          'Opening tactics': ['Fork'],
          'Middlegame tactics': ['Opening tactics'],
          'Attack the king': ['Middlegame tactics'],
          'Pawn endgames': ['Skewer'],
          'Rook endgames': ['Pawn endgames'],
          'Queen endgames': ['Rook endgames'],
          'Bishop endgames': ['Rook endgames'],
          'Knight endgames': ['Pawn endgames'],
          'Pawn promotion': ['Pawn endgames'],
        };

        const makeThemeNode = (
          theme: PuzzleTheme,
          title: string,
          subtitle: string,
          isMilestone = false,
        ): SkillTreeNode => {
          const list = PUZZLE_BANK.filter((p) => p.theme === theme);
          const doneInTheme = list.filter((p) => solvedPuzzleIds.includes(p.id)).length;
          const complete = list.length > 0 && doneInTheme === list.length;
          const isActiveTheme = themeFilter === theme;
          const parents = themeParents[theme] ?? [];
          const missingParents = strictPuzzleGating
            ? parents.filter((pt) => {
                const parentList = PUZZLE_BANK.filter((p) => p.theme === pt);
                return parentList.length > 0 && themeSolvedCount(pt) === 0;
              })
            : [];
          const locked = !complete && doneInTheme === 0 && missingParents.length > 0;

          return {
            id: `pz-branch-${theme}`,
            title,
            subtitle: locked
              ? `Solve 1 ${missingParents[0]} puzzle to unlock`
              : subtitle,
            meta: locked
              ? `Requires ${missingParents.join(', ')}`
              : `${list.length} ${list.length === 1 ? 'puzzle' : 'puzzles'}`,
            status: complete
              ? 'completed'
              : locked
                ? 'locked'
                : isActiveTheme
                  ? 'active'
                  : doneInTheme > 0
                    ? 'recommended'
                    : 'unlocked',
            badge: complete
              ? 'DONE'
              : locked
                ? 'LOCKED'
                : isActiveTheme
                  ? 'ACTIVE'
                  : undefined,
            isMilestone,
            progressDone: doneInTheme,
            progressTotal: list.length,
            onClick: () => {
              if (locked) return;
              setThemeFilter(theme);
              const firstUnsolved = list.findIndex((p) => !solvedPuzzleIds.includes(p.id));
              setPuzzleIdx(firstUnsolved >= 0 ? firstUnsolved : 0);
              window.scrollTo({top: 0, behavior: 'smooth'});
            },
            subItems: locked
              ? undefined
              : list.map((p) => ({
                  id: p.id,
                  label: `${p.title} (${p.rating} Elo)`,
                  done: solvedPuzzleIds.includes(p.id),
                  active: activePuzzle.id === p.id,
                  onClick: () => {
                    setThemeFilter(theme);
                    const idx = list.findIndex((x) => x.id === p.id);
                    setPuzzleIdx(idx >= 0 ? idx : 0);
                    window.scrollTo({top: 0, behavior: 'smooth'});
                  },
                })),
          };
        };

        const puzzleTiers: SkillTreeTier[] = [
          {
            id: 'pz-trunk',
            kind: 'trunk',
            branches: [
              {
                id: 'pz-b-start',
                label: 'Foundations Trunk',
                subtitle: 'Spot immediate checkmates to start your climb',
                accentColor: '#38BDF8',
                nodes: [
                  makeThemeNode('Mate in 1', 'First Checkmates', 'Deliver the final blow in one move'),
                ],
              },
            ],
          },
          {
            id: 'pz-split-1',
            kind: 'split',
            title: 'Core Tactical Branches',
            branches: [
              {
                id: 'pz-b-double',
                label: 'Double Attacks & Batteries',
                subtitle: 'Hit two targets or unleash hidden lines',
                accentColor: '#FACC15',
                nodes: [
                  makeThemeNode('Fork', 'Forks & Double Hits', 'Attack two loose pieces together'),
                  makeThemeNode('Discovered Attack', 'Discovered Batteries', 'Reveal a hidden line strike'),
                ],
              },
              {
                id: 'pz-b-lines',
                label: 'Line & Alignment Tactics',
                subtitle: 'Freeze and skewer pieces on ranks & diagonals',
                accentColor: '#38BDF8',
                nodes: [
                  makeThemeNode('Pin', 'Absolute & Relative Pins', 'Freeze defenders against royalty'),
                  makeThemeNode('Skewer', 'Royal Skewers', 'Drive the higher-value piece aside'),
                ],
              },
            ],
          },
          {
            id: 'pz-split-2',
            kind: 'split',
            title: 'Calculation & Sacrifice Branches',
            branches: [
              {
                id: 'pz-b-mates',
                label: 'Mating Net Branch',
                subtitle: 'Multi-move forcing checkmate combinations',
                accentColor: '#F87171',
                nodes: [
                  makeThemeNode('Mate in 2', 'Two-Move Mates', 'Force mate past every defense'),
                  makeThemeNode('Mating patterns', 'Classic Mating Patterns', 'Iconic geometric mate traps'),
                  makeThemeNode('Mate in 3', 'Three-Move Nets', 'Deep forcing calculation', true),
                ],
              },
              {
                id: 'pz-b-sac',
                label: 'Dynamic Sacrifices Branch',
                subtitle: 'Deflect, attract & strike with quiet precision',
                accentColor: '#FB923C',
                nodes: [
                  makeThemeNode('Deflection', 'Deflection', 'Lure defenders off critical squares'),
                  makeThemeNode('Attraction', 'Attraction', 'Pull the king into a mating square'),
                  makeThemeNode('Sacrifice', 'Brilliant Sacrifices', 'Trade material to shatter safety', true),
                  makeThemeNode('Quiet moves', 'Quiet Killer Moves', 'Devastating non-checking moves'),
                ],
              },
            ],
          },
          {
            id: 'pz-split-3',
            kind: 'split',
            title: 'Game Phase & Endgame Branches',
            branches: [
              {
                id: 'pz-b-phases',
                label: 'Battle Phases',
                subtitle: 'Opening traps, middlegame blows & king hunts',
                accentColor: '#D4A135',
                nodes: [
                  makeThemeNode('Opening tactics', 'Opening Traps', 'Punish early development slips'),
                  makeThemeNode('Middlegame tactics', 'Middlegame Tactics', 'Sharp tactical combinations'),
                  makeThemeNode('Attack the king', 'King Hunts', 'Break open castled shelters', true),
                ],
              },
              {
                id: 'pz-b-endgames',
                label: 'Endgame Conversion Tree',
                subtitle: 'Turn small edges into clean victories',
                accentColor: '#A78BFA',
                nodes: [
                  makeThemeNode('Pawn endgames', 'Pawn Endgames', 'Opposition & breakthrough races'),
                  makeThemeNode('Rook endgames', 'Rook Endgames', 'Active rooks & cut-off kings'),
                  makeThemeNode('Queen endgames', 'Queen Endgames', 'Forcing checks & zugzwang'),
                  makeThemeNode('Bishop endgames', 'Bishop Endgames', 'Color control & domination'),
                  makeThemeNode('Knight endgames', 'Knight Endgames', 'Fork nets & corner races'),
                  makeThemeNode('Pawn promotion', 'Promotion Races', 'Crown a new queen first', true),
                ],
              },
            ],
          },
        ];

        return (
          <div className="lg:col-span-12 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-mono text-[#9BA6B2]">
                {strictPuzzleGating
                  ? 'Solve at least 1 puzzle in each branch to unlock deeper tactical branches below.'
                  : 'Free Browse enabled — all puzzle branches are open.'}
              </span>
              <button
                type="button"
                onClick={() => setStrictPuzzleGating((v) => !v)}
                className={`min-h-[34px] px-3 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  strictPuzzleGating
                    ? 'bg-[#2A2210] border-[#D4A135]/70 text-[#FDE047]'
                    : 'bg-[#161B22] border-[#30363D] text-[#9BA6B2] hover:text-white'
                }`}
              >
                {strictPuzzleGating ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                {strictPuzzleGating ? 'Locked Progression' : 'Free Browse'}
              </button>
            </div>
            <SkillTreePath
              rootTitle="Tactical Puzzle Skill Tree"
              rootSubtitle={`${solvedPuzzleIds.length}/${PUZZLE_BANK.length} puzzles solved · Unlock each branch from basics to mastery`}
              doneCount={solvedPuzzleIds.length}
              totalCount={PUZZLE_BANK.length}
              tiers={puzzleTiers}
            />
          </div>
        );
      })()}
    </div>
  );
}
