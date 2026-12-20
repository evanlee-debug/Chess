import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type PieceSymbol, type Square} from 'chess.js';
import {
  ArrowRightLeft,
  Check,
  Copy,
  ExternalLink,
  Flag,
  Globe,
  Handshake,
  Lightbulb,
  Link2,
  Lock,
  MessageSquare,
  Radar,
  RefreshCw,
  Search,
  Send,
  Swords,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {evaluateStatic, getEngineMove} from '../../engine/chessEngine';
import {
  fetchChessComPlayer,
  type ChessComBridgeData,
} from '../../services/accountService';
import type {
  ArchivedGame,
  ChessSettings,
  PlayerRatings,
  UserAccountProfile,
} from '../../types/chess';
import {detectMoveAchievements} from '../../utils/achievementEngine';
import {
  computePracticeHintLine,
  getHintPolicy,
  type HintLineStep,
} from '../../utils/hintPolicy';
import {getCapturedSummary} from '../../utils/material';
import {notifyApp} from '../../utils/appNotify';
import {playChessSound} from '../../utils/sound';
import {ChurchQuoteCard} from '../ChurchQuoteCard';
import {EquippedBadgeTag} from '../EquippedBadgeTag';
import {FormatMatchHub, type FormatMatchConfig} from '../FormatMatchHub';
import {InteractiveChessboard, type PremoveData} from '../InteractiveChessboard';
import {PieceSvg} from '../PieceSvg';

interface TimeControl {
  id: string;
  label: string;
  minutes: number;
  increment: number;
  category: 'Bullet' | 'Blitz' | 'Rapid';
}

const TIME_CONTROLS: TimeControl[] = [
  {id: '1+0', label: '1+0', minutes: 1, increment: 0, category: 'Bullet'},
  {id: '3+0', label: '3+0', minutes: 3, increment: 0, category: 'Blitz'},
  {id: '3+2', label: '3+2', minutes: 3, increment: 2, category: 'Blitz'},
  {id: '5+0', label: '5+0', minutes: 5, increment: 0, category: 'Blitz'},
  {id: '10+0', label: '10+0', minutes: 10, increment: 0, category: 'Rapid'},
  {id: '30+0', label: '30+0', minutes: 30, increment: 0, category: 'Rapid'},
];

const FEATURED_CHESSCOM_PLAYERS = ['Hikaru', 'GothamChess', 'MagnusCarlsen', 'DanielNaroditsky'];

function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (clamped < 10000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface RoomChatMessage {
  sender: string;
  text: string;
  timestamp: string;
}

interface OnlinePlayModuleProps {
  settings: ChessSettings;
  ratings: PlayerRatings;
  accountProfile: UserAccountProfile;
  onGameComplete: (
    game: ArchivedGame,
    category: 'bullet' | 'blitz' | 'rapid',
    delta: number,
  ) => void;
  onOpenAnalysis: (pgn: string) => void;
  onAchievementUnlock?: (ids: string[]) => void;
}

export function OnlinePlayModule({
  settings,
  ratings,
  accountProfile,
  onGameComplete,
  onOpenAnalysis,
  onAchievementUnlock,
}: OnlinePlayModuleProps) {
  const [selectedTc, setSelectedTc] = useState<TimeControl>(TIME_CONTROLS[3]); // 5+0
  const [roomCode, setRoomCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  });
  const autoJoinedRoomRef = useRef<boolean>(false);
  const [copiedRoom, setCopiedRoom] = useState(false);

  // Live WebSocket Connection State
  const wsRef = useRef<WebSocket | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [lobbyState, setLobbyState] = useState<'idle' | 'pairing' | 'waiting_room'>('idle');
  const [wsNotice, setWsNotice] = useState<string | null>(null);
  const [matchMode, setMatchMode] = useState<'ws' | 'sparring'>('ws');

  // Active Match State
  const [inMatch, setInMatch] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState<string>('');
  const [opponent, setOpponent] = useState<{
    name: string;
    elo: number;
    equippedBadgeId?: string | null;
  }>({
    name: 'Opponent',
    elo: 1200,
    equippedBadgeId: null,
  });
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [matchTc, setMatchTc] = useState<TimeControl>(TIME_CONTROLS[3]);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [pgnText, setPgnText] = useState('');
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{from: string; to: string} | null>(null);
  const [lastSan, setLastSan] = useState<string | null>(null);
  const [lastLan, setLastLan] = useState<string | null>(null);
  const [premove, setPremove] = useState<PremoveData | null>(null);
  const [whiteMs, setWhiteMs] = useState(300000);
  const [blackMs, setBlackMs] = useState(300000);
  const [gameOverInfo, setGameOverInfo] = useState<{
    result: '1-0' | '0-1' | '1/2-1/2';
    reason: string;
    delta: number;
  } | null>(null);
  const [drawOfferedByOpponent, setDrawOfferedByOpponent] = useState(false);
  const [confirmingResign, setConfirmingResign] = useState(false);
  const [roomChat, setRoomChat] = useState<RoomChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');

  // Translator Paste / Import Input (Chess.com SAN / LAN / FEN -> ChessEon Move)
  const [translatorInput, setTranslatorInput] = useState('');
  const [translatorFeedback, setTranslatorFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Chess.com Live Bridge State
  const [chessComQuery, setChessComQuery] = useState('Hikaru');
  const [chessComBusy, setChessComBusy] = useState(false);
  const [chessComError, setChessComError] = useState<string | null>(null);
  const [chessComData, setChessComData] = useState<ChessComBridgeData | null>(null);

  // Hints
  const currentPlayerRating = useMemo(() => {
    const cat = selectedTc.category.toLowerCase() as 'bullet' | 'blitz' | 'rapid';
    return ratings[cat];
  }, [ratings, selectedTc]);
  const hintPolicy = useMemo(() => getHintPolicy(opponent.elo, 'match'), [opponent.elo]);
  const [hintsLeft, setHintsLeft] = useState(5);
  const [hintBusy, setHintBusy] = useState(false);
  const [practiceSteps, setPracticeSteps] = useState<HintLineStep[]>([]);

  const chessRef = useRef(new Chess());
  const matchActiveRef = useRef(false);
  const playerColorRef = useRef<'w' | 'b'>('w');
  const matchTcRef = useRef<TimeControl>(TIME_CONTROLS[3]);
  const opponentRef = useRef(opponent);
  const settingsRef = useRef(settings);
  const accountProfileRef = useRef(accountProfile);
  const currentPlayerRatingRef = useRef(currentPlayerRating);
  const selectedTcRef = useRef(selectedTc);
  const finishMatchRef = useRef<
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string, overridePgn?: string) => void
  >(() => {});

  useEffect(() => {
    playerColorRef.current = playerColor;
  }, [playerColor]);

  useEffect(() => {
    matchTcRef.current = matchTc;
  }, [matchTc]);

  useEffect(() => {
    opponentRef.current = opponent;
  }, [opponent]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    accountProfileRef.current = accountProfile;
  }, [accountProfile]);

  useEffect(() => {
    currentPlayerRatingRef.current = currentPlayerRating;
  }, [currentPlayerRating]);

  useEffect(() => {
    selectedTcRef.current = selectedTc;
  }, [selectedTc]);

  const finishMatch = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string, overridePgn?: string) => {
      if (!matchActiveRef.current) return;
      matchActiveRef.current = false;

      const pColor = playerColorRef.current;
      const tc = matchTcRef.current;
      const opp = opponentRef.current;
      const playerWon =
        (result === '1-0' && pColor === 'w') ||
        (result === '0-1' && pColor === 'b');
      const isDraw = result === '1/2-1/2';
      const delta = isDraw ? 0 : playerWon ? 8 : -8;

      if (playerWon) {
        onAchievementUnlock?.(['online-victory']);
      }

      setGameOverInfo({result, reason, delta});
      playChessSound('gameEnd', settings);

      const category = tc.category.toLowerCase() as 'bullet' | 'blitz' | 'rapid';
      onGameComplete(
        {
          id: `online-${Date.now()}`,
          date: new Date().toLocaleDateString(),
          mode: `${matchMode === 'ws' ? 'Live Arena' : 'Solo Sparring'} ${tc.label}`,
          whiteName: pColor === 'w' ? accountProfile.displayName : opp.name,
          blackName: pColor === 'b' ? accountProfile.displayName : opp.name,
          whiteElo: String(pColor === 'w' ? ratings[category] : opp.elo),
          blackElo: String(pColor === 'b' ? ratings[category] : opp.elo),
          playerColor: pColor,
          result,
          reason,
          pgn: overridePgn || chessRef.current.pgn(),
        },
        category,
        delta,
      );
    },
    [accountProfile.displayName, matchMode, onAchievementUnlock, onGameComplete, ratings, settings],
  );

  useEffect(() => {
    finishMatchRef.current = finishMatch;
  }, [finishMatch]);

  // Connect & maintain real WebSocket (/ws) session without tearing down on settings/rating changes
  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer: number | null = null;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;

    const connect = () => {
      if (closedByCleanup) return;
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          setWsStatus('connected');
          setWsNotice(null);
          const prof = accountProfileRef.current;
          ws.send(
            JSON.stringify({
              type: 'auth_hello',
              displayName: prof.displayName,
              username: prof.username,
              elo: currentPlayerRatingRef.current,
              equippedBadgeId: prof.equippedBadgeId ?? null,
            }),
          );
          const urlRoom = new URLSearchParams(window.location.search)
            .get('room')
            ?.toUpperCase()
            .replace(/[^A-Z0-9_-]/g, '')
            .slice(0, 24);
          if (urlRoom && !autoJoinedRoomRef.current) {
            autoJoinedRoomRef.current = true;
            ws.send(
              JSON.stringify({
                type: 'join_room',
                roomCode: urlRoom,
                tc: selectedTcRef.current.id,
              }),
            );
          }
        };

        ws.onmessage = (evt) => {
          let msg: Record<string, any>;
          try {
            msg = JSON.parse(String(evt.data)) as Record<string, any>;
          } catch {
            return;
          }

          if (msg.type === 'pair_waiting') {
            setLobbyState('pairing');
            setWsNotice(null);
          } else if (msg.type === 'pair_cancelled') {
            setLobbyState('idle');
          } else if (msg.type === 'waiting_room') {
            setLobbyState('waiting_room');
            setActiveRoomCode(String(msg.roomCode ?? ''));
            setWsNotice(null);
          } else if (msg.type === 'ws_error') {
            setWsNotice(String(msg.message ?? 'WebSocket room error.'));
            setLobbyState('idle');
          } else if (msg.type === 'match_found') {
            const tcObj =
              TIME_CONTROLS.find((t) => t.id === msg.tc) ?? TIME_CONTROLS[3];
            const color: 'w' | 'b' = msg.yourColor === 'b' ? 'b' : 'w';
            chessRef.current = new Chess();
            matchActiveRef.current = true;
            setMatchMode('ws');
            setLobbyState('idle');
            setActiveRoomCode(String(msg.roomCode ?? ''));
            setPlayerColor(color);
            setMatchTc(tcObj);
            setFen(chessRef.current.fen());
            setPgnText('');
            setMoveHistory([]);
            setLastMove(null);
            setLastSan(null);
            setLastLan(null);
            setPremove(null);
            setWhiteMs(tcObj.minutes * 60 * 1000);
            setBlackMs(tcObj.minutes * 60 * 1000);
            setGameOverInfo(null);
            setDrawOfferedByOpponent(false);
            setRoomChat([]);
            setPracticeSteps([]);
            setInMatch(true);
            playChessSound('gameStart', settingsRef.current);
          } else if (msg.type === 'room_state') {
            const myColor: 'w' | 'b' = msg.yourColor === 'b' ? 'b' : 'w';
            setPlayerColor(myColor);
            const oppMeta = myColor === 'w' ? msg.black : msg.white;
            if (oppMeta) {
              setOpponent({
                name: String(oppMeta.displayName ?? 'Opponent'),
                elo: Number(oppMeta.elo ?? 1200),
                equippedBadgeId:
                  typeof oppMeta.equippedBadgeId === 'string'
                    ? oppMeta.equippedBadgeId
                    : null,
              });
              const policy = getHintPolicy(Number(oppMeta.elo ?? 1200), 'match');
              setHintsLeft((prev) => Math.min(prev, policy.maxHints));
            }
            if (typeof msg.fen === 'string') {
              const nextChess = new Chess(msg.fen);
              chessRef.current = nextChess;
              setFen(msg.fen);
            }
            setPgnText(String(msg.pgn ?? ''));
            setMoveHistory(Array.isArray(msg.history) ? msg.history : []);
            setWhiteMs(Number(msg.whiteMs ?? 300000));
            setBlackMs(Number(msg.blackMs ?? 300000));
            if (msg.lastMove) {
              const lm = msg.lastMove as {from: string; to: string};
              setLastMove((prev) => {
                if (!prev || prev.from !== lm.from || prev.to !== lm.to) {
                  playChessSound(
                    chessRef.current.isCheck() ? 'check' : 'move',
                    settingsRef.current,
                  );
                }
                return lm;
              });
            }
            setLastSan(msg.lastSan ? String(msg.lastSan) : null);
            setLastLan(msg.lastLan ? String(msg.lastLan) : null);
            setDrawOfferedByOpponent(
              Boolean(msg.drawOfferBy && msg.drawOfferBy !== myColor),
            );
          } else if (msg.type === 'game_over') {
            const result =
              msg.result === '1-0' || msg.result === '0-1'
                ? (msg.result as '1-0' | '0-1')
                : '1/2-1/2';
            finishMatchRef.current(
              result,
              String(msg.reason ?? 'Game Over'),
              String(msg.pgn ?? ''),
            );
          } else if (msg.type === 'chat') {
            setRoomChat((prev) => [
              ...prev,
              {
                sender: String(msg.sender ?? 'Player'),
                text: String(msg.text ?? ''),
                timestamp: String(msg.timestamp ?? ''),
              },
            ]);
          }
        };

        ws.onclose = () => {
          if (!closedByCleanup) {
            setWsStatus('offline');
            if (reconnectTimer) window.clearTimeout(reconnectTimer);
            reconnectTimer = window.setTimeout(connect, 3000);
          }
        };
      } catch {
        setWsStatus('offline');
        if (!closedByCleanup) {
          if (reconnectTimer) window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      }
    };

    connect();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Keep auth_hello synced when profile or rating changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'auth_hello',
          displayName: accountProfile.displayName,
          username: accountProfile.username,
          elo: currentPlayerRating,
          equippedBadgeId: accountProfile.equippedBadgeId ?? null,
        }),
      );
    }
  }, [accountProfile, currentPlayerRating]);

  const sendWsPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Optional Solo Server-Bot Sparring (clearly labeled fallback when testing alone)
  const startSoloSparring = useCallback((cfg?: FormatMatchConfig) => {
    const fresh = cfg?.startingFen ? new Chess(cfg.startingFen) : new Chess();
    const oppElo = currentPlayerRating;
    const playPref = settings.playAs ?? 'w';
    const resolvedColor: 'w' | 'b' =
      playPref === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : playPref;
    const chosenTc: TimeControl = cfg
      ? {
          id: `${cfg.timeMinutes}+${cfg.incrementSec}`,
          label: cfg.label,
          minutes: cfg.timeMinutes,
          increment: cfg.incrementSec,
          category: cfg.timeMinutes <= 1 ? 'Bullet' : cfg.timeMinutes <= 5 ? 'Blitz' : 'Rapid',
        }
      : selectedTc;
    chessRef.current = fresh;
    matchActiveRef.current = true;
    setMatchMode('sparring');
    setLobbyState('idle');
    setActiveRoomCode(cfg ? cfg.label : 'SOLO-SPARRING');
    setOpponent({
      name: `Club Engine (${oppElo})`,
      elo: oppElo,
      equippedBadgeId: null,
    });
    setPlayerColor(resolvedColor);
    setMatchTc(chosenTc);
    setFen(fresh.fen());
    setPgnText('');
    setMoveHistory([]);
    setLastMove(null);
    setLastSan(null);
    setLastLan(null);
    setPremove(null);
    setWhiteMs(chosenTc.minutes * 60 * 1000);
    setBlackMs(chosenTc.minutes * 60 * 1000);
    setGameOverInfo(null);
    setDrawOfferedByOpponent(false);
    setRoomChat([]);
    setHintsLeft(getHintPolicy(oppElo, 'match').maxHints);
    setPracticeSteps([]);
    setInMatch(true);
    playChessSound('gameStart', settings);
  }, [currentPlayerRating, selectedTc, settings]);

  // Dual Chess Clock Display Ticker
  useEffect(() => {
    if (!inMatch || gameOverInfo) return;
    const interval = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteMs((prev) => {
          if (prev <= 100) {
            if (matchMode === 'sparring') {
              finishMatch('0-1', 'White flagged on time');
            }
            return 0;
          }
          return prev - 100;
        });
      } else {
        setBlackMs((prev) => {
          if (prev <= 100) {
            if (matchMode === 'sparring') {
              finishMatch('1-0', 'Black flagged on time');
            }
            return 0;
          }
          return prev - 100;
        });
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [finishMatch, gameOverInfo, inMatch, matchMode]);

  const checkNaturalEnd = useCallback((): boolean => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      finishMatch(c.turn() === 'w' ? '0-1' : '1-0', 'Checkmate');
    } else if (c.isThreefoldRepetition()) {
      finishMatch('1/2-1/2', 'Threefold repetition');
    } else if (c.isDrawByFiftyMoves()) {
      finishMatch('1/2-1/2', '50-move rule');
    } else if (c.isStalemate()) {
      finishMatch('1/2-1/2', 'Stalemate');
    } else {
      finishMatch('1/2-1/2', 'Insufficient material / Draw');
    }
    return true;
  }, [finishMatch]);

  const applyPlayerMove = useCallback(
    (moveInput: {from: Square; to: Square; promotion?: PieceSymbol}) => {
      if (!matchActiveRef.current || gameOverInfo) return false;
      const c = chessRef.current;
      if (c.turn() !== playerColor) return false;

      try {
        const beforeSnap = new Chess(c.fen());
        const moved = c.move(moveInput);
        if (!moved) return false;

        const moveUnlocked = detectMoveAchievements(beforeSnap, moved, c);
        if (moveUnlocked.length > 0) {
          onAchievementUnlock?.(moveUnlocked);
        }

        if (playerColor === 'w') {
          setWhiteMs((ms) => ms + matchTc.increment * 1000);
        } else {
          setBlackMs((ms) => ms + matchTc.increment * 1000);
        }

        setFen(c.fen());
        setPgnText(c.pgn());
        setMoveHistory(c.history());
        setLastMove({from: moved.from, to: moved.to});
        setLastSan(moved.san);
        setLastLan(`${moved.from}${moved.to}${moved.promotion ?? ''}`);
        setDrawOfferedByOpponent(false);
        setPracticeSteps([]);

        if (matchMode === 'ws') {
          sendWsPayload({
            type: 'move',
            roomCode: activeRoomCode,
            from: moved.from,
            to: moved.to,
            promotion: moved.promotion,
          });
        }

        if (c.isCheck()) playChessSound('check', settings);
        else if (moved.captured) playChessSound('capture', settings);
        else if (moved.san.startsWith('O-O')) playChessSound('castle', settings);
        else playChessSound('move', settings);

        if (matchMode === 'sparring') {
          checkNaturalEnd();
        }
        return true;
      } catch {
        return false;
      }
    },
    [
      activeRoomCode,
      checkNaturalEnd,
      gameOverInfo,
      matchMode,
      matchTc.increment,
      onAchievementUnlock,
      playerColor,
      sendWsPayload,
      settings,
    ],
  );

  // Sparring Mode Only: Engine Reply when user opted into solo sparring
  useEffect(() => {
    if (!inMatch || matchMode !== 'sparring' || gameOverInfo) return;
    const c = chessRef.current;
    if (c.turn() === playerColor || c.isGameOver()) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await getEngineMove(c.fen(), opponent.elo, 'positional');
      if (cancelled || !res || !matchActiveRef.current) return;

      const oppMove = c.move(res.move);
      if (playerColor === 'w') {
        setBlackMs((ms) => ms + matchTc.increment * 1000);
      } else {
        setWhiteMs((ms) => ms + matchTc.increment * 1000);
      }

      setFen(c.fen());
      setPgnText(c.pgn());
      setMoveHistory(c.history());
      setLastMove({from: oppMove.from, to: oppMove.to});
      setLastSan(oppMove.san);
      setLastLan(`${oppMove.from}${oppMove.to}${oppMove.promotion ?? ''}`);

      if (c.isCheck()) playChessSound('check', settings);
      else if (oppMove.captured) playChessSound('capture', settings);
      else playChessSound('move', settings);

      if (checkNaturalEnd()) return;

      if (premove) {
        const pm = premove;
        setPremove(null);
        window.setTimeout(() => applyPlayerMove(pm), 60);
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    applyPlayerMove,
    checkNaturalEnd,
    fen,
    gameOverInfo,
    inMatch,
    matchMode,
    matchTc.increment,
    opponent.elo,
    playerColor,
    premove,
    settings,
  ]);

  const handleRequestPracticeHint = async () => {
    if (!hintPolicy.allowed || hintsLeft <= 0 || hintBusy || gameOverInfo) return;
    if (chessRef.current.turn() !== playerColor) return;
    setHintBusy(true);
    try {
      const line = await computePracticeHintLine(chessRef.current.fen(), 3);
      setPracticeSteps(line.steps);
      setHintsLeft((h) => Math.max(0, h - 1));
      playChessSound('move', settings);
    } finally {
      setHintBusy(false);
    }
  };

  const generateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    setRoomCode(code);
    const url = new URL(window.location.href);
    url.searchParams.set('room', code);
    window.history.replaceState({}, '', url.toString());
  };

  const copyRoomLink = () => {
    const url = new URL(window.location.href);
    if (roomCode) url.searchParams.set('room', roomCode);
    const inviteUrl = url.toString();
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    if (navigator.share) {
      navigator
        .share({
          title: 'Join my ChessEon match!',
          text: `Play me live on ChessEon (Room ${roomCode})`,
          url: inviteUrl,
        })
        .catch(() => {});
    }
    setCopiedRoom(true);
    notifyApp({
      kind: 'info',
      title: 'Invite Link Copied!',
      subtitle: `Share Room ${roomCode || ''} to play live.`,
    });
    window.setTimeout(() => setCopiedRoom(false), 1800);
  };

  const handleCopyText = (key: string, val: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    notifyApp({
      kind: 'info',
      title: 'Copied to Clipboard',
      subtitle: val.slice(0, 60),
    });
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleApplyTranslatedMove = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = translatorInput.trim();
    if (!raw) return;
    const c = chessRef.current;
    if (c.turn() !== playerColor) {
      setTranslatorFeedback('Wait for your turn to apply a translated Chess.com move.');
      return;
    }
    try {
      const lanMatch = raw.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/i);
      const probe = new Chess(c.fen());
      const m = lanMatch
        ? probe.move({
            from: lanMatch[1].toLowerCase() as Square,
            to: lanMatch[2].toLowerCase() as Square,
            promotion: lanMatch[3]?.toLowerCase() as PieceSymbol | undefined,
          })
        : probe.move(raw);
      if (!m) {
        setTranslatorFeedback(`Invalid move "${raw}" for current position.`);
        return;
      }
      const ok = applyPlayerMove({
        from: m.from,
        to: m.to,
        promotion: m.promotion,
      });
      if (ok) {
        setTranslatorInput('');
        setTranslatorFeedback(`Played & translated: ${m.san} (${m.from}${m.to}${m.promotion ?? ''})`);
      }
    } catch {
      setTranslatorFeedback(`Could not parse "${raw}". Try SAN (Nf3) or Chess.com LAN (g1f3).`);
    }
  };

  const handleFetchChessCom = async (usernameOverride?: string) => {
    const target = (usernameOverride ?? chessComQuery).trim();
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

  const evalCp = useMemo(() => evaluateStatic(chessRef.current), [fen]);
  const capturedSummary = useMemo(() => getCapturedSummary(fen), [fen]);

  if (!inMatch) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Live WebSocket Quick Pairing */}
          <div className="lg:col-span-7 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-xl font-bold text-[#F0F3F6]">
                    Live Arena Pairing
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                      wsStatus === 'connected' ? 'text-[#22C55E]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {wsStatus === 'connected' ? (
                      <>
                        <Wifi className="w-3.5 h-3.5" />
                        Live
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3.5 h-3.5" />
                        {wsStatus === 'connecting' ? 'Connecting' : 'Offline'}
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-[#8B949E] mt-0.5">
                  Real-time matchmaking · {selectedTc.category} rating{' '}
                  <span className="font-mono text-[#D4A135] font-bold tabular-nums">
                    {currentPlayerRating}
                  </span>
                </p>
              </div>

              {lobbyState !== 'idle' && (
                <button
                  type="button"
                  onClick={() => {
                    sendWsPayload({type: 'cancel_pair'});
                    sendWsPayload({type: 'leave_room'});
                    setLobbyState('idle');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold text-[#F87171] cursor-pointer"
                >
                  Cancel Queue
                </button>
              )}
            </div>

            {wsNotice && (
              <div className="p-3 rounded-lg bg-[#2A181A] border border-[#EF4444]/50 text-xs text-[#FCA5A5]">
                {wsNotice}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TIME_CONTROLS.map((tc) => {
                const active = selectedTc.id === tc.id;
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => setSelectedTc(tc)}
                    className={`flex flex-col items-center justify-center py-4 px-3 rounded-xl border hover:-translate-y-[1px] cursor-pointer ${
                      active
                        ? 'bg-[#2A210D] border-[#D4A135] text-[#FEF3C7] shadow-[inset_0_0_0_1px_rgba(212,161,53,0.3)]'
                        : 'bg-[#0D1117]/80 border-[#242B35] text-[#C9D1D9] hover:border-[#444C56]'
                    }`}
                  >
                    <span className="font-mono text-xl font-bold tabular-nums">{tc.label}</span>
                    <span className="text-[11px] text-[#8B949E] mt-0.5">{tc.category}</span>
                  </button>
                );
              })}
            </div>

            {lobbyState === 'pairing' ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-lg bg-[#12261C] border border-[#22C55E]/40 text-xs text-[#86EFAC]">
                <div className="flex items-center gap-2.5 font-medium">
                  <Radar className="w-5 h-5 animate-spin shrink-0" />
                  <span>
                    Waiting in live {selectedTc.label} WebSocket pool for another connected player...
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => startSoloSparring()}
                  className="px-3 py-1.5 rounded-md bg-[#2A210D] border border-[#D4A135]/70 text-[#FACC15] font-bold whitespace-nowrap cursor-pointer"
                >
                  Play Solo Sparring Instead
                </button>
              </div>
            ) : lobbyState === 'waiting_room' ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-lg bg-[#2A210D] border border-[#D4A135]/60 text-xs text-[#FEF3C7]">
                <div className="space-y-0.5">
                  <div className="font-bold">Room {activeRoomCode} Open!</div>
                  <div className="text-[#D4A135]">
                    Share `?room={activeRoomCode}` in another browser tab or with a friend to start.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyRoomLink}
                  className="px-3 py-1.5 rounded-md bg-[#161B22] border border-[#D4A135] font-bold whitespace-nowrap cursor-pointer"
                >
                  {copiedRoom ? 'Copied Link!' : 'Copy Invite Link'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={wsStatus !== 'connected'}
                  onClick={() => {
                    setWsNotice(null);
                    const ok = sendWsPayload({type: 'quick_pair', tc: selectedTc.id});
                    if (!ok) setWsNotice('WebSocket server offline.');
                  }}
                  className="py-3.5 px-4 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Find Live {selectedTc.label} Opponent
                </button>
                <button
                  type="button"
                  onClick={() => startSoloSparring()}
                  className="py-3.5 px-4 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-[#EEF2F6] font-bold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4 text-[#D4A135]" />
                  Solo Server-Bot Sparring ({selectedTc.label})
                </button>
              </div>
            )}
          </div>

          {/* Friend Challenge WebSocket Room */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <FormatMatchHub onLaunchMatch={(cfg) => startSoloSparring(cfg)} compact />

            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#D4A135]" />
                <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                  Live Friend Room (WebSocket)
                </h3>
              </div>
              <p className="text-xs text-[#8B949E]">
                Create or join a live room code. Open the share link in another tab or send it to a friend to play over real WebSockets.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="Room code (e.g. EON777)"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-sm font-mono text-[#EEF2F6]"
                />
                <button
                  type="button"
                  onClick={generateRoomCode}
                  className="px-3 py-2 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 inline mr-1" />
                  Generate
                </button>
              </div>
              {roomCode && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={copyRoomLink}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#0D1117] border border-[#2A323D] hover:border-[#444C56] text-xs font-mono text-[#9BA6B2] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedRoom ? (
                      <span className="text-[#22C55E]">Copied ?room={roomCode}</span>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Invite (?room={roomCode})
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={wsStatus !== 'connected'}
                    onClick={() => {
                      setWsNotice(null);
                      sendWsPayload({type: 'join_room', roomCode, tc: selectedTc.id});
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#D4A135] hover:bg-[#E5B84B] disabled:opacity-45 text-[#11151C] text-xs font-extrabold whitespace-nowrap cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 inline mr-1" />
                    Enter Live Room
                  </button>
                </div>
              )}
            </div>

            {/* Chess.com Bridge Preview Card */}
            <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#22C55E]" />
                  <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                    Chess.com Live Bridge
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-[#D4A135] font-bold">
                  PubAPI Sync
                </span>
              </div>
              <p className="text-xs text-[#8B949E]">
                Look up any active Chess.com player, inspect live Daily games & recent matches, and import them straight into ChessEon Analysis or Move Translator.
              </p>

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
                  placeholder="Chess.com username (e.g. Hikaru)"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0D1117] border border-[#2A323D] text-xs font-mono text-[#EEF2F6]"
                />
                <button
                  type="submit"
                  disabled={chessComBusy}
                  className="px-3.5 py-2 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#052E16] text-xs font-extrabold whitespace-nowrap cursor-pointer"
                >
                  {chessComBusy ? 'Syncing...' : 'Fetch Live'}
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5">
                {FEATURED_CHESSCOM_PLAYERS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => void handleFetchChessCom(name)}
                    className="px-2 py-1 rounded bg-[#0D1117] hover:border-[#D4A135] border border-[#2A323D] text-[11px] font-mono text-[#C9D1D9] cursor-pointer"
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Chess.com Bridge Results Panel */}
        {(chessComError || chessComData) && (
          <div className="bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
            {chessComError ? (
              <div className="text-xs text-[#FCA5A5]">{chessComError}</div>
            ) : (
              chessComData && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#242B35]">
                    <div className="flex items-center gap-3">
                      {chessComData.profile.avatar ? (
                        <img
                          src={chessComData.profile.avatar}
                          alt={chessComData.profile.username}
                          className="w-12 h-12 rounded-xl object-cover border border-[#30363D]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#0D1117] border border-[#30363D] flex items-center justify-center font-bold text-[#D4A135]">
                          {chessComData.profile.username[0]?.toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          {chessComData.profile.title && (
                            <span className="px-1.5 py-0.5 rounded bg-[#7F1D1D] text-[#FEE2E2] font-mono text-[10px] font-extrabold">
                              {chessComData.profile.title}
                            </span>
                          )}
                          <h3 className="font-display text-base font-bold text-[#F0F3F6]">
                            {chessComData.profile.username}
                          </h3>
                          {chessComData.profile.name && (
                            <span className="text-xs text-[#8B949E]">
                              ({chessComData.profile.name})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8B949E] font-mono tabular-nums mt-0.5">
                          Followers: {chessComData.profile.followers.toLocaleString()} ·{' '}
                          {chessComData.profile.country ?? 'INTL'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center">
                      {[
                        {label: 'Rapid', val: chessComData.ratings.rapid},
                        {label: 'Blitz', val: chessComData.ratings.blitz},
                        {label: 'Bullet', val: chessComData.ratings.bullet},
                        {label: 'Rush', val: chessComData.ratings.puzzleRush},
                      ].map((r) => (
                        <div
                          key={r.label}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0D1117] border border-[#242B35]"
                        >
                          <div className="text-[10px] text-[#8B949E]">{r.label}</div>
                          <div className="font-mono text-xs font-bold text-[#D4A135] tabular-nums">
                            {r.val ?? '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {chessComData.recentGames.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-[#9BA6B2]">
                        Recent Live Chess.com Games (Import & Translate)
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {chessComData.recentGames.map((g, idx) => (
                          <div
                            key={`${g.url}-${idx}`}
                            className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#EEF2F6] truncate">
                                {g.white} ({g.whiteRating}) vs {g.black} ({g.blackRating})
                              </div>
                              <div className="text-[11px] font-mono text-[#8B949E] capitalize">
                                {g.timeClass}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!g.pgn}
                              onClick={() => onOpenAnalysis(g.pgn)}
                              className="px-3 py-1.5 rounded-md bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-[#052E16] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Import & Review
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )
            )}
          </div>
        )}
      </div>
    );
  }

  // Active Match Screen
  const topColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = playerColor;
  const topMs = topColor === 'w' ? whiteMs : blackMs;
  const bottomMs = bottomColor === 'w' ? whiteMs : blackMs;
  const isTopTurn = chessRef.current.turn() === topColor && !gameOverInfo;
  const isBottomTurn = chessRef.current.turn() === bottomColor && !gameOverInfo;

  const topCaptured = topColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const bottomCaptured = bottomColor === 'w' ? capturedSummary.byWhite : capturedSummary.byBlack;
  const playerMatAdv =
    playerColor === 'w' ? capturedSummary.whiteAdvantage : -capturedSummary.whiteAdvantage;
  const topMatAdv = -playerMatAdv;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
        {/* Top Opponent Bar */}
        <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161B22] border border-[#2A323D] shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#2A323D] p-1 shrink-0">
              <PieceSvg type="n" color={topColor} styleId={settings.pieceStyle} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-[#EEF2F6] truncate">{opponent.name}</span>
                <EquippedBadgeTag badgeId={opponent.equippedBadgeId} compact />
                <span className="font-mono text-xs text-[#8B949E] tabular-nums">({opponent.elo})</span>
              </div>
              {topCaptured.length > 0 && (
                <div className="flex items-center gap-0.5 mt-0.5">
                  {topCaptured.slice(0, 8).map((sym, idx) => (
                    <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                      <PieceSvg type={sym} color={bottomColor} styleId={settings.pieceStyle} />
                    </div>
                  ))}
                  {topMatAdv > 0 && (
                    <span className="text-[10px] font-mono font-bold text-[#8B949E] ml-0.5 tabular-nums">
                      +{topMatAdv}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div
            className={`font-mono text-lg font-bold tabular-nums px-3 py-1 rounded ${
              isTopTurn
                ? 'bg-[#22C55E]/20 text-[#86EFAC] border border-[#22C55E]/40'
                : 'bg-[#0D1117] text-[#9BA6B2]'
            }`}
          >
            {formatClock(topMs)}
          </div>
        </div>

        <InteractiveChessboard
          fen={fen}
          settings={settings}
          orientation={playerColor}
          interactive={!gameOverInfo}
          allowedColor={playerColor}
          lastMove={lastMove}
          premove={premove}
          onSetPremove={setPremove}
          onMove={applyPlayerMove}
          evalCp={evalCp}
        />

        {/* Bottom Player Bar */}
        <div className="w-full max-w-[540px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#161B22] border border-[#2A323D] shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0D1117] border border-[#2A323D] p-1 shrink-0">
              <PieceSvg type="k" color={bottomColor} styleId={settings.pieceStyle} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-[#EEF2F6]">
                  {accountProfile.displayName}
                </span>
                <EquippedBadgeTag badgeId={accountProfile.equippedBadgeId} compact />
                <span className="font-mono text-xs text-[#8B949E] tabular-nums">
                  ({ratings[matchTc.category.toLowerCase() as 'bullet' | 'blitz' | 'rapid']})
                </span>
              </div>
              {bottomCaptured.length > 0 && (
                <div className="flex items-center gap-0.5 mt-0.5">
                  {bottomCaptured.slice(0, 8).map((sym, idx) => (
                    <div key={`${sym}-${idx}`} className="w-3.5 h-3.5">
                      <PieceSvg type={sym} color={topColor} styleId={settings.pieceStyle} />
                    </div>
                  ))}
                  {playerMatAdv > 0 && (
                    <span className="text-[10px] font-mono font-bold text-[#22C55E] ml-0.5 tabular-nums">
                      +{playerMatAdv}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div
            className={`font-mono text-lg font-bold tabular-nums px-3 py-1 rounded ${
              isBottomTurn
                ? 'bg-[#22C55E]/20 text-[#86EFAC] border border-[#22C55E]/40'
                : 'bg-[#0D1117] text-[#9BA6B2]'
            }`}
          >
            {formatClock(bottomMs)}
          </div>
        </div>
      </div>

      {/* Match Sidebar Controls & Chess.com Move Translator */}
      <div className="lg:col-span-5 bg-[#161B22] border border-[#2A323D] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#242B35] pb-3">
          <div>
            <div className="text-xs font-mono text-[#D4A135]">
              {matchMode === 'ws' ? `Live WS Room ${activeRoomCode}` : 'Solo Sparring'} · {matchTc.label}
            </div>
            <h3 className="font-display text-lg font-bold text-[#F0F3F6]">
              vs {opponent.name} ({opponent.elo})
            </h3>
          </div>
          {premove && (
            <button
              type="button"
              onClick={() => setPremove(null)}
              className="text-xs text-[#F87171] underline cursor-pointer"
            >
              Clear Premove
            </button>
          )}
        </div>

        {/* Move History */}
        <div className="h-36 overflow-y-auto rounded-lg bg-[#0D1117] border border-[#242B35] font-mono text-xs text-[#C9D1D9]">
          {moveHistory.length === 0 ? (
            <div className="p-3 text-[#6E7681]">Game started. Make your move.</div>
          ) : (
            <div>
              {Array.from({length: Math.ceil(moveHistory.length / 2)}, (_, i) => (
                <div
                  key={i}
                  className={`grid grid-cols-[36px_1fr_1fr] px-3 py-1.5 ${
                    i % 2 === 1 ? 'bg-[#161B22]' : ''
                  }`}
                >
                  <span className="text-[#6E7681] tabular-nums">{i + 1}.</span>
                  <span className="font-semibold">{moveHistory[i * 2]}</span>
                  <span className="font-semibold">{moveHistory[i * 2 + 1] ?? ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Chess.com Move Translator */}
        <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#FACC15] flex items-center gap-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Chess.com Move Translator
            </span>
            <a
              href={`https://www.chess.com/analysis?fen=${encodeURIComponent(fen)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-mono text-[#86EFAC] hover:underline"
            >
              Chess.com Board
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => handleCopyText('san', lastSan ?? '')}
              disabled={!lastSan}
              className="px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] flex items-center justify-between text-left disabled:opacity-45 cursor-pointer"
            >
              <span className="truncate">SAN: {lastSan ?? '—'}</span>
              {copiedKey === 'san' ? (
                <Check className="w-3 h-3 text-[#22C55E] shrink-0" />
              ) : (
                <Copy className="w-3 h-3 text-[#8B949E] shrink-0" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleCopyText('lan', lastLan ?? '')}
              disabled={!lastLan}
              className="px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] flex items-center justify-between text-left disabled:opacity-45 cursor-pointer"
            >
              <span className="truncate">LAN: {lastLan ?? '—'}</span>
              {copiedKey === 'lan' ? (
                <Check className="w-3 h-3 text-[#22C55E] shrink-0" />
              ) : (
                <Copy className="w-3 h-3 text-[#8B949E] shrink-0" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => handleCopyText('fen', fen)}
              className="px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] flex items-center justify-between text-left cursor-pointer"
            >
              <span>Copy FEN</span>
              {copiedKey === 'fen' ? (
                <Check className="w-3 h-3 text-[#22C55E]" />
              ) : (
                <Copy className="w-3 h-3 text-[#8B949E]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleCopyText('pgn', pgnText)}
              disabled={!pgnText}
              className="px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] flex items-center justify-between text-left disabled:opacity-45 cursor-pointer"
            >
              <span>Copy PGN</span>
              {copiedKey === 'pgn' ? (
                <Check className="w-3 h-3 text-[#22C55E]" />
              ) : (
                <Copy className="w-3 h-3 text-[#8B949E]" />
              )}
            </button>
          </div>

          {!gameOverInfo && (
            <form onSubmit={handleApplyTranslatedMove} className="flex gap-1.5 pt-0.5">
              <input
                type="text"
                value={translatorInput}
                onChange={(e) => setTranslatorInput(e.target.value)}
                placeholder="Relay Chess.com move (e.g. e2e4, Nf3)"
                disabled={!isBottomTurn}
                className="flex-1 px-2.5 py-1.5 rounded bg-[#161B22] border border-[#2A323D] text-[11px] font-mono"
              />
              <button
                type="submit"
                disabled={!isBottomTurn}
                className="px-2.5 py-1.5 rounded bg-[#D4A135] text-[#11151C] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
              >
                Play
              </button>
            </form>
          )}
          {translatorFeedback && (
            <div className="text-[10px] font-mono text-[#86EFAC]">{translatorFeedback}</div>
          )}
        </div>

        {/* Live WebSocket Room Chat */}
        {matchMode === 'ws' && (
          <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F0F3F6]">
              <MessageSquare className="w-3.5 h-3.5 text-[#D4A135]" />
              Live Room Chat
            </div>
            <div className="max-h-24 overflow-y-auto space-y-1 text-[11px]">
              {roomChat.length === 0 ? (
                <div className="text-[#6E7681]">Say hello to {opponent.name}!</div>
              ) : (
                roomChat.map((m, idx) => (
                  <div key={idx} className="text-[#C9D1D9]">
                    <span className="font-bold text-[#FACC15]">{m.sender}: </span>
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = chatDraft.trim();
                if (!clean) return;
                sendWsPayload({type: 'chat', text: clean});
                setChatDraft('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Message opponent..."
                className="flex-1 px-2.5 py-1 rounded bg-[#161B22] border border-[#2A323D] text-xs"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] cursor-pointer"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5 text-[#D4A135]" />
              </button>
            </form>
          </div>
        )}

        {/* Elo-Gated Hints */}
        <div className="p-3 rounded-lg bg-[#0D1117] border border-[#242B35] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F0F3F6] flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-[#FACC15]" />
              Move Hints
            </span>
            {hintPolicy.allowed ? (
              <span className="font-mono text-[11px] font-bold tabular-nums text-[#86EFAC]">
                {hintsLeft}/{hintPolicy.maxHints} left
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#FACC15]">
                <Lock className="w-3 h-3" />
                700+ Locked
              </span>
            )}
          </div>

          {hintPolicy.allowed ? (
            <>
              <button
                type="button"
                onClick={handleRequestPracticeHint}
                disabled={hintBusy || hintsLeft <= 0 || !isBottomTurn || Boolean(gameOverInfo)}
                className="w-full py-2 px-3 rounded-md bg-[#21262D] hover:bg-[#30363D] disabled:opacity-45 border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {hintBusy ? 'Calculating...' : hintsLeft <= 0 ? 'No Hints Left' : 'Show Hint Line'}
              </button>
              {practiceSteps.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {practiceSteps.map((st) => (
                    <span
                      key={`${st.ply}-${st.san}`}
                      className="px-2 py-0.5 rounded bg-[#161B22] border border-[#2A323D] font-mono text-[11px]"
                    >
                      <strong className="text-[#FACC15] mr-1">{st.ply}.</strong>
                      {st.description}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-[11px] text-[#8B949E]">{hintPolicy.lockedReason}</p>
          )}
        </div>

        {drawOfferedByOpponent && !gameOverInfo && (
          <div className="p-3 rounded-lg bg-[#1D283A] border border-[#3B82F6]/40 flex items-center justify-between gap-2 text-xs">
            <span>{opponent.name} offered a draw.</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (matchMode === 'ws') sendWsPayload({type: 'accept_draw'});
                  else finishMatch('1/2-1/2', 'Draw by agreement');
                }}
                className="px-3 py-1 rounded bg-[#22C55E] text-[#052E16] font-bold cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => {
                  if (matchMode === 'ws') sendWsPayload({type: 'decline_draw'});
                  setDrawOfferedByOpponent(false);
                }}
                className="px-2.5 py-1 rounded bg-[#21262D] text-[#C9D1D9] font-semibold cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {gameOverInfo ? (
          <div className="p-4 rounded-lg bg-[#0D1117] border border-[#30363D] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-display text-lg font-bold text-[#F0F3F6]">
                  {gameOverInfo.result === '1/2-1/2'
                    ? 'Draw'
                    : (gameOverInfo.result === '1-0' && playerColor === 'w') ||
                        (gameOverInfo.result === '0-1' && playerColor === 'b')
                      ? 'Victory'
                      : 'Defeat'}
                </div>
                <div className="text-xs text-[#8B949E]">{gameOverInfo.reason}</div>
              </div>
              <div
                className={`font-mono text-lg font-bold tabular-nums ${
                  gameOverInfo.delta > 0
                    ? 'text-[#22C55E]'
                    : gameOverInfo.delta < 0
                      ? 'text-[#F87171]'
                      : 'text-[#8B949E]'
                }`}
              >
                {gameOverInfo.delta > 0 ? `+${gameOverInfo.delta}` : gameOverInfo.delta}
              </div>
            </div>

            <ChurchQuoteCard
              religion={settings.religion}
              outcome={
                gameOverInfo.result === '1/2-1/2'
                  ? 'draw'
                  : (gameOverInfo.result === '1-0' && playerColor === 'w') ||
                      (gameOverInfo.result === '0-1' && playerColor === 'b')
                    ? 'win'
                    : 'loss'
              }
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenAnalysis(pgnText || chessRef.current.pgn())}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-bold cursor-pointer"
              >
                Game Review
              </button>
              <button
                type="button"
                onClick={() => {
                  if (matchMode === 'ws') sendWsPayload({type: 'leave_room'});
                  setInMatch(false);
                }}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold cursor-pointer"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (matchMode === 'ws') {
                  sendWsPayload({type: 'offer_draw'});
                } else if (Math.abs(evalCp) < 120 && chessRef.current.history().length >= 10) {
                  finishMatch('1/2-1/2', 'Draw by agreement');
                }
              }}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Handshake className="w-4 h-4" />
              Offer Draw
            </button>
            <button
              type="button"
              onClick={() => {
                if (settings.confirmResign && !confirmingResign) {
                  setConfirmingResign(true);
                  return;
                }
                setConfirmingResign(false);
                if (matchMode === 'ws') {
                  sendWsPayload({type: 'resign'});
                } else {
                  finishMatch(playerColor === 'w' ? '0-1' : '1-0', 'Resignation');
                }
              }}
              onBlur={() => setConfirmingResign(false)}
              className="flex-1 py-2.5 px-3 rounded-lg bg-[#2A181A] hover:bg-[#3D2024] border border-[#7F1D1D] text-[#FCA5A5] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
              {confirmingResign ? 'Confirm Resign?' : 'Resign'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
