import * as THREE from 'three';
export interface Opt { rx?: number; ry?: number; rz?: number; glow?: number; gloss?: number; bevel?: number; sx?: number; sy?: number; sz?: number; seg?: number }
const col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), N3 = new THREE.Matrix3(), v = new THREE.Vector3();

/** Collects simple shapes into one mesh, with colour, glow and gloss stored per vertex. Keeps draw calls low. */
export class Geo {
  pos: number[] = []; nor: number[] = []; colr: number[] = []; mat: number[] = []; idx: number[] = [];
  base = new THREE.Matrix4();
  /** Set where the following shapes are placed. */
  at(x = 0, y = 0, z = 0, ry = 0, s = 1) { this.base.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)); return this; }
  get empty() { return !this.idx.length; }
  private put(p: ArrayLike<number>, n: ArrayLike<number>, ix: ArrayLike<number>, x: number, y: number, z: number, c: string | THREE.Color, o: Opt) {
    Q.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0)); M.compose(v.set(x, y, z), Q, new THREE.Vector3(o.sx || 1, o.sy || 1, o.sz || 1)).premultiply(this.base); N3.getNormalMatrix(M);
    const b = this.pos.length / 3; col.set(c as any);
    for (let i = 0; i < p.length; i += 3) {
      v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(M); this.pos.push(v.x, v.y, v.z);
      v.set(n[i], n[i + 1], n[i + 2]).applyMatrix3(N3).normalize(); this.nor.push(v.x, v.y, v.z);
      this.colr.push(col.r, col.g, col.b); this.mat.push(o.glow || 0, o.gloss ?? 0.35);
    }
    for (let i = 0; i < ix.length; i++) this.idx.push(ix[i] + b);
    return this;
  }
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index ? g.index.array : Array.from({ length: p.length / 3 }, (_, i) => i);
    this.put(p, n, ix, x, y, z, c, o); g.dispose(); return this;
  }
  /** Box with softened edges, 44 triangles. x,z centre; y is the bottom. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) {
    const X = w / 2, Y = h / 2, Z = d / 2, b = Math.min(o.bevel ?? 0.06, X * 0.6, Y * 0.6, Z * 0.6), p: number[] = [], n: number[] = [], ix: number[] = [];
    const id: Record<string, number> = {}; let k = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let a = 0; a < 3; a++) {
      p.push(sx * (a === 0 ? X : X - b), sy * (a === 1 ? Y : Y - b), sz * (a === 2 ? Z : Z - b)); n.push(a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0); id[`${sx}${sy}${sz}${a}`] = k++;
    }
    const tri = (a: number, b2: number, c2: number) => { // orient outward
      const A = a * 3, B = b2 * 3, C = c2 * 3, ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], wx = p[C] - p[A], wy = p[C + 1] - p[A + 1], wz = p[C + 2] - p[A + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      if (nx * (p[A] + p[B] + p[C]) + ny * (p[A + 1] + p[B + 1] + p[C + 1]) + nz * (p[A + 2] + p[B + 2] + p[C + 2]) > 0) ix.push(a, b2, c2); else ix.push(a, c2, b2);
    };
    const quad = (a: number, b2: number, c2: number, d2: number) => { tri(a, b2, c2); tri(b2, c2, d2); };
    const I = (x2: number, y2: number, z2: number, a: number) => id[`${x2}${y2}${z2}${a}`];
    for (const s of [-1, 1]) { quad(I(s, -1, -1, 0), I(s, 1, -1, 0), I(s, -1, 1, 0), I(s, 1, 1, 0)); quad(I(-1, s, -1, 1), I(1, s, -1, 1), I(-1, s, 1, 1), I(1, s, 1, 1)); quad(I(-1, -1, s, 2), I(1, -1, s, 2), I(-1, 1, s, 2), I(1, 1, s, 2)); }
    for (const s of [-1, 1]) for (const u of [-1, 1]) {
      quad(I(s, u, -1, 0), I(s, u, 1, 0), I(s, u, -1, 1), I(s, u, 1, 1)); quad(I(s, -1, u, 0), I(s, 1, u, 0), I(s, -1, u, 2), I(s, 1, u, 2)); quad(I(-1, s, u, 1), I(1, s, u, 1), I(-1, s, u, 2), I(1, s, u, 2));
      for (const w2 of [-1, 1]) tri(I(s, u, w2, 0), I(s, u, w2, 1), I(s, u, w2, 2));
    }
    return this.put(p, n, ix, x, y + Y, z, c, o);
  }
  cyl(r0: number, r1: number, h: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.seg || 14, 1), x, y + h / 2, z, c, o); }
  rod(r: number, h: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.CylinderGeometry(r, r, h, o.seg || 8, 1), x, y, z, c, o); }
  sph(r: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { const s = o.seg || 14; return this.add(new THREE.SphereGeometry(r, s, Math.max(6, s * 0.7 | 0)), x, y, z, c, o); }
  dome(r: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), x, y, z, c, o); }
  tor(r: number, t: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.TorusGeometry(r, t, 7, o.seg || 18), x, y, z, c, o); }
  cap(r: number, l: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.CapsuleGeometry(r, l, 4, o.seg || 10), x, y, z, c, o); }
  lathe(pts: [number, number][], x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 18), x, y, z, c, o); }
  flat(shape: THREE.Shape, depth: number, x: number, y: number, z: number, c: string | THREE.Color, o: Opt = {}) { return this.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 8 }), x, y, z, c, o); }
  /** Coil spring. */
  coil(r: number, h: number, turns: number, t: number, x: number, y: number, z: number, c: string, o: Opt = {}) {
    class C extends THREE.Curve<THREE.Vector3> { getPoint(u: number) { return new THREE.Vector3(Math.cos(u * turns * 6.283) * r, u * h, Math.sin(u * turns * 6.283) * r); } }
    return this.add(new THREE.TubeGeometry(new C(), turns * 10, t, 5), x, y, z, c, o);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colr, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 2)); g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
export function heartShape(s: number) { const h = new THREE.Shape(); h.moveTo(0, -s); h.bezierCurveTo(-s * 1.6, s * 0.2, -s * 0.8, s * 1.2, 0, s * 0.45); h.bezierCurveTo(s * 0.8, s * 1.2, s * 1.6, s * 0.2, 0, -s); return h; }
export function starShape(s: number, n = 5, k = 0.45) { const h = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 6.283 + Math.PI / 2, r = i % 2 ? s * k : s; i ? h.lineTo(Math.cos(a) * r, Math.sin(a) * r) : h.moveTo(Math.cos(a) * r, Math.sin(a) * r); } h.closePath(); return h; }
export function gearShape(r: number, teeth: number, depth: number, hole: number) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = i % 4 < 2 ? r : r - depth; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); }
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h); } return s;
}
