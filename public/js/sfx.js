// Soft, synthesized ASMR-style sound effects (Web Audio API). No audio files needed.
let ctx = null;
const KEY = "lockedin-muted";
const ls = window.localStorage;
let muted = (() => {
  try {
    return ls?.getItem(KEY) === "1";
  } catch {
    return false;
  }
})();
const isMuted = () => muted;
function setMuted(m) {
  muted = m;
  try {
    ls?.setItem(KEY, m ? "1" : "0");
  } catch {
  }
}
function audio() {
  if (muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
let master = null;
function out(a) {
  if (master) return master;
  const lp = a.createBiquadFilter();
  lp.type = "lowpass";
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
function tone(freq, start, dur, opts = {}) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(freq, t);
  if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + Math.min(dur, 0.12));
  g.gain.setValueAtTime(1e-4, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.03, t + (opts.attack ?? 0.012));
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  o.connect(g).connect(out(a));
  o.start(t);
  o.stop(t + dur + 0.05);
}
function grain(start, dur, opts = {}) {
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
  f.type = "bandpass";
  f.frequency.setValueAtTime(opts.freq ?? 1800, t);
  if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + dur);
  f.Q.value = opts.q ?? 1.2;
  const g = a.createGain();
  g.gain.setValueAtTime(1e-4, t);
  g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.05, t + Math.min(0.01, dur / 3));
  g.gain.exponentialRampToValueAtTime(1e-4, t + dur);
  src.connect(f).connect(g).connect(out(a));
  src.start(t);
}
function play(name) {
  try {
    switch (name) {
      case "tap":
        grain(0, 0.035, { freq: 2200, q: 2, gain: 0.05 });
        return tone(190, 0, 0.05, { gain: 0.018, attack: 4e-3 });
      case "hover":
        return;
      case "check":
        grain(0, 0.03, { freq: 1500, q: 3, gain: 0.06 });
        tone(620, 0.01, 0.22, { gain: 0.028, to: 560 });
        return tone(930, 0.06, 0.3, { gain: 0.014 });
      case "uncheck":
        grain(0, 0.03, { freq: 1100, q: 3, gain: 0.04 });
        return tone(420, 0.01, 0.16, { gain: 0.018, to: 360 });
      case "pop":
        tone(260, 0, 0.14, { gain: 0.04, to: 620, attack: 6e-3 });
        return grain(0.01, 0.03, { freq: 2600, q: 4, gain: 0.025 });
      case "lock":
        grain(0, 0.025, { freq: 1300, q: 3, gain: 0.06 });
        grain(0.07, 0.03, { freq: 900, q: 3, gain: 0.05 });
        return tone(150, 0.06, 0.35, { gain: 0.03 });
      case "streak":
        [523, 587, 784].forEach((f, i) => tone(f, i * 0.09, 0.6, { gain: 0.018, attack: 0.03 }));
        return;
      case "level":
        [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.05, 1.4, { gain: 0.016, attack: 0.06 }));
        return tone(1175, 0.25, 1.2, { gain: 6e-3, attack: 0.1 });
      case "swipe":
        return grain(0, 0.2, { freq: 500, sweepTo: 1400, q: 0.7, gain: 0.022 });
      case "send":
        grain(0, 0.18, { freq: 700, sweepTo: 2e3, q: 0.8, gain: 0.02 });
        return tone(440, 0.04, 0.25, { gain: 0.016, to: 660, attack: 0.03 });
      case "error":
        return tone(220, 0, 0.2, { gain: 0.02, to: 180 });
    }
  } catch {
  }
}
export {
  isMuted,
  play,
  setMuted
};
