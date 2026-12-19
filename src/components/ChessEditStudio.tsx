import {useEffect, useMemo, useRef, useState} from 'react';
import {Chess, type Move, type Square} from 'chess.js';
import {
  Clapperboard,
  Crosshair,
  Download,
  Film,
  Link2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {classifyGameMoves, formatEvalDisplay} from '../engine/chessEngine';
import type {AnalyzedMove, ChessSettings, EditFxPresetId} from '../types/chess';
import {playEditFxSound} from '../utils/editFxAudio';
import {playChessSound} from '../utils/sound';
import {InteractiveChessboard, type BoardSquareBadge, type EditFxOverlayState} from './InteractiveChessboard';

interface EditClipPreset {
  id: string;
  title: string;
  subtitle: string;
  defaultFx: Exclude<EditFxPresetId, 'off'>;
  pgn: string;
}

const BUILTIN_CLIPS: EditClipPreset[] = [
  {
    id: 'alien-gambit-clip',
    title: '6.Nxf7!! Alien Gambit',
    subtitle: 'Caro-Kann cosmic knight sacrifice & king hunt',
    defaultFx: 'fork-laser',
    pgn: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nf6 5. Ng5 h6 6. Nxf7 Kxf7 7. Bc4+ Ke8 8. Nf3 e6 9. O-O Bd6 10. Qe2',
  },
  {
    id: 'opera-game-clip',
    title: "Morphy's Opera House Mate",
    subtitle: '1858 Paris classic · 16.Qb8+!! Nxb8 17.Rd8#',
    defaultFx: 'skyfall',
    pgn: '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8#',
  },
  {
    id: 'fried-liver-clip',
    title: 'Fried Liver Target Lock',
    subtitle: 'Double target attack on f7, d5 King & Queen',
    defaultFx: 'hud-bracket',
    pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Nb4 9. Qe4 c6 10. a3 Na6 11. d4',
  },
];

const FX_PRESETS: Array<{
  id: Exclude<EditFxPresetId, 'off'>;
  label: string;
  desc: string;
}> = [
  {id: 'skyfall', label: 'Skyfall FX', desc: 'Darkened tension + crimson check/mate impact'},
  {id: 'fork-laser', label: 'Fork Laser FX', desc: 'Crimson target lasers from attacking piece'},
  {id: 'hud-bracket', label: 'HUD Bracket FX', desc: 'Corner target lock & live square coordinates'},
];

const TEMPLATES = [
  {id: 'aura', label: 'Aura', desc: 'Warm gold glow pulse on every critical move'},
  {id: 'scene3d', label: '3D Scene', desc: 'Angled tabletop depth tilt with dramatic perspective'},
  {id: 'drift', label: 'Drift', desc: 'Subtle cinematic drift across the board'},
  {id: 'skyfall', label: 'Skyfall', desc: 'High-contrast dark tension & crimson checkmate'},
] as const;

const VIRAL_FORMATS = [
  {id: 'just-move', label: 'Just the move'},
  {id: 'meme', label: 'Meme reaction'},
  {id: 'wrong-first', label: 'Wrong moves first'},
  {id: 'countdown', label: 'Can you find it? (5s)'},
  {id: 'spotlight', label: 'Spotlight'},
] as const;

const TEMPO_MS: Record<'1x' | '1.5x' | 'beat', number> = {
  '1x': 780,
  '1.5x': 520,
  beat: 390,
};

interface ChessEditStudioProps {
  settings: ChessSettings;
  customPgn?: string;
  customTitle?: string;
}

function detectForkedEnemySquares(fen: string, fromSq: string): string[] {
  try {
    const c = new Chess(fen);
    const piece = c.get(fromSq as Square);
    if (!piece) return [];

    // Flip turn to attacker if needed so chess.js generates attacks from `fromSq`
    const parts = fen.split(' ');
    if (parts[1] !== piece.color) {
      parts[1] = piece.color;
      parts[3] = '-';
    }
    const probe = new Chess(parts.join(' '), {skipValidation: true});
    const attacks = (probe.moves({square: fromSq as Square, verbose: true}) as Move[])
      .filter((m) => Boolean(m.captured))
      .map((m) => m.to);
    return Array.from(new Set(attacks)).slice(0, 3);
  } catch {
    return [];
  }
}

export function ChessEditStudio({
  settings,
  customPgn,
  customTitle = 'Current Analyzed Game',
}: ChessEditStudioProps) {
  const clips = useMemo(() => {
    if (!customPgn || !customPgn.trim()) return BUILTIN_CLIPS;
    return [
      {
        id: 'current-review-clip',
        title: customTitle,
        subtitle: 'Loaded directly from Game Review',
        defaultFx: 'skyfall' as const,
        pgn: customPgn,
      },
      ...BUILTIN_CLIPS,
    ];
  }, [customPgn, customTitle]);

  const [selectedClipId, setSelectedClipId] = useState(clips[0].id);
  const activeClip = clips.find((c) => c.id === selectedClipId) ?? clips[0];

  const [fxPreset, setFxPreset] = useState<Exclude<EditFxPresetId, 'off'>>(activeClip.defaultFx);
  const [template, setTemplate] = useState<(typeof TEMPLATES)[number]['id']>('aura');
  const [clipFormat, setClipFormat] = useState<(typeof VIRAL_FORMATS)[number]['id']>('just-move');
  const [countdownSec, setCountdownSec] = useState(5);
  const [shareToast, setShareToast] = useState('');
  const [tempo, setTempo] = useState<'1x' | '1.5x' | 'beat'>('beat');
  const [framing, setFraming] = useState<'vertical' | 'wide'>('vertical');
  const [editSfxEnabled, setEditSfxEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [ply, setPly] = useState(0);
  const seqRef = useRef(0);

  useEffect(() => {
    if (clipFormat !== 'countdown' || !playing) return;
    setCountdownSec(5);
    const id = window.setInterval(() => {
      setCountdownSec((s) => (s <= 1 ? 5 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [clipFormat, playing]);

  const exportClipImage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = framing === 'vertical' ? 540 : 800;
    canvas.height = framing === 'vertical' ? 760 : 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0A0C10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#D4A135';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
    ctx.fillStyle = '#D4A135';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('CHESSEON REPLAY STUDIO', 40, 62);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(activeClip.title, 40, 114);
    ctx.fillStyle = '#22C55E';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(captionBadge, 40, 160);
    ctx.fillStyle = '#9CA3AF';
    ctx.font = '16px monospace';
    ctx.fillText(`Template: ${template.toUpperCase()} · Format: ${clipFormat}`, 40, canvas.height - 54);
    const a = document.createElement('a');
    a.download = `chesseon-${activeClip.id}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    setShareToast('PNG saved!');
    window.setTimeout(() => setShareToast(''), 1800);
  };

  const copyReviewLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?clip=${encodeURIComponent(activeClip.id)}&ply=${ply}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setShareToast('Review link copied!');
    window.setTimeout(() => setShareToast(''), 1800);
  };

  const review = useMemo(() => classifyGameMoves(activeClip.pgn), [activeClip.pgn]);
  const moves: AnalyzedMove[] = review.moves;

  useEffect(() => {
    setPly(0);
    setPlaying(false);
    setFxPreset(activeClip.defaultFx);
  }, [activeClip]);

  // Playback loop
  useEffect(() => {
    if (!playing || moves.length === 0) return;
    if (ply >= moves.length) {
      setPlaying(false);
      return;
    }

    const active = moves[ply];
    const isMajor =
      active?.classification === 'brilliant' ||
      active?.classification === 'blunder' ||
      active?.san.includes('#');

    // Slight dramatic freeze-hold on brilliant sacrifices / checkmates
    const baseMs = TEMPO_MS[tempo];
    const delayMs = isMajor ? Math.round(baseMs * 1.45) : baseMs;

    const timer = window.setTimeout(() => {
      setPly((p) => Math.min(moves.length, p + 1));
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [moves, playing, ply, tempo]);

  const currentMove = ply > 0 ? moves[ply - 1] : null;
  const currentFen = currentMove ? currentMove.fenAfter : review.startingFen ?? new Chess().fen();
  const isMate = Boolean(currentMove?.san.includes('#'));
  const isCheck = Boolean(currentMove?.san.includes('+') || isMate);

  const targetSquares = useMemo(() => {
    if (!currentMove) return [];
    const targets = detectForkedEnemySquares(currentFen, currentMove.to);
    if (isCheck) {
      try {
        const c = new Chess(currentFen);
        const enemyK = c.findPiece({type: 'k', color: c.turn()})[0];
        if (enemyK && !targets.includes(enemyK)) {
          targets.unshift(enemyK);
        }
      } catch {
        // ignore
      }
    }
    return targets.slice(0, 3);
  }, [currentFen, currentMove, isCheck]);

  // Audio cue per ply transition
  useEffect(() => {
    if (!currentMove) return;
    seqRef.current += 1;
    playChessSound(
      currentMove.san.includes('#')
        ? 'gameEnd'
        : currentMove.san.includes('+')
          ? 'check'
          : currentMove.san.includes('x')
            ? 'capture'
            : 'move',
      {...settings, soundEnabled: settings.soundEnabled},
    );

    if (editSfxEnabled && settings.soundEnabled) {
      if (isMate) {
        playEditFxSound('mate', settings.soundVolume);
      } else if (currentMove.classification === 'brilliant') {
        playEditFxSound('brilliant', settings.soundVolume);
      } else if (currentMove.classification === 'blunder') {
        playEditFxSound('blunder', settings.soundVolume);
      } else if (targetSquares.length >= 2 || (fxPreset === 'fork-laser' && targetSquares.length > 0)) {
        playEditFxSound('laser', settings.soundVolume);
      } else if (fxPreset === 'hud-bracket' && currentMove.san.includes('x')) {
        playEditFxSound('hud', settings.soundVolume);
      }
    }
  }, [currentMove, editSfxEnabled, fxPreset, isMate, settings, targetSquares.length]);

  const moveBadges = useMemo(() => {
    if (!currentMove) return {};
    const out: Record<string, BoardSquareBadge> = {
      [currentMove.to]: currentMove.classification,
    };
    return out;
  }, [currentMove]);

  const editFxState: EditFxOverlayState | null = useMemo(() => {
    if (!currentMove) return null;
    return {
      preset: fxPreset,
      focusSq: currentMove.to,
      beamFrom: currentMove.to,
      targetSqs: targetSquares,
      classification: currentMove.classification,
      evalText: formatEvalDisplay(currentMove.evalAfterCp),
      isMate,
      seq: ply,
    };
  }, [currentMove, fxPreset, isMate, ply, targetSquares]);

  const captionBadge = useMemo(() => {
    if (!currentMove) return 'READY TO RECORD';
    if (isMate) return 'CHECKMATE · FINALE';
    if (currentMove.classification === 'brilliant') return `BRILLIANT SACRIFICE · ${currentMove.san}!!`;
    if (currentMove.classification === 'blunder') return `CRITICAL BLUNDER · ${currentMove.san}??`;
    if (targetSquares.length >= 2) return `MULTI-TARGET FORK · ${currentMove.san}`;
    if (isCheck) return `KING CHECK · ${currentMove.san}`;
    return `MOVE ${currentMove.moveNumber}${currentMove.color === 'w' ? '.' : '...'} ${currentMove.san}`;
  }, [currentMove, isCheck, isMate, targetSquares.length]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Center Stage: Vertical or Theater Edit Canvas */}
      <div className="lg:col-span-7 flex flex-col items-center gap-3">
        <div
          className={`w-full transition-all duration-300 rounded-2xl border border-[#D4A135]/40 bg-[#0A0C10] p-4 sm:p-5 shadow-[0_18px_48px_rgba(0,0,0,0.6)] flex flex-col items-center gap-3 ${
            framing === 'vertical' ? 'max-w-[430px]' : 'max-w-[600px]'
          }`}
        >
          {/* Edit Stage Top Caption Bar */}
          <div className="w-full flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-bold text-[#F0C95E] truncate">{captionBadge}</span>
            <span className="font-mono tabular-nums text-[#A7AFBD] shrink-0">
              {ply} / {moves.length}
            </span>
          </div>

          {/* Interactive Board Stage with Active FX Overlay + Template Motion */}
          <div
            className={`relative w-full flex justify-center transition-all duration-500 ${
              template === 'aura'
                ? 'rounded-xl p-1 shadow-[0_0_32px_rgba(212,161,53,0.28)]'
                : template === 'scene3d'
                  ? '[transform:perspective(900px)_rotateX(12deg)]'
                  : template === 'drift'
                    ? 'translate-y-[-2px] scale-[1.01]'
                    : ''
            }`}
          >
            <InteractiveChessboard
              fen={currentFen}
              settings={{...settings, liveEvalBar: framing === 'wide'}}
              lastMove={currentMove ? {from: currentMove.from, to: currentMove.to} : null}
              moveBadges={moveBadges}
              editFx={editFxState}
              evalCp={currentMove?.evalAfterCp ?? 0}
              interactive={false}
              maxWidthClass={framing === 'vertical' ? 'max-w-[380px]' : 'max-w-[540px]'}
            />
            {clipFormat === 'spotlight' && (
              <div className="pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(circle_at_center,transparent_38%,rgba(0,0,0,0.68)_100%)]" />
            )}
            {clipFormat === 'countdown' && (
              <div className="pointer-events-none absolute top-3 right-3 rounded-xl bg-[#0D1117]/90 border border-[#D4A135] px-3 py-1.5 font-mono text-lg font-black text-[#F0C95E] tabular-nums">
                Find it · {countdownSec}s
              </div>
            )}
            {clipFormat === 'meme' && currentMove && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-[#0D1117]/90 border border-[#22C55E]/60 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#86EFAC] whitespace-nowrap">
                {isMate ? 'BOOM · CHECKMATE!' : currentMove.classification === 'brilliant' ? 'OH NO MY PIECE... WAIT!' : 'WAIT FOR IT...'}
              </div>
            )}
            {clipFormat === 'wrong-first' && currentMove && (
              <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-red-600/90 px-2.5 py-1 text-[11px] font-black text-white">
                ✕ Don’t miss {currentMove.bestMoveSan || currentMove.san}!
              </div>
            )}
          </div>

          {/* Bottom Timeline Scrubber */}
          <div className="w-full space-y-2 pt-1">
            <input
              type="range"
              min={0}
              max={Math.max(1, moves.length)}
              value={ply}
              onChange={(e) => {
                setPlaying(false);
                setPly(Number(e.target.value));
              }}
              aria-label="Edit timeline ply"
              className="w-full accent-[#D4A135] cursor-pointer"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPly(0);
                  }}
                  className="p-2 rounded-lg bg-[#171A21] hover:bg-[#232834] text-[#E6EAF2] cursor-pointer"
                  aria-label="Jump to start"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (ply >= moves.length) setPly(0);
                    setPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4A135] hover:bg-[#E0B146] text-[#111318] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                  {playing ? 'Pause Edit' : 'Play Edit'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPly((p) => Math.min(moves.length, p + 1));
                  }}
                  className="p-2 rounded-lg bg-[#171A21] hover:bg-[#232834] text-[#E6EAF2] cursor-pointer"
                  aria-label="Step forward"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPly(0);
                  setPlaying(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#171A21] hover:bg-[#232834] border border-[#2A303D] text-xs font-semibold text-[#C9D1D9] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay From 0
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Controls: FX Style, Framing, Tempo & Clips */}
      <div className="lg:col-span-5 bg-[#12141A] border border-[#252A34] rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-[#222732] pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F7FA] flex items-center gap-2">
              <Clapperboard className="w-5 h-5 text-[#D4A135]" />
              Chess Edit Studio
            </h2>
            <p className="text-xs text-[#9BA3B0]">
              Kinetic camera-style chess edits with laser forks, HUD target locks & impact beats.
            </p>
          </div>
        </div>

        {/* FX Preset Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#C9D1D9]">Edit FX Style</div>
          <div className="grid grid-cols-1 gap-2">
            {FX_PRESETS.map((p) => {
              const active = fxPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setFxPreset(p.id)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#211C11] border-[#D4A135] text-[#F5F7FA]'
                      : 'bg-[#0C0E13] border-[#222732] text-[#A7AFBD] hover:border-[#3A4252]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs flex items-center gap-1.5">
                      {p.id === 'skyfall' && <Sparkles className="w-3.5 h-3.5 text-[#F0C95E]" />}
                      {p.id === 'fork-laser' && <Zap className="w-3.5 h-3.5 text-[#EF4444]" />}
                      {p.id === 'hud-bracket' && <Crosshair className="w-3.5 h-3.5 text-[#60A5FA]" />}
                      {p.label}
                    </span>
                    {active && <span className="text-[10px] font-mono text-[#F0C95E]">ACTIVE</span>}
                  </div>
                  <p className="text-[11px] text-[#8B949E] mt-1">{p.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tempo & Aspect Ratio Controls */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#C9D1D9]">Beat Tempo</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0E13] border border-[#222732]">
              {(
                [
                  {id: '1x', label: '1x'},
                  {id: '1.5x', label: '1.5x'},
                  {id: 'beat', label: 'Beat Drop'},
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTempo(t.id)}
                  className={`flex-1 py-1.5 px-2 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    tempo === t.id
                      ? 'bg-[#D4A135] text-[#111318]'
                      : 'text-[#9BA3B0] hover:text-[#F5F7FA]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#C9D1D9]">Edit Framing</span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0C0E13] border border-[#222732]">
              <button
                type="button"
                onClick={() => setFraming('vertical')}
                className={`flex-1 py-1.5 px-2 rounded text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                  framing === 'vertical'
                    ? 'bg-[#D4A135] text-[#111318]'
                    : 'text-[#9BA3B0] hover:text-[#F5F7FA]'
                }`}
              >
                <Smartphone className="w-3 h-3" />
                9:16
              </button>
              <button
                type="button"
                onClick={() => setFraming('wide')}
                className={`flex-1 py-1.5 px-2 rounded text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                  framing === 'wide'
                    ? 'bg-[#D4A135] text-[#111318]'
                    : 'text-[#9BA3B0] hover:text-[#F5F7FA]'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
                Wide
              </button>
            </div>
          </div>
        </div>

        {/* Synth Impact Audio Toggle */}
        <button
          type="button"
          onClick={() => setEditSfxEnabled((v) => !v)}
          className="w-full py-2 px-3 rounded-lg bg-[#0C0E13] border border-[#222732] hover:border-[#3A4252] flex items-center justify-between text-xs cursor-pointer"
        >
          <span className="flex items-center gap-2 text-[#C9D1D9] font-semibold">
            {editSfxEnabled ? (
              <Volume2 className="w-4 h-4 text-[#D4A135]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#8B949E]" />
            )}
            Beat & Impact Sound FX
          </span>
          <span className="font-mono text-[11px] text-[#F0C95E]">
            {editSfxEnabled ? 'ON' : 'MUTED'}
          </span>
        </button>

        {/* Video Templates */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#C9D1D9]">Game Video Template</div>
          <div className="grid grid-cols-2 gap-1.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setTemplate(tpl.id);
                  if (tpl.id === 'skyfall') setFxPreset('skyfall');
                }}
                className={`px-2.5 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer ${
                  template === tpl.id
                    ? 'border-[#D4A135] bg-[#D4A135]/15 text-[#F0C95E]'
                    : 'border-[#222732] bg-[#0C0E13] text-[#9BA3B0] hover:text-white'
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5 Smart-Move Viral Clip Formats */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#C9D1D9]">Smart-Move Clip Format</div>
          <div className="flex flex-wrap gap-1.5">
            {VIRAL_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setClipFormat(fmt.id)}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                  clipFormat === fmt.id
                    ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#86EFAC]'
                    : 'border-[#222732] bg-[#0C0E13] text-[#9BA3B0] hover:text-white'
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Export & Share */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={exportClipImage}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#D4A135] text-[#0D1117] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Share As Image
          </button>
          <button
            type="button"
            onClick={copyReviewLink}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#2A323D] bg-[#0C0E13] hover:border-[#D4A135]/50 text-[#F5F7FA] text-xs font-semibold cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            Share Review Link
          </button>
        </div>
        {shareToast && <div className="text-center text-xs font-bold text-[#22C55E]">{shareToast}</div>}

        {/* Built-in Viral Edit Clips */}
        <div className="space-y-2 pt-2 border-t border-[#222732]">
          <div className="text-xs font-semibold text-[#C9D1D9] flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#D4A135]" />
            Featured Edit Games
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {clips.map((clip) => (
              <button
                key={clip.id}
                type="button"
                onClick={() => setSelectedClipId(clip.id)}
                className={`w-full p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  selectedClipId === clip.id
                    ? 'bg-[#1B222D] border-[#D4A135]'
                    : 'bg-[#0C0E13] border-[#222732] hover:border-[#3A4252]'
                }`}
              >
                <div className="text-xs font-bold text-[#F5F7FA]">{clip.title}</div>
                <div className="text-[11px] text-[#8B949E] mt-0.5">{clip.subtitle}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
