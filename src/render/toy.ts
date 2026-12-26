import { featured } from '../data/series';
import {weather} from './scars';
import { assemble } from '../factory/model';
import { unpack } from '../factory/design';
import { animateLegend } from './legendary';
import { Flair, type Reaction } from './flair';
import * as THREE from 'three';
import { Geo, heartShape, starShape, gearShape } from './geo';
import { patch, toyMat, matQuality, cv, shade } from './materials';
import { COLORS, type Cosmetics } from '../data/items';
import { KITS, BONES, kitGeo, furGeo, finish, bodyMat, sharp, wait, forget, type Kit, type BoneName, type EyeLook } from './toykit';

const S = (n: number) => Math.sin(n), PI = Math.PI;
// ---------- hats, keys and pals (origin = top of the head / key hub / ground) ----------
export function hatGeo(id: string, hex: string): THREE.BufferGeometry | null {
  const g = new Geo(), h2 = shade(hex, 0.62);
  switch (id) {
    case 'party': g.cyl(0.25, 0.02, 0.5, 0, -0.03, 0, '#f0c23a', { seg: 16 }); for (let i = 0; i < 3; i++) g.tor(0.2 - i * 0.06, 0.018, 0, 0.08 + i * 0.13, 0, ['#e0453a', '#3d6fe0', '#2f9e57'][i], { rx: PI / 2 }); g.sph(0.08, 0, 0.49, 0, '#f284b6'); break;
    case 'beanie': g.dome(0.4, 0, -0.14, 0, h2, { sy: 0.85, gloss: 0 }); g.tor(0.385, 0.07, 0, -0.12, 0, '#fff1df', { rx: PI / 2, gloss: 0 }); g.sph(0.12, 0, 0.24, 0, '#fff1df', { gloss: 0 }); break;
    case 'paper': { const p = '#f7f3e6'; g.box(0.8, 0.2, 0.34, 0, -0.06, 0, p, { bevel: 0.04, gloss: 0 }); g.add(new THREE.ConeGeometry(0.3, 0.4, 4), 0, 0.22, 0, '#fffdf4', { ry: PI / 4, sz: 0.55, gloss: 0 }); g.box(0.5, 0.02, 0.36, 0, 0.02, 0, '#3d6fe0', { gloss: 0 }); break; }
    case 'bow': g.sph(0.09, 0, 0.05, 0.06, '#c4304a'); for (const s of [-1, 1]) { g.cyl(0.03, 0.2, 0.28, s * 0.17, -0.09, 0.06, '#e8455f', { rz: -s * PI / 2, sz: 0.5 }); g.box(0.1, 0.24, 0.04, s * 0.09, -0.18, 0.12, '#d63a55', { rz: s * 0.4 }); } break;
    case 'thimble': g.cyl(0.33, 0.24, 0.42, 0, -0.08, 0, '#c9ccd8', { gloss: 0.95 }); g.tor(0.33, 0.035, 0, -0.06, 0, '#aeb2c2', { rx: PI / 2, gloss: 0.95 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + r * 0.35, R = 0.31 - r * 0.03; g.sph(0.018, Math.cos(a) * R, 0.06 + r * 0.09, S(a) * R, '#8a8ea2', { seg: 6 }); } break;
    case 'flower': for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.sph(0.14, Math.cos(a) * 0.2, 0.05, S(a) * 0.2, '#fff6fb', { sy: 0.35, gloss: 0 }); } g.sph(0.12, 0, 0.08, 0, '#f5b93a', { sy: 0.6, gloss: 0 }); g.sph(0.13, 0.28, 0, 0.14, '#4c9a52', { sy: 0.3, gloss: 0 }); break;
    case 'propeller': g.dome(0.38, 0, -0.13, 0, '#e0453a', { sy: 0.8 }); for (let i = 0; i < 3; i++) g.tor(0.36, 0.03, 0, -0.1, 0, i % 2 ? '#f5c93a' : '#3d6fe0', { rx: PI / 2 + i * 0.01 }); g.box(0.42, 0.04, 0.3, 0, -0.13, 0.36, '#3d6fe0'); g.rod(0.025, 0.2, 0, 0.24, 0, '#d9d9e6'); g.sph(0.045, 0, 0.36, 0, '#f5c93a'); g.box(0.62, 0.03, 0.12, 0, 0.32, 0, '#f5c93a', { ry: 0.5, bevel: 0.01 }); break;
    case 'cowboy': g.cyl(0.62, 0.62, 0.05, 0, -0.08, 0, '#9a6236', { seg: 20, sz: 0.85, gloss: 0.1 }); for (const s of [-1, 1]) g.cap(0.06, 0.6, s * 0.56, -0.01, 0, '#9a6236', { rx: PI / 2, gloss: 0.1 }); g.cyl(0.33, 0.25, 0.34, 0, -0.06, 0, '#a86c3c', { gloss: 0.1 }); g.tor(0.33, 0.035, 0, 0, 0, '#5a3420', { rx: PI / 2 }); g.flat(starShape(0.1), 0.03, 0, 0.1, 0.3, '#f5c93a', { rx: -0.2 }); break;
    case 'chef': g.cyl(0.32, 0.32, 0.22, 0, -0.1, 0, '#fdfbff', { gloss: 0 }); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; g.sph(0.18, Math.cos(a) * 0.23, 0.24, S(a) * 0.23, '#fdfbff', { gloss: 0 }); } g.sph(0.24, 0, 0.31, 0, '#fdfbff', { gloss: 0 }); break;
    case 'acorn': g.dome(0.44, 0, -0.16, 0, '#7a4a28', { sy: 0.75, gloss: 0 }); for (let r = 0; r < 3; r++) for (let i = 0; i < 10 - r * 2; i++) { const a = i / (10 - r * 2) * 6.28 + r * 0.3, R = 0.4 - r * 0.11; g.sph(0.07, Math.cos(a) * R, -0.08 + r * 0.1, S(a) * R, '#8f5a33', { seg: 6, sy: 0.6, gloss: 0 }); } g.rod(0.035, 0.18, 0.02, 0.24, 0, '#5a3420', { rz: -0.3 }); break;
    case 'teacup': g.lathe([[0.2, 0.34], [0.32, 0.26], [0.38, 0], [0.4, -0.1], [0.36, -0.1], [0.3, 0.2]], 0, 0, 0, '#fdfbff', { gloss: 0.9 }); g.tor(0.385, 0.022, 0, -0.06, 0, '#3d6fe0', { rx: PI / 2 }); g.tor(0.12, 0.03, 0.42, 0.1, 0, '#fdfbff', { gloss: 0.9 }); g.cyl(0.16, 0.16, 0.05, 0, 0.32, 0, '#fdfbff'); for (let i = 0; i < 6; i++) g.sph(0.04, Math.cos(i * 1.047) * 0.35, 0.08, S(i * 1.047) * 0.35, '#e0557a', { seg: 6 }); break;
    case 'tophat': g.cyl(0.5, 0.5, 0.05, 0, -0.09, 0, '#26233a', { seg: 20 }); g.cyl(0.3, 0.34, 0.5, 0, -0.05, 0, '#2d2a44', { seg: 20 }); g.cyl(0.312, 0.318, 0.1, 0, 0, 0, '#c4304a', { seg: 20 }); break;
    case 'phones': g.tor(0.47, 0.045, 0, -0.42, 0, '#33304a', { sy: 1.05 }); for (const s of [-1, 1]) { g.cyl(0.17, 0.17, 0.14, s * 0.5, -0.5, 0, h2, { rz: PI / 2 }); g.cyl(0.11, 0.11, 0.17, s * 0.5, -0.5, 0, '#fff1df', { rz: PI / 2, glow: 0.2 }); } break;
    case 'viking': g.dome(0.41, 0, -0.16, 0, '#a9adbd', { sy: 0.85, gloss: 0.9 }); g.tor(0.4, 0.05, 0, -0.14, 0, '#8a5a3a', { rx: PI / 2 }); g.box(0.07, 0.04, 0.8, 0, 0.15, 0, '#8a5a3a', { sy: 0.6 }); for (const s of [-1, 1]) { g.cyl(0.11, 0.07, 0.2, s * 0.44, -0.06, 0, '#f3e6cc', { rz: -s * 1 }); g.cyl(0.07, 0.01, 0.28, s * 0.58, 0.05, 0, '#fff6e2', { rz: -s * 0.15 }); } break;
    case 'mushroom': g.cyl(0.2, 0.16, 0.2, 0, -0.1, 0, '#fff1df', { gloss: 0.1 }); g.dome(0.5, 0, 0.04, 0, '#d6382f', { sy: 0.72, gloss: 0.7 }); g.cyl(0.5, 0.48, 0.03, 0, 0.02, 0, '#ffe3cf', { seg: 16 }); for (const [a, r, s] of [[0, 0.32, 0.09], [1.4, 0.36, 0.07], [2.7, 0.3, 0.1], [4, 0.36, 0.08], [5.2, 0.3, 0.07], [0, 0, 0.11]]) g.sph(s, Math.cos(a) * r, 0.04 + Math.sqrt(1 - (r / 0.5) ** 2) * 0.35, S(a) * r, '#fff8ef', { sy: 0.4, seg: 8 }); break;
    case 'horn': for (let i = 0; i < 7; i++) g.tor(0.1 - i * 0.0135, 0.035 - i * 0.003, 0, 0.0 + i * 0.075, 0.2 + i * 0.03, i % 2 ? '#ffd9f0' : '#fff6c9', { rx: PI / 2 + 0.3, seg: 12, gloss: 0.9, glow: 0.18 }); g.sph(0.03, 0, 0.53, 0.42, '#fff', { glow: 0.5 }); for (const s of [-1, 1]) g.cyl(0.1, 0.01, 0.24, s * 0.28, -0.08, 0, '#fff6fb', { rz: -s * 0.35 }); for (let i = 0; i < 5; i++) g.sph(0.12, 0, 0.02 - i * 0.09, -0.1 - i * 0.09, ['#ff8fc0', '#c68bff', '#7fc4ff', '#8ff0c8', '#ffe08a'][i], { gloss: 0.1 }); break;
    case 'candle': g.cyl(0.38, 0.38, 0.2, 0, -0.1, 0, '#f6d7e4'); g.cyl(0.28, 0.28, 0.17, 0, 0.1, 0, '#fff6fb'); for (let i = 0; i < 9; i++) g.sph(0.055, Math.cos(i * 0.698) * 0.37, 0.09, S(i * 0.698) * 0.37, '#e8557f', { seg: 7 }); for (let i = 0; i < 3; i++) { const a = i * 2.09; g.rod(0.025, 0.18, Math.cos(a) * 0.14, 0.35, S(a) * 0.14, ['#3d6fe0', '#f5c93a', '#2f9e57'][i]); g.sph(0.045, Math.cos(a) * 0.14, 0.49, S(a) * 0.14, '#ffb23a', { sy: 1.6, glow: 1.4, seg: 7 }); } break;
    case 'fishbowl': g.tor(0.3, 0.05, 0, -0.04, 0, '#bfe9f5', { rx: PI / 2, gloss: 1 }); g.sph(0.36, 0, 0.24, 0, '#5cc3dd', { gloss: 1, sy: 0.85 }); g.tor(0.22, 0.03, 0, 0.5, 0, '#d8f6ff', { rx: PI / 2, gloss: 1 }); g.sph(0.1, 0.1, 0.28, 0.31, '#ff8a2a', { sx: 1.4, sz: 0.6, glow: 0.25 }); g.cyl(0.09, 0.01, 0.12, -0.08, 0.22, 0.32, '#ff8a2a', { rz: -PI / 2, sz: 0.4, glow: 0.25 }); g.sph(0.018, 0.17, 0.31, 0.37, '#222', { seg: 6 }); break;
    case 'antlers': for (const s of [-1, 1]) { g.cap(0.035, 0.34, s * 0.2, 0.12, 0, '#9a6238', { rz: -s * 0.45 }); g.cap(0.028, 0.2, s * 0.36, 0.2, 0, '#9a6238', { rz: -s * 1.15 }); g.cap(0.026, 0.18, s * 0.25, 0.36, 0, '#9a6238', { rz: s * 0.3 }); [[0.2, 0.02], [0.3, 0.13], [0.45, 0.24], [0.29, 0.29], [0.22, 0.46]].forEach(([x, y], i) => g.sph(0.045, s * x, y, 0.045, ['#ff4d5e', '#6dff9a', '#ffe04a', '#4dd0ff'][i % 4], { glow: 1.3, seg: 7 })); } g.tor(0.33, 0.03, 0, -0.1, 0, '#d9433b', { rx: PI / 2 }); break;
    case 'bloom': g.tor(0.35, 0.045, 0, -0.06, 0, '#5a8a45', { rx: PI / 2 }); for (let i = 0; i < 9; i++) { const a = i * 0.698, x = Math.cos(a) * 0.36, z = S(a) * 0.36, c = i % 3 ? '#ffb3d1' : '#fff3f7'; for (let k = 0; k < 5; k++) g.sph(0.055, x + Math.cos(k * 1.257) * 0.065, -0.01 + S(k * 1.257) * 0.065, z, c, { seg: 6, sz: 0.6 }); g.sph(0.035, x * 1.13, -0.01, z * 1.13, '#ffd84a', { glow: 0.4, seg: 6 }); } break;
    case 'sunhat': g.cyl(0.62, 0.58, 0.05, 0, -0.1, 0, '#f0cf83', { gloss: 0.1, seg: 24 }); for (let i = 0; i < 4; i++) g.tor(0.6 - i * 0.07, 0.012, 0, -0.04, 0, '#d9ad58', { rx: PI / 2, seg: 24 }); g.dome(0.35, 0, -0.06, 0, '#f0cf83', { sy: 0.9, gloss: 0.1 }); g.tor(0.35, 0.045, 0, -0.01, 0, '#ff6f61', { rx: PI / 2 }); g.sph(0.09, 0.3, 0.02, 0.22, '#fff'); g.sph(0.045, 0.34, 0.03, 0.27, '#ffc23a', { glow: 0.4 }); break;
    case 'pumpkin': for (let i = 0; i < 9; i++) { const a = i * 0.698; g.sph(0.2, Math.cos(a) * 0.21, 0.08, S(a) * 0.21, i % 2 ? '#f08a24' : '#e8761a', { sy: 1.05 }); } g.cyl(0.06, 0.035, 0.2, 0, 0.24, 0, '#4e7a35', { rz: 0.25 }); g.sph(0.1, 0.14, 0.28, 0, '#6bb34a', { sy: 0.25, sx: 1.4 }); for (const s of [-1, 1]) g.add(new THREE.ConeGeometry(0.06, 0.09, 3), s * 0.12, 0.13, 0.395, '#ffe07a', { glow: 1.3 }); for (let i = -2; i < 3; i++) g.box(0.045, 0.045, 0.03, i * 0.06, -0.03 + Math.abs(i) * 0.018, 0.4 - Math.abs(i) * 0.012, '#ffe07a', { glow: 1.3 }); break;
    case 'crown': g.cyl(0.34, 0.37, 0.16, 0, -0.1, 0, '#ffc23a', { gloss: 1, seg: 20, glow: 0.12 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.cyl(0.1, 0.01, 0.24, Math.cos(a) * 0.32, 0.04, S(a) * 0.32, '#ffc23a', { gloss: 1, glow: 0.12, seg: 4 }); g.sph(0.045, Math.cos(a) * 0.32, 0.29, S(a) * 0.32, ['#ff4d5e', '#4dd0ff', '#6dff9a'][i % 3], { glow: 0.6, seg: 8 }); g.sph(0.05, Math.cos(a + 0.52) * 0.37, -0.01, S(a + 0.52) * 0.37, ['#ff4d5e', '#b36bff'][i % 2], { glow: 0.4, seg: 8 }); } g.sph(0.27, 0, 0.02, 0, '#a42a4a', { sy: 0.7, gloss: 0 }); break;
    case 'castle': g.cyl(0.4, 0.4, 0.14, 0, -0.1, 0, '#6bb35a', { gloss: 0, seg: 18 }); g.box(0.36, 0.28, 0.3, 0, 0.02, 0, '#d8d3ea'); for (const [x, z, h] of [[-0.2, -0.16, 0.42], [0.2, -0.16, 0.5], [-0.2, 0.16, 0.36], [0.2, 0.16, 0.36]]) { g.cyl(0.075, 0.075, h, x, 0.02, z, '#efeaff', { seg: 10 }); g.cyl(0.11, 0.01, 0.17, x, 0.02 + h, z, '#8450cf', { seg: 10 }); } g.box(0.1, 0.14, 0.02, 0, 0.02, 0.16, '#5a3420'); for (const x of [-0.09, 0.09]) g.box(0.04, 0.06, 0.02, x, 0.2, 0.155, '#ffd77a', { glow: 1 }); g.rod(0.01, 0.16, 0.2, 0.76, -0.16, '#fff'); g.box(0.12, 0.07, 0.01, 0.26, 0.78, -0.16, '#e0453a'); break;
    case 'hardhat': case 'goldhat': { // a shell that stands clear of the head, with a peak you can see from across a room
      const au = id === 'goldhat', c = au ? '#ffb92e' : '#e8582b', trim = au ? '#fff0bd' : '#f6ead0', o = au ? { gloss: 1, glow: 0.12 } : { gloss: 0.7 };
      g.dome(0.47, 0, -0.1, 0, c, { sy: 0.8, seg: 24, ...o }).cyl(0.57, 0.55, 0.05, 0, -0.13, 0.05, c, { seg: 26, sz: 1.14, ...o }).tor(0.475, 0.032, 0, -0.06, 0, trim, { rx: PI / 2, seg: 26, ...o });
      if (!au) { for (const x of [-0.15, 0, 0.15]) g.tor(0.47 - Math.abs(x) * 0.36, 0.034, x, -0.1, 0, trim, { ry: PI / 2, sy: 0.84, seg: 24 }); g.cyl(0.11, 0.11, 0.09, 0, 0.06, 0.45, '#1a2640', { rx: PI / 2 }).cyl(0.082, 0.082, 0.1, 0, 0.06, 0.46, '#fff3c0', { rx: PI / 2, glow: 1.1 }); }
      else { g.flat(gearShape(0.36, 14, 0.11, 0.17), 0.09, 0, 0.22, 0, '#ffcf55', { ry: PI / 2, ...o }).flat(gearShape(0.16, 9, 0.05, 0.05), 0.06, 0, 0.09, 0.45, '#fff0bd', { rx: -0.3, gloss: 1 }).sph(0.07, 0, 0.095, 0.51, '#e0342c', { gloss: 1, glow: 0.5, seg: 10 }); for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35; g.sph(0.042, Math.cos(a) * 0.5, -0.05, S(a) * 0.5, ['#4dd0ff', '#ff5d5d', '#7dffa0'][i % 3], { glow: 0.7, seg: 8 }); } }
      break; }
    case 'chimney': { g.cyl(0.36, 0.36, 0.09, 0, -0.12, 0, '#6b3426', { seg: 18 }); g.cyl(0.3, 0.2, 0.52, 0, -0.04, 0, '#b04a30', { seg: 16, gloss: 0.15 }); for (let r = 0; r < 4; r++) g.tor(0.293 - r * 0.026, 0.011, 0, 0.05 + r * 0.115, 0, '#e9cfa8', { rx: PI / 2, seg: 20, gloss: 0 }); g.tor(0.205, 0.045, 0, 0.47, 0, '#1a2640', { rx: PI / 2 }); g.cyl(0.17, 0.17, 0.02, 0, 0.47, 0, '#ff8a3a', { glow: 1 }); for (const [x, y, z, r] of [[0.02, 0.6, 0, 0.12], [-0.12, 0.7, 0.04, 0.14], [0.07, 0.78, -0.05, 0.13], [-0.03, 0.9, 0.02, 0.1]]) g.sph(r, x, y, z, '#e9eef6', { gloss: 0, glow: 0.12 }); break; }
    default: return null;
  }
  return g.build();
}
export function keyGeo(id: string): THREE.BufferGeometry {
  const g = new Geo(), br = '#e8b04a', o = { gloss: 0.95, glow: 0.05 }; g.rod(0.05, 0.26, 0, 0, -0.1, br, { rx: PI / 2, ...o }); const z = -0.27;
  switch (id) {
    case 'flake': for (let i = 0; i < 6; i++) { const a = i * 1.047; g.cap(0.022, 0.24, Math.cos(a) * 0.12, S(a) * 0.12, z, '#dff6ff', { rz: a - PI / 2, ...o, glow: 0.35 }); for (const s of [-1, 1]) g.cap(0.015, 0.08, Math.cos(a + s * 0.2) * 0.19, S(a + s * 0.2) * 0.19, z, '#9fe0ff', { rz: a - PI / 2 - s * 0.8, glow: 0.35 }); } g.sph(0.05, 0, 0, z, '#fff', { glow: 0.5 }); break;
    case 'fan': for (let i = 0; i < 7; i++) { const a = 0.35 + i * 0.41; g.box(0.075, 0.27, 0.018, Math.cos(a) * 0.17, S(a) * 0.17 - 0.2, z, i % 2 ? '#ffd3e2' : '#ff7fa8', { rz: a - PI / 2 }); } g.sph(0.05, 0, -0.08, z, '#ffc23a', o); break;
    case 'sun': g.sph(0.14, 0, 0, z, '#ffc93a', { sz: 0.5, glow: 0.7 }); for (let i = 0; i < 10; i++) { const a = i * 0.628; g.cap(0.02, i % 2 ? 0.05 : 0.09, Math.cos(a) * 0.22, S(a) * 0.22, z, '#ff9b2a', { rz: a - PI / 2, glow: 0.7 }); } break;
    case 'leaf': [[0, 0.3, 0], [0.24, 0.12, -1.1], [-0.24, 0.12, 1.1], [0.16, -0.1, -2], [-0.16, -0.1, 2]].forEach(([x, y, r]) => g.sph(0.12, x * 0.62, y * 0.62, z, '#e2562a', { sx: 0.62, sy: 1.35, sz: 0.25, rz: r, gloss: 0.6 })); g.cap(0.018, 0.2, 0, -0.17, z, '#8a4a24'); break;
    case 'heart': g.flat(heartShape(0.18), 0.05, 0, 0, z, '#e8455f', o); break;
    case 'star': g.flat(starShape(0.24), 0.05, 0, 0, z, '#f5c93a', o); break;
    case 'ring': g.tor(0.17, 0.035, 0, 0.02, z, '#c9ccd8', o); g.sph(0.06, 0, -0.15, z, '#c9ccd8', o); break;
    case 'butterfly': for (const s of [-1, 1]) { g.sph(0.15, s * 0.15, 0.09, z, '#5aa9ff', { sz: 0.25, rz: s * 0.5, ...o }); g.sph(0.1, s * 0.12, -0.1, z, '#f284b6', { sz: 0.25, ...o }); } g.cap(0.035, 0.24, 0, 0, z, '#33263a'); break;
    case 'gear': g.flat(gearShape(0.23, 9, 0.055, 0.08), 0.06, 0, 0, z, '#b98a4a', o); break;
    case 'clover': for (let i = 0; i < 4; i++) g.sph(0.115, Math.cos(i * 1.571 + 0.785) * 0.14, S(i * 1.571 + 0.785) * 0.14, z, '#3fae5c', { sz: 0.35, ...o }); break;
    case 'bone': g.cap(0.05, 0.3, 0, 0, z, '#fdf6e4', { rz: PI / 2 }); for (const s of [-1, 1]) for (const k of [-1, 1]) g.sph(0.07, s * 0.2, k * 0.055, z, '#fdf6e4'); break;
    case 'wings': for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.cap(0.05, 0.3 - i * 0.05, s * (0.2 - i * 0.012), 0.12 - i * 0.085, z, '#fdfbff', { rz: s * (PI / 2 + 0.55 - i * 0.22), sz: 0.5, glow: 0.12 }); break;
    case 'bolt': { const s = new THREE.Shape(); [[-0.02, 0.3], [0.14, 0.3], [0.05, 0.06], [0.17, 0.06], [-0.1, -0.32], [-0.02, -0.04], [-0.15, -0.04]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); g.flat(s, 0.06, 0, 0, z, '#ffe04a', { glow: 1.1 }); break; }
    case 'wrench': g.cap(0.045, 0.3, 0, -0.02, z, '#b9c3d2', o); for (const [y, r] of [[0.2, 0.3], [-0.24, PI + 0.3]] as [number, number][]) g.add(new THREE.TorusGeometry(0.085, 0.036, 7, 14, PI * 1.45), 0, y, z, '#b9c3d2', { rz: r - 0.35 * PI + 0.35, ...o }); g.box(0.05, 0.2, 0.1, 0, -0.12, z, '#d6412d', { bevel: 0.02 }); break;
    case 'valve': g.tor(0.2, 0.036, 0, 0, z, '#d6412d', { seg: 24, gloss: 0.8 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 + PI / 2; g.rod(0.022, 0.18, Math.cos(a) * 0.1, S(a) * 0.1, z, '#d6412d', { rz: a - PI / 2, gloss: 0.8 }); g.sph(0.044, Math.cos(a) * 0.2, S(a) * 0.2, z, '#d6412d', { gloss: 0.8, seg: 9 }); } g.sph(0.06, 0, 0, z, br, o); break;
    default: for (const s of [-1, 1]) { g.tor(0.1, 0.042, s * 0.13, 0, z, br, { sx: 1.1, ...o }); } g.sph(0.06, 0, 0, z, br, o);
  }
  return g.build();
}
export function palGeo(id: string): THREE.BufferGeometry | null {
  const g = new Geo();
  switch (id) {
    case 'marble': g.sph(0.17, 0, 0.17, 0, '#45cfe0', { gloss: 1, seg: 18 }); g.sph(0.12, 0.03, 0.2, 0.06, '#f284b6', { gloss: 1, glow: 0.3 }); break;
    case 'snail': g.cap(0.07, 0.3, 0, 0.07, 0.03, '#c9a27a', { rx: PI / 2 }); g.tor(0.1, 0.07, 0, 0.2, -0.04, '#e08a5a', { ry: PI / 2 }); g.sph(0.06, 0, 0.2, -0.04, '#f0b07a'); for (const s of [-1, 1]) { g.rod(0.012, 0.14, s * 0.04, 0.19, 0.2, '#c9a27a'); g.sph(0.026, s * 0.04, 0.27, 0.2, '#33263a', { seg: 6 }); } break;
    case 'duckling': g.sph(0.17, 0, 0.18, 0, '#ffd84a', { sz: 1.2 }); g.sph(0.12, 0, 0.38, 0.1, '#ffd84a'); g.cyl(0.05, 0.02, 0.1, 0, 0.33, 0.22, '#f08332', { rx: PI / 2 }); for (const s of [-1, 1]) { g.sph(0.02, s * 0.06, 0.42, 0.2, '#222', { seg: 6 }); g.sph(0.09, s * 0.15, 0.2, -0.02, '#f5c22a', { sx: 0.4 }); } break;
    case 'mouse': g.sph(0.17, 0, 0.14, 0, '#a7a3b8', { sz: 1.4, sy: 0.8 }); for (const s of [-1, 1]) { g.cyl(0.08, 0.08, 0.02, s * 0.1, 0.25, 0.1, '#f0a8b8', { rx: 1.3 }); g.sph(0.02, s * 0.06, 0.18, 0.22, '#222', { seg: 6 }); } g.sph(0.028, 0, 0.13, 0.25, '#e0557a', { seg: 6 }); g.cap(0.014, 0.3, 0, 0.12, -0.36, '#f0a8b8', { rx: PI / 2 - 0.3 }); g.tor(0.05, 0.018, 0.05, 0.36, -0.05, '#e8b04a'); g.tor(0.05, 0.018, -0.05, 0.36, -0.05, '#e8b04a'); break;
    case 'puppy': { const c = '#ff6f91', o = { gloss: 1 }; g.cap(0.08, 0.18, 0, 0.27, 0, c, { rx: PI / 2, ...o }); for (const s of [-1, 1]) for (const z of [-0.13, 0.13]) g.cap(0.055, 0.12, s * 0.06, 0.12, z, c, o); g.cap(0.07, 0.1, 0, 0.42, 0.18, c, o); g.cap(0.05, 0.08, 0, 0.42, 0.3, c, { rx: PI / 2, ...o }); for (const s of [-1, 1]) g.cap(0.045, 0.1, s * 0.08, 0.52, 0.16, c, { rz: s * 0.3, ...o }); g.cap(0.03, 0.18, 0, 0.42, -0.2, c, { rx: -0.4, ...o }); break; }
    case 'wisp': g.dome(0.2, 0, 0.32, 0, '#eef0ff', { gloss: 0, glow: 0.35 }); g.cyl(0.24, 0.2, 0.24, 0, 0.08, 0, '#eef0ff', { gloss: 0, glow: 0.35 }); for (let i = 0; i < 6; i++) g.sph(0.07, Math.cos(i * 1.047) * 0.18, 0.09, S(i * 1.047) * 0.18, '#eef0ff', { seg: 7, glow: 0.35 }); for (const s of [-1, 1]) g.sph(0.035, s * 0.07, 0.36, 0.18, '#2a2440', { sy: 1.5, seg: 7 }); break;
    case 'snowman': g.sph(0.2, 0, 0.18, 0, '#f6fbff', { gloss: 0.2 }); g.sph(0.14, 0, 0.44, 0, '#f6fbff', { gloss: 0.2 }); g.cyl(0.035, 0.005, 0.15, 0, 0.44, 0.13, '#ff8a2a', { rx: PI / 2 }); for (const s of [-1, 1]) { g.sph(0.02, s * 0.05, 0.49, 0.125, '#222', { seg: 6 }); g.rod(0.013, 0.2, s * 0.25, 0.3, 0, '#7a4a2a', { rz: -s * 1.1 }); } g.tor(0.12, 0.035, 0, 0.34, 0, '#d9433b', { rx: PI / 2 }); g.cyl(0.15, 0.15, 0.02, 0, 0.55, 0, '#2a2440'); g.cyl(0.095, 0.095, 0.14, 0, 0.56, 0, '#2a2440'); break;
    case 'koi': g.sph(0.15, 0, 0.46, 0.02, '#fff6f0', { sz: 2, gloss: 0.9 }); g.sph(0.12, 0.04, 0.54, 0.1, '#ff6a3a', { sz: 1.2, gloss: 0.9 }); g.sph(0.1, -0.04, 0.54, -0.16, '#ff6a3a', { gloss: 0.9 }); for (const s of [-1, 1]) { g.sph(0.028, s * 0.1, 0.5, 0.26, '#222', { seg: 6 }); g.sph(0.11, s * 0.17, 0.42, 0.08, '#ffb59a', { sy: 0.2, sz: 0.7, rz: -s * 0.4 }); g.sph(0.13, s * 0.08, 0.47, -0.4, '#ff8a5a', { sx: 0.4, sy: 0.3, ry: -s * 0.5 }); } break;
    case 'crab': g.sph(0.2, 0, 0.17, 0, '#ff5a3c', { sy: 0.6, gloss: 0.8 }); for (const s of [-1, 1]) { g.rod(0.014, 0.12, s * 0.07, 0.32, 0.1, '#ff5a3c'); g.sph(0.04, s * 0.07, 0.4, 0.1, '#fff', { seg: 8 }); g.sph(0.02, s * 0.07, 0.4, 0.135, '#222', { seg: 6 }); g.sph(0.1, s * 0.3, 0.2, 0.18, '#ff7a55', { sy: 0.7 }); g.cyl(0.05, 0.005, 0.12, s * 0.3, 0.22, 0.28, '#ffb08a', { rx: PI / 2 }); for (const z of [-0.12, 0, 0.1]) g.cap(0.018, 0.12, s * 0.23, 0.07, z, '#d9432a', { rz: s * 0.8 }); } break;
    case 'hedgehog': g.sph(0.18, 0, 0.17, 0.04, '#e8c39a', { sz: 1.15 }); for (let i = 0; i < 34; i++) { const a = i * 2.4, u = i / 34, r = Math.sqrt(1 - u * u * 0.7) * 0.2; g.add(new THREE.ConeGeometry(0.035, 0.13, 5), Math.cos(a) * r, 0.17 + u * 0.17, -0.06 + S(a) * r * 0.75, i % 3 ? '#7a5238' : '#a87a52', { rx: S(a) * 0.9 - 0.3, rz: -Math.cos(a) * 1.1 }); } g.sph(0.04, 0, 0.17, 0.29, '#33263a', { seg: 7 }); for (const s of [-1, 1]) { g.sph(0.024, s * 0.075, 0.24, 0.2, '#222', { seg: 6 }); g.sph(0.045, s * 0.12, 0.3, 0.1, '#c99a6e', { seg: 7 }); } break;
    case 'ufo': g.sph(0.27, 0, 0.36, 0, '#a9b0cc', { sy: 0.3, gloss: 0.95 }); g.dome(0.14, 0, 0.4, 0, '#7dffd0', { glow: 0.6, gloss: 1 }); for (let i = 0; i < 7; i++) g.sph(0.03, Math.cos(i * 0.9) * 0.23, 0.34, S(i * 0.9) * 0.23, i % 2 ? '#ffd84a' : '#ff6f91', { glow: 1.2, seg: 6 }); g.cyl(0.2, 0.08, 0.3, 0, 0.0, 0, '#7dffd0', { glow: 0.35, sx: 0.5, sz: 0.5 }); break;
    case 'dragon': { const c = '#e0453a', o = { gloss: 0 }; g.add(new THREE.ConeGeometry(0.13, 0.4, 4), 0, 0.3, 0.02, c, { rx: PI / 2, ...o }); g.add(new THREE.ConeGeometry(0.09, 0.3, 4), 0, 0.44, 0.24, '#f0604a', { rx: 0.7, ...o }); g.add(new THREE.ConeGeometry(0.07, 0.2, 4), 0, 0.53, 0.36, '#ff7a5a', { rx: PI / 2 + 0.2, ...o }); for (const s of [-1, 1]) g.add(new THREE.ConeGeometry(0.17, 0.42, 3), s * 0.25, 0.42, -0.02, '#ff9a5a', { rz: -s * 1.2, sz: 0.2, ...o }); g.add(new THREE.ConeGeometry(0.06, 0.36, 4), 0, 0.34, -0.34, '#f0604a', { rx: -PI / 2 + 0.4, ...o }); break; }
    case 'engine': g.box(0.2, 0.07, 0.46, 0, 0.07, 0, '#33304a'); g.rod(0.1, 0.28, 0, 0.23, 0.07, '#2f9e57', { rx: PI / 2, gloss: 0.8, seg: 12 }); g.box(0.2, 0.22, 0.15, 0, 0.14, -0.14, '#e0453a'); g.box(0.24, 0.03, 0.19, 0, 0.36, -0.14, '#f5c93a'); g.cyl(0.03, 0.05, 0.12, 0, 0.32, 0.15, '#33304a'); g.sph(0.03, 0, 0.23, 0.22, '#ffe08a', { glow: 1.4, seg: 8 }); for (const s of [-1, 1]) for (const z of [-0.14, 0.02, 0.16]) g.cyl(0.055, 0.055, 0.03, s * 0.11, 0.04, z, '#f5c93a', { rz: PI / 2, seg: 10 }); break;
    case 'hopper': { const o = { gloss: 0.8 }; g.cyl(0.2, 0.15, 0.06, 0, 0, 0, '#1a2640'); g.box(0.28, 0.24, 0.24, 0, 0.09, 0, '#d6412d', o); g.cyl(0.1, 0.23, 0.15, 0, 0.33, 0, '#f2b33a', { seg: 4, ry: PI / 4, ...o }); g.tor(0.155, 0.022, 0, 0.48, 0, '#1a2640', { rx: PI / 2, rz: PI / 4, seg: 4 }); g.box(0.09, 0.09, 0.09, 0.03, 0.44, 0, '#2f9e8f', { ry: 0.5 }); g.box(0.2, 0.1, 0.02, 0, 0.19, 0.125, '#101b31'); for (const s of [-1, 1]) { g.sph(0.03, s * 0.05, 0.24, 0.138, '#ffe9a8', { glow: 1.3, seg: 8 }); g.cyl(0.05, 0.05, 0.05, s * 0.17, 0.0, 0.08, '#33405c', { rz: PI / 2 }); g.cap(0.022, 0.1, s * 0.17, 0.19, 0.05, '#b9c3d2', { rx: 0.7, ...o }); } break; }
    case 'forklift': { const y = '#f2a41f', o = { gloss: 0.8 }; g.box(0.26, 0.15, 0.34, 0, 0.07, -0.04, y, o); g.box(0.24, 0.1, 0.12, 0, 0.21, -0.15, '#1a2640'); for (const s of [-1, 1]) { for (const z of [-0.14, 0.1]) g.cyl(0.07, 0.07, 0.05, s * 0.14, 0.045, z, '#1a2030', { rz: PI / 2 }); g.rod(0.014, 0.27, s * 0.11, 0.34, 0.08, '#1a2640'); g.rod(0.014, 0.27, s * 0.11, 0.34, -0.16, '#1a2640'); g.box(0.03, 0.46, 0.03, s * 0.08, 0.05, 0.16, '#8794a8', o); g.box(0.04, 0.02, 0.24, s * 0.08, 0.09, 0.28, '#b9c3d2', o); g.sph(0.024, s * 0.09, 0.19, 0.14, '#fff0b8', { glow: 1.5, seg: 7 }); } g.box(0.27, 0.025, 0.29, 0, 0.47, -0.04, y, o); g.box(0.19, 0.16, 0.18, 0, 0.11, 0.29, '#c99a5b', { gloss: 0.1 }); g.box(0.04, 0.165, 0.185, 0, 0.11, 0.29, '#f0dfb6'); g.sph(0.035, 0, 0.52, -0.04, '#ff6a3a', { glow: 1.4, seg: 8 }); break; }
    default: return null;
  }
  return g.build();
}
// ---------- faces from the shop: eye colours, eyelids, face paint and add-ons that fit every toy ----------
interface Face { eye?: Partial<EyeLook>; lids?: (s: number, up: number, tilt: number) => [number, number]; paint?: (c: CanvasRenderingContext2D, f: Frame) => void; add?: (g: Geo, k: Kit, hex: string) => void; still?: boolean }
interface Frame { x: (v: number) => number; y: (v: number) => number; u: number; k: Kit; ex: number; ey: number }
const RIM = Math.PI / 2;
const FACES: Record<string, Face> = {
  sleepy: { lids: () => [0.06, 0] },
  wink: { lids: (s, up, t) => (s > 0 ? [-9, 0] : [Math.max(up, 0.75), t]) },
  grin: { lids: (_s, up, t) => [Math.max(up, 0.8), t], add: (g, k) => { const [x, y, z, w0] = k.mouth, w = Math.max(0.12, w0 * 1.05), a = 0.95; for (const [dy, c] of [[1, '#e0525c'], [-1, '#d4434f']] as [number, string][]) for (let i = 0; i < 7; i++) { const t = (i / 6 * 2 - 1) * a, px = x + S(t) * w * 1.15, pz = z - 0.05 + Math.cos(t) * 0.075, cy = y + (1 - Math.cos(t)) * w * 0.55; g.sph(w * 0.21, px, cy + dy * w * 0.4, pz - 0.012, c, { gloss: 0.8, sy: 0.75, seg: 8 }); g.box(w * 0.29, w * 0.36, w * 0.2, px, cy + (dy > 0 ? 0.004 : -w * 0.36 - 0.004), pz + 0.006, '#fffaf0', { ry: t, gloss: 0.8, bevel: 0.02 }); } } },
  freckles: { paint: (c, f) => { c.fillStyle = 'rgba(150,72,36,.9)'; for (const s of [-1, 1]) for (const [x, y, r] of [[0.95, 1.0, 0.09], [1.3, 1.12, 0.075], [0.72, 1.24, 0.07], [1.1, 1.36, 0.085], [1.48, 1.38, 0.06], [1.42, 0.86, 0.06]]) { c.beginPath(); c.arc(f.x(s * f.ex * x), f.y(f.ey - f.ex * y), f.u * f.ex * r, 0, 7); c.fill(); } } },
  grump: { lids: (s) => [0.24, s * 0.42], add: (g, k, hex) => { const [bx, by, bz, w] = k.brow; for (const s of [-1, 1]) g.cap(w * 0.24, w * 1.35, s * bx * 0.92, by - w * 0.28, bz + 0.03, shade(hex, 0.22), { rz: PI / 2 + s * 0.42, ry: s * 0.25, gloss: 0.1 }); } },
  tache: { add: (g, k) => { const [x, y, z, r] = k.nose; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = i / 6; g.sph(r * (0.62 - t * 0.44), x + s * r * (0.35 + t * 2.4), y - r * (1.05 + S(t * 2.6) * 0.42 - t * t * 0.95), z - r * (0.05 + t * t * 1.35), i % 2 ? '#5a3420' : '#4c2b1a', { gloss: 0.05, seg: 8 }); } } },
  stitch: { lids: (s, up, t) => (s > 0 ? [-9, 0] : [up, t]), add: (g, k) => { const e = k.eyes.find((q) => q.s === 'L')!, z = e.p[2] + e.r * e.flat * 1.1; g.at(e.p[0], e.p[1], z, e.turn); g.cyl(e.r * 0.92, e.r * 0.92, 0.03, 0, -0.015, 0, '#2f5fae', { rx: RIM, gloss: 0.7, seg: 20 }); g.tor(e.r * 0.8, 0.013, 0, 0, 0.018, '#4a7fd0', { gloss: 0.7 }); for (const r of [-1, 1]) g.cap(0.0095, e.r * 0.62, 0, 0, 0.024, '#fff3d8', { rz: r * 0.785, gloss: 0 }); g.at(); }, paint: (c, f) => { const y = f.y(f.ey - f.ex * 1.25), x0 = f.x(-f.ex * 1.75), x1 = f.x(-f.ex * 0.85); c.strokeStyle = '#4a2430'; c.lineWidth = f.u * f.ex * 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y - 6); c.lineTo(x1, y + 4); for (let i = 0; i < 4; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / 4; c.moveTo(x - 3, y - 9 + i * 2); c.lineTo(x + 3, y + 5 + i * 2); } c.stroke(); } },
  cat: { eye: { iris: '#b7d13a' }, add: (g, k) => { const [x, y, z, r] = k.nose; g.sph(r * 0.62, x, y, z + r * 0.12, '#ef7f98', { sy: 0.72, gloss: 0.7 }); for (const s of [-1, 1]) for (const i of [-1, 0, 1]) g.rod(0.0065, 0.3, x + s * (r * 0.9 + 0.13), y - r * 0.85 - i * 0.04, z - r * 0.75, '#fff8ea', { rz: PI / 2 + s * i * 0.2, ry: s * 0.4, gloss: 0.4, seg: 5 }); } },
  robot: { still: true, add: (g, k) => { const L = k.eyes[0], y = L.p[1], ex = Math.abs(L.p[0]), z = L.p[2] + L.r * L.flat + 0.02, w = ex * 2 + L.r * 2.5, h = L.r * 2.05; for (let i = -4; i <= 4; i++) { const t = i / 4, a = t * 0.55; g.box(w / 7.6, h, 0.045, t * w * 0.46, y - h / 2, z - t * t * 0.075, '#141a2a', { ry: a, gloss: 0.95, bevel: 0.015 }); } for (const s of [-1, 1]) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]) g.box(0.03, 0.03, 0.012, s * ex + (a - 0.5) * 0.036, y - 0.055 + b * 0.036, z + 0.024 - (ex / (w * 0.46)) ** 2 * 0.075, '#6dffcf', { ry: s * 0.24, glow: 1.3, bevel: 0.004 }); } },
  cyclops: { still: true, add: (g, k) => { const L = k.eyes[0], ex = Math.abs(L.p[0]), R = ex + L.r * 0.95, y = L.p[1], z = L.p[2] + L.r * L.flat * 0.35; g.sph(R, 0, y, z, '#fbf6ec', { sz: 0.6, gloss: 1, seg: 24 }); g.tor(R * 0.98, 0.022, 0, y, z + 0.004, '#e0b04c', { gloss: 0.95, seg: 28 }); for (const [r, c, d] of [[0.56, '#1f6b50', 0], [0.5, '#3fc08f', 0.008], [0.27, '#0b0809', 0.014]] as [number, string, number][]) g.sph(R * r, 0.01, y, z + R * 0.6 * Math.sqrt(1 - r * r) - R * r * 0.12 + d, c, { sz: 0.3, gloss: 1, seg: 20 }); g.sph(R * 0.1, -R * 0.2, y + R * 0.22, z + R * 0.63, '#ffffff', { glow: 0.8, seg: 8 }); } },
  clown: { paint: (c, f) => { for (const s of [-1, 1]) { const x = f.x(s * f.ex), y = f.y(f.ey), R = f.u * f.ex; c.fillStyle = '#fffaf2'; c.beginPath(); c.ellipse(x, y, R * 1.0, R * 1.75, 0, 0, 7); c.fill(); c.fillStyle = '#3d8fe0'; c.beginPath(); c.moveTo(x, y - R * 1.7); c.lineTo(x + R * 0.34, y); c.lineTo(x, y + R * 1.7); c.lineTo(x - R * 0.34, y); c.fill(); c.fillStyle = 'rgba(232,64,72,.85)'; c.beginPath(); c.arc(f.x(s * f.ex * 1.75), f.y(f.ey - f.ex * 1.5), R * 0.42, 0, 7); c.fill(); } }, add: (g, k) => { const [x, y, z, r] = k.nose; g.sph(Math.max(0.07, r * 1.05), x, y, z + r * 0.35, '#e8323a', { gloss: 1, seg: 18 }); } },
  hollow: { eye: { iris: '#ff7a1f', sclera: '#120c18', pupil: '#2a0b02', glow: 1.6 }, lids: (s) => [0.5, s * 0.32], paint: (c, f) => { c.strokeStyle = '#17101f'; c.lineCap = 'round'; c.lineWidth = f.u * f.ex * 0.055; for (const s of [-1, 1]) { const x = f.x(s * f.ex), y = f.y(f.ey), R = f.u * f.ex; for (const [a, l] of [[1.1, 2.3], [1.7, 2.0], [2.3, 1.9], [-0.9, 1.7], [-1.9, 1.6]]) { c.beginPath(); c.moveTo(x, y); let px = x, py = y; for (let i = 1; i < 5; i++) { px = x + Math.cos(a + (i % 2 ? 0.16 : -0.12)) * R * l * i / 4 * s; py = y + S(a + (i % 2 ? 0.16 : -0.12)) * R * l * i / 4; c.lineTo(px, py); } c.stroke(); } } } },
};
const paintCache: Record<string, THREE.Texture> = {}, drapeCache: Record<string, THREE.BufferGeometry> = {}, addCache: Record<string, THREE.BufferGeometry | null> = {};
function paintTex(face: string, k: Kit): THREE.Texture { const id = face + k.id, d = k.drape; return (paintCache[id] ||= cv(256, 256, (c) => { const e = k.eyes[0], u = 128 / d.w; c.setTransform(1, 0, 0, 1, 0, 0); FACES[face].paint!(c, { x: (v) => ((v - d.c[0]) / d.w + 1) * 128, y: (v) => (1 - (v - d.c[1]) / d.h) * 128, u, k, ex: Math.abs(e.p[0]), ey: e.p[1] }); })); }
function drapeGeo(k: Kit): THREE.BufferGeometry {
  if (drapeCache[k.id]) return drapeCache[k.id]; const { n, p, c } = k.drape, g = new THREE.BufferGeometry(), uv: number[] = [], ix: number[] = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) uv.push(i / n, 1 - j / n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1, z = [a, b, d, e].map((q) => p[q * 3 + 2]); if (Math.min(...z) <= c[2] + 0.01 || Math.max(...z) - Math.min(...z) > 0.16) continue; ix.push(a, d, b, b, d, e); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return (drapeCache[k.id] = g);
}
function addGeo(face: string, k: Kit, hex: string): THREE.BufferGeometry | null { const id = face + k.id + (face === 'grump' ? hex : ''); if (id in addCache) return addCache[id]; const f = FACES[face]; let r: THREE.BufferGeometry | null = null; if (f?.add) { const g = new Geo(); f.add(g, k, hex); r = g.build(); } return (addCache[id] = r); }
let crossG: Record<string, THREE.BufferGeometry> = {};
/** Two crossed threads over each eye: this toy is broken. */
const crossGeo = (k: Kit) => (crossG[k.id] ||= (() => { const g = new Geo(); for (const e of k.eyes) { g.at(e.p[0], e.p[1], e.p[2] + e.r * e.flat * 1.14, e.turn); for (const r of [-1, 1]) g.cap(e.r * 0.13, e.r * 1.35, 0, 0, 0, '#241a2c', { rz: r * 0.785, gloss: 0.1 }); } return g.build(); })());

