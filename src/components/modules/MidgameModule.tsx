import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowLeftRight,
  Bolt,
  Clock,
  Cpu,
  ExternalLink,
  Flag,
  Lightbulb,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Swords,
  Target,
  Undo2,
  Users,
} from 'lucide-react';
import {
  MIDGAME_OPENING_JUMPINS,
  MIDGAME_SCENARIOS,
  type MidgameCategory,
  type MidgameScenario,
} from '../../catalog/midgames';
import {evaluateStatic, getEngineMove} from '../../engine/chessEngine';
import type {ArchivedGame, BoardArrow, ChessSettings} from '../../types/chess';
import {getCapturedSummary} from '../../utils/material';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {recordStyleGame} from '../../utils/spacedRepetition';
import {InteractiveChessboard} from '../InteractiveChessboard';

type MidgameRuleset = 'insta' | 'quick' | 'classic' | 'study';
type OpponentMode = '800' | '1200' | '1600' | '2100' | 'local';

const MINI_GLYPHS: Record<string, string> = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚',
};

const CATEGORIES: Array<'All' | MidgameCategory> = [
  'All',
  'Tactical Brawls',
  'Positional Plans',
  'Attack & Defense',
  'Transition Battles',
];

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function computeMaterialLead(fen: string): number {
  const c = new Chess(fen);
  let white = 0;
  let black = 0;
  for (const row of c.board()) {
    for (const sq of row) {
      if (!sq) continue;
      if (sq.color === 'w') white += PIECE_VALUES[sq.type];
      else black += PIECE_VALUES[sq.type];
    }
  }
  return white - black;
}

function fmtClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const s = Math.floor(clamped / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function MiniFenBoard({fen}: {fen: string}) {
  const board = useMemo(() => {
    try {
      return new Chess(fen).board();
    } catch {
      return new Chess().board();
    }
  }, [fen]);

  return (
    <div className="grid grid-cols-8 w-16 h-16 rounded-md overflow-hidden border border-[#2A323D] shrink-0">
      {board.map((row, r) =>
        row.map((sq, c) => (
          <div
            key={`${r}-${c}`}
            className={`flex items-center justify-center text-[8px] leading-none select-none ${
              (r + c) % 2 === 0 ? 'bg-[#EBECD0]' : 'bg-[#739552]'
            }`}
          >
            {sq ? (
              <span
                className={
                  sq.color === 'w'
                    ? 'text-white drop-shadow-[0_0.5px_0.5px_rgba(0,0,0,0.9)]'
                    : 'text-[#111827]'
                }
              >
                {MINI_GLYPHS[`${sq.color}${sq.type}`]}
              </span>
            ) : null}
          </div>
        )),
      )}
    </div>
  );
}

interface MidgameModuleProps {
  settings: ChessSettings;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
}

const RULESET_META: Array<{
  id: MidgameRuleset;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {id: 'insta', title: 'Insta', subtitle: 'First to +2 material wins', badge: '+2 Lead'},
  {id: 'quick', title: 'Quick', subtitle: '20 plies sudden death', badge: '10 Moves'},
  {id: 'classic', title: 'Classic', subtitle: '3:00 blitz checkmate', badge: '3:00'},
  {id: 'study', title: 'Study', subtitle: 'Untimed plan practice', badge: 'Free'},
];

const QUICK_LIMIT_PLIES = 20;

export function MidgameModule({
  settings,
  onSaveArchive,
  onOpenAnalysis,
}: MidgameModuleProps) {
  const [ruleset, setRuleset] = useState<MidgameRuleset>('insta');
  const [opponent, setOpponent] = useState<OpponentMode>('1200');
  const [sidePref, setSidePref] = useState<'w' | 'b' | 'random'>(settings.playAs ?? 'w');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MidgameCategory>('All');
  const [customFen, setCustomFen] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);

  // Active game state
  const [inGame, setInGame] = useState(false);
  const [activeScenario, setActiveScenario] = useState<MidgameScenario | null>(null);
  const [startingFen, setStartingFen] = useState<string>(MIDGAME_SCENARIOS[0].fen);
  const [baseMaterialLead, setBaseMaterialLead] = useState(0);
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [flipped, setFlipped] = useState(false);
  const chessRef = useRef(new Chess(MIDGAME_SCENARIOS[0].fen));
  const [fen, setFen] = useState(MIDGAME_SCENARIOS[0].fen);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [whiteMs, setWhiteMs] = useState(180000);
  const [blackMs, setBlackMs] = useState(180000);
  const [thinking, setThinking] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintArrows, setHintArrows] = useState<BoardArrow[]>([]);
  const [outcome, setOutcome] = useState<{result: '1-0' | '0-1' | '1/2-1/2'; reason: string} | null>(
    null,
  );
  const [showPlans, setShowPlans] = useState(true);

  const filteredScenarios = useMemo(
    () =>
      categoryFilter === 'All'
        ? MIDGAME_SCENARIOS
        : MIDGAME_SCENARIOS.filter((s) => s.category === categoryFilter),
    [categoryFilter],
  );

  const finishBattle = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      setOutcome((prev) => {
        if (prev) return prev;
        playChessSound('gameEnd', settings);
        const won =
          (result === '1-0' && playerColor === 'w') ||
          (result === '0-1' && playerColor === 'b');
        const draw = result === '1/2-1/2';
        notifyApp({
          kind: won ? 'win' : draw ? 'info' : 'warning',
          title: won
            ? 'Midgame Victory!'
            : draw
              ? 'Midgame Draw'
              : 'Midgame Battle Over',
          subtitle: `${ruleset.toUpperCase()} • ${reason}`,
          push: won,
        });
        const oppLabel = opponent === 'local' ? 'Local Player' : `Midgame Bot (${opponent})`;
        onSaveArchive({
          id: `mid-${Date.now()}`,
          date: new Date().toLocaleDateString(),
          mode: `Midgame · ${ruleset.toUpperCase()}`,
          whiteName: playerColor === 'w' ? 'You' : oppLabel,
          blackName: playerColor === 'b' ? 'You' : oppLabel,
          whiteElo: playerColor === 'w' ? 'YOU' : opponent === 'local' ? 'OTB' : opponent,
          blackElo: playerColor === 'b' ? 'YOU' : opponent === 'local' ? 'OTB' : opponent,
          playerColor,
          result,
          reason,
          pgn: chessRef.current.pgn(),
          startingFen,
        });
        const hist = chessRef.current.history({verbose: true});
        const hadCheck = hist.some((h) => h.san.includes('+'));
        const hadCap = hist.some((h) => Boolean(h.captured));
        recordStyleGame(hadCheck ? 'checks' : hadCap ? 'captures' : 'solidMoves');
        return {result, reason};
      });
    },
    [onSaveArchive, opponent, playerColor, ruleset, settings, startingFen],
  );

  const startBattle = useCallback(
    (scenario: MidgameScenario, forcedFen?: string) => {
      const targetFen = forcedFen ?? scenario.fen;
      let c: Chess;
      try {
        c = new Chess(targetFen);
      } catch {
        setFenError('Invalid FEN position.');
        return;
      }
      setFenError(null);
      const chosenSide: 'w' | 'b' =
        sidePref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : sidePref;

      chessRef.current = c;
      setActiveScenario(scenario);
      setStartingFen(c.fen());
      setBaseMaterialLead(computeMaterialLead(c.fen()));
      setPlayerColor(chosenSide);
      setFlipped(chosenSide === 'b');
      setFen(c.fen());
      setMoveHistory([]);
      setLastMove(null);
      setWhiteMs(180000);
      setBlackMs(180000);
      setThinking(false);
      setHintText(null);
      setHintArrows([]);
      setOutcome(null);
      setInGame(true);
      playChessSound('gameStart', settings);
    },
    [settings, sidePref],
  );

  const launchRandomMidgame = () => {
    const pick = MIDGAME_SCENARIOS[Math.floor(Math.random() * MIDGAME_SCENARIOS.length)];
    startBattle(pick);
  };

  const launchCustomFen = () => {
    const trimmed = customFen.trim();
    if (!trimmed) {
      setFenError('Paste a valid FEN string to start.');
      return;
    }
    try {
      const check = new Chess(trimmed);
      startBattle(
        {
          id: 'custom-mg',
          title: 'Custom Midgame Setup',
          category: 'Tactical Brawls',
          eco: 'CUS',
          openingName: 'Custom FEN Position',
          fen: check.fen(),
          difficulty: 'Intermediate',
          keyMotif: 'Open Calculation',
          planWhite: 'Look for forcing checks, captures, and threats to claim the initiative.',
          planBlack: 'Coordinate your pieces and stabilize any weak squares around the king.',
          hintNote: 'Tap Hint at any moment to see the engine’s top candidate move.',
        },
        check.fen(),
      );
    } catch {
      setFenError('Could not parse that FEN. Double-check ranks and piece letters.');
    }
  };

  const checkRulesetOutcome = useCallback(
    (c: Chess, pliesPlayed: number) => {
      if (c.isCheckmate()) {
        finishBattle(c.turn() === 'w' ? '0-1' : '1-0', 'Checkmate');
        return true;
      }
      if (c.isDraw()) {
        finishBattle('1/2-1/2', c.isStalemate() ? 'Stalemate' : 'Draw');
        return true;
      }

      if (ruleset === 'insta') {
        const net = computeMaterialLead(c.fen()) - baseMaterialLead;
        if (net >= 2) {
          finishBattle('1-0', `Insta Win · +${net} material lead`);
          return true;
        }
        if (net <= -2) {
          finishBattle('0-1', `Insta Win · +${Math.abs(net)} material lead`);
          return true;
        }
      }

      if (ruleset === 'quick' && pliesPlayed >= QUICK_LIMIT_PLIES) {
        const ev = evaluateStatic(c) / 100;
        if (Math.abs(ev) < 0.35) {
          finishBattle('1/2-1/2', 'Quick Decision · Position dead equal after 10 moves');
        } else {
          finishBattle(ev > 0 ? '1-0' : '0-1', `Quick Decision · Eval ${ev > 0 ? '+' : ''}${ev.toFixed(1)} after 10 moves`);
        }
        return true;
      }

      return false;
    },
    [baseMaterialLead, finishBattle, ruleset],
  );

  // Classic 3:00 clock ticker
  useEffect(() => {
    if (!inGame || ruleset !== 'classic' || outcome) return;
    const id = window.setInterval(() => {
      if (chessRef.current.turn() === 'w') {
        setWhiteMs((m) => {
          if (m <= 100) {
            finishBattle('0-1', 'White flagged on time');
            return 0;
          }
          return m - 100;
        });
      } else {
        setBlackMs((m) => {
          if (m <= 100) {
            finishBattle('1-0', 'Black flagged on time');
            return 0;
          }
          return m - 100;
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [finishBattle, inGame, outcome, ruleset]);

  // Bot reply effect
  useEffect(() => {
    if (!inGame || outcome || opponent === 'local') return;
    const c = chessRef.current;
    if (c.turn() === playerColor || c.isGameOver()) return;

    let cancelled = false;
    setThinking(true);
    const elo = Number(opponent);
    const timer = window.setTimeout(async () => {
      try {
        const res = await getEngineMove(c.fen(), elo, 'positional');
        if (cancelled || !res) return;
        const m = c.move(res.move);
        if (!m) return;
        const hist = c.history();
        setFen(c.fen());
        setMoveHistory(hist);
        setLastMove({from: m.from, to: m.to});
        setHintArrows([]);
        setHintText(null);
        playChessSound(c.isCheck() ? 'check' : m.captured ? 'capture' : 'move', settings);
        checkRulesetOutcome(c, hist.length);
      } finally {
        if (!cancelled) setThinking(false);
      }
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [checkRulesetOutcome, fen, inGame, opponent, outcome, playerColor, settings]);

  const handlePlayerMove = (moveInput: {
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
  }) => {
    if (!inGame || outcome || thinking) return false;
    const c = chessRef.current;
    if (opponent !== 'local' && c.turn() !== playerColor) return false;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      const hist = c.history();
      setFen(c.fen());
      setMoveHistory(hist);
      setLastMove({from: m.from, to: m.to});
      setHintArrows([]);
      setHintText(null);
      playChessSound(c.isCheck() ? 'check' : m.captured ? 'capture' : 'move', settings);
      checkRulesetOutcome(c, hist.length);
      return true;
    } catch {
      return false;
    }
  };

  const handleUndo = () => {
    if (outcome) return;
    const c = chessRef.current;
    if (opponent === 'local') {
      c.undo();
    } else {
      c.undo();
      if (c.turn() !== playerColor) c.undo();
    }
    setFen(c.fen());
    setMoveHistory(c.history());
    setLastMove(null);
    setHintArrows([]);
    setHintText(null);
  };

  const handleHint = async () => {
    const c = chessRef.current;
    if (outcome || c.isGameOver()) return;
    const res = await getEngineMove(c.fen(), 2200, 'positional');
    if (!res) return;
    const clone = new Chess(c.fen());
    try {
      const m = clone.move(res.move);
      if (!m) return;
      setHintArrows([{from: m.from, to: m.to, color: 'green'}]);
      setHintText(`Top candidate: ${m.san} (${m.from} → ${m.to}). ${activeScenario?.hintNote ?? ''}`);
      playChessSound('move', settings);
    } catch {
      // ignore
    }
  };

  const netMaterial = useMemo(
    () => computeMaterialLead(fen) - baseMaterialLead,
    [baseMaterialLead, fen],
  );
  const captured = useMemo(() => getCapturedSummary(fen), [fen]);
  const pliesLeft = Math.max(0, QUICK_LIMIT_PLIES - moveHistory.length);
  const isTurnYours = opponent === 'local' || chessRef.current.turn() === playerColor;

  if (!inGame) {
    return (
      <div className="space-y-6">
        {/* Hero Banner */}
        <div className="bg-[#161B22] border border-[#2A323D] rounded-2xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-5 relative overflow-hidden">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5 text-xs font-mono text-[#D4A135]">
              <Swords className="w-4 h-4 shrink-0" />
              <span className="uppercase tracking-[0.12em] font-semibold">Midgame Arena</span>
              <span className="text-[#444C56]" aria-hidden="true">·</span>
              <span className="text-[#22C55E] font-semibold">16 Free Battles</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F0F3F6] leading-tight">
              Midgame Mode
            </h1>
            <p className="text-sm text-[#9BA6B2] leading-relaxed">
              Skip memorized openings and jump straight into rich tactical and positional battles with Insta (+2 lead), Quick (10-move sudden death), Classic (3:00 blitz), or untimed plan study.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={launchRandomMidgame}
              className="px-5 py-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-extrabold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              Play Random Midgame
            </button>
            <a
              href="https://zappchess.com"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-3 rounded-xl bg-[#2A2210] hover:bg-[#3A2E14] border border-[#D4A135]/70 text-[#FEF3C7] font-bold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 text-[#FACC15]" />
              Play Live on Zapp Chess
            </a>
          </div>
        </div>

        {/* Unified Setup Strip */}
        <div className="bg-[#161B22] border border-[#2A323D] rounded-2xl grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#242B35]">
          <div className="lg:col-span-6 p-4 sm:p-5 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8B949E]">
              Ruleset
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {RULESET_META.map((r) => {
                const active = ruleset === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRuleset(r.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'bg-[#2A210D] border-[#D4A135] text-[#F0F3F6]'
                        : 'bg-[#0D1117]/70 border-[#242B35] text-[#C9D1D9] hover:border-[#444C56]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs">{r.title}</span>
                      <span className="font-mono text-[9px] text-[#FACC15]">{r.badge}</span>
                    </div>
                    <div className="text-[10px] text-[#8B949E] mt-1 leading-snug">{r.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 p-4 sm:p-5 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8B949E]">
              Opponent Strength
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 gap-1.5">
              {(
                [
                  {id: '800', label: '800'},
                  {id: '1200', label: '1200'},
                  {id: '1600', label: '1600'},
                  {id: '2100', label: '2100'},
                  {id: 'local', label: 'Local'},
                ] as const
              ).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOpponent(o.id)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-bold cursor-pointer flex items-center justify-center gap-1 ${
                    opponent === o.id
                      ? 'bg-[#22C55E] border-[#22C55E] text-[#052E16]'
                      : 'bg-[#0D1117]/70 border-[#242B35] text-[#C9D1D9] hover:border-[#444C56]'
                  }`}
                >
                  {o.id === 'local' ? <Users className="w-3 h-3" /> : <Cpu className="w-3 h-3" />}
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 p-4 sm:p-5 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8B949E]">
              Play As
            </div>
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
              {(['w', 'b', 'random'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSidePref(s)}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                    sidePref === s
                      ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                      : 'bg-[#0D1117]/70 border-[#242B35] text-[#C9D1D9] hover:border-[#444C56]'
                  }`}
                >
                  {s === 'w' ? 'White' : s === 'b' ? 'Black' : 'Random'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-[#161B22] border border-[#242B35] p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-[#D4A135] text-[#11151C]'
                    : 'text-[#9BA6B2] hover:text-[#F0F3F6]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-[#8B949E] tabular-nums">
            {filteredScenarios.length} battle scenarios
          </span>
        </div>

        {/* Midgame Scenario Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredScenarios.map((sc) => (
            <div
              key={sc.id}
              className="rounded-2xl border border-[#2A323D] bg-[#161B22] hover:border-[#D4A135]/70 hover:-translate-y-[1px] p-4 sm:p-5 flex flex-col justify-between gap-3.5 cursor-default"
            >
              <div className="flex items-start gap-3">
                <MiniFenBoard fen={sc.fen} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#FACC15]">
                    <span>{sc.eco}</span>
                    <span>·</span>
                    <span className="text-[#9BA6B2]">{sc.difficulty}</span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#F0F3F6] leading-snug">
                    {sc.title}
                  </h3>
                  <div className="text-[11px] text-[#8B949E] truncate">{sc.openingName}</div>
                  <div className="text-[11px] text-[#22C55E] font-medium">{sc.keyMotif}</div>
                </div>
              </div>
              <p className="text-xs text-[#C9D1D9] leading-relaxed line-clamp-2">
                {sidePref === 'b' ? sc.planBlack : sc.planWhite}
              </p>
              <button
                type="button"
                onClick={() => startBattle(sc)}
                className="w-full py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Battle This Position
              </button>
            </div>
          ))}
        </div>

        {/* Opening Jump-Ins + Custom FEN */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-[#161B22] border border-[#2A323D] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Bolt className="w-4 h-4 text-[#FACC15]" />
              <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
                Quick Opening Jump-Ins (Move 3)
              </h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {MIDGAME_OPENING_JUMPINS.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() =>
                    startBattle({
                      id: op.id,
                      title: op.label,
                      category: 'Transition Battles',
                      eco: op.eco,
                      openingName: op.label,
                      fen: op.fen,
                      difficulty: 'Beginner',
                      keyMotif: 'Opening Tabiya',
                      planWhite: 'Complete development smoothly and fight for central squares.',
                      planBlack: 'Challenge White’s center and castle safely.',
                      hintNote: 'Look for active piece development before launching tactical strikes.',
                    })
                  }
                  className="p-2.5 rounded-lg bg-[#0D1117] hover:bg-[#1E2530] border border-[#2A323D] hover:border-[#D4A135] text-left cursor-pointer"
                >
                  <div className="font-mono text-[10px] text-[#FACC15]">{op.eco}</div>
                  <div className="text-xs font-bold text-[#F0F3F6] truncate">{op.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-4 space-y-2.5">
            <h3 className="font-display text-sm font-bold text-[#F0F3F6]">
              Start From Custom FEN
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={customFen}
                onChange={(e) => setCustomFen(e.target.value)}
                placeholder="Paste any midgame FEN…"
                className="flex-1 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-mono text-[#EEF2F6]"
              />
              <button
                type="button"
                onClick={launchCustomFen}
                className="px-3.5 py-2 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                Launch
              </button>
            </div>
            {fenError && <p className="text-[11px] text-[#FCA5A5]">{fenError}</p>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Board + Clocks / Ruleset HUD */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        {/* Opponent / Top Strip */}
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[#F0F3F6] truncate">
              {opponent === 'local'
                ? flipped
                  ? 'White (Local)'
                  : 'Black (Local)'
                : `Midgame Bot (${opponent})`}
            </span>
            {thinking && <span className="text-[11px] text-[#FACC15] font-mono">thinking…</span>}
            {captured.whiteAdvantage < 0 && (
              <span className="font-mono text-[11px] text-[#9BA6B2]">
                +{Math.abs(captured.whiteAdvantage)}
              </span>
            )}
          </div>
          {ruleset === 'classic' && (
            <span className="font-mono text-sm font-bold tabular-nums text-[#F0F3F6]">
              {fmtClock(flipped ? whiteMs : blackMs)}
            </span>
          )}
        </div>

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation={flipped ? 'b' : 'w'}
          interactive={!outcome && isTurnYours && !thinking}
          lastMove={lastMove}
          extraArrows={hintArrows}
          onMove={handlePlayerMove}
        />

        {/* Bottom / Player Strip */}
        <div className="w-full max-w-[540px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-[#22C55E] truncate">
              {opponent === 'local'
                ? flipped
                  ? 'Black (Local)'
                  : 'White (Local)'
                : `You (${playerColor === 'w' ? 'White' : 'Black'})`}
            </span>
            {captured.whiteAdvantage > 0 && (
              <span className="font-mono text-[11px] text-[#9BA6B2]">
                +{captured.whiteAdvantage}
              </span>
            )}
          </div>
          {ruleset === 'classic' && (
            <span className="font-mono text-sm font-bold tabular-nums text-[#22C55E]">
              {fmtClock(flipped ? blackMs : whiteMs)}
            </span>
          )}
        </div>
      </div>

      {/* Right: Ruleset Goal + Plans + Move List + Controls */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#242B35]">
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-[#FACC15] uppercase">
              {activeScenario?.eco} · {ruleset.toUpperCase()} MODE
            </div>
            <h2 className="font-display text-lg font-bold text-[#F0F3F6] truncate">
              {activeScenario?.title}
            </h2>
            <p className="text-xs text-[#8B949E]">{activeScenario?.keyMotif}</p>
          </div>
          <button
            type="button"
            onClick={() => setInGame(false)}
            className="px-2.5 py-1.5 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-semibold cursor-pointer shrink-0"
          >
            All Positions
          </button>
        </div>

        {/* Live Goal Tracker */}
        {ruleset === 'insta' && (
          <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#9BA6B2] flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#FACC15]" />
                Net Material Shift
              </span>
              <span
                className={`font-bold tabular-nums ${
                  netMaterial > 0 ? 'text-[#22C55E]' : netMaterial < 0 ? 'text-[#F87171]' : 'text-[#EEF2F6]'
                }`}
              >
                {netMaterial > 0 ? `+${netMaterial}` : netMaterial} / ±2 Goal
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#161B22] overflow-hidden relative">
              <div
                className={`h-full transition-all duration-300 ${
                  netMaterial >= 0 ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
                }`}
                style={{
                  width: `${Math.min(100, Math.abs(netMaterial) * 50)}%`,
                  marginLeft: netMaterial >= 0 ? '50%' : `${Math.max(0, 50 - Math.abs(netMaterial) * 50)}%`,
                }}
              />
            </div>
          </div>
        )}

        {ruleset === 'quick' && (
          <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 flex items-center justify-between text-xs font-mono">
            <span className="text-[#9BA6B2] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FACC15]" />
              Plies Left Until Decision
            </span>
            <span className="font-bold text-[#FACC15] tabular-nums">
              {pliesLeft} / {QUICK_LIMIT_PLIES}
            </span>
          </div>
        )}

        {/* Outcome Banner */}
        {outcome && (
          <div className="rounded-xl bg-[#2A210D]/70 border border-[#D4A135] p-4 space-y-2.5">
            <div className="font-display text-base font-extrabold text-[#FACC15]">
              {outcome.result} · {outcome.reason}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => activeScenario && startBattle(activeScenario, startingFen)}
                className="flex-1 py-2 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
              >
                Rematch
              </button>
              <button
                type="button"
                onClick={launchRandomMidgame}
                className="flex-1 py-2 px-3 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] text-[#11151C] text-xs font-bold cursor-pointer"
              >
                Next Random
              </button>
              <button
                type="button"
                onClick={() => onOpenAnalysis(chessRef.current.pgn())}
                className="w-full py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
              >
                Analyze This Battle
              </button>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => void handleHint()}
            disabled={Boolean(outcome)}
            className="py-2 px-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] disabled:opacity-40 border border-[#2A323D] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
            Hint
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={moveHistory.length === 0 || Boolean(outcome)}
            className="py-2 px-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] disabled:opacity-40 border border-[#2A323D] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="py-2 px-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Flip
          </button>
          <button
            type="button"
            onClick={() => activeScenario && startBattle(activeScenario, startingFen)}
            className="py-2 px-2 rounded-lg bg-[#0D1117] hover:bg-[#21262D] border border-[#2A323D] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        {hintText && (
          <div className="rounded-lg bg-[#1D2E25] border border-[#22C55E]/60 p-3 text-xs text-[#DCFCE7] leading-relaxed">
            {hintText}
          </div>
        )}

        {/* Strategic Plan Coach */}
        {activeScenario && (
          <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4A135]" />
                Midgame Plan Coach
              </span>
              <button
                type="button"
                onClick={() => setShowPlans((v) => !v)}
                className="text-[10px] font-semibold text-[#8B949E] hover:text-[#F0F3F6] cursor-pointer"
              >
                {showPlans ? 'Hide' : 'Show'}
              </button>
            </div>
            {showPlans && (
              <div className="space-y-1.5 text-[11px] leading-relaxed">
                <p className="text-[#E2E8F0]">
                  <span className="font-bold text-[#F0F3F6]">White:</span> {activeScenario.planWhite}
                </p>
                <p className="text-[#C9D1D9]">
                  <span className="font-bold text-[#9BA6B2]">Black:</span> {activeScenario.planBlack}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Move History */}
        <div className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#9BA6B2]">Moves ({moveHistory.length} plies)</span>
            {!outcome && (
              <button
                type="button"
                onClick={() =>
                  finishBattle(chessRef.current.turn() === 'w' ? '0-1' : '1-0', 'Resigned')
                }
                className="inline-flex items-center gap-1 text-[#F87171] hover:underline font-semibold cursor-pointer"
              >
                <Flag className="w-3 h-3" />
                Resign
              </button>
            )}
          </div>
          <div className="font-mono text-xs text-[#E2E8F0] max-h-28 overflow-y-auto leading-relaxed">
            {moveHistory.length === 0
              ? 'Make your first midgame move!'
              : moveHistory
                  .map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ${m}` : m))
                  .join(' ')}
          </div>
        </div>
      </div>
    </div>
  );
}
