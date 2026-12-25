import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess} from 'chess.js';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {AnalyzedMove, BoardArrow, ChessSettings} from '../types/chess';
import {
  getAuthBearerHeaders,
  type AiEntitlementState,
} from '../services/subscriptionService';
import {getMentorMascot} from '../utils/mentorMascot';
import {InteractiveChessboard} from './InteractiveChessboard';

export interface AiReviewEpisode {
  ply: number;
  headline: string;
  whatWentWrong: string;
  whyBetterWorks: string;
  mentorLine: string;
  tommyLine: string;
}

export interface MistakeBundle {
  move: AnalyzedMove;
  fenBefore: string;
  pvSan: string[];
  bestArrows: BoardArrow[];
}

export interface WrongMovesVideoModalProps {
  open: boolean;
  settings: ChessSettings;
  mistakes: MistakeBundle[];
  aiSummary: string;
  aiEpisodes: Record<number, AiReviewEpisode>;
  entitlement: AiEntitlementState;
  userEmail: string | null;
  onQuotaUpdate: (quota?: Partial<AiEntitlementState>) => void;
  onOpenAdReward?: () => void;
  onClose: () => void;
}

function buildFallbackEpisode(bundle: MistakeBundle, mentorName: string): AiReviewEpisode {
  const m = bundle.move;
  const moveLabel = `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}`;
  return {
    ply: m.ply,
    headline: `Move ${moveLabel} Slipped`,
    whatWentWrong: `Playing ${m.san} gave up about ${Math.round(m.cpLoss)} centipawns (${m.classification}).`,
    whyBetterWorks: `${m.bestMoveSan} keeps your pieces safer and avoids giving away control.`,
    mentorLine: `Look right here, Tommy. On move ${m.moveNumber}, ${m.san} left an opening. If you try ${m.bestMoveSan} instead, your position stays strong!`,
    tommyLine: `Whoa, I see it now, ${mentorName}! ${m.bestMoveSan} looks way safer!`,
  };
}

function extractBestArrows(fenBefore: string, pvSan: string[], fallbackBestSan: string): BoardArrow[] {
  const arrows: BoardArrow[] = [];
  try {
    const probe = new Chess(fenBefore);
    const seq = pvSan.length > 0 ? pvSan.slice(0, 2) : fallbackBestSan ? [fallbackBestSan] : [];
    for (let i = 0; i < seq.length; i++) {
      const moved = probe.move(seq[i]);
      if (!moved) break;
      arrows.push({
        from: moved.from,
        to: moved.to,
        color: i === 0 ? 'green' : 'yellow',
      });
    }
  } catch {
    // ignore invalid SAN
  }
  return arrows;
}

