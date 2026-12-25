import * as THREE from 'three';
import { Geo } from './geo';
import { MODELS } from './props';
import { cv, texMat, toyMat } from './materials';
import { rng } from '../core/geom';

/** Inks used on every printed thing in the game: boxes, tags, leaflets and buttons. */
export const INK = { red: '#d43d2a', blue: '#1f5f86', yellow: '#eeb033', green: '#2c7a5b', board: '#f0e1c0', night: '#16233c', kraft: '#b98f5c' };
const { red, blue, yellow, green, board, night } = INK, DISP = '"Londrina Solid", sans-serif';
type C = CanvasRenderingContext2D;
const disc = (c: C, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const poly = (c: C, f: string, ...p: number[]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
const rays = (c: C, x: number, y: number, n: number, r: number, f: string) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, w = 3.14 / n / 1.9; poly(c, f, x, y, x + Math.cos(a - w) * r, y + Math.sin(a - w) * r, x + Math.cos(a + w) * r, y + Math.sin(a + w) * r); } };
/** Eight toy boxes, each printed in three inks. Origin is the middle of the picture. */
const BOXES: [string, string, string, (c: C) => void][] = [
  ['Rocket', blue, yellow, (c) => { rays(c, 0, 90, 14, 260, 'rgba(240,225,192,.16)'); c.fillStyle = board; c.beginPath(); c.moveTo(0, -92); c.quadraticCurveTo(46, -30, 34, 58); c.lineTo(-34, 58); c.quadraticCurveTo(-46, -30, 0, -92); c.fill(); poly(c, red, -34, 20, -66, 76, -30, 58); poly(c, red, 34, 20, 66, 76, 30, 58); disc(c, 0, -14, 17, red); disc(c, 0, -14, 9, board); poly(c, yellow, -20, 60, 0, 104, 20, 60); }],
  ['Tin Robot', yellow, night, (c) => { c.fillStyle = red; c.fillRect(-58, -48, 116, 98); c.fillStyle = night; c.fillRect(-5, -84, 10, 36); disc(c, 0, -86, 12, night); disc(c, -26, -10, 20, board); disc(c, 26, -10, 20, board); disc(c, -26, -10, 8, night); disc(c, 26, -10, 8, night); c.fillStyle = board; c.fillRect(-34, 22, 68, 14); c.fillStyle = night; for (let i = -2; i < 3; i++) c.fillRect(i * 14 - 1.5, 22, 3, 14); }],
  ['Fox', red, board, (c) => { poly(c, board, -78, -78, -20, -40, 20, -40, 78, -78, 66, 14, 0, 82, -66, 14); poly(c, red, -52, -34, 52, -34, 0, 66); poly(c, night, -8, 60, 8, 60, 0, 78); disc(c, -26, -4, 8, night); disc(c, 26, -4, 8, night); }],
  ['Quack', green, yellow, (c) => { disc(c, -6, 30, 58, yellow); disc(c, 30, -40, 36, yellow); poly(c, red, 60, -48, 98, -32, 60, -22); disc(c, 38, -48, 6, night); poly(c, board, -44, 20, 24, 14, -18, 58); }],
  ['Marbles', night, board, (c) => { for (const [x, y, r, f] of [[-40, -34, 34, red], [38, -46, 28, yellow], [44, 26, 40, blue], [-34, 42, 36, green], [2, -4, 20, board]] as const) { disc(c, x, y, r, f); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r * 0.62, 3.5, 4.6); c.stroke(); } }],
  ['Moon Bear', '#7a3b2e', yellow, (c) => { disc(c, 26, -26, 66, yellow); disc(c, 48, -40, 54, '#7a3b2e'); disc(c, -30, -12, 15, board); disc(c, 22, -12, 15, board); disc(c, -4, 28, 42, board); disc(c, -20, 20, 5, night); disc(c, 12, 20, 5, night); disc(c, -4, 36, 8, night); }],
  ['Diver', '#17706d', red, (c) => { disc(c, 0, 0, 74, yellow); disc(c, 0, 0, 50, night); disc(c, -14, -16, 14, 'rgba(240,225,192,.5)'); c.strokeStyle = yellow; c.lineWidth = 9; c.beginPath(); c.moveTo(0, -50); c.lineTo(0, 50); c.moveTo(-50, 0); c.lineTo(50, 0); c.stroke(); for (let i = 0; i < 8; i++) disc(c, Math.cos(i * 0.785) * 62, Math.sin(i * 0.785) * 62, 5, red); }],
  ['Wind Up', board, red, (c) => { rays(c, 0, 0, 12, 96, 'rgba(212,61,42,.9)'); disc(c, 0, 0, 58, board); c.strokeStyle = night; c.lineWidth = 15; c.beginPath(); c.arc(-20, -22, 17, 0, 7); c.stroke(); c.beginPath(); c.arc(20, -22, 17, 0, 7); c.stroke(); c.fillStyle = night; c.fillRect(-8, -14, 16, 58); }],
];
const paper = (c: C, w: number, h: number, n: number, r: () => number) => { for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(30,18,8,.06)'; c.fillRect(r() * w, r() * h, 1 + r() * 9, 1 + r() * 2); } };
const boxArt = () => cv(1024, 640, (c) => {
  const r = rng(3);
  BOXES.forEach(([name, bg, ink, art], i) => {
    c.save(); c.translate((i % 4) * 256, (i >> 2) * 320); c.beginPath(); c.rect(0, 0, 256, 320); c.clip(); c.fillStyle = bg; c.fillRect(0, 0, 256, 320); c.save(); c.translate(128, 186); art(c); c.restore();
    c.fillStyle = ink; c.fillRect(0, 0, 256, 74); c.fillStyle = bg; let px = 66; c.textAlign = 'center'; c.textBaseline = 'middle'; do c.font = `${(px -= 2)}px ${DISP}`; while (c.measureText(name).width > 224); c.fillText(name, 128, 40);
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, 74, 256, 3); c.strokeStyle = 'rgba(255,244,220,.3)'; c.lineWidth = 5; c.strokeRect(2.5, 2.5, 251, 315); c.restore();
  }); paper(c, 1024, 640, 2600, r);
});
/** Old varnished floorboards running towards the camera. */
export const boards = () => cv(1024, 1024, (c) => {
  const r = rng(9), n = 8, W = 1024 / n;
  for (let i = 0; i < n; i++) { let y = -r() * 500; while (y < 1024) { const L = 420 + r() * 420, k = r(); c.fillStyle = `hsl(${18 + k * 8},${34 + r() * 8}%,${19 + r() * 7}%)`; c.fillRect(i * W, y, W - 3, L - 3);
    for (let j = 0; j < 26; j++) { const x = i * W + r() * (W - 6), a = r() * 0.2; c.strokeStyle = r() < 0.7 ? `rgba(24,10,6,${a})` : `rgba(230,160,100,${a * 0.5})`; c.lineWidth = 0.8 + r() * 2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (r() - 0.5) * 12, y + L * 0.3, x + (r() - 0.5) * 12, y + L * 0.7, x, y + L - 3); c.stroke(); }
    if (r() < 0.5) { const x = i * W + 30 + r() * (W - 60), q = y + 60 + r() * (L - 120); for (let j = 5; j > 0; j--) { c.strokeStyle = `rgba(26,10,6,${0.12 + (5 - j) * 0.07})`; c.lineWidth = 2.4; c.beginPath(); c.ellipse(x, q, j * 3.4, j * 8, 0, 0, 7); c.stroke(); } }
    for (const [x, q] of [[14, 14], [W - 18, 14], [14, L - 18], [W - 18, L - 18]]) disc(c, i * W + x, y + q, 3.2, 'rgba(12,8,10,.75)'); y += L; } }
}, true);
/** Moonlight through a shop window with a sign on it, reading backwards from inside. */
const panes = () => cv(256, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); const g = c.createRadialGradient(128, 128, 20, 128, 128, 150); g.addColorStop(0, '#fff'); g.addColorStop(1, '#6f86c0'); c.fillStyle = g; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.fillRect(40 + i * 61, 34 + j * 65, 54, 58); c.filter = 'blur(2px)'; });

