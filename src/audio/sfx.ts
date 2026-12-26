/** Every sound is synthesised, so nothing has to be downloaded. Struck things ring like what they are made of, and all of it sits in one small room. */
let ctx: AudioContext | null = null, out: GainNode, music: GainNode, noiseB: AudioBuffer;
export const vol = { sfx: 0.8, music: 0.45 };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** The sound of the room itself: a short burst of noise that dies away and loses its top end. */
function room(c: BaseAudioContext, secs: number, dark: number) {
  const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const t = i / n; low += (Math.random() * 2 - 1 - low) * (1 - dark * (0.35 + 0.65 * t)); d[i] = low * (1 - t) ** 3.2 * (i < 90 ? i / 90 : 1); } }
  const v = c.createConvolver(); v.buffer = b; return v;
}
export function wire(c: AudioContext) {
  ctx = c; next = 0; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 3.5; k.attack.value = 0.004; k.release.value = 0.16; k.connect(c.destination);
  out = c.createGain(); out.connect(k); music = c.createGain(); music.connect(k);
  const small = room(c, 0.7, 0.72), big = room(c, 2.2, 0.8), a = c.createGain(), b = c.createGain(); a.gain.value = 0.32; b.gain.value = 0.75; out.connect(small).connect(a).connect(k); music.connect(big).connect(b).connect(k);
  noiseB = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; setVol();
}
/** Starts the sound, or starts it again. An iPhone also stops it for a phone call or another app, and then calls it interrupted. */
export function unlock() { if (!ctx) { try { wire(new AudioContext()); } catch { return; } } wake(ctx); }
export function wake(c: AudioContext | null) { if (c && c.state !== 'running' && c.state !== 'closed') c.resume().catch(() => {}); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(ctx); });
export function setVol() { if (!ctx) return; out.gain.value = vol.sfx; music.gain.value = vol.music * 0.5; }

// ---------- making noises ----------
/** A plain note. Buzzy shapes go through a filter so they sound like a horn or a motor, not a phone. */
function tone(f: number, t: number, d: number, g: number, type: OscillatorType = 'sine', f2 = f, dest: AudioNode = out) {
  if (!ctx) return; const o = ctx.createOscillator(), a = ctx.createGain(), n = ctx.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + d);
  a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + 0.004); a.gain.exponentialRampToValueAtTime(0.0005, n + d);
  if (type === 'square' || type === 'sawtooth') { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 0.8; l.frequency.setValueAtTime(Math.min(5200, f * 7), n); l.frequency.exponentialRampToValueAtTime(Math.max(120, f * 1.6), n + d); o.connect(l).connect(a); } else o.connect(a);
  a.connect(dest); o.start(n); o.stop(n + d + 0.05);
}
function noise(t: number, d: number, g: number, f: number, q = 1, type: BiquadFilterType = 'bandpass', f2 = f, dest: AudioNode = out) { if (!ctx) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(), n = ctx.currentTime + t; s.buffer = noiseB; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, n); if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, n + d); a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(0.0005, n + d); s.connect(b).connect(a).connect(dest); s.start(n, Math.random()); s.stop(n + d + 0.05); }
/** How each material rings: [times the note, loudness, seconds]. */
const RING = {
  wood: [[1, 1, 0.1], [2.57, 0.5, 0.055], [4.32, 0.28, 0.03]], plastic: [[1, 1, 0.055], [2.12, 0.45, 0.035], [3.7, 0.2, 0.02]],
  tin: [[1, 1, 0.34], [1.51, 0.65, 0.3], [2.33, 0.5, 0.22], [3.91, 0.32, 0.13], [5.24, 0.2, 0.08]], bell: [[1, 1, 1.1], [2.01, 0.55, 0.75], [2.42, 0.32, 0.6], [3.02, 0.24, 0.42], [4.51, 0.16, 0.26]],
} as const;
function hit(m: keyof typeof RING, f: number, g: number, t = 0, len = 1) { f *= rnd(0.965, 1.035); for (const [k, l, d] of RING[m]) tone(f * k, t, d * len * rnd(0.85, 1.15), g * l); noise(t, 0.012, g * 0.55, Math.min(9000, f * 6), 1.2); }
/** A loose spring: a note that wobbles as it settles. */
function boing(f: number, t: number, d: number, g: number) {
  if (!ctx) return; const n = ctx.currentTime + t, o = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(), a = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f * 1.7, n + d); w.frequency.setValueAtTime(13, n); w.frequency.linearRampToValueAtTime(30, n + d); wg.gain.setValueAtTime(f * 0.34, n); wg.gain.exponentialRampToValueAtTime(1, n + d); w.connect(wg).connect(o.frequency);
  a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + 0.006); a.gain.exponentialRampToValueAtTime(0.0005, n + d); o.connect(a).connect(out); for (const x of [o, w]) { x.start(n); x.stop(n + d + 0.05); }
}
/** Bits of something landing on the floor, fewer and quieter as they settle. */
const clatter = (n: number, t: number, over: number, g: number, m: keyof typeof RING = 'plastic', lo = 420, hi = 1300) => { for (let i = 0; i < n; i++) { const u = (i / n) ** 1.3; hit(m, rnd(lo, hi), g * (1 - u * 0.75) * rnd(0.6, 1), t + u * over + Math.random() * 0.03); } };
/** One tooth of a music-box comb: a clean note, a glassy overtone, and the tick of the pin letting go. */
export const pluck = (f: number, t = 0, g = 0.2, dest?: AudioNode) => { const D = dest || out, len = Math.min(2.1, 900 / f + 0.5); tone(f, t, len, g, 'sine', f, D); tone(f * 1.0035, t, len * 0.7, g * 0.35, 'sine', f * 1.0035, D); tone(f * 2.005, t, len * 0.4, g * 0.14, 'sine', f * 2.005, D); if (f < 2400) tone(f * 5.41, t, 0.14, g * 0.1, 'sine', f * 5.41, D); noise(t, 0.008, g * 0.22, 5200, 1.4, 'bandpass', 5200, D); };
const N = (m: number) => 440 * 2 ** ((m - 69) / 12), run = (l: number[], gap: number, g: number) => l.forEach((m, i) => pluck(N(m), i * gap, g));
let foot = 0;

