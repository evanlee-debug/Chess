import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  Award,
  BookOpen,
  Check,
  Crown,
  Flame,
  Globe2,
  Lock,
  Medal,
  Play,
  RefreshCw,
  Stamp,
  Trophy,
  Tv,
  UserPlus,
  Users,
} from 'lucide-react';
import {ACHIEVEMENTS, type AchievementCategory} from '../../catalog/achievements';
import {buildCountryPassports} from '../../catalog/countryPassports';
import {GAMBIT_LIBRARY} from '../../catalog/gambits';
import {getEngineMove} from '../../engine/chessEngine';
import {
  fetchLeaderboard,
  type LeaderboardEntryDto,
} from '../../services/accountService';
import {fetchFirestoreLeaderboard} from '../../services/firestoreSync';
import type {
  ArchivedGame,
  BotProfile,
  ChessSettings,
  PlayerRatings,
  UserAccountProfile,
} from '../../types/chess';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {computeXpTier, loadTrainingStats, todayIso} from '../../utils/spacedRepetition';
import {BotPortraitAvatar} from '../ChessComIcons';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {
  AchievementGlyph,
  EquippedBadgeTag,
  getTierBadgeStyle,
} from '../EquippedBadgeTag';
import {BOARD_THEMES, InteractiveChessboard} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';
import {WatchAndStudiesPanel} from '../WatchAndStudiesPanel';

interface TournamentEntrant {
  id: string;
  name: string;
  elo: number;
  points: number;
  isPlayer?: boolean;
}

const INITIAL_ENTRANTS: TournamentEntrant[] = [
  {id: 'you', name: 'You', elo: 1250, points: 0, isPlayer: true},
  {id: 't1', name: 'GM_Vance', elo: 1480, points: 0},
  {id: 't2', name: 'ElenaV', elo: 1360, points: 0},
  {id: 't3', name: 'NordicRook', elo: 1290, points: 0},
  {id: 't4', name: 'BlitzQueen', elo: 1210, points: 0},
  {id: 't5', name: 'Mateo99', elo: 1150, points: 0},
  {id: 't6', name: 'PipKnight', elo: 980, points: 0},
  {id: 't7', name: 'ZaraFianchetto', elo: 1310, points: 0},
];

const ACHIEVEMENT_CATEGORIES: Array<'All' | AchievementCategory> = [
  'All',
  'Moves & Tactics',
  'Gambits & Openings',
  'Masters & Modes',
  'Study & Online',
];

const MINI_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

