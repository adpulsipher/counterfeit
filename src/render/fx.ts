import * as THREE from 'three';
import { cv, U } from './materials';
const MAX = 420, KINDS = ['puff', 'star', 'heart', 'note', 'bubble', 'spark', 'print', 'button', 'spring', 'confetti', 'marble', 'popcorn', 'butterfly', 'ember', 'gear', 'zzz'] as const;
export type FxKind = (typeof KINDS)[number];
interface Pt { k: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; max: number; s: number; grow: number; r: number; vr: number; c: THREE.Color; floor: boolean; flat: boolean }
function atlas() {
  return cv(512, 512, (c) => {
    c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round';
    KINDS.forEach((k, i) => {
      c.save(); c.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); c.beginPath();
      switch (k) {
        case 'puff': { const g = c.createRadialGradient(0, 0, 4, 0, 0, 54); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.arc(0, 0, 54, 0, 7); c.fill(); break; }
        case 'star': for (let j = 0; j < 10; j++) { const a = j * 0.628 - 1.57, r = j % 2 ? 22 : 50; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); break;
        case 'heart': c.moveTo(0, 42); c.bezierCurveTo(-74, -8, -38, -56, 0, -20); c.bezierCurveTo(38, -56, 74, -8, 0, 42); c.fill(); break;
        case 'note': c.ellipse(-18, 30, 18, 13, -0.4, 0, 7); c.fill(); c.lineWidth = 8; c.beginPath(); c.moveTo(-3, 28); c.lineTo(-3, -40); c.quadraticCurveTo(26, -34, 28, -6); c.stroke(); break;
        case 'bubble': c.lineWidth = 6; c.arc(0, 0, 44, 0, 7); c.stroke(); c.globalAlpha = 0.25; c.fill(); c.globalAlpha = 1; c.beginPath(); c.arc(-16, -18, 9, 0, 7); c.fill(); break;
        case 'spark': c.moveTo(0, -54); c.quadraticCurveTo(5, -5, 54, 0); c.quadraticCurveTo(5, 5, 0, 54); c.quadraticCurveTo(-5, 5, -54, 0); c.quadraticCurveTo(-5, -5, 0, -54); c.fill(); break;
        case 'print': c.ellipse(0, 0, 24, 40, 0, 0, 7); c.fill(); break;
        case 'button': c.arc(0, 0, 46, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.4; c.strokeStyle = '#000'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.stroke(); break;
        case 'spring': c.lineWidth = 8; for (let j = 0; j <= 40; j++) c.lineTo(Math.sin(j * 0.95) * 24, -46 + j * 2.3); c.stroke(); break;
        case 'confetti': c.fillRect(-26, -14, 52, 28); break;
        case 'marble': c.arc(0, 0, 42, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(6, 8, 12, 32, 0.7, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-15, -16, 9, 0, 7); c.fill(); break;
        case 'popcorn': for (const [x, y, r] of [[-18, 6, 24], [18, 8, 23], [0, -18, 26], [2, 14, 20]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.fillStyle = 'rgba(200,140,40,.5)'; c.beginPath(); c.arc(0, 6, 9, 0, 7); c.fill(); break;
        case 'butterfly': for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 24, -14, 24, 28, s * 0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(s * 18, 24, 16, 20, -s * 0.4, 0, 7); c.fill(); } break;
        case 'ember': { const g = c.createRadialGradient(0, 0, 2, 0, 0, 40); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.arc(0, 0, 44, 0, 7); c.fill(); break; }
        case 'gear': for (let j = 0; j < 32; j++) { const a = (j / 32) * 6.283, r = j % 4 < 2 ? 50 : 38; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.fill(); break;
        case 'zzz': c.font = 'bold 80px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Z', 0, 4); break;
      }
      c.restore();
    });
  });
}
/** All particles share one draw call. */
export class Fx {
  mesh: THREE.Mesh; private pts: Pt[] = []; private g = new THREE.InstancedBufferGeometry(); private a: Record<string, THREE.InstancedBufferAttribute> = {};
  constructor(private masked = true) {
    const q = new THREE.PlaneGeometry(1, 1); this.g.index = q.index; this.g.setAttribute('position', q.attributes.position); this.g.setAttribute('uv', q.attributes.uv);
    for (const [n, s] of [['iPos', 3], ['iDat', 4], ['iCol', 4]] as const) { this.a[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); this.a[n].setUsage(THREE.DynamicDrawUsage); this.g.setAttribute(n, this.a[n]); }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: atlas() }, uMask: U.uMask, uMaskR: U.uMaskR, uSee: masked ? U.uSee : { value: 0 }, uEye: U.uEye },
      vertexShader: `attribute vec3 iPos; attribute vec4 iDat, iCol; varying vec2 vu; varying vec4 vc; varying vec3 vw; void main(){ float c=cos(iDat.y), s=sin(iDat.y); float far=max(.3,-(viewMatrix*vec4(iPos,1.)).z); vec2 p=mat2(c,s,-s,c)*position.xy*(iDat.z<.5?iDat.x:min(iDat.x,far*.075)); vec4 w; if(iDat.w>.5){ w=viewMatrix*vec4(iPos+vec3(p.x,0.,p.y),1.);} else { w=viewMatrix*vec4(iPos,1.); w.xy+=p; } gl_Position=projectionMatrix*w; float k=iDat.z; vu=(vec2(mod(k,4.),3.-floor(k/4.))+uv)/4.; vc=iCol; vw=iPos; }`,
      fragmentShader: `uniform sampler2D map,uMask; uniform vec4 uMaskR,uEye; uniform float uSee; varying vec2 vu; varying vec4 vc; varying vec3 vw; void main(){ vec4 t=texture2D(map,vu); float s=1.; if(uSee>1.5) s=1.-smoothstep(uEye.z*.5,uEye.z,distance(vw.xz,uEye.xy)); else if(uSee>.5) s=texture2D(uMask,(vw.xz-uMaskR.xy)*uMaskR.zw).r; gl_FragColor=vec4(t.rgb*vc.rgb,t.a*vc.a*s); if(gl_FragColor.a<.01) discard; #include <colorspace_fragment>\n }`.replace('#include', '\n#include') });
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  add(kind: FxKind, x: number, y: number, z: number, c: string, o: Partial<Pt> = {}) {
    if (this.pts.length >= MAX) this.pts.shift();
    this.pts.push({ k: KINDS.indexOf(kind), x, y, z, vx: 0, vy: 0, vz: 0, g: 0, life: 0, max: 1, s: 0.3, grow: 0, r: 0, vr: 0, floor: false, flat: false, ...o, c: new THREE.Color(c) });
  }
  /** What spills out of a toy when it breaks. */
  burst(kind: string, x: number, z: number, hex: string) {
    const R = Math.random, P = ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a', '#e58fa8', '#7a55c4'];
    const go = (k: FxKind, n: number, col: (i: number) => string, o: (i: number) => Partial<Pt> = () => ({})) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = 1.5 + R() * 3.4; this.add(k, x, 0.6 + R() * 0.5, z, col(i), { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.5 + R() * 4, g: 12, max: 1.6 + R() * 1.2, s: 0.22 + R() * 0.16, r: R() * 6, vr: (R() - 0.5) * 12, floor: true, ...o(i) }); } };
    if (this.masked) go('puff', 9, () => '#fff1dc', () => ({ g: 0, vy: 0.6 + R(), max: 0.8, s: 0.6, grow: 1.4, floor: false }));
    switch (kind) {
      case 'buttons': go('button', 24, (i) => P[i % 6]); break; case 'confetti': go('confetti', 46, (i) => P[i % 6], () => ({ g: 4, s: 0.18, vy: 4 + R() * 3, max: 2.6 })); break;
      case 'feathers': go('puff', 30, () => '#ffffff', () => ({ g: 1.6, s: 0.42, max: 2.6, vy: 1.5 + R() * 2 })); break; case 'marbles': go('marble', 24, (i) => P[i % 6], () => ({ max: 3 })); break;
      case 'popcorn': go('popcorn', 30, (i) => (i % 3 ? '#fff6d8' : '#ffe08a'), () => ({ vy: 4 + R() * 4 })); break;
      case 'fireworks': for (let j = 0; j < 3; j++) { const cx = x + (R() - 0.5) * 2, cz = z + (R() - 0.5) * 2, cy = 1.4 + R(); for (let i = 0; i < 22; i++) { const a = R() * 6.28, b = R() * 3.14, v = 3.2; this.add('spark', cx, cy, cz, P[(j * 2) % 6], { vx: Math.cos(a) * Math.sin(b) * v, vy: Math.cos(b) * v, vz: Math.sin(a) * Math.sin(b) * v, g: 2, max: 1.1 + j * 0.3, s: 0.3 }); } } break;
      case 'butterflies': go('butterfly', 22, (i) => ['#7fc4ff', '#ff9ad0', '#ffe08a', '#b39aff'][i % 4], () => ({ g: -1.1, vy: 0.8 + R(), max: 3, s: 0.34, vr: (R() - 0.5) * 4, floor: false })); break;
      default: go('spring', 12, () => '#dfe2f0', () => ({ s: 0.36 })); go('gear', 8, () => '#e0a82e');
    }
    void hex;
  }
  /** A foot coming down in water: a ring spreading on the surface and a few drops. */
  splash(x: number, y: number, z: number, big = 1) {
    const R = Math.random; this.add('bubble', x, y + 0.02, z, '#e6fbff', { flat: true, max: 0.7, s: 0.3 * big, grow: 1.5 * big });
    for (let i = 0; i < 4 * big; i++) { const a = R() * 6.28, v = 0.5 + R() * 0.9; this.add('puff', x, y + 0.05, z, '#d8f6ff', { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.3 + R() * 1.1, g: 7, max: 0.45, s: 0.09 + R() * 0.07 }); }
  }
  trail(kind: string, x: number, z: number, a: number, hex: string, n: number) {
    const R = Math.random, bx = x - Math.cos(a) * 0.35, bz = z - Math.sin(a) * 0.35, side = n % 2 ? 1 : -1;
    switch (kind) {
      case 'dust': this.add('puff', bx, 0.15, bz, '#cfc2d8', { vy: 0.4, max: 0.7, s: 0.35, grow: 0.5 }); break;
      case 'prints': this.add('print', bx - Math.sin(a) * 0.17 * side, 0.07 + n % 7 * 0.001, bz + Math.cos(a) * 0.17 * side, hex, { max: 3.2, s: 0.42, flat: true, r: a + Math.PI / 2 }); break;
      case 'stars': this.add('star', bx, 0.3, bz, '#ffe08a', { vy: 0.7, max: 1, s: 0.26, vr: 3 }); break; case 'hearts': this.add('heart', bx, 0.4, bz, '#ff6f91', { vy: 0.9, max: 1.1, s: 0.28 }); break;
      case 'notes': this.add('note', bx, 0.5, bz, ['#7dffd0', '#ffe08a', '#ff9ad0'][n % 3], { vy: 1, vx: (R() - 0.5) * 0.6, max: 1.2, s: 0.34 }); break; case 'bubbles': this.add('bubble', bx, 0.4, bz, '#bfeaff', { vy: 0.8, vx: (R() - 0.5) * 0.7, max: 1.7, s: 0.2 + R() * 0.2 }); break;
      case 'sparks': for (let i = 0; i < 2; i++) this.add('spark', bx, 0.2, bz, '#fff0a0', { vx: (R() - 0.5) * 2.4, vy: 1.5 + R(), vz: (R() - 0.5) * 2.4, g: 6, max: 0.5, s: 0.22 }); break;
      case 'rainbow': ['#ff5b5b', '#ffb03a', '#ffe95a', '#5fdc7a', '#5ab4ff', '#b57aff'].forEach((c, i) => this.add('puff', bx - Math.sin(a) * (i - 2.5) * 0.13, 0.08 + i * 0.002, bz + Math.cos(a) * (i - 2.5) * 0.13, c, { max: 1.1, s: 0.3, flat: true })); break;
      case 'embers': for (let i = 0; i < 2; i++) this.add('ember', bx + (R() - 0.5) * 0.3, 0.2, bz + (R() - 0.5) * 0.3, i ? '#ff7a2a' : '#ffd04a', { vy: 1.4 + R(), vx: (R() - 0.5) * 0.5, max: 0.9, s: 0.32, grow: -0.25 }); break;
    }
  }
  update(dt: number) {
    const P = this.a.iPos.array as Float32Array, D = this.a.iDat.array as Float32Array, C = this.a.iCol.array as Float32Array; let n = 0;
    this.pts = this.pts.filter((p) => (p.life += dt) < p.max);
    for (const p of this.pts) {
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; p.s = Math.max(0.02, p.s + p.grow * dt);
      if (p.floor && p.y < 0.12) { p.y = 0.12; p.vy *= -0.42; p.vx *= 0.6; p.vz *= 0.6; p.vr *= 0.4; if (Math.abs(p.vy) < 0.5) p.vy = 0; }
      const f = Math.min(1, (p.max - p.life) * 3 / Math.min(1, p.max)); P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; D[n * 4] = p.s; D[n * 4 + 1] = p.r; D[n * 4 + 2] = p.k; D[n * 4 + 3] = p.flat ? 1 : 0; C[n * 4] = p.c.r; C[n * 4 + 1] = p.c.g; C[n * 4 + 2] = p.c.b; C[n * 4 + 3] = f; n++;
    }
    this.g.instanceCount = n; for (const k in this.a) this.a[k].needsUpdate = true; this.mesh.visible = n > 0;
  }
  clear() { this.pts = []; }
}
