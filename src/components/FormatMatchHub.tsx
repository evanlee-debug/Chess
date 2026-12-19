import React, {useEffect, useState} from 'react';
import {Bolt, Clock, Play, Shuffle, Sparkles, Swords, X} from 'lucide-react';
import {loadTrainingStats, type TrainingStats} from '../utils/spacedRepetition';

export type StartPositionPreset = 'opening' | 'midgame' | 'full';
export type MatchRuleset = 'insta' | 'quick' | 'classic';

export interface FormatMatchConfig {
  startPreset: StartPositionPreset;
  ruleset: MatchRuleset;
  startingFen: string;
  timeMinutes: number;
  incrementSec: number;
  label: string;
}

const MIDGAME_FENS = [
  'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 2 7',
  'r2q1rk1/pp1nbppp/2p1pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQKB1R w KQ - 0 8',
  'r1b2rk1/pp2bppp/2n1pn2/q2p4/2PP4/2N1PN2/PP1B1PPP/R2QKB1R w KQ - 2 9',
  'r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1B3/PPP2PPP/R2QKB1R w KQ - 4 8',
];

const OPENING_FENS = [
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
  'rnbqkb1r/pp2pppp/2p2n2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 1 4',
  'r1bqkbnr/pp1ppppp/2n5/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
];

interface FormatMatchHubProps {
  onLaunchMatch: (cfg: FormatMatchConfig) => void;
  compact?: boolean;
}

const ROULETTE_OPPONENTS = [
  {name: 'Vlan Der', elo: 1200, style: 'Sharp Club Play'},
  {name: 'Cassie Ling', elo: 850, style: 'Early Castling'},
  {name: 'Stall Matte', elo: 1050, style: 'Stalemate Trapper'},
  {name: 'Witty Alien', elo: 1850, style: 'Gambit Attack'},
  {name: 'IM Eric Rosen', elo: 2380, style: 'Tactical Traps'},
  {name: 'GM Bibisara Assaubayeva', elo: 2495, style: 'Blitz Dynamo'},
  {name: 'GM Javokhir Sindarov', elo: 2675, style: 'Sharp Prodigy'},
];