export const sfx = {
  /** A toy landing on the belt, by hall. */
  plop: (h: number) => { if (h === 0) hit('wood', rnd(480, 620), 0.045, 0, 0.7); else if (h === 1) { tone(rnd(230, 280), 0, 0.1, 0.05, 'sine', 150); noise(0, 0.02, 0.03, 900, 1.2); } else if (h === 2) hit('tin', rnd(760, 980), 0.02, 0, 0.45); else pluck(N([84, 86, 88, 91, 93][Math.floor(Math.random() * 5)]), 0, 0.022); },
  cash: () => { for (let i = 0; i < 5; i++) noise(i * 0.035, 0.03, 0.1, 2600 + i * 260, 1.6); hit('bell', 1760, 0.09, 0.17, 0.6); hit('bell', 2349, 0.09, 0.24, 0.7); },
  /** A machine set down on the factory floor. */
  land: (big: boolean) => { tone(84, 0.12, 0.3, 0.6, 'sine', 40); hit('wood', 150, 0.4, 0.12); hit('tin', 420, 0.12, 0.14, 1.2); clatter(6, 0.2, 0.4, 0.06, 'tin', 900, 2200); (big ? [65, 69, 72, 77, 81, 84] : [72, 77, 84]).forEach((m, i) => pluck(N(m), 0.24 + i * 0.075, 0.17)); },
  tap: () => hit('wood', 760, 0.13), hover: () => hit('plastic', 1500, 0.03), back: () => hit('wood', 480, 0.13),
  /** A foot in shallow water. */
  wade: (k = 1) => { foot ^= 1; noise(0, 0.11, 0.075 * k, rnd(900, 1300), 0.8); noise(0.05, 0.09, 0.04 * k, rnd(2100, 2900), 1.1); tone(foot ? 330 : 285, 0.02, 0.07, 0.025 * k, 'sine', 520); },
  step: (k = 1) => { foot ^= 1; hit('wood', foot ? 205 : 178, 0.055 * k, 0, 0.7); noise(0, 0.045, 0.06 * k, rnd(420, 640), 1.4); },
  wind: () => { for (let i = 0; i < 4; i++) { noise(i * 0.05, 0.016, 0.16, rnd(2300, 3000), 4); hit('tin', 1500 + i * 60, 0.018, i * 0.05, 0.3); } }, click: () => hit('plastic', 1150, 0.13), knock: () => { hit('wood', 215, 0.3); tone(105, 0, 0.11, 0.2, 'sine', 62); },
  good: () => run([77, 84], 0.09, 0.16), bad: () => { hit('wood', 190, 0.24); hit('wood', 150, 0.24, 0.11); }, coin: () => { hit('tin', 2100, 0.07); hit('tin', 2660, 0.08, 0.075); },
  task: () => { run([72, 77, 81, 84], 0.085, 0.19); hit('bell', 2093, 0.05, 0.34); }, buy: () => { hit('wood', 330, 0.2); hit('bell', 1568, 0.1, 0.07); hit('bell', 2093, 0.1, 0.17); clatter(5, 0.22, 0.3, 0.05, 'tin', 1900, 3000); },
  kill: () => { noise(0, 0.1, 0.55, 900, 0.7, 'lowpass'); hit('plastic', 300, 0.5); tone(92, 0, 0.3, 0.6, 'sine', 38); noise(0.03, 0.06, 0.3, 3600, 2); boing(210, 0.09, 0.75, 0.2); clatter(11, 0.16, 0.85, 0.17); },
  vent: () => { noise(0, 0.26, 0.2, 420, 1.2, 'bandpass', 1300); hit('wood', 140, 0.3, 0.02); hit('wood', 230, 0.12, 0.17); }, door: () => { for (let i = 0; i < 4; i++) hit('wood', 190 - i * 17, 0.24, i * 0.055); tone(66, 0.17, 0.22, 0.5, 'sine', 40); noise(0.17, 0.1, 0.25, 300, 0.7, 'lowpass'); },
  body: () => { hit('tin', 330, 0.3); boing(150, 0.02, 0.9, 0.16); [63, 69, 74, 80].forEach((m, i) => pluck(N(m), 0.16 + i * 0.035, 0.24)); tone(N(39), 0.16, 1.5, 0.3, 'triangle', N(38)); }, meeting: () => { for (let i = 0; i < 12; i++) hit('bell', i % 2 ? 1245 : 1480, 0.13 * (1 - i * 0.045), i * 0.065, 0.55); },
  alarm: () => { tone(415, 0, 0.34, 0.13, 'sawtooth', 523); tone(523, 0.38, 0.34, 0.13, 'sawtooth', 415); }, vote: () => { hit('wood', 128, 0.42); noise(0, 0.05, 0.32, 420, 1, 'lowpass'); }, tick: () => { hit('wood', 1900, 0.07, 0, 0.5); },
  stamp: () => { tone(78, 0, 0.26, 0.85, 'sine', 36); hit('wood', 112, 0.6); noise(0, 0.09, 0.55, 260, 0.7, 'lowpass'); noise(0.1, 0.05, 0.06, 2400, 1); }, tape: () => { for (let i = 0; i < 14; i++) noise(i * 0.034, 0.05, rnd(0.08, 0.2), 2000 + i * 210, 1.6); }, chat: () => hit('plastic', 900, 0.05), whistle: () => { for (const f of [587, 740, 880]) { tone(f, 0, 0.22, 0.05, 'triangle'); tone(f, 0.3, 0.55, 0.06, 'triangle'); } noise(0, 0.22, 0.04, 2600, 1); noise(0.3, 0.55, 0.04, 2600, 1); },
  shot: (g: string, k: number) => { const v = rnd(0.94, 1.06); if (g === 'dart') { noise(0, 0.05, 0.3 * k, 1500 * v, 1.1); hit('plastic', 520, 0.22 * k); tone(300 * v, 0, 0.08, 0.16 * k, 'triangle', 120); } else if (g === 'pop') { noise(0, 0.035, 0.26 * k, rnd(1000, 1600), 1.4); hit('plastic', rnd(340, 440), 0.22 * k); } else if (g === 'cork') { noise(0, 0.17, 0.75 * k, 620, 0.7, 'lowpass'); tone(170 * v, 0, 0.17, 0.6 * k, 'sine', 48); hit('wood', 260, 0.3 * k); } else if (g === 'marble') { noise(0, 0.07, 0.45 * k, 2600, 1); hit('tin', 780, 0.2 * k, 0, 0.6); tone(115 * v, 0, 0.17, 0.45 * k, 'sine', 45); } else { noise(0, 0.5, 0.32 * k, 700, 0.8, 'bandpass', 3400); tone(170, 0, 0.3, 0.26 * k, 'sawtooth', 420); } },
  boom: (k: number) => { noise(0, 0.6, 0.95 * k, 340, 0.6, 'lowpass', 90); tone(96, 0, 0.5, 0.9 * k, 'sine', 28); clatter(7, 0.12, 0.6, 0.12 * k, 'wood', 300, 900); },
  hit: (ar: boolean) => (ar ? hit('tin', 1250, 0.12, 0, 0.5) : hit('plastic', 620, 0.24)), hurt: () => { noise(0, 0.09, 0.32, 480, 1, 'lowpass'); hit('plastic', 210, 0.34); tone(105, 0, 0.13, 0.25, 'sine', 60); }, crack: (k: number) => { hit('tin', 640, 0.24 * k); noise(0, 0.12, 0.4 * k, 4200, 1.3); clatter(8, 0.03, 0.4, 0.13 * k, 'tin', 1100, 2600); },
  reload: () => { hit('plastic', 780, 0.2); hit('plastic', 1120, 0.24, 0.13); }, empty: () => hit('plastic', 1400, 0.1, 0, 0.5), pick: () => { hit('plastic', 700, 0.12); pluck(N(84), 0.03, 0.09); }, chest: (gold: boolean) => { hit('wood', 170, 0.35); noise(0.02, 0.2, 0.06, 900, 3, 'bandpass', 1500); (gold ? [65, 72, 77, 81, 84, 89] : [65, 72, 77, 81]).forEach((m, i) => pluck(N(m), 0.12 + i * 0.07, 0.19)); }, build: () => { for (let i = 0; i < 3; i++) hit('wood', 250 + i * 70, 0.26, i * 0.055); }, dash: () => noise(0, 0.2, 0.2, 600, 1, 'bandpass', 2100), storm: () => { noise(0, 1.8, 0.32, 200, 0.7, 'lowpass', 900); tone(N(33), 0, 1.6, 0.26, 'sawtooth', N(32)); },
  heart: (k: number) => { tone(62, 0, 0.12, 0.5 * k, 'sine', 44); tone(58, 0.17, 0.12, 0.38 * k, 'sine', 40); },
  reveal: (bad: boolean) => { if (bad) { tone(N(29), 0, 2.4, 0.4, 'sawtooth', N(28.6)); noise(0, 1.8, 0.14, 260, 0.7, 'lowpass'); [53, 59, 65, 68].forEach((m, i) => pluck(N(m), 0.1 + i * 0.2, 0.24)); hit('tin', 150, 0.22, 0, 2.5); } else { run([60, 65, 69, 72, 77], 0.12, 0.2); hit('bell', 1397, 0.06, 0.6); } },
  win: () => { run([72, 77, 81, 84, 81, 84, 89], 0.13, 0.2); [65, 69, 72, 77].forEach((m) => pluck(N(m), 1, 0.16)); hit('bell', 1397, 0.09, 1); }, lose: () => { [84, 80, 77, 72, 68, 65].forEach((m, i) => pluck(N(m - i * 0.12), i * 0.2 + i * i * 0.025, 0.2)); }, note: (i: number) => pluck(N([72, 74, 76, 77, 79, 81, 83, 84][i % 8]), 0, 0.24), pop: () => { noise(0, 0.05, 0.45, 1200, 0.7); tone(300, 0, 0.09, 0.32, 'sine', 80); }, swish: () => noise(0, 0.18, 0.14, 900, 1, 'bandpass', 2600),
};

