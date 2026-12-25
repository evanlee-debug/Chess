import {useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Flame,
  Globe,
  Info,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  fetchChessComPlayer,
  fetchLichessPlayer,
  type ChessComBridgeData,
  type LichessBridgeData,
} from '../services/accountService';

export type ExternalHubMode = 'chesscom' | 'lichess' | 'zappchess';

export const LICHESS_VARIANTS: Array<{
  id: string;
  label: string;
  desc: string;
  url: string;
  accent: string;
}> = [
  {
    id: 'atomic',
    label: 'Atomic',
    desc: 'Captures explode 3×3!',
    url: 'https://lichess.org/variant/atomic',
    accent: '#F43F5E',
  },
  {
    id: 'crazyhouse',
    label: 'Crazyhouse',
    desc: 'Drop captured pieces back',
    url: 'https://lichess.org/variant/crazyhouse',
    accent: '#A78BFA',
  },
  {
    id: 'antichess',
    label: 'Antichess',
    desc: 'Lose all pieces to win',
    url: 'https://lichess.org/variant/antichess',
    accent: '#38BDF8',
  },
  {
    id: 'kingOfTheHill',
    label: 'King of the Hill',
    desc: 'March your King to center',
    url: 'https://lichess.org/variant/kingOfTheHill',
    accent: '#FACC15',
  },
  {
    id: 'threeCheck',
    label: 'Three-check',
    desc: 'Give 3 checks to win',
    url: 'https://lichess.org/variant/threeCheck',
    accent: '#FB923C',
  },
  {
    id: 'horde',
    label: 'Horde',
    desc: '36 pawns vs full army',
    url: 'https://lichess.org/variant/horde',
    accent: '#34D399',
  },
  {
    id: 'racingKings',
    label: 'Racing Kings',
    desc: 'Race your King to rank 8',
    url: 'https://lichess.org/variant/racingKings',
    accent: '#60A5FA',
  },
  {
    id: 'chess960',
    label: 'Chess960',
    desc: 'Randomized back rank',
    url: 'https://lichess.org/variant/chess960',
    accent: '#C084FC',
  },
];

const FEATURED_CHESSCOM = ['Hikaru', 'GothamChess', 'MagnusCarlsen', 'DanielNaroditsky'];
const FEATURED_LICHESS = ['DrNykterstein', 'penguingim1', 'Zhigalko_Sergei', 'rebeccaharris'];

export interface ExternalPlayHubProps {
  defaultMode?: ExternalHubMode;
  selectedTcLabel?: string;
  currentFen?: string;
  onOpenAnalysis?: (pgn: string) => void;
  onAchievementUnlock?: (ids: string[]) => void;
}

