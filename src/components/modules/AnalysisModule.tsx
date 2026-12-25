import {useEffect, useMemo, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Cpu,
  Film,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  classifyGameMoves,
  formatEvalDisplay,
  getMultiPvAnalysis,
  type EnginePvLine,
} from '../../engine/chessEngine';
import type {
  AnalyzedMove,
  BoardArrow,
  ChessSettings,
  MoveClassification,
} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {getMentorMascot} from '../../utils/mentorMascot';
import {playChessSound} from '../../utils/sound';
import {ChessEditStudio} from '../ChessEditStudio';
import {InteractiveChessboard, type BoardSquareBadge} from '../InteractiveChessboard';
import {OpeningExplorerWidget} from '../OpeningExplorerWidget';
import {
  WrongMovesVideoModal,
  type AiReviewEpisode,
  type MistakeBundle,
} from '../WrongMovesVideoModal';

import {
  getAuthBearerHeaders,
  useCreatorEntitlement,
  type AiEntitlementState,
} from '../../services/subscriptionService';

const SAMPLE_OPERA_PGN =
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#';

const CLASS_ORDER: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'book',
  'inaccuracy',
  'mistake',
  'blunder',
];

const CLASS_META: Record<
  MoveClassification,
  {badge: string; label: string; colorClass: string; bgHex: string}
> = {
  brilliant: {badge: '!!', label: 'Brilliant', colorClass: 'text-[#1BACA6]', bgHex: '#1BACA6'},
  great: {badge: '!', label: 'Great', colorClass: 'text-[#5C8BB0]', bgHex: '#5C8BB0'},
  best: {badge: '★', label: 'Best', colorClass: 'text-[#96BC4B]', bgHex: '#96BC4B'},
  book: {badge: 'Book', label: 'Book', colorClass: 'text-[#A88865]', bgHex: '#A88865'},
  inaccuracy: {badge: '?!', label: 'Inaccuracy', colorClass: 'text-[#F0C15C]', bgHex: '#F0C15C'},
  mistake: {badge: '?', label: 'Mistake', colorClass: 'text-[#E58F2A]', bgHex: '#E58F2A'},
  blunder: {badge: '??', label: 'Blunder', colorClass: 'text-[#CA3431]', bgHex: '#CA3431'},
};

function AccuracyRing({label, accuracy, isWhite}: {label: string; accuracy: number; isWhite: boolean}) {
  const clamped = Math.max(0, Math.min(100, accuracy));
  const r = 22;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - clamped / 100);
  return (
    <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] flex items-center gap-3">
      <div className="relative w-14 h-14 shrink-0">
        <svg viewBox="0 0 56 56" className="w-full h-full -rotate-90">
          <circle cx="28" cy="28" r={r} fill="none" stroke="#222732" strokeWidth="5" />
          <circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke={isWhite ? '#F3EFE3' : '#D4A135'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold tabular-nums text-[#F0F3F6]">
          {clamped}%
        </span>
      </div>
      <div className="min-w-0">
        <div className="text-xs font-bold text-[#F0F3F6]">{label}</div>
        <div className="text-[11px] font-mono text-[#8B949E] tabular-nums">
          Est. {Math.max(400, Math.min(2900, Math.round(650 + clamped * 19.5)))} Elo
        </div>
      </div>
    </div>
  );
}

interface AnalysisModuleProps {
  settings: ChessSettings;
  initialPgn?: string | null;
  onExploreReview?: () => void;
}