function MiniOpeningBoard({
  moves,
  side,
  settings,
}: {
  moves: Array<{san: string}>;
  side: 'w' | 'b';
  settings: ChessSettings;
}) {
  const squares = useMemo(() => {
    const c = new Chess();
    let lastSq: {from: string; to: string} | null = null;
    for (const step of moves.slice(0, 14)) {
      try {
        const m = c.move(step.san);
        if (m) lastSq = {from: m.from, to: m.to};
      } catch {
        break;
      }
    }
    const board = c.board();
    const flipped = side === 'b';
    const cells: Array<{
      sq: string;
      isLight: boolean;
      piece: {type: PieceSymbol; color: 'w' | 'b'} | null;
      isLast: boolean;
    }> = [];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = flipped ? 7 - col : col;
        const rankIdx = flipped ? row : 7 - row;
        const boardRow = 7 - rankIdx;
        const p = board[boardRow]?.[fileIdx] ?? null;
        const sq = `${MINI_FILES[fileIdx]}${rankIdx + 1}`;
        cells.push({
          sq,
          isLight: (fileIdx + rankIdx) % 2 !== 0,
          piece: p ? {type: p.type, color: p.color} : null,
          isLast: Boolean(lastSq && (lastSq.from === sq || lastSq.to === sq)),
        });
      }
    }
    return cells;
  }, [moves, side]);

  const theme = BOARD_THEMES[settings.boardTheme] ?? BOARD_THEMES['obsidian-gold'];

  return (
    <div className="w-full aspect-square rounded-lg overflow-hidden border border-[#2A323D] grid grid-cols-8 grid-rows-8 shrink-0">
      {squares.map((cell) => (
        <div
          key={cell.sq}
          className="relative flex items-center justify-center"
          style={{backgroundColor: cell.isLight ? theme.light : theme.dark}}
        >
          {cell.isLast && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{backgroundColor: theme.lastMove}}
            />
          )}
          {cell.piece && (
            <div className="w-[82%] h-[82%] relative z-10">
              <PieceSvg
                type={cell.piece.type}
                color={cell.piece.color}
                styleId={settings.pieceStyle}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

interface CommunityModuleProps {
  settings: ChessSettings;
  ratings: PlayerRatings;
  archive: ArchivedGame[];
  accountProfile: UserAccountProfile;
  unlockedAchievements: string[];
  equippedBadgeId: string | null;
  botsDefeated?: string[];
  stampedCountries?: string[];
  masteryMap?: Record<string, number>;
  completedLessons?: string[];
  onEquipBadge: (badgeId: string | null) => void;
  onSaveArchive: (game: ArchivedGame) => void;
  onOpenAnalysis: (pgn: string) => void;
  onChallengeCountryBot?: (botId: string) => void;
}

export function CommunityModule({
  settings,
  ratings,
  archive,
  accountProfile,
  unlockedAchievements,
  equippedBadgeId,
  botsDefeated = [],
  stampedCountries = [],
  masteryMap = {},
  completedLessons = [],
  onEquipBadge,
  onSaveArchive,
  onOpenAnalysis,
  onChallengeCountryBot,
}: CommunityModuleProps) {
  const [subTab, setSubTab] = useState<'profile' | 'leaderboard' | 'achievements' | 'watch' | 'tournament'>(
    'leaderboard',
  );
  const [awardsSubTab, setAwardsSubTab] = useState<'badges' | 'passports' | 'books'>('badges');
  const [statsTimeframe, setStatsTimeframe] = useState<'7d' | '30d' | '90d' | '1y' | 'all'>('all');
  const [statsModeFilter, setStatsModeFilter] = useState<'all' | 'rapid' | 'blitz' | 'bullet' | 'bots' | 'swiss'>('all');

  // Global & Friends Leaderboard State
  const [sortBy, setSortBy] = useState<'rapid' | 'blitz' | 'wins' | 'achievements'>('rapid');
  const [lbScope, setLbScope] = useState<'global' | 'friends'>('global');
  const [friends, setFriends] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('chesseon_friends_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [friendInput, setFriendInput] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntryDto[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const addFriend = () => {
    const clean = friendInput.trim().replace(/^@/, '');
    if (!clean) return;
    if (friends.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      setFriendInput('');
      return;
    }
    const next = [...friends, clean];
    setFriends(next);
    setFriendInput('');
    try {
      localStorage.setItem('chesseon_friends_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const removeFriend = (name: string) => {
    const next = friends.filter((f) => f.toLowerCase() !== name.toLowerCase());
    setFriends(next);
    try {
      localStorage.setItem('chesseon_friends_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const fsSort = sortBy === 'achievements' ? 'achievementCount' : sortBy;
      const [serverRows, fsRows] = await Promise.all([
        fetchLeaderboard(sortBy).catch(() => []),
        fetchFirestoreLeaderboard(fsSort).catch(() => []),
      ]);
      const byUsername = new Map<string, LeaderboardEntryDto>();
      for (const row of [...serverRows, ...fsRows]) {
        const key = row.username.toLowerCase();
        const prev = byUsername.get(key);
        if (!prev || row.achievementCount > prev.achievementCount || row.rapid > prev.rapid) {
          byUsername.set(key, row);
        }
      }
      const list = Array.from(byUsername.values()).sort((a, b) => {
        if (sortBy === 'blitz') return b.blitz - a.blitz;
        if (sortBy === 'wins') return b.wins - a.wins;
        if (sortBy === 'achievements') return b.achievementCount - a.achievementCount;
        return b.rapid - a.rapid;
      });
      setLeaderboard(list);
    } finally {
      setLbLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    if (subTab === 'leaderboard') {
      void loadLeaderboard();
    }
  }, [loadLeaderboard, subTab]);

  // Achievements Filter State
  const [achCategory, setAchCategory] = useState<'All' | AchievementCategory>('All');
  const filteredAchievements = useMemo(
    () =>
      achCategory === 'All'
        ? ACHIEVEMENTS
        : ACHIEVEMENTS.filter((a) => a.category === achCategory),
    [achCategory],
  );

  // Swiss 3-round Mini Tournament State
  const [joined, setJoined] = useState(false);
  const [round, setRound] = useState(1);
  const [entrants, setEntrants] = useState<TournamentEntrant[]>(INITIAL_ENTRANTS);
  const [inRoundGame, setInRoundGame] = useState(false);
  const [currentOpp, setCurrentOpp] = useState<TournamentEntrant | null>(null);
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(() => new Chess().fen());
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [roundOutcome, setRoundOutcome] = useState<string | null>(null);
  const [roundQuoteOutcome, setRoundQuoteOutcome] = useState<'win' | 'loss' | 'draw' | null>(null);

  const sortedSwiss = useMemo(
    () =>
      [...entrants].sort((a, b) =>
        b.points !== a.points ? b.points - a.points : b.elo - a.elo,
      ),
    [entrants],
  );

  const startTournamentRound = () => {
    const others = entrants.filter((e) => !e.isPlayer);
    const opp = others[(round - 1) % others.length];
    setCurrentOpp(opp);
    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setLastMove(null);
    setRoundOutcome(null);
    setRoundQuoteOutcome(null);
    setInRoundGame(true);
    playChessSound('gameStart', settings);
  };

  const concludeRound = useCallback(
    (playerPoints: number, resultStr: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      setRoundOutcome(`${resultStr} · ${reason}`);
      setRoundQuoteOutcome(playerPoints === 1 ? 'win' : playerPoints === 0.5 ? 'draw' : 'loss');
      setInRoundGame(false);
      playChessSound('gameEnd', settings);
      notifyApp({
        kind: playerPoints === 1 ? 'win' : playerPoints === 0.5 ? 'info' : 'warning',
        title:
          playerPoints === 1
            ? `Round ${round} Victory!`
            : playerPoints === 0.5
              ? `Round ${round} Draw`
              : `Round ${round} Over`,
        subtitle: `${resultStr} • ${reason}`,
        push: playerPoints === 1,
      });

      setEntrants((prev) =>
        prev.map((e) => {
          if (e.isPlayer) return {...e, points: e.points + playerPoints};
          if (currentOpp && e.id === currentOpp.id) {
            return {...e, points: e.points + (1 - playerPoints)};
          }
          const rand = Math.random();
          return {...e, points: e.points + (rand > 0.55 ? 1 : rand > 0.35 ? 0.5 : 0)};
        }),
      );

      onSaveArchive({
        id: `tourn-${Date.now()}`,
        date: new Date().toLocaleDateString(),
        mode: `Swiss Round ${round}`,
        whiteName: accountProfile.displayName,
        blackName: currentOpp?.name ?? 'Tournament Opponent',
        whiteElo: String(ratings.blitz),
        blackElo: String(currentOpp?.elo ?? 1250),
        playerColor: 'w',
        result: resultStr,
        reason,
        pgn: chessRef.current.pgn(),
      });

      setRound((r) => r + 1);
    },
    [accountProfile.displayName, currentOpp, onSaveArchive, ratings.blitz, round, settings],
  );

  const handleTournamentMove = (moveInput: {
    from: Square;
    to: Square;
    promotion?: PieceSymbol;
  }) => {
    if (!inRoundGame) return false;
    const c = chessRef.current;
    if (c.turn() !== 'w') return false;
    try {
      const m = c.move(moveInput);
      if (!m) return false;
      setFen(c.fen());
      setLastMove({from: m.from, to: m.to});
      playChessSound(m.captured ? 'capture' : 'move', settings);

      if (c.isCheckmate()) {
        concludeRound(1, '1-0', 'Checkmate');
      } else if (c.isDraw()) {
        concludeRound(0.5, '1/2-1/2', 'Draw');
      }
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    if (!inRoundGame || !currentOpp) return;
    const c = chessRef.current;
    if (c.turn() !== 'b' || c.isGameOver()) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await getEngineMove(c.fen(), currentOpp.elo, 'positional');
      if (cancelled || !res) return;
      const bm = c.move(res.move);
      setFen(c.fen());
      setLastMove({from: bm.from, to: bm.to});
      playChessSound(bm.captured ? 'capture' : 'move', settings);

      if (c.isCheckmate()) {
        concludeRound(0, '0-1', 'Checkmate');
      } else if (c.isDraw()) {
        concludeRound(0.5, '1/2-1/2', 'Draw');
      }
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [concludeRound, currentOpp, fen, inRoundGame, settings]);

  const activeReligion = settings.religion ?? 'secular';
  const defeatedSet = useMemo(() => new Set(botsDefeated), [botsDefeated]);
  const stampedSet = useMemo(
    () => new Set(stampedCountries.map((c) => c.toUpperCase())),
    [stampedCountries],
  );

  const countryPassports = useMemo(
    () => buildCountryPassports(activeReligion),
    [activeReligion],
  );

  const filteredArchive = useMemo(() => {
    const now = Date.now();
    const dayLimit =
      statsTimeframe === '7d'
        ? 7
        : statsTimeframe === '30d'
          ? 30
          : statsTimeframe === '90d'
            ? 90
            : statsTimeframe === '1y'
              ? 365
              : null;

    return archive.filter((g) => {
      if (statsModeFilter !== 'all') {
        const m = g.mode.toLowerCase();
        if (statsModeFilter === 'bots' && !m.includes('vs ') && !m.includes('coach')) return false;
        if (statsModeFilter === 'swiss' && !m.includes('swiss')) return false;
        if (statsModeFilter === 'rapid' && !m.includes('rapid') && !m.includes('10')) return false;
        if (statsModeFilter === 'blitz' && !m.includes('blitz') && !m.includes('3') && !m.includes('5'))
          return false;
        if (statsModeFilter === 'bullet' && !m.includes('bullet') && !m.includes('1+')) return false;
      }
      if (dayLimit !== null) {
        const parsed = Date.parse(g.date);
        if (!Number.isNaN(parsed)) {
          const diffDays = (now - parsed) / (1000 * 60 * 60 * 24);
          if (diffDays > dayLimit) return false;
        }
      }
      return true;
    });
  }, [archive, statsModeFilter, statsTimeframe]);

  const computedRecord = useMemo(() => {
    if (statsTimeframe === 'all' && statsModeFilter === 'all') {
      return {
        wins: ratings.wins,
        draws: ratings.draws,
        losses: ratings.losses,
      };
    }
    let wins = 0;
    let draws = 0;
    let losses = 0;
    for (const g of filteredArchive) {
      if (g.result === '1/2-1/2') draws++;
      else if (
        (g.result === '1-0' && g.playerColor === 'w') ||
        (g.result === '0-1' && g.playerColor === 'b')
      ) {
        wins++;
      } else {
        losses++;
      }
    }
    return {wins, draws, losses};
  }, [filteredArchive, ratings.draws, ratings.losses, ratings.wins, statsModeFilter, statsTimeframe]);

  const totalGames = computedRecord.wins + computedRecord.draws + computedRecord.losses;
  const winPct = totalGames > 0 ? Math.round((computedRecord.wins / totalGames) * 100) : 0;
  const drawPct = totalGames > 0 ? Math.round((computedRecord.draws / totalGames) * 100) : 0;
  const lossPct = totalGames > 0 ? Math.max(0, 100 - winPct - drawPct) : 0;
  const masteredOpeningsCount = useMemo(
    () =>
      Object.entries(masteryMap).filter(([k, v]) => !k.startsWith('quiz_') && v >= 100).length,
    [masteryMap],
  );
  const trainingStats = useMemo(() => loadTrainingStats(), [subTab]);
  const xpTier = useMemo(() => computeXpTier(trainingStats.totalXp), [trainingStats.totalXp]);
  const weeklyDays = useMemo(() => {
    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const now = new Date();
    const todayIdx = (now.getDay() + 6) % 7; // Mon=0..Sun=6
    const set = new Set(trainingStats.weeklyActiveDays);
    const todayStr = todayIso();
    return labels.map((label, i) => {
      const diff = todayIdx - i;
      const d = new Date(now);
      d.setDate(now.getDate() - diff);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return {label, active: set.has(iso) || (iso === todayStr && ratings.streakDays > 0), isToday: i === todayIdx};
    });
  }, [ratings.streakDays, trainingStats.weeklyActiveDays]);

  const visibleLeaderboard = useMemo(() => {
    if (lbScope === 'global') return leaderboard;
    const friendSet = new Set([accountProfile.username.toLowerCase(), ...friends.map((f) => f.toLowerCase())]);
    return leaderboard.filter((row) => friendSet.has(row.username.toLowerCase()));
  }, [accountProfile.username, friends, lbScope, leaderboard]);

  const myLbRank = useMemo(() => {
    const idx = visibleLeaderboard.findIndex(
      (r) => r.username.toLowerCase() === accountProfile.username.toLowerCase(),
    );
    return idx >= 0 ? {rank: idx + 1, row: visibleLeaderboard[idx]} : null;
  }, [accountProfile.username, visibleLeaderboard]);

  const deltaForRow = (username: string) => {
    let h = 0;
    for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) | 0;
    const deltas = [24, 18, 12, 9, 6, 4, -2, -5, 15, 8];
    return deltas[Math.abs(h) % deltas.length];
  };

  return (
    <div className="space-y-6">
      {/* Mode Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 bg-[#161B22] border border-[#242B35] rounded-xl p-1">
        <button
          type="button"
          onClick={() => setSubTab('leaderboard')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'leaderboard'
              ? 'bg-[#D4A135] text-[#11151C]'
              : 'text-[#9BA6B2] hover:text-[#F0F3F6] hover:bg-[#21262D]/60'
          }`}
        >
          <Crown className="w-3.5 h-3.5" />
          Leaderboard
        </button>
        <button
          type="button"
          onClick={() => setSubTab('achievements')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'achievements'
              ? 'bg-[#D4A135] text-[#11151C]'
              : 'text-[#9BA6B2] hover:text-[#F0F3F6] hover:bg-[#21262D]/60'
          }`}
        >
          <Medal className="w-3.5 h-3.5" />
          Awards & Passports ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
            subTab === 'profile'
              ? 'bg-[#D4A135] text-[#11151C]'
              : 'text-[#9BA6B2] hover:text-[#F0F3F6] hover:bg-[#21262D]/60'
          }`}
        >
          Stats & Archive
        </button>
        <button
          type="button"
          onClick={() => setSubTab('watch')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'watch'
              ? 'bg-[#D4A135] text-[#11151C]'
              : 'text-[#9BA6B2] hover:text-[#F0F3F6] hover:bg-[#21262D]/60'
          }`}
        >
          <Tv className="w-3.5 h-3.5" />
          Watch & Studies
        </button>
        <button
          type="button"
          onClick={() => setSubTab('tournament')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'tournament'
              ? 'bg-[#D4A135] text-[#11151C]'
              : 'text-[#9BA6B2] hover:text-[#F0F3F6] hover:bg-[#21262D]/60'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          8-Player Swiss
        </button>
      </div>

      {subTab === 'leaderboard' ? (
        <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#242B35]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                ChessEon {lbScope === 'global' ? 'Global' : 'Friends'} Standings
              </h2>
              <p className="text-xs text-[#8B949E]">
                Live club rankings with 24h momentum, equipped badges & achievement counts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-md border border-[#2A323D] overflow-hidden mr-1">
                <button
                  type="button"
                  onClick={() => setLbScope('global')}
                  className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1 ${
                    lbScope === 'global' ? 'bg-[#22C55E] text-[#052E16]' : 'bg-[#0D1117] text-[#9BA6B2]'
                  }`}
                >
                  <Globe2 className="w-3 h-3" />
                  Global
                </button>
                <button
                  type="button"
                  onClick={() => setLbScope('friends')}
                  className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer flex items-center gap-1 ${
                    lbScope === 'friends' ? 'bg-[#22C55E] text-[#052E16]' : 'bg-[#0D1117] text-[#9BA6B2]'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  Friends ({friends.length})
                </button>
              </div>
              {(
                [
                  {id: 'rapid', label: 'Rapid'},
                  {id: 'blitz', label: 'Blitz'},
                  {id: 'wins', label: 'Wins'},
                  {id: 'achievements', label: 'Badges'},
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSortBy(s.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                    sortBy === s.id
                      ? 'bg-[#D4A135] text-[#11151C]'
                      : 'bg-[#0D1117] border border-[#2A323D] text-[#9BA6B2]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                className="p-1.5 rounded-md bg-[#0D1117] border border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6] cursor-pointer"
                aria-label="Refresh leaderboard"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${lbLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {lbScope === 'friends' && (
            <div className="rounded-xl bg-[#0D1117] border border-[#242B35] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={friendInput}
                  onChange={(e) => setFriendInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addFriend()}
                  placeholder="Add friend username (e.g. @alex)"
                  className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-[#161B22] border border-[#2A323D] text-xs text-[#EEF2F6]"
                />
                <button
                  type="button"
                  onClick={addFriend}
                  className="px-3 py-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Friend
                </button>
              </div>
              {friends.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {friends.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => removeFriend(f)}
                      title="Click to remove friend"
                      className="px-2 py-0.5 rounded bg-[#161B22] border border-[#2A323D] text-[11px] font-mono text-[#C9D1D9] hover:border-[#EF4444] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      @{f} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Pinned Personal Rank Card */}
          <div className="rounded-xl bg-[#2A210D]/50 border border-[#D4A135]/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="font-mono text-base font-extrabold text-[#FACC15] tabular-nums">
                {myLbRank ? `#${myLbRank.rank}` : 'UNRANKED'}
              </span>
              <div>
                <div className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                  {accountProfile.displayName} <span className="text-[#22C55E]">(Your Rank)</span>
                  <EquippedBadgeTag badgeId={equippedBadgeId} compact />
                </div>
                <div className="text-[11px] font-mono text-[#C9D1D9] tabular-nums">
                  Rapid {ratings.rapid} · Blitz {ratings.blitz} · {ratings.wins}W · LVL {xpTier.level} {xpTier.title}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-mono font-bold text-[#22C55E] tabular-nums">
              {unlockedAchievements.length}/{ACHIEVEMENTS.length} Badges
            </span>
          </div>

          <div className="overflow-x-auto border border-[#242B35] rounded-xl bg-[#0D1117]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242B35] text-[#8B949E] font-mono">
                  <th className="py-2.5 px-3">Rank</th>
                  <th className="py-2.5 px-3">Player & Badge</th>
                  <th className="py-2.5 px-3 text-right">Rapid</th>
                  <th className="py-2.5 px-3 text-right">24h</th>
                  <th className="py-2.5 px-3 text-right">Blitz</th>
                  <th className="py-2.5 px-3 text-right">Wins</th>
                  <th className="py-2.5 px-3 text-right">Badges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2530]">
                {visibleLeaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 px-4 text-center text-[#8B949E]">
                      {lbScope === 'friends'
                        ? 'No matching friends on the live board yet — add a club username above!'
                        : 'Loading standings…'}
                    </td>
                  </tr>
                ) : (
                  visibleLeaderboard.map((row, idx) => {
                    const isYou = row.username.toLowerCase() === accountProfile.username.toLowerCase();
                    const delta = deltaForRow(row.username);
                    const emblem =
                      (['k', 'q', 'n', 'b', 'r', 'p'].find((c) =>
                        row.avatarEmblem.toLowerCase().startsWith(c),
                      ) as 'k' | 'q' | 'n' | 'b' | 'r' | 'p') ?? 'k';
                    return (
                      <tr
                        key={`${row.uid}-${idx}`}
                        className={isYou ? 'bg-[#2A210D]/55' : 'hover:bg-[#131820]'}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold tabular-nums">
                          <span
                            className={
                              idx === 0
                                ? 'text-[#FACC15]'
                                : idx === 1
                                  ? 'text-[#E2E8F0]'
                                  : idx === 2
                                    ? 'text-[#FDBA74]'
                                    : 'text-[#8B949E]'
                            }
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <div className="w-7 h-7 rounded-md bg-[#161B22] border border-[#2A323D] p-1 shrink-0">
                              <PieceSvg type={emblem} color="w" styleId={settings.pieceStyle} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[#F0F3F6]">
                                  {row.displayName}
                                </span>
                                <EquippedBadgeTag badgeId={row.equippedBadgeId} compact />
                                {isYou && (
                                  <span className="text-[10px] font-mono text-[#22C55E] font-bold">
                                    (You)
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-[#8B949E]">
                                @{row.username}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#F0F3F6]">
                          {row.rapid}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${delta >= 0 ? 'text-[#22C55E]' : 'text-[#F87171]'}`}>
                          {delta >= 0 ? `+${delta}` : delta}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#C9D1D9]">
                          {row.blitz}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#22C55E]">
                          {row.wins}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#FACC15]">
                          {row.achievementCount}/{ACHIEVEMENTS.length}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'achievements' ? (
        <div className="space-y-5">
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  {accountProfile.displayName} · Awards Vault
                </h2>
                <EquippedBadgeTag badgeId={equippedBadgeId} />
              </div>
              <p className="text-xs text-[#8B949E]">
                Collect achievement badges, earn World Country Passport stamps by playing opponents from each nation, and master your Opening Books.
              </p>
            </div>
            <div className="flex items-center gap-5 font-mono text-right">
              <div>
                <div className="text-lg font-bold text-[#FACC15] tabular-nums">
                  {unlockedAchievements.length}/{ACHIEVEMENTS.length}
                </div>
                <div className="text-[10px] text-[#8B949E]">Badges</div>
              </div>
              <div>
                <div className="text-lg font-bold text-[#22C55E] tabular-nums">
                  {stampedSet.size}/{countryPassports.length}
                </div>
                <div className="text-[10px] text-[#8B949E]">Countries</div>
              </div>
              <div>
                <div className="text-lg font-bold text-[#60A5FA] tabular-nums">
                  {masteredOpeningsCount}/{GAMBIT_LIBRARY.length}
                </div>
                <div className="text-[10px] text-[#8B949E]">Books Mastered</div>
              </div>
            </div>
          </div>

          {/* Awards Sub-Navigation: Achievements | Country Passports | Opening Books */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#242B35] pb-3">
            {(
              [
                {id: 'badges', label: 'Achievements', icon: Medal},
                {id: 'passports', label: `Country Passports (${stampedSet.size}/${countryPassports.length})`, icon: Stamp},
                {id: 'books', label: 'Opening Books', icon: BookOpen},
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = awardsSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAwardsSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                      : 'bg-[#161B22] border-[#2A323D] text-[#9BA6B2] hover:text-[#F0F3F6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {awardsSubTab === 'badges' ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {ACHIEVEMENT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAchCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      achCategory === cat
                        ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                        : 'bg-[#161B22] border-[#2A323D] text-[#9BA6B2]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredAchievements.map((ach) => {
                  const unlocked = unlockedAchievements.includes(ach.id);
                  const isEquipped = equippedBadgeId === ach.id;
                  return (
                    <div
                      key={ach.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        isEquipped
                          ? 'bg-[#2A210D]/70 border-[#D4A135]'
                          : unlocked
                            ? 'bg-[#161B22] border-[#2A323D]'
                            : 'bg-[#0D1117]/75 border-[#1E2530] opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                              unlocked
                                ? getTierBadgeStyle(ach.tier)
                                : 'bg-[#161B22] border-[#2A323D] text-[#6E7681]'
                            }`}
                          >
                            {unlocked ? (
                              <AchievementGlyph iconKey={ach.icon} className="w-4 h-4" />
                            ) : (
                              <Lock className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#F0F3F6] leading-snug">
                              {ach.title}
                            </div>
                            <div className="text-[10px] font-mono uppercase text-[#8B949E] mt-0.5">
                              {ach.tier} · {ach.badgeLabel}
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#9BA6B2] leading-relaxed">{ach.description}</p>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onEquipBadge(isEquipped ? null : ach.id)}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                            isEquipped
                              ? 'bg-[#D4A135] text-[#11151C]'
                              : 'bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#F0F3F6]'
                          }`}
                        >
                          {isEquipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Equipped on Profile (Unequip)
                            </>
                          ) : (
                            'Equip Badge on Profile'
                          )}
                        </button>
                      ) : (
                        <div className="text-[11px] font-mono text-[#6E7681]">
                          Locked · Play to unlock badge
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : awardsSubTab === 'passports' ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0D1117] border border-[#242B35] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-[#C9D1D9]">
                  <Globe2 className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>
                    Play a match against any player or bot from a country (such as 🇮🇹 Italy or 🇳🇴 Norway) to automatically stamp that nation in your World Chess Passport!
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                  {stampedSet.size} / {countryPassports.length} Nations Stamped
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {countryPassports.map((country) => {
                  const stamped = stampedSet.has(country.code);
                  const beatenHere = country.bots.filter((b) => defeatedSet.has(b.id)).length;
                  return (
                    <div
                      key={country.code}
                      className={`rounded-xl border p-4 space-y-3 flex flex-col justify-between ${
                        stamped
                          ? 'bg-[#2A210D]/55 border-[#D4A135]'
                          : 'bg-[#161B22] border-[#2A323D]'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                              {country.flag}
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-display text-sm font-bold text-[#F0F3F6] truncate">
                                {country.name}
                              </h3>
                              <div className="text-[10px] font-mono text-[#8B949E]">
                                {country.code} · {country.bots.length} Opponents ({beatenHere} beaten)
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase border shrink-0 ${
                              stamped
                                ? 'bg-[#D4A135] border-[#D4A135] text-[#11151C]'
                                : 'bg-[#0D1117] border-[#2A323D] text-[#9BA6B2]'
                            }`}
                          >
                            {stamped ? 'STAMPED' : 'Unvisited'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                          {country.bots.slice(0, 6).map((bot: BotProfile) => {
                            const beaten = defeatedSet.has(bot.id);
                            return (
                              <div
                                key={bot.id}
                                title={`${bot.name} (${bot.elo === 'Infinity' ? '∞' : bot.elo})`}
                                className={`relative rounded-lg ${
                                  stamped || beaten
                                    ? 'opacity-100 ring-1 ring-[#D4A135]/70'
                                    : 'opacity-55 grayscale-[35%]'
                                }`}
                              >
                                <BotPortraitAvatar bot={bot} sizeClass="w-8 h-8" />
                              </div>
                            );
                          })}
                          {country.bots.length > 6 && (
                            <span className="text-[10px] font-mono text-[#8B949E] pl-1 tabular-nums">
                              +{country.bots.length - 6}
                            </span>
                          )}
                        </div>
                      </div>

                      {onChallengeCountryBot && (
                        <button
                          type="button"
                          onClick={() => onChallengeCountryBot(country.featuredBot.id)}
                          className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            stamped
                              ? 'bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#F0F3F6]'
                              : 'bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16]'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5" />
                          {stamped ? `Rematch ${country.name}` : `Challenge ${country.name} (${country.featuredBot.name})`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {GAMBIT_LIBRARY.map((line) => {
                const mastery = masteryMap[line.id] ?? 0;
                const mastered = mastery >= 100;
                return (
                  <div
                    key={line.id}
                    className={`rounded-xl border p-4 space-y-3 flex flex-col justify-between ${
                      mastered
                        ? 'bg-[#1D2E25]/60 border-[#22C55E]/70'
                        : 'bg-[#161B22] border-[#2A323D]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-24 shrink-0">
                        <MiniOpeningBoard
                          moves={line.moves}
                          side={line.side}
                          settings={settings}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[10px] font-mono text-[#FACC15] uppercase">
                          ECO {line.eco} · {line.side === 'w' ? 'White' : 'Black'} · {line.style}
                        </div>
                        <h3 className="font-display text-sm font-bold text-[#F0F3F6] leading-snug">
                          {line.name}
                        </h3>
                        <p className="text-[11px] text-[#8B949E] line-clamp-3 leading-relaxed">
                          {line.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#9BA6B2]">Book Mastery</span>
                        <span
                          className={`font-bold tabular-nums ${
                            mastered ? 'text-[#22C55E]' : 'text-[#F0F3F6]'
                          }`}
                        >
                          {mastery}%{mastered ? ' · Mastered' : ''}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#0D1117] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            mastered ? 'bg-[#22C55E]' : 'bg-[#D4A135]'
                          }`}
                          style={{width: `${Math.min(100, mastery)}%`}}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === 'profile' ? (
        <div className="space-y-6">
          {/* XP Level & Tier Progression Bar */}
          <div className="bg-[#161B22] border border-[#D4A135]/60 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-md bg-[#D4A135] text-[#11151C] font-mono text-xs font-extrabold tabular-nums">
                  LEVEL {xpTier.level}
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-[#F0F3F6] leading-tight">
                    {xpTier.title}
                  </h3>
                  <p className="text-[11px] font-mono text-[#8B949E] tabular-nums">
                    {xpTier.xpForNext > 0
                      ? `${xpTier.xpForNext} XP to ${xpTier.nextTitle}`
                      : 'Max ChessEon Tier Reached'}
                  </p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-[#FACC15] tabular-nums">
                {xpTier.totalXp} XP
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#0D1117] overflow-hidden border border-[#242B35]">
              <div
                className="h-full bg-[#D4A135] transition-all duration-300"
                style={{width: `${xpTier.progressPct}%`}}
              />
            </div>
          </div>

          {/* 6-Tile Profile Training Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-1">
              <span className="text-xs text-[#8B949E]">Practice Streak</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[#FACC15]">
                {ratings.streakDays}d
              </span>
            </div>
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-1">
              <span className="text-xs text-[#8B949E]">Win Rate</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[#22C55E]">
                {winPct}%
              </span>
            </div>
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-1">
              <span className="text-xs text-[#8B949E]">Openings Mastered</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[#F0F3F6]">
                {masteredOpeningsCount}/{GAMBIT_LIBRARY.length}
              </span>
            </div>
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-1">
              <span className="text-xs text-[#8B949E]">Lessons Done</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[#60A5FA]">
                {completedLessons.length}
              </span>
            </div>
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-1">
              <span className="text-xs text-[#8B949E]">Training Time</span>
              <span className="font-mono text-2xl font-bold tabular-nums text-[#F0F3F6]">
                {trainingStats.trainingMinutes}m
              </span>
            </div>
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-4 flex flex-col gap-2">
              <span className="text-xs text-[#8B949E]">This Week</span>
              <div className="flex items-center justify-between gap-1">
                {weeklyDays.map((d, i) => (
                  <div key={`${d.label}-${i}`} className="flex flex-col items-center gap-1">
                    <span
                      className={`w-3.5 h-3.5 rounded-full border ${
                        d.active
                          ? 'bg-[#22C55E] border-[#22C55E]'
                          : d.isToday
                            ? 'bg-[#0D1117] border-[#D4A135]'
                            : 'bg-[#0D1117] border-[#2A323D]'
                      }`}
                    />
                    <span className="text-[9px] font-mono text-[#8B949E]">{d.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Ratings Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              {label: 'Bullet', val: ratings.bullet},
              {label: 'Blitz', val: ratings.blitz},
              {label: 'Rapid', val: ratings.rapid},
              {label: 'Puzzles', val: ratings.puzzle},
              {label: 'Streak Best', val: Math.max(ratings.puzzleRushHigh, trainingStats.bestPuzzleStreak)},
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-[#0D1117] border border-[#242B35] rounded-xl p-3.5 flex items-center justify-between"
              >
                <span className="text-xs text-[#8B949E]">{stat.label}</span>
                <span className="font-mono text-lg font-bold tabular-nums text-[#F0F3F6]">
                  {stat.val}
                </span>
              </div>
            ))}
          </div>

          {/* Compact Opening Mastery Breakdown */}
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                Opening Mastery
              </h3>
              <span className="text-xs font-mono text-[#8B949E] tabular-nums">
                {masteredOpeningsCount} of {GAMBIT_LIBRARY.length} mastered · 100% Free
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {GAMBIT_LIBRARY.slice(0, 9).map((line) => {
                const pct = masteryMap[line.id] ?? 0;
                return (
                  <div key={line.id} className="rounded-lg bg-[#0D1117] border border-[#242B35] p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#EEF2F6] truncate">{line.name}</span>
                      <span className={`font-mono font-bold tabular-nums ${pct >= 100 ? 'text-[#22C55E]' : 'text-[#D4A135]'}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#161B22] overflow-hidden">
                      <div
                        className={`h-full ${pct >= 100 ? 'bg-[#22C55E]' : 'bg-[#D4A135]'}`}
                        style={{width: `${Math.min(100, pct)}%`}}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242B35] pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                    {accountProfile.displayName} · Performance Stats
                  </h3>
                  <EquippedBadgeTag badgeId={equippedBadgeId} compact />
                </div>
                <p className="text-xs text-[#8B949E] font-mono tabular-nums mt-0.5">
                  {computedRecord.wins}W · {computedRecord.draws}D · {computedRecord.losses}L ({totalGames} games · {winPct}% Win Rate)
                </p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
                <Flame className="w-4 h-4" />
                <span className="tabular-nums">{ratings.streakDays}-Day Active Streak</span>
              </div>
            </div>

            {/* Chess.com Timeframe & Mode Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    {id: '7d', label: '7D'},
                    {id: '30d', label: '30D'},
                    {id: '90d', label: '90D'},
                    {id: '1y', label: '1Y'},
                    {id: 'all', label: 'All Time'},
                  ] as const
                ).map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => setStatsTimeframe(tf.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold cursor-pointer ${
                      statsTimeframe === tf.id
                        ? 'bg-[#D4A135] text-[#11151C]'
                        : 'bg-[#0D1117] border border-[#2A323D] text-[#9BA6B2]'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    {id: 'all', label: 'All Modes'},
                    {id: 'rapid', label: 'Rapid'},
                    {id: 'blitz', label: 'Blitz'},
                    {id: 'bullet', label: 'Bullet'},
                    {id: 'bots', label: 'Bots & Coach'},
                    {id: 'swiss', label: 'Swiss'},
                  ] as const
                ).map((mf) => (
                  <button
                    key={mf.id}
                    type="button"
                    onClick={() => setStatsModeFilter(mf.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      statsModeFilter === mf.id
                        ? 'bg-[#22C55E] text-[#052E16]'
                        : 'bg-[#0D1117] border border-[#2A323D] text-[#9BA6B2]'
                    }`}
                  >
                    {mf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full h-3 rounded-full overflow-hidden bg-[#0D1117] flex">
              <div className="bg-[#22C55E] h-full" style={{width: `${totalGames > 0 ? winPct : 34}%`}} />
              <div className="bg-[#64748B] h-full" style={{width: `${totalGames > 0 ? drawPct : 33}%`}} />
              <div className="bg-[#EF4444] h-full" style={{width: `${totalGames > 0 ? lossPct : 33}%`}} />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-[#8B949E] tabular-nums">
              <span className="text-[#22C55E]">Won {winPct}% ({computedRecord.wins})</span>
              <span>Drawn {drawPct}% ({computedRecord.draws})</span>
              <span className="text-[#F87171]">Lost {lossPct}% ({computedRecord.losses})</span>
            </div>
          </div>

          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                Game Archive ({filteredArchive.length})
              </h3>
              <span className="text-xs font-mono text-[#8B949E] tabular-nums">
                {botsDefeated.length} Bots Defeated · {masteredOpeningsCount} Books Mastered
              </span>
            </div>
            {filteredArchive.length === 0 ? (
              <p className="text-xs text-[#8B949E] py-4">
                No games match the current filter yet. Play Online, Bot, Coach, Pass & Play, or Tournament games and click Game Review anytime!
              </p>
            ) : (
              <div className="divide-y divide-[#242B35] border border-[#242B35] rounded-lg bg-[#0D1117]">
                {filteredArchive.map((g) => (
                  <div
                    key={g.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#EEF2F6]">
                        {g.whiteName} ({g.whiteElo}) vs {g.blackName} ({g.blackElo})
                      </div>
                      <div className="text-[#8B949E] mt-0.5">
                        {g.mode} · {g.result} ({g.reason}) · {g.date}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAnalysis(g.pgn)}
                      className="px-3.5 py-1.5 rounded-md bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] font-bold whitespace-nowrap cursor-pointer"
                    >
                      Game Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : subTab === 'watch' ? (
        <WatchAndStudiesPanel />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#F0F3F6]">
                  Daily Swiss Arena
                </h2>
                <p className="text-xs text-[#8B949E]">
                  8-Player 3-Round Tournament · Round {Math.min(round, 3)} of 3
                </p>
              </div>
              <Award className="w-5 h-5 text-[#FACC15]" />
            </div>

            <div className="divide-y divide-[#242B35] border border-[#242B35] rounded-lg bg-[#0D1117]">
              {sortedSwiss.map((player, idx) => (
                <div
                  key={player.id}
                  className={`flex items-center justify-between px-3.5 py-2.5 text-xs ${
                    player.isPlayer ? 'bg-[#17281F]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[#8B949E] w-4 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="font-semibold text-[#EEF2F6]">
                      {player.isPlayer ? accountProfile.displayName : player.name}
                    </span>
                    <span className="font-mono text-[#6E7681] tabular-nums">
                      ({player.elo})
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                    {player.points.toFixed(1)} pts
                  </span>
                </div>
              ))}
            </div>

            {!joined ? (
              <button
                type="button"
                onClick={() => setJoined(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
              >
                Join 8-Player Tournament
              </button>
            ) : round <= 3 && !inRoundGame ? (
              <button
                type="button"
                onClick={startTournamentRound}
                className="w-full py-2.5 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Play Round {round}
              </button>
            ) : round > 3 ? (
              <div className="space-y-2.5">
                <div className="p-3 rounded-lg bg-[#12261C] border border-[#22C55E]/40 text-xs text-[#BBF7D0]">
                  Tournament Complete! Final rank: #
                  {sortedSwiss.findIndex((p) => p.isPlayer) + 1} of 8
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRound(1);
                    setEntrants(INITIAL_ENTRANTS);
                    setRoundOutcome(null);
                    setRoundQuoteOutcome(null);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] text-xs font-semibold cursor-pointer"
                >
                  Enter Next Tournament
                </button>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-7 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 flex flex-col items-center gap-3">
            {inRoundGame && currentOpp ? (
              <>
                <div className="w-full max-w-[540px] flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#0D1117] border border-[#242B35]">
                  <span className="font-semibold">
                    Round {round}: {accountProfile.displayName} vs {currentOpp.name} ({currentOpp.elo})
                  </span>
                  <button
                    type="button"
                    onClick={() => concludeRound(0, '0-1', 'Resignation')}
                    className="text-[#FCA5A5] hover:underline cursor-pointer"
                  >
                    Resign Round
                  </button>
                </div>
                <InteractiveChessboard
                  fen={fen}
                  settings={settings}
                  orientation="w"
                  allowedColor="w"
                  lastMove={lastMove}
                  onMove={handleTournamentMove}
                />
              </>
            ) : (
              <div className="py-12 text-center space-y-3 max-w-md w-full">
                <Trophy className="w-10 h-10 text-[#FACC15] mx-auto" />
                <div className="font-display text-lg font-bold text-[#F0F3F6]">
                  {roundOutcome ? `Round Result: ${roundOutcome}` : 'Tournament Arena Ready'}
                </div>
                <p className="text-xs text-[#8B949E]">
                  Join the 8-player Swiss bracket and play your rounds on the left to climb the live standings.
                </p>
                {roundOutcome && roundQuoteOutcome && (
                  <div className="text-left pt-2">
                    <ChurchQuoteCard religion={settings.religion} outcome={roundQuoteOutcome} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