// ---------- the music box ----------
/* "After Closing": a sixteen-bar waltz, six half-beats to the bar. When things go wrong the same tune turns minor, runs down, and somebody winds it up again. */
const TUNE = [[81, 0, 0, 0, 84, 0], [79, 0, 0, 0, 76, 0], [77, 0, 81, 0, 86, 0], [82, 0, 81, 0, 79, 0], [81, 0, 0, 0, 77, 0], [79, 0, 82, 0, 86, 0], [84, 0, 0, 0, 82, 79], [76, 0, 0, 0, 0, 0], [81, 0, 0, 0, 84, 0], [85, 0, 0, 0, 81, 0], [86, 0, 81, 0, 77, 0], [74, 0, 77, 0, 82, 0], [85, 0, 0, 0, 82, 0], [81, 0, 84, 0, 77, 0], [79, 0, 0, 81, 79, 76], [77, 0, 0, 0, 0, 0]];
const BASS = [[53, 60, 69], [52, 60, 67], [50, 57, 65], [46, 58, 65], [53, 60, 69], [55, 58, 62], [48, 58, 64], [48, 55, 64], [53, 60, 69], [45, 55, 61], [50, 57, 65], [46, 58, 62], [46, 58, 61], [48, 57, 65], [48, 58, 64], [53, 60, 69]];
const minor = (m: number) => { const k = m % 12; return k === 9 || k === 4 ? m - 1 : k === 2 ? m - 1 : m; };
let clock = 0, mood: 'off' | 'calm' | 'tense' = 'off', step = 0, next = 0;
export function setMusic(m: 'off' | 'calm' | 'tense') { if (m !== mood && m === 'tense') step = 0; if (mood === 'off' && m === 'calm') step = 0; mood = m; if (!clock) clock = window.setInterval(() => play(), 90); }
/** Writes the next moment of the tune. Exported so it can be recorded without waiting for it. */
export function play(ahead = 0.3) {
  if (!ctx) return; const now = ctx.currentTime; if (mood === 'off' || vol.music <= 0 || (typeof document !== 'undefined' && document.hidden)) { next = 0; return; } if (next < now) next = now + 0.06;
  while (next < now + ahead) {
    const bad = mood === 'tense', at = next - now, pos = step % 120, bar = Math.floor(pos / 6), b = pos % 6, pass = Math.floor(step / 120) % 3, late = bad ? Math.min(1, pos / 96) : 0, flat = bad ? -0.9 * late ** 3 : 0, K = (m: number) => N((bad ? minor(m) - 5 : m) + flat), hum = 1 + (Math.random() - 0.5) * 0.16;
    if (bar < 16) {
      const m = TUNE[bar][b], c = BASS[bar]; if (m) { pluck(K(m), at + Math.random() * 0.012, (b ? 0.15 : 0.19) * hum, music); if (pass === 1 && b === 0 && !bad) pluck(K(m - 12), at + 0.02, 0.07, music); if (pass === 2 && !bad && b === 4) pluck(K(m + 12), at + 0.17, 0.045, music); }
      if (b === 0) pluck(K(c[0]), at, 0.17 * hum, music); else if ((b === 2 || b === 4) && (pass !== 2 || b === 2 || bad)) { pluck(K(c[1]), at + 0.006, 0.06 * hum, music); pluck(K(c[2]), at + 0.014, 0.06 * hum, music); }
      if (bad && b === 0 && bar % 2 === 0) tone(N(29), at, 2.6, 0.16, 'triangle', N(28.8), music);
    } else if (bad && bar > 16 && bar < 19) noise(at, 0.02, 0.07, 2500, 4, 'bandpass', 2500, music); // the key being turned
    else if (!bad && b === 0) pluck(K(bar % 2 ? 60 : 53), at, 0.07, music);
    next += bad ? (bar > 15 ? 0.13 : 0.25 + 0.2 * late ** 2.4) : 0.29; step++;
  }
}