export const FormatMatchHub: React.FC<FormatMatchHubProps> = ({onLaunchMatch, compact = false}) => {
  const [startPreset, setStartPreset] = useState<StartPositionPreset>('full');
  const [ruleset, setRuleset] = useState<MatchRuleset>('classic');
  const [showIntro, setShowIntro] = useState(false);
  const [introStep, setIntroStep] = useState(0);
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [rouletteLocked, setRouletteLocked] = useState(false);
  const [stats, setStats] = useState<TrainingStats>(() => loadTrainingStats());

  useEffect(() => {
    setStats(loadTrainingStats());
  }, []);

  useEffect(() => {
    if (!rouletteOpen || rouletteLocked) return;
    let ticks = 0;
    const id = window.setInterval(() => {
      ticks += 1;
      setRouletteIdx((prev) => (prev + 1) % ROULETTE_OPPONENTS.length);
      if (ticks >= 14) {
        window.clearInterval(id);
        setRouletteLocked(true);
      }
    }, 95);
    return () => window.clearInterval(id);
  }, [rouletteOpen, rouletteLocked]);

  const buildConfig = (sp: StartPositionPreset, rs: MatchRuleset): FormatMatchConfig => {
    const fen =
      sp === 'midgame'
        ? MIDGAME_FENS[Math.floor(Math.random() * MIDGAME_FENS.length)]
        : sp === 'opening'
          ? OPENING_FENS[Math.floor(Math.random() * OPENING_FENS.length)]
          : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const timeMinutes = rs === 'insta' ? 2 : rs === 'quick' ? 3 : 3;
    const label = `${sp.toUpperCase()} · ${rs === 'insta' ? 'INSTA (+2 Lead)' : rs === 'quick' ? 'QUICK (Move 20)' : 'CLASSIC (3:00)'}`;
    return {
      startPreset: sp,
      ruleset: rs,
      startingFen: fen,
      timeMinutes,
      incrementSec: rs === 'classic' ? 0 : 1,
      label,
    };
  };

  const launchNow = (sp = startPreset, rs = ruleset) => {
    onLaunchMatch(buildConfig(sp, rs));
  };

  const styleDone = Math.min(5, stats.styleGamesPlayed);
  const dominantStyle = (() => {
    const s = stats.styleStats;
    const entries: Array<[string, number]> = [
      ['Tactical Striker', s.captures + s.checks],
      ['Gambit Daredevil', s.gambits * 2],
      ['Positional Anchor', s.solidMoves],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0][1] > 0 ? entries[0][0] : 'Discovering...';
  })();

  return (
    <div className={`rounded-2xl border border-[#D4A135]/25 bg-[#11161F] ${compact ? 'p-3.5' : 'p-5'} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D4A135]">
            <Swords className="h-3.5 w-3.5" />
            Quick Format Hub · 100% Free
          </div>
          <h3 className="text-base font-bold text-[#F5F5F7] mt-0.5">
            Pick your starting battle & ruleset
          </h3>
        </div>
        <button
          onClick={() => {
            setIntroStep(0);
            setShowIntro(true);
          }}
          className="text-xs font-medium text-[#9CA3AF] hover:text-[#F5F5F7] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
        >
          How it works
        </button>
      </div>

      {/* Starting Position */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
          Starting Position
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([
            ['opening', 'OPENING', 'Move 3–4 jump'],
            ['midgame', 'MIDGAME', 'Action from move 1'],
            ['full', 'FULL', 'Standard start'],
          ] as const).map(([id, label, sub]) => (
            <button
              key={id}
              onClick={() => setStartPreset(id)}
              className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                startPreset === id
                  ? 'border-[#D4A135] bg-[#D4A135]/15 text-[#F5F5F7]'
                  : 'border-white/10 bg-[#0D1117] text-[#9CA3AF] hover:border-white/25'
              }`}
            >
              <div className="text-xs font-bold tracking-wide">{label}</div>
              <div className="text-[10px] opacity-80 truncate">{sub}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Ruleset */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9CA3AF]">
          Ruleset
        </div>
        <div className="grid grid-cols-3 gap-2">
          {([
            ['insta', 'INSTA', 'Win by +2 material'],
            ['quick', 'QUICK', 'Sudden death @20'],
            ['classic', 'CLASSIC', 'Full mate · 3:00'],
          ] as const).map(([id, label, sub]) => (
            <button
              key={id}
              onClick={() => setRuleset(id)}
              className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                ruleset === id
                  ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#F5F5F7]'
                  : 'border-white/10 bg-[#0D1117] text-[#9CA3AF] hover:border-white/25'
              }`}
            >
              <div className="text-xs font-bold tracking-wide">{label}</div>
              <div className="text-[10px] opacity-80 truncate">{sub}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          onClick={() => launchNow()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4A135] px-4 py-2 text-xs font-bold text-[#0D1117] hover:bg-[#e1b34a] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Start Match
        </button>
        <button
          onClick={() => {
            setStartPreset('midgame');
            setRuleset('classic');
            launchNow('midgame', 'classic');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 px-3.5 py-2 text-xs font-semibold text-[#86EFAC] hover:bg-[#22C55E]/20 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Bolt className="h-3.5 w-3.5" />
          Mid-Battle 3:00 Blitz
        </button>
        <button
          onClick={() => {
            setRouletteLocked(false);
            setRouletteOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#F5F5F7] hover:bg-white/10 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Shuffle className="h-3.5 w-3.5" />
          VS Roulette
        </button>
      </div>

      {/* Discover Your Chess Style 5-game tracker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D1117] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#D4A135] shrink-0" />
          <div>
            <div className="text-xs font-semibold text-[#F5F5F7]">
              Discover Your Chess Style · <span className="text-[#D4A135]">{styleDone}/5 games</span>
            </div>
            <div className="text-[11px] text-[#9CA3AF]">
              {styleDone >= 5 ? `Style unlocked: ${dominantStyle}` : `Play ${5 - styleDone} more games to reveal your profile`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`h-2.5 w-5 rounded-full transition ${
                i < styleDone ? 'bg-[#22C55E]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>
      </div>

      {/* 2-step How to Play Modal */}
      {showIntro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#D4A135]/40 bg-[#161B22] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#D4A135]">
                Step {introStep + 1} of 2 · Mid-Battle Formats
              </div>
              <button onClick={() => setShowIntro(false)} className="text-[#9CA3AF] hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            {introStep === 0 ? (
              <div className="space-y-2">
                <h4 className="text-lg font-bold text-white">Skip the slow opening</h4>
                <p className="text-sm text-[#9CA3AF] leading-relaxed">
                  Choose <strong className="text-white">Opening</strong> or <strong className="text-white">Midgame</strong> to jump straight into sharp tactical tension with zero memorized theory needed.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <h4 className="text-lg font-bold text-white">Three ways to win</h4>
                <p className="text-sm text-[#9CA3AF] leading-relaxed">
                  <strong className="text-white">Insta</strong> ends the moment someone leads by +2 material. <strong className="text-white">Quick</strong> triggers sudden death on move 20. <strong className="text-white">Classic</strong> is a full 3:00 checkmate battle.
                </p>
              </div>
            )}
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => setIntroStep(introStep === 0 ? 1 : 0)}
                className="text-xs font-semibold text-[#9CA3AF] hover:text-white cursor-pointer"
              >
                {introStep === 0 ? 'Next step' : 'Back'}
              </button>
              <button
                onClick={() => {
                  setShowIntro(false);
                  launchNow('midgame', 'classic');
                }}
                className="rounded-xl bg-[#D4A135] px-4 py-2 text-xs font-bold text-[#0D1117] cursor-pointer"
              >
                Jump into Mid-Battle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VS Matchmaking Roulette Modal */}
      {rouletteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#D4A135]/40 bg-[#161B22] p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#D4A135]">
                {rouletteLocked ? 'Opponent Locked' : 'Matching Challenger...'}
              </span>
              <button onClick={() => setRouletteOpen(false)} className="text-[#9CA3AF] hover:text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0D1117] py-6 px-4 space-y-1.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#D4A135]/15 text-[#D4A135]">
                <Clock className="h-6 w-6" />
              </div>
              <div className="text-xl font-bold text-white">
                {ROULETTE_OPPONENTS[rouletteIdx].name}
              </div>
              <div className="text-xs font-semibold text-[#D4A135] tabular-nums">
                {ROULETTE_OPPONENTS[rouletteIdx].elo} Elo · {ROULETTE_OPPONENTS[rouletteIdx].style}
              </div>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => setRouletteLocked(false)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                Spin Again
              </button>
              <button
                disabled={!rouletteLocked}
                onClick={() => {
                  setRouletteOpen(false);
                  launchNow();
                }}
                className="rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#0D1117] disabled:opacity-40 cursor-pointer"
              >
                Play Match
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
