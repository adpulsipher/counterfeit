import * as THREE from 'three';
import type { Game } from './game';
import type { World } from '../core/world';
import { clamp, dist, angLerp } from '../core/geom';
import { GUNS, MAX_HP, RARE, REACH, SLOTS, AMMO, cross, pushOut, spreadOf, wallEnds, zoneAt, type BrAct, type BrEvent, type Chest, type GunId, type How, type Kit, type Loot, type Wall, type Zone } from '../sim/guns';
import { reach } from '../sim/reach';
import { ammoLid, ammoModel, chestModel, gunModel, lidModel, lootColor, lootKey, lootModel, parasol, stormFloor, stormWall, wallModel } from '../render/arsenal';
import type { Geo } from '../render/geo';
import { toyMat } from '../render/materials';
import { COLORS } from '../data/items';
import { F } from '../sim/protocol';
import { sfx } from '../audio/sfx';
import { profile } from './profile';

/** Models are built once and kept for the next round. */
const geos = new Map<string, THREE.BufferGeometry>(), geo = (k: string, f: () => Geo) => { let g = geos.get(k); if (!g) geos.set(k, (g = f().build())); return g; };
const SKY = 5.2, DASH = 0.22, DASH_CD = 3, FLY = 90, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
interface Fly { i: number; seed: number; mine: boolean; g: GunId; x: number; y: number; dx: number; dy: number; max: number; at: number; ox: number; oy: number; oz: number; z: number; tilt: number; c: THREE.Color; see: boolean }
interface Item { l: Loot; m: THREE.Mesh; born: number; fx: number; fy: number; see: boolean }
interface Box { c: Chest; g: THREE.Group; lid: THREE.Mesh; sail?: THREE.Mesh; open: number; down: boolean; see: boolean }
export interface Prompt { k: 'open' | 'take' | 'land' | 'use'; text: string; note?: string; c?: string; i?: number }
export interface Feed { t: number; id: string; by: string; how: How; back: boolean }

