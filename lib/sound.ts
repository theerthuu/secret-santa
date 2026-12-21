'use client';
/**
 * Tiny Web Audio sound kit: no audio files needed.
 * Browsers only allow sound after a tap, so the first call (from the Spin button) unlocks it.
 */
let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = typeof window !== 'undefined' && window.localStorage.getItem('ss-muted') === '1';
} catch {
  /* ignore */
}

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    window.localStorage.setItem('ss-muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
}

/** Call from a click/tap handler to unlock audio. */
export function unlockAudio(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq: number, delay: number, dur: number, type: OscillatorType, gain: number) {
  if (muted || !ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}

/** Short wooden click, played each time a segment passes the pointer. */
export function tick() {
  if (muted || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1600, t);
  o.frequency.exponentialRampToValueAtTime(620, t + 0.04);
  g.gain.setValueAtTime(0.32, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.08);
}

/** Rising whoosh as the wheel is launched. */
export function whoosh() {
  if (muted || !ctx) return;
  const len = Math.floor(ctx.sampleRate * 1.2);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const t = ctx.currentTime;
  src.buffer = buf;
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(300, t);
  f.frequency.exponentialRampToValueAtTime(2200, t + 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

/** Bright chime when the wheel lands. */
export const chime = () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.11, 0.9, 'sine', 0.22));

/** Little celebratory jingle for the reveal. */
export function jingle() {
  unlockAudio();
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.7, 'triangle', 0.2));
  tone(1568, 0.5, 1.2, 'sine', 0.14);
}
