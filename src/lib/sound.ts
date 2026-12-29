// Lightweight Web Audio API sound effects & built-in lounge music synthesizer
const STORAGE_KEY = 'tafran_sfx_enabled';

let audioCtx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    audioCtx = new AudioCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.06, delay = 0) {
  if (!isSfxEnabled()) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  tap: () => playTone(520, 0.06, 'triangle', 0.035),
  tick: () => playTone(880, 0.035, 'square', 0.028),
  bet: () => playTone(660, 0.07, 'sine', 0.045),
  micOn: () => {
    playTone(440, 0.08, 'sine', 0.045, 0);
    playTone(660, 0.12, 'sine', 0.045, 0.06);
  },
  micOff: () => {
    playTone(480, 0.08, 'sine', 0.04, 0);
    playTone(320, 0.12, 'sine', 0.04, 0.06);
  },
  entrance: () => {
    playTone(392, 0.25, 'triangle', 0.06, 0);
    playTone(523.25, 0.28, 'triangle', 0.065, 0.12);
    playTone(659.25, 0.35, 'sine', 0.07, 0.25);
    playTone(783.99, 0.5, 'sine', 0.075, 0.4);
  },
  gift: () => {
    playTone(523.25, 0.18, 'triangle', 0.06, 0);
    playTone(659.25, 0.18, 'triangle', 0.06, 0.08);
    playTone(783.99, 0.22, 'triangle', 0.065, 0.16);
    playTone(1046.5, 0.35, 'sine', 0.07, 0.26);
  },
  win: () => {
    playTone(587.33, 0.14, 'triangle', 0.06, 0);
    playTone(739.99, 0.14, 'triangle', 0.06, 0.09);
    playTone(880, 0.28, 'sine', 0.07, 0.18);
  },
  bigWin: () => {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => playTone(f, 0.28, 'triangle', 0.075, i * 0.09));
  },
  coin: () => {
    playTone(987.77, 0.09, 'sine', 0.05, 0);
    playTone(1318.51, 0.16, 'sine', 0.055, 0.06);
  },
  kiss: () => {
    if (!isSfxEnabled()) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Playful lip-pop smooch ("mwah!")
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(1580, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
    // Soft airy kiss puff
    const bufLen = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.5, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now + 0.02);
  },
  poof: () => {
    if (!isSfxEnabled()) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sneaky funny "فسو / فسا" airy squeak-whoosh
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.42);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.42);
    lp.Q.setValueAtTime(3, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(0.09, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.47);
    const bufLen = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen) * 0.8;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.setValueAtTime(1200, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.08, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(ctx.destination);
    noise.start(now);
  },
  fart: () => {
    if (!isSfxEnabled()) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Hilarious classic loud bubbly "ضرط" raspberry synth
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.58);
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(24, now);
    lfo.frequency.exponentialRampToValueAtTime(14, now + 0.58);
    lfoGain.gain.setValueAtTime(42, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.58);
    filter.Q.setValueAtTime(4, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.14, now + 0.32);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.64);
    lfo.stop(now + 0.64);
  },
  hearts: () => {
    playTone(587.33, 0.16, 'sine', 0.065, 0);
    playTone(783.99, 0.2, 'sine', 0.07, 0.09);
    playTone(1046.5, 0.32, 'triangle', 0.075, 0.18);
  },
  laugh: () => {
    [520, 610, 540, 660, 580].forEach((f, i) => playTone(f, 0.09, 'triangle', 0.06, i * 0.085));
  },
};

export function getStickerKind(sticker: string): 'kiss' | 'fart' | 'poof' | 'hearts' | 'laugh' | 'normal' {
  const s = (sticker || '').trim();
  if (s.includes('😘') || s.includes('💋') || s.includes('بوس')) return 'kiss';
  if (s.includes('💩') || s.includes('ضرط')) return 'fart';
  if (s.includes('💨') || s.includes('🫣') || s.includes('فسو') || s.includes('فسا')) return 'poof';
  if (s.includes('❤️') || s.includes('💖') || s.includes('💕') || s.includes('🥰') || s.includes('😍') || s.includes('قلوب') || s.includes('حب')) return 'hearts';
  if (s.includes('🤣') || s.includes('😂') || s.includes('ضحك')) return 'laugh';
  return 'normal';
}

export function playEmojiReactionSound(sticker: string): void {
  const kind = getStickerKind(sticker);
  if (kind === 'kiss') sfx.kiss();
  else if (kind === 'fart') sfx.fart();
  else if (kind === 'poof') sfx.poof();
  else if (kind === 'hearts') sfx.hearts();
  else if (kind === 'laugh') sfx.laugh();
  else sfx.tap();
}

// Built-in ambient music loop synthesizer (works offline & with zero broken links!)
class BuiltInMusicEngine {
  private timer: number | null = null;
  private step = 0;
  private gainNode: GainNode | null = null;
  private playingTrack: string | null = null;
  private volume = 0.35;

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.gainNode) {
      this.gainNode.gain.value = this.volume * 0.18;
    }
  }

  start(trackId: string) {
    this.stop();
    const ctx = ensureContext();
    if (!ctx) return;
    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = this.volume * 0.18;
    this.gainNode.connect(ctx.destination);
    this.playingTrack = trackId;
    this.step = 0;

    // Hijaz / Arabic-inspired scales for authentic warmth
    const scales: Record<string, { bpm: number; notes: number[]; bass: number[] }> = {
      'lounge-oud': { bpm: 84, notes: [293.66, 311.13, 369.99, 392.0, 440.0, 392.0, 369.99, 311.13], bass: [146.83, 146.83, 196.0, 146.83] },
      'royal-beat': { bpm: 112, notes: [329.63, 349.23, 415.3, 440.0, 493.88, 440.0, 415.3, 349.23], bass: [164.81, 164.81, 220.0, 196.0] },
      'desert-chill': { bpm: 88, notes: [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66], bass: [130.81, 130.81, 174.61, 196.0] },
      'party-gold': { bpm: 124, notes: [392.0, 440.0, 493.88, 523.25, 587.33, 523.25, 493.88, 440.0], bass: [196.0, 196.0, 261.63, 293.66] },
    };
    const cfg = scales[trackId] || scales['lounge-oud'];
    const intervalMs = Math.round((60_000 / cfg.bpm) / 2);

    this.timer = window.setInterval(() => {
      if (!this.gainNode || !audioCtx) return;
      const now = audioCtx.currentTime;
      const noteFreq = cfg.notes[this.step % cfg.notes.length];
      const bassFreq = cfg.bass[Math.floor(this.step / 2) % cfg.bass.length];

      // Pluck melody
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = this.step % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(noteFreq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.45, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(this.gainNode);
      osc.start(now);
      osc.stop(now + 0.36);

      // Soft bass pulse every 2 steps
      if (this.step % 2 === 0) {
        const bOsc = audioCtx.createOscillator();
        const bG = audioCtx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bG.gain.setValueAtTime(0.001, now);
        bG.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
        bG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        bOsc.connect(bG);
        bG.connect(this.gainNode);
        bOsc.start(now);
        bOsc.stop(now + 0.44);
      }
      this.step += 1;
    }, intervalMs);
  }

  stop() {
    if (this.timer) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // ignore
      }
      this.gainNode = null;
    }
    this.playingTrack = null;
  }

  getActiveTrack() {
    return this.playingTrack;
  }
}

export const musicEngine = new BuiltInMusicEngine();
