import type {ChessSettings} from '../types/chess';

export type SoundKind =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'illegal'
  | 'correct'
  | 'wrong'
  | 'gameStart'
  | 'gameEnd'
  | 'lowTime';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playChessSound(
  kind: SoundKind,
  settings?: Pick<ChessSettings, 'soundEnabled' | 'soundVolume'>,
): void {
  if (settings && (!settings.soundEnabled || settings.soundVolume <= 0)) return;
  const vol = settings ? settings.soundVolume : 0.7;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    delay = 0,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + delay + duration);
    }
    gain.gain.setValueAtTime(0.001, now + delay);
    gain.gain.linearRampToValueAtTime(peak * vol, now + delay + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.01);
  };

  switch (kind) {
    case 'move':
      tone(280, 120, 0.07, 'sine', 0.22);
      break;
    case 'capture':
      tone(190, 75, 0.09, 'triangle', 0.32);
      tone(420, 180, 0.05, 'sine', 0.14);
      break;
    case 'castle':
      tone(270, 125, 0.06, 'sine', 0.2, 0);
      tone(300, 130, 0.07, 'sine', 0.2, 0.09);
      break;
    case 'check':
      tone(580, 340, 0.13, 'triangle', 0.28);
      break;
    case 'promote':
      tone(440, 880, 0.14, 'sine', 0.22);
      break;
    case 'illegal':
      tone(150, 110, 0.11, 'sawtooth', 0.12);
      break;
    case 'correct':
      tone(523.25, 523.25, 0.12, 'sine', 0.18, 0);
      tone(659.25, 659.25, 0.18, 'sine', 0.2, 0.07);
      break;
    case 'wrong':
      tone(210, 145, 0.22, 'triangle', 0.22);
      break;
    case 'gameStart':
      tone(392, 392, 0.1, 'sine', 0.16, 0);
      tone(523.25, 523.25, 0.18, 'sine', 0.18, 0.08);
      break;
    case 'gameEnd':
      tone(523.25, 523.25, 0.14, 'sine', 0.18, 0);
      tone(659.25, 659.25, 0.14, 'sine', 0.18, 0.09);
      tone(783.99, 783.99, 0.28, 'sine', 0.2, 0.18);
      break;
    case 'lowTime':
      tone(740, 740, 0.06, 'sine', 0.12);
      break;
  }
}
