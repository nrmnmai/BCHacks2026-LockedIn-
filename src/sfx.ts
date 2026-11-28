// Tiny synthesized sound effects (Web Audio). No audio files, nothing to download.
// On iOS/Android this is a silent no-op; add expo-av later if you want native sounds.
import { Platform } from 'react-native';

type Ctx = any; // AudioContext (DOM type not in the RN TS lib)
let ctx: Ctx | null = null;
const KEY = 'lockedin-muted';
const ls = Platform.OS === 'web' ? (globalThis as any).localStorage : undefined;
let muted = (() => {
  try {
    return ls?.getItem(KEY) === '1';
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;
export function setMuted(m: boolean) {
  muted = m;
  try {
    ls?.setItem(KEY, m ? '1' : '0');
  } catch {}
}

function audio(): Ctx | null {
  if (Platform.OS !== 'web' || muted) return null;
  const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Everything goes through a soft master chain: a low-pass (no harsh highs) and a gentle compressor,
// so sounds feel close and warm, ASMR-style, instead of beepy.
let master: any = null;
function out(a: Ctx) {
  if (master) return master;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  lp.Q.value = 0.4;
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.ratio.value = 3;
  const vol = a.createGain();
  vol.gain.value = 0.9;
  lp.connect(comp).connect(vol).connect(a.destination);
  master = lp;
  return master;
}

/** Soft sine "bloop": slow-ish attack (no click), smooth exponential tail. */
function tone(freq: number, start: number, dur: number, opts: { gain?: number; to?: number; attack?: number } = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + Math.min(dur, 0.12));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.03, t + (opts.attack ?? 0.012));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(a));
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Tiny filtered noise grain: the "tk" of a soft click, a page turn, a breath. */
function grain(start: number, dur: number, opts: { freq?: number; q?: number; gain?: number; sweepTo?: number } = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(opts.freq ?? 1800, t);
  if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + dur);
  f.Q.value = opts.q ?? 1.2;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.05, t + Math.min(0.01, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(a));
  src.start(t);
}

export type Sfx = 'tap' | 'hover' | 'check' | 'uncheck' | 'level' | 'streak' | 'pop' | 'lock' | 'swipe' | 'send' | 'error';

export function play(name: Sfx) {
  try {
    switch (name) {
      case 'tap': // soft keyboard "tk"
        grain(0, 0.035, { freq: 2200, q: 2, gain: 0.05 });
        return tone(190, 0, 0.05, { gain: 0.018, attack: 0.004 });
      case 'hover':
        return;
      case 'check': // muted wooden "tok" + a warm, quiet bloop
        grain(0, 0.03, { freq: 1500, q: 3, gain: 0.06 });
        tone(620, 0.01, 0.22, { gain: 0.028, to: 560 });
        return tone(930, 0.06, 0.3, { gain: 0.014 });
      case 'uncheck':
        grain(0, 0.03, { freq: 1100, q: 3, gain: 0.04 });
        return tone(420, 0.01, 0.16, { gain: 0.018, to: 360 });
      case 'pop': // bubble
        tone(260, 0, 0.14, { gain: 0.04, to: 620, attack: 0.006 });
        return grain(0.01, 0.03, { freq: 2600, q: 4, gain: 0.025 });
      case 'lock': // soft latch: two muffled clicks + low hum
        grain(0, 0.025, { freq: 1300, q: 3, gain: 0.06 });
        grain(0.07, 0.03, { freq: 900, q: 3, gain: 0.05 });
        return tone(150, 0.06, 0.35, { gain: 0.03 });
      case 'streak': // gentle pentatonic shimmer
        [523, 587, 784].forEach((f, i) => tone(f, i * 0.09, 0.6, { gain: 0.018, attack: 0.03 }));
        return;
      case 'level': // soft bell chord that swells and fades
        [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.05, 1.4, { gain: 0.016, attack: 0.06 }));
        return tone(1175, 0.25, 1.2, { gain: 0.006, attack: 0.1 });
      case 'swipe': // airy page-turn
        return grain(0, 0.2, { freq: 500, sweepTo: 1400, q: 0.7, gain: 0.022 });
      case 'send':
        grain(0, 0.18, { freq: 700, sweepTo: 2000, q: 0.8, gain: 0.02 });
        return tone(440, 0.04, 0.25, { gain: 0.016, to: 660, attack: 0.03 });
      case 'error':
        return tone(220, 0, 0.2, { gain: 0.02, to: 180 });
    }
  } catch {
    // audio blocked: stay silent
  }
}
