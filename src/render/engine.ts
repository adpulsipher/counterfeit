import { prop } from './show';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { World } from '../core/world';
import { visibility } from '../core/geom';
import { MapView } from './mapview';
import { Fx } from './fx';
import { Geo } from './geo';
import { MODELS } from './props';
import { U, toyMat, texMat, cv, setMatQuality } from './materials';
import { Toy, hatGeo, keyGeo, palGeo } from './toy';
import { DEFAULT_COS, COLORS, type Cosmetics, type Item } from '../data/items';
import { GAME_NAME } from '../config';

export type View = 'top' | 'first';
const FAN=8192;
const MR = 17; // half-size of the sight mask in world units
/** Owns the canvas: the game world, the menu stage, camera feeds and item thumbnails. */
export class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, 0.08, 260); map: MapView | null = null; fx = new Fx(); stage: Stage;
  private sun = new THREE.DirectionalLight('#fff', 1.75); private hemi = new THREE.HemisphereLight('#c3cbff', '#4a3a58', 0.95); private env: THREE.Texture; quality: number; private pr = 1;
  private mask = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false }); private maskScene = new THREE.Scene(); private maskCam = new THREE.Camera(); private fan = new THREE.BufferGeometry(); private fanPos = new Float32Array(9 * FAN); private fanM: THREE.ShaderMaterial;
  w = 1; h = 1; shake = 0; private topPos = new THREE.Vector3(); snap = true; private lastTop: boolean | null = null; private frames: number[] = [];
  constructor(public canvas: HTMLCanvasElement, quality: number) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.debug.checkShaderErrors = import.meta.env.DEV; this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.0;
    this.quality = quality; setMatQuality(quality); this.r.shadowMap.enabled = quality > 0; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(new RoomEnvironment(), 0.05).texture; pm.dispose(); this.scene.environment = this.env; this.scene.environmentIntensity = 0.42;
    this.sun.castShadow = quality > 0; this.sun.shadow.mapSize.set(quality > 1 ? 4096 : 2048, quality > 1 ? 4096 : 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05; this.scene.add(this.sun, this.sun.target, this.hemi, this.fx.mesh);
    this.fanM = new THREE.ShaderMaterial({ depthTest: false, side: THREE.DoubleSide, uniforms: { eye: { value: new THREE.Vector4() }, moon: U.uMoon, k: U.uMoonK }, vertexShader: 'uniform vec4 eye; varying vec2 p; void main(){ p = position.xy; gl_Position = vec4((position.xy - eye.xy) / eye.w, 0., 1.); }', fragmentShader: 'uniform vec4 eye, moon[3]; uniform float k; varying vec2 p; void main(){ float d = distance(p, eye.xy); float v = 1. - smoothstep(eye.z * .72, eye.z, d); float m = 0.; for (int i = 0; i < 3; i++) m = max(m, 1. - smoothstep(moon[i].z * .75, moon[i].z, distance(p, moon[i].xy))); v = max(v, m * k * (1. - smoothstep(13., 15., d))); gl_FragColor = vec4(v, v, v, 1.); }' });
    this.fan.setAttribute('position', new THREE.BufferAttribute(this.fanPos, 3).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.Mesh(this.fan, this.fanM); m.frustumCulled = false; this.maskScene.add(m);
    this.stage = new Stage(this); this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.quality]); this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); }
  /** Lowers resolution a little when the device cannot keep up, and raises it again when it can. */
  private adapt(dt: number) {
    if (document.hidden || dt > 0.3) return; this.frames.push(dt); if (this.frames.length < 90) return; const a = this.frames.reduce((x, y) => x + y) / this.frames.length; this.frames = [];
    const max = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.quality]), old = this.pr; if (a > 1 / 42) this.pr = Math.max(0.6, this.pr * 0.85); else if (a < 1 / 57 && this.pr < max) this.pr = Math.min(max, this.pr * 1.08);
    if (Math.abs(old - this.pr) > 0.01) { this.r.setPixelRatio(this.pr); this.r.setSize(this.w, this.h, false); }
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
    this.shake = Math.max(0, this.shake - dt * 2.2); const sx = (Math.random() - 0.5) * this.shake * 0.5, sy = (Math.random() - 0.5) * this.shake * 0.5, asp = this.w / this.h; this.cam.aspect = asp;
    if (top) { this.cam.fov = 38; const need = asp > 1 ? (this.h <= 480 ? 6.4 : 6.9) : 6.5 / asp * 0.92, d = Math.min(30, need / Math.tan((38 * Math.PI) / 360)) * (o.zoom || 1), X = o.x + (o.px || 0), Y = o.y + (o.py || 0); this.topPos.set(X, 0, Y); this.cam.position.set(X + sx, d * 0.885, Y + d * 0.465 + sy); this.cam.up.set(0, 1, 0); this.cam.lookAt(X + sx, 0.4, Y - 0.3 + sy); this.map!.dome.visible = false; }
    else { this.cam.fov = (asp > 1 ? 72 : 86) * (o.scope || 1); this.map!.dome.visible = true; this.map!.dome.position.set(o.x, -8, o.y); this.cam.position.set(o.x + sx, 1.22 + (o.up || 0) + this.map!.w.lift(o.x,o.y,o.gt) + Math.abs(Math.sin(o.bob)) * 0.055, o.y + sy); this.cam.rotation.order = 'YXZ'; this.cam.rotation.set(o.pitch, -o.yaw - Math.PI / 2, Math.sin(o.bob) * 0.007); }
    this.cam.updateProjectionMatrix(); this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h); this.r.render(this.scene, this.cam);
  }
  /** Camera feeds, tiled over the given screen rectangles. */
  renderCams(dt: number, gt: number, doors: string[], rects: { x: number; y: number; w: number; h: number }[]) {
    const M = this.map!; M.update(dt, gt, doors, true, false); this.fx.update(dt); U.uSee.value = 0; M.dome.visible = true; this.r.setClearColor('#07060d'); this.r.setScissorTest(false); this.r.clear(); this.r.setScissorTest(true);
    rects.forEach((q, i) => { const c = M.w.def.cams[i]; if (!c || q.w < 2) return; M.camHeads[i].visible = false; this.cam.aspect = q.w / q.h; this.cam.fov = 66; const s = Math.sin(gt * 0.35 + i) * 0.16, dx = c.tx - c.x, dy = c.ty - c.y, dl = Math.hypot(dx, dy); this.cam.position.set(c.x + dx / dl * 0.9, c.h + 0.7, c.y + dy / dl * 0.9); this.cam.up.set(0, 1, 0); this.cam.lookAt(c.x + dx * Math.cos(s) - dy * Math.sin(s), -0.6, c.y + dx * Math.sin(s) + dy * Math.cos(s)); this.cam.updateProjectionMatrix(); this.r.setViewport(q.x, this.h - q.y - q.h, q.w, q.h); this.r.setScissor(q.x, this.h - q.y - q.h, q.w, q.h); this.r.render(this.scene, this.cam); M.camHeads[i].visible = true; });
    this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h);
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
    const t = new Toy(cos, true); t.update(0.001, 0, Math.PI / 2 - 0.35); const u = this.snapshot(t.root, 1.75, 3.35, 1.33); t.dispose(); if (this.thumbs.size > 400) this.thumbs.clear(); this.thumbs.set(key, u); return u;
  }
  itemThumb(it: Item, me: Cosmetics): string {
    const color = me.color, key = this.thumbKey(it, me), old = this.thumbs.get(key); if (old) return old; let u = '';
    if (it.slot === 'toy' || it.slot === 'face' || it.slot === 'finish' || it.slot === 'aura') { const t = new Toy({ ...DEFAULT_COS, color, toy: me.toy, [it.slot]: it.id }, true); t.update(0.001, 0, Math.PI / 2 - (it.slot === 'finish' ? 0.5 : 0.12)); u = this.snapshot(t.root, 1.5, it.slot === 'face' ? 2.3 : 4.5, it.slot === 'face' ? 1.36 : 0.92); t.dispose(); }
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
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(34, 1, 0.1, 80); toys: { t: Toy; x: number; z: number; a: number; sp?: number; wave?: number; g?: THREE.Object3D }[] = []; fx = new Fx(false); private t = 0; mode: StageMode = 'menu'; private shelf = new THREE.Group(); private box = new THREE.Group(); private lid: THREE.Mesh; private lampGlow: THREE.Mesh; spinYaw = 0; private floor: THREE.Mesh; private spotTex: THREE.Texture; extra: THREE.Object3D[] = []; script: ((t: number, dt: number) => void) | null = null; /** Runs after the toys have moved, for dances. */ late: ((t: number) => void) | null = null; tint = new THREE.Color('#ffc46b');
  private key = new THREE.SpotLight('#ffcf8f', 150, 40, 0.5, 0.75, 1.7); private rim = new THREE.DirectionalLight('#7f8cff', 1.1);
  constructor(private e: Engine) {
    this.scene.environment = (e as any).env; this.scene.environmentIntensity = e.quality > 1 ? 0.411 : 0.33; this.scene.background = new THREE.Color('#1c1533'); this.scene.fog = new THREE.Fog('#1c1533', 9, 24); this.key.position.set(-3.2, 7.6, 4.8); this.key.target.position.set(0, 0.6, 0); this.rim.position.set(3, 5, -6); this.key.castShadow = e.quality > 0; const edge=e.quality>1?2048:1024; this.key.shadow.mapSize.set(edge,edge);this.key.shadow.normalBias=.009; this.key.shadow.bias = -0.0006; this.key.shadow.radius = 5;
    this.scene.add(this.key, this.key.target, this.rim, new THREE.HemisphereLight('#8f8cff', '#3a2440', 0.5), this.fx.mesh, this.shelf, this.box);
    this.spotTex = cv(512, 512, (c) => { c.fillStyle = '#4a3040'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 6; i++) { c.fillStyle = ['#5c3b46', '#543541', '#61404a'][i % 3]; c.fillRect(0, i * 85.4, 512, 82); for (let k = 0; k < 10; k++) { c.strokeStyle = 'rgba(30,12,24,.22)'; c.lineWidth = 1 + (k % 3); const y = i * 85.4 + 6 + k * 7.6; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(170, y + 6, 340, y - 6, 512, y); c.stroke(); } } }, true); this.spotTex.repeat.set(6, 6);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), texMat(this.spotTex, { roughness: e.quality>1?.365:.55 }, true)); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
    // the title, spelled out in alphabet blocks
    const cols = ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a', '#7a55c4', '#e58fa8', '#6c9f4f', '#e8762e'], word = GAME_NAME.toUpperCase().replace(/[^A-Z]/g, ''), n = word.length;
    [...word].forEach((ch, i) => { const odd = i === n - 4, tx = cv(128, 128, (c) => { c.fillStyle = cols[(i * 3 + 1) % 8]; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(255,244,224,.85)'; c.lineWidth = 5; c.strokeRect(11, 11, 106, 106); c.fillStyle = '#fff4e0'; c.font = '92px "Bagel Fat One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(64, 68); if (odd) c.scale(-1, 1); c.fillText(ch, 0, 0); c.restore(); }); const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), texMat(tx, { roughness: 0.5 }, true)); m.castShadow = m.receiveShadow = true; m.userData.i = i; m.userData.odd = odd; this.shelf.add(m); });
    const sh = new THREE.Mesh(new Geo().box(12.6, 0.16, 1.25, 0, 0, 0, '#8a5638', { gloss: 0.4 }).box(0.24, 2.2, 0.9, -5.4, -2.2, 0, '#6d412b').box(0.24, 2.2, 0.9, 5.4, -2.2, 0, '#6d412b').build(), toyMat(true)); sh.castShadow = sh.receiveShadow = true; sh.userData.shelf = 1; this.shelf.add(sh);
    const g = new Geo(), put = (k: string, x: number, z: number, r: number, s: number, c?: string) => { g.at(x, 0, z, r, s); MODELS[k](g, c); }; put('bear', -3.3, -1.7, 0.4, 0.82); put('nightlight', 3.1, -1.9, 0, 0.8); put('drum', 7.6, -3.6, 0.2, 1.1); put('tower', -8.6, -4.6, 0, 1.25); put('rocket', 8.6, -1.6, 0, 1.0); put('blockstack', -7.0, -1.4, 0.4, 0.9); put('crayon', 2.3, 1.3, 0.5, 0.8); put('marblejar', -1.9, -2.2, 0, 0.75); put('spool', 4.6, -0.6, 0, 0.7, '#d9433b'); put('dominoes', -3.2, 1.3, 0.35, 0.9); const pm = new THREE.Mesh(g.build(), toyMat(true)); pm.castShadow = pm.receiveShadow = true; this.shelf.add(pm);
    this.lampGlow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: cv(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 2, 64, 64, 62); q.addColorStop(0, 'rgba(255,215,140,.55)'); q.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.lampGlow.position.set(3.1, 0.9, -1.6); this.shelf.add(this.lampGlow);
    const b = new Geo(); b.box(3.2, 0.08, 2.2, 0, 0, 0, '#c79a63').box(3.2, 1.7, 0.08, 0, 0, -1.1, '#b98a55').box(0.08, 1.7, 2.2, -1.6, 0, 0, '#bd8f5a').box(0.08, 1.7, 2.2, 1.6, 0, 0, '#bd8f5a').box(3.2, 1.7, 0.08, 0, 0, 1.1, '#cda06a'); const bm = new THREE.Mesh(b.build(), toyMat(true)); bm.castShadow = bm.receiveShadow = true; this.lid = new THREE.Mesh(new Geo().box(3.3, 0.1, 2.3, 0, 0, 1.15, '#d3a672').box(0.36, 0.11, 2.31, 0, 0, 1.15, '#efe0bd').build(), toyMat(true)); this.lid.position.set(0, 1.7, -1.12); this.box.add(bm, this.lid); this.box.visible = false;
  }
  set(mode: StageMode, list: Cosmetics[]) {
    this.shown = '';
    for (const q of this.toys) q.t.dispose(); for (const x of this.extra) { x.userData.dispose?.(); x.removeFromParent(); } this.extra = []; this.toys = []; this.back = 1; this.mode = mode; this.t = 0; this.script = this.late = null; this.fx.clear(); this.spinYaw = 0; this.shelf.visible = mode === 'menu' || mode === 'wardrobe'; this.box.visible = mode === 'eject'; this.lid.rotation.x = -2; this.key.color.set('#ffcf8f'); this.key.intensity = mode === 'line' ? 260 : 150; this.key.angle = mode === 'line' ? 0.8 : 0.5; (this.scene.fog as THREE.Fog).near = 9; (this.scene.fog as THREE.Fog).far = 26;
    this.scene.fog!.color.set('#1c1533'); (this.scene.background as THREE.Color).set('#1c1533');
    list.forEach((c, i) => { const t = new Toy(c, true).shadows(true); this.scene.add(t.root); if (t.pal && (mode === 'wardrobe' || mode === 'menu' || mode === 'gift')) this.scene.add(t.pal); const n = list.length, o = i - (n - 1) / 2; this.toys.push({ t, x: mode === 'line' ? o * 1.15 : 0, z: mode === 'line' ? -Math.abs(o) * 0.35 : 0, a: Math.PI / 2 }); });
  }
  boxLid(k: number) { this.lid.rotation.x = -2 * (1 - k); }
  private shown = '';
  look(c: Cosmetics) { const k = JSON.stringify(c); if (k === this.shown && this.mode === 'wardrobe' && this.toys.length && !this.extra.some(m=>m.userData.show==='unlock'&&m.visible)) return; this.shown = k; const a = this.spinYaw, t = this.t, m = this.mode; this.set(m, [c]); this.shown = k; this.spinYaw = a; this.t = t; }
  render(dt: number) {
    this.t += dt; const e = this.e, asp = e.w / e.h, C = this.cam, tall = asp < 1; C.aspect = asp; this.script?.(this.t, dt);
    for (const q of this.toys) { q.t.root.position.set(q.x, q.t.root.position.y, q.z); q.t.update(dt, q.sp || 0, q.a + this.spinYaw + (this.mode === 'menu' ? Math.sin(this.t * 0.6) * 0.18 : 0)); if (q.wave) q.t.wave(q.wave); if (q.t.pal) q.t.pal.position.set(q.x + (this.mode==='kill' ? -.723 : .95), q.t.cos.pal === 'wisp' || q.t.cos.pal === 'ufo' || q.t.cos.pal === 'dragon' ? 0.4 + Math.sin(this.t * 2) * 0.08 : 0, q.z + 0.35); if(q.t.pal) q.t.stagePet(); }
    this.late?.(this.t);
    const n = GAME_NAME.replace(/[^A-Za-z]/g, '').length;
    this.shelf.children.forEach((m) => { if (m.userData.shelf) { m.position.set(0, 2.2, -2.6); m.scale.x = tall ? 0.38 : 1; m.visible = this.mode === 'menu'; } const i = m.userData.i; if (i === undefined) return; const row = tall ? (i < Math.ceil(n / 2) ? 1 : 0) : 0, per = tall ? (row ? Math.ceil(n / 2) : n - Math.ceil(n / 2)) : n, k = tall ? (row ? i : i - Math.ceil(n / 2)) : i, drop = Math.max(0, 1 - this.t * 1.6 + i * 0.09), sc = tall ? 0.7 : 1.06; m.position.set((k - (per - 1) / 2) * 0.97 * sc, 2.36 + (0.46 + row * 0.93) * sc + drop * drop * 7, -2.6); m.scale.setScalar(sc); m.rotation.set(0, Math.sin(i * 7.3) * 0.12, m.userData.odd ? -0.06 : 0); m.visible = this.mode === 'menu'; });
    if (this.mode === 'menu') { C.fov = 34; C.position.set(Math.sin(this.t * 0.2) * 0.35, 2.5, tall ? 12.8 : 9.6); C.lookAt(0, tall ? 0.55 : 1.55, 0); }
    else if (this.mode === 'wardrobe') { C.fov = 32; C.position.set(tall ? 0 : 1.35, 1.9, tall ? 10.4 : 6.2); C.lookAt(tall ? 0 : 1.35, tall ? -0.7 : 0.85, 0); }
    else if (this.mode === 'gift') { C.fov = 32; C.position.set(Math.sin(this.t * 0.7) * 0.6, 2.1, tall ? 9.4 : 6.6); C.lookAt(0, 1, 0); }
    else if (this.mode === 'line') { (this.scene.fog as THREE.Fog).near = 30; (this.scene.fog as THREE.Fog).far = 60; const n = this.toys.length, two = tall && n > 4, half = Math.ceil(n / 2), w = Math.max(5.2, (two ? half + 0.4 : n) * 1.2); this.toys.forEach((q, i) => { if (two) { const back = i % 2, k = i >> 1; q.x = (k - (half - 1) / 2) * 1.2 + (back ? 0.6 : 0) - 0.3; q.z = back ? -2.1 : 0; } }); C.fov = 30; const d = Math.max(7, w / 2 / Math.tan((15 * Math.PI) / 180) / asp * 1.12) * this.back; const low = innerHeight <= 480; C.position.set(0, two ? d * 0.34 : 1.7, Math.min(40, low ? d * 1.18 : d)); C.lookAt(0, tall ? (two ? 0.3 : 0.7) : low ? 0.82 : 0.55, 0); }
    else if (this.mode === 'kill') { C.fov = 34; C.position.set(0.5, 1.5, tall ? 8.5 : 5.6); C.lookAt(0, 0.85, 0); } else { C.fov = 34; C.position.set(1.4, 3.6, tall ? 12 : 8); C.lookAt(0, 1.1, 0); }
    C.updateProjectionMatrix(); this.fx.update(dt); U.uMoonK.value = 0; if (e.quality > 0) e.r.shadowMap.needsUpdate = true; e.r.setScissorTest(false); e.r.setViewport(0, 0, e.w, e.h); e.r.render(this.scene, C); e.keepPrograms(); if (this.mode === 'wardrobe') e.thumbTick(5);
  }
}
