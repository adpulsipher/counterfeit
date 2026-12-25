import * as T from 'three';
import { Geo, gearShape, starShape } from '../render/geo';
import { cv, texMat, toyMat, shade } from '../render/materials';
import { boards } from '../render/shopset';
import { Toy } from '../render/toy';
import { Stroll } from '../render/stroll';
import { rng } from '../core/geom';
import type { Engine } from '../render/engine';
import type { Cosmetics } from '../data/items';
import { ARCH_X, CHUTE, DROP_X, HALLS, type Event, type Pad, type Part, type Plant } from './tycoon';

/** A hall is this wide. The loading bay is hall -1, to the left of the first. */
export const WIDE = 17, BELT = -2.55, TOP = 0.78;
const WALL = -4.7, ink = '#1a2640', milk = '#f6ead0', brass = '#f2b33a', red = '#d6412d', teal = '#24938d', steel = '#8fa0b8', dark = '#141d31', gold = '#ffc23f';
/** Each hall is painted in its own inks. */
const HUE = [['#c9562f', '#2f77a8', '#3f8f5b', '#7b3f8c'], ['#1f8f88', '#e0553c', '#f0a52f', '#2f6fa8'], ['#4f7fae', '#c0432f', '#d99a2b', '#5c6b86'], ['#5a55b0', '#c9538a', '#2f8fa8', '#e2a33a']];
const RAW = ['#e0b27a', '#b9c2c9', '#a9b6c6', '#c9cde0'];
export const spot = (hall: number, x: number) => hall * WIDE + x;

/** Where the pad for each thing sits, from the middle of its hall. */
export function place(p: Pad): [number, number] {
  const n = p.step?.n ?? 0;
  if (p.kind === 'gold') { if (p.gold!.hall >= 0) return [p.gold!.kind === 'drop' ? DROP_X[4] : ARCH_X[2], -0.75]; return p.gold!.kind === 'truck' ? [-6.9, 1.9] : p.id === 'g8' ? [6.5, -0.6] : [6.5, 1.9]; }
  switch (p.kind) { case 'drop': return [DROP_X[n], -0.75]; case 'arch': return [ARCH_X[n], -0.75]; case 'door': return [7.3, 2.1]; case 'press': return [1.2, -0.3]; case 'truck': return [-4.4, -0.3]; case 'item': return [-3.7 + n * 2.6, 1.7]; case 'perk': return [1.4 + (n % 2) * 2.4, 1.7]; case 'tune': return [3.8, 1.7]; default: return [-1.6, 2.2]; }
}
export const TRAY: [number, number] = [3.9, -0.3], CASH: [number, number] = [6.3, 0.1];

// ---------- painted walls and floors ----------
type C2 = CanvasRenderingContext2D;
const DISP = '"Londrina Solid", sans-serif';
const disc = (c: C2, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill(); };
function windowAt(c: C2, x: number, y: number, w: number, h: number, frame: string) {
  c.fillStyle = frame; c.fillRect(x - 9, y - 9, w + 18, h + 22); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#16284e'); g.addColorStop(1, '#41689a'); c.fillStyle = g; c.fillRect(x, y, w, h);
  for (let i = 0; i < 16; i++) disc(c, x + ((i * 61.3) % w), y + ((i * 37.7) % (h * 0.75)), 1 + (i % 3) * 0.7, '#dfe9ff'); c.fillStyle = '#101c36'; for (let i = 0; i < 6; i++) { const q = 18 + ((i * 47) % 40); c.fillRect(x + (i * w) / 6, y + h - q, w / 6 + 1, q); if (i % 2) { c.fillStyle = '#ffd27a'; c.fillRect(x + (i * w) / 6 + 8, y + h - q + 8, 6, 8); c.fillStyle = '#101c36'; } }
  c.fillStyle = frame; c.fillRect(x + w / 2 - 4, y, 8, h); c.fillRect(x, y + h * 0.45, w, 7);
}
const wallArt = (hall: number) => cv(1360, 512, (c) => {
  const r = rng(hall * 17 + 40), W = 1360, H = 512, base = ['#8a5630', '#1d6a68', '#35506f', '#1b2350', '#7c3526'][hall]; c.fillStyle = base; c.fillRect(0, 0, W, H);
  if (hall === 0) for (let i = 0; i < 20; i++) { const x = i * 68, k = r(); c.fillStyle = `hsl(${24 + k * 7},${46 + k * 8}%,${31 + k * 8}%)`; c.fillRect(x, 0, 65, H); for (let j = 0; j < 9; j++) { c.strokeStyle = `rgba(40,16,4,${0.08 + r() * 0.16})`; c.lineWidth = 1 + r() * 2; const q = x + r() * 62; c.beginPath(); c.moveTo(q, 0); c.bezierCurveTo(q + 9, 170, q - 9, 340, q, H); c.stroke(); } for (const y of [30, 470]) disc(c, x + 12, y, 3, '#2a1608'); }
  else if (hall === 1) { c.fillStyle = '#ead9b4'; c.fillRect(0, 0, W, 250); for (let i = 0; i < 26; i++) disc(c, 30 + (i * 173) % W, 40 + (i * 97) % 190, 12 + (i % 4) * 7, ['#e0553c', '#1f8f88', '#f0a52f', '#2f6fa8'][i % 4]); c.fillStyle = '#103f45'; c.fillRect(0, 250, W, 12); for (let x = 0; x < W; x += 52) for (let y = 270; y < H; y += 52) { c.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.06})`; c.fillRect(x + 2, y + 2, 48, 48); } }
  else if (hall === 2) { for (let x = 0; x < W; x += 170) for (const y of [0, 256]) { c.fillStyle = `hsl(212,${30 + r() * 6}%,${30 + r() * 6}%)`; c.fillRect(x + 2, y + 2, 166, 252); for (const [a, b] of [[14, 14], [156, 14], [14, 240], [156, 240]]) { disc(c, x + a, y + b, 5, '#1c2b42'); disc(c, x + a - 1, y + b - 1, 3.5, '#8ea4c0'); } } c.strokeStyle = '#c06a35'; c.lineWidth = 20; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 96); c.lineTo(300, 96); c.lineTo(300, 200); c.lineTo(760, 200); c.lineTo(760, 64); c.lineTo(W, 64); c.stroke(); c.strokeStyle = 'rgba(255,220,180,.4)'; c.lineWidth = 4; c.stroke(); for (const [x, y] of [[190, 96], [540, 200], [980, 64]]) { disc(c, x, y, 36, '#1c2b42'); disc(c, x, y, 29, milk); c.strokeStyle = red; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14, y - 16); c.stroke(); } }
  else if (hall === 3) { for (let i = 0; i < 170; i++) disc(c, r() * W, r() * H * 0.94, 0.8 + r() * 2.2, `rgba(255,246,214,${0.3 + r() * 0.7})`); disc(c, 1090, 150, 92, '#f3e3b4'); disc(c, 1128, 126, 80, base); c.strokeStyle = 'rgba(242,179,58,.6)'; c.lineWidth = 4; c.setLineDash([14, 12]); c.beginPath(); c.arc(1090, 150, 180, 1.4, 3.9); c.stroke(); c.setLineDash([]); disc(c, 300, 110, 34, '#c9538a'); c.strokeStyle = '#ffc9df'; c.lineWidth = 7; c.beginPath(); c.ellipse(300, 110, 62, 14, -0.3, 0, 7); c.stroke(); }
  else for (let y = 0, k = 0; y < H; y += 32, k++) for (let x = (k % 2) * -34; x < W; x += 68) { const q = r(); c.fillStyle = `hsl(${10 + q * 6},${46 + q * 10}%,${27 + q * 9}%)`; c.fillRect(x + 1.5, y + 1.5, 65, 29); }
  if (hall === 0) for (const x of [70, 1090]) windowAt(c, x, 50, 200, 170, '#e9d6ab'); if (hall === 1) for (const x of [96, 1064]) windowAt(c, x, 40, 200, 170, '#103f45'); if (hall === 4) windowAt(c, 985, 60, 230, 150, '#e9d6ab');
  // The name of the hall, painted on a board that hangs on the wall.
  const name = hall === 4 ? 'Loading bay' : HALLS[hall].name; c.font = `86px ${DISP}`; const w = c.measureText(name).width + 74, mid = 535, x = mid - w / 2; c.strokeStyle = '#0d1526'; c.lineWidth = 5; for (const q of [x + 40, x + w - 40]) { c.beginPath(); c.moveTo(q, 0); c.lineTo(q, 62); c.stroke(); }
  c.fillStyle = 'rgba(8,12,24,.45)'; c.fillRect(x + 7, 68, w, 118); c.fillStyle = milk; c.fillRect(x, 60, w, 118); c.strokeStyle = [red, teal, '#c0432f', '#5a55b0', ink][hall]; c.lineWidth = 7; c.strokeRect(x + 10, 70, w - 20, 98); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, mid, 123);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(5,9,22,.5)'); g.addColorStop(0.35, 'rgba(5,9,22,0)'); g.addColorStop(0.8, 'rgba(5,9,22,0)'); g.addColorStop(1, 'rgba(5,9,22,.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
});
const floorArt = (hall: number) => cv(512, 512, (c) => {
  const r = rng(hall + 3), P = 64; c.fillStyle = '#3a4152'; c.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = (x + y) % 2; c.fillStyle = hall === 1 ? (k ? '#c9b88f' : '#256f70') : hall === 2 ? (k ? '#46566e' : '#3f4e65') : hall === 3 ? '#232c5c' : k ? '#57504f' : '#524b4b'; c.fillRect(x * P, y * P, P - 1.5, P - 1.5); }
  if (hall === 2) { c.strokeStyle = 'rgba(190,208,230,.22)'; c.lineWidth = 4; c.lineCap = 'round'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (x + y) % 2 ? 0.8 : -0.8, X = x * 32 + 16, Y = y * 32 + 16; c.beginPath(); c.moveTo(X - Math.cos(a) * 9, Y - Math.sin(a) * 9); c.lineTo(X + Math.cos(a) * 9, Y + Math.sin(a) * 9); c.stroke(); } }
  if (hall === 3) for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, s = 4 + r() * 8; c.fillStyle = ['#4b57a0', '#7a6fc0', '#c9a75a'][i % 3]; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * 0.628, R = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.sin(a) * R, y - Math.cos(a) * R); } c.fill(); }
  for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '10,14,26' : '255,240,210'},${r() * 0.07})`; c.fillRect(r() * 512, r() * 512, 2 + r() * 14, 1 + r() * 3); }
}, true);

