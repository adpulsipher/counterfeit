export const W = 520, H = 400, TAU = Math.PI * 2;
export type C = CanvasRenderingContext2D;
export interface Ctx { win: () => void; hint: (t: string) => void; r: () => number; live: () => any; fix: (i: number, on?: boolean) => void }
export interface Game { draw(c: C, dt: number, t: number): void; down?(x: number, y: number): void; move?(x: number, y: number): void; up?(x: number, y: number): void }
export const P = { ink: '#1b2740', milk: '#f8ecd2', red: '#d6412d', teal: '#24938d', must: '#f2b33a', blue: '#2f77a8', pink: '#e58fa8', plum: '#7a55c4', green: '#6c9f4f', wood: '#a8683c', steel: '#aab0c2' };
export const COL = [P.red, P.blue, P.must, P.teal, P.plum, P.pink, P.green, '#e8762e'];
export const d2 = (a: number, b: number, x: number, y: number) => Math.hypot(a - x, b - y);
export const cl = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function circle(c: C, x: number, y: number, r: number, f: string, s?: string, w = 3) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = w; c.stroke(); } }
export function box(c: C, x: number, y: number, w: number, h: number, r: number, f: string, s?: string, lw = 3) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); if (s) { c.strokeStyle = s; c.lineWidth = lw; c.stroke(); } }
export function text(c: C, s: string, x: number, y: number, size: number, f = P.milk, al: CanvasTextAlign = 'center', disp = true) { c.font = `${size}px ${disp ? '"Londrina Solid"' : '"Familjen Grotesk Variable"'}, sans-serif`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = f; c.fillText(s, x, y); }
/** Solid toy-like shape with a lower lip and a shine. */
export function plump(c: C, path: () => void, f: string, dark = 'rgba(0,0,0,.28)') { c.save(); c.translate(0, 5); c.beginPath(); path(); c.fillStyle = f; c.fill(); c.fillStyle = dark; c.fill(); c.restore(); c.beginPath(); path(); c.fillStyle = f; c.fill(); }
export function wood(c: C, a = '#6d412b', b = '#7a4a32') { c.fillStyle = a; c.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(0, i * 67, W, 65); c.strokeStyle = 'rgba(30,12,20,.16)'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(0, i * 67 + 14 + k * 19); c.bezierCurveTo(170, i * 67 + 20 + k * 19, 350, i * 67 + 6 + k * 19, W, i * 67 + 14 + k * 19); c.stroke(); } } }
export function felt(c: C, a: string) { c.fillStyle = a; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 240; i++) c.fillRect((i * 97.7) % W, (i * 53.3) % H, 2, 9); }
export function gear(c: C, x: number, y: number, r: number, a: number, f: string, n = Math.round(r / 4.6)) { const path = () => { const m = n * 4; for (let i = 0; i <= m; i++) { const q = a + (i / m) * TAU, R = i % 4 < 2 ? r + 5 : r - 5; c.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } }; plump(c, path, f); circle(c, x, y, r * 0.55, 'rgba(0,0,0,.14)'); circle(c, x, y, 8, P.ink); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 4, 0, TAU); c.fill(); }
export function star(c: C, x: number, y: number, r: number, a = 0, k = 0.45, n = 5) { for (let i = 0; i < n * 2; i++) { const q = a - Math.PI / 2 + (i / (n * 2)) * TAU, R = i % 2 ? r * k : r; i ? c.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R) : c.moveTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } c.closePath(); }
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Drag handling for turning things around a centre. */
export function spinner() { let last: number | null = null; return { down(x: number, y: number) { last = Math.atan2(y, x); }, move(x: number, y: number) { if (last === null) return 0; const a = Math.atan2(y, x), d = wrap(a - last); last = a; return d; }, up() { last = null; }, get on() { return last !== null; } }; }
