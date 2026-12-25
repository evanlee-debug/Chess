import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowLeftRight,
  CheckCircle2,
  Crown,
  Dices,
  Eye,
  Flag,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CURATED_CHECKMATE_PATTERNS,
  PIECE_MATE_GUIDES,
  generateProceduralRandomCheckmate,
  getRandomCheckmateChallenge,
  instantiatePattern,
  type ActiveCheckmateChallenge,
  type CheckmatePattern,
  type MatingPieceType,
} from '../../catalog/checkmatePatterns';
import {getEngineMove} from '../../engine/chessEngine';
import type {BoardArrow, ChessSettings} from '../../types/chess';
import {describeChessMove} from '../../utils/hintPolicy';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

const PIECE_TABS: Array<{id: MatingPieceType | 'all'; label: string; piece?: PieceSymbol}> = [
  {id: 'all', label: 'All Pieces'},
  {id: 'q', label: 'Queen', piece: 'q'},
  {id: 'r', label: 'Rook', piece: 'r'},
  {id: 'b', label: 'Bishop', piece: 'b'},
  {id: 'n', label: 'Knight', piece: 'n'},
  {id: 'p', label: 'Pawn', piece: 'p'},
  {id: 'k', label: 'King', piece: 'k'},
];

interface EndgameDrill {
  id: string;
  title: string;
  goal: 'win' | 'hold-draw';
  fen: string;
  playerColor: 'w' | 'b';
  hint: string;
}

const ENDGAME_DRILLS: EndgameDrill[] = [
  {
    id: 'lucena-bridge',
    title: 'Lucena Bridge (Rook Endgame Win)',
    goal: 'win',
    fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1',
    playerColor: 'w',
    hint: 'Step 1: Play Rf1 -> Rf4 (4th rank bridge) or check the black king away from the file so your King steps out and your Rook shields checks!',
  },
  {
    id: 'philidor-shield',
    title: 'Philidor 6th-Rank Defense (Hold Draw)',
    goal: 'hold-draw',
    fen: '4k3/8/4P3/4K3/8/8/5r2/2R5 b - - 0 1',
    playerColor: 'b',
    hint: 'Keep your Rook active on the 3rd/6th rank until White pushes e7, then immediately give endless checks from behind!',
  },
  {
    id: 'kq-vs-k',
    title: 'Queen & King vs Lone King Mate',
    goal: 'win',
    fen: '8/8/8/4k3/8/8/3QK3/8 w - - 0 1',
    playerColor: 'w',
    hint: 'Corral the enemy King to the edge with a knight-distance Queen cage, then bring your King close to deliver mate (avoid stalemate!).',
  },
  {
    id: 'kr-vs-k',
    title: 'Rook Box Checkmate',
    goal: 'win',
    fen: '8/8/4k3/8/8/8/2R1K3/8 w - - 0 1',
    playerColor: 'w',
    hint: 'Cut off the King rank-by-rank with your Rook, use opposition with your King, and mate on the edge.',
  },
  {
    id: 'opposition-pawn',
    title: 'Key Squares & King Opposition',
    goal: 'win',
    fen: '4k3/8/8/4K3/4P3/8/8/8 w - - 0 1',
    playerColor: 'w',
    hint: 'Keep your King in front of the pawn (e6/d6/f6) so you win direct opposition and promote cleanly.',
  },
];

interface CheckmatesModuleProps {
  settings: ChessSettings;
  onOpenAnalysis: (pgn: string) => void;
}