// ---------- machines ----------
interface Made { geo: Geo; move?: { geo: Geo; at: [number, number, number]; how: 'x' | 'y' | 'z' | 'press' } }
/** One dropper. It hangs over the belt from a post, holding a heap of what it drops. */
function dropper(hall: number, n: number): Made {
  const g = new Geo(), au = n === 4, main = au ? gold : HUE[hall][n], trim = au ? '#fff0c0' : milk, k = au ? 1.15 : 0.88 + n * 0.1, o = { gloss: au ? 1 : 0.75, glow: au ? 0.1 : 0 }, y = 2.05;
  g.box(0.34, y + 0.9, 0.3, 0, 0, -1.35, au ? '#a8741c' : ink).box(0.62, 0.14, 0.6, 0, 0, -1.35, dark).box(0.24, 0.24, 1.2, 0, y + 0.45, -0.75, au ? '#a8741c' : ink);
  g.cyl(0.22 * k, 0.3 * k, 0.24, 0, y - 0.42, 0, ink).cyl(0.33 * k, 0.3 * k, 0.09, 0, y - 0.5, 0, brass, { gloss: 0.9 }); // the nozzle
  if (n === 1 || n === 3) g.box(1.06 * k, 0.78 * k, 1.0 * k, 0, y - 0.18, 0, main, { bevel: 0.1, ...o }); else g.cyl(0.42 * k, 0.58 * k, 0.76 * k, 0, y - 0.18, 0, main, { seg: 18, ...o });
  const t = y - 0.18 + 0.77 * k; g.cyl(0.4 * k, 0.72 * k, 0.4 * k, 0, t, 0, trim, { seg: n === 1 ? 4 : 20, ry: Math.PI / 4, ...o }).tor(0.71 * k, 0.045, 0, t + 0.4 * k, 0, main, { rx: Math.PI / 2, seg: 22, ...o });
  for (let i = 0; i < 7; i++) { const a = i * 0.9, R = i ? 0.36 * k : 0; g.sph(0.21 * k, Math.cos(a) * R, t + 0.38 * k + (i ? 0 : 0.14), Math.sin(a) * R, i % 2 ? RAW[hall] : shade(RAW[hall], 0.86), { seg: 8 }); }
  g.cyl(0.2 * k, 0.2 * k, 0.05, 0, y + 0.13 * k, (n === 1 || n === 3 ? 0.5 : 0.53) * k, milk, { rx: Math.PI / 2 }).sph(0.055, 0, y + 0.17 * k, 0.6 * k, au ? '#fff' : ['#ffd45e', '#8dffb0', '#ff9a5e', '#7fd8ff'][n % 4], { glow: 1.5, seg: 8 });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) g.sph(0.045, s * 0.36 * k, y - 0.08 + i * 0.5 * k, 0.46 * k, trim, { seg: 7 });
  if (n < 2) return { geo: g }; const w = new Geo().flat(gearShape(0.3 * k, 10, 0.07, 0.1), 0.09, 0, 0, 0, au ? '#fff0c0' : brass, { gloss: 0.9 }); if (au) w.flat(starShape(0.14), 0.05, 0, 0, 0.09, red);
  return { geo: g, move: { geo: w, at: [0.62 * k, y + 0.2, 0.34], how: 'z' } };
}
/** One machine that straddles the belt. `a` 2 is the golden one. */
function arch(hall: number, a: number): Made {
  const g = new Geo(), au = a === 2, main = au ? gold : HUE[hall][(a * 2 + 1) % 4], o = { gloss: au ? 1 : 0.75, glow: au ? 0.1 : 0 }; let move: Made['move'];
  for (const s of [-1, 1]) g.box(0.86, 1.75, 0.26, 0, 0, s * 0.86, au ? '#c98a22' : ink, { bevel: 0.05 }).box(1, 0.16, 0.42, 0, 0, s * 0.86, dark); g.box(1.08, 0.46, 2.06, 0, 1.72, 0, main, { bevel: 0.09, ...o }).box(1.12, 0.08, 2.1, 0, 1.86, 0, au ? '#fff0c0' : milk);
  for (let i = -3; i <= 3; i++) g.box(0.04, 0.3, 0.22, -0.45, 1.44, i * 0.2, i % 2 ? red : milk, { bevel: 0.01, gloss: 0.1 }); const k = hall * 3 + a;
  if (k === 0) { for (const [x, c] of [[-0.28, red], [0.02, '#2f77a8'], [0.3, brass]] as const) g.cyl(0.15, 0.15, 0.3, x, 2.18, 0.35, '#cfd6e0', { gloss: 0.9 }).cyl(0.13, 0.13, 0.02, x, 2.47, 0.35, c).box(0.05, 0.2, 0.02, x + 0.04, 2.26, 0.505, c); move = { geo: new Geo().rod(0.2, 1.3, 0, 0, 0, red, { rx: Math.PI / 2, seg: 16 }).box(0.03, 0.03, 1.3, 0.19, 0, 0, milk).box(0.03, 0.03, 1.3, -0.2, 0, 0, milk), at: [0.2, 1.45, 0], how: 'z' }; }
  else if (k === 1) { g.box(0.9, 0.7, 1.3, 0, 2.18, 0, '#2a3040', { bevel: 0.12 }).box(0.6, 0.34, 0.05, 0, 2.34, 0.66, '#ff8a2e', { glow: 1.1 }); for (let i = -2; i <= 2; i++) g.box(0.03, 0.34, 0.07, i * 0.13, 2.34, 0.68, dark, { bevel: 0.005 }); g.cyl(0.14, 0.14, 0.7, 0.2, 2.86, -0.2, '#3a4258').cyl(0.19, 0.19, 0.09, 0.2, 3.52, -0.2, brass); }
  else if (k === 3) move = { geo: new Geo().cyl(0.5, 0.5, 0.1, 0, -0.05, 0, milk, { rx: Math.PI / 2, seg: 24 }).add(new T.TorusGeometry(0.34, 0.1, 6, 24), 0, 0.02, 0.05, red).sph(0.12, 0, 0, 0.08, brass, { gloss: 0.9 }).box(0.9, 0.08, 0.05, 0, -0.04, 0.09, teal), at: [0, 2.62, 0.5], how: 'z' };
  else if (k === 4) { g.coil(0.24, 0.62, 4, 0.045, 0, 2.18, 0, steel, { gloss: 0.9 }); move = { geo: new Geo().sph(0.34, 0, 0, 0, '#f0a52f', { gloss: 0.8, seg: 18 }).tor(0.342, 0.03, 0, 0, 0, milk, { rx: 0.5, seg: 22 }), at: [0, 3.1, 0], how: 'press' }; }
  else if (k === 6) { for (const s of [-1, 1]) g.rod(0.08, 1.2, 0.3 * s, 2.7, 0, steel, { gloss: 0.95 }); g.box(0.95, 0.3, 0.8, 0, 3.2, 0, '#c0432f', { bevel: 0.08 }); move = { geo: new Geo().box(0.8, 0.46, 0.72, 0, 0, 0, '#5c6b86', { gloss: 0.9 }).box(0.84, 0.1, 0.76, 0, 0.02, 0, brass), at: [0, 2.34, 0], how: 'press' }; }
  else if (k === 7) { const b = new Geo(); for (let i = 0; i < 12; i++) { const q = i * 0.524; b.cap(0.06, 0.5, Math.cos(q) * 0.24, 0, Math.sin(q) * 0.24, i % 2 ? '#ffe7b0' : '#e6b65c', { gloss: 0 }); } b.rod(0.12, 0.9, 0, 0, 0, '#c0432f'); g.box(0.5, 0.2, 1.2, 0, 2.18, 0, '#5c6b86'); move = { geo: b, at: [0, 2.8, 0], how: 'y' }; }
  else if (k === 9) { g.cyl(0.32, 0.16, 0.5, 0, 2.16, 0, '#5a55b0', { gloss: 0.9 }); move = { geo: new Geo().flat(starShape(0.52), 0.14, 0, 0, -0.07, '#ffe07a', { glow: 0.75 }), at: [0, 3.08, 0.05], how: 'y' }; }
  else if (k === 10) { g.sph(0.17, 0, 2.72, 0, red); for (const s of [-1, 1]) g.tor(0.24, 0.075, s * 0.28, 2.82, 0, red, { rz: s * 0.5, sy: 0.72, gloss: 0.8 }).box(0.13, 0.5, 0.05, s * 0.17, 2.16, 0.06, red, { rz: -s * 0.5 }); g.box(0.2, 0.48, 2.1, 0, 1.73, 0, red, { bevel: 0.03 }); }
  else if (k === 2) move = { geo: new Geo().tor(0.4, 0.08, 0, 0.18, 0, '#fff0c0', { gloss: 1, seg: 26 }).cyl(0.36, 0.36, 0.03, 0, 0.165, 0, '#9fe3ff', { rx: Math.PI / 2, seg: 24, glow: 0.4 }).cap(0.07, 0.5, 0, -0.5, 0, red), at: [0, 2.95, 0.1], how: 'y' };
  else if (k === 5) { g.sph(0.46, 0, 2.6, 0, '#20283c', { gloss: 1, seg: 20 }).cyl(0.13, 0.13, 0.14, 0, 3.0, 0, gold).cap(0.03, 0.24, 0.07, 3.22, 0, milk, { rz: -0.4 }); move = { geo: new Geo().flat(starShape(0.2, 6), 0.05, 0, 0, 0, '#ffe07a', { glow: 1.4 }).flat(starShape(0.11, 6), 0.08, 0, 0, 0, '#ff7a2e', { glow: 1.4 }), at: [0.17, 3.42, 0], how: 'z' }; }
  else if (k === 8) { g.rod(0.09, 1.1, 0, 2.7, -0.3, '#c98a22'); move = { geo: new Geo().rod(0.07, 0.95, 0, 0, 0.1, '#8a5630', { rx: Math.PI / 2 }).box(0.42, 0.46, 0.5, 0, -0.23, 0.5, gold, { gloss: 1, glow: 0.12 }).box(0.46, 0.1, 0.54, 0, -0.05, 0.5, red), at: [0, 3.0, -0.2], how: 'press' }; }
  else { g.cyl(0.3, 0.3, 0.1, 0, 2.18, 0, '#c98a22').cyl(0.24, 0.24, 0.62, 0, 2.28, 0, '#fff0b8', { glow: 1.25, seg: 12 }).cyl(0.34, 0.08, 0.3, 0, 2.9, 0, gold, { gloss: 1 }).tor(0.13, 0.03, 0, 3.3, 0, gold); for (let i = 0; i < 4; i++) g.rod(0.03, 0.64, Math.cos(i * 1.571 + 0.785) * 0.27, 2.6, Math.sin(i * 1.571 + 0.785) * 0.27, gold); }
  return { geo: g, move };
}
/** The thing each hall makes, in pale colours so that paint can be mixed over it. */
function part(hall: number): Geo {
  const g = new Geo();
  if (hall === 0) { g.box(0.44, 0.44, 0.44, 0, 0, 0, '#ffffff', { bevel: 0.05 }); for (const [x, z, ry] of [[0, 0.222, 0], [0.222, 0, 1.571], [-0.222, 0, 1.571], [0, -0.222, 0]]) g.box(0.3, 0.3, 0.012, x, 0.07, z, '#fff6df', { ry, bevel: 0.004 }).box(0.07, 0.2, 0.02, x, 0.12, z, '#3a3a44', { ry, bevel: 0.004 }).box(0.17, 0.05, 0.02, x, 0.27, z, '#3a3a44', { ry, bevel: 0.004 }); }
  else if (hall === 1) g.sph(0.25, 0, 0.25, 0, '#ffffff', { gloss: 0.85, seg: 16 }).tor(0.248, 0.028, 0, 0.25, 0, '#fff6df', { rx: 1.1, seg: 20 }).tor(0.248, 0.018, 0, 0.25, 0, '#50505a', { rx: -0.5, seg: 20 });
  else if (hall === 2) { g.box(0.36, 0.3, 0.28, 0, 0.09, 0, '#ffffff', { gloss: 0.9 }).box(0.3, 0.23, 0.25, 0, 0.41, 0, '#f0f3f8', { gloss: 0.9 }).rod(0.015, 0.12, 0, 0.7, 0, '#6a7488').sph(0.04, 0, 0.77, 0, '#ff8f7a', { glow: 0.8, seg: 7 }).cyl(0.07, 0.07, 0.03, 0, 0.24, 0.14, '#6a7488', { rx: Math.PI / 2 }); for (const s of [-1, 1]) g.sph(0.045, s * 0.07, 0.54, 0.13, '#fff3b0', { glow: 1, seg: 7 }).box(0.1, 0.1, 0.13, s * 0.1, 0, 0.02, '#6a7488').cap(0.04, 0.14, s * 0.23, 0.24, 0, '#aab4c6'); }
  else { g.lathe([[0, 0.68], [0.08, 0.6], [0.16, 0.42], [0.17, 0.22], [0.11, 0.08], [0, 0.08]], 0, 0, 0, '#ffffff', { gloss: 0.9, seg: 14 }).add(new T.ConeGeometry(0.1, 0.19, 12), 0, 0.64, 0, '#ff9a86').sph(0.066, 0, 0.39, 0.13, '#5c86a8', { gloss: 1, seg: 9 }).cyl(0.09, 0.06, 0.08, 0, 0.01, 0, '#ffd45e', { glow: 0.9 }); for (let i = 0; i < 3; i++) g.box(0.03, 0.2, 0.15, Math.cos(i * 2.094) * 0.17, 0, Math.sin(i * 2.094) * 0.17, '#ff9a86', { ry: -i * 2.094 + 1.571, bevel: 0.01 }); }
  return g;
}
const prize = () => { const g = new Geo(), o = { gloss: 1, glow: 0.35 }; g.sph(0.3, 0, 0.3, 0, gold, { sx: 1.25, ...o }).sph(0.2, 0.2, 0.62, 0, gold, o).cyl(0.09, 0.03, 0.17, 0.37, 0.56, 0, '#ff8a2e', { rz: -1.571, glow: 0.2 }).sph(0.14, -0.36, 0.42, 0, gold, { sy: 0.7, ...o }); for (const s of [-1, 1]) g.sph(0.03, 0.29, 0.68, s * 0.13, ink, { seg: 6 }).sph(0.18, -0.03, 0.34, s * 0.25, '#ffd977', { sz: 0.35, ...o }); return g; };
const fraud = () => { const g = new Geo(); g.box(0.46, 0.4, 0.4, 0, 0, 0, '#5b2a63', { gloss: 0.6 }).box(0.4, 0.32, 0.36, 0, 0.4, 0, '#7a3a7e', { gloss: 0.6 }); for (const s of [-1, 1]) { g.sph(0.075, s * 0.1, 0.57, 0.18, '#ff3a26', { glow: 1.7, seg: 9 }).box(0.17, 0.045, 0.04, s * 0.1, 0.66, 0.19, '#1c0f22', { rz: s * 0.45 }).cap(0.055, 0.2, s * 0.29, 0.2, 0, '#5b2a63', { rz: s * 0.5 }); } g.box(0.2, 0.05, 0.02, 0, 0.45, 0.185, '#fff0d8').box(0.26, 0.14, 0.02, 0, 0.12, 0.205, '#fff0d8', { rz: 0.12 }).box(0.18, 0.03, 0.03, 0, 0.17, 0.21, red, { rz: 0.12 }); return g; };
function buttonGeo(r: number, c: string, g = new Geo()) { g.cyl(r, r, r * 0.3, 0, 0, 0, c, { seg: 18, gloss: 0.9 }).tor(r * 0.82, r * 0.13, 0, r * 0.3, 0, shade(c, 1.25), { rx: Math.PI / 2, seg: 20, gloss: 0.9 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(r * 0.13, r * 0.13, r * 0.03, x * r * 0.25, r * 0.31, z * r * 0.25, ink, { seg: 8 }); return g; }
function pressGeo(level: number): Geo {
  const g = new Geo(); g.box(2.7, 1.0, 1.7, 0, 0, 0, '#1f5f86', { bevel: 0.12, gloss: 0.7 }).box(2.8, 0.14, 1.8, 0, 0, 0, dark).box(2.76, 0.12, 1.76, 0, 0.94, 0, brass, { gloss: 0.9 }); for (const s of [-1, 1]) g.rod(0.16, 2.1, s * 1.02, 2.0, -0.25, steel, { gloss: 0.95, seg: 14 }).sph(0.21, s * 1.02, 3.42, -0.25, brass, { gloss: 1 });
  g.box(2.6, 0.62, 1.1, 0, 2.75, -0.25, red, { bevel: 0.12, gloss: 0.75 }).box(2.64, 0.08, 1.14, 0, 3.0, -0.25, milk); g.at(0, 4.0, -0.2); const s = new Geo(); buttonGeo(0.6, brass, s); g.at().add(new T.CylinderGeometry(0.62, 0.62, 0.2, 26), 0, 3.95, -0.2, brass, { rx: Math.PI / 2, gloss: 0.9, glow: 0.25 }).tor(0.5, 0.075, 0, 3.95, -0.08, '#ffe2a0', { seg: 28, glow: 0.3 }); for (const x of [-1, 1]) for (const y of [-1, 1]) g.cyl(0.075, 0.075, 0.04, x * 0.15, 3.93 + y * 0.15, -0.08, ink, { rx: Math.PI / 2 });
  g.box(0.7, 0.42, 0.06, -0.8, 0.34, 0.86, milk).tor(0.15, 0.02, -0.8, 0.55, 0.9, ink); for (let i = 0; i < 5; i++) g.sph(0.075, 0.1 + i * 0.24, 0.56, 0.86, i < level ? '#8dff9a' : '#2b3a52', { glow: i < level ? 1.4 : 0, seg: 9 }); g.box(0.9, 0.09, 1.3, 1.75, 0.82, 0.1, steel, { rz: -0.36, gloss: 0.9 });
  return g;
}
const lorry = (au: boolean) => { const g = new Geo(), c = au ? gold : red, o = au ? { gloss: 1, glow: 0.12 } : { gloss: 0.8 }; g.box(4.1, 0.24, 1.5, 0, 0.5, 0, ink).box(1.15, 1.35, 1.44, -1.5, 0.7, 0, c, { bevel: 0.16, ...o }).box(0.1, 0.56, 1.16, -2.08, 1.26, 0, '#9fd4ee', { gloss: 1, glow: 0.2 }).box(0.7, 0.5, 1.47, -1.5, 1.3, 0, '#9fd4ee', { gloss: 1, glow: 0.12 }).box(0.36, 0.42, 1.4, -2.2, 0.62, 0, c, o); for (const s of [-1, 1]) { for (const x of [-1.45, 0.5, 1.45]) g.cyl(0.38, 0.38, 0.28, x, 0.24, s * 0.72, '#151a28', { rx: Math.PI / 2, seg: 18 }).cyl(0.17, 0.17, 0.3, x, 0.23, s * 0.73, milk, { rx: Math.PI / 2 }); g.sph(0.12, -2.38, 0.9, s * 0.48, '#fff3c0', { glow: 1.4 }).box(2.8, 0.42, 0.09, 0.62, 0.74, s * 0.72, '#b9824a').box(2.84, 0.09, 0.11, 0.62, 1.12, s * 0.72, milk); } return g.box(0.09, 0.5, 1.44, 2.02, 0.74, 0, '#b9824a').box(0.09, 0.9, 1.44, -0.82, 0.74, 0, '#b9824a'); };

/** Everything you see and walk around in. The rules live in the plant; this only shows them. */
export function yard(e: Engine, plant: Plant, look: Cosmetics) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 0.5, 90), hi = e.quality > 0, geos: T.BufferGeometry[] = [], texs: T.Material[] = [], mat = toyMat(true), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), K = new T.Color();
  scene.background = new T.Color('#0a1222'); scene.fog = new T.Fog('#0a1222', 24, 52); scene.environment = e.stage.scene.environment; scene.environmentIntensity = 0.42;
  const sun = new T.DirectionalLight('#ffdfae', 2.3), lamp = new T.PointLight('#ffb45e', 34, 15, 1.7); scene.add(sun, sun.target, lamp, new T.HemisphereLight('#b9cdf5', '#7a5a48', 1.15)); sun.castShadow = hi; sun.shadow.mapSize.setScalar(e.quality > 1 ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035;
  const mesh = (g: Geo, parent: T.Object3D = scene, cast = true) => { const b = g.build(), m = new T.Mesh(b, mat); geos.push(b); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }, many = (g: Geo, n: number, tint = false) => { const b = g.build(), m = new T.InstancedMesh(b, mat, n); geos.push(b); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (tint) for (let i = 0; i < n; i++) m.setColorAt(i, K.set('#fff')); scene.add(m); return m; };
  const picture = (t: T.Texture, w: number, h: number, p: T.Object3D, x: number, y: number, z: number, flat = false, rep = 0) => { if (rep) t.repeat.set(w / rep, h / rep); const m = texMat(t, { roughness: 0.86 }, true), b = new T.PlaneGeometry(w, h), q = new T.Mesh(b, m); geos.push(b); texs.push(m); if (flat) q.rotation.x = -Math.PI / 2; q.position.set(x, y, z); q.receiveShadow = true; p.add(q); return q; };
  // ---------- the building ----------
  const halls: T.Group[] = [], keysOn: T.Mesh[] = [], shutters: (T.Group | null)[] = [];
  for (let h = -1; h < HALLS.length; h++) {
    const G = new T.Group(); G.position.x = h * WIDE; scene.add(G); halls.push(G); const s = h < 0 ? 4 : h, g = new Geo(), post = ['#5a3422', '#103f45', '#1c2b42', '#141a3c', '#4a1f18'][s];
    picture(wallArt(s), WIDE, 6.4, G, 0, 3.2, WALL); picture(s === 0 ? boards() : floorArt(s), WIDE, 11.4, G, 0, 0, 0.95, true, s === 0 ? 6.5 : 6);
    g.box(WIDE, 0.34, 0.16, 0, 0, WALL + 0.1, post).box(WIDE, 0.4, 0.5, 0, 6.3, WALL + 0.1, post).box(WIDE, 0.3, 0.3, 0, -0.16, 6.65, post); for (const x of [-WIDE / 2, WIDE / 2]) g.box(0.5, 6.5, 0.6, x, 0, WALL + 0.25, post).box(0.62, 0.3, 0.74, x, 0, WALL + 0.25, brass, { gloss: 0.8 });
    for (const x of [-4.2, 4.2]) g.rod(0.025, 1.7, x, 6.0, -0.4, dark).cyl(0.62, 0.16, 0.34, x, 4.9, -0.4, [red, teal, '#c0432f', '#5a55b0', '#1f5f86'][s], { seg: 20, gloss: 0.8 }).sph(0.2, x, 4.92, -0.4, '#ffe3a0', { glow: 1.9 });
    if (h >= 0) {
      g.box(13.9, 0.5, 1.26, -0.9, 0.12, BELT, post, { bevel: 0.08 }).box(14, 0.12, 1.5, -0.9, 0.56, BELT, dark); for (const q of [-1, 1]) g.box(14, 0.17, 0.09, -0.9, TOP - 0.15, BELT + q * 0.72, brass, { gloss: 0.8 }); for (let i = 0; i < 8; i++) g.box(0.2, 0.56, 1.4, -7.4 + i * 1.85, 0, BELT, ink);
      // The cash desk swallows whatever reaches the end of the belt.
      g.box(1.9, 2.3, 2.1, CHUTE + 1.1, 0, BELT, '#1f5f86', { bevel: 0.14, gloss: 0.7 }).box(0.14, 1.05, 1.34, CHUTE + 0.13, 0.72, BELT, '#05080f').box(0.1, 0.14, 1.6, CHUTE + 0.1, 1.76, BELT, brass, { gloss: 0.9 }).box(1.96, 0.16, 2.16, CHUTE + 1.1, 2.2, BELT, brass, { gloss: 0.9 }).cyl(0.52, 0.52, 0.12, CHUTE + 1.1, 1.15, BELT + 1.06, milk, { rx: Math.PI / 2, seg: 22 });
      picture(cv(128, 128, (q) => { q.fillStyle = milk; q.fillRect(0, 0, 128, 128); q.fillStyle = '#2c7a5b'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `118px ${DISP}`; q.fillText('$', 64, 70); }), 0.66, 0.66, G, CHUTE + 1.1, 1.15, BELT + 1.13);
      const k = mesh(new Geo().rod(0.11, 0.7, 0, 0, 0, brass, { rx: Math.PI / 2, gloss: 0.95 }).tor(0.36, 0.13, 0.42, 0, 0.42, brass, { gloss: 0.95, seg: 22 }).tor(0.36, 0.13, -0.42, 0, 0.42, brass, { gloss: 0.95, seg: 22 }).sph(0.2, 0, 0, 0.42, brass, { gloss: 0.95 }), G); k.position.set(-7.6, 3.1, WALL + 0.5); keysOn.push(k); g.cyl(0.5, 0.5, 0.16, -7.6, 3.02, WALL + 0.12, dark, { rx: Math.PI / 2, seg: 24 });
      if (h === 0) for (const [x, y, c, r] of [[-7.7, 0, red, 0.2], [-7.6, 0.8, teal, -0.2], [7.7, 0, brass, 0.4]] as const) g.box(0.8, 0.8, 0.8, x, y, 5.6, c, { ry: r, bevel: 0.08 });
      if (h === 1) for (let i = 0; i < 9; i++) g.sph(0.3 + (i % 3) * 0.1, -7.7 + (i % 3) * 0.75, 0.3 + (i % 3) * 0.1, 5.2 + Math.floor(i / 3) * 0.5, HUE[1][i % 4], { gloss: 0.9 });
      if (h === 2) g.cyl(0.6, 0.6, 1.2, -7.6, 0, 5.5, '#5c6b86', { gloss: 0.9 }).cyl(0.6, 0.6, 1.2, 7.6, 0, 5.4, '#c0432f', { gloss: 0.8 }).flat(gearShape(0.7, 12, 0.13, 0.22), 0.16, -6.3, 0.8, 5.6, brass, { gloss: 0.9 });
      if (h === 3) for (const [x, r] of [[-7.6, 0.62], [7.5, 0.5]]) g.sph(r, x, r, 5.5, '#e9dcb0', { gloss: 0.1, glow: 0.22, seg: 18 }).sph(r * 0.3, x + 0.2, r * 1.3, 5.5 + r * 0.75, '#c9b98a', { sz: 0.4, seg: 9 });
    } else { g.box(5.6, 0.03, 0.12, -4.6, 0, -1.3, brass).box(5.6, 0.03, 0.12, -4.6, 0, -4.2, brass); for (let i = 0; i < 4; i++) g.box(1 - i * 0.1, 0.8, 0.9, -7.7 + (i % 2) * 1.05, (i >> 1) * 0.8, 5.5, '#b98f5c', { bevel: 0.03, gloss: 0.1 }).box(0.16, 0.81, 0.92, -7.7 + (i % 2) * 1.05, (i >> 1) * 0.8, 5.5, milk, { bevel: 0.02 }); }
    mesh(g, G);
    if (h > 0) { // a roller shutter hides what is not yours yet
      const B = new T.Group(), G2 = new T.Group(), sg = new Geo(), c = ['', '#1d6a68', '#46607f', '#3c3a7a'][h]; for (let i = 0; i < 13; i++) sg.box(WIDE - 0.7, 0.38, 0.14, 0, i * 0.4, 0, i % 2 ? c : shade(c, 0.9), { bevel: 0.07, gloss: 0.5 }); for (const x of [-1, 1]) sg.box(0.4, 5.6, 0.5, (x * (WIDE - 0.5)) / 2, 0, 0, ink); mesh(sg, B);
      picture(cv(768, 256, (q) => { q.fillStyle = milk; q.fillRect(0, 0, 768, 256); q.strokeStyle = red; q.lineWidth = 12; q.strokeRect(18, 18, 732, 220); q.fillStyle = ink; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `112px ${DISP}`; q.fillText(HALLS[h].name, 384, 104); q.font = `46px ${DISP}`; q.fillStyle = red; q.fillText('Opens when you buy it', 384, 190); }), 4.8, 1.6, B, -4.6, 2.9, 0.12); picture(floorArt(4), WIDE, 7.6, G2, 0, 0, 2.9, true, 6); B.position.set(h * WIDE, 0, -0.9); G2.position.x = h * WIDE; scene.add(B, G2); B.userData.apron = G2; shutters[h] = B;
    }
  }
  // ---------- machines that come and go ----------
  interface Unit { id: string; root: T.Group; born: number; kick: number; mover?: T.Mesh; how?: string; y: number; hall: number; phase: number }
  const units = new Map<string, Unit>(); let t = 0;
  const add = (id: string, m: Made, hall: number, x: number, z: number, pop: boolean) => { const root = new T.Group(); mesh(m.geo, root); root.position.set(spot(hall, x), 0, z); const u: Unit = { id, root, born: pop ? t : -9, kick: 0, y: 0, hall, phase: 0 }; if (m.move) { u.mover = mesh(m.move.geo, root); u.mover.position.set(...m.move.at); u.y = m.move.at[1]; u.how = m.move.how; } scene.add(root); units.set(id, u); return u; };
  const drop = (id: string) => { const u = units.get(id); if (!u) return; u.root.traverse((o) => { const q = (o as T.Mesh).geometry; if (q) { q.dispose(); geos.splice(geos.indexOf(q), 1); } }); u.root.removeFromParent(); units.delete(id); };
  const crate: Made = { geo: new Geo().box(2.4, 1.9, 1.7, 0, 0, 0, '#b98f5c', { bevel: 0.05, gloss: 0.1 }).box(0.3, 1.92, 1.72, 0, 0, 0, milk, { bevel: 0.03 }).box(1.4, 0.8, 0.04, 0, 0.5, 0.86, milk) };
  const heap = many(buttonGeo(0.24, brass), 40), bundles = many(new Geo().box(0.5, 0.15, 0.28, 0, 0, 0, '#3f8f6b', { bevel: 0.03, gloss: 0.2 }).box(0.13, 0.156, 0.29, 0, 0, 0, milk, { bevel: 0.02 }), 60), slats = many(new Geo().box(0.09, 0.05, 1.3, 0, 0, 0, '#3a4866', { bevel: 0.02 }), HALLS.length * 26); heap.castShadow = false; slats.castShadow = false;
  const made = HALLS.map((_, h) => many(part(h), 110, true)), ducks = many(prize(), 6), frauds = many(fraud(), 6), chips = many(new Geo().cyl(0.09, 0.09, 0.035, 0, -0.017, 0, '#ffffff', { seg: 9, gloss: 0.9 }), 220, true), born = new WeakMap<Part, number>(); let load: T.Mesh, away = 0;
  /** Makes the machines on show match the ones that are owned. */
  function sync(pop = true) {
    const want = new Set<string>(), need = (id: string, hall: number, x: number, z: number, m: () => Made) => { want.add(id); if (!units.has(id)) add(id, m(), hall, x, z, pop); };
    for (let h = 0; h < plant.halls; h++) { for (const n of plant.drops(h)) need('d' + h + n, h, DROP_X[n], BELT, () => dropper(h, n)); for (const n of plant.arches(h)) need('a' + h + n, h, ARCH_X[n], BELT, () => arch(h, n)); if (plant.gold(h, 'drop')) need('d' + h + 4, h, DROP_X[4], BELT, () => dropper(h, 4)); if (plant.gold(h, 'arch')) need('a' + h + 2, h, ARCH_X[2], BELT, () => arch(h, 2)); }
    const n = plant.press; need('press' + n, -1, 1.2, -2.7, () => (n ? { geo: pressGeo(n), move: { geo: new Geo().rod(0.2, 1.0, 0, 0.6, 0, steel, { gloss: 0.95 }).cyl(0.52, 0.52, 0.32, 0, -0.14, 0, brass, { seg: 22, gloss: 0.9 }), at: [0, 1.75, 0.05], how: 'press' } } : crate)); if (n) need('table', -1, 3.9, -2.4, () => ({ geo: new Geo().box(2.1, 0.12, 1.5, 0, 0.8, 0, milk, { bevel: 0.03 }).box(2.1, 0.2, 0.08, 0, 0.88, 0.72, brass).box(2.1, 0.2, 0.08, 0, 0.88, -0.72, brass).box(0.08, 0.2, 1.5, 1.02, 0.88, 0, brass).box(0.08, 0.2, 1.5, -1.02, 0.88, 0, brass).box(0.16, 0.8, 0.16, -0.9, 0, 0.6, ink).box(0.16, 0.8, 0.16, 0.9, 0, 0.6, ink).box(0.16, 0.8, 0.16, -0.9, 0, -0.6, ink).box(0.16, 0.8, 0.16, 0.9, 0, -0.6, ink) }));
    if (plant.has('truck00')) { const au = plant.gold(-1, 'truck'), id = au ? 'truck1' : 'truck0', old = units.has(id); need(id, -1, -4.6, -2.75, () => ({ geo: lorry(au) })); if (!old) { load = mesh(new Geo().box(2.6, 1, 1.24, 0, 0, 0, '#c99a5b', { bevel: 0.05, gloss: 0.1 }).box(0.3, 1.02, 1.26, 0, 0, 0, milk, { bevel: 0.03 }), units.get(id)!.root); load.position.set(0.62, 0.76, 0); } }
    for (const id of [...units.keys()]) if (!want.has(id)) drop(id); shutters.forEach((s, h) => { if (s) { const o = plant.open(h); if (o && s.userData.up === undefined) s.userData.up = pop ? t : -9; if (!o) { s.userData.up = undefined; s.visible = s.userData.apron.visible = true; s.scale.y = 1; } } });
  }
  sync(false);
  // ---------- pads ----------
  const ring = (c: string, glow: number, face: string) => new Geo().cyl(0.82, 0.82, 0.05, 0, 0, 0, dark, { seg: 30 }).cyl(0.74, 0.74, 0.08, 0, 0, 0, c, { seg: 30, glow }).cyl(0.56, 0.56, 0.095, 0, 0, 0, face, { seg: 28, glow: glow * 0.45 }).build(), looks = { yes: ring(brass, 0.95, '#ffd77e'), no: ring('#5a7096', 0.1, '#2b3d5e'), gold: ring('#ffd45e', 1.2, '#fff0b8'), shut: ring('#8a6a2a', 0.12, '#3a3326'), tray: ring('#8dffa0', 0.6, '#2c7a5b') }; geos.push(...Object.values(looks));
  const plates = new Map<string, T.Mesh>(); type Look = keyof typeof looks;
  /** Shows a pad under every id in the list and takes the others away. */
  function pads(list: { id: string; x: number; z: number; look: Look }[]) { const live = new Set(list.map((p) => p.id)); for (const [id, m] of plates) if (!live.has(id)) { m.removeFromParent(); plates.delete(id); } for (const p of list) { let m = plates.get(p.id); if (!m) { m = new T.Mesh(looks[p.look], mat); m.receiveShadow = true; m.userData.born = t; scene.add(m); plates.set(p.id, m); } m.geometry = looks[p.look]; m.position.set(p.x, 0.005, p.z); m.userData.on = p.look !== 'no' && p.look !== 'shut'; } }
  // ---------- small flying things ----------
  interface Chip { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: string; home: boolean; r: number; s: number } const bits: Chip[] = [], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function burst(x: number, y: number, z: number, n: number, colors: string[], home = false, power = 1) { if (calm) n = Math.ceil(n / 4); for (let i = 0; i < n && bits.length < 220; i++) { const a = Math.random() * 6.283, v = (1.2 + Math.random() * 2.4) * power; bits.push({ x, y, z, vx: Math.cos(a) * v, vy: 2.6 + Math.random() * 3.4 * power, vz: Math.sin(a) * v, life: home ? 0.9 + Math.random() * 0.35 : 1.3 + Math.random() * 0.5, c: colors[i % colors.length], home, r: Math.random() * 6, s: 0.8 + Math.random() * 0.7 }); } }
  // ---------- you ----------
  const me = new Toy(look, true), P = me.root.position, goal = new T.Vector3(-1.5, 0, 1.6), keys = new Set<string>(); let held: [number, number] | null = null; me.root.scale.setScalar(1.22); me.shadows(true); scene.add(me.root); if (me.pal) scene.add(me.pal); P.copy(goal); const legs = new Stroll(); let focus = P.x, spin = 0; const ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0), nd = new T.Vector2();
  const project = (x: number, y: number, z: number): [number, number, boolean] => { V.set(x, y, z).project(cam); return [(V.x * 0.5 + 0.5) * e.w, (0.5 - V.y * 0.5) * e.h, V.z < 1 && Math.abs(V.x) < 1.12 && Math.abs(V.y) < 1.1]; };
  const partAt = (p: Part) => [spot(p.hall, Math.max(p.from, p.x)), TOP, BELT] as const;
  return {
    me, keys, sync, pads, burst, project, at: P, get focus() { return focus; }, get steps() { return me.steps; },
    get hall() { return Math.max(-1, Math.min(plant.halls - 1, Math.round(P.x / WIDE))); },
    hold(x: number, y: number) { held = [x, y]; }, release() { held = null; },
    /** The golden toy or counterfeit under a finger, if there is one. */
    pick(x: number, y: number) { for (const p of plant.parts) if (p.odd) { const [a, b, c] = partAt(p), [sx, sy, on] = project(a, b + 0.4, c); if (on && Math.hypot(sx - x, sy - y) < Math.max(44, e.h * 0.07)) return p; } return null; },
    partAt, go(x: number, z: number) { goal.set(x, 0, z); },
    kick(ev: Event) { if (ev.k === 'drop') { const u = units.get('d' + ev.hall + ev.d); if (u) u.kick = 1; } else if (ev.k === 'arch') { const u = units.get('a' + ev.hall + ev.a); if (u) u.kick = 1; } else if (ev.k === 'button' || ev.k === 'full') { const u = units.get('press' + plant.press); if (u) u.kick = 1; } }, depart() { away = 0.001; },
    cheer() { me.react('win'); }, dress(c: Cosmetics) { void c; },
    frame(dt: number) {
      t += dt; const w = plant.w, run = plant.has('perk10') ? 9.6 : 6.4, right = plant.halls * WIDE - 8.7;
      let dx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), dz = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp'));
      if (held) { ray.setFromCamera(nd.set((held[0] / e.w) * 2 - 1, 1 - (held[1] / e.h) * 2), cam); const hit = ray.ray.intersectPlane(floor, V); if (hit) goal.copy(hit); }
      const sp = legs.step(dt, P, goal, run, dx, dz, [-WIDE - 7.9, right, -1.15, 5]), yaw = legs.yaw; me.update(dt, sp, yaw); me.followPal(dt, P.x, P.z, yaw);
      for (const u of units.values()) { // machines land with a bounce and give a little kick when they work
        const q = Math.min(1, (t - u.born) / 0.62), s = q < 1 ? 1 - Math.pow(2, -9 * q) * Math.cos(q * 11) : 1; u.kick = Math.max(0, u.kick - dt * 5.5); const k = Math.sin(u.kick * 3.14) * 0.11; u.root.scale.set(s * (1 + k * 0.6), Math.max(0.01, s * (1 - k)), s * (1 + k * 0.6)); u.phase += dt * (u.hall < 0 ? 1 : 1 + plant.wound) * (u.how === 'z' ? 2.4 : 1.5); if (u.root.position.y || q < 1) u.root.position.y = (1 - Math.min(1, q * 2.4)) * 2.6;
        if (u.mover) { if (u.how === 'press') u.mover.position.y = u.y - Math.sin(u.kick * 3.14) * (u.hall < 0 ? 0.52 : 0.3) + (u.hall < 0 ? 0 : 0.05 * Math.sin(t * 4)); else (u.mover.rotation as any)[u.how!] = -u.phase; }
      }
      const truck = units.get('truck1') || units.get('truck0'); if (truck) { const o = w.order; if (away > 0) { away += dt; if (away > 3 && o) away = -1.4; } else if (away < 0) away = Math.min(0, away + dt); const u = away > 0 ? Math.min(1, away / 1.7) ** 2 : away < 0 ? (-away / 1.4) ** 2 : 0; truck.root.position.x = spot(-1, -4.6) - u * 13; truck.root.rotation.z = away ? Math.sin(t * 24) * 0.008 : 0; const f = away > 0 ? 1 : o ? o.have / o.need : 0; load.visible = f > 0.01; load.scale.y = 0.12 + f * 0.95; }
      shutters.forEach((s) => { if (s && s.userData.up !== undefined) { const u = Math.min(1, (t - s.userData.up) / 1.3); s.scale.y = Math.max(0.02, 1 - u * u); s.position.y = u * u * 5.2; s.visible = u < 1; s.userData.apron.visible = false; } });
      halls.forEach((g, i) => { const h = i - 1; g.visible = Math.abs(h * WIDE - focus) < WIDE * 1.7 && (h < 1 || plant.open(h)); }); keysOn.forEach((k) => (k.rotation.z = -(spin += dt * plant.wound * 1.6)));
      // belts, parts, cash and buttons
      let n = 0; const roll = (t * 1.9 * 1) % 0.56; for (let h = 0; h < plant.halls; h++) if (Math.abs(h * WIDE - focus) < WIDE * 1.4) for (let i = 0; i < 25; i++) slats.setMatrixAt(n++, M.makeTranslation(spot(h, -7.8 + i * 0.56 + roll), TOP - 0.06, BELT)); slats.count = n; slats.instanceMatrix.needsUpdate = true;
      const c = made.map(() => 0); let d = 0, f = 0; for (const p of plant.parts) { let b = born.get(p); if (b === undefined) born.set(p, (b = t)); if (Math.abs(p.hall * WIDE - focus) > WIDE * 1.4) continue; const age = t - b, [x, , z] = partAt(p), fall = 1.5 - TOP + 0.05, y = TOP + (age < 0.3 ? fall * (1 - (age / 0.3) ** 2) : age < 0.48 ? Math.sin(((age - 0.3) / 0.18) * 3.14) * 0.09 : 0), s = p.size * (1 + p.arches * 0.05);
        if (p.odd) { const m = p.odd === 'gold' ? ducks : frauds, i = p.odd === 'gold' ? d++ : f++; if (i < 6) m.setMatrixAt(i, M.compose(V.set(x, y + Math.abs(Math.sin(t * 7)) * 0.12, z), Q.setFromEuler(E.set(0, p.odd === 'gold' ? -0.5 : Math.sin(t * 5) * 0.4, Math.sin(t * 9) * 0.09)), S.setScalar(1.35))); continue; }
        const i = c[p.hall]++; if (i >= 110) continue; made[p.hall].setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, p.hall === 0 ? (p.id % 7) * 0.12 - 0.35 : p.hall === 1 ? 0 : 0.35, p.hall === 1 ? -p.x * 2.6 : 0)), S.setScalar(s))); made[p.hall].setColorAt(i, K.set(p.gold ? gold : p.arches === 0 ? RAW[p.hall] : HUE[p.hall][p.id % 4]).multiplyScalar(p.arches > 1 ? 1.25 : 1)); }
      made.forEach((m, h) => { m.count = Math.min(110, c[h]); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); ducks.count = Math.min(6, d); frauds.count = Math.min(6, f); ducks.instanceMatrix.needsUpdate = frauds.instanceMatrix.needsUpdate = true;
      n = 0; if (w.pile >= 1 && !plant.has('perk21')) { const k = Math.min(14, Math.ceil((w.pile / Math.max(1, plant.rate)) / 5)), h = T.MathUtils.clamp(Math.round(focus / WIDE), 0, plant.halls - 1); for (let i = 0; i < k * 2 && n < 60; i++) bundles.setMatrixAt(n++, M.compose(V.set(spot(h, CASH[0] - 0.3 + (i % 2) * 0.6 + ((i * 7) % 5) * 0.02), 0.1 + Math.floor(i / 4) * 0.155, CASH[1] - 0.2 + (i % 4 > 1 ? 0.36 : 0)), Q.setFromEuler(E.set(0, ((i * 13) % 7) * 0.05 - 0.15, 0)), S.setScalar(1))); } bundles.count = n; bundles.instanceMatrix.needsUpdate = true;
      n = Math.min(40, Math.floor(w.tray + 1e-6)); for (let i = 0; i < n; i++) heap.setMatrixAt(i, M.compose(V.set(spot(-1, 3.2 + (i % 4) * 0.47), 0.93 + Math.floor(i / 12) * 0.085, -2.85 + (Math.floor(i / 4) % 3) * 0.45), Q.setFromEuler(E.set(0, i * 1.7, 0)), S.setScalar(1))); heap.count = n; heap.instanceMatrix.needsUpdate = true;
      for (const [, m] of plates) { const q = Math.min(1, (t - m.userData.born) / 0.35), k = q * (m.userData.on ? 1 + Math.sin(t * 5) * 0.045 : 1); m.scale.set(k, 1, k); }
      n = 0; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; if (b.life <= 0) { bits.splice(i, 1); continue; } if (b.home && b.life < 0.72) { const k = Math.min(1, dt * (5 + (0.72 - b.life) * 26)); b.x += (P.x - b.x) * k; b.y += (0.9 - b.y) * k; b.z += (P.z - b.z) * k; } else { b.vy -= 11 * dt; b.x += b.vx * dt; b.y = Math.max(0.06, b.y + b.vy * dt); b.z += b.vz * dt; if (b.y <= 0.06) { b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; } } b.r += dt * 9; const s = b.s * Math.min(1, b.life * 4); chips.setMatrixAt(n, M.compose(V.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r, b.r * 0.7, 0)), S.setScalar(s))); chips.setColorAt(n++, K.set(b.c)); } chips.count = n; chips.instanceMatrix.needsUpdate = true; if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
      // The camera leans the way you walk. A tall screen stands further back.
      focus += (P.x + legs.x * 0.2 - focus) * (1 - Math.exp(-dt * 5)); cam.aspect = e.w / e.h; const D = Math.max(15.3, 11.4 / cam.aspect), up = cam.aspect < 1 ? 0.62 : 0.5; cam.position.set(focus, D * up + 2, D * 0.86 + P.z * 0.18); cam.lookAt(focus, cam.aspect < 1 ? 0.9 : 1.62, -0.9 + P.z * 0.12); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      sun.position.set(focus - 6, 14, 8.5); sun.target.position.set(focus, 0, -1.5); lamp.position.set(focus, 4.4, 0.2); lamp.intensity = w.rush > 0 ? 52 + Math.sin(t * 6) * 8 : 34; lamp.color.set(w.rush > 0 ? '#ff9a4a' : '#ffb45e'); if (hi) e.r.shadowMap.needsUpdate = true; e.lens.draw(scene, cam, dt, { vignette: 0.42 });
    },
    dispose() { me.dispose(); geos.forEach((g) => g.dispose()); texs.forEach((m) => { (m as T.MeshStandardMaterial).map?.dispose(); m.dispose(); }); for (const m of [heap, bundles, slats, ducks, frauds, chips, ...made]) m.dispose(); sun.shadow.dispose(); },
  };
}
export type Yard = ReturnType<typeof yard>;