export function ExternalPlayHub({
  defaultMode = 'chesscom',
  selectedTcLabel = '5+0',
  currentFen,
  onOpenAnalysis,
  onAchievementUnlock,
}: ExternalPlayHubProps) {
  const [mode, setMode] = useState<ExternalHubMode>(defaultMode);

  // Chess.com sync state
  const [chessComQuery, setChessComQuery] = useState('Hikaru');
  const [chessComBusy, setChessComBusy] = useState(false);
  const [chessComError, setChessComError] = useState<string | null>(null);
  const [chessComData, setChessComData] = useState<ChessComBridgeData | null>(null);

  // Lichess sync state
  const [lichessQuery, setLichessQuery] = useState('DrNykterstein');
  const [lichessBusy, setLichessBusy] = useState(false);
  const [lichessError, setLichessError] = useState<string | null>(null);
  const [lichessData, setLichessData] = useState<LichessBridgeData | null>(null);

  const [copiedFen, setCopiedFen] = useState(false);

  const handleFetchChessCom = async (override?: string) => {
    const target = (override ?? chessComQuery).trim();
    if (!target) return;
    setChessComQuery(target);
    setChessComBusy(true);
    setChessComError(null);
    try {
      const data = await fetchChessComPlayer(target);
      setChessComData(data);
      onAchievementUnlock?.(['chesscom-bridge-scout']);
    } catch (err) {
      setChessComError(err instanceof Error ? err.message : 'Unable to reach Chess.com.');
    } finally {
      setChessComBusy(false);
    }
  };

  const handleFetchLichess = async (override?: string) => {
    const target = (override ?? lichessQuery).trim();
    if (!target) return;
    setLichessQuery(target);
    setLichessBusy(true);
    setLichessError(null);
    try {
      const data = await fetchLichessPlayer(target);
      setLichessData(data);
    } catch (err) {
      setLichessError(err instanceof Error ? err.message : 'Unable to reach Lichess.');
    } finally {
      setLichessBusy(false);
    }
  };

  const copyFen = () => {
    const val = currentFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedFen(true);
    window.setTimeout(() => setCopiedFen(false), 1800);
  };

  return (
    <div className="bg-[#161B22] border border-[#2A323D] rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-display text-lg font-extrabold text-[#F0F3F6]">
              Play Live on Partner Chess Sites
            </h3>
          </div>
          <p className="text-xs text-[#9BA6B2] mt-0.5">
            One-tap launchers matched to every game mode — plus real Chess.com & Lichess game import.
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setMode('chesscom')}
          className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer touch-manipulation ${
            mode === 'chesscom'
              ? 'bg-[#102A21] border-[#22C55E] text-[#DCFCE7] shadow-[0_0_0_1px_rgba(16,185,129,0.25)]'
              : 'bg-[#0D1117] border-[#2A3648] text-[#C9D1D9] hover:border-[#38BDF8]/60'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <Globe className="w-4 h-4 text-[#22C55E] shrink-0" />
            Regular Online
          </div>
          <div className="text-[11px] opacity-80 mt-0.5">Chess.com · Live & Friends</div>
        </button>

        <button
          type="button"
          onClick={() => setMode('lichess')}
          className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer touch-manipulation ${
            mode === 'lichess'
              ? 'bg-[#1A2033] border-[#38BDF8] text-[#E0F2FE] shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
              : 'bg-[#0D1117] border-[#2A3648] text-[#C9D1D9] hover:border-[#38BDF8]/60'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <Flame className="w-4 h-4 text-[#38BDF8] shrink-0" />
            Atomic & Variants
          </div>
          <div className="text-[11px] opacity-80 mt-0.5">Lichess · 8 Fun Modes</div>
        </button>

        <button
          type="button"
          onClick={() => setMode('zappchess')}
          className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer touch-manipulation ${
            mode === 'zappchess'
              ? 'bg-[#2A2210] border-[#D4A135] text-[#FEF3C7] shadow-[0_0_0_1px_rgba(212,161,53,0.25)]'
              : 'bg-[#0D1117] border-[#2A3648] text-[#C9D1D9] hover:border-[#D4A135]/60'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-extrabold">
            <Swords className="w-4 h-4 text-[#FACC15] shrink-0" />
            Midgame Mode
          </div>
          <div className="text-[11px] opacity-80 mt-0.5">Zapp Chess · Instant Battles</div>
        </button>
      </div>

      {/* Honest Fair-Play Info Notice */}
      <div className="p-3 rounded-xl bg-[#101A28] border border-[#2A3F5A] text-[11px] text-[#BAE6FD] flex items-start gap-2 leading-relaxed">
        <Info className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
        <span>
          <strong>About bot relay accounts:</strong> Chess.com, Lichess, and Zapp Chess prohibit
          creating automated accounts (like <span className="font-mono">ChessionBot</span>) to
          mirror human moves. Instead, launch live games directly below against real players — or
          use instant auto-matched bots inside ChessEon with zero waiting.
        </span>
      </div>

      {/* TAB 1: CHESS.COM (REGULAR ONLINE CHESS) */}
      {mode === 'chesscom' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href="https://www.chess.com/play/online"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-4 py-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-display text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
              Play Regular ({selectedTcLabel}) on Chess.com
            </a>
            <a
              href="https://www.chess.com/play/online/friends"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-4 py-3 rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#EEF2F6] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              Challenge a Friend on Chess.com
            </a>
          </div>

          {/* Live PubAPI Sync */}
          <div className="p-4 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#F0F3F6]">
                Sync Any Chess.com Account & Import Games
              </span>
              <span className="text-[10px] font-mono text-[#22C55E] font-bold">Public API</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleFetchChessCom();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chessComQuery}
                onChange={(e) => setChessComQuery(e.target.value)}
                placeholder="Chess.com username"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs font-mono text-[#EEF2F6]"
              />
              <button
                type="submit"
                disabled={chessComBusy}
                className="px-4 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {chessComBusy ? 'Syncing…' : 'Sync'}
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {FEATURED_CHESSCOM.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => void handleFetchChessCom(name)}
                  className="px-2 py-1 rounded bg-[#161B22] hover:border-[#22C55E] border border-[#2A323D] text-[11px] font-mono text-[#C9D1D9] cursor-pointer"
                >
                  {name}
                </button>
              ))}
            </div>

            {chessComError && <div className="text-xs text-[#FCA5A5]">{chessComError}</div>}

            {chessComData && (
              <div className="space-y-3 pt-2 border-t border-[#242B35]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {chessComData.profile.avatar ? (
                      <img
                        src={chessComData.profile.avatar}
                        alt={chessComData.profile.username}
                        className="w-10 h-10 rounded-lg object-cover border border-[#30363D]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#161B22] border border-[#30363D] flex items-center justify-center font-bold text-[#FACC15]">
                        {chessComData.profile.username[0]?.toUpperCase()}
                      </div>
                    )}
                    <div>
                      <a
                        href={chessComData.profile.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#F0F3F6] hover:text-[#22C55E] inline-flex items-center gap-1"
                      >
                        {chessComData.profile.title && (
                          <span className="px-1 py-0.5 rounded bg-[#7F1D1D] text-[#FEE2E2] font-mono text-[9px] font-extrabold">
                            {chessComData.profile.title}
                          </span>
                        )}
                        {chessComData.profile.username}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <div className="text-[10px] font-mono text-[#8B949E]">
                        Rapid {chessComData.ratings.rapid ?? '—'} · Blitz{' '}
                        {chessComData.ratings.blitz ?? '—'} · Bullet{' '}
                        {chessComData.ratings.bullet ?? '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {chessComData.recentGames.length > 0 && onOpenAnalysis && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {chessComData.recentGames.slice(0, 4).map((g, idx) => (
                      <div
                        key={`${g.url}-${idx}`}
                        className="p-2.5 rounded-lg bg-[#161B22] border border-[#242B35] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#EEF2F6] truncate text-[11px]">
                            {g.white} vs {g.black}
                          </div>
                          <div className="text-[10px] font-mono text-[#8B949E] capitalize">
                            {g.timeClass}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!g.pgn}
                          onClick={() => onOpenAnalysis(g.pgn)}
                          className="px-2.5 py-1 rounded bg-[#22C55E] text-[#052E16] text-[10px] font-extrabold whitespace-nowrap cursor-pointer"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LICHESS (ATOMIC & FUNNY VARIANTS) */}
      {mode === 'lichess' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {LICHESS_VARIANTS.map((v) => (
              <a
                key={v.id}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="eon-card-interactive p-3.5 rounded-xl bg-[#0D1117] hover:bg-[#192232] border border-[#2A3648] flex flex-col gap-1 cursor-pointer group"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{backgroundColor: v.accent}}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold text-[#F0F3F6] truncate">{v.label}</span>
                  </span>
                  <ExternalLink className="w-3 h-3 text-[#8B949E] group-hover:text-[#F0F3F6] shrink-0" />
                </div>
                <span className="text-[11px] text-[#9BA6B2] leading-snug">{v.desc}</span>
              </a>
            ))}
          </div>

          <a
            href="https://lichess.org/?any#hook"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#082F49] font-display text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            Open Live Lichess Lobby (All Modes)
          </a>

          {/* Live Lichess API Sync */}
          <div className="p-4 rounded-xl bg-[#0D1117] border border-[#242B35] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#F0F3F6]">
                Sync Lichess Variant Ratings & Import Games
              </span>
              <span className="text-[10px] font-mono text-[#38BDF8] font-bold">Lichess API</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleFetchLichess();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={lichessQuery}
                onChange={(e) => setLichessQuery(e.target.value)}
                placeholder="Lichess username"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs font-mono text-[#EEF2F6]"
              />
              <button
                type="submit"
                disabled={lichessBusy}
                className="px-4 py-2 rounded-lg bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-45 text-[#082F49] text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                {lichessBusy ? 'Syncing…' : 'Sync'}
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {FEATURED_LICHESS.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => void handleFetchLichess(name)}
                  className="px-2 py-1 rounded bg-[#161B22] hover:border-[#38BDF8] border border-[#2A323D] text-[11px] font-mono text-[#C9D1D9] cursor-pointer"
                >
                  {name}
                </button>
              ))}
            </div>

            {lichessError && <div className="text-xs text-[#FCA5A5]">{lichessError}</div>}

            {lichessData && (
              <div className="space-y-3 pt-2 border-t border-[#242B35]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <a
                      href={lichessData.profile.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#F0F3F6] hover:text-[#38BDF8] inline-flex items-center gap-1"
                    >
                      {lichessData.profile.title && (
                        <span className="px-1 py-0.5 rounded bg-[#1E3A8A] text-[#DBEAFE] font-mono text-[9px] font-extrabold">
                          {lichessData.profile.title}
                        </span>
                      )}
                      {lichessData.profile.username}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <div className="text-[10px] font-mono text-[#8B949E]">
                      {lichessData.profile.totalGames.toLocaleString()} total games
                      {lichessData.profile.online ? ' · Online now' : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {[
                      ['Atomic', lichessData.ratings.atomic],
                      ['Crazy', lichessData.ratings.crazyhouse],
                      ['Anti', lichessData.ratings.antichess],
                      ['KotH', lichessData.ratings.kingOfTheHill],
                      ['3-Chk', lichessData.ratings.threeCheck],
                      ['Blitz', lichessData.ratings.blitz],
                    ]
                      .filter(([, val]) => val !== null)
                      .map(([label, val]) => (
                        <span
                          key={String(label)}
                          className="px-2 py-1 rounded bg-[#161B22] border border-[#2A323D] text-[#BAE6FD]"
                        >
                          {label}: <strong className="text-[#FACC15]">{val}</strong>
                        </span>
                      ))}
                  </div>
                </div>

                {lichessData.recentGames.length > 0 && onOpenAnalysis && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {lichessData.recentGames.slice(0, 4).map((g) => (
                      <div
                        key={g.id}
                        className="p-2.5 rounded-lg bg-[#161B22] border border-[#242B35] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#EEF2F6] truncate text-[11px]">
                            {g.white} vs {g.black}
                          </div>
                          <div className="text-[10px] font-mono text-[#38BDF8] capitalize">
                            {g.variant} · {g.speed}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!g.pgn}
                          onClick={() => onOpenAnalysis(g.pgn)}
                          className="px-2.5 py-1 rounded bg-[#38BDF8] text-[#082F49] text-[10px] font-extrabold whitespace-nowrap cursor-pointer"
                        >
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ZAPP CHESS (MIDGAME MODE) */}
      {mode === 'zappchess' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#0D1117] border border-[#D4A135]/40 space-y-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-[#FEF3C7] flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#FACC15]" />
                Zapp Chess — Live Midgame Battles
              </div>
              <p className="text-xs text-[#C9D1D9] leading-relaxed">
                Jump straight into fast, real-human midgame battles on Zapp Chess without waiting in
                an empty queue, then paste any game PGN back into ChessEon Analysis to review!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href="https://zappchess.com"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-4 py-3 rounded-xl bg-[#D4A135] hover:bg-[#EAB308] text-[#141005] font-display text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <ExternalLink className="w-4 h-4" />
                Open Zapp Chess Live
              </a>
              <button
                type="button"
                onClick={copyFen}
                className="min-h-[48px] px-4 py-3 rounded-xl bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#EEF2F6] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedFen ? (
                  <>
                    <Check className="w-4 h-4 text-[#22C55E]" />
                    Copied Current Position (FEN)
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#FACC15]" />
                    Copy Position FEN
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