export function CheckmatesModule({settings, onOpenAnalysis}: CheckmatesModuleProps) {
  const [section, setSection] = useState<'mates' | 'endgames'>('mates');

  // Checkmate Atlas state
  const [pieceFilter, setPieceFilter] = useState<MatingPieceType | 'all'>('all');
  const [colorPref, setColorPref] = useState<'random' | 'w' | 'b'>('random');
  const [manualFlip, setManualFlip] = useState(false);

  const [challenge, setChallenge] = useState<ActiveCheckmateChallenge>(() =>
    getRandomCheckmateChallenge('all', 'random', false),
  );
  const chessRef = useRef(new Chess(challenge.fen));
  const [fen, setFen] = useState(challenge.fen);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [hintArrows, setHintArrows] = useState<BoardArrow[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [feedback, setFeedback] = useState<string>(
    `Find checkmate in 1 move with the ${PIECE_MATE_GUIDES[challenge.piece].name}!`,
  );
  const [solvedCount, setSolvedCount] = useState(0);

  // Endgame Practice Drills state
  const [activeDrill, setActiveDrill] = useState<EndgameDrill>(ENDGAME_DRILLS[0]);
  const drillChessRef = useRef(new Chess(ENDGAME_DRILLS[0].fen));
  const [drillFen, setDrillFen] = useState(ENDGAME_DRILLS[0].fen);
  const [drillLastMove, setDrillLastMove] = useState<{from: string; to: string} | null>(null);
  const [drillStatus, setDrillStatus] = useState<string>('Play out this theoretical endgame against the engine.');
  const [drillCompleted, setDrillCompleted] = useState(false);
  const [drillMovesCount, setDrillMovesCount] = useState(0);

  const startEndgameDrill = useCallback((drill: EndgameDrill) => {
    setActiveDrill(drill);
    const c = new Chess(drill.fen);
    drillChessRef.current = c;
    setDrillFen(c.fen());
    setDrillLastMove(null);
    setDrillCompleted(false);
    setDrillMovesCount(0);
    setDrillStatus(drill.hint);
  }, []);

  // Engine reply in Endgame Drills
  useEffect(() => {
    if (section !== 'endgames' || drillCompleted) return;
    const c = drillChessRef.current;
    if (c.isGameOver()) {
      setDrillCompleted(true);
      if (c.isCheckmate()) {
        const playerWon = c.turn() !== activeDrill.playerColor;
        setDrillStatus(playerWon ? 'Checkmate! Endgame drill mastered.' : 'You got checkmated — click Reset to try again.');
        playChessSound('gameEnd', settings);
        notifyApp({
          kind: playerWon ? 'win' : 'warning',
          title: playerWon ? `Endgame Mastered: ${activeDrill.title}!` : 'Checkmated in Drill',
          subtitle: playerWon ? 'Clean technique — try the next drill!' : 'Reset and defend tighter.',
          push: playerWon,
        });
      } else {
        setDrillStatus(
          activeDrill.goal === 'hold-draw'
            ? 'Draw held! Defensive endgame mastered.'
            : 'Stalemate / Draw — reset and go for the win!',
        );
        notifyApp({
          kind: activeDrill.goal === 'hold-draw' ? 'win' : 'info',
          title: activeDrill.goal === 'hold-draw' ? 'Draw Held — Drill Mastered!' : 'Stalemate / Draw',
          subtitle: activeDrill.title,
        });
      }
      return;
    }
    if (c.turn() === activeDrill.playerColor) return;

    const timer = window.setTimeout(async () => {
      const res = await getEngineMove(c.fen(), 1850, 'engine', {skipBook: true});
      if (!res) return;
      const m = c.move(res.move);
      if (m) {
        setDrillFen(c.fen());
        setDrillLastMove({from: m.from, to: m.to});
        playChessSound(m.captured ? 'capture' : 'move', settings);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [activeDrill, drillCompleted, drillFen, section, settings]);

  const handleEndgameMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (drillCompleted) return false;
    const c = drillChessRef.current;
    if (c.turn() !== activeDrill.playerColor) return false;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setDrillFen(c.fen());
      setDrillLastMove({from: m.from, to: m.to});
      setDrillMovesCount((n) => n + 1);
      playChessSound(m.captured ? 'capture' : 'move', settings);
      if (c.isCheckmate()) {
        setDrillCompleted(true);
        setDrillStatus(`Checkmate (${m.san})! ${activeDrill.title} mastered.`);
        playChessSound('gameEnd', settings);
        notifyApp({
          kind: 'win',
          title: `Checkmate (${m.san})!`,
          subtitle: `${activeDrill.title} mastered!`,
          push: true,
        });
      } else if (c.isDraw() || (activeDrill.goal === 'hold-draw' && drillMovesCount >= 14)) {
        setDrillCompleted(true);
        setDrillStatus('Clean draw held! Endgame objective achieved.');
        notifyApp({
          kind: 'win',
          title: 'Clean Draw Held!',
          subtitle: `${activeDrill.title} objective achieved.`,
        });
      }
      return true;
    } catch {
      return false;
    }
  };

  const loadChallenge = useCallback((next: ActiveCheckmateChallenge) => {
    chessRef.current = new Chess(next.fen);
    setChallenge(next);
    setFen(next.fen);
    setSolved(false);
    setRevealed(false);
    setHintArrows([]);
    setLastMove(null);
    setManualFlip(false);
    setFeedback(
      `${next.colorToMate === 'w' ? 'White' : 'Black'} to move — deliver checkmate with the ${PIECE_MATE_GUIDES[next.piece].name}!`,
    );
  }, []);

  const handlePieceFilterChange = (nextPiece: MatingPieceType | 'all') => {
    setPieceFilter(nextPiece);
    loadChallenge(getRandomCheckmateChallenge(nextPiece, colorPref, false));
  };

  const handleColorPrefChange = (nextColor: 'random' | 'w' | 'b') => {
    setColorPref(nextColor);
    loadChallenge(getRandomCheckmateChallenge(pieceFilter, nextColor, false));
  };

  const handleNextRandom = (forceProcedural = false) => {
    const next = forceProcedural
      ? generateProceduralRandomCheckmate(pieceFilter, colorPref)
      : getRandomCheckmateChallenge(pieceFilter, colorPref, false);
    loadChallenge(next);
    playChessSound('move', settings);
  };

  const handleSelectPattern = (pattern: CheckmatePattern) => {
    const inst = instantiatePattern(pattern, colorPref, true);
    loadChallenge(inst);
    playChessSound('move', settings);
  };

  const handleMove = (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
    if (solved || revealed) return false;
    const probe = new Chess(chessRef.current.fen());
    let moved;
    try {
      moved = probe.move(moveInput);
    } catch {
      return false;
    }
    if (!moved) return false;

    if (probe.isCheckmate()) {
      chessRef.current = probe;
      setFen(probe.fen());
      setLastMove({from: moved.from, to: moved.to});
      setHintArrows([]);
      setSolved(true);
      setSolvedCount((c) => c + 1);
      setFeedback(`Checkmate (${moved.san})! ${challenge.explanation}`);
      playChessSound('gameEnd', settings);
      notifyApp({
        kind: 'win',
        title: `Checkmate (${moved.san})!`,
        subtitle: challenge.explanation,
      });
      return true;
    }

    playChessSound('wrong', settings);
    setFeedback(
      `${moved.san} is not checkmate. Remember: checkmate must attack the King AND leave zero legal escapes, blocks, or captures!`,
    );
    notifyApp({
      kind: 'warning',
      title: `Not Checkmate (${moved.san})`,
      subtitle: 'Leave zero legal escapes, blocks, or captures.',
    });
    return false;
  };

  const handleHint = () => {
    if (solved || revealed) return;
    setHintArrows([{from: challenge.from, to: challenge.to, color: 'green', label: '1'}]);
    try {
      const probe = new Chess(challenge.fen);
      const m = probe.move({
        from: challenge.from,
        to: challenge.to,
        promotion: challenge.promotion,
      });
      if (m) {
        setFeedback(`Practice Hint Line: 1. ${describeChessMove(m.piece, m.captured, m.san, m.to)}`);
      }
    } catch {
      // Keep existing feedback
    }
  };

  const handleShowSolution = () => {
    if (solved || revealed) return;
    const c = new Chess(challenge.fen);
    const m = c.move({
      from: challenge.from,
      to: challenge.to,
      promotion: challenge.promotion,
    });
    chessRef.current = c;
    setFen(c.fen());
    setLastMove({from: m.from, to: m.to});
    setHintArrows([{from: m.from, to: m.to, color: 'red', label: '1'}]);
    setRevealed(true);
    setFeedback(`Solution: ${m.san}. ${challenge.explanation}`);
    playChessSound('check', settings);
  };

  const handleReset = () => {
    chessRef.current = new Chess(challenge.fen);
    setFen(challenge.fen);
    setSolved(false);
    setRevealed(false);
    setHintArrows([]);
    setLastMove(null);
    setFeedback(
      `${challenge.colorToMate === 'w' ? 'White' : 'Black'} to move — deliver checkmate with the ${PIECE_MATE_GUIDES[challenge.piece].name}!`,
    );
  };

  const mateHighlights = useMemo(() => {
    if (!solved && !revealed) return {};
    const c = new Chess(fen);
    const enemyColor = challenge.colorToMate === 'w' ? 'b' : 'w';
    const kingSquares = c.findPiece({type: 'k', color: enemyColor});
    if (kingSquares.length === 0) return {};
    const ks = kingSquares[0];
    const kf = 'abcdefgh'.indexOf(ks[0]);
    const kr = Number(ks[1]) - 1;
    const map: Record<string, string> = {[ks]: 'rgba(239, 68, 68, 0.55)'};
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const nf = kf + df;
        const nr = kr + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const sq = `${'abcdefgh'[nf]}${nr + 1}`;
          map[sq] = 'rgba(234, 179, 8, 0.25)';
        }
      }
    }
    return map;
  }, [challenge.colorToMate, fen, revealed, solved]);

  const filteredPatterns = useMemo(
    () =>
      pieceFilter === 'all'
        ? CURATED_CHECKMATE_PATTERNS
        : CURATED_CHECKMATE_PATTERNS.filter((p) => p.piece === pieceFilter),
    [pieceFilter],
  );

  const activeGuide = PIECE_MATE_GUIDES[pieceFilter === 'all' ? challenge.piece : pieceFilter];
  const boardOrientation = manualFlip
    ? challenge.colorToMate === 'w'
      ? 'b'
      : 'w'
    : challenge.colorToMate;

  return (
    <div className="space-y-5">
      {/* Mode Switch: Checkmate Atlas vs Endgame Practice Drills */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#12141A] border border-[#252A34] rounded-xl px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('mates')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              section === 'mates'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            Checkmate Atlas
          </button>
          <button
            type="button"
            onClick={() => setSection('endgames')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              section === 'endgames'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            Endgame Practice Drills
          </button>
        </div>

        <span className="text-xs font-mono text-[#86EFAC] tabular-nums">
          {solvedCount} checkmates solved this session
        </span>
      </div>

      {section === 'endgames' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[540px] flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
              <span className="font-semibold text-[#F0F3F6]">{activeDrill.title}</span>
              <span className="font-mono text-[#F0C95E] tabular-nums">
                Move {Math.floor(drillMovesCount) + 1}
              </span>
            </div>

            <InteractiveChessboard
              fen={drillFen}
              settings={{...settings, legalMoveDots: true}}
              orientation={activeDrill.playerColor}
              interactive={!drillCompleted}
              allowedColor={activeDrill.playerColor}
              lastMove={drillLastMove}
              onMove={handleEndgameMove}
            />

            <div className="w-full max-w-[540px] flex items-center justify-between gap-3 p-3.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs text-[#C9D1D9]">
              <span>{drillStatus}</span>
              <button
                type="button"
                onClick={() => startEndgameDrill(activeDrill)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] font-semibold shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
            <h3 className="font-display text-lg font-bold text-[#F0F3F6]">
              Essential Endgame Drills
            </h3>
            <p className="text-xs text-[#8B949E]">
              Master Lucena, Philidor, King + Queen, Rook Box, and Pawn Opposition against the engine.
            </p>
            <div className="space-y-2">
              {ENDGAME_DRILLS.map((drill) => (
                <button
                  key={drill.id}
                  type="button"
                  onClick={() => startEndgameDrill(drill)}
                  className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    activeDrill.id === drill.id
                      ? 'bg-[#211C11] border-[#D4A135]'
                      : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4654]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#F0F3F6]">{drill.title}</span>
                    <span className="font-mono text-[10px] text-[#F0C95E]">
                      {drill.goal === 'win' ? 'Win' : 'Hold Draw'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8B949E] mt-1">{drill.hint}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Top Filter & Randomizer Bar */}
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F0F3F6] flex items-center gap-2">
                  <Crown className="w-5 h-5 text-[#FACC15]" />
                  Checkmate Atlas — Every Piece & Perspective
                </h2>
                <p className="text-xs text-[#8B949E]">
                  {CURATED_CHECKMATE_PATTERNS.length} named checkmate patterns + infinite random setups from both White and Black perspectives.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#86EFAC] tabular-nums">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                <span>{solvedCount} solved</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PIECE_TABS.map((t) => {
                const active = pieceFilter === t.id;
                const count =
                  t.id === 'all'
                    ? CURATED_CHECKMATE_PATTERNS.length
                    : CURATED_CHECKMATE_PATTERNS.filter((p) => p.piece === t.id).length;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handlePieceFilterChange(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#D4A135] border-[#D4A135] text-[#111318]'
                        : 'bg-[#0D1117] border-[#242B35] text-[#C9D1D9] hover:border-[#444C56]'
                    }`}
                  >
                    {t.piece && (
                      <span className="w-4 h-4 inline-block shrink-0">
                        <PieceSvg
                          type={t.piece}
                          color={active ? 'b' : 'w'}
                          styleId={settings.pieceStyle}
                        />
                      </span>
                    )}
                    <span>{t.label}</span>
                    <span className="font-mono text-[10px] opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#242B35]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#8B949E] mr-1">Side to Mate:</span>
                {(
                  [
                    {id: 'random', label: 'Random (White & Black)'},
                    {id: 'w', label: 'White Only'},
                    {id: 'b', label: 'Black Only'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleColorPrefChange(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                      colorPref === opt.id
                        ? 'bg-[#211C11] border-[#D4A135] text-[#F0C95E]'
                        : 'bg-[#0D1117] border-[#242B35] text-[#9BA6B2] hover:text-[#F0F3F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleNextRandom(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] text-xs font-bold cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                  New Random Checkmate
                </button>
                <button
                  type="button"
                  onClick={() => handleNextRandom(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold text-[#FACC15] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Pure Random Setup
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 flex flex-col items-center gap-3">
              <div className="w-full max-w-[540px] px-4 py-2.5 rounded-xl bg-[#161B22] border border-[#2A323D] text-xs space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-sm border border-[#4B5563] shrink-0 ${
                        challenge.colorToMate === 'w' ? 'bg-[#F3EFE3]' : 'bg-[#1F242B]'
                      }`}
                    />
                    <span className="font-bold text-[#F0F3F6] truncate">{challenge.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[11px] text-[#FACC15]">
                      {challenge.perspectiveLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setManualFlip((v) => !v)}
                      className="p-1 rounded bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] cursor-pointer"
                      title="Flip board perspective"
                      aria-label="Flip board perspective"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-[#C9D1D9] leading-snug">
                  <span className="font-bold text-[#FACC15]">
                    {challenge.colorToMate === 'w' ? 'White' : 'Black'} to move:
                  </span>{' '}
                  {solved || revealed ? 'Force checkmate against the lone king' : feedback}
                </div>
              </div>

              {(solved || revealed) && (
                <div
                  className={`w-full max-w-[540px] p-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 animate-modal-in ${
                    solved
                      ? 'bg-[#12261C] border-[#22C55E]/60 text-[#BBF7D0]'
                      : 'bg-[#1D283A] border-[#3B82F6]/60 text-[#DBEAFE]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold">
                      {solved ? 'Checkmate Delivered!' : 'Solution Shown'}
                    </div>
                    <div className="text-[11px] opacity-90 line-clamp-2">{feedback}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNextRandom(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Next Mate
                  </button>
                </div>
              )}

              <InteractiveChessboard
                fen={fen}
                settings={{...settings, legalMoveDots: true}}
                orientation={boardOrientation}
                interactive={!solved && !revealed}
                allowedColor={challenge.colorToMate}
                lastMove={lastMove}
                extraArrows={hintArrows}
                extraSquareHighlights={mateHighlights}
                onMove={handleMove}
              />

              <div
                className={`w-full max-w-[540px] p-3.5 rounded-lg border text-xs leading-relaxed ${
                  solved
                    ? 'bg-[#12261C] border-[#22C55E]/40 text-[#BBF7D0]'
                    : revealed
                      ? 'bg-[#1D283A] border-[#3B82F6]/40 text-[#DBEAFE]'
                      : 'bg-[#161B22] border-[#2A323D] text-[#C9D1D9]'
                }`}
              >
                {feedback}
              </div>

              <div className="w-full max-w-[540px] flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={solved || revealed}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
                  Hint Arrow
                </button>
                <button
                  type="button"
                  onClick={handleShowSolution}
                  disabled={solved || revealed}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#60A5FA]" />
                  Show Checkmate
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
                  title="Retry this setup"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                  className="py-2.5 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1B222C] border border-[#2A323D] text-xs font-semibold cursor-pointer"
                >
                  Analyze
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#0D1117] border border-[#2A323D] p-1.5 shrink-0">
                    <PieceSvg
                      type={activeGuide.piece}
                      color={challenge.colorToMate}
                      styleId={settings.pieceStyle}
                    />
                  </div>
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wide text-[#F0C95E]">
                      Best Way to Checkmate with the {activeGuide.name}
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#F0F3F6] mt-0.5">
                      {activeGuide.headline}
                    </h3>
                  </div>
                </div>

                <ol className="space-y-2">
                  {activeGuide.steps.map((step, i) => (
                    <li
                      key={i}
                      className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35] text-xs text-[#C9D1D9] leading-relaxed flex gap-2"
                    >
                      <span className="font-mono font-bold text-[#F0C95E] shrink-0">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                <div className="grid grid-cols-1 gap-2 pt-1 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35]">
                    <span className="font-semibold text-[#86EFAC]">Best Partners: </span>
                    <span className="text-[#9BA6B2]">{activeGuide.bestPartners}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0D1117] border border-[#242B35]">
                    <span className="font-semibold text-[#FACC15]">Watch Out: </span>
                    <span className="text-[#9BA6B2]">{activeGuide.watchOut}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                    All {pieceFilter === 'all' ? '42' : PIECE_MATE_GUIDES[pieceFilter].name} Checkmate Patterns
                  </h3>
                  <span className="text-[11px] text-[#8B949E]">Click for random perspective</span>
                </div>

                <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                  {filteredPatterns.map((pat) => {
                    const isCurrent = challenge.id.startsWith(`${pat.id}-`);
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => handleSelectPattern(pat)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-[#211C11] border-[#D4A135]'
                            : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4654]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-6 h-6 shrink-0">
                            <PieceSvg
                              type={pat.piece}
                              color={colorPref === 'b' ? 'b' : 'w'}
                              styleId={settings.pieceStyle}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#EEF2F6] truncate">
                              {pat.name}
                            </div>
                            <div className="text-[10px] text-[#8B949E] truncate">{pat.category}</div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#F0C95E] shrink-0">
                          {pat.winningSan}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
