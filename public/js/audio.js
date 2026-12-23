// All sound is synthesised: engines, effects and an original generated tune per track. No audio files.
import { rng } from './world.js';
let ac, master, sfx, mus, noiseB, engines = [], musT = 0, song = null, vol = { sfx: 0.4, music: 0.25 };

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  ac = new AudioContext(); master = ac.createDynamicsCompressor(); const out = ac.createGain(); out.gain.value = 0.45; master.connect(out).connect(ac.destination); // the compressor adds make-up gain, so pull the total down after it
  sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(master); mus.connect(master); setVolume(vol);
  noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setInterval(schedule, 60);
}
export function setVolume(v) { vol = { ...vol, ...v }; if (ac) { sfx.gain.value = vol.sfx; mus.gain.value = vol.music * 0.5; } }

function tone(type, f0, f1, dur, g = 0.2, when = 0, out = sfx) {
  const t = ac.currentTime + when, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(type, f0, f1, dur, g = 0.2, when = 0, out = sfx, q = 1) {
  const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noiseB; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(a).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
const FX = {
  move: () => tone('square', 520, 640, 0.05, 0.05), ok: () => { tone('square', 520, 520, 0.07, 0.08); tone('square', 780, 780, 0.12, 0.08, 0.06); }, back: () => tone('square', 480, 260, 0.12, 0.07),
  count: () => tone('square', 440, 440, 0.25, 0.2), go: () => { tone('square', 880, 880, 0.6, 0.22); tone('sawtooth', 440, 880, 0.6, 0.1); },
  hop: () => tone('sine', 260, 520, 0.12, 0.14), land: () => { tone('sine', 160, 60, 0.12, 0.25); hiss('lowpass', 900, 200, 0.1, 0.15); },
  turbo: n => { hiss('bandpass', 500, 3200 + n * 500, 0.5, 0.35); tone('sawtooth', 160 + n * 60, 520 + n * 160, 0.35, 0.12); }, boost: () => { hiss('bandpass', 400, 2600, 0.6, 0.3); tone('sawtooth', 130, 420, 0.4, 0.1); },
  backfire: () => { hiss('lowpass', 1500, 200, 0.18, 0.4); tone('square', 110, 50, 0.16, 0.16); }, wall: () => { hiss('lowpass', 700, 120, 0.2, 0.5); tone('triangle', 130, 50, 0.18, 0.35); }, bump: () => tone('triangle', 210, 90, 0.12, 0.28),
  crate: () => { hiss('lowpass', 1900, 240, 0.12, 0.42); tone('triangle', 170, 62, 0.1, 0.3); for (let i = 0; i < 6; i++) hiss('bandpass', 700 + (i * 7 % 5) * 330, 420, 0.04, 0.24 - i * 0.025, 0.05 + i * 0.05 + (i % 2) * 0.02, sfx, 4); for (let i = 0; i < 3; i++) tone('triangle', 2100 + i * 310, 1900 + i * 310, 0.07, 0.035, 0.3 + i * 0.09); [660, 880, 1175].forEach((f, i) => tone('square', f, f, 0.08, 0.05, 0.08 + i * 0.06)); },
  tabla: () => { for (const [t, f] of [[0, 150], [0.26, 210], [0.52, 150]]) { tone('sine', f, f * 0.45, 0.24, 0.4, t); hiss('bandpass', 1300, 500, 0.05, 0.25, t, sfx, 2); } }, freeze: () => { hiss('highpass', 3000, 6500, 0.35, 0.16); [2093, 1760, 1397, 1175].forEach((f, i) => tone('triangle', f, f * 0.98, 0.16, 0.08, i * 0.05)); }, crack: () => { hiss('bandpass', 3600, 1800, 0.07, 0.3, 0, sfx, 3); tone('triangle', 1900, 1200, 0.06, 0.1); },
  magnet: () => { for (let i = 0; i < 3; i++) tone('sawtooth', 130, 330, 0.16, 0.07, i * 0.15); }, carpet: () => { hiss('bandpass', 500, 2400, 0.7, 0.2); [587, 622, 740, 784, 880].forEach((f, i) => tone('triangle', f, f, 0.14, 0.1, i * 0.08)); }, cracker: () => { hiss('lowpass', 3200, 300, 0.22, 0.4); tone('square', 300, 60, 0.12, 0.12); }, slap: () => { hiss('bandpass', 1800, 900, 0.09, 0.4); tone('triangle', 420, 160, 0.09, 0.2); }, got: () => { tone('square', 988, 988, 0.08, 0.1); tone('square', 1319, 1319, 0.2, 0.1, 0.08); }, date: () => tone('sine', 1250, 1700, 0.09, 0.12),
  shoot: () => { tone('sawtooth', 900, 180, 0.3, 0.14); hiss('bandpass', 2500, 500, 0.3, 0.2); }, drop: () => tone('sine', 420, 120, 0.25, 0.2), shield: () => [523, 659, 784].forEach((f, i) => tone('sine', f, f * 1.01, 0.35, 0.1, i * 0.05)),
  ghost: () => tone('sine', 300, 900, 0.7, 0.12), sand: () => { for (let i = 0; i < 6; i++) tone('triangle', 900 - i * 110, 880 - i * 110, 0.14, 0.12, i * 0.09); },
  hit: () => { hiss('lowpass', 2500, 150, 0.45, 0.5); tone('square', 420, 70, 0.45, 0.16); }, boom: () => { hiss('lowpass', 1800, 60, 0.8, 0.7); tone('sine', 120, 30, 0.6, 0.5); }, block: () => tone('triangle', 1400, 700, 0.25, 0.2),
  lap: () => [784, 988, 1175].forEach((f, i) => tone('square', f, f, 0.12, 0.1, i * 0.09)), drum: () => { for (let i = 0; i < 16; i++) hiss('bandpass', 1500 + i * 40, 900, 0.06, 0.06 + i * 0.012, i * 0.075); }, clap: () => { for (let i = 0; i < 14; i++) hiss('bandpass', 1500 + (i % 4) * 350, 1100, 0.05, 0.1, i * 0.055 + (i % 3) * 0.02); },
  fanfare: () => [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42], [659, 0.62], [784, 0.76], [1047, 0.9]].forEach(([f, t], i) => { tone('sawtooth', f, f, i > 5 ? 0.9 : 0.2, 0.09, t); tone('square', f / 2, f / 2, i > 5 ? 0.9 : 0.2, 0.06, t); }),
  snore: () => { hiss('lowpass', 260, 420, 0.7, 0.3); tone('sawtooth', 62, 78, 0.6, 0.05); }, zagh: () => { for (let i = 0; i < 18; i++) tone('sine', i % 2 ? 1180 : 1400, i % 2 ? 1200 : 1380, 0.06, 0.09, i * 0.055); }, spring: () => tone('sine', 180, 900, 0.28, 0.16), whirl: () => hiss('bandpass', 300, 1800, 1, 0.12),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, 0.2, 0.13, i * 0.13)), lose: () => [440, 392, 349, 294].forEach((f, i) => tone('triangle', f, f * 0.98, 0.3, 0.18, i * 0.22)),
};
export function play(name, arg = 1) { if (ac && FX[name]) FX[name](arg); }