/** Everything Toy Royale adds to this player's screen: gliding, loot, aiming, shots and the storm. */
export class RoyaleView {
  loot = new Map<number, Item>(); chests: Box[] = []; walls: { w: Wall; m: THREE.Mesh; born: number }[] = []; zone: Zone | null = null; land = 0; hold: Record<string, GunId | ''> = {}; left = 0; kit: Kit | null = null; kills = 0; feed: Feed[] = []; place = 0; end: { by: string; how: How } | null = null;
  prompt: Prompt | null = null; aim = 0; aiming = false; near: string | null = null; notice: { t: number; text: string; bad?: boolean } | null = null; hurts: { t: number; a: number; n: number }[] = []; hitAt = 0; hitKo = false; hitAr = false; dashAt = -9; inStorm = false; onHit: (x: number, y: number, n: number, ar: boolean, ko: boolean) => void = () => {};
  private root = new THREE.Group(); private fly: Fly[] = []; private bolts = {} as Record<GunId, THREE.InstancedMesh>; private streaks: THREE.InstancedMesh; private floor = stormFloor(); private curtain = stormWall(); private view = new THREE.Mesh(undefined as any, toyMat()); private viewKey = ''; private kick = 0; private line: THREE.Mesh; private ups = new Map<string, number>(); private arms = new Map<string, { m: THREE.Mesh; key: string; toy: object }>(); private sails = new Map<string, THREE.Mesh>();
  private next = 0; private pend: { seed: number; t: number }[] = []; private dashDir = [0, 0]; private emptyAt = 0; private look = 0; private px = 0; private py = 0; private zoom = 1; private scope = 1; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3(); private V = new THREE.Vector3(); private lastZone = -1; private warned = 0;
  constructor(private g: Game) {
    const e = g.e; e.scene.add(this.root, this.floor, this.curtain); if (e.cam.parent !== e.scene) e.scene.add(e.cam); e.cam.add(this.view); this.view.visible = false; this.view.frustumCulled = false; this.floor.visible = this.curtain.visible = false;
    const inst = (gm: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.InstancedMesh(gm, m, FLY); q.frustumCulled = false; q.count = 0; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.root.add(q); return q; }, solid = (hex: string) => new THREE.MeshBasicMaterial({ color: hex, toneMapped: false });
    this.bolts.dart = inst(new THREE.CapsuleGeometry(0.055, 0.26, 3, 7).rotateX(Math.PI / 2), solid('#ff7a2e')); this.bolts.pop = inst(new THREE.IcosahedronGeometry(0.1, 1), solid('#fff1b8')); this.bolts.cork = inst(new THREE.CylinderGeometry(0.06, 0.08, 0.15, 8).rotateX(Math.PI / 2), solid('#dca25e')); this.bolts.marble = inst(new THREE.SphereGeometry(0.12, 12, 9), solid('#9dffb0')); this.bolts.rocket = inst(new THREE.ConeGeometry(0.16, 0.5, 9).rotateX(Math.PI / 2), solid('#ff5a4a'));
    this.streaks = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); this.streaks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FLY * 3), 3); this.streaks.renderOrder = 5;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0.5, 1, 1, 1, 0.5, 1, 1, 1, 0.06, 1, 1, 1, 0.06]), 4)); lg.setIndex([0, 2, 1, 1, 2, 3]); this.line = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); this.line.frustumCulled = false; this.line.renderOrder = 5; this.root.add(this.line);
  }
  dispose() {
    const own = (m: THREE.Mesh) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }; for (const k in this.bolts) { own(this.bolts[k as GunId]); this.bolts[k as GunId].dispose(); } own(this.streaks); this.streaks.dispose(); own(this.line); own(this.floor as THREE.Mesh); own(this.curtain as THREE.Mesh);
    for (const o of [this.root, this.floor, this.curtain, this.view]) o.removeFromParent(); for (const a of this.arms.values()) a.m.removeFromParent(); for (const s of this.sails.values()) s.removeFromParent(); this.g.input.combat = false; document.body.classList.remove('armed');
  }

  // ---------- what I can do ----------
  get air() { return !!this.kit?.air && !this.g.dead; }
  get gun() { const k = this.kit; return k && !this.g.dead && !k.air ? k.guns[k.cur] : null; }
  /** Shots left, counting the ones the host has not heard about yet. */
  get mag() { return Math.max(0, (this.gun?.m ?? 0) - this.pend.length); }
  get dashLeft() { return Math.max(0, this.dashAt + DASH_CD - this.g.now); }
  get dashing() { return this.g.now - this.dashAt < DASH; }
  pace() { const k = this.kit; return !k ? 1 : k.air ? 2.3 : (k.heal ? 0.55 : 1.08) * (this.dashing ? 2.9 : 1); }
  dir(dx: number, dy: number): [number, number] { return this.dashing ? [this.dashDir[0], this.dashDir[1]] : [dx, dy]; }
  act(m: BrAct) { this.g.send({ k: 'br', m }); }
  private get can() { const g = this.g; return !!this.kit && g.alive && g.phase === 'play' && !g.busy && !g.input.blocked; }
  dash() { const g = this.g; if (!this.can || this.air || g.seat >= 0 || this.dashLeft > 0) return; let [x, y] = g.input.dir(g.first); const l = Math.hypot(x, y); if (l < 0.2) { x = Math.cos(g.a); y = Math.sin(g.a); } else { x /= l; y /= l; } this.dashDir = [x, y]; this.dashAt = g.now; sfx.dash(); }
  swap(i: number) { const k = this.kit; if (!this.can || !k || this.air || i === k.cur || i < 0 || i >= SLOTS || !k.guns[i]) return; k.cur = i; k.rl = null; this.next = Math.max(this.next, this.g.now + 0.2); this.pend = []; this.act({ a: 'swap', i }); sfx.click(); }
  cycle(d: number) { const k = this.kit; if (!k) return; for (let n = 1; n < SLOTS; n++) { const i = (k.cur + d * n + SLOTS * 2) % SLOTS; if (k.guns[i]) return this.swap(i); } }
  reload() { const s = this.gun; if (this.can && s && !this.kit!.rl && s.m < GUNS[s.g].mag && this.kit!.ammo[GUNS[s.g].ammo] > 0) this.act({ a: 'reload' }); }
  heal() { const k = this.kit; if (!this.can || !k || this.air) return; if (!k.kits && !k.heal) return this.say('No repair kits. Look in chests.'); if (k.hp >= (this.g.settings.hp || MAX_HP) && !k.heal) return this.say('You are already in one piece.'); this.act({ a: 'heal' }); }
  wall() { const k = this.kit; if (!this.can || !k || this.air) return; if (!k.blocks) return this.say('No blocks left.'); this.act({ a: 'wall', d: +this.aim.toFixed(3) }); }
  smash() { const g = this.g; if (!this.can || !this.near || g.killLeft > 0) return; g.send({ k: 'kill', id: this.near }); }
  /** Does what the prompt says. False means there was none. */
  use(): boolean { const p = this.prompt; if (!p || !this.can) return false; if (p.k === 'land') this.act({ a: 'land' }); else if (p.k === 'open') this.act({ a: 'open', i: p.i! }); else if (p.k === 'take') this.act({ a: 'take', i: p.i! }); else return false; return true; }
  say(text: string, bad = false) { this.notice = { t: this.g.now, text, bad }; }

  // ---------- aiming ----------
  private foes() { const g = this.g; return [...g.ents.values()].filter((e) => e.id !== g.me && e.vis && !(e.f & (F.GHOST | F.VENT | F.AIR))); }
  /** Thumbs are less exact than a mouse, so touch aim leans a little towards a toy that is nearly in line. */
  private assist(a: number, cone: number) { const g = this.g, s = this.gun; if (!s) return a; let b = cone, o = a; for (const e of this.foes()) { const d = dist(e.x, e.y, g.x, g.y); if (d > GUNS[s.g].range + 1) continue; const q = turn(Math.atan2(e.y - g.y, e.x - g.x) - a); if (Math.abs(q) < b && g.world.los(g.x, g.y, e.x, e.y, g.gt)) { b = Math.abs(q); o = a + q * 0.85; } } return o; }
  /** A quick tap on the right side: shoot at whoever is closest. */
  tap() { const g = this.g; let b = 99, a = g.a; for (const e of this.foes()) { const d = dist(e.x, e.y, g.x, g.y); if (d < b) { b = d; a = Math.atan2(e.y - g.y, e.x - g.x); } } this.aim = a; g.a = a; this.shoot(a); }
  /** Before moving: read the aim and fire. */
  control(dt: number) {
    const g = this.g, I = g.input, k = this.kit, armed = !!this.gun; I.combat = g.alive && g.phase === 'play' && !!k; document.body.classList.toggle('armed', armed && !g.first && !I.touch); this.pend = this.pend.filter((p) => g.now - p.t < 0.6); this.kick = Math.max(0, this.kick - dt * 5); this.aiming = false; if (!k) return;
    const pull = Math.hypot(I.ax, I.ay); if (g.first) { this.aim = I.touch ? this.assist(I.yaw, 0.1) : I.yaw; this.aiming = true; }
    else if (I.aiming && pull > 0.16) { this.aim = this.assist(Math.atan2(I.ay, I.ax), 0.17); this.aiming = true; }
    else if (!I.touch && armed) { const [x, y] = g.e.ground(I.mx, I.my); if (dist(x, y, g.x, g.y) > 0.25) this.aim = Math.atan2(y - g.y, x - g.x); this.aiming = true; } else this.aim = g.a;
    if (this.can && armed && (I.fire || (I.aiming && pull > 0.62 && !g.first))) this.shoot(this.aim);
  }
  private shoot(a: number) {
    const g = this.g, s = this.gun, k = this.kit!; if (!s || !this.can || g.now < this.next || k.rl || this.dashing) return; const G = GUNS[s.g];
    if (this.mag <= 0) { if (g.now > this.emptyAt) { this.emptyAt = g.now + 0.45; sfx.empty(); if (!k.ammo[G.ammo]) this.say(`Out of ${AMMO[G.ammo].name.toLowerCase()}. Find more or swap guns.`); } return; }
    const seed = Math.floor(Math.random() * 1e6); this.next = g.now + G.gap; this.pend.push({ seed, t: g.now }); this.act({ a: 'fire', d: +a.toFixed(4), s: seed, t: +(g.now - 0.13).toFixed(3) }); k.heal = null;
    this.launch(0, seed, true, s.g, s.r, g.x, g.y, spreadOf(s.g, a, seed), null); this.kick = Math.min(1.4, this.kick + (s.g === 'pop' ? 0.35 : 1)); if (profile.prefs.shake) g.e.shake = Math.max(g.e.shake, { dart: 0.05, pop: 0.05, cork: 0.3, marble: 0.26, rocket: 0.34 }[s.g]);
  }
  private launch(i: number, seed: number, mine: boolean, id: GunId, r: number, x: number, y: number, a: number[], d: number[] | null) {
    const g = this.g, G = GUNS[id], c = new THREE.Color(id === 'pop' ? '#ffe9a0' : id === 'dart' ? '#ff9a4a' : id === 'cork' ? '#ffc98a' : id === 'marble' ? '#8dffb4' : '#ff8a5a').lerp(new THREE.Color(RARE[r].c), r * 0.12), far = dist(x, y, g.x, g.y), fp = mine && g.first;
    a.forEach((q, j) => { const dx = Math.cos(q), dy = Math.sin(q); if (this.fly.length >= FLY) this.fly.shift(); this.fly.push({ i: i ? i + j : 0, seed, mine, g: id, x, y, dx, dy, max: d ? d[j] : reach(g.world, g.gt, x, y, q, G.range), at: g.now, ox: dx * 0.55 + (fp ? -Math.sin(q) * 0.16 : 0), oy: dy * 0.55 + (fp ? Math.cos(q) * 0.16 : 0), oz: fp ? 1.02 : 0.9, z: fp ? 1.2 : 0.9, tilt: fp ? Math.tan(clamp(g.input.pitch, -0.5, 0.35)) : 0, c, see: mine }); });
    const X = x + Math.cos(a[0]) * 0.8, Y = y + Math.sin(a[0]) * 0.8; if (far < 20) sfx.shot(id, mine ? 0.8 : clamp(0.75 - far / 24, 0.06, 0.7) * (g.world.los(g.x, g.y, x, y, g.gt) ? 1 : 0.6));
    if (!fp && (mine || g.sees(x, y))) { g.e.fx.add('ember', X, 0.95, Y, '#ffe2a0', { max: 0.09, s: id === 'pop' || id === 'dart' ? 0.45 : 0.9, grow: 3 }); if (id !== 'pop') g.e.fx.add('puff', X, 0.95, Y, '#efe3f5', { vx: Math.cos(a[0]) * 1.2, vz: Math.sin(a[0]) * 1.2, vy: 0.5, max: 0.45, s: 0.3, grow: 1 }); }
  }

  // ---------- messages ----------
  private vol(x: number, y: number, r = 20) { return clamp(1 - dist(x, y, this.g.x, this.g.y) / r, 0, 1); }
  private add(l: Loot, from?: [number, number]) { if (this.loot.has(l.i)) return; const m = new THREE.Mesh(this.model(l), toyMat()); m.position.set(l.x, 0, l.y); m.rotation.y = l.i * 1.7; this.root.add(m); this.loot.set(l.i, { l, m, born: from ? this.g.now : -9, fx: from?.[0] ?? l.x, fy: from?.[1] ?? l.y, see: false }); }
  private model(l: Loot) { const above = !this.g.first; return geo(lootKey(l) + above, () => lootModel(l, above)); }
  private addChest(c: Chest) {
    const g = new THREE.Group(), gold = !!c.gold, kind = c.ammo ? 'ammo' : gold, b = new THREE.Mesh(geo('chest' + kind, () => (c.ammo ? ammoModel() : chestModel(gold))), toyMat()), lid = new THREE.Mesh(geo('lid' + kind, () => (c.ammo ? ammoLid() : lidModel(gold))), toyMat()); lid.position.set(0, 0.5, -0.36); g.add(b, lid); g.position.set(c.x, 0, c.y); g.rotation.y = c.r; const box: Box = { c, g, lid, open: c.open ? 1 : 0, down: (c.at ?? 0) <= this.g.now, see: false };
    if (gold) { box.sail = new THREE.Mesh(geo('sailgold', () => parasol('#ffb92e')), toyMat()); box.sail.position.y = 2.1; box.sail.scale.setScalar(1.35); g.add(box.sail); } this.root.add(g); this.chests.push(box);
  }
  private addWall(w: Wall, born: number) { const m = new THREE.Mesh(geo('wall' + (w.hp < 60), () => wallModel(w.hp < 60)), toyMat()); m.position.set(w.x, 0, w.y); m.rotation.y = -w.a; this.root.add(m); this.walls.push({ w, m, born }); }
  private wallList() { return this.walls.map((q) => q.w); }
  private chestList() { return this.chests.map((q) => q.c); }
  private room(x: number, y: number) { return this.g.world.place(x, y); }
  on(m: BrEvent) {
    const g = this.g, fx = g.e.fx, t = g.now;
    switch (m.e) {
      case 'all': for (const q of this.loot.values()) q.m.removeFromParent(); for (const q of this.chests) q.g.removeFromParent(); for (const q of this.walls) q.m.removeFromParent(); this.loot.clear(); this.chests = []; this.walls = []; m.loot.forEach((l) => this.add(l)); m.chests.forEach((c) => this.addChest(c)); m.walls.forEach((w) => this.addWall(w, -9)); this.zone = m.zone; this.lastZone = m.zone.n; this.land = m.land; this.hold = { ...m.hold }; this.left = m.left; break;
      case 'add': { const f = this.chests.find((c) => c.c.open && !c.c.ammo && m.loot[0] && dist(c.c.x, c.c.y, m.loot[0].x, m.loot[0].y) < 2.2); const cx = m.loot.reduce((a, l) => a + l.x, 0) / (m.loot.length || 1), cy = m.loot.reduce((a, l) => a + l.y, 0) / (m.loot.length || 1); for (const l of m.loot) this.add(l, f ? [f.c.x, f.c.y] : [cx, cy]); break; }
      case 'del': { const q = this.loot.get(m.i); if (!q) break; q.m.removeFromParent(); this.loot.delete(m.i); if (m.id === g.me) { q.l.k === 'gun' ? sfx.reload() : sfx.pick(); for (let i = 0; i < 5; i++) fx.add('star', q.l.x + (Math.random() - 0.5) * 0.7, 0.5, q.l.y + (Math.random() - 0.5) * 0.7, lootColor(q.l), { vy: 2, max: 0.6, s: g.first ? 0.1 : 0.24 }); } break; }
      case 'chest': { const q = this.chests.find((c) => c.c.i === m.i); if (!q) break; q.c.open = true; if (this.vol(q.c.x, q.c.y, 13) > 0) { sfx.chest(!!q.c.gold); if (g.sees(q.c.x, q.c.y)) { for (let i = 0; i < (q.c.gold ? 26 : 12); i++) { const a = Math.random() * 6.28, v = 0.8 + Math.random() * 1.6; fx.add(i % 3 ? 'star' : 'spark', q.c.x, 0.7, q.c.y, q.c.gold ? '#ffd45e' : '#ffe9a0', { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.4 + Math.random() * 2, g: 6, max: 0.9, s: g.first ? 0.13 : 0.28 }); } } } break; }
      case 'refill': { const q = this.chests.find((c) => c.c.i === m.i); if (q) q.c.open = false; break; }
      case 'crate': this.addChest(m.c); this.say(`Special delivery landing in ${this.room(m.c.x, m.c.y)}`); sfx.chest(true); break;
      case 'wall': this.addWall(m.w, t); if (this.vol(m.w.x, m.w.y) > 0.2) sfx.build(); break;
      case 'wallhp': { const i = this.walls.findIndex((q) => q.w.i === m.i), q = this.walls[i]; if (!q) break; q.w.hp = m.hp; if (m.hp <= 0) { q.m.removeFromParent(); this.walls.splice(i, 1); if (g.sees(q.w.x, q.w.y)) { for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 2.5; fx.add('button', q.w.x, 0.6 + Math.random(), q.w.y, ['#d9433b', '#3f7fb8', '#e0a82e', '#2fa39a'][i % 4], { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2 + Math.random() * 3, g: 12, max: 1.3, s: g.first ? 0.15 : 0.26, vr: 6, floor: true }); } if (this.vol(q.w.x, q.w.y) > 0.2) sfx.build(); } } else if (m.hp < 60) q.m.geometry = geo('walltrue', () => wallModel(true)); break; }
      case 'shot': if (m.id === g.me) { const i = this.pend.findIndex((p) => p.seed === m.s); if (i >= 0) this.pend.splice(i, 1); const mine = this.fly.filter((f) => f.mine && f.seed === m.s); if (mine.length) { mine.forEach((f, j) => (f.i = m.i + j)); break; } } this.launch(m.i, m.s, m.id === g.me, m.g, m.r, m.x, m.y, m.a, m.d); break;
      case 'pop': { this.fly = this.fly.filter((f) => f.i !== m.i || !f.i); if (g.sees(m.x, m.y)) this.spark(m.x, m.y, m.h ? '#fff0b0' : '#ffb36b', m.h ? 6 : 4); break; }
      case 'boom': { const v = this.vol(m.x, m.y, 26); if (v > 0) sfx.boom(v); if (profile.prefs.shake) g.e.shake = Math.max(g.e.shake, v * v * 1.1); if (g.sees(m.x, m.y)) { if (g.first) for (const c of ['#ffd45e', '#ff5a4a', '#7cc8ff']) this.spark(m.x, m.y, c, 9); else fx.burst('fireworks', m.x, m.y, '#ff8a4a'); for (let i = 0; i < 16; i++) { const a = i * 0.393; fx.add(i % 2 ? 'ember' : 'puff', m.x, 0.6, m.y, i % 2 ? '#ffb04a' : '#fff0dc', { vx: Math.cos(a) * m.r * 2.4, vz: Math.sin(a) * m.r * 2.4, vy: 1, max: g.first ? 0.3 : 0.45, s: g.first ? 0.5 : 0.8, grow: 1.4 }); } } break; }
      case 'hold': this.hold[m.id] = m.g; break;
      case 'zone': this.zone = m.z; break;
      case 'out': this.left = m.left; this.feed.push({ t, id: m.id, by: m.by, how: m.how, back: !!m.back }); if (this.feed.length > 5) this.feed.shift(); if (m.by === g.me) { this.kills++; this.say(`You ${m.how === 'break' ? 'broke' : 'took out'} ${g.player(m.id)?.name || 'a toy'}`); sfx.good(); }
        if (m.id === g.me) { this.end = { by: m.by, how: m.how }; if (m.back) { this.say('Your spare spring saved you! Glide back in.'); sfx.reveal(false); g.e.snap = true; } else this.place = m.left + 1; } break;
      case 'hurt': if (m.n > 0 || m.ar) { this.hurts.push({ t, a: Math.atan2(m.y - g.y, m.x - g.x), n: m.how === 'storm' ? 0 : Math.max(10, m.n) }); if (this.hurts.length > 5) this.hurts.shift(); sfx.hurt(); if (profile.prefs.shake && m.how !== 'storm') g.e.shake = Math.max(g.e.shake, clamp(m.n / 60, 0.1, 0.6)); } break;
      case 'hit': this.hitAt = t; this.hitKo = m.ko; this.hitAr = m.ar; this.onHit(m.x, m.y, m.n, m.ar, m.ko); sfx.hit(m.ar); break;
      case 'crack': { const v = this.vol(m.x, m.y); if (v > 0) sfx.crack(v); if (g.sees(m.x, m.y)) { this.spark(m.x, m.y, '#59b9ff', 16); fx.burst('buttons', m.x, m.y, '#59b9ff'); } if (m.id === g.me) this.say('Your armour smashed! One more break and you are out.', true); break; }
      case 'kit': { const o = this.kit; this.kit = m.kit; if (o) { if (o.air && !m.kit.air) { sfx.knock(); for (let i = 0; i < 10; i++) fx.add('puff', g.x + (Math.random() - 0.5), 0.15, g.y + (Math.random() - 0.5), '#efe3f5', { vx: (Math.random() - 0.5) * 3, vz: (Math.random() - 0.5) * 3, max: 0.6, s: 0.5, grow: 1 }); } if (!o.rl && m.kit.rl) sfx.reload(); if (o.heal && !m.kit.heal && m.kit.hp > o.hp) { sfx.good(); for (let i = 0; i < 9; i++) fx.add('star', g.x + (Math.random() - 0.5), 0.4, g.y + (Math.random() - 0.5), '#8fdc7a', { vy: 1.8, max: 0.9, s: 0.3 }); } } break; }
    }
  }
  private spark(x: number, y: number, c: string, n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; this.g.e.fx.add('spark', x, 0.95, y, c, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1 + Math.random() * 2, g: 9, max: 0.35, s: 0.2 }); } }
  rename() { this.pend = []; }

  // ---------- moving ----------
  /** After walking: stay out of block walls and closed chests. */
  solid(w: World, x: number, y: number, gt: number): [number, number] { const [a, b] = pushOut(x, y, this.wallList(), this.chestList(), this.g.now); return a !== x || b !== y ? w.move(a, b, 0, 0, gt) : [x, y]; }
  scan() {
    const g = this.g, k = this.kit; this.prompt = null; this.near = null; if (!k || !g.alive || g.phase !== 'play') return;
    if (k.air) { const over = g.world.inside(g.x, g.y); this.prompt = { k: 'land', text: over ? 'Land here' : 'Glide over a room to land', note: `${Math.max(0, Math.ceil(k.land - g.now))}` }; if (!over) this.prompt.c = '#55709c'; return; }
    let m = 2.3; for (const q of this.chests) { const d = dist(q.c.x, q.c.y, g.x, g.y); if (!q.c.open && (q.c.at ?? 0) <= g.now && d < m && g.world.los(g.x, g.y, q.c.x, q.c.y, g.gt)) { m = d; this.prompt = { k: 'open', i: q.c.i, text: q.c.gold ? 'Open the delivery' : q.c.ammo ? 'Grab ammo' : 'Open chest', c: q.c.gold ? '#ffb92e' : q.c.ammo ? '#2f74c9' : '#a864bd' }; } }
    if (!this.prompt && !k.guns.includes(null)) { m = 1.8; for (const { l } of this.loot.values()) if (l.k === 'gun') { const d = dist(l.x, l.y, g.x, g.y); if (d < m) { m = d; this.prompt = { k: 'take', i: l.i, text: `Swap for ${GUNS[l.g!].name}`, note: RARE[l.r!].name, c: RARE[l.r!].c }; } } }
    if (g.killLeft >= 0) { let b = REACH + 0.35; const W = this.wallList(); for (const e of this.foes()) { const d = dist(e.x, e.y, g.x, g.y); if (d < b && g.world.los(g.x, g.y, e.x, e.y, g.gt) && !W.some((w) => cross(g.x, g.y, e.x, e.y, ...wallEnds(w)) >= 0)) { b = d; this.near = e.id; } } }
  }

  // ---------- drawing ----------
  /** How high a toy floats. */
  up(id: string, air: boolean, dt: number) { const o = this.ups.get(id) ?? (air ? SKY : 0), T = this.g.now, t = air ? 3 + Math.min(1, Math.max(0, ((id === this.g.me ? this.kit?.land ?? this.land : this.land) - T) / 9)) * (SKY - 3) + Math.sin(T * 1.6 + id.length) * 0.12 : 0, n = air ? o + (t - o) * Math.min(1, dt * 3) : Math.max(0, o - dt * 13); this.ups.set(id, n); return n; }
  /** Puts the gun in a toy's hands and the parasol over its head. */
  dress(id: string, toy: { inner: THREE.Object3D; root: THREE.Object3D; hold: boolean; kit: any }, air: boolean, ghost: boolean) {
    const w = ghost || air ? '' : id === this.g.me ? this.gun?.g || '' : this.hold[id] || '', r = id === this.g.me ? this.gun?.r ?? 0 : 1, key = w + r; let a = this.arms.get(id); if (a && (a.key !== key || a.toy !== toy)) { a.m.removeFromParent(); this.arms.delete(id); a = undefined; }
    if (w && !a) { const J = toy.kit.joints, S = toy.kit.scale || 1, m = new THREE.Mesh(geo('gun' + key, () => gunModel(w as GunId, r)), toyMat()), y = (J.armR[1] + J.armL[1]) / 2, len = Math.hypot(J.foreR[0] - J.armR[0], J.foreR[1] - J.armR[1], J.foreR[2] - J.armR[2]); m.position.set(0, y - 0.02, J.armR[2] + len * 1.7 + 0.12); m.scale.setScalar(1.25 / S); toy.inner.add(m); this.arms.set(id, { m, key, toy }); }
    toy.hold = !!w; let s = this.sails.get(id); if (air && !s) { const p = this.g.player(id); s = new THREE.Mesh(geo('sail' + (p?.cos.color ?? 0), () => parasol(COLORS[p?.cos.color ?? 0].hex)), toyMat()); this.sails.set(id, s); } if (s) { if (air) { if (s.parent !== toy.root) toy.root.add(s); s.position.set(0, 2.25, 0); s.rotation.z = Math.sin(this.g.now * 1.3) * 0.06; } else { s.removeFromParent(); this.sails.delete(id); } }
  }
  frame(dt: number) {
    const g = this.g, t = g.now, first = g.first, X = g.x, Y = g.y, high = this.air || g.dead; this.look -= dt; const check = this.look <= 0; if (check) this.look = 0.15; const far = high ? 60 : 19;
    for (const q of this.loot.values()) {
      const d = dist(q.l.x, q.l.y, X, Y); if (check) { q.see = d < far && (high || g.sees(q.l.x, q.l.y)); if (q.see) q.m.geometry = this.model(q.l); } q.m.visible = q.see; if (!q.see) continue; const u = clamp((t - q.born) / 0.5, 0, 1);
      q.m.position.set(q.fx + (q.l.x - q.fx) * u, (u < 1 ? Math.sin(u * Math.PI) * 1.3 : 0) + (q.l.k === 'gun' ? Math.sin(t * 2.2 + q.l.i) * 0.05 : 0) + g.world.lift(q.l.x, q.l.y, g.gt), q.fy + (q.l.y - q.fy) * u); q.m.rotation.y = first ? t * 0.9 + q.l.i : Math.sin(t * 1.1 + q.l.i) * 0.3; q.m.scale.setScalar((0.3 + 0.7 * u) * (first ? 0.85 : 1.2));
    }
    for (const q of this.chests) {
      const c = q.c, fall = Math.max(0, (c.at ?? 0) - t); if (check) q.see = fall > 0 || (dist(c.x, c.y, X, Y) < far && (high || g.sees(c.x, c.y))); q.g.visible = q.see; if (!q.see) { q.open = c.open ? 1 : 0; continue; }
      q.open += ((c.open ? 1 : 0) - q.open) * Math.min(1, dt * 9); q.lid.rotation.x = -q.open * 1.9; q.g.position.y = fall > 0 ? fall * 1.15 : 0; if (q.sail) { q.sail.visible = fall > 0; q.sail.rotation.y = t * 0.5; } if (!q.down && fall <= 0) { q.down = true; if (g.sees(c.x, c.y)) g.e.fx.burst('confetti', c.x, c.y, '#ffd45e'); if (this.vol(c.x, c.y) > 0) sfx.knock(); }
      if (!c.open && Math.random() < dt * (c.gold ? 7 : 1.6)) g.e.fx.add('star', c.x + (Math.random() - 0.5) * 1.1, 0.5, c.y + (Math.random() - 0.5) * 0.8, c.gold ? '#ffd45e' : c.ammo ? '#8fd0ff' : '#ffe9a0', { vy: 1, max: 0.9, s: first ? 0.09 : 0.2, vr: 2 });
    }
    for (const q of this.walls) { const u = clamp((t - q.born) / 0.18, 0, 1); q.m.scale.set(1, 0.2 + 0.8 * u, 1); q.m.visible = high || dist(q.w.x, q.w.y, X, Y) < 20; }
    this.shots(check); this.storm(first); this.gunView(dt, first); this.sight(first);
  }
  private shots(check: boolean) {
    const g = this.g, n: Record<string, number> = { dart: 0, pop: 0, cork: 0, marble: 0, rocket: 0 }; let k = 0; const live: Fly[] = [], W = this.walls;
    for (const f of this.fly) {
      const G = GUNS[f.g], d = (g.now - f.at) * G.speed; let end = f.max; if (f.mine && !f.i) for (const q of W) { const u = cross(f.x, f.y, f.x + f.dx * f.max, f.y + f.dy * f.max, ...wallEnds(q.w)); if (u >= 0) end = Math.min(end, u * f.max); }
      const x = f.x + f.dx * Math.min(d, end), y = f.y + f.dy * Math.min(d, end); if (d >= end) { if (end < G.range - 0.05 && f.g !== 'rocket' && (f.mine || g.sees(x - f.dx * 0.2, y - f.dy * 0.2))) this.spark(x, y, '#ffe9c0', f.g === 'cork' ? 2 : 3); continue; } live.push(f);
      if (check || !f.see) f.see = f.mine || g.sees(x, y); if (!f.see || k >= FLY) continue; const e = Math.max(0, 1 - d / 4), h = clamp(f.z + (f.oz - f.z) * e + f.tilt * d, 0.25, 3.2), px = x + f.ox * e, py = y + f.oy * e;
      this.Q.setFromAxisAngle(this.V.set(0, 1, 0), Math.atan2(f.dx, f.dy)); this.M.compose(this.V.set(px, h, py), this.Q, this.S.setScalar(1)); this.bolts[f.g].setMatrixAt(n[f.g]++, this.M); const len = Math.min(d, f.g === 'marble' ? 4.5 : f.g === 'rocket' ? 1 : 1.5), w = f.g === 'marble' ? 0.07 : f.g === 'rocket' ? 0.16 : 0.05; this.M.compose(this.V.set(px, h, py), this.Q, this.S.set(w, w, Math.max(0.01, len))); this.streaks.setMatrixAt(k, this.M); this.streaks.setColorAt(k++, f.c);
      if (f.g === 'rocket' && Math.random() < 0.8) g.e.fx.add(Math.random() < 0.5 ? 'spark' : 'puff', px - f.dx * 0.3, h, py - f.dy * 0.3, Math.random() < 0.5 ? '#ffd45e' : '#e8dcf0', { vy: 0.4, max: 0.5, s: 0.3, grow: 0.5 });
    }
    this.fly = live; for (const id in this.bolts) { const m = this.bolts[id as GunId]; m.count = n[id]; m.instanceMatrix.needsUpdate = true; } this.streaks.count = k; this.streaks.instanceMatrix.needsUpdate = true; if (this.streaks.instanceColor) this.streaks.instanceColor.needsUpdate = true;
  }
  /** Where the safe circle is now. */
  get ring() { return this.zone ? zoneAt(this.zone, this.g.now) : null; }
  /** Seconds until the storm starts closing, or until it stops. */
  get stormTime() { const z = this.zone, t = this.g.now; return !z ? { moving: false, s: 0 } : t < z.t0 ? { moving: false, s: z.t0 - t } : { moving: true, s: z.t1 - t }; }
  private storm(first: boolean) {
    const g = this.g, z = this.zone, r = this.ring; this.floor.visible = !!z; this.curtain.visible = !!z && (first || high(g)); if (!z || !r) return; const u = (this.floor.material as THREE.ShaderMaterial).uniforms; u.c.value.set(r.x, r.y, r.r, 0); u.n.value.set(z.nx, z.ny, z.nr, g.now < z.t1 && z.nr > 0.5 ? 1 : 0); u.t.value = g.now;
    this.curtain.position.set(r.x, 4, r.y); this.curtain.scale.set(Math.max(0.01, r.r), 8, Math.max(0.01, r.r)); const c = (this.curtain.material as THREE.ShaderMaterial).uniforms; c.t.value = g.now; c.r.value = r.r; this.inStorm = g.alive && !this.air && dist(g.x, g.y, r.x, r.y) > r.r;
    const { moving, s } = this.stormTime; if (moving && this.warned !== z.n + 1) { this.warned = z.n + 1; this.say(z.nr > 0.5 ? 'The storm is closing in!' : 'Final circle!', true); sfx.storm(); } if (z.n !== this.lastZone) this.lastZone = z.n; void s;
  }
  private gunView(dt: number, first: boolean) {
    const g = this.g, s = this.gun, k = this.kit; this.view.visible = first && !!s && g.phase === 'play'; if (!this.view.visible || !s || !k) return; const key = s.g + s.r; if (key !== this.viewKey) { this.viewKey = key; this.view.geometry = geo('gun' + key, () => gunModel(s.g, s.r)); }
    const tall = innerHeight > innerWidth, rl = k.rl ? Math.sin(clamp((g.now - k.rl[0]) / (k.rl[1] - k.rl[0]), 0, 1) * Math.PI) : 0, sw = Math.max(0, this.next - g.now - GUNS[s.g].gap) * 2, bob = Math.sin(g.now * 9) * 0.006 * (this.g.ents.get(g.me)?.sp ? 1 : 0.2); void dt;
    this.view.scale.setScalar(0.5); this.view.rotation.set(this.kick * 0.16 - rl * 0.7 - sw, Math.PI + 0.05, rl * 0.5); this.view.position.set(tall ? 0.14 : 0.27, -0.27 - rl * 0.12 - sw * 0.2 + bob, -0.5 + this.kick * 0.07);
  }
  /** Seen from above: a faint line showing where shots will go and how far. */
  private sight(first: boolean) {
    const g = this.g, s = this.gun, on = !first && !!s && this.aiming && g.phase === 'play'; this.line.visible = on; if (!on || !s) return; const G = GUNS[s.g]; let L = reach(g.world, g.gt, g.x, g.y, this.aim, G.range); for (const q of this.walls) { const u = cross(g.x, g.y, g.x + Math.cos(this.aim) * L, g.y + Math.sin(this.aim) * L, ...wallEnds(q.w)); if (u >= 0) L *= u; }
    const c = Math.cos(this.aim), d = Math.sin(this.aim), w0 = 0.05, w1 = s.g === 'cork' ? Math.tan(G.spread) * L : 0.05 + G.spread * L * 0.6, p = this.line.geometry.attributes.position as THREE.BufferAttribute, a0 = 0.7; p.setXYZ(0, g.x + c * a0 - d * w0, 0.2, g.y + d * a0 + c * w0); p.setXYZ(1, g.x + c * a0 + d * w0, 0.2, g.y + d * a0 - c * w0); p.setXYZ(2, g.x + c * L - d * w1, 0.2, g.y + d * L + c * w1); p.setXYZ(3, g.x + c * L + d * w1, 0.2, g.y + d * L - c * w1); p.needsUpdate = true;
  }
  /** Extra camera settings for this frame. */
  camera(dt: number) {
    const g = this.g, I = g.input, k = Math.min(1, dt * 4), m = this.gun?.g === 'marble', tall = innerHeight > innerWidth; let x = 0, y = 0; if (this.gun && !g.first && !g.busy) { const r = m ? 5 : 2.6; if (I.aiming) { x = I.ax * r * 0.8; y = I.ay * r * 0.8; } else if (!I.touch) { x = clamp((I.mx / innerWidth - 0.5) * 2, -1, 1) * r; y = clamp((I.my / innerHeight - 0.5) * 2, -1, 1) * r * 0.8; } }
    this.px += (x - this.px) * k; this.py += (y - this.py) * k; this.zoom += ((this.air ? 1.75 : tall ? 1.06 : m ? 1.32 : 1.18) - this.zoom) * k * 0.6; this.scope += ((m && I.fire ? 0.8 : m ? 0.88 : 1) - this.scope) * k; return { zoom: this.zoom, px: this.px, py: this.py, scope: this.scope, up: this.ups.get(g.me) || 0 };
  }
  /** The storm, the next circle and any delivery, for the maps. */
  marks(w = 0.45): string {
    const r = this.ring, z = this.zone; if (!r || !z) return ''; let s = `<path fill-rule="evenodd" d="M-200-200H200V200H-200Z M${r.x - r.r} ${r.y}a${r.r} ${r.r} 0 1 0 ${r.r * 2} 0a${r.r} ${r.r} 0 1 0 ${-r.r * 2} 0Z" fill="#8a2be2" fill-opacity=".42"/><circle cx="${r.x}" cy="${r.y}" r="${r.r}" fill="none" stroke="#ff8df0" stroke-width="${w}"/>`; if (z.nr > 0.5) s += `<circle cx="${z.nx}" cy="${z.ny}" r="${z.nr}" fill="none" stroke="#fff" stroke-width="${w}" stroke-dasharray="1.6 1"/>`;
    for (const { c } of this.chests) if (c.ammo && !c.open) s += `<rect x="${c.x - w * 1.1}" y="${c.y - w * 1.1}" width="${w * 2.2}" height="${w * 2.2}" fill="#4fb6ff" stroke="#152a55" stroke-width="${w * 0.4}"/>`;
    for (const { c } of this.chests) if (c.gold && !c.open) s += `<circle cx="${c.x}" cy="${c.y}" r="${w * 3.2}" fill="#ffb92e" stroke="#2b1806" stroke-width="${w * 0.8}"/>`; return s;
  }
  face(a: number, dt: number) { return angLerp(a, this.aim, 1 - Math.exp(-dt * 26)); }
}
const high = (g: Game) => g.dead || !!g.br?.air;
