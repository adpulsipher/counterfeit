import type { Host, P } from './host';
import type { Royale } from './royale';
import type { Persona } from './language';
import { BASE_SPEED } from './host';
import { type V2, clamp, dist } from '../core/geom';
import { GUNS, REACH, type GunId, type Loot } from './guns';

const R = Math.random, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The distance each gun likes to fight at. */
const LIKES: Record<GunId, number> = { dart: 6.5, pop: 5.5, cork: 2.6, marble: 10, rocket: 7 };
interface Seen { x: number; y: number; vx: number; vy: number; t: number; since: number }

/** A bot in Toy Royale. It only knows what it has seen or heard, needs a moment to react, and does not aim perfectly. */
export class RoyaleBot {
  private detourUntil=0;
  private seen = new Map<P, Seen>(); private path: V2[] = []; private going = ''; private thinkAt = 0; private lookAt = 0; private repathAt = 0; private stuckAt = 0; private lx = 0; private ly = 0;
  private side = R() < 0.5 ? 1 : -1; private sideAt = 0; private err = 0; private errAt = 0; private burst = 0; private restAt = 0; private aim = 0; private foe: P | null = null; private coverAt = 0; private dodge = 0; private dodgeAt = 0; private room = ''; private calm = new Map<P, number>(); private been: string[] = []; private spot: V2 | null = null; private landAt: number; private fled = 0;
  constructor(private h: Host, private br: Royale, private me: P, private who: Persona) { this.landAt = h.playAt + 3 + R() * 5; this.lookAt = R() * 0.2; }
  private get skill() { return [0.35, 0.68, 0.95][this.h.settings.botSkill] ?? 0.68; }
  private get pack() { return this.br.pack(this.me); }

  /** Gliding back in after a spare spring. */
  again() { this.landAt = this.h.t + 2.5 + R() * 3; this.spot = null; this.path = []; this.going = ''; this.seen.clear(); this.calm.clear(); this.foe = null; }
  /** A shot was fired somewhere: note roughly where, if it was close enough to hear. */
  heard(p: P) { const d = dist(p.x, p.y, this.me.x, this.me.y); if (d < 15 && !this.seen.has(p) && R() < 0.12) this.seen.set(p, { x: p.x + (R() - 0.5) * d * 0.4, y: p.y + (R() - 0.5) * d * 0.4, vx: 0, vy: 0, t: this.h.t - 2, since: this.h.t }); }
  /** Something hurt us: turn round and dodge. */
  hit(p: P) { const t = this.h.t; this.calm.set(p, 0); if (!this.seen.has(p)) this.seen.set(p, { x: p.x, y: p.y, vx: 0, vy: 0, t, since: t + 0.15 }); if (t > this.dodgeAt && R() < 0.25 + this.skill * 0.4) { this.dodgeAt = t + 3 + R() * 2; this.dodge = t + 0.24; this.side *= -1; } this.thinkAt = Math.min(this.thinkAt, t + 0.12); }

