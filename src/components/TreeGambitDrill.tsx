import {useCallback, useEffect, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {ArrowRight, CheckCircle2, Flame, Lightbulb, RotateCcw} from 'lucide-react';
import type {BoardArrow, ChessSettings, GambitLine} from '../types/chess';
import {notifyApp} from '../utils/appNotify';
import {playChessSound} from '../utils/sound';
import {InteractiveChessboard} from './InteractiveChessboard';

interface TreeGambitDrillProps {
  line: GambitLine;
  variationTag?: string;
  settings: ChessSettings;
  alreadyMastered: boolean;
  onMastered: (lineId: string) => void;
  onNextNode?: () => void;
  nextNodeTitle?: string;
}

export function TreeGambitDrill({
  line,
  variationTag,
  settings,
  alreadyMastered,
  onMastered,
  onNextNode,
  nextNodeTitle,
}: TreeGambitDrillProps) {
  const chessRef = useRef(new Chess());
  const replyTimerRef = useRef<number | null>(null);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [plyIdx, setPlyIdx] = useState(0);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [hintArrows, setHintArrows] = useState<BoardArrow[]>([]);
  const [feedback, setFeedback] = useState<string>('');
  const [completed, setCompleted] = useState(false);
  const [wrongCount, setWrongCount] = useState(0);

  const playAutoOpponentMove = useCallback(
    (idx: number) => {
      const step = line.moves[idx];
      if (!step) return;
      replyTimerRef.current = window.setTimeout(() => {
        replyTimerRef.current = null;
        try {
          const m = chessRef.current.move(step.san);
          if (!m) return;
          setFen(chessRef.current.fen());
          setLastMove({from: m.from, to: m.to});
          playChessSound(m.captured ? 'capture' : 'move', settings);
          const nextIdx = idx + 1;
          setPlyIdx(nextIdx);
          if (nextIdx >= line.moves.length) {
            setCompleted(true);
            setFeedback(`Mastered ${line.name}! ${step.comment}`);
            onMastered(line.id);
          } else {
            const turnWord = line.side === 'w' ? 'White' : 'Black';
            setFeedback(
              `Opponent played ${m.san}. ${step.comment} Your move as ${turnWord}!`,
            );
          }
        } catch {
          // ignore
        }
      }, 420);
    },
    [line, onMastered, settings],
  );

  const resetDrill = useCallback(() => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    const c = new Chess();
    chessRef.current = c;
    setFen(c.fen());
    setPlyIdx(0);
    setLastMove(null);
    setHintArrows([]);
    setCompleted(false);
    setWrongCount(0);

    if (line.side === 'b' && line.moves.length > 0) {
      setFeedback(`Playing Black in the ${line.name}. Watch White's first move…`);
      playAutoOpponentMove(0);
    } else {
      setFeedback(
        `Play the ${line.name} as White! Start with move 1 (${line.moves[0]?.comment ?? ''})`,
      );
    }
  }, [line, playAutoOpponentMove]);

  useEffect(() => {
    resetDrill();
    return () => {
      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, [resetDrill]);

  const isPlayerTurn =
    !completed &&
    plyIdx < line.moves.length &&
    ((line.side === 'w' && plyIdx % 2 === 0) || (line.side === 'b' && plyIdx % 2 === 1));

  const handleMove = (move: {from: Square; to: Square; promotion?: PieceSymbol}): boolean => {
    if (!isPlayerTurn) return false;
    const expected = line.moves[plyIdx];
    if (!expected) return false;

    try {
      const probe = new Chess(chessRef.current.fen());
      const attempted = probe.move(move);
      if (!attempted) return false;

      const norm = (s: string) => s.replace(/[+#!?]+$/g, '');
      if (norm(attempted.san) !== norm(expected.san)) {
        playChessSound('wrong', settings);
        setWrongCount((w) => w + 1);
        setFeedback(`Not the main line (${attempted.san}). Try again or tap Hint!`);
        return false;
      }

      const played = chessRef.current.move(move);
      if (!played) return false;
      setFen(chessRef.current.fen());
      setLastMove({from: played.from, to: played.to});
      setHintArrows([]);
      playChessSound(played.captured ? 'capture' : 'move', settings);

      const nextIdx = plyIdx + 1;
      setPlyIdx(nextIdx);
      if (nextIdx >= line.moves.length) {
        setCompleted(true);
        setFeedback(`Line mastered! ${expected.comment}`);
        onMastered(line.id);
        notifyApp({
          kind: 'win',
          title: `Mastered: ${line.name}!`,
          subtitle: 'New branches & variations unlocked in your Tree of Life!',
        });
      } else {
        setFeedback(`Nice! ${played.san} — ${expected.comment}`);
        playAutoOpponentMove(nextIdx);
      }
      return true;
    } catch {
      return false;
    }
  };

  const showHint = () => {
    if (!isPlayerTurn) return;
    const expected = line.moves[plyIdx];
    if (!expected) return;
    try {
      const probe = new Chess(chessRef.current.fen());
      const m = probe.move(expected.san);
      if (m) {
        setHintArrows([{from: m.from, to: m.to, color: 'green'}]);
        setFeedback(`Hint: Look at ${m.san} (${expected.comment})`);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 space-y-2.5">
        {/* Always-visible Objective Card above the board */}
        <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
            <span className="font-bold text-[#22C55E] inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {line.eco} · {variationTag ?? 'Opening Variation'}
            </span>
            <span className="text-[#FACC15] font-bold tabular-nums">
              {line.side === 'w' ? 'White' : 'Black'} · Move {Math.min(plyIdx + 1, line.moves.length)}/{line.moves.length}
            </span>
          </div>
          <div className="text-sm font-bold text-[#F0F3F6] leading-snug">{line.name}</div>
          {!completed && <p className="text-[11px] text-[#C9D1D9] leading-snug">{feedback}</p>}
        </div>

        {/* Instant Top Completion Banner */}
        {completed && (
          <div className="p-3 rounded-xl bg-[#12261C] border border-[#22C55E]/60 text-[#BBF7D0] flex flex-wrap items-center justify-between gap-2 animate-modal-in">
            <div className="flex items-start gap-2 min-w-0 flex-1 text-xs">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-extrabold">
                  Variation Mastered! ({Math.max(50, 100 - wrongCount * 15)}%)
                </div>
                <div className="text-[11px] opacity-90 line-clamp-2">{feedback}</div>
              </div>
            </div>
            {onNextNode && (
              <button
                type="button"
                onClick={onNextNode}
                className="px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {nextNodeTitle ? `Next: ${nextNodeTitle}` : 'Next Node'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation={line.side}
          interactive={isPlayerTurn}
          allowedColor={line.side}
          lastMove={lastMove}
          extraArrows={hintArrows}
          onMove={handleMove}
        />
      </div>

      <div className="lg:col-span-6 space-y-4">
        <div className="pb-2 border-b border-[#242B35] flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E]">
              Gambit & Opening Branch · {line.style}
            </div>
            <h2 className="font-display text-xl font-bold text-[#F0F3F6] mt-0.5">{line.name}</h2>
          </div>
          {(alreadyMastered || completed) && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#22C55E] shrink-0">
              <CheckCircle2 className="w-4 h-4" />
              Mastered
            </span>
          )}
        </div>

        <p className="text-xs text-[#C9D1D9] leading-relaxed">{line.description}</p>

        {/* Move sequence reveal strip */}
        <div className="p-3 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8B949E]">
            <span>LINE MOVES</span>
            <span className="tabular-nums">
              {Math.min(plyIdx, line.moves.length)} / {line.moves.length} played
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {line.moves.map((step, i) => {
              const revealed = i < plyIdx || completed;
              return (
                <span
                  key={i}
                  className={`px-1.5 py-0.5 rounded ${
                    revealed
                      ? 'bg-[#21262D] text-[#EEF2F6]'
                      : 'bg-[#161B22] text-[#484F58]'
                  }`}
                >
                  {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                  {revealed ? step.san : '???'}
                </span>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!isPlayerTurn}
            onClick={showHint}
            className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] disabled:opacity-40 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
            Hint Arrow
          </button>
          <button
            type="button"
            onClick={resetDrill}
            className="py-2.5 px-4 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Line
          </button>
        </div>
      </div>
    </div>
  );
}