export function AnalysisModule({settings, initialPgn, onExploreReview}: AnalysisModuleProps) {
  const [viewMode, setViewMode] = useState<'review' | 'mistakes' | 'studio'>('review');
  const [pgnInput, setPgnInput] = useState(initialPgn || SAMPLE_OPERA_PGN);
  const [fenInput, setFenInput] = useState('');
  const [customStartFen, setCustomStartFen] = useState<string | undefined>(undefined);
  const [loadError, setLoadError] = useState('');

  const [analyzedMoves, setAnalyzedMoves] = useState<AnalyzedMove[]>([]);
  const [whiteAcc, setWhiteAcc] = useState(100);
  const [blackAcc, setBlackAcc] = useState(100);
  const [plyCursor, setPlyCursor] = useState(0);

  // Retry Mistake state
  const [retryMode, setRetryMode] = useState(false);
  const [retryTarget, setRetryTarget] = useState<AnalyzedMove | null>(null);
  const [retryFeedback, setRetryFeedback] = useState('');
  const [copyToast, setCopyToast] = useState('');
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{role: 'user' | 'coach'; text: string; fen?: string}>>([]);
  const [showExplorer, setShowExplorer] = useState(false);

  // AI "What Did I Do Wrong?" + 3D Mascot Video Review state
  const mascot = useMemo(() => getMentorMascot(settings.religion), [settings.religion]);
  const {entitlement, userEmail, applyServerQuota} = useCreatorEntitlement();
  const [aiReviewBusy, setAiReviewBusy] = useState(false);
  const [aiReviewError, setAiReviewError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiEpisodes, setAiEpisodes] = useState<Record<number, AiReviewEpisode>>({});
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [mistakeShowBefore, setMistakeShowBefore] = useState(true);
  const [selectedMistakeIdx, setSelectedMistakeIdx] = useState(0);

  const exportSharePng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0D1117';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#D4A135';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
    ctx.fillStyle = '#D4A135';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CHESSEON · ARCADE GAME REVIEW', 44, 62);
    ctx.fillStyle = '#F5F7FA';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(`White ${whiteAcc}%  ·  Black ${blackAcc}%`, 44, 145);
    ctx.fillStyle = '#22C55E';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(
      `Brilliant: ${classCounts.w.brilliant + classCounts.b.brilliant}   Best: ${classCounts.w.best + classCounts.b.best}   Mistakes: ${classCounts.w.mistake + classCounts.b.mistake}`,
      44,
      208,
    );
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '18px monospace';
    ctx.fillText(`Moves analyzed: ${analyzedMoves.length}`, 44, 260);
    ctx.fillText('100% Free Chess · chesseon.onrender.com', 44, 365);
    const link = document.createElement('a');
    link.download = 'chesseon-game-review.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    setCopyToast('Card exported!');
    notifyApp({
      kind: 'correct',
      title: 'Review Card Exported!',
      subtitle: 'Saved chesseon-game-review.png to your downloads.',
    });
    window.setTimeout(() => setCopyToast(''), 2000);
  };

  const askCoachAboutMove = (promptText: string) => {
    const q = promptText.trim();
    if (!q) return;
    const mv = activeMove || analyzedMoves[analyzedMoves.length - 1];
    const snapFen = mv?.fenAfter || new Chess().fen();
    const reply = (() => {
      if (!mv) return 'Load or step to any move first so I can explain the position.';
      if (mv.classification === 'blunder' || mv.classification === 'mistake' || mv.classification === 'inaccuracy') {
        return `On move ${mv.moveNumber}${mv.color === 'w' ? '.' : '...'} ${mv.san}, the evaluation swung by ${Math.round(mv.cpLoss)} centipawns. Consider ${mv.bestMoveSan} instead — it keeps your pieces coordinated and prevents tactical counterplay.`;
      }
      if (mv.classification === 'brilliant' || mv.classification === 'great') {
        return `${mv.san} is a standout move! It creates sharp initiative and keeps your opponent under serious pressure while maximizing piece activity.`;
      }
      return `${mv.san} is solid (${CLASS_META[mv.classification].label}). Check if your worst-placed piece can improve next, and compare against ${mv.bestMoveSan}.`;
    })();
    setChatMessages((prev) => [...prev, {role: 'user', text: q}, {role: 'coach', text: reply, fen: snapFen}]);
    setChatQuestion('');
  };

  const runAnalysis = (pgnStr: string, startFen?: string) => {
    setLoadError('');
    setRetryMode(false);
    setRetryTarget(null);
    setAiSummary('');
    setAiEpisodes({});
    setAiReviewError('');
    setSelectedMistakeIdx(0);
    try {
      const res = classifyGameMoves(pgnStr, startFen);
      setCustomStartFen(res.startingFen ?? startFen);
      setAnalyzedMoves(res.moves);
      setWhiteAcc(res.whiteAccuracy);
      setBlackAcc(res.blackAccuracy);
      setPlyCursor(res.moves.length);
    } catch {
      setLoadError('Could not analyze this game position.');
      setAnalyzedMoves([]);
      setPlyCursor(0);
    }
  };

  useEffect(() => {
    if (initialPgn && initialPgn.trim()) {
      setPgnInput(initialPgn);
      runAnalysis(initialPgn);
    } else {
      runAnalysis(SAMPLE_OPERA_PGN);
    }
  }, [initialPgn]);

  const currentFen = useMemo(() => {
    if (plyCursor === 0) {
      return customStartFen ?? new Chess().fen();
    }
    return analyzedMoves[plyCursor - 1]?.fenAfter ?? customStartFen ?? new Chess().fen();
  }, [analyzedMoves, customStartFen, plyCursor]);

  const currentLastMove = useMemo(() => {
    if (plyCursor === 0) return null;
    const m = analyzedMoves[plyCursor - 1];
    return m ? {from: m.from, to: m.to} : null;
  }, [analyzedMoves, plyCursor]);

  const multiPvLines: EnginePvLine[] = useMemo(
    () => getMultiPvAnalysis(currentFen, 3, 2),
    [currentFen],
  );

  const bestArrow: BoardArrow[] = useMemo(() => {
    const arrows: BoardArrow[] = [];
    const top = multiPvLines[0];
    if (
      settings.showSuggestionArrows !== false &&
      top &&
      top.firstMoveUci.length >= 4
    ) {
      arrows.push({
        from: top.firstMoveUci.slice(0, 2),
        to: top.firstMoveUci.slice(2, 4),
        color: 'green',
      });
    }

    if (settings.showThreatArrows) {
      try {
        const parts = currentFen.split(' ');
        if (parts.length >= 4) {
          parts[1] = parts[1] === 'w' ? 'b' : 'w';
          parts[3] = '-';
          const threatFen = parts.join(' ');
          const threatProbe = new Chess(threatFen, {skipValidation: true});
          if (!threatProbe.isGameOver()) {
            const oppLines = getMultiPvAnalysis(threatFen, 1, 1);
            const oppTop = oppLines[0];
            if (oppTop && oppTop.firstMoveUci.length >= 4) {
              arrows.push({
                from: oppTop.firstMoveUci.slice(0, 2),
                to: oppTop.firstMoveUci.slice(2, 4),
                color: 'red',
              });
            }
          }
        }
      } catch {
        // ignore illegal null-move probes when side in check
      }
    }

    return arrows;
  }, [currentFen, multiPvLines, settings.showSuggestionArrows, settings.showThreatArrows]);

  const activeMove = plyCursor > 0 ? analyzedMoves[plyCursor - 1] : null;
  const topEval = multiPvLines[0];

  const moveBadges = useMemo(() => {
    if (!activeMove || retryMode) return {};
    const out: Record<string, BoardSquareBadge> = {
      [activeMove.to]: activeMove.classification,
    };
    return out;
  }, [activeMove, retryMode]);

  const classCounts = useMemo(() => {
    const w: Record<MoveClassification, number> = {
      brilliant: 0,
      great: 0,
      best: 0,
      book: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
    };
    const b: Record<MoveClassification, number> = {...w};
    for (const m of analyzedMoves) {
      if (m.color === 'w') w[m.classification]++;
      else b[m.classification]++;
    }
    return {w, b};
  }, [analyzedMoves]);

  const coachReviewText = useMemo(() => {
    if (!activeMove) return 'Step forward or click any point on the evaluation graph to review each move.';
    const meta = CLASS_META[activeMove.classification];
    if (activeMove.classification === 'brilliant') {
      return `${activeMove.san}!! is a Brilliant sacrifice — gaining or keeping clear initiative.`;
    }
    if (activeMove.classification === 'great') {
      return `${activeMove.san}! is a Great forcing move creating immediate threats.`;
    }
    if (activeMove.classification === 'best') {
      return `${activeMove.san} is the engine's top choice in this position.`;
    }
    if (activeMove.classification === 'book') {
      return `${activeMove.san} follows standard opening theory.`;
    }
    return `${activeMove.san} (${meta.label}) drops ${(activeMove.cpLoss / 100).toFixed(2)} pawns. ${
      activeMove.bestMoveSan !== activeMove.san
        ? `${activeMove.bestMoveSan} kept tighter control.`
        : ''
    }`;
  }, [activeMove]);

  const handleLoadInput = () => {
    const cleanFen = fenInput.trim();
    const cleanPgn = pgnInput.trim();

    if (cleanFen) {
      try {
        const test = new Chess(cleanFen, {skipValidation: true});
        setCustomStartFen(test.fen());
        runAnalysis('', test.fen());
        onExploreReview?.();
        return;
      } catch {
        setLoadError('Invalid FEN string.');
        return;
      }
    }

    if (cleanPgn) {
      try {
        const test = new Chess();
        test.loadPgn(cleanPgn);
        const headerFen = test.getHeaders?.()?.FEN;
        setCustomStartFen(headerFen && headerFen.trim() ? headerFen.trim() : undefined);
        runAnalysis(cleanPgn);
        onExploreReview?.();
        return;
      } catch {
        setLoadError('Could not parse PGN.');
        return;
      }
    }
  };

  const mistakeBundles: MistakeBundle[] = useMemo(() => {
    const startFen = customStartFen ?? new Chess().fen();
    const out: MistakeBundle[] = [];
    for (let i = 0; i < analyzedMoves.length; i++) {
      const m = analyzedMoves[i];
      if (
        m.classification !== 'blunder' &&
        m.classification !== 'mistake' &&
        m.classification !== 'inaccuracy'
      ) {
        continue;
      }
      const fenBefore = i === 0 ? startFen : analyzedMoves[i - 1].fenAfter;
      let pvSan: string[] = [];
      const bestArrows: BoardArrow[] = [];
      try {
        const lines = getMultiPvAnalysis(fenBefore, 1, 2);
        pvSan = lines[0]?.pvSan ?? [];
        const probe = new Chess(fenBefore);
        const seq = pvSan.length > 0 ? pvSan.slice(0, 2) : m.bestMoveSan ? [m.bestMoveSan] : [];
        for (let k = 0; k < seq.length; k++) {
          const mv = probe.move(seq[k]);
          if (!mv) break;
          bestArrows.push({
            from: mv.from,
            to: mv.to,
            color: k === 0 ? 'green' : 'yellow',
          });
        }
      } catch {
        // ignore illegal engine line edge cases
      }
      out.push({move: m, fenBefore, pvSan, bestArrows});
    }
    // Sort most impactful first while keeping game order readable
    return out.slice(0, 8);
  }, [analyzedMoves, customStartFen]);

  const activeMistakeBundle = mistakeBundles[selectedMistakeIdx] ?? mistakeBundles[0] ?? null;

  const wrongLinesArrows: BoardArrow[] = useMemo(() => {
    if (!activeMistakeBundle) return [];
    const list: BoardArrow[] = [
      {
        from: activeMistakeBundle.move.from,
        to: activeMistakeBundle.move.to,
        color: 'red',
      },
    ];
    if (mistakeShowBefore) {
      list.push(...activeMistakeBundle.bestArrows);
    }
    return list;
  }, [activeMistakeBundle, mistakeShowBefore]);

  const handleRunAiWrongMoves = async () => {
    if (mistakeBundles.length === 0) return;
    setAiReviewBusy(true);
    setAiReviewError('');
    try {
      const authHeaders = await getAuthBearerHeaders();
      const resp = await fetch('/api/ai/review-wrong-moves', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', ...authHeaders},
        body: JSON.stringify({
          religion: settings.religion ?? 'secular',
          mentorName: mascot.mentorName,
          playerName: 'Tommy',
          mistakes: mistakeBundles.map((b) => ({
            ply: b.move.ply,
            moveNumber: b.move.moveNumber,
            color: b.move.color,
            playedSan: b.move.san,
            playedFrom: b.move.from,
            playedTo: b.move.to,
            bestMoveSan: b.move.bestMoveSan,
            cpLoss: b.move.cpLoss,
            classification: b.move.classification,
            pvSan: b.pvSan,
          })),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        summary?: string;
        episodes?: AiReviewEpisode[];
        quota?: Partial<AiEntitlementState>;
      };
      if (data.quota) applyServerQuota(data.quota);
      if (!resp.ok) {
        setAiReviewError(data.error || 'Could not reach the AI coach right now.');
        return;
      }
      setAiSummary(data.summary || '');
      const map: Record<number, AiReviewEpisode> = {};
      for (const ep of data.episodes ?? []) {
        map[ep.ply] = ep;
      }
      setAiEpisodes(map);
      notifyApp({
        kind: 'correct',
        title: `${mascot.mentorName} Reviewed Your Game!`,
        subtitle: `Ready: ${Object.keys(map).length} move-by-move explanations & drawn arrows.`,
      });
    } catch (err) {
      setAiReviewError(
        err instanceof Error ? err.message : 'Network error reaching the AI review service.',
      );
    } finally {
      setAiReviewBusy(false);
    }
  };

  const firstMistake = useMemo(
    () =>
      analyzedMoves.find(
        (m) =>
          m.classification === 'blunder' ||
          m.classification === 'mistake' ||
          m.classification === 'inaccuracy',
      ) ?? null,
    [analyzedMoves],
  );

  const startRetryMistake = () => {
    const target =
      (plyCursor > 0 &&
        analyzedMoves[plyCursor - 1] &&
        ['blunder', 'mistake', 'inaccuracy'].includes(
          analyzedMoves[plyCursor - 1].classification,
        ) &&
        analyzedMoves[plyCursor - 1]) ||
      firstMistake;

    if (!target) return;
    setPlyCursor(target.ply - 1);
    setRetryTarget(target);
    setRetryMode(true);
    setRetryFeedback(
      `Move ${target.moveNumber}${target.color === 'w' ? '.' : '...'} ${target.san} was a ${target.classification}. Find a stronger move!`,
    );
  };

  const handleBoardExploreMove = (moveInput: {
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
  }) => {
    try {
      const c = new Chess(currentFen, {skipValidation: true});
      const m = c.move(moveInput);
      if (!m) return false;
      playChessSound(m.captured ? 'capture' : 'move', settings);

      if (retryMode && retryTarget) {
        if (m.san === retryTarget.bestMoveSan) {
          setRetryFeedback(`Excellent! ${m.san} is the top engine move.`);
          playChessSound('correct', settings);
        } else {
          setRetryFeedback(`You tried ${m.san}. The engine prefers ${retryTarget.bestMoveSan}.`);
        }
        return true;
      }

      setCustomStartFen(c.fen());
      setAnalyzedMoves([]);
      setPlyCursor(0);
      return true;
    } catch {
      return false;
    }
  };

  // Interactive SVG Eval Graph points
  const evalGraphData = useMemo(() => {
    if (analyzedMoves.length === 0) return null;
    const width = 420;
    const height = 74;
    const points = analyzedMoves.map((m, idx) => {
      const x = analyzedMoves.length === 1 ? width / 2 : (idx / (analyzedMoves.length - 1)) * width;
      const clamped = Math.max(-900, Math.min(900, m.evalAfterCp));
      const pct = 0.5 - (clamped / 1800); // 0 = white crushing (+9), 1 = black crushing (-9)
      const y = Math.max(4, Math.min(height - 4, pct * height));
      return {x, y, ply: m.ply, classification: m.classification};
    });
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${width},${height / 2} L0,${height / 2} Z`;
    return {width, height, points, linePath, areaPath};
  }, [analyzedMoves]);

  // Keyboard navigation: Left/Right/Home/End step through reviewed moves
  useEffect(() => {
    if (viewMode !== 'review' || analyzedMoves.length === 0) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setRetryMode(false);
        setPlyCursor((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setRetryMode(false);
        setPlyCursor((p) => Math.min(analyzedMoves.length, p + 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setRetryMode(false);
        setPlyCursor(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setRetryMode(false);
        setPlyCursor(analyzedMoves.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [analyzedMoves.length, viewMode]);

  return (
    <div className="space-y-4">
      {/* Top Mode Bar: Game Review vs What Did I Do Wrong vs Chess Edit Studio */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#12141A] border border-[#252A34] rounded-xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('review')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              viewMode === 'review'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Game Review
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('mistakes');
              setRetryMode(false);
              if (mistakeBundles.length > 0) {
                const target = mistakeBundles[selectedMistakeIdx] ?? mistakeBundles[0];
                setPlyCursor(mistakeShowBefore ? target.move.ply - 1 : target.move.ply);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              viewMode === 'mistakes'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#FDE68A] hover:text-white border border-[#D4A135]/30'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            What Did I Do Wrong?
            {mistakeBundles.length > 0 && (
              <span className="font-mono text-[10px] opacity-85">({mistakeBundles.length})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('studio')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              viewMode === 'studio'
                ? 'bg-[#D4A135] text-[#111318]'
                : 'bg-[#191D26] text-[#9BA3B0] hover:text-[#F5F7FA]'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5" />
            Chess Edit Studio
          </button>
        </div>
        <button
          type="button"
          onClick={() => setVideoModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold cursor-pointer whitespace-nowrap"
        >
          <Film className="w-3.5 h-3.5" />
          3D {mascot.mentorName} & Tommy Video
        </button>
      </div>

      {viewMode === 'studio' ? (
        <ChessEditStudio settings={settings} customPgn={pgnInput} customTitle="Reviewed Game Edit" />
      ) : viewMode === 'mistakes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Board with Drawn Red Wrong Line & Emerald Best Line Arrows */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            {activeMistakeBundle ? (
              <>
                <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#161B22] border border-[#2A323D] text-xs">
                  <div className="font-bold text-[#F0F3F6]">
                    Mistake {selectedMistakeIdx + 1}/{mistakeBundles.length} ·{' '}
                    <span className="text-[#F87171]">
                      {activeMistakeBundle.move.moveNumber}
                      {activeMistakeBundle.move.color === 'w' ? '.' : '...'}{' '}
                      {activeMistakeBundle.move.san}
                    </span>{' '}
                    vs{' '}
                    <span className="text-[#4ADE80]">
                      {activeMistakeBundle.move.bestMoveSan}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMistakeShowBefore(true)}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        mistakeShowBefore
                          ? 'bg-[#065F46] text-[#DCFCE7]'
                          : 'bg-[#21262D] text-[#9BA6B2]'
                      }`}
                    >
                      Before (Show Fix)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMistakeShowBefore(false)}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        !mistakeShowBefore
                          ? 'bg-[#7F1D1D] text-[#FEE2E2]'
                          : 'bg-[#21262D] text-[#9BA6B2]'
                      }`}
                    >
                      After Mistake
                    </button>
                  </div>
                </div>

                <InteractiveChessboard
                  fen={
                    mistakeShowBefore
                      ? activeMistakeBundle.fenBefore
                      : activeMistakeBundle.move.fenAfter
                  }
                  settings={{...settings, liveEvalBar: true}}
                  lastMove={{
                    from: activeMistakeBundle.move.from,
                    to: activeMistakeBundle.move.to,
                  }}
                  extraArrows={wrongLinesArrows}
                  moveBadges={{
                    [activeMistakeBundle.move.to]: activeMistakeBundle.move.classification,
                  }}
                  evalCp={activeMistakeBundle.move.evalAfterCp}
                  interactive={false}
                />

                <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 text-[11px] px-2 text-[#CBD5E1]">
                  <span>
                    <strong className="text-[#F87171]">Red arrow</strong> = wrong move played ·{' '}
                    <strong className="text-[#4ADE80]">Green/Yellow arrows</strong> = better line
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={selectedMistakeIdx === 0}
                      onClick={() => setSelectedMistakeIdx((i) => Math.max(0, i - 1))}
                      className="px-2.5 py-1 rounded-lg bg-[#21262D] disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={selectedMistakeIdx + 1 >= mistakeBundles.length}
                      onClick={() =>
                        setSelectedMistakeIdx((i) => Math.min(mistakeBundles.length - 1, i + 1))
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#21262D] disabled:opacity-40 font-semibold cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="w-full max-w-[540px] rounded-2xl border border-[#2A323D] bg-[#161B22] p-8 text-center space-y-2">
                <Sparkles className="w-8 h-8 text-[#4ADE80] mx-auto" />
                <h3 className="font-display text-lg font-bold text-[#F0F3F6]">
                  Zero Major Mistakes Found!
                </h3>
                <p className="text-xs text-[#9BA6B2]">
                  Load another game PGN below to inspect mistakes move-by-move with AI explanations and drawn arrows.
                </p>
              </div>
            )}
          </div>

          {/* Right: AI Coach Controls & Move-by-Move Mistake Breakdown */}
          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#242B35]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  AI Wrong-Move Review
                </h2>
                <p className="text-xs text-[#9BA6B2]">
                  Guided by <strong className="text-[#FACC15]">{mascot.mentorName}</strong> · draws red & green lines over every slip
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                disabled={aiReviewBusy || mistakeBundles.length === 0}
                onClick={() => void handleRunAiWrongMoves()}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] disabled:opacity-45 text-[#141005] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                {aiReviewBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {mascot.mentorName} is analyzing every mistake…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Ask AI: What Did I Do Wrong?
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setVideoModalOpen(true)}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Watch 3D {mascot.mentorName} & Tommy Video
              </button>
            </div>

            {aiReviewError && (
              <div className="p-3 rounded-xl bg-[#2A181A] border border-[#EF4444]/50 text-xs text-[#FCA5A5]">
                {aiReviewError}
              </div>
            )}

            {aiSummary && (
              <div className="p-3.5 rounded-xl bg-[#112031] border border-[#2C4461] text-xs text-[#E0F2FE] leading-relaxed">
                <strong className="text-[#FACC15] mr-1">{mascot.mentorName}:</strong>
                {aiSummary}
              </div>
            )}

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-0.5">
              {mistakeBundles.map((b, idx) => {
                const ep = aiEpisodes[b.move.ply];
                const selected = idx === selectedMistakeIdx;
                return (
                  <button
                    key={b.move.ply}
                    type="button"
                    onClick={() => setSelectedMistakeIdx(idx)}
                    className={`w-full text-left p-3.5 rounded-xl border space-y-1.5 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#1D2736] border-[#D4A135]'
                        : 'bg-[#0D1117] border-[#242B35] hover:border-[#3B4B62]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#F87171]">
                        {b.move.moveNumber}
                        {b.move.color === 'w' ? '.' : '...'} {b.move.san} ({b.move.classification})
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#4ADE80]">
                        Try {b.move.bestMoveSan}
                      </span>
                    </div>
                    {ep ? (
                      <>
                        <div className="text-xs font-bold text-[#FACC15]">{ep.headline}</div>
                        <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                          {ep.whatWentWrong}
                        </p>
                        <p className="text-[11px] text-[#86EFAC] leading-relaxed">
                          <strong>Better:</strong> {ep.whyBetterWorks}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] text-[#9BA6B2]">
                        Lost {Math.round(b.move.cpLoss)} cp. Click &ldquo;Ask AI: What Did I Do Wrong?&rdquo; for a friendly move-by-move story explanation.
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Analysis Board + Forced Live Eval Bar */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <InteractiveChessboard
              fen={currentFen}
              settings={{...settings, liveEvalBar: true}}
              lastMove={currentLastMove}
              extraArrows={retryMode ? [] : bestArrow}
              moveBadges={moveBadges}
              evalCp={activeMove?.evalAfterCp ?? topEval?.evalCp ?? 0}
              mateIn={topEval?.mateIn}
              onMove={handleBoardExploreMove}
            />

            {/* Navigation Controls */}
            <div className="w-full max-w-[540px] flex items-center justify-between gap-2 bg-[#161B22] border border-[#2A323D] rounded-xl px-2.5 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setRetryMode(false);
                    setPlyCursor(0);
                  }}
                  className="p-2 rounded-lg hover:bg-[#21262D] cursor-pointer"
                  aria-label="First move (Home)"
                >
                  <ChevronFirst className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRetryMode(false);
                    setPlyCursor((p) => Math.max(0, p - 1));
                  }}
                  className="p-2 rounded-lg hover:bg-[#21262D] cursor-pointer"
                  aria-label="Previous move (Left Arrow)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRetryMode(false);
                    setPlyCursor((p) => Math.min(analyzedMoves.length, p + 1));
                  }}
                  className="p-2 rounded-lg hover:bg-[#21262D] cursor-pointer"
                  aria-label="Next move (Right Arrow)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRetryMode(false);
                    setPlyCursor(analyzedMoves.length);
                  }}
                  className="p-2 rounded-lg hover:bg-[#21262D] cursor-pointer"
                  aria-label="Last move (End)"
                >
                  <ChevronLast className="w-4 h-4" />
                </button>
                <span className="hidden sm:inline font-mono text-[10px] text-[#6E7681] ml-2">
                  ← → keys
                </span>
              </div>

              <div className="flex items-center gap-2">
                {firstMistake && (
                  <button
                    type="button"
                    onClick={startRetryMistake}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry Mistake
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Chess.com Game Review Summary, Eval Graph & Lines */}
          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#242B35] pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  Game Review
                </h2>
                <p className="text-xs text-[#8B949E]">
                  Accuracy, move classifications, and clickable advantage graph
                </p>
              </div>
              <Cpu className="w-5 h-5 text-[#D4A135]" />
            </div>

            {/* Arcade Review Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0D1117] border border-[#D4A135]/30 px-3 py-2.5 text-xs">
              <div className="font-mono font-bold tabular-nums text-[#F0C95E]">
                {plyCursor} / {analyzedMoves.length} MOVES ·{' '}
                <span className="text-[#86EFAC]">
                  {(() => {
                    const g = new Chess(activeMove?.fenAfter || new Chess().fen());
                    const vals: Record<string, number> = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0};
                    let lead = 0;
                    for (const row of g.board()) {
                      for (const sq of row) {
                        if (!sq) continue;
                        lead += sq.color === 'w' ? vals[sq.type] : -vals[sq.type];
                      }
                    }
                    return lead === 0 ? 'Even material' : lead > 0 ? `White +${lead}` : `Black +${Math.abs(lead)}`;
                  })()}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(pgnInput).catch(() => {});
                    setCopyToast('PGN copied!');
                    notifyApp({
                      kind: 'info',
                      title: 'PGN Copied!',
                      subtitle: 'Ready to paste or share anywhere.',
                    });
                    window.setTimeout(() => setCopyToast(''), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161B22] border border-[#2A323D] hover:border-[#D4A135]/50 font-semibold text-[#E5E7EB] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy PGN
                </button>
                <button
                  type="button"
                  onClick={exportSharePng}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D4A135] text-[#0D1117] font-bold cursor-pointer"
                >
                  <Share2 className="w-3 h-3" />
                  Flex It
                </button>
                {copyToast && <span className="text-[10px] font-bold text-[#22C55E]">{copyToast}</span>}
              </div>
            </div>

            {/* Dual Accuracy Rings */}
            <div className="grid grid-cols-2 gap-3">
              <AccuracyRing label="White" accuracy={whiteAcc} isWhite />
              <AccuracyRing label="Black" accuracy={blackAcc} isWhite={false} />
            </div>

            {/* Clickable Evaluation Advantage Graph */}
            {evalGraphData && (
              <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#8B949E]">
                  <span>Evaluation Graph</span>
                  <span className="font-mono tabular-nums text-[#F0C95E]">
                    {plyCursor > 0 ? `Ply ${plyCursor}` : 'Start'}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${evalGraphData.width} ${evalGraphData.height}`}
                  className="w-full h-[74px] rounded bg-[#181C24] overflow-hidden cursor-pointer"
                >
                  <line
                    x1="0"
                    y1={evalGraphData.height / 2}
                    x2={evalGraphData.width}
                    y2={evalGraphData.height / 2}
                    stroke="#333B48"
                    strokeDasharray="3 3"
                  />
                  <path d={evalGraphData.areaPath} fill="rgba(243, 239, 227, 0.22)" />
                  <path d={evalGraphData.linePath} fill="none" stroke="#F0C95E" strokeWidth="2" />
                  {evalGraphData.points.map((pt) => {
                    const selected = pt.ply === plyCursor;
                    const highlightDot =
                      selected ||
                      pt.classification === 'brilliant' ||
                      pt.classification === 'blunder';
                    return (
                      <g
                        key={pt.ply}
                        onClick={() => {
                          setRetryMode(false);
                          setPlyCursor(pt.ply);
                        }}
                      >
                        <circle cx={pt.x} cy={pt.y} r="7" fill="transparent" />
                        {highlightDot && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={selected ? 4.5 : 3}
                            fill={selected ? '#FFFFFF' : CLASS_META[pt.classification].bgHex}
                            stroke="#0D1117"
                            strokeWidth="1.2"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Move Classification Summary Table */}
            <div className="rounded-lg bg-[#0D1117] border border-[#242B35] divide-y divide-[#1D222B] text-xs">
              {CLASS_ORDER.map((cls) => {
                const meta = CLASS_META[cls];
                return (
                  <div key={cls} className="grid grid-cols-3 items-center px-3 py-1.5">
                    <span className="font-mono font-bold tabular-nums text-[#F0F3F6]">
                      {classCounts.w[cls]}
                    </span>
                    <span className={`text-center font-semibold ${meta.colorClass}`}>
                      {meta.badge} {meta.label}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-right text-[#F0F3F6]">
                      {classCounts.b[cls]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Retry Mistake or Active Move Coach Callout */}
            {retryMode && retryFeedback ? (
              <div className="p-3 rounded-lg bg-[#261E11] border border-[#F59E0B]/40 text-xs text-[#FDE68A]">
                {retryFeedback}
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#F0C95E] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Coach Review
                  </span>
                  {activeMove && (
                    <span className={`font-bold ${CLASS_META[activeMove.classification].colorClass}`}>
                      {CLASS_META[activeMove.classification].badge} {CLASS_META[activeMove.classification].label}
                    </span>
                  )}
                </div>
                <p className="text-[#C9D1D9] leading-relaxed">{coachReviewText}</p>
              </div>
            )}

            {/* Multi-line Engine Output */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#9BA6B2] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4A135]" />
                Top Engine Lines
              </div>
              <div className="divide-y divide-[#242B35] rounded-lg border border-[#242B35] bg-[#0D1117]">
                {multiPvLines.map((line) => (
                  <div
                    key={line.rank}
                    className="flex items-center gap-3 px-3 py-2 text-xs font-mono"
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold tabular-nums shrink-0 ${
                        line.evalCp >= 0
                          ? 'bg-[#EEF2F6] text-[#0D1117]'
                          : 'bg-[#21262D] text-[#EEF2F6]'
                      }`}
                    >
                      {formatEvalDisplay(line.evalCp, line.mateIn)}
                    </span>
                    <span className="text-[#C9D1D9] truncate">{line.pvSan.join(' ')}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Annotated Move List */}
            <div className="h-32 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] p-2.5 font-mono text-xs">
              <div className="flex flex-wrap gap-1">
                {analyzedMoves.map((m) => {
                  const selected = plyCursor === m.ply;
                  const meta = CLASS_META[m.classification];
                  return (
                    <button
                      key={m.ply}
                      type="button"
                      onClick={() => {
                        setRetryMode(false);
                        setPlyCursor(m.ply);
                      }}
                      className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#D4A135] text-[#111318] font-bold'
                          : 'hover:bg-[#21262D] text-[#C9D1D9]'
                      }`}
                    >
                      {m.color === 'w' ? `${m.moveNumber}. ` : ''}
                      {m.san}
                      {m.classification !== 'best' && m.classification !== 'book' && (
                        <span className={`ml-1 font-bold ${selected ? 'text-[#111318]' : meta.colorClass}`}>
                          {meta.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Load FEN / PGN */}
            <div className="space-y-2 pt-2 border-t border-[#242B35]">
              <div className="text-xs font-semibold text-[#9BA6B2]">Load Custom FEN or PGN</div>
              <input
                type="text"
                value={fenInput}
                onChange={(e) => setFenInput(e.target.value)}
                placeholder="Optional FEN (leave blank to parse PGN below)"
                className="w-full px-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-mono"
              />
              <textarea
                rows={2}
                value={pgnInput}
                onChange={(e) => setPgnInput(e.target.value)}
                placeholder="Paste PGN moves..."
                className="w-full px-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-mono"
              />
              {loadError && <div className="text-xs text-[#F87171]">{loadError}</div>}
              <button
                type="button"
                onClick={handleLoadInput}
                className="w-full py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Analyze FEN / PGN
              </button>
            </div>

            {/* Ask About This Game Snapshot Chat */}
            <div className="space-y-2 pt-2 border-t border-[#242B35]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F0C95E] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Ask About This Game
                </span>
                <button
                  type="button"
                  onClick={() => askCoachAboutMove('Why is this a mistake for me?')}
                  className="text-[10px] font-semibold text-[#93C5FD] hover:underline cursor-pointer"
                >
                  Why is this a mistake?
                </button>
              </div>
              {chatMessages.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-2 rounded-lg bg-[#0D1117] border border-[#242B35] p-2.5 text-xs">
                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`rounded-lg px-2.5 py-1.5 ${
                        msg.role === 'user'
                          ? 'bg-[#D4A135]/15 text-[#FDE68A] ml-6'
                          : 'bg-[#161B22] text-[#D1D5DB] mr-4 border border-white/5'
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askCoachAboutMove(chatQuestion);
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  value={chatQuestion}
                  onChange={(e) => setChatQuestion(e.target.value)}
                  placeholder="Ask about the current move..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-[#D4A135] text-[#0D1117] font-bold cursor-pointer"
                  aria-label="Send question"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Live Opening Explorer Synced to Current Move */}
            <div className="space-y-2 pt-2 border-t border-[#242B35]">
              <button
                type="button"
                onClick={() => setShowExplorer((v) => !v)}
                className="w-full py-2 px-3 rounded-lg bg-[#0D1117] hover:bg-[#1E2530] border border-[#2A323D] text-xs font-bold text-[#F0F3F6] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#D4A135]" />
                  Live Opening Explorer (At Move {plyCursor})
                </span>
                <span className="font-mono text-[10px] text-[#FACC15]">
                  {showExplorer ? 'Hide' : 'Open'}
                </span>
              </button>
              {showExplorer && (
                <OpeningExplorerWidget
                  compact
                  fen={activeMove?.fenAfter || customStartFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}
                  moves={analyzedMoves.slice(0, plyCursor).map((m) => m.san)}
                  onPlaySan={(san) => {
                    const nextGameMove = analyzedMoves[plyCursor];
                    if (nextGameMove && nextGameMove.san === san) {
                      setPlyCursor((p) => p + 1);
                      setCopyToast(`Followed game: ${san}`);
                    } else {
                      setCopyToast(`Master line: ${san} (game played ${nextGameMove?.san ?? 'end'})`);
                    }
                    window.setTimeout(() => setCopyToast(''), 2200);
                  }}
                  onBack={() => setPlyCursor((p) => Math.max(0, p - 1))}
                  onReset={() => setPlyCursor(0)}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <WrongMovesVideoModal
        open={videoModalOpen}
        settings={settings}
        mistakes={mistakeBundles}
        aiSummary={aiSummary}
        aiEpisodes={aiEpisodes}
        entitlement={entitlement}
        userEmail={userEmail}
        onQuotaUpdate={applyServerQuota}
        onClose={() => setVideoModalOpen(false)}
      />
    </div>
  );
}