  update(dt: number) {
    const { h, me, br } = this, t = h.t; if (br.air(me)) return this.glide(dt); if (me.vent >= 0) { if (t > me.boxAt - 4) h.onMessage(me.id, { k: 'unvent' }); return; }
    if (t >= this.lookAt) { this.lookAt = t + 0.14 + R() * 0.06; this.look(); }
    let vx = 0, vy = 0; const f = this.foe, s = f && this.seen.get(f), hot = !!(f && s && t - s.t < 0.6);
    if(t<this.detourUntil&&this.path.length){this.fled=this.detourUntil;this.thinkAt=this.detourUntil;}
    if (t >= this.thinkAt) { this.thinkAt = t + 0.3 + R() * 0.2; this.think(hot); }
    const fight = hot && this.fight(f!, s!, dt); if (fight) [vx, vy] = fight; else [vx, vy] = this.walk();
    const sp = BASE_SPEED * h.settings.speed * br.pace(me) * h.world.drag(me.x, me.y, h.gt) * (t < this.dodge ? 2.5 : 1), l = Math.hypot(vx, vy); me.moving = l > 0.1; if (l > 1) { vx /= l; vy /= l; }
    const [dx, dy] = h.world.drift(me.x, me.y, h.gt); br.step(me, (vx * sp + dx) * dt, (vy * sp + dy) * dt);
    const want = hot ? this.aim : l > 0.1 ? Math.atan2(vy, vx) : me.a; me.a += turn(want - me.a) * Math.min(1, dt * (hot ? 9 + this.skill * 8 : 9));
  }
  private glide(dt: number) {
    const { h, me, br } = this, w = h.world; if (!this.spot) { const rooms = h.map.rooms.filter((r) => !r.hall && br.safe(...w.center(r.id), 2)), taken = [...br.bots.values()].map((b) => b.room), free = rooms.filter((r) => !this.been.includes(r.id) && taken.filter((q) => q === r.id).length < (h.map.royale?1:R() < 0.2 ? 2 : 1)), r = (free.length ? free : rooms)[Math.floor(R() * (free.length || rooms.length))] || h.map.rooms[0]; this.room = r.id; const c = br.chests.filter((q) => w.roomAt(q.x, q.y) === r), at = c.length ? [c[0].x, c[0].y] : w.center(r.id); this.spot = w.nearFree(at[0] + (R() - 0.5) * 3, at[1] + (R() - 0.5) * 3); }
    const [x, y] = this.spot, d = dist(x, y, me.x, me.y), sp = BASE_SPEED * h.settings.speed * 2.2 * dt; if (d > 0.3) { const k = Math.min(1, sp / d); me.x += (x - me.x) * k; me.y += (y - me.y) * k; me.a = Math.atan2(y - me.y, x - me.x); me.moving = true; } else { me.moving = false; if (h.t > this.landAt) { this.been = [this.room]; br.land(me); } }
  }
  private sees(p: P) { const { h, me } = this, d = dist(p.x, p.y, me.x, me.y), g = this.pack.guns[this.pack.cur]; return d < (g?.g === 'marble' ? 16 : 12.5) && h.world.los(me.x, me.y, p.x, p.y, h.gt); }
  /** Is this fight worth starting? Early on, or badly equipped, a bot often lets someone go by. */
  private weigh(p: P) {
    const t = this.h.t, k = this.pack, n = this.br.zone.n, ready = (this.best(6) >= 0 ? 0.1 : 0) + k.ar / 280 + k.hp / 400 + this.who.brave * 0.25 + n * 0.13 - (n < 1 ? 0.12 : 0); if ((this.calm.get(p) ?? 0) === 0 && this.calm.has(p)) return t;
    if (R() > ready) this.calm.set(p, t + 6 + R() * 7); return t;
  }
  private look() {
    const { h, me, br } = this, t = h.t; let best = 1e9; const old = this.foe; this.foe = null;
    for (const p of h.alive()) {
      if (p === me || p.vent >= 0 || br.air(p)) continue; const s = this.seen.get(p);
      if (this.sees(p)) { // things behind us take longer to notice
        const back = Math.abs(turn(Math.atan2(p.y - me.y, p.x - me.x) - me.a)) > 1.7, dt = s ? Math.max(0.05, t - s.t) : 0; if (back && !s && dist(p.x, p.y, me.x, me.y) > 4 && R() < 0.8) continue;
        const fresh = !s || t - s.t > 1.5; this.seen.set(p, { x: p.x, y: p.y, vx: fresh || dt > 0.5 ? 0 : (p.x - s!.x) / dt, vy: fresh || dt > 0.5 ? 0 : (p.y - s!.y) / dt, t, since: fresh ? this.weigh(p) + (0.62 - this.skill * 0.36) * (0.8 + R() * 0.5) : s!.since });
      } else if (s && t - s.t > 7) this.seen.delete(p);
    }
    for (const p of this.seen.keys()) if (!p.alive) this.seen.delete(p); for (const [p, s] of this.seen) if (t - s.t < 0.6) { if ((this.calm.get(p) ?? 0) > t && dist(s.x, s.y, me.x, me.y) > 3.5) continue; const d = dist(s.x, s.y, me.x, me.y) - (p === old ? 1.5 : 0) - (br.pack(p).hurtAt > t - 1 ? 1 : 0); if (d < best) { best = d; this.foe = p; } }
  }
  /** The best gun in the bag for this distance, or -1. */
  private best(d: number) { const k = this.pack; let b = -1, bs = -1e9; k.guns.forEach((g, i) => { if (!g || (g.m <= 0 && k.ammo[GUNS[g.g].ammo] <= 0)) return; const G = GUNS[g.g], s = g.r * 1.2 - Math.abs(LIKES[g.g] - d) * (g.g === 'cork' ? 1.3 : 0.5) - (d > G.range ? 20 : 0) - (g.m <= 0 ? 4 : 0) - (g.g === 'rocket' && d < 3.5 ? 8 : 0) + (i === k.cur ? 1.2 : 0); if (s > bs) { bs = s; b = i; } }); return b; }

