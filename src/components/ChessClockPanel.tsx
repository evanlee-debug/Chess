import React, {useEffect, useRef, useState} from 'react';
import {Pause, Play, RotateCcw, ArrowLeftRight} from 'lucide-react';

const PRESETS = [
  {label: '1+0', min: 1, inc: 0},
  {label: '3+0', min: 3, inc: 0},
  {label: '3+2', min: 3, inc: 2},
  {label: '5+0', min: 5, inc: 0},
  {label: '10+0', min: 10, inc: 0},
  {label: '15+10', min: 15, inc: 10},
];

function fmtClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const tenths = Math.floor((clamped % 1000) / 100);
  if (totalSec < 10) return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ChessClockPanel: React.FC = () => {
  const [presetIdx, setPresetIdx] = useState(2); // 3+2 default
  const [whiteMs, setWhiteMs] = useState(PRESETS[2].min * 60 * 1000);
  const [blackMs, setBlackMs] = useState(PRESETS[2].min * 60 * 1000);
  const [active, setActive] = useState<'w' | 'b' | null>(null);
  const [paused, setPaused] = useState(false);
  const [whiteMoves, setWhiteMoves] = useState(0);
  const [blackMoves, setBlackMoves] = useState(0);
  const [swapped, setSwapped] = useState(false);
  const lastTickRef = useRef<number | null>(null);

  const preset = PRESETS[presetIdx];
  const flagged = whiteMs <= 0 ? 'w' : blackMs <= 0 ? 'b' : null;

  useEffect(() => {
    if (!active || paused || flagged) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - (lastTickRef.current ?? now);
      lastTickRef.current = now;
      if (active === 'w') setWhiteMs((v) => Math.max(0, v - dt));
      else setBlackMs((v) => Math.max(0, v - dt));
    }, 80);
    return () => window.clearInterval(id);
  }, [active, paused, flagged]);

  const buzz = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(18);
      } catch {
        // ignore
      }
    }
  };

  const applyPreset = (idx: number) => {
    setPresetIdx(idx);
    const ms = PRESETS[idx].min * 60 * 1000;
    setWhiteMs(ms);
    setBlackMs(ms);
    setActive(null);
    setPaused(false);
    setWhiteMoves(0);
    setBlackMoves(0);
  };

  const tapSide = (side: 'w' | 'b') => {
    if (flagged) return;
    if (paused) setPaused(false);
    if (!active) {
      setActive(side === 'w' ? 'b' : 'w');
      buzz();
      return;
    }
    if (active !== side) return;
    const incMs = preset.inc * 1000;
    if (side === 'w') {
      setWhiteMs((v) => v + incMs);
      setWhiteMoves((m) => m + 1);
      setActive('b');
    } else {
      setBlackMs((v) => v + incMs);
      setBlackMoves((m) => m + 1);
      setActive('w');
    }
    buzz();
  };

  const topSide: 'w' | 'b' = swapped ? 'w' : 'b';
  const bottomSide: 'w' | 'b' = swapped ? 'b' : 'w';

  const renderPad = (side: 'w' | 'b', flipped: boolean) => {
    const ms = side === 'w' ? whiteMs : blackMs;
    const moves = side === 'w' ? whiteMoves : blackMoves;
    const isRunning = active === side && !paused && !flagged;
    const isLost = flagged === side;
    return (
      <button
        onClick={() => tapSide(side)}
        className={`w-full rounded-2xl border-2 px-6 py-12 transition flex flex-col items-center justify-center gap-2 cursor-pointer select-none ${
          isLost
            ? 'border-red-500 bg-red-500/20 text-red-200'
            : isRunning
              ? 'border-[#22C55E] bg-[#22C55E]/15 text-white shadow-lg shadow-[#22C55E]/10'
              : 'border-white/10 bg-[#161B22] text-[#D1D5DB] hover:border-[#D4A135]/40'
        } ${flipped ? 'rotate-180' : ''}`}
      >
        <div className="text-xs font-semibold uppercase tracking-[0.16em] opacity-75">
          {side === 'w' ? 'White' : 'Black'} · {moves} moves
        </div>
        <div className="text-6xl sm:text-7xl font-black tracking-tight tabular-nums">
          {fmtClock(ms)}
        </div>
        <div className="text-xs font-medium opacity-70">
          {isLost ? 'Time expired!' : isRunning ? 'Tap to end turn' : active ? 'Waiting...' : 'Tap to start opponent'}
        </div>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p, i) => (
            <button
              key={p.label}
              onClick={() => applyPreset(i)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold tabular-nums transition cursor-pointer whitespace-nowrap shrink-0 ${
                presetIdx === i
                  ? 'bg-[#D4A135] text-[#0D1117]'
                  : 'border border-white/10 bg-[#161B22] text-[#9CA3AF] hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSwapped((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Swap
          </button>
          <button
            onClick={() => setPaused((v) => !v)}
            disabled={!active || !!flagged}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-[#D1D5DB] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            onClick={() => applyPreset(presetIdx)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#161B22] px-3 py-1.5 text-xs font-semibold text-[#D1D5DB] hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {renderPad(topSide, true)}
        {renderPad(bottomSide, false)}
      </div>
    </div>
  );
};