export function setEngines(n) {
  if (!ac) return; for (const e of engines) { e.o.stop(); e.o2.stop(); e.sk.stop(); e.a.disconnect(); e.sa.disconnect(); } engines = [];
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), a = ac.createGain(), sk = ac.createBufferSource(), sf = ac.createBiquadFilter(), sa = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 500; a.gain.value = 0; o.connect(f); o2.connect(f); f.connect(a).connect(sfx); o.start(); o2.start();
    sk.buffer = noiseB; sk.loop = true; sf.type = 'bandpass'; sf.frequency.value = 1900; sf.Q.value = 5; sa.gain.value = 0; sk.connect(sf).connect(sa).connect(sfx); sk.start(); engines.push({ o, o2, f, a, sk, sa });
  }
}
export function engine(i, k, on) {
  const e = engines[i]; if (!e) return; const t = ac.currentTime, idle = k.tick < 240, r = idle ? k.rev * 0.8 : Math.min(1.35, Math.abs(k.v) / 34) + (k.boostT > 0 ? 0.2 : 0), fq = 48 + r * 105 + (k.ground ? 0 : 14);
  e.o.frequency.setTargetAtTime(fq, t, 0.04); e.o2.frequency.setTargetAtTime(fq * 0.502, t, 0.04); e.f.frequency.setTargetAtTime(320 + r * 1100, t, 0.05); e.a.gain.setTargetAtTime(on ? (0.022 + r * 0.02) / Math.sqrt(engines.length) : 0, t, 0.05); e.sa.gain.setTargetAtTime(on && k.drift && k.ground ? 0.05 : 0, t, 0.04);
}

