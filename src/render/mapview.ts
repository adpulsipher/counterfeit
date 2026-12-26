import { scenery } from './fieldview';
import { landmarks } from './destinations';
import * as THREE from 'three';
import { World, type Wall } from '../core/world';
import { visibility, rng, inPoly, type V2, dist } from '../core/geom';
import type { RoomDef, WallStyle, FloorStyle } from '../maps/types';
import { LOOK } from '../maps/look';
import { Geo, gearShape } from './geo';
import { U, toyMat, texMat, cv, shade } from './materials';
import { MODELS } from './props';

/** The dark beyond the walls: each map keeps a hint of its own colour under the same ink-blue night. */
const night = (d: World['def']) => (d.royale ? d.outside : '#' + new THREE.Color(d.outside).lerp(new THREE.Color('#0d1a2e'), 0.72).getHexString());
const BLOCKS = ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a', '#7a55c4', '#e58fa8', '#6c9f4f', '#e8762e'];
const HALL_WALL: Record<string, WallStyle> = { playroom: 'blocks', workshop: 'planks', attic: 'planks' };

/** Static scenery for one map, merged into a few meshes, plus its moving parts. */
export class MapView {
  group = new THREE.Group(); walls = new THREE.Group(); private cars: THREE.Object3D[] = []; private wheels: THREE.Object3D[] = [];
  private belts: { m: THREE.Mesh; t: THREE.Texture; len: number }[] = []; private gear: THREE.Group | null = null; private shafts: THREE.Mesh[] = [];
  private doors: Record<string, THREE.Mesh> = {}; private doorK: Record<string, number> = {}; camHeads: THREE.Mesh[] = []; private camLeds: THREE.Mesh[] = []; light: THREE.Texture; dome: THREE.Mesh;
  private animateZone?: (t:number)=>void;
  constructor(public w: World, hi: boolean) {
    const d = w.def; this.light = this.bakeLight(hi); this.floors();
    if(d.royale){
      this.walls.add(scenery(d,hi,toyMat())); // squashed from above like any wall, so nothing tall hides a toy
      this.roomSigns();
    }else{
      this.buildWalls();this.roomSigns();this.props();
    }
    this.group.add(this.walls);
    const out = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), texMat(floorTex('plank', night(d), night(d)), { color: '#8b96ab' })); out.rotation.x = -Math.PI / 2; out.position.set(0, -0.06, 0); const uv = out.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 26, uv.getY(i) * 26); this.group.add(out);
    const r = rng(7), stars = cv(1024, 512, (c) => { const night = (q: World['def']) => '#' + new THREE.Color(q.outside).lerp(new THREE.Color('#0d1a2e'), 0.78).getHexString(); const q = c.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, night(d)); q.addColorStop(0.5, '#' + new THREE.Color(night(d)).multiplyScalar(2.3).getHexString()); q.addColorStop(1, night(d)); c.fillStyle = q; c.fillRect(0, 0, 1024, 512); for (let i = 0; i < 90; i++) { const x = r() * 1024, y = r() * 230, s = 3 + r() * 6; c.fillStyle = d.id === 'workshop' ? 'rgba(255,190,110,.55)' : 'rgba(222,240,186,.6)'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * 0.628, R = k % 2 ? s * 0.45 : s; c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.fill(); } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.MeshBasicMaterial({ map: stars, side: THREE.BackSide, depthWrite: false, toneMapped: false })); this.dome.renderOrder = -10; this.group.add(this.dome);
    if (d.train) this.train(); if (d.belts) this.buildBelts(); if (d.gear) this.buildGear(); if (d.moon) this.moon(); this.buildDoors();
    if(d.zone)this.animateZone=landmarks(w,g=>this.mesh(g,this.group,false),o=>this.group.add(o));
  }
  private mesh(g: Geo, parent: THREE.Object3D = this.group, cast = true) { const m = new THREE.Mesh(g.build(), toyMat()); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }

  /** Paints lamp pools with real wall shadows, plus soft contact shading along walls and under props. */
  private bakeLight(hi: boolean): THREE.Texture {
    const w = this.w, k = Math.min(hi?12:8,2048/Math.max(w.maxX-w.minX,w.maxY-w.minY)), W = Math.round((w.maxX - w.minX) * k), H = Math.round((w.maxY - w.minY) * k), X = (x: number) => (x - w.minX) * k, Y = (y: number) => (y - w.minY) * k;
    U.uLightR.value.set(w.minX, w.minY, 1 / (w.maxX - w.minX), 1 / (w.maxY - w.minY));
    const t = cv(W, H, (c) => {
      c.fillStyle = w.def.ambient; c.globalAlpha = 1; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter';
      for (const l of w.def.lamps) for (let j = 0; j < 4; j++) { // jittered copies soften the shadow edges
        const ox = l.x + Math.cos(j * 1.57) * 0.35, oy = l.y + Math.sin(j * 1.57) * 0.35, f = visibility(ox, oy, l.r * 1.25, w.sight, 0.9), g = c.createRadialGradient(X(ox), Y(oy), 0, X(ox), Y(oy), l.r * 1.25 * k), q = new THREE.Color(l.c), a = (l.i ?? 1) * 0.19, s = (n: number) => `rgba(${Math.round(q.r ** 0.4545 * 255)},${Math.round(q.g ** 0.4545 * 255)},${Math.round(q.b ** 0.4545 * 255)},${n})`;
        g.addColorStop(0, s(a)); g.addColorStop(0.35, s(a * 0.68)); g.addColorStop(0.7, s(a * 0.26)); g.addColorStop(1, s(0)); c.fillStyle = g; c.beginPath(); for (let i = 0; i < f.length; i += 2) c.lineTo(X(f[i]), Y(f[i + 1])); c.fill();
      }
      c.globalCompositeOperation = 'multiply'; c.lineCap = 'round';
      for (const [lw, a] of [[2.6, 0.1], [1.7, 0.12], [0.9, 0.16]]) { c.strokeStyle = `rgba(20,14,40,${a})`; c.lineWidth = lw * k; c.beginPath(); for (const s of w.walls) { c.moveTo(X(s.ax), Y(s.ay)); c.lineTo(X(s.bx), Y(s.by)); } c.stroke(); }
      for (const [grow, a] of [[0.5, 0.12], [0.28, 0.16], [0.1, 0.2]]) { c.fillStyle = `rgba(20,14,40,${a})`; for (const q of w.circs) { c.beginPath(); c.arc(X(q.x + 0.12), Y(q.y + 0.15), (q.r + grow) * k, 0, 7); c.fill(); } for (const b of w.boxes) { c.save(); c.translate(X(b.x + 0.12), Y(b.y + 0.15)); c.rotate(-Math.atan2(b.s, b.c)); c.beginPath(); c.roundRect(-(b.hw + grow) * k, -(b.hd + grow) * k, (b.hw + grow) * 2 * k, (b.hd + grow) * 2 * k, grow * k); c.fill(); c.restore(); } }
      c.globalCompositeOperation = 'source-over';
    }, false, false); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
  }
  private floors() {
    const by: Record<string, { room: RoomDef; polys: { p: V2[]; y: number }[] }> = {};
    this.w.def.rooms.forEach((r, i) => { const key = r.floor === 'rug' || r.floor === 'vinyl' ? r.id : r.floor + r.tint + (r.tint2 || ''); (by[key] ||= { room: r, polys: [] }).polys.push({ p: this.w.polys[i], y: (r.hall ? 0 : 0.03) + i * 0.0012 }); });
    for (const k in by) {
      const { room, polys } = by[k], pos: number[] = [], uv: number[] = [], idx: number[] = [], rug = room.floor === 'rug' || room.floor === 'vinyl';
      for (const { p, y } of polys) {
        const b = pos.length / 3, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), sx = Math.max(...xs) - x0, sy = Math.max(...ys) - y0;
        for (const [x, z] of p) { pos.push(x, y, z); uv.push(...(rug ? [(x - x0) / sx, (z - y0) / sy] : [x / 5, z / 5])); }
        for (const f of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) idx.push(b + f[0], b + f[2], b + f[1]);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, texMat(room.floor === 'vinyl' ? vinylTex(room.tint, room.tint2!) : rug ? rugTex(room.tint, room.tint2!) : floorTex(room.floor, room.tint, room.tint2 || shade(room.tint, 0.8)), { side: THREE.DoubleSide })); m.receiveShadow = true; this.group.add(m);
    }
  }
  private signs = new THREE.Group();
  /** Paints every room's symbol and name on its floor, on the clearest patch, and hangs name boards over its doorways. */
  private roomSigns() {
    const w = this.w, rooms = w.def.rooms.filter((r) => !r.hall && LOOK[r.id]); if (!rooms.length) return;
    const CW = 512, CH = 320, cols = 4, rows = Math.ceil(rooms.length / cols), pt = (floor: boolean) => cv(CW * cols, CH * rows, (c) => rooms.forEach((r, i) => {
      const X = (i % cols) * CW, Y = Math.floor(i / cols) * CH, k = LOOK[r.id]; c.save(); c.translate(X, Y); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      if (!floor) { c.fillStyle = '#f0e2c3'; c.fillRect(4, 4, CW - 8, 120); c.fillStyle = k.c; c.fillRect(4, 4, 112, 120); c.strokeStyle = '#1a2640'; c.lineWidth = 3; c.strokeRect(126, 13, CW - 143, 102); }
      const sc = floor ? 7.6 : 3.2, ic = new Path2D(k.p); let px = 72; const font = () => (c.font = `${px}px "Londrina Solid", sans-serif`); font(); const room = floor ? CW - 36 : CW - 172; while (c.measureText(r.name).width > room) { px -= 2; font(); }
      if (floor) { c.save(); c.translate(CW / 2 - 12 * sc, 8); c.scale(sc, sc); c.strokeStyle = 'rgba(14,22,38,.34)'; c.lineWidth = 1; c.stroke(ic); c.fillStyle = '#f4e8cd'; c.fill(ic, 'evenodd'); c.restore(); c.strokeStyle = 'rgba(14,22,38,.34)'; c.lineWidth = 8; c.strokeText(r.name, CW / 2, 254); c.fillStyle = '#f4e8cd'; c.fillText(r.name, CW / 2, 254); // stencilled on, then walked over for years
        c.globalCompositeOperation = 'destination-out'; for (let n = 0; n < 420; n++) { const a = (n * 2.399 + i) % 6.283, u = ((n * 73 + i * 31) % 512), v = ((n * 137 + i * 57) % 300), l = 3 + (n * 7) % 17; c.strokeStyle = `rgba(0,0,0,${0.16 + (n % 5) * 0.1})`; c.lineWidth = 0.8 + (n % 4) * 0.7; c.beginPath(); c.moveTo(u, v); c.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l * 0.5); c.stroke(); } c.globalCompositeOperation = 'source-over'; }
      else { c.save(); c.translate(26, 26); c.scale(sc, sc); c.fillStyle = '#1a2640'; c.fill(ic, 'evenodd'); c.restore(); c.fillStyle = '#1a2640'; c.fillText(r.name, CW / 2 + 56, 68); }
      c.restore();
    }));
    const quads = (list: { i: number; v: number[][]; n: number[]; h: number }[]) => { const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []; for (const q of list) { const b = pos.length / 3, u = (q.i % cols) / cols, t = Math.floor(q.i / cols) / rows; q.v.forEach((p, j) => { pos.push(p[0], p[1], p[2]); nor.push(q.n[0], q.n[1], q.n[2]); uv.push(u + (j === 1 || j === 2 ? 1 / cols : 0), 1 - t - (j < 2 ? q.h / rows : 0)); }); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; };
    const belts = w.def.belts || [], blocked = (x: number, y: number) => w.def.royale ? !w.walkable(x,y) : w.def.zone?.pads.some(p=>dist(x,y,p.x,p.y)<1.7) || (Math.hypot(x,y)>9&&w.wet(x,y)>-.35&&w.def.zone?.id==='water') || w.circs.some((q) => dist(q.x, q.y, x, y) < q.r + 0.1) || w.boxes.some((q) => { const dx = x - q.x, dy = y - q.y; return Math.abs(dx * q.c - dy * q.s) < q.hw + 0.1 && Math.abs(dx * q.s + dy * q.c) < q.hd + 0.1; }) || w.def.vents.some((q) => dist(q.x, q.y, x, y) < 0.9) || w.def.stations.some((q) => dist(q.x, q.y, x, y) < (q.game === 'inspect' ? 1.3 : 0.7)) || belts.some((q) => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
    const floor = rooms.map((r, i) => {
      const p = w.polys[w.def.rooms.indexOf(r)], [cx, cy] = w.center(r.id); let best = 1e9, bx = cx, by = cy, bs = 1;
      for (const s of [1.12, 0.95, 0.8]) { const W = 6.4 * s, H = 4 * s; for (let y = cy - 7; y <= cy + 7; y += 0.5) for (let x = cx - 7; x <= cx + 7; x += 0.5) { let bad = 0; for (let a = -3; a <= 3; a++) for (let b = -2; b <= 3; b++) { const q = x + (a / 6) * W, z = y + (b / 4) * H; if (!inPoly(p, q, z)) bad += 6; else if (blocked(q, z)) bad += b > 0 ? 4 : 1.2; } const v = bad + dist(x, y, cx, cy) * 0.1 + (1.12 - s) * 9; if (v < best) { best = v; bx = x; by = y; bs = s; } } }
      const g = w.def.zone && (i===0||w.lift(cx,cy,0)>.66) ? .134+w.lift(cx,cy,0) : w.def.zone?.id === 'water' ? 0.18 : w.def.gear && r.id === 'hub' ? 0.24 : 0.055 + i * 0.0006, W = 3.2 * bs, H = 2 * bs; return { i, h: 1, n: [0, 1, 0], v: [[bx - W, g, by + H], [bx + W, g, by + H], [bx + W, g, by - H], [bx - W, g, by - H]] };
    });
    const m = new THREE.Mesh(quads(floor), texMat(pt(true), { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; m.receiveShadow = true; this.group.add(m);
    const boards: Parameters<typeof quads>[0] = []; for (const id in w.doorSegs) { const i = rooms.findIndex((r) => r.id === id); if (i < 0) continue; for (const s of w.doorSegs[id]) { const L = Math.hypot(s.bx - s.ax, s.by - s.ay), ux = (s.bx - s.ax) / L, uy = (s.by - s.ay) / L, x = (s.ax + s.bx) / 2, y = (s.ay + s.by) / 2, W = Math.min(1.7, L / 2), H = W * 0.25; for (const f of [1, -1]) { const nx = -uy * f, ny = ux * f, tx = ny, ty = -nx, ox = x + nx * 0.05, oy = y + ny * 0.05; boards.push({ i, h: 0.4, n: [nx, 0, ny], v: [[ox - tx * W, 2.72 - H, oy - ty * W], [ox + tx * W, 2.72 - H, oy + ty * W], [ox + tx * W, 2.72 + H, oy + ty * W], [ox - tx * W, 2.72 + H, oy - ty * W]] }); } } }
    if (boards.length) { this.signs.add(new THREE.Mesh(quads(boards), texMat(pt(false), { transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }))); this.group.add(this.signs); }
  }
  private buildWalls() {
    const chunks: Record<string, Geo> = {}, w = this.w, r = rng(11), letters: { m: THREE.Matrix4; i: number }[] = [];
    const chunk = (x: number, y: number) => (chunks[Math.floor((x + 200) / 22) + ',' + Math.floor((y + 200) / 22)] ||= new Geo());
    for (const s of w.walls) { const room = w.def.rooms[s.owner]; this.wall(s, room.wall || HALL_WALL[w.def.id], room, chunk, r, letters);
      const k = LOOK[room.id]; if (!k || room.hall) continue; // a glowing skirting board in the room's own colour
      const L = Math.hypot(s.bx - s.ax, s.by - s.ay), x = (s.ax + s.bx) / 2 - s.nx * 0.06, y = (s.ay + s.by) / 2 - s.ny * 0.06; chunk(x, y).at(x, 0, y, -Math.atan2(s.by - s.ay, s.bx - s.ax)).box(L, 0.34, 0.16, 0, 0, 0, k.c, { glow: 0.55, bevel: 0.04 }); }
    // corner posts hide the joins
    const ends: { x: number; y: number; a: number; o: number }[] = [];
    for (const s of w.walls) { const a = Math.atan2(s.by - s.ay, s.bx - s.ax); ends.push({ x: s.ax, y: s.ay, a, o: s.owner }, { x: s.bx, y: s.by, a, o: s.owner }); }
    const used = new Set<number>();
    ends.forEach((e, i) => {
      if (used.has(i)) return; const mates = ends.map((q, j) => ({ q, j })).filter(({ q, j }) => j !== i && dist(q.x, q.y, e.x, e.y) < 0.35); mates.forEach((m) => used.add(m.j));
      if (mates.length === 1) { let da = Math.abs(mates[0].q.a - e.a) % Math.PI; da = Math.min(da, Math.PI - da); if (da < 0.5) return; }
      const c = BLOCKS[(i * 5) % 8], g = chunk(e.x, e.y).at(e.x, 0, e.y, r() * 6), id = w.def.id;
      if (id === 'playroom') g.cyl(0.34, 0.34, 2.45, 0, 0, 0, c, { seg: 12 }).cyl(0.4, 0.4, 0.16, 0, 0, 0, shade(c, 0.8), { seg: 12 }).sph(0.36, 0, 2.6, 0, shade(c, 1.2));
      else if (id === 'workshop') g.cyl(0.32, 0.32, 2.5, 0, 0, 0, '#6b4630', { seg: 10 }).cyl(0.4, 0.4, 0.14, 0, 2.45, 0, '#d9a441', { seg: 10, gloss: 0.9 }).cyl(0.4, 0.4, 0.14, 0, 0, 0, '#d9a441', { seg: 10, gloss: 0.9 });
      else g.box(0.62, 2.55, 0.62, 0, 0, 0, '#4d3f50', { gloss: 0 });
    });
    for (const k in chunks) if (!chunks[k].empty) this.mesh(chunks[k], this.walls);
    if (letters.length) {
      const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3();
      for (const { m, i } of letters) { const b = pos.length / 3; n.set(0, 0, 1).transformDirection(m); for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { v.set(x, y, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(((i % 8) + x + 0.5) / 8, 1 - ((i >> 3) + 0.5 - y) / 4); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      this.walls.add(new THREE.Mesh(g, texMat(letterTex(), { transparent: true, alphaTest: 0.4 })));
    }
  }
  private wall(s: Wall, style: WallStyle, room: RoomDef, chunk: (x: number, y: number) => Geo, r: () => number, letters: { m: THREE.Matrix4; i: number }[]) {
    const L = Math.hypot(s.bx - s.ax, s.by - s.ay), ux = (s.bx - s.ax) / L, uy = (s.by - s.ay) / L, ry = -Math.atan2(uy, ux);
    const put = (at: number, out = 0.35) => { const x = s.ax + ux * at + s.nx * out, y = s.ay + uy * at + s.ny * out; return chunk(x, y).at(x, 0, y, ry); };
    const run = (step: number, f: (at: number, w: number, i: number) => void) => { const n = Math.max(1, Math.round(L / step)), w = L / n; for (let i = 0; i < n; i++) f((i + 0.5) * w, w, i); };
    switch (style) {
      case 'blocks': {
        const mono = room.hall ? ['#6a6fb4', '#7a7fc6', '#5c61a4'] : room.id === 'castle' ? ['#8f96d8', '#a5abe6', '#7a80c4'] : BLOCKS;
        for (let row = 0; row < 2; row++) run(1.15, (at, w, i) => {
          const h = 1.14, c = mono[Math.floor(r() * mono.length)], jx = (r() - 0.5) * 0.06, g = put(at, 0.42 + jx); g.box(w * 0.985, h, 0.86, 0, row * h, 0, c, { bevel: 0.09, gloss: 0.35 });
          if (!room.hall ? r() < 0.5 : r() < 0.12) { const li = Math.floor(r() * 26), sz = Math.min(w, h) * 0.72, m = new THREE.Matrix4().makeTranslation(0, row * h + h / 2, 0.437).multiply(new THREE.Matrix4().makeScale(sz, sz, 1)).premultiply(g.base); letters.push({ m, i: li }); }
          if (row === 1 && r() < (room.hall ? 0.25 : 0.6)) { const sz = Math.min(w, 0.86) * 0.72, m = new THREE.Matrix4().makeTranslation(0, h * 2 + 0.008, 0).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(sz, sz, 1)).premultiply(g.base); letters.push({ m, i: Math.floor(r() * 26) }); } void i;
        }); break;
      }
      case 'books': { let at = 0; const cs = ['#8f3440', '#2f5f7f', '#b98a3a', '#3f6f55', '#6a4488', '#c06a4a', '#394a72', '#d8c7a4']; while (at < L - 0.05) { const w = Math.min(L - at, 0.26 + r() * 0.32), h = 1.85 + r() * 0.6, c = cs[Math.floor(r() * 8)], g = put(at + w / 2, 0.42); g.box(w * 0.97, h, 0.84, 0, 0, 0, c, { bevel: 0.05, gloss: 0.25 }); if (w > 0.3) { g.box(w * 0.99, 0.07, 0.86, 0, h * 0.78, 0, shade(c, 1.5), { bevel: 0.01, gloss: 0.8 }); g.box(w * 0.99, 0.07, 0.86, 0, h * 0.2, 0, shade(c, 1.5), { bevel: 0.01, gloss: 0.8 }); } g.box(w * 0.7, 0.03, 0.7, 0, h, -0.04, '#f3e8d2', { bevel: 0.005 }); at += w; } break; }
      case 'crayons': run(0.44, (at, w, i) => { const h = 1.9 + r() * 0.35, c = BLOCKS[(i * 3 + Math.floor(at)) % 8], g = put(at, 0.26); g.cyl(w / 2, w / 2, h, 0, 0, 0, c, { seg: 9, gloss: 0.15 }).cyl(w / 2 + 0.012, w / 2 + 0.012, h * 0.62, 0, h * 0.14, 0, shade(c, 1.4), { seg: 9, gloss: 0 }).cyl(w / 2 - 0.02, 0.05, 0.42, 0, h, 0, c, { seg: 9, gloss: 0.15 }); }); break;
      case 'planks': { const base = room.hall ? (this.w.def.id === 'attic' ? '#5f5268' : '#7a5238') : room.id === 'dollhouse' ? '#f2c4cc' : room.id === 'chest' ? '#a8683c' : room.id === 'birdcage' ? '#5a8f4a' : room.id === 'mirrors' ? '#c4c8e4' : room.id === 'quality' ? '#bfe8d0' : room.id === 'paint' ? '#d9e4dc' : '#96653c';
        run(0.62, (at, w) => { const h = 2.12 + r() * 0.16; put(at, 0.2).box(w * 0.965, h, 0.34, 0, 0, 0, shade(base, 0.88 + r() * 0.26), { bevel: 0.03, gloss: 0.08 }); }); put(L / 2, 0.2).box(L + 0.1, 0.16, 0.5, 0, 2.2, 0, shade(base, 0.72), { bevel: 0.04, gloss: 0.1 }).box(L, 0.24, 0.42, 0, 0, 0.02, shade(base, 0.72), { bevel: 0.03, gloss: 0.1 }); break; }
      case 'pegboard': run(1.9, (at, w, i) => { const g = put(at, 0.18), c = room.id === 'hub' ? '#5a4a66' : '#b98d5c'; g.box(w * 0.99, 2.3, 0.28, 0, 0, 0, c, { bevel: 0.03, gloss: 0.1 }).box(w, 0.16, 0.44, 0, 2.28, 0, '#6b4630').box(w, 0.26, 0.4, 0, 0, 0, '#6b4630'); for (let a = -2; a <= 2; a++) for (let b = 0; b < 4; b++) g.box(0.05, 0.05, 0.02, a * w * 0.18, 0.5 + b * 0.45, 0.145, '#4a3344', { bevel: 0.004 }); if (w > 1.2) switch (i % 4) { case 0: g.rod(0.045, 0.8, 0, 1.25, 0.2, '#c98a4a').box(0.42, 0.18, 0.14, 0, 1.6, 0.2, '#aab0c2', { gloss: 0.9 }); break; case 1: g.flat(gearShape(0.3, 10, 0.07, 0.09), 0.06, 0, 1.4, 0.16, '#d9a441', { gloss: 0.9 }); break; case 2: g.box(0.7, 0.3, 0.03, 0.1, 1.25, 0.18, '#aab0c2', { gloss: 0.9, bevel: 0.01 }).box(0.22, 0.36, 0.07, -0.36, 1.22, 0.18, '#d9433b'); break; default: for (const k of [-0.2, 0, 0.2]) g.rod(0.03, 0.42, k, 1.5, 0.18, '#aab0c2').rod(0.055, 0.26, k, 1.2, 0.18, BLOCKS[Math.round(k * 5) + 2]); } }); break;
      case 'bricks': for (let row = 0; row < 5; row++) run(0.95, (at, w) => put(at, 0.32 + r() * 0.05).box(w * 0.955, 0.44, 0.6, (row % 2 ? 0.2 : -0.2) * w * 0.5, row * 0.465, 0, ['#8a4b3f', '#9d5a4a', '#7a4036', '#a8664f'][Math.floor(r() * 4)], { bevel: 0.05, gloss: 0 })); break;
      case 'boxes': run(1.7, (at, w, i) => { const h = 1.2 + r() * 0.5, g = put(at, 0.5), c = ['#b98a58', '#c79a63', '#a87a4a'][i % 3]; g.box(w * 0.97, h, 0.95, 0, 0, 0, c, { bevel: 0.03, gloss: 0 }).box(0.2, h + 0.01, 0.97, 0, 0, 0, '#dcc08c', { bevel: 0.01 }); const h2 = 2.35 - h, w2 = w * (0.7 + r() * 0.25); g.box(w2, h2, 0.8, (r() - 0.5) * 0.2, h, -0.04, shade(c, 0.86 + r() * 0.3), { bevel: 0.03, gloss: 0, ry: (r() - 0.5) * 0.08 }); }); break;
      case 'suitcases': run(1.6, (at, w, i) => { let y = 0, k = i; const g = put(at, 0.42); while (y < 2.1) { const h = 0.42 + r() * 0.34, c = ['#7a4636', '#4f6a86', '#b98a4a', '#5f7a6a', '#8a3f52', '#5a4a72'][k++ % 6], w2 = w * (0.84 + r() * 0.14); g.box(w2, h, 0.82, (r() - 0.5) * 0.1, y, 0, c, { bevel: 0.07, gloss: 0.3 }); for (const q of [-0.3, 0.3]) g.box(0.1, h + 0.01, 0.84, q * w2, y, 0, shade(c, 0.62), { bevel: 0.01 }); g.box(0.2, 0.09, 0.06, 0, y + h * 0.5, 0.42, '#d9a441', { gloss: 0.9 }); y += h; } }); break;
    }
  }
  private props() {
    const d = this.w.def, chunks: Record<string, Geo> = {};
    const add = (k: string, x: number, y: number, r = 0, s = 1, c?: string, lift = 0.03) => { if (!MODELS[k]) throw new Error('no model ' + k); const g = (chunks[Math.floor((x + 200) / 22) + ',' + Math.floor((y + 200) / 22)] ||= new Geo()); g.at(x, lift, y, r, s); MODELS[k](g, c); };
    for (const p of d.props) add(p.k, p.x, p.y, p.r, p.s, p.c); for (const s of d.stations) add(s.prop, s.x, s.y, s.r);
    const lob = !d.stations.length; add('musicbox', d.button.x, d.button.y); if (!lob) { add('camdesk', d.camDesk.x, d.camDesk.y, d.camDesk.r); add('fuse', d.fix.lights.x, d.fix.lights.y, d.fix.lights.r); add('radio', d.fix.radio.x, d.fix.radio.y, d.fix.radio.r); }
    if (!lob) { for (const q of d.fix.hold) add('plate', q.x, q.y); for (const q of d.fix.purge) add('valve', q.x, q.y); } for (const v of d.vents) add(v.box ? 'hidebox' : 'hole', v.x, v.y);
    if (d.train) { const g = (chunks.rails ||= new Geo()); const n = Math.floor(this.w.trackLen / 0.8); for (let i = 0; i < n; i++) { const p = this.w.trackAt((i * this.w.trackLen) / n); g.at(p.x, 0.045, p.y, -p.a).box(0.26, 0.07, 1.35, 0, 0, 0, '#8a5a3a', { bevel: 0.02, gloss: 0 }); for (const z of [-0.45, 0.45]) g.box(this.w.trackLen / n + 0.05, 0.07, 0.09, 0, 0.07, z, '#c3c7d8', { bevel: 0.015, gloss: 0.9 }); } }
    for (const k in chunks) this.mesh(chunks[k]);
    d.cams.forEach((c) => { const g = new Geo(); MODELS.cam(g); const m = this.mesh(g, this.group, false); m.position.set(c.x, c.h - 0.4, c.y); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(c.tx - c.x, c.ty - c.y); m.rotation.x = 0.35; this.camHeads.push(m); const led = new THREE.Mesh(new Geo().sph(0.05, 0.12, 0.09, 0.26, '#ff3b30', { glow: 1.6, seg: 8 }).build(), toyMat()); m.add(led); this.camLeds.push(led); });
  }
  private train() {
    const T = this.w.def.train!;
    for (let i = 0; i < T.cars; i++) {
      const g = new Geo(), c = ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a'][i % 4];
      for (const x of [-0.7, 0, 0.7]) for (const z of [-0.5, 0.5]) g.cyl(0.24, 0.24, 0.1, x, 0.19, z > 0 ? 0.55 : -0.55, '#33263a', { rx: Math.PI / 2, seg: 14 }).cyl(0.1, 0.1, 0.13, x, 0.18, z > 0 ? 0.55 : -0.55, '#e8b04a', { rx: Math.PI / 2, seg: 10, gloss: 0.9 });
      g.box(2.2, 0.2, 1.05, 0, 0.3, 0, '#33263a');
      if (this.w.def.id==='market'){
        for(const z of [-.544,.544]){
          for(let j=0;j<=7;j++)g.rod(.023,.639,-.974+.278*j,.769,z,'#ccdef4');
          for(let j=0;j<3;j++)g.rod(.031,2.038,0,.58+.222*j,z,'#ccdef4',{rz:Math.PI/2});
        }
        g.rod(.072,1.328,-1.03,1.075,0,c,{rx:Math.PI/2});
        if(!i)g.box(.916,.863,.872,0,.513,0,'#eb9b4c').sph(.229,.546,.737,0,'#68cc47');
      }else if (!i) g.rod(0.42, 1.25, 0.35, 0.92, 0, '#2f9e57', { rz: Math.PI / 2, seg: 18, gloss: 0.8 }).tor(0.43, 0.04, 0.1, 0.92, 0, '#e8b04a', { ry: Math.PI / 2, gloss: 0.9 }).tor(0.43, 0.05, 0.95, 0.92, 0, '#e8b04a', { ry: Math.PI / 2, gloss: 0.9 }).cyl(0.13, 0.2, 0.42, 0.65, 1.28, 0, '#33263a').sph(0.15, 1.0, 1.0, 0, '#fff0b8', { glow: 1.5 }).box(0.8, 1.05, 1.0, -0.68, 0.45, 0, c).box(0.98, 0.12, 1.16, -0.68, 1.5, 0, '#e0a82e').box(0.4, 0.4, 1.03, -0.68, 0.95, 0, '#ffe08a', { glow: 0.8 }).dome(0.14, 0.15, 1.3, 0, '#e8b04a', { gloss: 0.9 }).cyl(0.42, 0.2, 0.3, 1.15, 0.1, 0, '#d9433b', { rz: -Math.PI / 2, sx: 0.5 });
      else { g.box(2.2, 0.22, 1.1, 0, 0.48, 0, c); for (const z of [-0.5, 0.5]) g.box(2.2, 0.18, 0.1, 0, 0.7, z, shade(c, 1.25)); for (const x of [-0.55, 0.55]) g.box(0.6, 0.08, 0.75, x, 0.69, 0, '#fff1df', { gloss: 0 }); }
      const m = this.mesh(g, this.group, false); this.cars.push(m);
    }
  }
  private buildBelts() {
    for (const b of this.w.def.belts!) {
      const along = b.vx ? b.w : b.h, t = cv(128, 128, (c) => { c.fillStyle = '#3a3448'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#474058'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 32, 128, 14); c.strokeStyle = '#f0b84a'; c.lineWidth = 12; c.lineJoin = 'round'; c.beginPath(); c.moveTo(38, 82); c.lineTo(64, 50); c.lineTo(90, 82); c.stroke(); }, true); t.repeat.set(1, along / 2);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.vx ? b.h : b.w, along), texMat(t)); m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.rotation.y = b.vx ? -Math.PI / 2 * Math.sign(b.vx) : b.vy > 0 ? Math.PI : 0; m.position.set(b.x + b.w / 2, 0.06, b.y + b.h / 2); m.receiveShadow = true; this.group.add(m); this.belts.push({ m, t, len: 2 });
      const g = new Geo(); if (b.vx) for (const z of [b.y, b.y + b.h]) g.box(b.w, 0.12, 0.12, b.x + b.w / 2, 0, z, '#e0a82e'); else for (const x of [b.x, b.x + b.w]) g.box(0.12, 0.12, b.h, x, 0, b.y + b.h / 2, '#e0a82e'); this.mesh(g, this.group, false);
    }
  }
  private buildGear() {
    const q = this.w.def.gear!, g = new Geo(), o = { gloss: 0.7 }; g.flat(gearShape(q.r - 0.25, 26, 0.42, 1.3), 0.06, 0, 0.04, 0, '#c08d3e', { rx: -Math.PI / 2, ...o }).flat(gearShape(3.6, 18, 0.3, 1.3), 0.05, 0, 0.12, 0, '#9a6c2c', { rx: -Math.PI / 2, ...o }).cyl(1.3, 1.3, 0.05, 0, 0.13, 0, '#e0a82e', { seg: 26, ...o });
    const L = q.r - 0.35; for (let i = -5; i <= 5; i++) g.box((L * 2) / 11 - 0.03, 2.15, 0.26, (i * L * 2) / 11, 0.14, 0, i % 2 ? '#6b5a86' : '#7d6a9c', { gloss: 0.5 }).sph(0.07, (i * L * 2) / 11, 1.9, 0.14, '#e8b04a', { gloss: 1, seg: 8 }).sph(0.07, (i * L * 2) / 11, 1.9, -0.14, '#e8b04a', { gloss: 1, seg: 8 }); g.box(L * 2, 0.2, 0.42, 0, 2.28, 0, '#e0a82e', o).cyl(0.45, 0.45, 2.6, 0, 0.12, 0, '#e8b04a', { seg: 18, gloss: 0.9 }).sph(0.4, 0, 2.8, 0, '#d9433b', { gloss: 0.9 });
    this.gear = new THREE.Group(); this.gear.position.set(q.x, 0, q.y); this.mesh(g, this.gear, false); this.group.add(this.gear);
  }
  private moon() {
    for (const m of this.w.def.moon!) {
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0.1 } }, vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying float h; uniform float k; void main(){ gl_FragColor = vec4(vec3(.3,.45,1.) * k * h * (1.-h) * 1.6, 1.); }' });
      const c = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.42, m.r * 0.92, 11, 28, 1, true), mat); c.position.y = 5.5; this.shafts.push(c); this.group.add(c);
    }
  }
  private buildDoors() {
    for (const id in this.w.doorSegs) {
      const g = new Geo(); for (const s of this.w.doorSegs[id]) { const L = Math.hypot(s.bx - s.ax, s.by - s.ay), n = Math.max(1, Math.round(L / 0.55)), ry = -Math.atan2(s.by - s.ay, s.bx - s.ax); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; g.at(s.ax + (s.bx - s.ax) * f, 0, s.ay + (s.by - s.ay) * f, ry).box((L / n) * 0.96, 2.05, 0.26, 0, 0, 0, i % 2 ? '#d9433b' : '#f6ead6', { bevel: 0.05 }); } }
      const m = this.mesh(g, this.group, false); m.visible = false; this.doors[id] = m; this.doorK[id] = 0;
    }
  }
  update(dt: number, gt: number, doors: string[], watched: boolean, top: boolean) {
    const w = this.w, d = w.def;
    this.animateZone?.(gt);
    this.walls.scale.y = top ? 0.6 : 1; this.signs.visible = !top;
    this.cars.forEach((m, i) => { const h = w.trainHead(gt).s, c = w.trackAt(h - i * 2.5); m.position.set(c.x, 0.06, c.y); m.rotation.y = -c.a; });
    if (d.belts) { const s = w.beltSign(gt); for (const b of this.belts) { b.t.offset.y -= (dt * 2.3 * s) / 2; b.t.center.set(0.5, 0.5); b.t.rotation = 0; b.t.repeat.y = Math.abs(b.t.repeat.y) * s; } }
    if (this.gear) { this.gear.rotation.y = -w.gearAngle(gt); this.gear.scale.y = top ? 0.7 : 1; }
    if (d.moon) { const b = w.moonBeams(gt); b.forEach(([x, y], i) => { U.uMoon.value[i].set(x, y, d.moon![i].r, 0); this.shafts[i].position.x = x; this.shafts[i].position.z = y; (this.shafts[i].material as THREE.ShaderMaterial).uniforms.k.value = top ? 0.05 : 0.13; }); U.uMoonK.value = 1; } else U.uMoonK.value = 0;
    for (const id in this.doors) { const on = doors.includes(id); this.doorK[id] = THREE.MathUtils.clamp(this.doorK[id] + (on ? dt * 6 : -dt * 4), 0, 1); const k = this.doorK[id], m = this.doors[id]; m.visible = k > 0.01; m.scale.y = k * (top ? 0.62 : 1) + 0.001; }
    const on = watched && (gt * 2) % 1 < 0.6; for (const l of this.camLeds) l.visible = on;
  }
  dispose() {
    const kept = new Set(Object.values(texCache)); this.group.traverse((o) => { for (const m of [(o as THREE.Mesh).material].flat()) { const t = (m as THREE.MeshStandardMaterial | undefined)?.map; if (t) { if (!kept.has(t)) t.dispose(); m.dispose(); } } }); // painted for this map only
    this.group.traverse((o) => { if(o instanceof THREE.InstancedMesh)o.dispose();if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); }); this.light.dispose(); this.group.removeFromParent(); }
}
const texCache: Record<string, THREE.Texture> = {};
function letterTex() { return (texCache.letters ||= cv(1024, 512, (c) => { c.clearRect(0, 0, 1024, 512); c.fillStyle = '#fff4e0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '108px "Londrina Solid", sans-serif'; for (let i = 0; i < 26; i++) c.fillText(String.fromCharCode(65 + i), (i % 8) * 128 + 64, (i >> 3) * 128 + 70); })); }
function rugTex(a: string, b: string) {
  return cv(1024, 1024, (c) => {
    const C = 512; c.fillStyle = shade(a, 0.75); c.fillRect(0, 0, 1024, 1024); const ring = (r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(C, C, r, 0, 7); c.fill(); };
    ring(500, a); ring(462, b); ring(444, shade(a, 0.82)); c.fillStyle = b; for (let i = 0; i < 28; i++) { const t = (i / 28) * 6.283; c.beginPath(); c.ellipse(C + Math.cos(t) * 400, C + Math.sin(t) * 400, 24, 11, t + 1.57, 0, 7); c.fill(); }
    ring(356, b); ring(342, a); c.fillStyle = shade(a, 1.25); for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.283; c.beginPath(); c.moveTo(C + Math.cos(t - 0.2) * 230, C + Math.sin(t - 0.2) * 230); c.lineTo(C + Math.cos(t) * 325, C + Math.sin(t) * 325); c.lineTo(C + Math.cos(t + 0.2) * 230, C + Math.sin(t + 0.2) * 230); c.fill(); }
    ring(222, shade(a, 0.7)); ring(206, b); ring(190, a);
    for (let i = 0; i < 16000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; c.fillRect((i * 331.7) % 1024, (i * 77.31) % 1024, 2, 6); }
  });
}
/** One giant record, grooves and all. */
function vinylTex(a: string, b: string) {
  return cv(1024, 1024, (c) => {
    const C = 512; c.fillStyle = shade(b, 0.7); c.fillRect(0, 0, 1024, 1024); const ring = (r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(C, C, r, 0, 7); c.fill(); };
    ring(500, a); for (let r = 490; r > 235; r -= 9) { c.strokeStyle = r % 4 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.4)'; c.lineWidth = 3; c.beginPath(); c.arc(C, C, r, 0, 7); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.11)'; for (const t of [0.5, 0.5 + Math.PI]) { c.beginPath(); c.moveTo(C, C); c.arc(C, C, 494, t, t + 0.55); c.fill(); } ring(225, b); ring(205, shade(b, 1.35)); ring(190, b); ring(22, a);
  });
}
/** 512px tile covering 5x5 units. */
function floorTex(s: FloorStyle, a: string, b: string): THREE.Texture {
  const key = s + a + b; if (texCache[key]) return texCache[key]; const r = rng(a.length + s.length * 31 + parseInt(a.slice(1), 16));
  return (texCache[key] = cv(512, 512, (c) => {
    const N = 512, grain = (n: number, k: number, w = 2, h = 2) => { for (let i = 0; i < n; i++) { c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${k})` : `rgba(0,0,0,${k * 1.3})`; c.fillRect(r() * N, r() * N, w, h); } };
    c.fillStyle = a; c.fillRect(0, 0, N, N);
    const planks = (n: number, gap: string) => { const h = N / n; for (let i = 0; i < n; i++) { const off = (i * 197) % N; c.fillStyle = shade(a, 0.9 + r() * 0.24); c.fillRect(0, i * h, N, h); c.fillStyle = shade(a, 0.9 + r() * 0.24); c.fillRect(off, i * h, N * 0.45, h); for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(40,20,20,${0.05 + r() * 0.09})`; c.lineWidth = 1 + r() * 2; const y = i * h + r() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 5, 340, y - 5, N, y); c.stroke(); } c.fillStyle = gap; c.fillRect(0, i * h, N, 3); c.fillRect(off, i * h, 3, h); c.fillRect((off + N * 0.45) % N, i * h, 3, h); c.fillStyle = 'rgba(30,18,24,.5)'; for (const x of [off + 12, off - 10]) for (const y of [h * 0.25, h * 0.75]) { c.beginPath(); c.arc((x + N) % N, i * h + y, 3, 0, 7); c.fill(); } } };
    switch (s) {
      case 'wood': planks(6, 'rgba(30,14,14,.45)'); break;
      case 'plank': case 'dust': planks(s === 'plank' ? 5 : 4, 'rgba(14,8,20,.6)'); if (s === 'dust') grain(2600, 0.05, 4, 4); break;
      case 'tile': { const t = N / 6; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { c.fillStyle = (x + y) % 2 ? a : b; c.beginPath(); c.roundRect(x * t + 2, y * t + 2, t - 4, t - 4, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x * t + 7, y * t + 6, t - 14, 5); } grain(1500, 0.03); break; }
      case 'checker': { const t = N / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? a : b; c.fillRect(x * t, y * t, t, t); } grain(1800, 0.03); break; }
      case 'track': { grain(5200, 0.055, 5, 5); for (let i = 0; i < 70; i++) { c.fillStyle = shade(a, 0.8 + r() * 0.5); c.beginPath(); c.ellipse(r() * N, r() * N, 5 + r() * 7, 4 + r() * 5, r() * 3, 0, 7); c.fill(); } break; }
      case 'felt': grain(9000, 0.045, 1.5, 7); c.fillStyle = b; c.globalAlpha = 0.5; for (const [x, y] of [[128, 128], [384, 384]]) { c.beginPath(); for (let k = 0; k < 10; k++) { const q = k * 0.628 - 1.57, R = k % 2 ? 16 : 36; c.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } c.fill(); } c.globalAlpha = 1; break;
      case 'paper': grain(3000, 0.025, 3, 3); c.strokeStyle = b; c.globalAlpha = 0.35; c.lineWidth = 2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, N); c.moveTo(0, i * 64); c.lineTo(N, i * 64); c.stroke(); } c.globalAlpha = 0.6; for (let i = 0; i < 7; i++) { c.fillStyle = BLOCKS[i]; c.beginPath(); c.arc(r() * N, r() * N, 5 + r() * 15, 0, 7); c.fill(); } c.globalAlpha = 1; break;
      case 'stone': { const t = N / 4; for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { c.fillStyle = r() < 0.5 ? shade(a, 0.92 + r() * 0.16) : b; c.beginPath(); c.roundRect(x * t + (y % 2) * t * 0.5 + 4, y * t + 4, t - 8, t - 8, 16); c.fill(); } c.globalCompositeOperation = 'destination-over'; c.fillStyle = shade(a, 0.55); c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'source-over'; grain(2600, 0.04, 3, 3); break; }
      case 'metal': { c.fillStyle = b; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) if ((x + y) % 2) c.fillRect(x * 256, y * 256, 256, 256); c.strokeStyle = 'rgba(20,10,30,.4)'; c.lineWidth = 4; for (const q of [0, 256]) { c.strokeRect(q, 0, 256, 256); c.strokeRect(q, 256, 256, 256); } c.fillStyle = 'rgba(255,240,210,.35)'; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) for (const [i, j] of [[20, 20], [236, 20], [20, 236], [236, 236]]) { c.beginPath(); c.arc(x * 256 + i, y * 256 + j, 6, 0, 7); c.fill(); } grain(1700, 0.04, 12, 1); break; }
      case 'splat': { grain(1500, 0.02, 3, 3); for (let i = 0; i < 9; i++) { const x = 60 + (i % 3) * 170 + r() * 60, y = 60 + Math.floor(i / 3) * 170 + r() * 60, R = 16 + r() * 30; c.fillStyle = BLOCKS[(i * 3 + 1) % 8]; c.beginPath(); for (let k = 0; k <= 18; k++) { const q = (k / 18) * 6.283, d = R * (k % 2 ? 1.25 + r() * 0.5 : 0.8); c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } c.closePath(); c.fill(); for (let k = 0; k < 4; k++) { const q = r() * 6.283, d = R * (1.6 + r() * 0.5); c.beginPath(); c.arc(x + Math.cos(q) * d, y + Math.sin(q) * d, 3 + r() * 5, 0, 7); c.fill(); } } break; }
      case 'lava': { c.fillStyle = b; c.fillRect(0, 0, N, N); const t = N / 4; for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { c.fillStyle = shade(a, 0.85 + r() * 0.35); const X = x * t + (y % 2) * t * 0.5 + 7, Y = y * t + 7; c.beginPath(); c.roundRect(X, Y, t - 14, t - 14, 26); c.fill(); if (x === -1 || (x === 3 && y % 2)) { c.fillStyle = shade(a, 1); c.beginPath(); c.roundRect((x === -1 ? 3 : -1) * t + (y % 2) * t * 0.5 + 7, Y, t - 14, t - 14, 26); c.fill(); } } grain(1800, 0.03, 3, 3); break; }
      case 'stripe': { c.fillStyle = b; for (let i = 0; i < 4; i++) { c.fillRect(i * 128, 0, 58, N); c.fillRect(i * 128 + 74, 0, 8, N); } grain(6000, 0.03, 2, 5); break; }
      case 'hazard': { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillStyle = shade(a, (x + y) % 2 ? 0.9 : 1.04); c.fillRect(x * 256, y * 256, 256, 256); c.strokeStyle = 'rgba(16,10,30,.45)'; c.lineWidth = 4; c.strokeRect(x * 256, y * 256, 256, 256); } c.save(); c.beginPath(); c.rect(0, 0, N, 52); c.clip(); c.fillStyle = shade(b, b < '#8' ? 1 : 0.22); c.fillRect(0, 0, N, 52); c.fillStyle = b < '#8' ? shade(a, 1.3) : b; for (let i = -1; i < 9; i++) { c.beginPath(); c.moveTo(i * 64, 52); c.lineTo(i * 64 + 32, 52); c.lineTo(i * 64 + 84, 0); c.lineTo(i * 64 + 52, 0); c.fill(); } c.restore(); grain(1600, 0.035, 10, 1); break; }
      case 'grass': { for (let i = 0; i < 2600; i++) { c.strokeStyle = r() < 0.5 ? shade(a, 0.75 + r() * 0.3) : b; c.globalAlpha = 0.55; c.lineWidth = 2.5; const x = r() * N, y = r() * N; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y - 8 - r() * 8); c.stroke(); } c.globalAlpha = 1; for (let i = 0; i < 9; i++) { const x = 30 + r() * 450, y = 30 + r() * 450; c.fillStyle = '#fff8ec'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.047) * 9, y + Math.sin(k * 1.047) * 9, 6, 0, 7); c.fill(); } c.fillStyle = '#ffc83a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } break; }
      case 'chart': { grain(4200, 0.03, 4, 4); c.strokeStyle = 'rgba(110,70,40,.35)'; c.lineWidth = 3; for (const q of [0, 170, 341]) { c.beginPath(); c.moveTo(q, 0); c.lineTo(q, N); c.moveTo(0, q); c.lineTo(N, q); c.stroke(); } c.fillStyle = 'rgba(70,130,130,.32)'; for (const [x, y, q] of [[120, 130, 70], [380, 340, 92], [330, 90, 46]]) { c.beginPath(); for (let k = 0; k <= 12; k++) { const e = (k / 12) * 6.283; c.lineTo(x + Math.cos(e) * q * (0.75 + ((k * 7) % 5) * 0.09), y + Math.sin(e) * q * (0.6 + ((k * 3) % 5) * 0.09)); } c.fill(); } c.strokeStyle = b; c.lineWidth = 7; c.setLineDash([20, 16]); c.beginPath(); c.moveTo(70, 420); c.bezierCurveTo(170, 250, 260, 430, 420, 180); c.stroke(); c.setLineDash([]); c.lineWidth = 11; c.beginPath(); c.moveTo(404, 144); c.lineTo(444, 184); c.moveTo(444, 144); c.lineTo(404, 184); c.stroke(); break; }
      case 'cork': grain(7000, 0.07, 4, 4); break;
      case 'velvet': { grain(8000, 0.03, 2, 5); c.strokeStyle = b; c.globalAlpha = 0.55; c.lineWidth = 5; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 128 + 64, Y = y * 128 + 64; c.beginPath(); c.moveTo(X, Y - 38); c.lineTo(X + 38, Y); c.lineTo(X, Y + 38); c.lineTo(X - 38, Y); c.closePath(); c.stroke(); } c.globalAlpha = 1; break; }
    }
  }, true));
}