  // ---------- fighting ----------
  private fight(p: P, s: Seen, dt: number): [number, number] | null {
    const { h, me, br } = this, t = h.t, k = this.pack, d = dist(s.x, s.y, me.x, me.y), to = Math.atan2(s.y - me.y, s.x - me.x), theirs = br.pack(p), sk = this.skill; void dt;
    if(h.map.royale&&k.hurtAt>t-.4&&t>this.coverAt&&d>3&&br.zone.nr>6){
      this.coverAt=t+5;
      this.run(s.x,s.y);
      if(this.going==='run')this.fled=t+1.65;
    }
    if (this.fled > t) return null; const i = this.best(d), safe = br.safe(me.x, me.y);
    if (d < REACH - 0.15 && t >= me.kc && t > s.since && R() < 0.06 + sk * 0.12 && br.smash(me, p)) return [0, 0];
    if (i < 0) { this.aim = to; if (d < 4.5 && (theirs.ar <= 0 || k.hp > 60) && this.who.brave > 0.3 && t >= me.kc - 0.8) return [Math.cos(to), Math.sin(to)]; if (this.going.startsWith('loot') || !safe) return null; this.run(s.x, s.y); return null; }
    if (i !== k.cur) br.act(me, { a: 'swap', i }); const g = k.guns[i]!, G = GUNS[g.g];
    // losing badly: break away and patch up
    if (k.hp + k.ar < 42 && k.kits > 0 && d > 3 && R() < 0.05 * (1.4 - this.who.brave)) { if (k.blocks > 0 && t > this.coverAt) { this.coverAt = t + 4; br.build(me, to); } this.fled = t + 3.5; this.run(s.x, s.y); return null; }
    if (k.blocks > 0 && t > this.coverAt && k.hurtAt > t - 0.4 && d > 3.5 && R() < 0.03 + sk * 0.05) { this.coverAt = t + 6 + R() * 5; br.build(me, to); }
    // aim: lead the target, with an error that drifts about
    if (t > this.errAt) { this.errAt = t + 0.25 + R() * 0.35; this.err = (R() + R() - 1) * (0.62 - sk * 0.44) * (g.g === 'marble' ? 0.75 : 1); } const fly = d / G.speed, lead = 0.35 + sk * 0.6, ax = s.x + s.vx * fly * lead, ay = s.y + s.vy * fly * lead; this.aim = Math.atan2(ay - me.y, ax - me.x) + this.err;
    const wall = br.blocked(me.x, me.y, s.x, s.y);
    if (t > s.since && t > this.restAt && d < G.range + 0.5 && Math.abs(turn(this.aim - me.a)) < 0.3 && (!wall || R() < 0.3) && !(g.g === 'rocket' && d < 2.8)) { if (br.fire(me, me.a, Math.floor(R() * 1e6))) { this.burst++; if (G.auto ? this.burst > 4 + R() * 7 : true) { this.burst = 0; this.restAt = t + (G.auto ? 0.55 + R() * 0.7 : (0.14 + R() * 0.55) * (1.6 - sk)); } } }
    if (t > this.sideAt) { this.sideAt = t + 0.5 + R() * 1.1; if (R() < 0.55) this.side *= -1; }
    if (!safe || h.map.royale&&this.path.length&&(this.going==='shore'||this.going==='zone')) return null; const like = LIKES[g.g] + (k.rl ? 1.5 : 0), push = clamp((d - like) / 2.5, -1, 1), sx = -Math.sin(to) * this.side, sy = Math.cos(to) * this.side, w = 0.85; let vx = Math.cos(to) * push + sx * w, vy = Math.sin(to) * push + sy * w; if (t < this.dodge) { vx = sx; vy = sy; }
    if (!h.world.inside(me.x + vx * 0.9, me.y + vy * 0.9) || !h.world.los(me.x, me.y, me.x + vx * 0.9, me.y + vy * 0.9, h.gt) || !br.safe(me.x + vx, me.y + vy)) { this.side *= -1; this.sideAt = t + 0.6; vx = Math.cos(to) * push; vy = Math.sin(to) * push; } this.path = []; this.going = ''; return [vx, vy];
  }
  private run(x: number, y: number) { if (this.going === 'run' && this.path.length) return; const { h, me } = this, w = h.world; let b: V2 | null = null, bs = -1e9; for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = 7 + R() * 8, q = w.nearFree(me.x + Math.cos(a) * d, me.y + Math.sin(a) * d), s = dist(q[0], q[1], x, y) - dist(q[0], q[1], me.x, me.y) * 0.3 + (w.los(x, y, q[0], q[1], h.gt) ? 0 : h.map.royale?20:7) + (this.br.safe(q[0], q[1], 1) ? 6 : -20); if (s > bs) { bs = s; b = q; } } if (b) this.go('run', b[0], b[1]); }

  // ---------- everything else ----------
  private go(k: string, x: number, y: number) { const { h, me } = this; if (this.going === k && this.path.length && h.t < this.repathAt) return true; const p = h.world.path(me.x, me.y, x, y, h.gt); if (!p) return false; this.going = k; this.path = p; this.repathAt = h.t + 3 + R(); return true; }
  /** How much this bot would like something, in metres it would walk for it. */
  private worth(l: Loot): number {
    const k = this.pack, n = k.guns.filter(Boolean).length; if (l.k === 'gun') { if (n < 3) return n === 0 ? 40 : 15 + l.r! * 3 - (k.guns.some((g) => g?.g === l.g) ? 6 : 0); const low = Math.min(...k.guns.map((g) => g!.r)); return l.r! > low + 1 ? 9 + (l.r! - low) * 3 : 0; } if (!this.br.wants(this.me, l)) return 0;
    if (l.k === 'ammo') return k.guns.some((g) => g && GUNS[g.g].ammo === l.a) ? (k.ammo[l.a!] < 12 ? 16 : 6) : 3; return l.k === 'arm' ? (k.ar < 50 ? 22 : 12) : l.k === 'kit' ? 14 : 6;
  }
  private think(hot: boolean) {
    const { h, me, br } = this, t = h.t, k = this.pack, w = h.world, z = br.zone;
    // the storm comes first
    const late = t > z.t0 - (h.map.royale?8:4) - dist(me.x, me.y, z.nx, z.ny) / (h.map.royale?4:6), out = !br.safe(me.x, me.y, 0.5); if (out || (late && dist(me.x, me.y, z.nx, z.ny) > Math.max(1, z.nr - 1))) { if (this.going === 'zone' && this.path.length) return; for (let i = 0; i < 12; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * z.nr * 0.75, q = w.nearFree(z.nx + Math.cos(a) * d, z.ny + Math.sin(a) * d); if (dist(q[0], q[1], z.nx, z.ny) < Math.max(1.2, z.nr)) { if (k.heal && out) br.act(me, { a: 'heal' }); this.go('zone', q[0], q[1]); return; } } this.go('zone', ...w.nearFree(z.nx, z.ny)); return; }
    if(h.map.royale?.exposed&&Math.hypot(me.x/21,me.y/13)<1&&z.nr>18){
      const a=Math.atan2(me.y,me.x);
      this.go('shore',...w.nearFree(23*Math.cos(a),15*Math.sin(a)));return;
    }
    if (hot) return; const near = [...this.seen].filter(([, s]) => t - s.t < 5).sort((a, b) => dist(a[1].x, a[1].y, me.x, me.y) - dist(b[1].x, b[1].y, me.x, me.y))[0];
    if (k.heal) { this.path = []; return; } if (k.kits > 0 && k.hp <= h.settings.hp * 0.6 && k.hurtAt < t - 1.6) { this.path = []; br.act(me, { a: 'heal' }); return; }
    const g = k.guns[k.cur]; if (g && !k.rl && g.m < GUNS[g.g].mag * 0.6) br.reload(me);
    // things worth having that are in view, and chests in this room
    let bx = 0, by = 0, bk = '', bs = 0.5; for (const l of br.loot.values()) { const d = dist(l.x, l.y, me.x, me.y); if (d > 14) continue; const v = this.worth(l) - d; if (v > bs && br.safe(l.x, l.y) && (d < 3 || w.los(me.x, me.y, l.x, l.y, h.gt))) { bs = v; bx = l.x; by = l.y; bk = 'loot' + l.i; } }
    for (const c of br.chests) { if (c.open) continue; const d = dist(c.x, c.y, me.x, me.y), gold = c.gold && (c.at ?? 0) < t + 6; if (d > (gold ? 34 : 13) || !br.safe(c.x, c.y)) continue; const v = (gold ? 30 : k.guns.some((q) => !q) ? 24 : 15) - d; if (v > bs && (gold || w.los(me.x, me.y, c.x, c.y, h.gt))) { bs = v; bx = c.x; by = c.y; bk = 'chest' + c.i; } }
    if (bk) { const d = dist(bx, by, me.x, me.y); if (bk.startsWith('chest')) { if (d < 1.9 && br.open(me, +bk.slice(5))) { this.path = []; this.thinkAt = t + 0.35; return; } } else if (d < 1.7) { const l = br.loot.get(+bk.slice(4)); if (l?.k === 'gun' && !k.guns.includes(null)) { const low = k.guns.reduce((a, q, i) => (q!.r < k.guns[a]!.r ? i : a), 0); if (low !== k.cur) br.act(me, { a: 'swap', i: low }); } if (l && br.take(me, l, true)) { this.path = []; this.thinkAt = t + 0.15; return; } } if (this.go(bk, bx, by)) return; }
    const armed = this.best(6) >= 0; if (near && armed && (br.zone.n > 0 || this.who.brave > 0.7) && k.hp + k.ar > 110 && (this.calm.get(near[0]) ?? 0) < t) { if (this.go('hunt', near[1].x, near[1].y)) return; }
    if (this.path.length && this.going !== 'hunt') return; const here = w.roomAt(me.x, me.y); if (here && !this.been.includes(here.id)) { this.been.push(here.id); if (this.been.length > 7) this.been.shift(); }
    const zr = { x: z.nx, y: z.ny, r: Math.max(2, z.nr) }, opts = h.map.rooms.filter((r) => !r.hall && !this.been.includes(r.id)).map((r) => w.center(r.id)).filter((c) => dist(c[0], c[1], zr.x, zr.y) < zr.r).sort((a, b) => dist(a[0], a[1], me.x, me.y) + R() * 12 - dist(b[0], b[1], me.x, me.y) - R() * 12)[0];
    if (opts) this.go('roam', ...w.nearFree(opts[0], opts[1])); else { const a = R() * 6.28, d = Math.sqrt(R()) * zr.r * 0.8; this.go('roam', ...w.nearFree(zr.x + Math.cos(a) * d, zr.y + Math.sin(a) * d)); if (R() < 0.3) this.been = []; }
  }
  private walk(): [number, number] {
    const { me, h } = this, t = h.t; while (this.path.length && dist(this.path[0][0], this.path[0][1], me.x, me.y) < (this.path.length > 1 ? 0.45 : 0.3)) this.path.shift(); if (!this.path.length) { this.stuckAt = t; this.lx = me.x; this.ly = me.y; return [0, 0]; }
    if (t - this.stuckAt > 1) { if (dist(me.x, me.y, this.lx, this.ly) < 0.5) { if(h.map.royale){
        // Do not immediately retarget the same chest or scrape along the same corner.
        const w=h.world;
        for(let i=0;i<16;i++){
          const a=R()*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);
          const [x,y]=w.move(me.x,me.y,dx*2.7,dy*2.7,h.gt);
          if(dist(x,y,me.x,me.y)<2||!w.walkable(x,y)||this.br.blocked(me.x,me.y,x,y))continue;
          if(this.br.chests.some(c=>!c.open&&dist(c.x,c.y,me.x+dx,me.y+dy)<1.08))continue;
          this.path=[[x,y]];this.going='detour';this.detourUntil=t+.75;
          this.thinkAt=this.fled=this.detourUntil;break;
        }
      }else{const w = h.world, a = R() * 6.28, q = w.nearFree(me.x + Math.cos(a) * 1.8, me.y + Math.sin(a) * 1.8), e = this.path[this.path.length - 1]; this.path = [q, ...(w.path(q[0], q[1], e[0], e[1], h.gt) || [])]; const g = this.br.walls.find((v) => dist(v.x, v.y, me.x, me.y) < 1.6); if (g) this.br.fire(me, (me.a = Math.atan2(g.y - me.y, g.x - me.x)), 1); if (R() < 0.3) { this.path = []; this.going = ''; } }} this.lx = me.x; this.ly = me.y; this.stuckAt = t; }
    if (!this.path.length) return [0, 0]; const [x, y] = this.path[0], d = dist(x, y, me.x, me.y) || 1; return [(x - me.x) / d, (y - me.y) / d];
  }
}
