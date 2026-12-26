// Loads the sculpted toys and draws them: one material that adds cloth, knit, fur, tin and finishes on the graphics card.
import * as THREE from 'three';
import { patch, cv, shade } from './materials';
import { COLORS } from '../data/items';
import all from '../assets/toys/all.bin?url'; import { unpackMesh } from './toycodec';
/** Each toy up close, in a file of its own. They are fetched when something first shows that toy large. */
const CLOSE: Record<string, string> = Object.fromEntries(Object.entries(import.meta.glob<string>(['../assets/toys/*.bin', '!../assets/toys/all.bin'], { query: '?url', import: 'default', eager: true })).map(([k, u]) => [k.slice(k.lastIndexOf('/') + 1, -4), u]));
export type V3 = [number, number, number];
export interface EyeDef { s: 'L' | 'R'; p: V3; r: number; turn: number; flat: number; look: [number, number]; up: number; low: number; tilt: number; iris: string; size: number }
interface Lod { n: number; tris: number; refs: number; at: number; sec: [number, number, number, number] }
export interface Kit { id: string; joints: Record<string, V3>; eyes: EyeDef[]; tailOf?: string; scale: number; hat: number[]; key: number[]; mouth: number[]; nose: number[]; brow: number[]; top: number; drape: { n: number; w: number; h: number; c: V3; p: number[] }; lods: Lod[]; geo: Record<string, { bare: THREE.BufferGeometry; full: THREE.BufferGeometry; fur: THREE.InstancedBufferGeometry | null }> }
/** Must match tools/bake/rig.ts. */
export const BONES = ['body', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR', 'eyeL', 'eyeR', 'lidL', 'lidR', 'tail'] as const; export type BoneName = (typeof BONES)[number];
export const KITS: Record<string, Kit> = {}; let bin: Uint8Array | null = null;
/** Loads every toy at the size it is drawn in a game. on hears how far along it is, from 0 to 1. */
export async function loadToys(on: (k: number) => void = () => {}): Promise<void> {
  if (bin) return; const r = await fetch(all); if (!r.ok) throw new Error('The toys could not be loaded.'); const b = await bytes(r, on), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))); bin = b.subarray(8 + n); for (const id in head) KITS[id] = { id, geo: {}, ...head[id] };
}
async function bytes(r: Response, on: (k: number) => void): Promise<Uint8Array> {
  if (!r.body?.getReader) return new Uint8Array(await r.arrayBuffer()); const get = r.body.getReader(), parts: Uint8Array[] = []; let n = 0, size = 0;
  for (;;) { const { done, value } = await get.read(); if (done) break; parts.push(value); n += value.length; if (!size && parts[0].length >= 8) size = new DataView(parts[0].buffer, parts[0].byteOffset).getUint32(4, true); if (size) on(Math.min(1, n / size)); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
const near: Record<string, Uint8Array | true> = {}, asked = new Map<string, Promise<void>>(), waiting = new Set<{ kit: Kit; closer(): void }>();
/** Whether this toy can already be drawn up close. */
export const sharp = (id: string) => !!near[id] || !CLOSE[id];
/** Fetches one toy's close-up model. If that fails, the plainer one stays, and the next look tries again. */
export function sharpen(id: string): Promise<void> {
  if (sharp(id)) return Promise.resolve(); let p = asked.get(id); if (p) return p;
  p = fetch(CLOSE[id]).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => { near[id] = new Uint8Array(b); for (const t of [...waiting]) if (t.kit.id === id) { waiting.delete(t); t.closer(); } }).catch(() => { asked.delete(id); }); asked.set(id, p); return p;
}
/** Calls closer() on a toy once its close-up model is here. */
export function wait(t: { kit: Kit; closer(): void }) { waiting.add(t); void sharpen(t.kit.id); }
export const forget = (t: { kit: Kit; closer(): void }) => { waiting.delete(t); };
/** Every close-up not fetched yet, for filling the offline copy while nothing else is happening. */
export const closeUps = () => Object.entries(CLOSE).filter(([id]) => !near[id]).map(([, u]) => u);
export const FUR_SHELLS = 14;
export function kitGeo(k: Kit, lod: number) {
  const key = String(lod); if (k.geo[key]) return k.geo[key]; const L = k.lods[lod], n = L.n, { pos: P, nor: N, col: C, mat: M, skin: S, idx: I } = unpackMesh(lod ? bin!.subarray(L.at) : near[k.id] as Uint8Array, n, L.tris, L.refs), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { pos[i * 3 + j] = P[i * 3 + j] / 10000; nor[i * 4 + j] = N[i * 3 + j]; col[i * 4 + j] = C[i * 3 + j]; } si[i * 4] = S[i * 3]; si[i * 4 + 1] = S[i * 3 + 1]; sw[i * 4 + 1] = S[i * 3 + 2]; sw[i * 4] = 255 - S[i * 3 + 2]; }
  const attrs: Record<string, THREE.BufferAttribute> = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), aCol: new THREE.BufferAttribute(col, 4, true), aMt: new THREE.BufferAttribute(M, 4), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) }, [a, b, c] = L.sec, sph = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  const make = (g: THREE.BufferGeometry, ix: Uint16Array) => { for (const q in attrs) g.setAttribute(q, attrs[q]); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = sph; return g; }; let fur: THREE.InstancedBufferGeometry | null = null; if (!lod) near[k.id] = true; // unpacked, so the download can go
  if (c) { fur = make(new THREE.InstancedBufferGeometry(), I.slice(a + b, a + b + c)) as THREE.InstancedBufferGeometry; }
  return (k.geo[key] = { bare: make(new THREE.BufferGeometry(), I.slice(0, a)), full: make(new THREE.BufferGeometry(), I.slice(0, a + b)), fur });
}
/** Fur shells share the body's vertices; only the number of layers differs. */
export function furGeo(k: Kit, lod: number, shells: number): THREE.InstancedBufferGeometry | null { const id = `fur${lod}-${shells}`, c = (k.geo as any)[id]; if (c) return c; const f = kitGeo(k, lod).fur; if (!f || !shells) return null; const g = new THREE.InstancedBufferGeometry(); for (const q in f.attributes) g.setAttribute(q, f.attributes[q]); g.setIndex(f.index); g.boundingSphere = f.boundingSphere; g.setAttribute('aShell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1)); g.instanceCount = shells; return ((k.geo as any)[id] = g); }

// ---------- close-up texture: height, colour, roughness and chipped paint for each material ----------
let det: THREE.DataArrayTexture | null = null;
function detail(): THREE.DataArrayTexture {
  if (det) return det; const N = 256, L = 9, d = new Uint8Array(N * N * L * 4), rnd = new Float32Array(65536); let sd = 9; for (let i = 0; i < 65536; i++) rnd[i] = (sd = (sd * 16807) % 2147483647) / 2147483647;
  const vn = (x: number, y: number, p: number, s: number) => { const xi = Math.floor(x), yi = Math.floor(y); let f = x - xi, g = y - yi; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a: number, b: number) => rnd[((((a % p) + p) % p) * 157 + (((b % p) + p) % p) * 911 + s * 4391) & 65535]; const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), e = h(xi + 1, yi + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + e) * f * g; };
  const fb = (u: number, v: number, p: number, s: number) => vn(u * p, v * p, p, s) * 0.55 + vn(u * p * 2, v * p * 2, p * 2, s + 1) * 0.3 + vn(u * p * 4, v * p * 4, p * 4, s + 2) * 0.15, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, T = Math.PI * 2, { sin, abs } = Math;
  const F: ((u: number, v: number) => [number, number, number, number])[] = [
    (u, v) => { const f = fb(u, v, 6, 1); return [f, 0.5, 0.35 + f * 0.3, 0]; }, // smooth plastic and vinyl
    (u, v) => { const w = sin(u * T * 28) * sin(v * T * 28), f = fb(u, v, 8, 2); return [0.5 + w * 0.3 + (f - 0.5) * 0.4, 0.44 + f * 0.12 + w * 0.05, 0.5, 0]; }, // woven cloth
    (u, v) => { const w = sin(u * T * 6), f = fb(u, v, 16, 3); return [0.5 + w * 0.36 + (f - 0.5) * 0.25, 0.41 + w * 0.09 + f * 0.11, 0.5, 0]; }, // corduroy
    (u, v) => { const zig = abs(((v * 6) % 1) - 0.5) * 0.95, w = abs(sin((u * 8 + zig) * Math.PI)), f = fb(u, v, 24, 4); return [w * 0.85 + f * 0.12, 0.31 + w * 0.2 + f * 0.05, 0.5, 0]; }, // knitting
    (u, v) => { const f = fb(u, v, 22, 5), g = fb(u, v, 7, 6); return [f, 0.3 + f * 0.26 + g * 0.12, 0.5, 0]; }, // yarn
    (u, v) => { const f = fb(u, v, 4, 7), g = fb(u, v, 5, 8), h = vn(u * 48, v * 48, 48, 9), c = sm(0.63, 0.66, g + (h - 0.5) * 0.12); return [0.35 + f * 0.6 - c * 0.18, 0.47 + f * 0.06, 0.35 + f * 0.3, c]; }, // painted tin with chips
    (u, v) => { const f = fb(u, v, 5, 10), s = vn(u * 6, v * 90, 90, 11); return [0.45 + f * 0.25, 0.42 + f * 0.16, 0.2 + f * 0.45 + s * 0.12, 0]; }, // metal
    (u, v) => { const f = fb(u, v, 18, 12), g = fb(u, v, 5, 13); return [f, 0.38 + g * 0.24, 0.35 + f * 0.3, 0]; }, // leather
    (u, v) => { const f = fb(u, v, 30, 14), g = fb(u, v, 6, 15); return [f, 0.36 + f * 0.16 + g * 0.14, 0.5, 0]; }, // fur
  ];
  F.forEach((f, l) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = f(x / N, y / N), o = (l * N * N + y * N + x) * 4; for (let i = 0; i < 4; i++) d[o + i] = Math.max(0, Math.min(255, q[i] * 255)); } });
  det = new THREE.DataArrayTexture(d, N, N, L); det.format = THREE.RGBAFormat; det.wrapS = det.wrapT = THREE.RepeatWrapping; det.minFilter = THREE.LinearMipmapLinearFilter; det.magFilter = THREE.LinearFilter; det.generateMipmaps = true; det.anisotropy = 4; det.needsUpdate = true; return det;
}
// ---------- finishes from the shop ----------
interface Fin { map: THREE.Texture | null; em: THREE.Texture | null; color: string; rough: number; metal: number; layer: number; hard: boolean; glow: string; glowI: number; scale: number }
const finCache: Record<string, Fin> = {}, S = Math.sin;
export function finish(fin: string, color: number): Fin {
  const key = fin + color; if (finCache[key]) return finCache[key]; const hex = COLORS[color]?.hex || '#e0453a', light = shade(hex, 1.6), dark = shade(hex, 0.6), f: Fin = { map: null, em: null, color: hex, rough: 0.34, metal: 0, layer: 0, hard: true, glow: '#000000', glowI: 0, scale: 1.3 };
  const map = (draw: (c: CanvasRenderingContext2D) => void) => { f.map = cv(256, 256, draw, true); f.color = '#ffffff'; }, fill = (c: CanvasRenderingContext2D, q = hex) => { c.fillStyle = q; c.fillRect(0, 0, 256, 256); };
  switch (fin) {
    case 'clay': f.rough = 1; f.layer = 7; break;
    case 'dots': f.scale = 1.6; f.hard = false; f.rough = 0.5; map((c) => { fill(c); c.fillStyle = light; for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { c.beginPath(); c.arc(32 + x * 64 + (y % 2) * 32, 32 + y * 64, 17, 0, 7); c.fill(); } }); break;
    case 'stripes': f.scale = 1.5; f.hard = false; f.rough = 0.4; map((c) => { fill(c, '#fff6ee'); c.strokeStyle = hex; c.lineWidth = 36; for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * 64 - 7, 270); c.lineTo(i * 64 + 135, -14); c.stroke(); } }); break;
    case 'wood': f.rough = 0.62; f.layer = 6; map((c) => { fill(c, shade(hex, 1.08)); for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(60,25,10,${0.08 + ((i * 37) % 10) * 0.018})`; c.lineWidth = 1 + (i * 7) % 4; const x = (i * 97.3) % 256; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 18, 90, x - 18, 170, x, 256); c.stroke(); } }); break;
    case 'patch': f.rough = 0.95; f.layer = 1; f.scale = 1.5; map((c) => { const k = [hex, light, dark, hex, shade(hex, 1.3)]; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = k[(x * 3 + y * 7 + ((x * y) % 3)) % 5]; c.fillRect(x * 64, y * 64, 64, 64); c.strokeStyle = 'rgba(255,250,235,.85)'; c.setLineDash([8, 6]); c.lineWidth = 3; c.strokeRect(x * 64 + 5, y * 64 + 5, 54, 54); } }); break;
    case 'tin': f.metal = 0.75; f.rough = 0.3; f.layer = 6; f.color = shade(hex, 1.15); break;
    case 'glitter': { const spk = (c: CanvasRenderingContext2D, base: string) => { fill(c, base); for (let i = 0; i < 1500; i++) { c.fillStyle = [light, '#fff', hex, dark, '#ffe7a0'][i % 5]; c.fillRect((i * 97.3) % 256, (i * 57.7) % 256, 2.6, 2.6); } }; f.scale = 2; map((c) => spk(c, hex)); f.metal = 0.3; f.glow = '#ffffff'; f.glowI = 0.4; f.em = cv(256, 256, (c) => { fill(c, '#000'); for (let i = 0; i < 420; i++) { c.fillStyle = i % 3 ? light : '#fff'; c.fillRect((i * 97.3) % 256, (i * 57.7) % 256, 2.6, 2.6); } }, true); break; }
    case 'glow': f.rough = 0.7; f.glow = shade(hex, 1.25); f.glowI = 0.6; break;
    case 'porcelain': f.rough = 0.1; f.scale = 1.7; map((c) => { fill(c, '#fbfaff'); c.strokeStyle = c.fillStyle = shade(hex, 0.85); c.lineWidth = 5; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const X = 64 + x * 128, Y = 64 + y * 128; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(X + Math.cos(k * 1.047) * 21, Y + S(k * 1.047) * 21, 17, 9, k * 1.047, 0, 7); c.fill(); } c.beginPath(); c.arc(X, Y, 50, 0.4, 2.2); c.stroke(); c.beginPath(); c.arc(X, Y, 50, 3.5, 5.3); c.stroke(); } }); break;
    case 'gold': f.color = '#ffc24a'; f.metal = 0.9; f.rough = 0.2; f.layer = 6; f.glow = '#7a4a00'; f.glowI = 0.3; break;
    case 'blueprint': f.rough = 0.8; f.scale = 1.35; f.hard = false; map((c) => { fill(c, '#1f5c9c'); c.strokeStyle = 'rgba(210,232,255,.28)'; c.lineWidth = 1.5; for (let i = 0; i <= 256; i += 21.33) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } c.strokeStyle = '#eaf4ff'; c.lineWidth = 4; for (const [x, y, r] of [[64, 64, 34], [192, 192, 34], [192, 60, 20], [62, 194, 22]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.35, 0, 7); c.stroke(); c.setLineDash([8, 6]); c.beginPath(); c.moveTo(x - r * 1.5, y); c.lineTo(x + r * 1.5, y); c.moveTo(x, y - r * 1.5); c.lineTo(x, y + r * 1.5); c.stroke(); c.setLineDash([]); } }); break;
    case 'copper': f.metal = 0.88; f.rough = 0.24; f.scale = 1.5; map((c) => { fill(c, '#d9773f'); for (let i = 0; i < 46; i++) { const x = (i * 97.3) % 256, y = (i * 57.7) % 256; c.fillStyle = ['#f0a06a55', '#a14e2255', '#5fae9a66'][i % 3]; c.beginPath(); c.ellipse(x, y, 20 + (i % 5) * 6, 9 + (i % 4) * 4, i, 0, 7); c.fill(); } c.fillStyle = '#ffd2a4'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(16 + x * 64, 16 + y * 64, 5, 0, 7); c.fill(); } c.strokeStyle = 'rgba(70,24,8,.55)'; c.lineWidth = 3; for (const k of [0, 64, 128, 192]) { c.strokeRect(k, -4, 64, 264); c.beginPath(); c.moveTo(0, k); c.lineTo(256, k); c.stroke(); } }); f.glow = '#5a1c00'; f.glowI = 0.22; break;
    case 'foil': f.metal = 0.85; f.rough = 0.18; f.scale = 1.4; map((c) => { fill(c, light); for (let i = 0; i < 70; i++) { c.fillStyle = [hex, dark, '#fff', '#ffe7a0'][i % 4] + '88'; const x = (i * 97.3) % 256, y = (i * 57.7) % 256; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 46, y + 14); c.lineTo(x + 12, y + 44); c.fill(); } }); f.glow = hex; f.glowI = 0.12; break;
    case 'prism': { const p = (c: CanvasRenderingContext2D, k: number) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (const h of [0, 1]) { c.fillStyle = `hsl(${(x * 45 + y * 45 + h * 28) % 360} 95% ${k + ((x * 5 + y * 3 + h * 2) % 4) * 7}%)`; c.beginPath(); c.moveTo(x * 32 + (h ? 32 : 0), y * 32 + (h ? 32 : 0)); c.lineTo(x * 32 + 32, y * 32); c.lineTo(x * 32, y * 32 + 32); c.fill(); } }; f.metal = 0.55; f.rough = 0.12; f.scale = 1.6; map((c) => p(c, 52)); f.glow = '#ffffff'; f.glowI = 0.3; f.em = cv(256, 256, (c) => p(c, 26), true); break; }
    case 'galaxy': { const g = (c: CanvasRenderingContext2D) => { fill(c, '#120c2c'); for (let i = 0; i < 12; i++) { const x = (i * 83) % 256, y = (i * 59) % 256; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const q = c.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, 66); q.addColorStop(0, i % 2 ? hex + 'cc' : '#5a4aff99'); q.addColorStop(1, 'transparent'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); } } c.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { c.beginPath(); c.arc((i * 71.7) % 256, (i * 113.3) % 256, i % 7 === 0 ? 2.4 : 1.1, 0, 7); c.fill(); } }; map(g); f.em = cv(256, 256, g, true); f.glow = '#ffffff'; f.glowI = 0.7; f.rough = 0.15; break; }
    default: f.layer = -1; f.hard = false;
  }
  return (finCache[key] = f);
}
let blank: THREE.Texture | null = null; const white = () => (blank ||= cv(4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); }));
export interface EyeLook { iris: string; sclera?: string; pupil?: string; glow?: number }
/** kind: body, or fur for the layered hair. Every toy shares the same shader program. */
export function bodyMat(fin: Fin, eye: EyeLook, o: { flat: boolean; fur?: boolean; ghost?: string; broken?: boolean }): THREE.MeshStandardMaterial {
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), { flat: o.flat }), base = m.onBeforeCompile, C = (h: string) => new THREE.Color(h);
  if (o.broken) m.side = THREE.DoubleSide; if (o.ghost) { m.transparent = true; m.opacity = 0.5; m.depthWrite = false; }
  const u = { uDet: { value: detail() }, uPat: { value: fin.map || white() }, uPatE: { value: fin.em || white() }, uTint: { value: C(fin.color) }, uIris: { value: C(eye.iris) }, uSclera: { value: C(eye.sclera || '#fbf6ec') }, uPupil: { value: C(eye.pupil || '#0b0809') }, uGlow: { value: C(fin.glow).multiplyScalar(fin.glowI) }, uFin: { value: new THREE.Vector4(fin.map ? fin.scale : 0, fin.rough, fin.metal, fin.layer) }, uX: { value: new THREE.Vector4(fin.hard ? 1 : 0, eye.glow || 0, o.ghost ? 1 : 0, o.broken ? 1 : 0) } };
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aCol, aMt; varying vec3 vO, vON, vCol; flat varying vec4 vMt; varying float vNeck;\n${o.fur ? 'attribute float aShell; flat varying float vK;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO = position; vON = normal; vCol = pow(aCol.rgb, vec3(2.2)); vMt = aMt; vNeck = (abs(skinIndex.x - 1.) < .5 ? skinWeight.x : 0.) + (abs(skinIndex.y - 1.) < .5 ? skinWeight.y : 0.);\n${o.fur ? 'vK = aShell; { float ln = aMt.w / 2550.; transformed += normal * aShell * ln + vec3(sin(position.y * 9.) * .35, -.55, cos(position.x * 8.) * .3) * aShell * aShell * ln * .6; }' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uDet; uniform sampler2D uPat, uPatE; uniform vec3 uTint, uIris, uSclera, uPupil, uGlow; uniform vec4 uFin, uX;
varying vec3 vO, vON, vCol; flat varying vec4 vMt; varying float vNeck; ${o.fur ? 'flat varying float vK;' : ''}
float h31(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 ax2(vec3 p, vec3 a){ return a.z >= a.x && a.z >= a.y ? p.xy : a.x > a.y ? p.zy : p.xz; }
vec3 tri3(sampler2D t, vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
const float LAY[11] = float[11](0., 0., 0., 1., 2., 3., 4., 5., 6., 7., 8.);
const float REP[9] = float[9](1.6, 1.3, 2.2, 2.5, 3., .95, 1.2, 2.4, 2.);
const float BMP[9] = float[9](.0016, .0045, .007, .011, .008, .011, .003, .005, .004);
vec4 gDet; float gRough, gMetal, gChip, gSheen; vec3 gEm; vec2 gdH;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ if (uX.w > .5 && vNeck > .06 && vNeck < .94) discard; // a broken toy comes apart at the neck
  int zone = int(vMt.x + .5) / 16, kind = int(vMt.x + .5) - zone * 16; bool tint = zone == 1; gEm = vec3(0.); gRough = vMt.y / 255.; gMetal = vMt.z / 255.; gChip = 0.; gdH = vec2(0.);
  int lay = int(LAY[kind] + .5); bool fin = tint && uFin.w > -.5; if (fin) { lay = int(uFin.w + .5); gRough = uFin.y; gMetal = uFin.z; }
  ${o.fur ? `if (tint && uX.x > .5) discard;
  { vec3 q = vO * 92. + vec3(vn3(vO * 31.), vn3(vO * 29. + 7.), vn3(vO * 33. + 3.)) * 3.2; float fw = length(fwidth(vO)) * 92.; float hh = h31(floor(q) + 3.), d = length(fract(q) - .5 + (hh - .5) * .3), far = smoothstep(.7, 1.9, fw); hh = mix(hh, .5, far); d = mix(d, .28, far); float l = .35 + .5 * vn3(vO * 17.) + .3 * hh; if (vK > l || d > .8 * (1. - vK / l) + .12) discard; diffuseColor.rgb = vCol * mix(.62, 1.14, vK) * (.88 + .24 * hh); }` : 'diffuseColor.rgb = vCol;'}
  if (tint) { diffuseColor.rgb *= uTint; if (uFin.x > 0.) diffuseColor.rgb *= tri3(uPat, vO * uFin.x, vON); gEm = uGlow * vCol; if (uGlow.r > .3 && uFin.x > 0.) gEm *= tri3(uPatE, vO * uFin.x, vON); }
  else if (zone == 2) { diffuseColor.rgb = uIris * vCol * 2.1; gEm = uIris * uX.y; } else if (zone == 3) diffuseColor.rgb = uSclera * vCol; else if (zone == 4) diffuseColor.rgb = uPupil; else if (zone == 6) { diffuseColor.rgb = vec3(1.); gEm = vec3(.8); }
  if (zone < 2 || zone == 5) { vec3 px = dFdx(vO), py = dFdy(vO), a = abs(lay == 5 ? cross(px, py) : vON); float rp = REP[lay]; vec2 uv = ax2(vO, a) * rp, dx = ax2(px, a) * rp, dy = ax2(py, a) * rp; float L = float(lay); gDet = textureGrad(uDet, vec3(uv, L), dx, dy); diffuseColor.rgb *= gDet.g * 2.; gRough = clamp(gRough + (gDet.b - .5) * .5, .06, 1.);
    ${o.fur ? '' : 'gdH = (vec2(textureGrad(uDet, vec3(uv + dx, L), dx, dy).r, textureGrad(uDet, vec3(uv + dy, L), dx, dy).r) - gDet.r) * BMP[lay];'}
    if (lay == 5) { gChip = gDet.a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .285, .27), gChip); gMetal = mix(gMetal, .75, gChip); } }
  gSheen = (kind >= 3 && kind <= 6) || kind == 10 ? (tint && uX.x > .5 ? 0. : .5) : 0.;
  if (uX.z > .5) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .85, 1.), .35); gEm += diffuseColor.rgb * .35; } }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection; vec3 g = sign(dt) * (gdH.x * r1 + gdH.y * r2); normal = normalize(abs(dt) * normal - g); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm; diffuseColor.rgb += gSheen * diffuseColor.rgb * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.5);`);
  }; m.customProgramCacheKey = () => 'toy' + (o.flat ? 1 : 0) + (o.fur ? 1 : 0); return m;
}
