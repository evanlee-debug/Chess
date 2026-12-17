let fxCtx: AudioContext | null = null;

function getFxContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!fxCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctor) return null;
    fxCtx = new Ctor();
  }
  if (fxCtx.state === 'suspended') {
    void fxCtx.resume().catch(() => {});
  }
  return fxCtx;
}

export type EditFxSoundKind = 'laser' | 'brilliant' | 'blunder' | 'mate' | 'hud' | 'capture';

export function playEditFxSound(kind: EditFxSoundKind, volume = 0.7): void {
  const ctx = getFxContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const master = Math.max(0.05, Math.min(1, volume)) * 0.28;

  if (kind === 'brilliant' || kind === 'mate') {
    // Sub bass impact drop + crisp shimmer triad
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(128, now);
    subOsc.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    subGain.gain.setValueAtTime(master * 1.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    subOsc.connect(subGain).connect(ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.4);

    const freqs = kind === 'mate' ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77, 1318.5];
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      gain.gain.setValueAtTime(master * 0.45, now + i * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36 + i * 0.04);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.42 + i * 0.04);
    });
    return;
  }

  if (kind === 'laser') {
    // Crimson laser beam sweep
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.18);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    gain.gain.setValueAtTime(master * 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
    return;
  }

  if (kind === 'hud') {
    // Target reticle mechanical chirp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.setValueAtTime(2250, now + 0.03);
    gain.gain.setValueAtTime(master * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
    return;
  }

  if (kind === 'blunder') {
    // Heavy dramatic bass thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(102, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
    gain.gain.setValueAtTime(master * 1.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
    return;
  }

  // Sharp punch capture
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);
  gain.gain.setValueAtTime(master * 0.9, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}
