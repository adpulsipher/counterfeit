import type { Host, P } from './host';
import type { RoomDef } from '../maps/types';
import { inPoly, clamp, dist, shuffle } from '../core/geom';
import { AMMO, BREAK_CD, CRATE_BACK, GLIDE, REGLIDE, GUNS, HEAL, MAX_ARMOUR, MAX_BLOCKS, MAX_KITS, REACH, SLOTS, WALL_HP, WALL_LIFE, cross, gunDmg, gunReload, pushOut, spreadOf, wallEnds, zoneAt, type AmmoId, type BrAct, type BrEvent, type Chest, type GunId, type How, type Kit, type Loot, type Wall, type Zone } from './guns';
import { RoyaleBot } from './royalebots';
import { reach } from './reach';

const R = Math.random;
/** What someone carries, plus the clocks only the host needs. */
export interface Pack extends Kit { next: number; dirty: boolean; by: P | null; byAt: number; hist: [number, number, number][]; place: number; shown: GunId | ''; hurtAt: number }
interface Shot { i: number; by: P; g: GunId; r: number; x: number; y: number; dx: number; dy: number; gone: number; max: number; lag: number }
/** Chances of each rarity: lying about, in a chest, in a special delivery. */
const LUCK = { floor: [10, 48, 29, 12, 1], chest: [8, 36, 32, 18, 6], crate: [0, 0, 0, 55, 45] }, KINDS: [GunId, number][] = [['dart', 27], ['pop', 27], ['cork', 23], ['marble', 15], ['rocket', 8]];
const roll = <T>(l: [T, number][]): T => { let n = R() * l.reduce((a, q) => a + q[1], 0); for (const [v, w] of l) if ((n -= w) < 0) return v; return l[0][0]; };
/** Each step of the storm: how long it waits and closes, as shares of the round, how small it gets, and what it costs each second. */
const STORM: [number, number, number, number][] = [[0.16, 0.15, 0.56, 2], [0.12, 0.13, 0.3, 4], [0.09, 0.11, 0.13, 7], [0.06, 0.14, 0, 12]];

/** Toy Royale: glide in, loot, and be the last toy standing. Everything is decided here, on the host. */
export class Royale {
  loot = new Map<number, Loot>(); chests: Chest[] = []; walls: Wall[] = []; zone: Zone; packs = new Map<P, Pack>(); bots = new Map<P, RoyaleBot>(); shots: Shot[] = [];
  landBy: number; private n = 0; private stormAt = 0; private wallEnd = new Map<number, number>(); private r0: number; private round: number;
  /** For the balance simulator. */
  tally: Record<string, number> = {};
  constructor(private h: Host, private list: P[]) {
    const w = h.world, cx = (w.minX + w.maxX) / 2, cy = (w.minY + w.maxY) / 2; this.r0 = Math.hypot(w.maxX - w.minX, w.maxY - w.minY) / 2 + 2; this.landBy = h.playAt + GLIDE; this.round = h.settings.roundTime;
    this.zone = { x: cx, y: cy, r: this.r0, nx: cx, ny: cy, nr: this.r0, t0: this.landBy, t1: this.landBy + 1, dps: h.settings.storm, n: -1 }; this.nextZone(this.landBy);
    for (const p of list) { this.packs.set(p, { hp: h.settings.hp, ar: 0, guns: Array(SLOTS).fill(null), cur: 0, ammo: { darts: 0, corks: 0, marbles: 0, rockets: 0 }, kits: 0, blocks: h.settings.blocks, air: true, land: this.landBy, spare: h.settings.second, rl: null, heal: null, next: 0, dirty: true, by: null, byAt: 0, hist: [], place: 0, shown: '', hurtAt: 0 }); if (p.mind) this.bots.set(p, new RoyaleBot(h, this, p, p.mind.persona)); }
    this.stock();
  }
  pack(p: P) { return this.packs.get(p)!; }
  air(p: P) { return !!this.packs.get(p)?.air; }
  /** How fast a toy moves compared with normal. */
  pace(p: P) { const k = this.packs.get(p); return !k ? 1 : k.air ? 2.3 : k.heal ? 0.55 : 1.08; }

