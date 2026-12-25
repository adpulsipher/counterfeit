import * as THREE from 'three';
import { Geo, starShape } from './geo';
import { AMMO, RARE, type AmmoId, type GunId, type Loot } from '../sim/guns';

const PI = Math.PI, WOOD = '#a8683c', DARK = '#3a2f52', GOLD = '#ffc23a', CREAM = '#fff1d8', STEEL = '#c9cfe0', G = { gloss: 0.8 };
const along = { rx: PI / 2 };
/** Toy guns, pointing along +z with the grip at the origin. The trim takes the colour of the gun's rarity. */
export function gunModel(id: GunId, r: number, g = new Geo()): Geo {
  const c = RARE[r].c, t = { gloss: 0.9, glow: r > 2 ? 0.5 : 0.15 };
  if (id === 'dart') {
    g.box(0.13, 0.2, 0.46, 0, 0.02, 0.16, '#ff8a3a', G).box(0.11, 0.24, 0.13, 0, -0.2, 0, DARK, { rx: 0.2 }).box(0.145, 0.06, 0.3, 0, 0.1, 0.14, c, t).rod(0.055, 0.24, 0, 0.13, 0.46, CREAM, { ...along, ...G }).rod(0.04, 0.08, 0, 0.13, 0.6, '#ff4d4d', along).tor(0.07, 0.016, 0, -0.03, 0.13, DARK, { ry: PI / 2 }).box(0.03, 0.05, 0.03, 0, 0.21, 0.34, DARK);
  } else if (id === 'pop') {
    g.box(0.16, 0.2, 0.62, 0, 0.02, 0.18, '#e8453c', G).box(0.165, 0.05, 0.5, 0, 0.09, 0.18, c, t).box(0.11, 0.24, 0.13, 0, -0.2, 0, DARK, { rx: 0.2 }).box(0.1, 0.18, 0.1, 0, -0.14, 0.34, DARK).cyl(0.12, 0.2, 0.26, 0, 0.21, 0.16, '#fff4e2', { gloss: 0.9 });
    for (let i = 0; i < 4; i++) g.box(0.02, 0.24, 0.06, Math.cos(i * PI / 2 + 0.78) * 0.155, 0.22, 0.16 + Math.sin(i * PI / 2 + 0.78) * 0.155, '#e8453c'); for (let i = 0; i < 9; i++) g.sph(0.062, Math.cos(i * 2.4) * 0.1, 0.49 + (i % 3) * 0.03, 0.16 + Math.sin(i * 2.4) * 0.1, i % 3 ? '#fff6d8' : '#ffdf7a', { seg: 7 });
    g.rod(0.06, 0.26, 0, 0.12, 0.6, STEEL, { ...along, ...G }).tor(0.065, 0.02, 0, 0.12, 0.72, GOLD, G);
  } else if (id === 'cork') {
    g.box(0.15, 0.17, 0.4, 0, 0, 0.04, WOOD, { gloss: 0.6 }).box(0.13, 0.2, 0.26, 0, -0.12, -0.18, WOOD, { rx: -0.35, gloss: 0.6 }).box(0.16, 0.05, 0.3, 0, 0.13, 0.06, c, t);
    for (const x of [-0.055, 0.055]) g.rod(0.055, 0.52, x, 0.1, 0.46, STEEL, { ...along, ...G }).rod(0.042, 0.1, x, 0.1, 0.72, '#d9a066', along); g.tor(0.1, 0.02, 0, 0.1, 0.62, GOLD, { sx: 1.25, ...G }).box(0.14, 0.09, 0.22, 0, 0, 0.42, WOOD, { gloss: 0.6 });
  } else if (id === 'marble') {
    g.box(0.12, 0.14, 0.62, 0, 0, 0.06, '#3c7fd0', G).box(0.11, 0.2, 0.26, 0, -0.1, -0.26, '#3c7fd0', { rx: -0.25, ...G }).box(0.09, 0.2, 0.1, 0, -0.17, 0.04, DARK, { rx: 0.2 }).rod(0.045, 0.72, 0, 0.09, 0.66, STEEL, { ...along, ...G }).tor(0.055, 0.022, 0, 0.09, 1.02, c, t).box(0.13, 0.04, 0.4, 0, 0.12, 0.1, c, t);
    g.rod(0.055, 0.3, 0, 0.25, 0.1, DARK, { ...along, ...G }).rod(0.05, 0.02, 0, 0.25, 0.26, '#7fe6ff', { ...along, glow: 1 }).sph(0.075, 0, 0.17, 0.34, '#7fe08a', { gloss: 1, glow: 0.4 });
  } else {
    g.rod(0.15, 0.86, 0, 0.1, 0.24, '#7a55c4', { ...along, ...G }).tor(0.155, 0.035, 0, 0.1, 0.66, c, t).tor(0.155, 0.03, 0, 0.1, -0.16, c, t).box(0.1, 0.24, 0.12, 0, -0.18, 0.02, DARK, { rx: 0.2 }).box(0.09, 0.2, 0.1, 0, -0.15, 0.36, DARK).add(new THREE.ConeGeometry(0.12, 0.24, 12), 0, 0.1, 0.78, '#ff5a4a', { ...along, gloss: 0.8, glow: 0.3 });
    for (let i = 0; i < 3; i++) g.flat(starShape(0.06), 0.02, 0.15, 0.1, 0.05 + i * 0.22, GOLD, { ry: PI / 2, glow: 0.5 });
  }
  return g;
}
const AMMO_MODEL: Record<AmmoId, (g: Geo) => void> = {
  darts: (g) => { g.box(0.5, 0.26, 0.34, 0, 0, 0, '#4fb6ff', G); for (let i = 0; i < 5; i++) g.rod(0.035, 0.3, -0.18 + i * 0.09, 0.34, 0, '#ff8a3a').sph(0.05, -0.18 + i * 0.09, 0.5, 0, '#ff4d4d', { seg: 7 }); },
  corks: (g) => { g.box(0.46, 0.24, 0.36, 0, 0, 0, '#7a4a2a'); for (let i = 0; i < 5; i++) g.cyl(0.08, 0.1, 0.17, -0.14 + (i % 3) * 0.14, 0.2, i < 3 ? -0.08 : 0.09, '#e0a05a', { seg: 9 }); },
  marbles: (g) => { g.cyl(0.2, 0.24, 0.12, 0, 0, 0, WOOD); for (let i = 0; i < 7; i++) g.sph(0.105, i ? Math.cos(i * 1.05) * 0.15 : 0, i ? 0.18 : 0.29, i ? Math.sin(i * 1.05) * 0.15 : 0, ['#7fe08a', '#4fb6ff', '#ffc23a', '#ff6a8a'][i % 4], { gloss: 1, seg: 10 }); },
  rockets: (g) => { for (const x of [-0.12, 0.12]) g.cyl(0.085, 0.085, 0.36, x, 0.05, 0, '#ff6a5a', G).add(new THREE.ConeGeometry(0.11, 0.18, 10), x, 0.5, 0, GOLD, { glow: 0.4 }).box(0.02, 0.4, 0.02, x, -0.1, -0.09, WOOD); },
};
const shield = () => { const s = new THREE.Shape(); s.moveTo(0, -0.34); s.bezierCurveTo(-0.34, -0.14, -0.31, 0.1, -0.28, 0.26); s.quadraticCurveTo(-0.12, 0.22, 0, 0.32); s.quadraticCurveTo(0.12, 0.22, 0.28, 0.26); s.bezierCurveTo(0.31, 0.1, 0.34, -0.14, 0, -0.34); return s; };
export const lootKey = (l: Loot) => 'loot-' + l.k + (l.g || l.a || '') + (l.r ?? '') + (l.k === 'arm' ? l.n : '');
export const lootColor = (l: Loot) => (l.k === 'gun' ? RARE[l.r!].c : l.k === 'ammo' ? AMMO[l.a!].c : l.k === 'arm' ? '#59b9ff' : l.k === 'kit' ? '#7be08a' : '#ffb36b');
/** From above, things lean back so their side faces the camera. */
export function lootModel(l: Loot, above = false): Geo {
  const g = new Geo(), c = lootColor(l), lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(above ? -0.95 : 0, 0, 0)), put = (x: number, y: number, ry: number, s: number) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)).premultiply(lean); g.base.compose(new THREE.Vector3(x, 0, 0).applyQuaternion(lean).add(new THREE.Vector3(0, y, 0)), q, new THREE.Vector3(s, s, s)); };
  if (l.k === 'gun') { put(-0.42, 0.6, PI / 2, above ? 1.65 : 1.35); gunModel(l.g!, l.r!, g); g.at(); }
  else if (l.k === 'ammo') { g.at(0, 0.25, 0, 0, 0.92); AMMO_MODEL[l.a!](g); g.at(); }
  else if (l.k === 'arm') { const s = l.n! > 50 ? 1.3 : l.n! > 25 ? 1.12 : 0.92; put(0, 0.6, 0, s); g.flat(shield(), 0.1, 0, 0, -0.05, l.n! > 50 ? GOLD : '#59b9ff', { gloss: 1, glow: 0.25 }).flat(starShape(0.15), 0.05, 0, 0, 0.06, CREAM, { glow: 0.3 }).flat(starShape(0.15), 0.05, 0, 0, -0.11, CREAM, { glow: 0.3 }); g.at(); }
  else if (l.k === 'kit') g.box(0.62, 0.4, 0.32, 0, 0.3, 0, '#fff4e2', G).box(0.24, 0.07, 0.07, 0, 0.72, 0, DARK).box(0.3, 0.1, 0.35, 0, 0.45, 0, '#4fc46a', { glow: 0.3 }).box(0.1, 0.3, 0.35, 0, 0.35, 0, '#4fc46a', { glow: 0.3 });
  else for (let i = 0; i < 3; i++) g.box(0.34, 0.34, 0.34, [-0.19, 0.19, 0][i], [0.2, 0.2, 0.55][i], 0, ['#d9433b', '#3f7fb8', '#e0a82e'][i], { ry: i * 0.2, gloss: 0.5 });
  return g.tor(0.5, 0.035, 0, 0.05, 0, c, { rx: PI / 2, glow: 1.3, seg: 26 }).cyl(0.46, 0.46, 0.012, 0, 0.012, 0, c, { glow: 0.35, seg: 22 });
}
export function chestModel(gold: boolean): Geo {
  const a = gold ? '#ffb92e' : '#8c4f9e', b = gold ? '#fff0b8' : GOLD, g = new Geo(); g.box(1.05, 0.5, 0.72, 0, 0, 0, a, { gloss: gold ? 0.9 : 0.5 }); for (const x of [-0.4, 0.4]) g.box(0.12, 0.53, 0.76, x, 0, 0, b, G); g.box(0.98, 0.06, 0.64, 0, 0.46, 0, '#ffe9a0', { glow: 1.4 }); return g;
}
export function lidModel(gold: boolean): Geo {
  const a = gold ? '#ffcf4a' : '#a864bd', b = gold ? '#fff0b8' : GOLD, g = new Geo(); g.add(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 16, 1, false, 0, PI), 0, 0, 0.36, a, { rz: PI / 2, ry: 0, gloss: 0.6 }); for (const x of [-0.4, 0.4]) g.add(new THREE.CylinderGeometry(0.385, 0.385, 0.12, 16, 1, false, 0, PI), x, 0, 0.36, b, { rz: PI / 2, gloss: 0.8 }); g.box(0.2, 0.2, 0.08, 0, -0.08, 0.73, b, { glow: 0.6 }); return g;
}
/** An ammo crate: a blue box with darts standing in it, and a flat lid. */
export function ammoModel(): Geo {
  const g = new Geo(); g.box(1, 0.5, 0.7, 0, 0, 0, '#2f74c9', { gloss: 0.5 }).box(1.04, 0.1, 0.74, 0, 0.08, 0, CREAM).box(1.04, 0.07, 0.74, 0, 0.42, 0, CREAM).box(0.86, 0.02, 0.56, 0, 0.485, 0, '#16264d');
  for (const x of [-0.24, 0, 0.24]) for (const z of [-0.375, 0.375]) g.box(0.1, 0.2, 0.03, x, 0.2, z, '#ff9a3c', { glow: 0.5 }); return g;
}
export function ammoLid(): Geo { return new Geo().box(1.06, 0.1, 0.76, 0, 0, 0.36, '#4fb6ff', { gloss: 0.6 }).box(0.14, 0.04, 0.46, -0.26, 0.1, 0.36, '#ff9a3c', { glow: 0.6 }).box(0.14, 0.04, 0.46, 0, 0.1, 0.36, '#ff9a3c', { glow: 0.6 }).box(0.14, 0.04, 0.46, 0.26, 0.1, 0.36, '#ff9a3c', { glow: 0.6 }); }
export function parasol(c: string): Geo {
  const g = new Geo(); for (let i = 0; i < 8; i++) g.add(new THREE.SphereGeometry(1.15, 4, 5, (i / 8) * PI * 2, PI / 4, 0, PI * 0.42), 0, 0, 0, i % 2 ? '#fff4e2' : c, { sy: 0.62, gloss: 0.5 }).add(new THREE.SphereGeometry(1.13, 4, 5, (i / 8) * PI * 2, PI / 4, 0, PI * 0.42).scale(-1, 1, 1), 0, 0, 0, i % 2 ? '#d9c8b4' : c, { sy: 0.6 }); return g.rod(0.03, 1.25, 0, 0.12, 0, WOOD).sph(0.07, 0, 0.75, 0, GOLD, G);
}
/** A stack of alphabet blocks. The hurt version has lost a few. */
export function wallModel(hurt: boolean): Geo {
  const g = new Geo(), C = ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a', '#7a55c4']; for (let y = 0; y < 3; y++) for (let i = 0; i < 5; i++) { if (hurt && (i * 3 + y * 5) % 7 < 2 && y) continue; const c = C[(i * 2 + y * 3) % 5], z = -1 + i * 0.5, t = hurt ? ((i + y) % 3 - 1) * 0.09 : 0; g.box(0.47, 0.49, 0.48, t, y * 0.5, z, c, { gloss: 0.5, ry: t }).box(0.5, 0.26, 0.26, t, y * 0.5 + 0.11, z, CREAM, { ry: t, bevel: 0.02 }); } return g;
}
/** The storm: a violet haze over everything outside the circle, its bright edge, and the next circle in white. */
export function stormFloor() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Vector4() }, n: { value: new THREE.Vector4() }, t: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec4 c,n; uniform float t; varying vec2 p; void main(){ float d=distance(p,c.xy)-c.z; float w=sin(p.x*.8+t*1.3+sin(p.y*.6-t))*.5+.5; vec3 k=mix(vec3(.42,.12,.85),vec3(.95,.3,.85),w*.55); float a=smoothstep(0.,.5,d)*(.4+.13*w); float e=1.-smoothstep(.0,.22,abs(d)); vec3 o=mix(k,vec3(1.,.62,1.),e); a=max(a,e*.95); float q=1.-smoothstep(.05,.13,abs(distance(p,n.xy)-n.z)); float s=step(.35,fract(atan(p.y-n.y,p.x-n.x)*n.z*.32)); q*=s*n.w; o=mix(o,vec3(1.),q); a=max(a,q*.8); if(a<.01) discard; gl_FragColor=vec4(pow(o,vec3(2.2)),a);\n#include <colorspace_fragment>\n }' });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), m); f.rotation.x = -PI / 2; f.position.y = 0.14; f.renderOrder = 4; f.frustumCulled = false; return f;
}
export function stormWall() {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, r: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float t,r; varying vec2 u; void main(){ float x=u.x*r*3.; float w=sin(x*2.+t*2.+sin(u.y*9.-t*2.4))*.5+.5; float a=(1.-u.y)*(.3+.35*w); a+=.5*(1.-smoothstep(0.,.05,u.y)); gl_FragColor=vec4(pow(mix(vec3(.5,.18,1.),vec3(1.,.5,.95),w),vec3(2.2)),a);\n#include <colorspace_fragment>\n }' });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true), m); c.renderOrder = 6; c.frustumCulled = false; return c;
}
