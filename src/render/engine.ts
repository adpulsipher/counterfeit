import { prop } from './show';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { World } from '../core/world';
import { visibility } from '../core/geom';
import { MapView } from './mapview';
import { Fx } from './fx';
import { Lens } from './lens'; import { Pace } from './pace';
import { Geo } from './geo';
import { ShopSet } from './shopset';
import { U, toyMat, texMat, cv, setMatQuality } from './materials';
import { Toy, hatGeo, keyGeo, palGeo } from './toy';
import { DEFAULT_COS, COLORS, type Cosmetics, type Item } from '../data/items';
import { GAME_NAME } from '../config';

export type View = 'top' | 'first';
const FAN=8192;
const MR = 17; // half-size of the sight mask in world units
/** Owns the canvas: the game world, the menu stage, camera feeds and item thumbnails. */
export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, 0.08, 260); map: MapView | null = null; fx = new Fx(); stage: Stage; lens: Lens;
  private sun = new THREE.DirectionalLight('#fff', 1.75); private hemi = new THREE.HemisphereLight('#c9d6f2', '#4c4238', 0.95); private env: THREE.Texture; quality: number; private tempo!: Pace; private full = 0; /** Called when the graphics card lets go of the page (true) and when it comes back (false). Phones do this when you switch apps. */ onLost: (gone: boolean) => void = () => {};
  private mask = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }); private maskScene = new THREE.Scene(); private maskCam = new THREE.Camera(); private fan = new THREE.BufferGeometry(); private fanPos = new Float32Array(9 * FAN); private fanM: THREE.ShaderMaterial;
  w = 1; h = 1; shake = 0; private topPos = new THREE.Vector3(); snap = true; private lastTop: boolean | null = null;
  constructor(public canvas: HTMLCanvasElement, quality: number) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: quality === 0, powerPreference: 'high-performance' }); // above Low the lens smooths the edges itself, so the screen need not do it again
    this.r.debug.checkShaderErrors = import.meta.env.DEV; this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.0;
    this.lens = new Lens(this.r, quality); this.full = this.lens.level; this.quality = quality; setMatQuality(quality); this.r.shadowMap.enabled = quality > 0; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.env = this.lamps(); canvas.addEventListener('webglcontextlost', () => this.onLost(true)); canvas.addEventListener('webglcontextrestored', () => this.regain()); this.scene.environment = this.env; this.scene.environmentIntensity = 0.42;
    this.sun.castShadow = quality > 0; this.sun.shadow.mapSize.set(quality > 1 ? 4096 : 2048, quality > 1 ? 4096 : 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05; this.scene.add(this.sun, this.sun.target, this.hemi, this.fx.mesh);
    this.fanM = new THREE.ShaderMaterial({ depthTest: false, side: THREE.DoubleSide, uniforms: { eye: { value: new THREE.Vector4() }, moon: U.uMoon, k: U.uMoonK }, vertexShader: 'uniform vec4 eye; varying vec2 p; void main(){ p = position.xy; gl_Position = vec4((position.xy - eye.xy) / eye.w, 0., 1.); }', fragmentShader: 'uniform vec4 eye, moon[3]; uniform float k; varying vec2 p; void main(){ float d = distance(p, eye.xy); float v = 1. - smoothstep(eye.z * .72, eye.z, d); float m = 0.; for (int i = 0; i < 3; i++) m = max(m, 1. - smoothstep(moon[i].z * .75, moon[i].z, distance(p, moon[i].xy))); v = max(v, m * k * (1. - smoothstep(13., 15., d))); gl_FragColor = vec4(v, v, v, 1.); }' });
    this.fan.setAttribute('position', new THREE.BufferAttribute(this.fanPos, 3).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.Mesh(this.fan, this.fanM); m.frustumCulled = false; this.maskScene.add(m);
    this.stage = new Stage(this); this.resize();
  }
  private lamps() { const pm = new THREE.PMREMGenerator(this.r), t = pm.fromScene(new RoomEnvironment(), 0.05).texture; pm.dispose(); return t; }
  /** The card forgot everything. Three.js sends the models and pictures again by itself, but what was drawn here has to be drawn again. */
  private regain() { const all = this.r.properties as { get(o: object): any }; Object.assign(all.get(this.env), all.get(this.lamps())); this.r.shadowMap.needsUpdate = true; this.onLost(false); }
  resize() {
    const w = innerWidth, h = innerHeight, max = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.quality]); if (!w || !h) return; this.w = w; this.h = h;
    if (!this.tempo) { let k = 1; try { k = +(localStorage.getItem('cf_pace') || 1) || 1; } catch { /* starts sharp */ } this.tempo = new Pace(Math.max(Math.min(0.6, max), Math.min(max * k, Math.sqrt(4.6e6 / (w * h)))), max, Math.min(0.6, max)); } // a huge screen starts a little soft and sharpens if the card copes
    else { this.tempo.max = max; this.tempo.at = Math.min(this.tempo.at, max); } this.r.setPixelRatio(this.tempo.at); this.r.setSize(w, h, false);
  }
  /** Lowers resolution a little when the device cannot keep up, and raises it again when it can. */
  private adapt(dt: number) {
    if (document.hidden) return; const p = this.tempo, old = p.at, L = this.lens; if (!p.frame(dt)) return;
    if (p.at > old * 1.2) L.level = this.full; else if (L.level > 1 && p.at < p.max * 0.72) L.level = 1; else if (L.level && p.at <= p.min + 0.02 && p.min < p.max) { L.free(); L.level = 0; }
    this.r.setPixelRatio(p.at); this.r.setSize(this.w, this.h, false); try { localStorage.setItem('cf_pace', (p.at / p.max).toFixed(2)); } catch { /* it learns again next time */ }
  }
  loadMap(w: World) {
    if (this.map?.w === w) return; this.map?.dispose(); this.map = new MapView(w, this.quality > 0); this.scene.add(this.map.group); U.uLight.value = this.map.light;
    const cx = (w.minX + w.maxX) / 2, cy = (w.minY + w.maxY) / 2, S = w.def.royale?26:Math.max(w.maxX - w.minX, w.maxY - w.minY) / 2 + 2; this.sun.color.set(w.def.key); this.sun.target.position.set(cx, 0, cy); this.sun.position.set(cx - 22, 48, cy - 26); const c = this.sun.shadow.camera; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 5; c.far = 130; c.updateProjectionMatrix(); this.lastTop = null; this.snap = true; this.fx.clear();
  }
  unloadMap() { this.map?.dispose(); this.map = null; }
  private updateMask(x: number, y: number, R: number, gt: number, doors: string[]) {
    const w = this.map!.w, radius=w.def.royale?21:MR, far = w.def.moon ? 15 : R, f = visibility(x, y, Math.max(R, far), w.sightSegs(gt, doors), 1.0), n = Math.min(f.length / 2, FAN), P = this.fanPos; let k = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; P[k++] = x; P[k++] = y; P[k++] = 0; P[k++] = f[i * 2]; P[k++] = f[i * 2 + 1]; P[k++] = 0; P[k++] = f[j * 2]; P[k++] = f[j * 2 + 1]; P[k++] = 0; }
    this.fan.setDrawRange(0, n * 3); const positions=this.fan.attributes.position as THREE.BufferAttribute;positions.clearUpdateRanges();positions.addUpdateRange(0,k);positions.needsUpdate=true; this.fanM.uniforms.eye.value.set(x, y, R, radius);
    const o = this.r.getRenderTarget(), cc = new THREE.Color(); this.r.getClearColor(cc); this.r.setRenderTarget(this.mask); this.r.setClearColor(0, 1); this.r.clear(); this.r.render(this.maskScene, this.maskCam); this.r.setRenderTarget(o); this.r.setClearColor(cc);
    U.uMask.value = this.mask.texture; U.uMaskR.value.set(x - radius, y - radius, 1 / (radius * 2), 1 / (radius * 2));
  }
  /** Draws the world from the player's eyes or from above. */
  /** Jolts the camera inward for a moment, for things that land hard. */
  hit = 0; private sway = 0; private ahead = new THREE.Vector2(); private pace = new THREE.Vector2(); private was = new THREE.Vector2(NaN, NaN);
  /** The camera drifts a little ahead of where you walk and settles when you stop. */
  private lean(dt: number, x: number, y: number) {
    const dx = x - this.was.x, dy = y - this.was.y; this.was.set(x, y); if (!(Math.hypot(dx, dy) < 1.5) || dt <= 0) { this.ahead.set(0, 0); this.pace.set(0, 0); return; }
    this.pace.lerp(this.pv2.set(dx / dt, dy / dt), Math.min(1, dt * 7)); this.pv2.copy(this.pace).multiplyScalar(0.17).clampLength(0, 0.75); this.ahead.lerp(this.pv2, Math.min(1, dt * 2.6));
  }
  private pv2 = new THREE.Vector2();
  renderWorld(dt: number, o: { view: View; x: number; y: number; yaw: number; pitch: number; bob: number; vision: number; all: boolean; dim: number; gt: number; doors: string[]; watched: boolean; still?: boolean; /** Toy Royale: how far the camera pulls back, where it leans, how high the player floats, and a scope. */ zoom?: number; px?: number; py?: number; up?: number; scope?: number }) {
    if(this.map!.w.def.royale&&this.quality>0){
      const x=Math.round(o.x/4)*4,y=Math.round(o.y/4)*4;
      if(this.sun.target.position.x!==x||this.sun.target.position.z!==y){
        this.sun.target.position.set(x,0,y);this.sun.position.set(x-22,48,y-26);
        this.r.shadowMap.needsUpdate=true;
      }
    }
    const top = o.view === 'top'; this.map!.update(dt, o.gt, o.doors, o.watched, top); this.fx.update(dt); if (!o.still) this.adapt(dt);
    U.uLightK.value += (o.dim - U.uLightK.value) * Math.min(1, dt * 4); if (this.lastTop !== top) { this.lastTop = top; this.r.shadowMap.needsUpdate = true; }
    U.uEye.value.set(o.x, o.y, o.vision * 1.7, 0); U.uSee.value = o.all ? 0 : top ? 1 : 2; if (!o.all && top) this.updateMask(o.x, o.y, o.vision, o.gt, o.doors);
    this.shake = Math.max(0, this.shake - dt * 2.2); this.hit = Math.max(0, this.hit - dt * 3.4); this.sway += dt; const w = this.sway * 34, sk = this.shake * Math.min(1, this.shake + 0.25) * 0.27, sx = (Math.sin(w) + Math.sin(w * 1.71 + 1.3) * 0.6) * sk, sy = (Math.sin(w * 1.23 + 2.1) + Math.sin(w * 2.07) * 0.6) * sk, punch = 1 - 0.1 * this.hit * this.hit, asp = this.w / this.h; this.cam.aspect = asp;
    if (top) { this.cam.fov = 38; const need = asp > 1 ? (this.h <= 480 ? 6.4 : 6.9) : 6.5 / asp * 0.92, d = Math.min(30, need / Math.tan((38 * Math.PI) / 360)) * (o.zoom || 1) * punch; this.lean(dt, o.x, o.y); const X = o.x + (o.px || 0) + this.ahead.x, Y = o.y + (o.py || 0) + this.ahead.y; this.topPos.set(X, 0, Y); this.cam.position.set(X + sx, d * 0.885, Y + d * 0.465 + sy); this.cam.up.set(0, 1, 0); this.cam.lookAt(X + sx, 0.4, Y - 0.3 + sy); this.map!.dome.visible = false; }
    else { this.cam.fov = (asp > 1 ? 72 : 86) * (o.scope || 1) * punch; this.map!.dome.visible = true; this.map!.dome.position.set(o.x, -8, o.y); this.cam.position.set(o.x + sx, 1.22 + (o.up || 0) + this.map!.w.lift(o.x,o.y,o.gt) + Math.abs(Math.sin(o.bob)) * 0.055, o.y + sy); this.cam.rotation.order = 'YXZ'; this.cam.rotation.set(o.pitch, -o.yaw - Math.PI / 2, Math.sin(o.bob) * 0.007 + sx * 0.05); }
    this.cam.updateProjectionMatrix(); this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h); const royale = !!this.map!.w.def.royale, d = this.cam.position.distanceTo(this.pv.set(o.x, 0.8, o.y));
    this.lens.draw(this.scene, this.cam, dt, top ? { focus: d, deep: d * 0.13, soft: royale ? 0 : 0.8, vignette: 0.75 } : { focus: 5, deep: 9, soft: royale || (o.scope || 1) < 1 ? 0 : 0.42, vignette: 0.6 });
  }
  /** Camera feeds, tiled over the given screen rectangles. */
  renderCams(dt: number, gt: number, doors: string[], rects: { x: number; y: number; w: number; h: number }[]) {
    const M = this.map!; M.update(dt, gt, doors, true, false); this.fx.update(dt); U.uSee.value = 0; M.dome.visible = true; this.r.setClearColor('#07060d'); this.r.setScissorTest(false); this.r.clear(); M.camHeads.forEach((m) => (m.visible = false));
    this.lens.draw(this.scene, this.cam, dt, { tape: 1, vignette: 0.4, rects: rects.map((q, i) => ({ ...q, c: M.w.def.cams[i], go: () => { const c = M.w.def.cams[i]; this.cam.aspect = q.w / q.h; this.cam.fov = 66; const s = Math.sin(gt * 0.35 + i) * 0.16, dx = c.tx - c.x, dy = c.ty - c.y, dl = Math.hypot(dx, dy); this.cam.position.set(c.x + dx / dl * 0.9, c.h + 0.7, c.y + dy / dl * 0.9); this.cam.up.set(0, 1, 0); this.cam.lookAt(c.x + dx * Math.cos(s) - dy * Math.sin(s), -0.6, c.y + dx * Math.sin(s) + dy * Math.cos(s)); this.cam.updateProjectionMatrix(); } })).filter((q) => q.c && q.w >= 2) });
    M.camHeads.forEach((m) => (m.visible = true)); this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h);
  }
  private pv = new THREE.Vector3();
  project(x: number, h: number, y: number): [number, number, number] { this.pv.set(x, h, y).project(this.cam); return [(this.pv.x + 1) * 0.5 * this.w, (1 - this.pv.y) * 0.5 * this.h, this.pv.z]; }
  /** The spot on the floor under a point on the screen, at the height shots fly. */
  ground(sx: number, sy: number, y = 0.9): [number, number] { this.pv.set((sx / this.w) * 2 - 1, 1 - (sy / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position); const k = (y - this.cam.position.y) / Math.min(-1e-3, this.pv.y); return [this.cam.position.x + this.pv.x * k, this.cam.position.z + this.pv.z * k]; }
  /** A small picture of any model, kept for next time. */
  picture(key: string, make: () => Geo, turn = -0.5): string {
    const old = this.thumbs.get(key); if (old) return old; const g = make().build(), m = new THREE.Mesh(g, toyMat(true)), w = new THREE.Group(); g.computeBoundingBox(); const b = g.boundingBox!, s = new THREE.Vector3(), c = new THREE.Vector3(); b.getSize(s); b.getCenter(c); m.position.copy(c).negate(); w.add(m); w.scale.setScalar(1.5 / Math.max(s.x, s.y, s.z)); w.rotation.y = turn; const u = this.snapshot(w, 0.5, 3.4, 0); g.dispose(); this.thumbs.set(key, u); return u;
  }
  // ---------- thumbnails ----------
  private thumbs = new Map<string, string>(); private trt = new THREE.WebGLRenderTarget(192, 192, { samples: 4, colorSpace: THREE.SRGBColorSpace } as any); private ts: { s: THREE.Scene; c: THREE.PerspectiveCamera } | null = null;
  private snapshot(obj: THREE.Object3D, y: number, z: number, lookY: number): string {
    if (!this.ts) { const s = new THREE.Scene(); s.environment = this.env; s.environmentIntensity = 0.3; const k = new THREE.DirectionalLight('#fff3e0', 1.5); k.position.set(-2, 4, 4); const b = new THREE.DirectionalLight('#8f9cff', 1.1); b.position.set(3, 2, -3); s.add(k, b, new THREE.HemisphereLight('#fff', '#6a5a7a', 0.75)); this.ts = { s, c: new THREE.PerspectiveCamera(26, 1, 0.1, 30) }; }
    const { s, c } = this.ts; s.add(obj); c.position.set(0, y, z); c.lookAt(0, lookY, 0); const cc = new THREE.Color(), al = this.r.getClearAlpha(); this.r.getClearColor(cc); const tm = this.r.toneMapping; this.r.setRenderTarget(this.trt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(s, c);
    const N = 192, buf = new Uint8Array(N * N * 4); this.r.readRenderTargetPixels(this.trt, 0, 0, N, N, buf); this.r.setRenderTarget(null); this.r.setClearColor(cc, al); this.r.toneMapping = tm; s.remove(obj);
    const cn = document.createElement('canvas'); cn.width = cn.height = N; const x = cn.getContext('2d')!, im = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = ((N - 1 - j) * N + i) * 4, b2 = (j * N + i) * 4, al2 = buf[a + 3] / 255 || 1; for (let q = 0; q < 3; q++) { const v = Math.min(1, (buf[a + q] / 255) / al2 * 1.05); im.data[b2 + q] = 255 * v; } im.data[b2 + 3] = buf[a + 3]; }
    x.putImageData(im, 0, 0); this.keepPrograms(); return cn.toDataURL();
  }
  /** Three.js throws a shader away with its last material, and compiling it again freezes the page. Hold on to every one. */
  private kept = new WeakSet<object>();
  keepPrograms() { for (const p of this.r.info.programs || []) if (!this.kept.has(p)) { this.kept.add(p); (p as any).usedTimes++; } }
  /** Item pictures still to draw. They are made a few per frame, so opening a tab never waits for them. */
  private todo: { it: Item; me: Cosmetics; done: (u: string) => void }[] = [];
  thumbReset() { this.todo = []; }
  thumbLater(it: Item, me: Cosmetics, done: (u: string) => void) { const u = this.thumbs.get(this.thumbKey(it, me)); if (u !== undefined) done(u); else this.todo.push({ it, me: { ...me }, done }); }
  thumbTick(ms: number) { const t0 = performance.now(); while (this.todo.length && performance.now() - t0 < ms) { const q = this.todo.shift()!; q.done(this.itemThumb(q.it, q.me)); } }
  private thumbKey(it: Item, me: Cosmetics) { return it.slot + it.id + me.color + (it.slot === 'face' || it.slot === 'finish' || it.slot === 'aura' ? me.toy : ''); }
  portrait(cos: Cosmetics): string {
    const { pal: _p, trail: _t, brk: _b, ...look } = cos, key = JSON.stringify(look), old = this.thumbs.get(key); if (old) return old;
    const t = new Toy(cos, true, false, 1); t.update(0.001, 0, Math.PI / 2 - 0.35); const u = this.snapshot(t.root, 1.75, 3.35, 1.33); t.dispose(); if (this.thumbs.size > 400) this.thumbs.clear(); this.thumbs.set(key, u); return u;
  }
  itemThumb(it: Item, me: Cosmetics): string {
    const color = me.color, key = this.thumbKey(it, me), old = this.thumbs.get(key); if (old) return old; let u = '';
    if (it.slot === 'toy' || it.slot === 'face' || it.slot === 'finish' || it.slot === 'aura') { const t = new Toy({ ...DEFAULT_COS, color, toy: me.toy, [it.slot]: it.id }, true, false, it.slot === 'toy' ? 1 : 0); t.update(0.001, 0, Math.PI / 2 - (it.slot === 'finish' ? 0.5 : 0.12)); u = this.snapshot(t.root, 1.5, it.slot === 'face' ? 2.3 : 4.5, it.slot === 'face' ? 1.36 : 0.92); t.dispose(); }
    else if(it.slot==='finisher'&&it.id!=='none'){
      const geometry=prop(it.id).build(), mesh=new THREE.Mesh(geometry,toyMat(true));
      geometry.center();mesh.rotation.y=.24;
      u=this.snapshot(mesh,.611,4.71,0);geometry.dispose();
    }
    else if (it.slot === 'hat' || it.slot === 'key' || it.slot === 'pal') { const g = it.slot === 'hat' ? hatGeo(it.id, COLORS[color].hex) : it.slot === 'key' ? keyGeo(it.id) : palGeo(it.id); if (g) { const m = new THREE.Mesh(g, toyMat(true)), w = new THREE.Group(); g.computeBoundingBox(); const b = g.boundingBox!, s = new THREE.Vector3(), c = new THREE.Vector3(); b.getSize(s); b.getCenter(c); m.position.copy(c).negate(); w.add(m); w.scale.setScalar(1.25 / Math.max(s.x, s.y, s.z)); w.rotation.y = it.slot === 'key' ? Math.PI - 0.5 : 0.55; u = this.snapshot(w, 0.9, 3.4, 0); g.dispose(); } }
    this.thumbs.set(key, u); return u;
  }
}
export type StageMode = 'menu' | 'wardrobe' | 'line' | 'kill' | 'eject' | 'gift';
/** Small diorama behind the menus: toys on a shelf under a lamp. */
export class Stage {
  /** Pulls the camera back, to leave room for a title over a small group. */ back = 1;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, 0.1, 80); toys: { t: Toy; x: number; z: number; a: number; sp?: number; wave?: number; g?: THREE.Object3D }[] = []; fx = new Fx(false); private t = 0; mode: StageMode = 'menu'; private shelf = new THREE.Group(); private box = new THREE.Group(); private lid: THREE.Mesh; private shop: ShopSet; spinYaw = 0; extra: THREE.Object3D[] = []; script: ((t: number, dt: number) => void) | null = null; /** Runs after the toys have moved, for dances. */ late: ((t: number) => void) | null = null; tint = new THREE.Color('#ffc46b');
  private key = new THREE.SpotLight('#ffcf8f', 150, 40, 0.5, 0.75, 1.7); private rim = new THREE.DirectionalLight('#86a6ff', 0.9);
  constructor(private e: Engine) {
    this.scene.environment = (e as any).env; this.scene.environmentIntensity = e.quality > 1 ? 0.411 : 0.33; this.scene.background = new THREE.Color('#0c1424'); this.scene.fog = new THREE.Fog('#0c1424', 9, 24); this.key.position.set(-3.2, 7.6, 4.8); this.key.target.position.set(0, 0.6, 0); this.rim.position.set(3, 5, -6); this.key.castShadow = e.quality > 0; const edge=e.quality>1?2048:1024; this.key.shadow.mapSize.set(edge,edge);this.key.shadow.normalBias=.009; this.key.shadow.bias = -0.0006; this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target, this.rim, new THREE.HemisphereLight('#7f9ad8', '#2a1c18', 0.34), this.fx.mesh, this.shelf, this.box);
    this.shop = new ShopSet(e.quality > 1); this.scene.add(this.shop.floor, this.shop.group, this.shop.moon, this.shop.moon.target);
    // the title, spelled out in alphabet blocks
    const word = GAME_NAME.toUpperCase().replace(/[^A-Z]/g, ''), n = word.length;
    [...word].forEach((ch, i) => { const odd = i === n - 4, face = (letter: boolean) => cv(192, 192, (c) => { c.fillStyle = odd ? '#c5341f' : ['#e3bd84', '#dcb277', '#e8c690'][i % 3]; c.fillRect(0, 0, 192, 192); for (let k = 0; k < 22; k++) { c.strokeStyle = odd ? 'rgba(80,8,4,.16)' : 'rgba(120,70,24,.17)'; c.lineWidth = 1 + (k % 3); const y = k * 9 + (i * 5) % 9; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(60, y + 7 * Math.sin(i + k), 130, y - 7 * Math.cos(i * 2 + k), 192, y + 3); c.stroke(); } if (!letter) return; const ink = odd ? '#ffe9c4' : ['#1c2f52', '#1c2f52', '#8f2a1c'][(i * 2) % 3]; c.strokeStyle = ink; c.lineWidth = 6; c.strokeRect(17, 17, 158, 158); c.fillStyle = ink; c.font = '150px "Londrina Solid", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(96, 104); if (odd) c.scale(-1, 1); c.fillText(ch, 0, 0); });
      const side = texMat(face(false), { roughness: 0.55 }, true), m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), [side, side, side, side, texMat(face(true), { roughness: 0.55 }, true), side]); m.castShadow = m.receiveShadow = true; m.userData.i = i; m.userData.odd = odd; this.shelf.add(m); });
    const b = new Geo(); b.box(3.2, 0.08, 2.2, 0, 0, 0, '#c79a63').box(3.2, 1.7, 0.08, 0, 0, -1.1, '#b98a55').box(0.08, 1.7, 2.2, -1.6, 0, 0, '#bd8f5a').box(0.08, 1.7, 2.2, 1.6, 0, 0, '#bd8f5a').box(3.2, 1.7, 0.08, 0, 0, 1.1, '#cda06a'); const bm = new THREE.Mesh(b.build(), toyMat(true)); bm.castShadow = bm.receiveShadow = true; this.lid = new THREE.Mesh(new Geo().box(3.3, 0.1, 2.3, 0, 0, 1.15, '#d3a672').box(0.36, 0.11, 2.31, 0, 0, 1.15, '#efe0bd').build(), toyMat(true)); this.lid.position.set(0, 1.7, -1.12); this.box.add(bm, this.lid); this.box.visible = false;
  }
  set(mode: StageMode, list: Cosmetics[]) {
    this.shown = '';
    for (const q of this.toys) q.t.dispose(); for (const x of this.extra) { x.userData.dispose?.(); x.removeFromParent(); } this.extra = []; this.toys = []; this.back = 1; this.mode = mode; this.t = 0; this.script = this.late = null; this.fx.clear(); this.spinYaw = 0; this.shelf.visible = mode === 'menu'; this.shop.group.position.z = mode === 'line' ? -1.7 : 0; this.box.visible = mode === 'eject'; this.lid.rotation.x = -2; this.key.color.set('#ffcf8f'); this.key.intensity = mode === 'line' ? 260 : 150; this.key.angle = mode === 'line' ? 0.8 : 0.5; (this.scene.fog as THREE.Fog).near = 9; (this.scene.fog as THREE.Fog).far = 26;
    this.scene.fog!.color.set('#0c1424'); (this.scene.background as THREE.Color).set('#0c1424');
    list.forEach((c, i) => { const t = new Toy(c, true).shadows(true); this.scene.add(t.root); if (t.pal && (mode === 'wardrobe' || mode === 'menu' || mode === 'gift')) this.scene.add(t.pal); const n = list.length, o = i - (n - 1) / 2; this.toys.push({ t, x: mode === 'line' ? o * 1.15 : 0, z: mode === 'line' ? -Math.abs(o) * 0.35 : 0, a: Math.PI / 2 }); });
  }
  boxLid(k: number) { this.lid.rotation.x = -2 * (1 - k); }
  /** The subject stays sharp and the shelf behind it goes soft. */
  private look_() { const d = this.cam.position.distanceTo(this.focus.set(0, 1, 0)), m = this.mode; return { focus: d, deep: m === 'menu' ? 3.3 : m === 'line' ? 2.6 : 1.7, soft: m === 'kill' || m === 'eject' ? 0.9 : 1.15, vignette: 0.9, glow: 1.15 }; }
  private focus = new THREE.Vector3(); private shelfY = -1;
  private shown = '';
  look(c: Cosmetics) { const k = JSON.stringify(c); if (k === this.shown && this.mode === 'wardrobe' && this.toys.length && !this.extra.some(m=>m.userData.show==='unlock'&&m.visible)) return; this.shown = k; const a = this.spinYaw, t = this.t, m = this.mode; this.set(m, [c]); this.shown = k; this.spinYaw = a; this.t = t; }
  render(dt: number) {
    this.t += dt; const e = this.e, asp = e.w / e.h, C = this.cam, tall = asp < 1; C.aspect = asp; this.script?.(this.t, dt);
    for (const q of this.toys) { q.t.root.position.set(q.x, q.t.root.position.y, q.z); q.t.update(dt, q.sp || 0, q.a + this.spinYaw + (this.mode === 'menu' ? Math.sin(this.t * 0.6) * 0.18 : 0)); if (q.wave) q.t.wave(q.wave); if (q.t.pal) q.t.pal.position.set(q.x + (this.mode==='kill' ? -.723 : .95), q.t.cos.pal === 'wisp' || q.t.cos.pal === 'ufo' || q.t.cos.pal === 'dragon' ? 0.4 + Math.sin(this.t * 2) * 0.08 : 0, q.z + 0.35); if(q.t.pal) q.t.stagePet(); }
    this.late?.(this.t);
    const n = GAME_NAME.replace(/[^A-Za-z]/g, '').length;
    this.shelf.children.forEach((m) => { const i = m.userData.i; if (i === undefined) return; const row = tall ? (i < Math.ceil(n / 2) ? 1 : 0) : 0, per = tall ? (row ? Math.ceil(n / 2) : n - Math.ceil(n / 2)) : n, k = tall ? (row ? i : i - Math.ceil(n / 2)) : i, drop = Math.max(0, 1 - this.t * 1.6 + i * 0.09), sc = tall ? 0.7 : 0.94; m.position.set((k - (per - 1) / 2) * 0.97 * sc, ShopSet.SHELF + (0.46 + row * 0.93) * sc + drop * drop * 7, -2.72); m.scale.setScalar(sc); m.rotation.set(0, Math.sin(i * 7.3) * 0.12, m.userData.odd ? -0.06 : 0); m.visible = this.mode === 'menu'; });
    if (this.mode === 'menu') { C.fov = 34; C.position.set(Math.sin(this.t * 0.2) * 0.35, 2.5, tall ? 12.8 : 9.6); for (const q of this.toys) q.z = tall ? 3 : 0; C.lookAt(0, tall ? 0.5 : 1.55, 0); C.updateMatrixWorld(); C.updateProjectionMatrix(); const y = ((1 - this.focus.set(0, ShopSet.SHELF - 0.14, -2.35).project(C).y) / 2) * innerHeight; if (Math.abs(y - this.shelfY) > 0.7) document.documentElement.style.setProperty('--shelf', (this.shelfY = y).toFixed(1) + 'px'); }
    else if (this.mode === 'wardrobe') { C.fov = 32; C.position.set(tall ? 0 : 1.35, 1.9, tall ? 10.4 : 6.2); C.lookAt(tall ? 0 : 1.35, tall ? -0.7 : 0.85, 0); }
    else if (this.mode === 'gift') { C.fov = 32; C.position.set(Math.sin(this.t * 0.7) * 0.6, 2.1, tall ? 9.4 : 6.6); C.lookAt(0, 1, 0); }
    else if (this.mode === 'line') { const n = this.toys.length, two = tall && n > 4, half = Math.ceil(n / 2), w = Math.max(5.2, (two ? half + 0.4 : n) * 1.2); this.toys.forEach((q, i) => { if (two) { const back = i % 2, k = i >> 1; q.x = (k - (half - 1) / 2) * 1.2 + (back ? 0.6 : 0) - 0.3; q.z = back ? -2.1 : 0; } }); C.fov = 30; const d = Math.max(7, w / 2 / Math.tan((15 * Math.PI) / 180) / asp * 1.12) * this.back; const low = innerHeight <= 480; C.position.set(0, two ? d * 0.34 : 1.7, Math.min(40, low ? d * 1.18 : d)); C.lookAt(0, tall ? (two ? 0.3 : 0.7) : low ? 0.82 : 0.55, 0); }
    else if (this.mode === 'kill') { C.fov = 34; C.position.set(0.5, 1.5, tall ? 8.5 : 5.6); C.lookAt(0, 0.85, 0); } else { C.fov = 34; C.position.set(1.4, 3.6, tall ? 12 : 8); C.lookAt(0, 1.1, 0); }
    { const f = this.scene.fog as THREE.Fog, d = C.position.distanceTo(this.focus.set(0, 1, 0)), line = this.mode === 'line'; f.near = d + (line ? 0.2 : 1.6); f.far = d + (line ? 8.5 : 12); } C.updateProjectionMatrix(); this.shop.update(this.t); if (Math.random() < dt * 5) this.fx.add('ember', (Math.random() - 0.3) * 7, 0.4 + Math.random() * 3.4, 1.6 - Math.random() * 3, '#ffd9a0', { vx: 0.05 + Math.random() * 0.08, vy: 0.03, vz: 0.04, g: 0, max: 7, s: 0.022 + Math.random() * 0.02 }); this.fx.update(dt); U.uMoonK.value = 0; if (e.quality > 0) e.r.shadowMap.needsUpdate = true; e.r.setScissorTest(false); e.r.setViewport(0, 0, e.w, e.h); e.lens.draw(this.scene, C, dt, this.look_()); e.keepPrograms(); if (this.mode === 'wardrobe') e.thumbTick(5);
  }
}