  // ---------- telling everyone ----------
  private all(ev: BrEvent) { this.h.all({ k: 'br', ev }); }
  private to(p: P, ev: BrEvent) { this.h.send(p.id, { k: 'br', ev }); }
  private held(p: P): GunId | '' { const k = this.pack(p); return p.alive && !k.air ? k.guns[k.cur]?.g || '' : ''; }
  full(p: P) {
    this.to(p, { e: 'all', loot: [...this.loot.values()], chests: this.chests, walls: this.walls, zone: this.zone, land: this.landBy, hold: Object.fromEntries(this.list.map((q) => [q.id, this.held(q)])), left: this.h.alive().length });
    if (this.packs.has(p)) this.sendKit(p);
  }
  begin() { for (const p of this.list) this.full(p); }
  private sendKit(p: P) { const k = this.pack(p); k.dirty = false; if (p.bot) return; this.to(p, { e: 'kit', kit: { hp: Math.ceil(k.hp), ar: Math.ceil(k.ar), guns: k.guns, cur: k.cur, ammo: k.ammo, kits: k.kits, blocks: k.blocks, air: k.air, land: k.land, spare: this.spare(k), rl: k.rl, heal: k.heal } }); }

  // ---------- stocking the map ----------
  private spot(r: RoomDef, clear: number): [number, number] | null {
    const w = this.h.world, poly = r.home && R() < 0.75 ? r.home : r.poly, xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let i = 0; i < 40; i++) {
      const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (this.h.map.royale?.exposed&&inPoly(this.h.map.royale.exposed, x, y) || !w.walkable(x, y) || w.roomAt(x, y) !== r) continue;
      let ok = true; for (let a = 0; a < 8 && ok; a++) ok = w.walkable(x + Math.cos(a * 0.785) * clear, y + Math.sin(a * 0.785) * clear);
      if (!ok) continue; for (const l of this.loot.values()) if (dist(l.x, l.y, x, y) < 1.3) { ok = false; break; } for (const c of this.chests) if (dist(c.x, c.y, x, y) < 2.6) { ok = false; break; }
      if (ok) return [+x.toFixed(2), +y.toFixed(2)];
    }
    return null;
  }
  private gun(luck: keyof typeof LUCK, g = roll(KINDS)): Omit<Loot, 'i' | 'x' | 'y'> { return { k: 'gun', g, r: roll(LUCK[luck].map((n, i) => [i, n] as [number, number])), m: GUNS[g].mag }; }
  private ammo(a: AmmoId, k = 1): Omit<Loot, 'i' | 'x' | 'y'> { return { k: 'ammo', a, n: Math.ceil(AMMO[a].n * k) }; }
  private put(x: number, y: number, o: Omit<Loot, 'i' | 'x' | 'y'>) { const l: Loot = { i: ++this.n, x: +x.toFixed(2), y: +y.toFixed(2), ...o }; this.loot.set(l.i, l); return l; }
  private refill = new Map<Chest, number>();
  /** The ammo worth handing somebody: for every gun they carry, or the common kinds if they have none yet. */
  private needs(p: P, share = 1): AmmoId[] { const k = this.pack(p), a = [...new Set(k.guns.filter((g) => g).map((g) => GUNS[g!.g].ammo))]; return (a.length ? a : (['darts', 'corks'] as AmmoId[])).filter((q) => k.ammo[q] < AMMO[q].max * share); }
  private restock(p: P, c: Chest): boolean {
    const k = this.pack(p), list = this.needs(p); if (!list.length) { this.h.send(p.id, { k: 'note', text: 'Your ammo is already full.' }); return false; }
    for (const a of list) k.ammo[a] = Math.min(AMMO[a].max, k.ammo[a] + Math.ceil(AMMO[a].n * 1.5)); c.open = true; k.dirty = true; this.refill.set(c, this.h.t + CRATE_BACK); this.tally.ammo = (this.tally.ammo || 0) + 1;
    this.all({ e: 'chest', i: c.i, id: p.id }); if (k.guns[k.cur]?.m === 0) this.reload(p); return true;
  }
  private stock() {
    const lots = (n: number) => Math.floor(n * this.h.settings.loot + R()); // the host can ask for more or less
    for (const r of this.h.map.rooms) if (!r.hall || this.h.map.royale&&r===this.h.map.rooms[0]) {
      const p = r.poly; let area = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; area += p[i][0] * q[1] - q[0] * p[i][1]; } area = Math.abs(area) / 2;
      const big=this.h.map.royale, count=r.hall?(this.h.map.id==='cardboard'?3:5):r.loot==='rich'?5:r.loot==='poor'?2:area>=340?4:3;
      for (let i = 0, n = lots(big?count:1 + (R() < area / 260 ? 1 : 0)); i < n; i++) { const s = this.spot(r, 1.05); if (s) this.chests.push({ i: ++this.n, x: s[0], y: s[1], r: R() * 6.28, open: false }); }
      // Ammo crates everywhere, and never fewer because the host turned loot down.
      for (let i = 0, n = Math.max(1, Math.round((big ? (r.hall ? 14 : 3) : area > 130 ? 2 : 1) * Math.max(1, this.h.settings.loot))); i < n; i++) { const s = this.spot(r, 1.05); if (s) this.chests.push({ i: ++this.n, x: s[0], y: s[1], r: R() * 6.28, open: false, ammo: true }); }
      for (let i = 0, n = lots(big?(r.hall?8:3):1 + (R() < area / 220 ? 1 : 0)); i < n; i++) {
        const s = this.spot(r, 0.5); if (!s) continue; const u = R();
        if (u < 0.17) { const g = this.gun('floor'); this.put(...s, g); this.around(s[0], s[1], [this.ammo(GUNS[g.g!].ammo)]); }
        else this.put(...s, u < 0.52 ? { k: 'arm', n: 25 } : u < 0.76 ? { k: 'kit', n: 1 } : u < 0.93 ? { k: 'block', n: 2 } : this.ammo('darts'));
      }
    }
  }
  /** Lays things out in a ring, on floor somebody can reach. */
  private around(x: number, y: number, list: Omit<Loot, 'i' | 'x' | 'y'>[]) {
    const w = this.h.world, a0 = R() * 6.28, out: Loot[] = [];
    list.forEach((o, i) => { let q: [number, number] = [x, y]; for (let k = 0; k < 6; k++) { const a = a0 + (i / list.length) * 6.28 + k * 0.5, d = 1.15 - k * 0.12, t: [number, number] = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (w.walkable(...t) && w.los(x, y, t[0], t[1], this.h.gt)) { q = t; break; } } out.push(this.put(q[0], q[1], o)); });
    return out;
  }

  /** A second chance only counts until the second circle has closed. */
  private spare(k: Pack) { return k.spare && this.zone.n < 2; }
  // ---------- the storm ----------
  private nextZone(from: number) {
    const z = this.zone, n = z.n + 1, S = STORM[n]; if (!S) { this.zone = { x: z.nx, y: z.ny, r: 0, nx: z.nx, ny: z.ny, nr: 0, t0: from, t1: from + 1, dps: 18 * this.h.settings.storm, n }; return; }
    const w = this.h.world, nr = this.r0 * S[2], room = Math.max(0, z.nr - nr); let c: [number, number] = w.nearFree(z.nx, z.ny);
    for (let i = 0; i < 80; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * (n ? room : this.r0 * 0.42), x = z.nx + Math.cos(a) * d, y = z.ny + Math.sin(a) * d, q = w.roomAt(x, y); if (w.walkable(x, y) && q && (n < 2 || !q.hall)) { c = [x, y]; break; } }
    const t0 = from + S[0] * this.round; this.zone = { x: z.nx, y: z.ny, r: z.nr, nx: c[0], ny: c[1], nr, t0, t1: t0 + S[1] * this.round, dps: S[3] * this.h.settings.storm, n };
  }
  safe(x: number, y: number, pad = 0) { const z = zoneAt(this.zone, this.h.t); return dist(x, y, z.x, z.y) <= z.r - pad; }

  // ---------- gliding ----------
  land(p: P) {
    const k = this.pack(p), w = this.h.world; if (!k.air) return; let [x, y] = w.nearFree(p.x, p.y);
    if (!w.walkable(x, y)) { let best = 1e9; for (const r of this.h.map.rooms) { const c = w.nearFree(...w.center(r.id)), d = dist(c[0], c[1], p.x, p.y); if (d < best && w.walkable(...c)) { best = d; [x, y] = c; } } }
    p.x = x; p.y = y; k.air = false; k.dirty = true; k.next = this.h.t + 0.35; p.kc = this.h.t + 3; this.h.send(p.id, { k: 'tp', x, y });
  }

  // ---------- what people do ----------
  act(p: P, m: BrAct) {
    const h = this.h, k = this.packs.get(p), t = h.t; if (!k || !m || !p.alive || h.phase !== 'play') return;
    if (k.air) { if (m.a === 'land' && h.world.inside(p.x, p.y)) this.land(p); return; } if (p.vent >= 0) return;
    if (m.a === 'fire') this.fire(p, m.d, m.s, p.bot ? 0 : clamp(t - m.t, 0, 0.4));
    else if (m.a === 'reload') this.reload(p);
    else if (m.a === 'swap') { const i = m.i | 0; if (i >= 0 && i < SLOTS && i !== k.cur) { k.cur = i; k.rl = k.heal = null; k.next = Math.max(k.next, t + 0.18); k.dirty = true; } }
    else if (m.a === 'heal') { if (k.heal) k.heal = null; else if (k.kits > 0 && k.hp < h.settings.hp) { k.heal = [t, t + HEAL]; k.rl = null; } k.dirty = true; }
    else if (m.a === 'wall') this.build(p, m.d);
    else if (m.a === 'open') this.open(p, m.i);
    else if (m.a === 'take') { const l = this.loot.get(m.i); if (l && dist(l.x, l.y, p.x, p.y) < 2.6) this.take(p, l, true); }
  }
  reload(p: P) { const k = this.pack(p), s = k.guns[k.cur]; if (!s || k.rl || k.heal || s.m >= GUNS[s.g].mag || k.ammo[GUNS[s.g].ammo] <= 0) return; k.rl = [this.h.t, this.h.t + gunReload(s.g, s.r)]; k.dirty = true; }
  fire(p: P, d: number, seed: number, lag = 0): boolean {
    const k = this.pack(p), s = k.guns[k.cur], t = this.h.t; if (!Number.isFinite(d) || !Number.isFinite(seed) || !Number.isFinite(lag) || !s) return false; const G = GUNS[s.g];
    if (k.rl || t < k.next - (p.bot ? 0 : Math.min(0.09, G.gap * 0.3))) return false; if (s.m <= 0) { this.reload(p); return false; }
    k.heal = null; s.m--; k.next = Math.max(k.next, t - 0.05) + G.gap; k.dirty = true; if (s.m <= 0) this.reload(p);
    const list = spreadOf(s.g, d, seed), i = this.n + 1, far: number[] = []; this.n += list.length; this.tally['fire ' + s.g] = (this.tally['fire ' + s.g] || 0) + 1;
    list.forEach((a, j) => { const max = reach(this.h.world, this.h.gt, p.x, p.y, a, G.range); far.push(+max.toFixed(2)); this.shots.push({ i: i + j, by: p, g: s.g, r: s.r, x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), gone: 0, max, lag }); });
    this.all({ e: 'shot', i, id: p.id, g: s.g, r: s.r, x: +p.x.toFixed(2), y: +p.y.toFixed(2), a: list.map((a) => +a.toFixed(3)), d: far, s: seed }); for (const [q, b] of this.bots) if (q !== p && q.alive) b.heard(p); return true;
  }
  build(p: P, d: number): boolean {
    const k = this.pack(p), w = this.h.world, t = this.h.t; if (!Number.isFinite(d) || k.blocks <= 0 || t < k.next - 0.1) return false; const x = p.x + Math.cos(d) * 1.25, y = p.y + Math.sin(d) * 1.25;
    if (!w.inside(x, y) || !w.los(p.x, p.y, x, y, this.h.gt) || this.walls.some((q) => dist(q.x, q.y, x, y) < 0.8)) return false;
    const mine = this.walls.filter((q) => q.by === p.id); if (mine.length >= 4) this.drop(mine[0]); k.blocks--; k.heal = null; k.next = Math.max(k.next, t + 0.2); k.dirty = true;
    const q: Wall = { i: ++this.n, x: +x.toFixed(2), y: +y.toFixed(2), a: +d.toFixed(2), hp: WALL_HP, by: p.id }; this.walls.push(q); this.wallEnd.set(q.i, t + WALL_LIFE); this.all({ e: 'wall', w: q }); return true;
  }
  private drop(q: Wall) { q.hp = 0; this.walls = this.walls.filter((v) => v !== q); this.wallEnd.delete(q.i); this.all({ e: 'wallhp', i: q.i, hp: 0 }); }
  private dent(q: Wall, n: number) { q.hp -= n; if (q.hp <= 0) this.drop(q); else this.all({ e: 'wallhp', i: q.i, hp: Math.round(q.hp) }); }
  open(p: P, i: number): boolean {
    const c = this.chests.find((q) => q.i === i), t = this.h.t; if (!c || c.open || (c.at ?? 0) > t || dist(c.x, c.y, p.x, p.y) > 2.4 || !this.h.world.los(p.x, p.y, c.x, c.y, this.h.gt)) return false; if (c.ammo) return this.restock(p, c); c.open = true; this.tally[c.gold ? 'crate' : 'chest'] = (this.tally[c.gold ? 'crate' : 'chest'] || 0) + 1;
    const g = this.gun(c.gold ? 'crate' : 'chest'), a = this.ammo(GUNS[g.g!].ammo, c.gold ? 1.8 : 1.3), u = R();
    const l = c.gold ? [g, a, this.gun('crate'), { k: 'arm' as const, n: 100 }, { k: 'kit' as const, n: 2 }] : [g, a, { k: 'arm' as const, n: u < 0.4 ? 50 : 25 }, ...(R() < 0.7 ? [R() < 0.55 ? { k: 'kit' as const, n: 1 } : { k: 'block' as const, n: 3 }] : [])];
    this.all({ e: 'chest', i, id: p.id }); this.all({ e: 'add', loot: this.around(c.x, c.y, l) }); return true;
  }
  /** Would picking this up do any good? */
  wants(p: P, l: Loot): boolean { const k = this.pack(p); return l.k === 'ammo' ? k.ammo[l.a!] < AMMO[l.a!].max : l.k === 'arm' ? k.ar < MAX_ARMOUR : l.k === 'kit' ? k.kits < MAX_KITS : l.k === 'block' ? k.blocks < MAX_BLOCKS : k.guns.includes(null); }
  take(p: P, l: Loot, swap = false): boolean {
    const k = this.pack(p); if (!this.wants(p, l) && !(l.k === 'gun' && swap)) return false; if (!this.h.world.los(p.x, p.y, l.x, l.y, this.h.gt)) return false;
    if (l.k === 'ammo') k.ammo[l.a!] = Math.min(AMMO[l.a!].max, k.ammo[l.a!] + l.n!); else if (l.k === 'arm') k.ar = Math.min(MAX_ARMOUR, k.ar + l.n!); else if (l.k === 'kit') k.kits = Math.min(MAX_KITS, k.kits + l.n!); else if (l.k === 'block') k.blocks = Math.min(MAX_BLOCKS, k.blocks + l.n!);
    else { let i = k.guns.indexOf(null); const had = k.guns[k.cur]; if (i < 0) { i = k.cur; this.all({ e: 'add', loot: [this.put(p.x, p.y, { k: 'gun', g: had!.g, r: had!.r, m: had!.m })] }); k.rl = null; } k.guns[i] = { g: l.g!, r: l.r!, m: l.m! }; if (!had) k.cur = i; k.next = Math.max(k.next, this.h.t + 0.18); }
    this.loot.delete(l.i); k.dirty = true; this.all({ e: 'del', i: l.i, id: p.id }); return true;
  }
  /** Up close, Break finishes a toy in one go. Armour takes the first one. */
  smash(p: P, v: P): boolean {
    const h = this.h, a = this.pack(p), b = this.pack(v); if (a.air || b.air || h.t < p.kc || dist(p.x, p.y, v.x, v.y) > REACH * 1.35 + 0.4 || !h.world.los(p.x, p.y, v.x, v.y, h.gt) || this.blocked(p.x, p.y, v.x, v.y)) return false; p.kc = h.t + BREAK_CD; a.heal = null; a.dirty = true;
    if (b.ar > 0) { h.arena.damage(v).hits++; b.ar = 0; b.dirty = true; b.by = p; b.byAt = h.t; b.hurtAt = h.t; this.all({ e: 'crack', id: v.id, x: +v.x.toFixed(2), y: +v.y.toFixed(2) }); this.to(v, { e: 'hurt', n: 0, x: p.x, y: p.y, how: 'break', ar: true }); this.bots.get(v)?.hit(p); this.tally.crack = (this.tally.crack || 0) + 1; return true; }
    this.out(v, p, 'break'); return true;
  }
  /** Is there a block wall between two points? */
  blocked(ax: number, ay: number, bx: number, by: number) { return this.walls.some((q) => cross(ax, ay, bx, by, ...wallEnds(q)) >= 0); }

  // ---------- getting hurt ----------
  private exposed=new Set<P>();
  private wound(v: P, n: number, by: P | null, how: How, x: number, y: number) {
    const k = this.pack(v), t = this.h.t; if (!v.alive || k.air || n <= 0) return; const plate = how === 'storm' ? 0 : Math.min(k.ar, n), ar = plate > 0; k.ar -= plate; k.hp -= n - plate; k.dirty = true; k.hurtAt = t;
    const wear=this.h.arena.damage(v);
    if(how!=='storm')wear.hits++;
    else if(k.hp>0)this.exposed.add(v);
    if (by && by !== v) { k.by = by; k.byAt = t; this.bots.get(v)?.hit(by); }
    const ko = k.hp <= 0; this.to(v, { e: 'hurt', n: Math.round(n), x: +x.toFixed(1), y: +y.toFixed(1), how, ar }); if (by && by !== v) this.to(by, { e: 'hit', id: v.id, x: +v.x.toFixed(2), y: +v.y.toFixed(2), n: Math.round(n), ar, ko });
    if (ko) this.out(v, by && by !== v ? by : k.by && t - k.byAt < 8 ? k.by : null, how);
  }
  private out(v: P, by: P | null, how: How) {
    this.exposed.delete(v);
    const h = this.h, k = this.pack(v); if (!v.alive) return; const again = this.spare(k); k.place = h.alive().length; if (k.place <= 1 && !again) { k.hp = 1; k.place = 0; return; } // the last toy standing cannot fall
    const l: Omit<Loot, 'i' | 'x' | 'y'>[] = k.guns.filter((g) => g && g.r > 0).map((g) => ({ k: 'gun', g: g!.g, r: g!.r, m: g!.m })); for (const a in k.ammo) if (k.ammo[a as AmmoId] > 0) l.push({ k: 'ammo', a: a as AmmoId, n: k.ammo[a as AmmoId] }); if (k.kits) l.push({ k: 'kit', n: k.kits }); if (k.blocks) l.push({ k: 'block', n: k.blocks });
    k.guns = k.guns.map(() => null); k.rl = k.heal = null; if (!again) h.fall(v, by, how === 'break'); else { if (by) by.kills++; h.arena.replay.events.push([Math.round(h.gt), by?.id || v.id, v.id]); h.all({ k: 'fx', e: 'kill', x: v.x, y: v.y, id: v.id, f: how === 'break' ? by?.cos.finisher : undefined }); } if (l.length) this.all({ e: 'add', loot: this.around(v.x, v.y, l) }); this.all({ e: 'out', id: v.id, by: by?.id || '', how, left: h.alive().length, back: again }); if (again) { h.arena.damage(v).broken++; Object.assign(k, { spare: false, air: true, land: h.t + REGLIDE, hp: h.settings.hp, ar: 0, kits: 0, blocks: h.settings.blocks, cur: 0, ammo: { darts: 0, corks: 0, marbles: 0, rockets: 0 }, hist: [], by: null, place: 0, dirty: true }); h.dropSeat(v); v.vent = -1; this.bots.get(v)?.again(); this.tally.spring = (this.tally.spring || 0) + 1; } this.tally['out ' + how] = (this.tally['out ' + how] || 0) + 1;
  }
  /** Where a toy was a moment ago, so people hit what they saw on their own screen. */
  private was(p: P, lag: number): [number, number] { if (lag <= 0) return [p.x, p.y]; const H = this.pack(p).hist, t = this.h.t - lag; for (let i = H.length - 1; i > 0; i--) if (H[i - 1][0] <= t) { const a = H[i - 1], b = H[i], k = clamp((t - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } return [p.x, p.y]; }
  private boom(s: Shot, x: number, y: number) {
    const G = GUNS[s.g], r = G.splash!, dmg = gunDmg(s.g, s.r); this.all({ e: 'boom', x: +x.toFixed(2), y: +y.toFixed(2), r });
    for (const q of [...this.walls]) if (dist(q.x, q.y, x, y) < r) this.dent(q, 110);
    for (const v of this.h.alive()) { const d = dist(v.x, v.y, x, y); if (d < r + 0.4 && v.vent < 0 && this.h.world.los(x, y, v.x, v.y, this.h.gt)) this.wound(v, dmg * (1 - 0.6 * Math.max(0, d - 0.6) / r) * (v === s.by ? 0.45 : 1), s.by, s.g, x, y); }
  }
  private fly(dt: number) {
    const live: Shot[] = [], A = this.h.alive();
    for (const s of this.shots) {
      const G = GUNS[s.g], a = s.gone, b = Math.min(s.max, a + G.speed * dt), x0 = s.x + s.dx * a, y0 = s.y + s.dy * a, x1 = s.x + s.dx * b, y1 = s.y + s.dy * b; let at = 2, hit: P | null = null, wall: Wall | null = null;
      for (const q of this.walls) { const u = cross(x0, y0, x1, y1, ...wallEnds(q)); if (u >= 0 && u < at) { at = u; wall = q; } }
      for (const v of A) { if (v === s.by || !v.alive || v.vent >= 0 || this.air(v)) continue; const [vx, vy] = this.was(v, s.lag), L = Math.max(1e-6, b - a), k = clamp(((vx - x0) * s.dx + (vy - y0) * s.dy) / L, 0, 1); if (dist(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, vx, vy) < 0.46 + G.size && k < at) { at = k; hit = v; wall = null; } }
      if (hit || wall || b >= s.max) {
        const u = hit || wall ? at : 1, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; if (hit || wall) this.all({ e: 'pop', i: s.i, x: +x.toFixed(2), y: +y.toFixed(2), h: hit ? 1 : 0 });
        if (G.splash) this.boom(s, x - s.dx * 0.15, y - s.dy * 0.15); else if (hit) { this.tally['hit ' + s.g] = (this.tally['hit ' + s.g] || 0) + 1; this.wound(hit, gunDmg(s.g, s.r), s.by, s.g, s.by.x, s.by.y); } else if (wall) this.dent(wall, gunDmg(s.g, s.r)); continue;
      }
      s.gone = b; live.push(s);
    }
    this.shots = live;
  }

  // ---------- clock ----------
  tick(dt: number) {
    const h = this.h, t = h.t; if (t >= this.zone.t1) { this.nextZone(this.zone.t1); this.all({ e: 'zone', z: this.zone }); if (this.zone.n === 1 || this.zone.n === 2) this.deliver(); if (this.zone.n === 2) for (const k of this.packs.values()) k.dirty = true; }
    for (const [p, k] of this.packs) {
      if (h.players.get(p.id) !== p) { p.alive = false; continue; } // kicked: out of the round, but bots may still be looking for them
      if (!p.alive) { if (k.dirty) this.sendKit(p); continue; }
      if (k.air) { if (t >= k.land) this.land(p); if (k.dirty) this.sendKit(p); continue; }
      k.hist.push([t, p.x, p.y]); while (k.hist.length > 2 && k.hist[1][0] < t - 0.6) k.hist.shift();
      const s = k.guns[k.cur]; if (k.rl && t >= k.rl[1]) { if (s) { const a = GUNS[s.g].ammo, n = Math.min(GUNS[s.g].mag - s.m, k.ammo[a]); s.m += n; k.ammo[a] -= n; } k.rl = null; k.dirty = true; } else if (s && s.m <= 0 && !k.rl && !k.heal && k.ammo[GUNS[s.g].ammo] > 0) this.reload(p);
      if (k.heal && t >= k.heal[1]) { k.heal = null; k.kits--; k.hp = Math.min(h.settings.hp, k.hp + 50); k.dirty = true; }
      if (k.guns.some(Boolean) && k.guns.every((q) => !q || (q.m <= 0 && k.ammo[GUNS[q.g].ammo] <= 0))) this.tally.dry = (this.tally.dry || 0) + dt;
      // walking up to an ammo crate is enough when your guns are running low
      if (p.vent < 0 && k.guns.some(Boolean)) for (const c of this.chests) if (c.ammo && !c.open && dist(c.x, c.y, p.x, p.y) < 1.3 && this.needs(p, 0.6).length) this.open(p, c.i);
      if (p.vent < 0) for (const l of this.loot.values()) if (Math.abs(l.x - p.x) < 1.15 && Math.abs(l.y - p.y) < 1.15 && this.wants(p, l)) this.take(p, l);
    }
    for (const [c, at] of this.refill) if (t >= at) { this.refill.delete(c); c.open = false; this.all({ e: 'refill', i: c.i }); }
    for(const p of this.exposed)if(p.alive&&this.safe(p.x,p.y)){
      h.arena.damage(p).storms=1;this.exposed.delete(p);
    }
    this.fly(dt); for (const q of [...this.walls]) if (t > (this.wallEnd.get(q.i) ?? 0)) this.drop(q);
    if (t >= this.stormAt && t > this.landBy) { this.stormAt = t + 1; const z = zoneAt(this.zone, t); for (const p of h.alive().sort((a, b) => dist(b.x, b.y, z.x, z.y) - dist(a.x, a.y, z.x, z.y))) if (dist(p.x, p.y, z.x, z.y) > z.r) this.wound(p, this.zone.dps, null, 'storm', z.x, z.y); }
    for (const [p, k] of this.packs) { const g = this.held(p); if (g !== k.shown) { k.shown = g; this.all({ e: 'hold', id: p.id, g }); } if (k.dirty) this.sendKit(p); }
  }
  /** A gold chest comes down on a parasol inside the next circle. */
  private deliver() {
    const z = this.zone, w = this.h.world, rooms = shuffle(this.h.map.rooms.filter((r) => !r.hall)); let s: [number, number] | null = null;
    for (const r of rooms) { const q = this.spot(r, 1.05); if (q && dist(q[0], q[1], z.nx, z.ny) < Math.max(5, z.nr)) { s = q; break; } } s ||= w.nearFree(z.nx, z.ny);
    const c: Chest = { i: ++this.n, x: s[0], y: s[1], r: 0, open: false, gold: true, at: this.h.t + 9 }; this.chests.push(c); this.all({ e: 'crate', c });
  }
  /** Moves a bot through the world, around walls and chests. */
  step(p: P, dx: number, dy: number) { const h = this.h, w = h.world; let [x, y] = w.move(p.x, p.y, dx, dy, h.gt); const [a, b] = pushOut(x, y, this.walls, this.chests, h.t); if (a !== x || b !== y) [x, y] = w.move(a, b, 0, 0, h.gt); if (w.inside(x, y)) { p.x = x; p.y = y; } }
  /** Forget who built what under an old name after a reconnect. */
  rename(a: string, b: string) { for (const q of this.walls) if (q.by === a) q.by = b; this.all({ e: 'hold', id: b, g: '' }); for (const [p, k] of this.packs) if (p.id === b) k.shown = ''; }
  bonus(p: P) { const n = this.list.length, k = this.pack(p); return Math.max(0, n - (k.place || 1)) * 3; }
}