// ---- music: seeded melody over a hand-drum style beat, in a scale chosen per track ----
const SONGS = {
  menu:   { bpm: 104, root: 57, scale: [0, 1, 4, 5, 7, 8, 11], seed: 21, lead: 'square', beat: 'D..T..D.D..T.T..' }, oasis: { bpm: 126, root: 57, scale: [0, 1, 4, 5, 7, 8, 10], seed: 4, lead: 'square', beat: 'D.T.D.T.D.TTD.T.' },
  souq:   { bpm: 118, root: 55, scale: [0, 1, 4, 5, 7, 8, 11], seed: 12, lead: 'sawtooth', beat: 'DT.TD.T.DT.TD.TT' }, harbor: { bpm: 134, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], seed: 8, lead: 'square', beat: 'D..TD.T.D..TD.TT' },
  snow:   { bpm: 128, root: 62, scale: [0, 2, 3, 5, 7, 8, 10], seed: 31, lead: 'triangle', beat: 'D.T.D.T.D.T.DTT.' }, sweets: { bpm: 142, root: 60, scale: [0, 2, 4, 6, 7, 9, 11], seed: 17, lead: 'square', beat: 'D.TTD.T.D.TTD.TT' },
  jungle: { bpm: 122, root: 57, scale: [0, 2, 3, 5, 7, 9, 10], seed: 44, lead: 'triangle', beat: 'D.TDT.D.TDT.D.TT' }, reef: { bpm: 112, root: 62, scale: [0, 2, 4, 6, 7, 9, 11], seed: 27, lead: 'triangle', beat: 'D..T.TD.D..T.T.T' },
  volcano: { bpm: 138, root: 52, scale: [0, 1, 4, 5, 7, 8, 10], seed: 53, lead: 'sawtooth', beat: 'DDT.D.TDDDT.DTTT' },
};
export function music(name) {
  if (!name) { song = null; return; } const s = SONGS[name]; if (!s || song?.name === name) return; const r = rng(s.seed * 97), phrase = () => { let n = 3 + Math.floor(r() * 4); return Array.from({ length: 16 }, (_, i) => { if (i % 2 && r() < 0.62) return null; if (r() < 0.14) return null; n = Math.max(0, Math.min(11, n + Math.floor(r() * 5) - 2)); return n; }); };
  const A = phrase(), B = phrase(), D = phrase(); A[0] = 7; B[0] = 4; D[0] = 9; song = { ...s, name, mel: [A, B, A, D], bass: [0, 0, 3, 4], step: 0 }; musT = 0;
}
const hz = (s, d) => 440 * 2 ** ((s.root + s.scale[d % 7] + 12 * Math.floor(d / 7) - 69) / 12);
function schedule() {
  if (!song || ac.state !== 'running' || vol.music <= 0) return; const s = song, len = 60 / s.bpm / 4; if (musT < ac.currentTime) musT = ac.currentTime + 0.05;
  while (musT < ac.currentTime + 0.2) {
    const i = s.step % 16, bar = Math.floor(s.step / 16) % 4, w = musT - ac.currentTime, d = s.mel[bar][i];
    if (d !== null) { const f = hz(s, d); tone(s.lead, f, f, len * 1.7, s.lead === 'triangle' ? 0.2 : 0.085, w, mus); }
    if (i % 4 === 0 || i === 14) { const f = hz(s, s.bass[bar]) / 4; tone('triangle', f, f, len * 3, 0.34, w, mus); }
    const c = s.beat[i]; if (c === 'D') tone('sine', 150, 55, 0.16, 0.42, w, mus); if (c === 'T') { hiss('bandpass', 2600, 1800, 0.05, 0.22, w, mus, 2); tone('sine', 420, 330, 0.05, 0.12, w, mus); } if (i % 2) hiss('highpass', 7000, 7000, 0.03, 0.06, w, mus);
    s.step++; musT += len;
  }
}