// ---------- the toy itself ----------
/** How each toy carries itself. */
const GAIT: Record<string, { step: number; roll: number; bounce: number; arm: number; lean: number; twist: number; stiff?: number; pace: number }> = {
  ...Object.fromEntries(Object.entries(featured).map(([id, m]) => [id, m.gait])),
  coral: { step: 0.58, roll: 0.13, bounce: 0.065, arm: 0.64, lean: 0.09, twist: 0.13, pace: 1.17 },
  pixel: { step: 0.54, roll: 0.07, bounce: 0.069, arm: 0.45, lean: 0, twist: 0.09, pace: 1.08 },
  frost: { step: 0.49, roll: 0.19, bounce: 0.058, arm: 0.87, lean: 0.03, twist: 0.1, pace: 1.17 },
  scarab: { step: 0.65, roll: 0.04, bounce: 0.071, arm: 0.52, lean: 0.16, twist: 0.12, pace: 1 },
  sprout: { step: 0.77, roll: 0.09, bounce: 0.142, arm: 0.69, lean: 0.09, twist: 0.12, pace: 1.18 },
  kraken: { step: 0.64, roll: 0.14, bounce: 0.049, arm: 0.68, lean: 0.04, twist: 0.18, pace: 0.89 },
  lucky: { step: 0.68, roll: 0.06, bounce: 0.078, arm: 0.78, lean: 0.13, twist: 0.14, pace: 1.12 },
  volt: { step: 0.66, roll: 0.08, bounce: 0.069, arm: 0.71, lean: 0.19, twist: 0.13, pace: 0.94 },
  buzz: { step: 0.54, roll: 0.11, bounce: 0.102, arm: 0.48, lean: 0.16, twist: 0.1, pace: 1.26 },
  cactus: { step: 0.7, roll: 0.13, bounce: 0.043, arm: 0.66, lean: 0.03, twist: 0.18, pace: 0.91 },
  sol: { step: .65, roll: .08, bounce: .08, arm: .5, lean: .14, twist: .11, pace: 1.06 },
  luna: { step: .72, roll: .1, bounce: .135, arm: .76, lean: .09, twist: .12, pace: 1.13 },
  abyss: { step: .53, roll: .16, bounce: .04, arm: .44, lean: .13, twist: .21, pace: .94 },
  ronin: { step: .68, roll: .036, bounce: .036, arm: .66, lean: .17, twist: .16, pace: .91 },
  captain: { step: 0.55, roll: 0.1, bounce: 0.05, arm: 0.6, lean: 0.03, twist: 0.12, pace: 1 }, diver: { step: 0.6, roll: 0.045, bounce: 0.045, arm: 0.75, lean: 0.07, twist: 0.16, pace: 0.96 }, robot: { step: 0.5, roll: 0.07, bounce: 0.035, arm: 0.45, lean: 0, twist: 0.05, stiff: 1, pace: 1.05 }, fox: { step: 0.7, roll: 0.06, bounce: 0.09, arm: 0.7, lean: 0.12, twist: 0.1, pace: 1.18 }, dragon: { step: 0.62, roll: 0.12, bounce: 0.05, arm: 0.35, lean: 0.02, twist: 0.14, pace: 0.92 },
};
const mkBlob = () => new THREE.MeshBasicMaterial({ map: cv(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 3, 32, 32, 31); q.addColorStop(0, 'rgba(10,4,20,.62)'); q.addColorStop(0.55, 'rgba(10,4,20,.36)'); q.addColorStop(1, 'rgba(10,4,20,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
let blobM: THREE.MeshBasicMaterial | null = null, blobG: THREE.PlaneGeometry | null = null, preM: THREE.MeshBasicMaterial | null = null, ghostToy: Record<string, THREE.Material> = {};
const ghostMat = (flat: boolean) => (ghostToy[String(flat)] ||= (() => { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.45, depthWrite: false }), { mat: true, flat }); return m; })());
const hipV = new THREE.Vector3();
export class Toy {
  root = new THREE.Group(); inner = new THREE.Group(); key: THREE.Mesh; pal: THREE.Mesh | null = null; kit: Kit; cos: Cosmetics; ghost = false; hold = false; phase = Math.random() * 9; palPos = new THREE.Vector3();
  private b = {} as Record<BoneName, THREE.Bone>; private body: THREE.SkinnedMesh; private skel: THREE.Skeleton; private fur: THREE.SkinnedMesh | null = null; private pre: THREE.SkinnedMesh | null = null; private extra: THREE.Mesh[] = []; private blob: THREE.Mesh | null = null; private crosses: THREE.Mesh | null = null; private mats: THREE.Material[] = [];
  private flair: Flair;
  dance(index:number,elapsed:number){this.flair.dance(index,elapsed,this.b);}
  react(event:Reaction){this.flair.react(event);}
  stagePet(){this.flair.animatePet(0,0,true);}
  private aged?:THREE.MeshStandardMaterial;
  private custom?:ReturnType<typeof assemble>;
  private hat?: THREE.Mesh; private design?:ReturnType<typeof unpack>;
  private get stride(){return GAIT[this.design?['captain','luna','robot','fox'][this.design.gait]:this.kit.id];}
  private legend?: (time: number, walk: number, speed: number, wave: number) => void;
  private blinkAt = 1 + Math.random() * 3; private walk = Math.random() * 6; private spin = 0; private dead = false; private look = [0, 0, 0, 0]; private lookAt = 0; private wk = 0; private sway = 0; private lastA = NaN; private waving = 0;
  constructor(cos: Cosmetics, public flat = false, broken = false, lod = flat || matQuality() > 1 ? 0 : 1) {
    this.cos = cos; const k = (this.kit = KITS[cos.toy] || KITS.captain); if (!lod && !sharp(k.id)) { lod = 1; if (cos.toy !== 'robot' || !cos.build) wait(this); } this.shells = flat ? 14 : matQuality() > 1 ? 8 : 4; const face = FACES[cos.face] || {}, hex = COLORS[cos.color].hex, hat = hatGeo(cos.hat, hex), G = kitGeo(k, lod), fin = finish(cos.finish, cos.color), eye = { iris: k.eyes[0].iris, ...face.eye }, tm = toyMat(flat);
    this.inner.scale.setScalar(k.scale); const B = this.b, J = k.joints, inv: THREE.Matrix4[] = [], rest: Partial<Record<BoneName, THREE.Vector3>> = {}, hang = (n: BoneName, par: THREE.Object3D, pj: number[]) => { const q = (B[n] = new THREE.Bone()), j = J[n]; q.position.set(j[0] - pj[0], j[1] - pj[1], j[2] - pj[2]); par.add(q); rest[n] = new THREE.Vector3(...j); };
    hang('body', this.inner, [0, 0, 0]); hang('head', B.body, J.body); for (const s of ['L', 'R'] as const) { hang(`arm${s}`, B.body, J.body); hang(`fore${s}`, B[`arm${s}`], J[`arm${s}`]); hang(`leg${s}`, this.inner, [0, 0, 0]); hang(`shin${s}`, B[`leg${s}`], J[`leg${s}`]); } hang('tail', k.tailOf === 'head' ? B.head : B.body, k.tailOf === 'head' ? J.head : J.body);
    const eyeInv = {} as Record<string, THREE.Matrix4>; for (const e of k.eyes) { const o = new THREE.Object3D(); o.position.set(e.p[0] - J.head[0], e.p[1] - J.head[1], e.p[2] - J.head[2]); o.rotation.y = e.turn; o.scale.z = e.flat; B.head.add(o); const m = new THREE.Matrix4().compose(new THREE.Vector3(...e.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.turn, 0)), new THREE.Vector3(1, 1, e.flat)).invert(); for (const n of [`eye${e.s}`, `lid${e.s}`] as BoneName[]) { B[n] = new THREE.Bone(); B[n].rotation.order = n[0] === 'l' ? 'ZXY' : 'YXZ'; o.add(B[n]); eyeInv[n] = m; } }
    for (const n of BONES) { if (!B[n]) { B[n] = new THREE.Bone(); B.body.add(B[n]); } inv.push(eyeInv[n] || new THREE.Matrix4().makeTranslation(...((rest[n] || new THREE.Vector3()).clone().negate().toArray() as [number, number, number]))); }
    this.skel = new THREE.Skeleton(BONES.map((n) => B[n]), inv); const skin = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.SkinnedMesh(g, m); q.bind(this.skel, new THREE.Matrix4()); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 2.6); this.inner.add(q); return q; };
    const bm = weather(bodyMat(fin, eye, { flat, broken }),cos.scars,J.head[1]); this.mats.push(bm); this.body = skin(hat ? G.bare : G.full, bm); const fg = matQuality() || flat ? furGeo(k, lod, this.shells) : null; if (fg) { const m = weather(bodyMat(fin, eye, { flat, broken, fur: true }),cos.scars,J.head[1]); this.mats.push(m); this.fur = skin(fg, m); }
    const put = (g: THREE.BufferGeometry, m: THREE.Material, par: BoneName) => { const q = new THREE.Mesh(g, m); B[par].add(q); this.extra.push(q); return q; }, onHead = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = put(g, m, 'head'); q.position.set(-J.head[0], -J.head[1], -J.head[2]); return q; };
    this.design=cos.toy==='robot'?unpack(cos.build):undefined;
    if(this.design){
      this.body.visible=false;
      if(cos.scars){
        this.aged=weather(patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6}),{mat:true,flat}),cos.scars,1.25,false);
        this.mats.push(this.aged);
      }
      this.custom=assemble(this.design,(geo,bone)=>{const q=put(geo.build(),this.aged??tm,bone);q.userData.legend=true;return q},!!hat,hex);
    }
    this.legend = animateLegend(k.id, B.tail, (g, bone) => put(g.build(), tm, bone), !!hat);
    this.key = put(keyGeo(cos.key), tm, 'body'); this.key.position.set(k.key[0], k.key[1], k.key[2]); this.key.scale.setScalar(k.key[3] * 0.86); if (hat) { const q = (this.hat = put(hat, tm, 'head')); q.position.set(k.hat[0] - J.head[0], k.hat[1] - J.head[1], k.hat[2] - J.head[2]); q.scale.setScalar(k.hat[3]); q.rotation.x = k.hat[4]; }
    const ag = addGeo(cos.face, k, hex); if (ag) onHead(ag, tm); if (face.paint) { const m = patch(new THREE.MeshStandardMaterial({ map: paintTex(cos.face, k), transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { flat }); this.mats.push(m); onHead(drapeGeo(k), m); }
    if (!flat) { blobM ||= mkBlob(); blobG ||= new THREE.PlaneGeometry(1.5, 1.5); this.blob = new THREE.Mesh(blobG, blobM); this.blob.rotation.x = -PI / 2; this.blob.position.y = 0.025; this.blob.renderOrder = -1; this.root.add(this.blob); }
    const pg = broken ? null : palGeo(cos.pal); if (pg) { this.pal = new THREE.Mesh(pg, tm); this.pal.position.set(0.8, 0, -0.5); }
    this.flair=new Flair(this.root,flat,broken?'none':cos.aura,this.pal);
    this.flair.pivot.add(this.inner); this.pose(0, 0);this.flair.tick(0,this.phase,0,false);
  }
  crowd(on: boolean) { this.flair.crowd(on); }
  private shells = 4;
  /** Its close-up model has arrived: change into it without anything else moving. */
  closer() { const G = kitGeo(this.kit, 0); this.body.geometry = this.hat ? G.bare : G.full; if (this.pre) this.pre.geometry = this.body.geometry; if (this.fur) this.fur.geometry = furGeo(this.kit, 0, this.shells) || this.fur.geometry; }
  setGhost(on: boolean) {
    if (on === this.ghost) return; this.ghost = on; const fin = finish(this.cos.finish, this.cos.color), eye = { iris: this.kit.eyes[0].iris, ...FACES[this.cos.face]?.eye }; const old = this.body.material as THREE.Material; this.body.material = weather(bodyMat(fin, eye, { flat: this.flat, ghost: on ? 'y' : undefined }),this.cos.scars,this.kit.joints.head[1]); this.mats = this.mats.filter((m) => m !== old); old.dispose(); this.mats.push(this.body.material);
    if (on && !this.pre) { preM ||= new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }); this.pre = new THREE.SkinnedMesh(this.body.geometry, preM); this.pre.bind(this.skel, new THREE.Matrix4()); this.pre.boundingSphere = this.body.boundingSphere; this.pre.renderOrder = 2; this.inner.add(this.pre); }
    if (this.pre) this.pre.visible = on&&!this.custom; this.body.renderOrder = on ? 3 : 0; if (this.fur) this.fur.visible = !on; if (this.blob) this.blob.visible = !on; const tm = toyMat(this.flat), gm = ghostMat(this.flat); for (const q of this.extra) { if (on && (q.material === tm||q.material===this.aged)) { q.material = gm; q.renderOrder = 3; } else if (!on && q.material === gm) { q.material = q.userData.legend&&this.aged?this.aged:tm; q.renderOrder = 0; } }
  }
  shadows(on: boolean) { this.body.castShadow = on; for (const m of this.extra) m.castShadow = on; if (this.pal) this.pal.castShadow = on; return this; }
  /** Counts footfalls, so that a sound can land with the foot. */
  steps = 0;
  private lx = NaN; private lz = 0; private fx = 0; private fz = 1; private fast = 0; private slow = 0; private rate = 0; private lean = 0; private leanV = 0; private bank = 0; private bankV = 0; private duty = 0.6; private reach = 0.8; private run = 0;
  /** Walk, look about, blink, turn the key. speed in world units a second, a = heading. Place the root first: the feet follow where it really went. */
  update(dt: number, speed: number, a: number) {
    this.root.rotation.y = PI / 2 - a; const G = this.stride, P = this.root.position, ease = (r: number) => 1 - Math.exp(-dt * r), cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
    let d = a - this.lastA; d = Math.atan2(S(d), Math.cos(d)); if (!(Math.abs(d) < 9) || dt < 0.004) d = 0; this.lastA = a; const rate = dt > 0 ? cl(d / dt, 12) : 0; this.rate += (rate - this.rate) * ease(12); this.sway += (cl(-rate * 0.12, 1) - this.sway) * ease(7); this.phase += dt;
    // Which way it is really going, seen from its own front: people walk backwards and sideways too.
    const mx = P.x - this.lx, mz = P.z - this.lz, m = Math.hypot(mx, mz); this.lx = P.x; this.lz = P.z; let fx = 0, fz = 1; if (speed > 0.3 && m > speed * dt * 0.35 && m < speed * dt * 3 + 0.2) { const c = Math.cos(a), s = S(a); fz = (mx * c + mz * s) / m; fx = (mx * s - mz * c) / m; } if (speed > 0.3) { this.fx += (fx - this.fx) * ease(13); this.fz += (fz - this.fz) * ease(13); }
    // Weight: it tips into a start, sits back into a stop and banks round a bend, each on a spring so that it settles.
    this.fast += (speed - this.fast) * ease(20); this.slow += (speed - this.slow) * ease(5.5); const lean = this.ghost ? 0 : cl((this.fast - this.slow) * 0.115, 0.3), bank = this.ghost ? 0 : cl(this.rate * Math.min(5, this.fast) * 0.011, 0.24);
    for (let n = Math.ceil(dt / 0.02), q = Math.min(dt, 0.1) / Math.max(1, n), i = 0; i < Math.min(n, 6); i++) { this.leanV += ((lean - this.lean) * 170 - this.leanV * 15) * q; this.lean += this.leanV * q; this.bankV += ((bank - this.bank) * 150 - this.bankV * 16) * q; this.bank += this.bankV * q; }
    // Stride: the longer the leg the longer the step, and past a jog both feet leave the floor.
    const legs = speed / Math.max(0.1, this.kit.joints.legL[1] * this.kit.scale * this.root.scale.y), turning = speed < 0.3 && Math.abs(this.rate) > 1.3 ? Math.min(0.45, Math.abs(this.rate) * 0.09) : 0;
    this.wk += (Math.max(Math.min(1, speed / 1.7), turning) - this.wk) * ease(speed > 0.3 ? 16 : 10); const was = Math.floor(this.walk / PI - 0.5);
    if (speed > 0.15) { const beat = Math.min(3.25, 1.25 + legs * 0.165) * Math.sqrt(G.pace), cycle = legs / beat, reach = Math.min(1.02, cycle * 0.6), k = ease(14), run = Math.max(0, Math.min(1, (legs - 3) / 5)); this.reach += (reach - this.reach) * k; this.duty += (Math.max(0.22, Math.min(0.62, reach / cycle)) - this.duty) * k; this.run += (run - this.run) * k; this.walk += dt * beat * 2 * PI; } else if (turning) this.walk += dt * 9;
    if (Math.floor(this.walk / PI - 0.5) !== was && this.wk > 0.25) this.steps++; this.pose(dt, speed); this.flair.tick(dt, this.phase, speed, this.ghost);
  }
  private pose(dt: number, speed: number) {
    const B = this.b, G = this.stride, w = this.ghost ? 0 : this.wk, t = this.phase, tri = (v: number) => (G.stiff ? Math.max(-1, Math.min(1, v * 1.7)) : v), s = tri(S(this.walk)), c = tri(Math.cos(this.walk)), idle = 1 - w, br = S(t * 2.1), J = this.kit.joints, gl = this.ghost ? 1 : 0, run = this.run * w, D = this.duty, L = J.legL[1], at = (((this.walk / (2 * PI) - 0.25) % 1) + 1) % 1;
    // Running, the body is lowest over the planted foot and highest between steps. Walking, it is the other way about.
    const hop = Math.cos((at - D / 2) * 4 * PI) * (1 - 2 * this.run), up = (0.5 + hop * 0.5) * G.bounce * w * (0.75 + run * 0.5) - 0.05 * L * w + gl * (0.26 + S(t * 2) * 0.06), tip = G.lean * w * 0.9 + run * 0.15 + this.lean, side = Math.max(-0.6, this.fz), rx = tip * side + gl * 0.12, rz = this.bank - tip * this.fx * 0.8 + c * G.roll * w * 0.8 + S(t * 0.9) * 0.016 * idle;
    B.body.rotation.set(rx, s * G.twist * w * (1 + run * 0.4), rz); const q = 0.012 * br * idle - hop * 0.028 * run; B.body.scale.set(1 - q * 0.6, 1 + q, 1 - q * 0.6);
    hipV.set(0, L, 0).applyEuler(B.body.rotation); B.body.position.set(-hipV.x, up + L - hipV.y, -hipV.z); // it bends at the hips, not at the floor
    for (const [N, k, z] of [['L', 1, 1], ['R', -1, -1]] as ['L' | 'R', number, number][]) {
      const leg = B[`leg${N}`], shin = B[`shin${N}`], arm = B[`arm${N}`], fore = B[`fore${N}`], f = s * k, u0 = (at + (k > 0 ? 0 : 0.5)) % 1; let p: number, h = 0, kick = 0;
      if (u0 < D) p = 0.5 - u0 / D; else { const u = (u0 - D) / (1 - D); p = u * u * (3 - 2 * u) - 0.5; h = S(PI * Math.pow(u, 0.8)) * (0.13 + 0.2 * this.run); kick = S(PI * u) * (1 - u) * run * 0.7; }
      p *= this.reach * L * w; h *= L * w; const hy = L + up, px = p * this.fz, a = L - J[`shin${N}`][1], b = L - a, ty = hy - h, far = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(px, ty))), bend = PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - far * far) / (2 * a * b)))), thigh = Math.atan2(px, ty) + Math.acos(Math.max(-1, Math.min(1, (a * a + far * far - b * b) / (2 * a * far))));
      leg.position.y = hy; if (gl) { leg.rotation.set(0.45, 0, z * 0.08); shin.rotation.x = 0.7; } else { leg.rotation.set(-thigh, 0, Math.atan2(p * this.fx, ty)); shin.rotation.x = bend + kick; }
      const swing = f * G.arm * w * (0.8 + run * 0.35) * side * (this.hold ? 0.2 : 1); arm.rotation.set(swing + (this.hold ? 0 : 0.24 * run) - (this.hold ? 1.45 : 0) + gl * 0.2 - this.lean * 0.5, 0, z * (-0.07 * idle + 0.03 * br * idle + (0.05 + 0.05 * run) * w + gl * 0.35) - this.bank * 0.4); fore.rotation.set(-(0.12 * idle + (0.38 + run * 0.32 + Math.max(0, -f) * 0.16) * w) - (this.hold ? 0.25 : 0), 0, 0);
    }
    // The head stays level and looks where it is about to go.
    const scan = S(t * 0.7) * 0.18 + S(t * 0.31 + 2) * 0.12, ahead = Math.max(-0.4, Math.min(0.4, -this.rate * 0.06)); B.head.rotation.set(-0.02 + 0.015 * br * idle - rx * 0.72 + hop * 0.03 * run, (G.stiff ? Math.round(scan * 6) / 6 * idle * 0.9 : scan * idle) - s * G.twist * 0.7 * w + ahead, -rz * 0.65);
    if (this.kit.tailOf === 'body') B.tail.rotation.set(S(t * 1.3) * 0.06 + Math.abs(s) * 0.06 * w, S(t * (1.6 + 0)) * 0.16 * idle + c * 0.24 * w + this.sway * 0.5, 0); else if (this.kit.tailOf === 'head') B.tail.rotation.set(S(this.walk * 2) * 0.16 * w + S(t * 3) * 0.03, 0, c * 0.2 * w + this.sway * 0.35);
    this.legend?.(t, this.walk, w, this.waving);
    if (this.waving > 0) { const u = this.waving; B.armL.rotation.set(-0.25 * u, 0, 0.05 + u * 2.15); B.foreL.rotation.set(-0.15, 0, u * (0.35 + S(t * 11) * 0.38)); this.waving = 0; }
    this.spin += dt * (0.7 + speed * 1.7); this.key.rotation.z = this.spin;
    // eyes
    this.lookAt -= dt; if (this.lookAt < 0) { this.lookAt = 0.6 + Math.random() * 2.4; const far = Math.random() < 0.4 ? 0 : 1; this.look[2] = (Math.random() - 0.5) * 0.7 * far; this.look[3] = (Math.random() - 0.5) * 0.3 * far; } const kq = Math.min(1, dt * 22); this.look[0] += (this.look[2] - this.look[0]) * kq; this.look[1] += (this.look[3] - this.look[1]) * kq;
    this.blinkAt -= dt; if (this.blinkAt < -0.14) this.blinkAt = 1.6 + Math.random() * 3.8; const sh = this.dead ? 1 : this.blinkAt < 0 ? S(Math.min(1, -this.blinkAt / 0.14) * PI) : 0, F = FACES[this.cos.face];
    if(this.design){
      const {idle:mood,gait}=this.design;
      const jump=mood===2?Math.max(0,S(t*4))**3*idle*.136:0;
      const glide=gait===3?w:0, lift=jump+glide*(.144+.035*S(t*6));
      B.body.position.y+=lift;
      for(const side of ['L','R'] as const){
        const leg=B[`leg${side}`], arm=B[`arm${side}`];
        leg.position.y+=lift;leg.rotation.x=leg.rotation.x*(1-glide)+glide*.32;
        arm.rotation.z+=(side==='L'?1:-1)*(glide*.86+jump*7);
        if(mood===3)arm.rotation.x-=idle*1.01;
      }
      B.head.rotation.z+=idle*(mood===0?.22*S(t*2):mood===3?-.19:0);
      B.head.rotation.x+=idle*(mood===1?.24+.09*br:mood===3?.17:0);
      this.custom?.(t,w,Math.max(sh,mood===1?idle*(.57+.29*br):0));
    }
    for (const e of this.kit.eyes) { const z = e.s === 'L' ? 1 : -1; let up = e.up, tl = e.tilt; if (F?.lids) [up, tl] = F.lids(z, e.up, e.tilt); const shut = -e.low - 0.04, o = Math.max(shut, up + this.look[1] * 0.35); B[`lid${e.s}`].rotation.set(-(o + (shut - o) * sh), 0, tl); B[`eye${e.s}`].rotation.set(-(e.look[1] + this.look[1]), e.look[0] * 0.6 + this.look[0], 0); }
  }
  /** Raise a hand and wave. Call every frame, before drawing. */
  wave(k: number) { this.waving = k; if (k > 0) this.pose(0, 0); }
  /** Pal trots along behind. */
  followPal(dt: number, x: number, z: number, a: number, snap = false) {
    if (!this.pal) return; const tx = x - Math.cos(a) * 0.95 - Math.sin(a) * 0.4, tz = z - Math.sin(a) * 0.95 + Math.cos(a) * 0.4, p = this.palPos, d = Math.hypot(tx - p.x, tz - p.z);
    if (snap || d > 6) p.set(tx, 0, tz); else { const k = Math.min(1, dt * 4.2); p.x += (tx - p.x) * k; p.z += (tz - p.z) * k; }
    this.pal.position.set(p.x, this.cos.pal === 'wisp' || this.cos.pal === 'ufo' || this.cos.pal === 'dragon' ? 0.25 + Math.sin(this.phase * 2.6) * 0.09 : Math.abs(Math.sin(this.phase * 9)) * Math.min(0.12, d * 0.12), p.z);
    if (d > 0.12) this.pal.rotation.y = Math.atan2(tx - p.x, tz - p.z);
    this.flair.animatePet(x,z,false,a);
  }
  setFace(dead: boolean) { this.dead = dead; if (dead && !this.crosses) { const q = new THREE.Mesh(crossGeo(this.kit), toyMat(this.flat)), h = this.kit.joints.head; q.position.set(-h[0], -h[1], -h[2]); this.b.head.add(q); this.crosses = q; } if (this.crosses) this.crosses.visible = dead; this.pose(0, 0); }
  /** Limp limbs and a head that has come off, for a toy lying on its back. */
  fallApart() { this.setFace(true); this.key.visible = false; const B = this.b, J = this.kit.joints.head; if (this.blob) this.blob.visible = false; B.head.position.set(0.55, J[1] + 0.42, 0.08 - J[2]); B.head.rotation.set(0.32, 0.25, -0.6); B.armL.rotation.set(0.1, 0, 1.0); B.foreL.rotation.set(-0.5, 0, 0.3); B.armR.rotation.set(0.15, 0, -0.55); B.foreR.rotation.set(-0.2, 0, -0.5); B.legL.rotation.set(-0.35, 0, 0.22); B.shinL.rotation.x = 0.5; B.legR.rotation.set(-0.08, 0, -0.16); B.tail.rotation.set(0, 0, 0); return this; }
  dispose() { forget(this); this.flair.dispose(); this.root.removeFromParent(); this.pal?.removeFromParent(); this.pal?.geometry.dispose(); this.hat?.geometry.dispose(); for (const m of this.extra) if (m === this.key || m.userData.legend) m.geometry.dispose(); for (const m of this.mats) m.dispose(); this.skel.dispose(); }
}
/** A broken toy: on its back, head rolled off, spring showing, key gone. Call userData.dispose() when it goes. */
export function brokenToy(cos: Cosmetics, flat = false): THREE.Group {
  const g = new THREE.Group(), t = new Toy(cos, flat, true).shadows(flat), tm = toyMat(flat), k = t.kit, nk = k.joints.head[1] * k.scale; t.pal = null; t.fallApart(); t.root.rotation.set(-PI / 2 + 0.05, 0, 0); t.root.position.set(0, 0.25, nk * 0.55); g.add(t.root);
  const spring = new THREE.Mesh(new Geo().coil(0.13, 0.5, 4, 0.024, 0, 0, 0, '#d5d8e6', { gloss: 0.9 }).cyl(0.1, 0.1, 0.03, 0, -0.02, 0, '#e8b04a').build(), tm); spring.rotation.set(-PI / 2 + 0.4, 0, 0.25); spring.position.set(0, 0.3, -nk * 0.42); const bits = new THREE.Mesh(new Geo().flat(gearShape(0.15, 8, 0.04, 0.05), 0.04, -0.75, 0.03, -0.3, '#c9964a', { rx: -PI / 2, gloss: 0.9 }).flat(gearShape(0.1, 7, 0.03, 0.03), 0.03, 0.8, 0.03, 0.35, '#b9bccb', { rx: -PI / 2, gloss: 0.9 }).cyl(0.05, 0.05, 0.03, -0.6, 0, 0.55, '#e8b04a', { gloss: 0.9 }).cap(0.03, 0.12, -0.35, 0.03, -0.95, '#b9bccb', { rz: PI / 2, ry: 0.7 }).build(), tm);
  if (!flat) { blobM ||= mkBlob(); blobG ||= new THREE.PlaneGeometry(1.5, 1.5); const s = new THREE.Mesh(blobG, blobM); s.rotation.x = -PI / 2; s.scale.set(1.1, 1.7, 1); s.position.y = 0.02; g.add(s); } spring.castShadow = bits.castShadow = flat; g.add(spring, bits); g.userData.dispose = () => { t.dispose(); spring.geometry.dispose(); bits.geometry.dispose(); g.removeFromParent(); }; return g;
}