/** The shop after closing: a wall of shelves that every menu and story scene is staged in front of. */
export class ShopSet {
  group = new THREE.Group(); floor: THREE.Mesh; moon: THREE.SpotLight; private eyes: THREE.Mesh; /** Height of the shelf the title stands on. */ static SHELF = 2.36;
  constructor(hi: boolean) {
    const r = rng(21), g = new Geo(), wood = '#5a3422', edge = '#7a4a2e', dark = '#24182a', W = 34, D = 1.7, Z = -3.1, front = Z + D / 2, art: number[] = [], uv: number[] = [], nor: number[] = [], ix: number[] = [];
    for (let i = -11; i <= 11; i++) g.box(1.56, 9, 0.12, i * 1.6, 0, -4.35, i % 2 ? '#1b2a45' : '#1d2e4b', { bevel: 0.05, gloss: 0.2 });
    g.box(W, 0.24, D + 0.1, 0, 0, Z, dark, { gloss: 0.2 }); for (const y of [2.2, 4.75, 7.2]) g.box(W, 0.16, D, 0, y, Z, wood, { gloss: 0.5, bevel: 0.03 }).box(W, 0.2, 0.07, 0, y - 0.02, front + 0.02, edge, { gloss: 0.65, bevel: 0.03 });
    const bay = 3.9; for (let i = -4; i <= 4; i++) { const x = (i + 0.5) * bay, mid = Math.abs(x) < 5; for (const [y, h] of [[0.1, 2.1], [2.3, 2.5], [4.9, 2.4]]) if (!mid || y !== 2.3) g.box(0.16, h, D - 0.06, x, y, Z, wood, { gloss: 0.4, bevel: 0.03 }); for (const y of mid ? [1.98] : [1.98, 4.53]) for (const s of [-1, 1]) g.box(0.3, 0.22, 0.12, x + s * 0.2, y, front - 0.12, edge, { rz: s * 0.7, bevel: 0.03 }); }
    const carton = (x: number, y: number, z: number, s: number, i: number, ry: number, lie = false) => {
      const w = 0.8 * s, h = s, d = 0.42 * s, side = BOXES[i][1]; g.at(x, y, z, ry); if (lie) g.box(h, d, w, 0, 0, 0, side, { bevel: 0.015, gloss: 0.45 }); else g.box(w, h, d, 0, 0, 0, side, { bevel: 0.015, gloss: 0.45 });
      const u = (i % 4) / 4, v = 1 - (i >> 2) / 2, b = art.length / 3, cs = Math.cos(ry), sn = Math.sin(ry), q = d / 2 + 0.004; if (lie) { g.at(); return; }
      for (const [a, k, uu, vv] of [[-w / 2, 0.01, 0, 0.5], [w / 2, 0.01, 0.25, 0.5], [w / 2, h - 0.01, 0.25, 0], [-w / 2, h - 0.01, 0, 0]]) { art.push(x + a * 0.98 * cs + q * sn, y + k, z - a * 0.98 * sn + q * cs); nor.push(sn, 0, cs); uv.push(u + uu * 0.998 + 0.0003, v - vv * 0.998 - 0.0006); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); g.at();
    };
    const loose: [string, number, string?][] = [['bear', 0.62], ['drum', 0.8], ['rocket', 0.62], ['duck', 0.8], ['robot', 0.7], ['globe', 0.7], ['jack', 0.75], ['boat', 0.7], ['ball', 0.8], ['top', 0.9], ['musicbox', 0.8], ['king', 0.62], ['gramophone', 0.62], ['blockstack', 0.6], ['clock', 0.55]]; let n = 0;
    for (let i = -4; i <= 4; i++) [0.24, 2.36, 4.91].forEach((y, row) => {
      const cx = i * bay, top = row === 2 ? 2 : row ? 2.1 : 1.66, title = row === 1 && Math.abs(i) < 2, plain = Math.abs(i) < 1, back = Z - 0.1; let x = cx - bay / 2 + 0.55; if (title) return;
      while (x < cx + bay / 2 - 0.4) { const k = r(); if (k < (hi ? 0.24 : 0.14) && !plain) { const [m, s, c] = loose[n++ % loose.length], q = s * Math.min(1, top / 1.7); g.at(x + 0.32, y, Z + 0.2, (r() - 0.5) * 0.9, q); (MODELS[m] as any)?.(g, c); g.at(); x += 1.25; }
        else if (k < 0.32) x += 0.45; else { const s = (0.95 + r() * 0.5) * Math.min(1, top / 1.6), kind = Math.floor(r() * 8); if (r() < 0.12) { for (let j = 0; j < 3; j++) carton(x + 0.35, y + j * 0.42 * s * 0.8, back, s * 0.8, (kind + j) % 8, (r() - 0.5) * 0.2, true); x += 1.15; } else { carton(x + 0.4 * s - 0.05, y, back + (r() - 0.5) * 0.16, s, kind, (r() - 0.5) * 0.16); x += 0.86 * s + r() * 0.12; } } }
    });
    // a few things left on the floor, clear of where the toys stand
    for (const [m, x, z, a, s] of [['trunk', -6.7, -1.3, 0.3, 0.85], ['nightlight', 4.9, -1.5, -0.2, 0.72], ['ball', -4.75, -1.25, 0, 0.75], ['spool', 6.3, -1.3, 0, 0.7], ['crate', 8.2, -1.2, 0.2, 0.9]] as const) { g.at(x, 0, z, a, s); MODELS[m]?.(g); g.at(); }
    const mesh = new THREE.Mesh(g.build(), toyMat(true)); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(art, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(ix);
    const fronts = new THREE.Mesh(q, texMat(boxArt(), { roughness: 0.5, envMapIntensity: 0.5 }, true)); fronts.receiveShadow = true; this.group.add(fronts);
    this.eyes = new THREE.Mesh(new Geo().sph(0.045, -0.1, 0, 0, '#ff3a22', { glow: 2.4, seg: 10 }).sph(0.045, 0.1, 0, 0, '#ff3a22', { glow: 2.4, seg: 10 }).build(), toyMat(true)); this.eyes.position.set(-7.05, 0.98, -2.75); this.group.add(this.eyes);
    const t = boards(); t.repeat.set(7, 7); t.anisotropy = 8; this.floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), texMat(t, { roughness: hi ? 0.4 : 0.6, envMapIntensity: 0.4 }, true)); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.moon = new THREE.SpotLight('#86a8ff', 210, 40, 0.42, 0.25, 1.4); this.moon.position.set(-9, 8.6, 9); this.moon.target.position.set(-3.4, 1.2, -3); if (hi) { this.moon.castShadow = true; this.moon.map = panes(); this.moon.shadow.mapSize.set(1024, 1024); this.moon.shadow.bias = -0.0008; this.moon.shadow.normalBias = 0.02; }
  }
  /** Something on the shelf is watching. It blinks, and sometimes it is not there. */
  update(t: number) { const k = t % 11; this.eyes.visible = k > 3 && !(k % 2.7 < 0.13); }
}