export function WrongMovesVideoModal({
  open,
  settings,
  mistakes,
  aiSummary,
  aiEpisodes,
  entitlement,
  userEmail,
  onQuotaUpdate,
  onOpenAdReward,
  onClose,
}: WrongMovesVideoModalProps) {
  const isPremium = true;
  const mascot = useMemo(() => getMentorMascot(settings.religion), [settings.religion]);
  const [teaserMode, setTeaserMode] = useState(false);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [tilt3d, setTilt3d] = useState(true);
  const [boardPhase, setBoardPhase] = useState<'before' | 'after'>('before');
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'ai' | 'device' | 'muted'>('idle');
  const [activeSpeaker, setActiveSpeaker] = useState<'mentor' | 'tommy' | null>(null);
  const [audioProgress, setAudioProgress] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  const playSessionRef = useRef(0);

  const stopAudio = useCallback(() => {
    playSessionRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (phaseTimerRef.current) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore speech synthesis errors
    }
    setActiveSpeaker(null);
    setAudioProgress(0);
  }, []);

  useEffect(() => {
    if (!open) {
      stopAudio();
      setPlaying(false);
      setTeaserMode(false);
      setChapterIdx(0);
    }
    return () => stopAudio();
  }, [open, stopAudio]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const unlockedAccess = isPremium || teaserMode || entitlement.bonusVideoTeasers > 0;
  const visibleMistakes = useMemo(
    () =>
      isPremium
        ? mistakes
        : mistakes.slice(0, Math.min(mistakes.length, 1 + entitlement.bonusVideoTeasers)),
    [entitlement.bonusVideoTeasers, isPremium, mistakes],
  );
  const currentBundle = visibleMistakes[chapterIdx] ?? visibleMistakes[0] ?? null;

  const currentEpisode = useMemo(() => {
    if (!currentBundle) return null;
    return (
      aiEpisodes[currentBundle.move.ply] ??
      buildFallbackEpisode(currentBundle, mascot.mentorName)
    );
  }, [aiEpisodes, currentBundle, mascot.mentorName]);

  const boardArrows: BoardArrow[] = useMemo(() => {
    if (!currentBundle) return [];
    const list: BoardArrow[] = [
      {
        from: currentBundle.move.from,
        to: currentBundle.move.to,
        color: 'red',
      },
    ];
    const best =
      currentBundle.bestArrows.length > 0
        ? currentBundle.bestArrows
        : extractBestArrows(
            currentBundle.fenBefore,
            currentBundle.pvSan,
            currentBundle.move.bestMoveSan,
          );
    if (boardPhase === 'before') {
      list.push(...best);
    }
    return list;
  }, [boardPhase, currentBundle]);

  const activeSceneImg = useMemo(() => {
    if (!currentBundle) return mascot.introImage;
    if (activeSpeaker === 'tommy') return mascot.ahaImage;
    if (boardPhase === 'after') return mascot.pointImage;
    return chapterIdx === 0 ? mascot.introImage : mascot.pointImage;
  }, [activeSpeaker, boardPhase, chapterIdx, currentBundle, mascot]);

  const playChapter = useCallback(
    async (idx: number) => {
      const bundle = visibleMistakes[idx];
      if (!bundle) return;
      stopAudio();
      const mySession = playSessionRef.current;
      const ep = aiEpisodes[bundle.move.ply] ?? buildFallbackEpisode(bundle, mascot.mentorName);

      setPlaying(true);
      setBoardPhase('after');
      setActiveSpeaker('mentor');
      setAudioProgress(10);

      // Flip board from showing the wrong move (red arrow) to showing the best line (green arrows) mid-scene
      phaseTimerRef.current = window.setTimeout(() => {
        if (playSessionRef.current === mySession) {
          setBoardPhase('before');
        }
      }, 2400);

      const advanceNext = () => {
        if (playSessionRef.current !== mySession) return;
        setActiveSpeaker(null);
        setAudioProgress(100);
        if (idx + 1 < visibleMistakes.length) {
          setChapterIdx(idx + 1);
          fallbackTimerRef.current = window.setTimeout(() => {
            if (playSessionRef.current === mySession) {
              void playChapter(idx + 1);
            }
          }, 650);
        } else {
          setPlaying(false);
        }
      };

      if (!voiceOn) {
        setAudioStatus('muted');
        fallbackTimerRef.current = window.setTimeout(() => {
          if (playSessionRef.current !== mySession) return;
          setActiveSpeaker('tommy');
          setAudioProgress(68);
          fallbackTimerRef.current = window.setTimeout(advanceNext, 2800);
        }, 3600);
        return;
      }

      setAudioStatus('loading');
      try {
        const authHeaders = await getAuthBearerHeaders();
        const resp = await fetch('/api/ai/review-tts', {
          method: 'POST',
          headers: {'Content-Type': 'application/json', ...authHeaders},
          body: JSON.stringify({
            mentorName: mascot.mentorName,
            mentorVoice: mascot.ttsVoice,
            mentorStyle: mascot.ttsStyle,
            mentorLine: ep.mentorLine,
            tommyLine: ep.tommyLine,
            teaser: !isPremium && teaserMode,
          }),
        });
        if (playSessionRef.current !== mySession) return;

        if (resp.ok) {
          const data = (await resp.json()) as {
            audioBase64?: string;
            mimeType?: string;
            fallback?: string;
            quota?: Partial<AiEntitlementState>;
          };
          if (data.quota) onQuotaUpdate(data.quota);
          if (data.audioBase64) {
            const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
            const audio = new Audio(url);
            audioRef.current = audio;
            setAudioStatus('ai');

            audio.ontimeupdate = () => {
              if (playSessionRef.current !== mySession || !audio.duration) return;
              const ratio = audio.currentTime / audio.duration;
              setAudioProgress(Math.min(99, Math.round(ratio * 100)));
              if (ratio > 0.65) {
                setActiveSpeaker('tommy');
                setBoardPhase('before');
              } else {
                setActiveSpeaker('mentor');
              }
            };
            audio.onended = () => advanceNext();
            audio.onerror = () => advanceNext();
            await audio.play();
            return;
          }
        }
      } catch {
        // Fall through cleanly to browser speech synthesis
      }

      if (playSessionRef.current !== mySession) return;
      setAudioStatus('device');
      try {
        const synth = window.speechSynthesis;
        if (!synth) {
          fallbackTimerRef.current = window.setTimeout(advanceNext, 5000);
          return;
        }
        synth.cancel();
        const u1 = new SpeechSynthesisUtterance(ep.mentorLine);
        u1.rate = 0.96;
        u1.pitch = 0.92;
        u1.onstart = () => {
          if (playSessionRef.current === mySession) {
            setActiveSpeaker('mentor');
            setAudioProgress(22);
          }
        };
        const u2 = new SpeechSynthesisUtterance(ep.tommyLine);
        u2.rate = 1.06;
        u2.pitch = 1.24;
        u2.onstart = () => {
          if (playSessionRef.current === mySession) {
            setActiveSpeaker('tommy');
            setBoardPhase('before');
            setAudioProgress(72);
          }
        };
        u2.onend = () => advanceNext();
        u2.onerror = () => advanceNext();
        synth.speak(u1);
        synth.speak(u2);
      } catch {
        fallbackTimerRef.current = window.setTimeout(advanceNext, 4500);
      }
    },
    [aiEpisodes, isPremium, mascot, onQuotaUpdate, stopAudio, teaserMode, visibleMistakes, voiceOn],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-3 sm:p-6 animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label={`${mascot.mentorName} and Tommy 3D Move Review`}
      onClick={() => {
        stopAudio();
        onClose();
      }}
    >
      <div
        className="w-full max-w-6xl max-h-[94dvh] overflow-y-auto rounded-2xl border border-[#D4A135]/45 bg-[#0E131C] shadow-[0_28px_80px_rgba(0,0,0,0.72)] animate-modal-in flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Theater Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[#243042] bg-[#131A26]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-5 h-5 text-[#4ADE80] shrink-0" />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-display font-bold text-white truncate">
                {mascot.mentorName} & Tommy — 3D Move-by-Move Review
              </div>
              <div className="text-[11px] text-[#9BA6B2] truncate">
                {mascot.settingLabel} · {mistakes.length} mistake{mistakes.length === 1 ? '' : 's'} queued
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onClose();
              }}
              aria-label="Close video player"
              className="w-9 h-9 rounded-lg bg-[#21262D] hover:bg-[#30363D] border border-[#30363D] flex items-center justify-center text-[#EEF2F6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {visibleMistakes.length === 0 || !currentBundle || !currentEpisode ? (
          <div className="p-10 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-[#FACC15] mx-auto" />
            <h3 className="font-display text-xl font-bold text-white">No Mistakes to Review!</h3>
            <p className="text-sm text-[#9BA6B2]">
              {mascot.mentorName} and Tommy couldn&apos;t find any blunders or mistakes in this game. Play another game or load a PGN to watch a review!
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-5">
            {aiSummary && (
              <div className="px-4 py-2.5 rounded-xl bg-[#162032] border border-[#2B3D57] text-xs text-[#E2E8F0]">
                <strong className="text-[#FACC15] mr-1.5">{mascot.mentorName}:</strong>
                {aiSummary}
              </div>
            )}

            {/* Split Cinema Stage */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              {/* Left: 3D CGI Story Frame */}
              <div className="lg:col-span-6 space-y-3">
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border border-[#30405A] bg-[#0A0E16] shadow-2xl">
                  <img
                    src={activeSceneImg}
                    alt={`${mascot.mentorName} and Tommy reviewing move ${currentBundle.move.moveNumber}`}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover object-center ${playing ? 'animate-cinema-pan' : ''}`}
                  />
                  <div className="absolute inset-0 eon-showcase-scrim" aria-hidden="true" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur text-[#FACC15] font-bold">
                      Scene {chapterIdx + 1}/{visibleMistakes.length} · Move {currentBundle.move.moveNumber}
                      {currentBundle.move.color === 'w' ? '.' : '...'} {currentBundle.move.san}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur text-[#E2E8F0]">
                      {audioStatus === 'ai'
                        ? 'AI Dual Voice'
                        : audioStatus === 'loading'
                          ? 'Generating Voice…'
                          : audioStatus === 'device'
                            ? 'Device Voice'
                            : audioStatus === 'muted'
                              ? 'Captions Only'
                              : 'Ready'}
                    </span>
                  </div>

                  {/* Active Speaking Caption Overlay */}
                  <div className="absolute bottom-3 left-3 right-3 space-y-1.5">
                    <div className="font-display text-base sm:text-lg font-bold text-white drop-shadow">
                      {currentEpisode.headline}
                    </div>
                    {activeSpeaker && (
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-[#FACC15]">
                        <span>
                          {activeSpeaker === 'mentor' ? mascot.mentorName : 'Tommy'} speaking
                        </span>
                        <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                          <span className="w-1 h-full bg-[#FACC15] rounded-sm animate-voice-bar" />
                          <span
                            className="w-1 h-full bg-[#FACC15] rounded-sm animate-voice-bar"
                            style={{animationDelay: '160ms'}}
                          />
                          <span
                            className="w-1 h-full bg-[#FACC15] rounded-sm animate-voice-bar"
                            style={{animationDelay: '320ms'}}
                          />
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dual-Speaker Dialogue Script Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div
                    className={`p-3 rounded-xl border transition-colors ${
                      activeSpeaker === 'mentor'
                        ? 'bg-[#2A2210] border-[#FACC15] text-[#FEF3C7]'
                        : 'bg-[#141B27] border-[#263245] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-[#FACC15] mb-1">
                      {mascot.mentorName}
                    </div>
                    <p className="leading-relaxed">“{currentEpisode.mentorLine}”</p>
                  </div>
                  <div
                    className={`p-3 rounded-xl border transition-colors ${
                      activeSpeaker === 'tommy'
                        ? 'bg-[#10253A] border-[#38BDF8] text-[#E0F2FE]'
                        : 'bg-[#141B27] border-[#263245] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-[#38BDF8] mb-1">Tommy</div>
                    <p className="leading-relaxed">“{currentEpisode.tommyLine}”</p>
                  </div>
                </div>
              </div>

              {/* Right: Live 3D-Tilted Drawn-Line Board */}
              <div className="lg:col-span-6 flex flex-col items-center gap-3">
                <div className="w-full max-w-[420px] flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBoardPhase('after')}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        boardPhase === 'after'
                          ? 'bg-[#7F1D1D] text-[#FEE2E2]'
                          : 'bg-[#1B2433] text-[#9BA6B2] hover:text-white'
                      }`}
                    >
                      Wrong Move ({currentBundle.move.san})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardPhase('before')}
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        boardPhase === 'before'
                          ? 'bg-[#065F46] text-[#DCFCE7]'
                          : 'bg-[#1B2433] text-[#9BA6B2] hover:text-white'
                      }`}
                    >
                      Better ({currentBundle.move.bestMoveSan})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTilt3d((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1B2433] border border-[#2C3A50] text-[#E2E8F0] font-semibold cursor-pointer"
                  >
                    <Box className="w-3 h-3 text-[#FACC15]" />
                    {tilt3d ? '3D Tilt' : 'Flat'}
                  </button>
                </div>

                <div className={`w-full max-w-[410px] py-2 ${tilt3d ? 'px-3' : ''}`}>
                  <div className={`rounded-xl overflow-hidden ${tilt3d ? 'eon-board-3d' : 'eon-board-flat'}`}>
                    <InteractiveChessboard
                      fen={
                        boardPhase === 'after'
                          ? currentBundle.move.fenAfter
                          : currentBundle.fenBefore
                      }
                      settings={{...settings, liveEvalBar: false, handDrawHintLines: false}}
                      interactive={false}
                      lastMove={{from: currentBundle.move.from, to: currentBundle.move.to}}
                      extraArrows={boardArrows}
                      moveBadges={{
                        [currentBundle.move.to]: currentBundle.move.classification,
                      }}
                    />
                  </div>
                </div>

                <div className="w-full max-w-[420px] grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#241315] border border-[#7F1D1D]/50 text-[#FECACA]">
                    <div className="font-bold mb-0.5">Red Arrow · Wrong Move</div>
                    <div>{currentEpisode.whatWentWrong}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0F271E] border border-[#10B981]/50 text-[#BBF7D0]">
                    <div className="font-bold mb-0.5">Green Arrow · Better Line</div>
                    <div>{currentEpisode.whyBetterWorks}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Video Transport & Chapter Scrubber */}
            <div className="rounded-xl bg-[#141C29] border border-[#263245] p-3.5 space-y-3">
              <div className="w-full h-1.5 rounded-full bg-[#0A0F18] overflow-hidden">
                <div
                  className="h-full bg-[#FACC15] transition-all duration-200"
                  style={{width: `${audioProgress}%`}}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={chapterIdx === 0}
                    onClick={() => {
                      const next = Math.max(0, chapterIdx - 1);
                      setChapterIdx(next);
                      if (playing) void playChapter(next);
                      else stopAudio();
                    }}
                    className="w-10 h-10 rounded-xl bg-[#212B3B] hover:bg-[#2C3A50] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    aria-label="Previous mistake"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (playing) {
                        stopAudio();
                        setPlaying(false);
                      } else {
                        void playChapter(chapterIdx);
                      }
                    }}
                    className="min-h-[42px] px-5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#052E16] text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                  >
                    {playing ? (
                      <>
                        <Pause className="w-4 h-4" />
                        Pause Video
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4" />
                        {audioProgress > 0 && audioProgress < 100 ? 'Play Scene' : 'Play Review Video'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={chapterIdx + 1 >= visibleMistakes.length}
                    onClick={() => {
                      const next = Math.min(visibleMistakes.length - 1, chapterIdx + 1);
                      setChapterIdx(next);
                      if (playing) void playChapter(next);
                      else stopAudio();
                    }}
                    className="w-10 h-10 rounded-xl bg-[#212B3B] hover:bg-[#2C3A50] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    aria-label="Next mistake"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChapterIdx(0);
                      void playChapter(0);
                    }}
                    className="w-10 h-10 rounded-xl bg-[#212B3B] hover:bg-[#2C3A50] flex items-center justify-center cursor-pointer"
                    aria-label="Replay from start"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVoiceOn((v) => !v)}
                    className="px-3 py-2 rounded-xl bg-[#212B3B] hover:bg-[#2C3A50] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {voiceOn ? (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-[#4ADE80]" />
                        Voice On
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-[#F87171]" />
                        Muted
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Clickable Chapter Timeline */}
              {visibleMistakes.length > 1 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {visibleMistakes.map((item, i) => (
                    <button
                      key={item.move.ply}
                      type="button"
                      onClick={() => {
                        setChapterIdx(i);
                        if (playing) void playChapter(i);
                        else stopAudio();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer ${
                        i === chapterIdx
                          ? 'bg-[#D4A135] text-[#11151C]'
                          : 'bg-[#0E141E] text-[#9BA6B2] hover:text-white border border-[#243042]'
                      }`}
                    >
                      {item.move.moveNumber}
                      {item.move.color === 'w' ? '.' : '...'}
                      {item.move.san}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
