import { grace } from './modes';
import type { Host, P } from './host';
import { TASK_TIME, BASE_SPEED } from './host';
import type { Act, Body, SabKind } from './protocol';
import { type V2, dist, clamp } from '../core/geom';
import { pathLen, roomOf } from '../core/world';
import { type Persona, AFTER, styled, REASON, lobbyReply } from './language';
import { Gait } from './gait';
import { forSale, ITEMS } from '../data/items';

const R = Math.random, pick = <T>(a: T[]): T => a[Math.floor(R() * a.length)], sig = (x: number) => 1 / (1 + Math.exp(-x));
const NAMES = ['Biscuit', 'Pogo', 'Tinker', 'Marzipan', 'Clunk', 'Button', 'Waffles', 'Sprocket', 'Dottie', 'Figaro', 'Mopsy', 'Jasper', 'Tumble', 'Pickle', 'Noodle', 'Bramble', 'Ziggy', 'Pebble', 'Captain', 'Olive', 'Rusty', 'Domino', 'Truffle', 'Echo'];
export let TOYS = ITEMS.filter((i) => i.slot === 'toy').map((i) => i.id);
/** Bots only get toys whose model has loaded; anything else would be drawn as the default toy and look like a double. */
export const onlyToys = (drawn: string[]) => { TOYS = TOYS.filter((t) => drawn.includes(t)); };
/** What a statement is about, so the same point is only made out loud once per meeting. */
export const topic = (a: Act): string => (a.a === 'sus' || a.a === 'vote' ? 'sus' + a.who : a.a === 'saw' ? a.what + a.who : a.a === 'vouch' ? 'ok' + a.who : a.a === 'doubt' ? 'doubt' + a.who : a.a === 'last' ? 'last' + a.who : a.a === 'where' ? 'where' + (a.who || '') : a.a === 'why' ? 'why' + (a.who || '') : a.a === 'pile' ? 'pile' + (a.room || '') : a.a === 'skip' || a.a === 'agree' || a.a === 'hi' || a.a === 'own' ? a.a : '');
export function botIdentity(used: Set<string>) {
  const free = NAMES.filter((n) => !used.has(n)), cos: any = { color: Math.floor(R() * 14) };
  cos.toy = pick(TOYS); // the host swaps it if somebody is already that toy
  for (const it of ITEMS) if (it.slot !== 'toy' && forSale(it) && (it.slot !== 'finish' || R() < 0.2) && R() < (it.free ? 0.6 : it.rarity === 'common' ? 0.25 : it.rarity === 'uncommon' ? 0.15 : 0.06)) cos[it.slot] = it.id;
  const persona: Persona = { chatty: 0.25 + R() * 0.75, brave: R(), sharp: 0.35 + R() * 0.65, skeptic: R(), social: R(), goofy: R(), style: pick(['plain', 'plain', 'lower', 'lower', 'loud', 'proper', 'slang']) };
  return { name: pick(free.length ? free : NAMES), cos, persona };
}

type Goal =
  | { k: 'task'; id: string; st: string; x: number; y: number; stay: number; fake: boolean } | { k: 'wander'; x: number; y: number; stay: number }
  | { k: 'follow'; who: string; until: number; gap?: number } | { k: 'hunt'; who: string; until: number } | { k: 'report'; body: Body } | { k: 'button' }
  | { k: 'fix'; i: number; x: number; y: number } | { k: 'cams'; x: number; y: number; stay: number } | { k: 'flee'; x: number; y: number } | { k: 'vent'; id: number } | { k: 'ride'; until: number };
interface Sight { x: number; y: number; room: string; t: number }
interface Why { w: number; kind: string; room?: string }

/** One bot's mind. It only learns through sight (`look`), hearing (`hear`) and its own actions. */
export class BotMind {
  sus: Record<string, number> = {}; why: Record<string, Why> = {}; heat: Record<string, number> = {};
  seen: Record<string, Sight> = {}; trail: Record<string, Sight[]> = {}; near: Record<string, string[]> = {};
  private atSt: Record<string, { st: string; t: number }> = {}; private shadow: Record<string, number> = {};
  proof: { who: string; what: 'kill' | 'vent'; room: string } | null = null;
  /** Breaks I saw happen inside a crowd: it was one of these, and I cannot say which. */
  private piles: { who: string[]; all: string[]; victim: string; room: string; w: number; told?: boolean }[] = [];
  visible: P[] = []; bodySeen: Body | null = null; dead = new Set<string>(); private inspected = new Set<string>();
  goal: Goal | null = null; path: V2[] = []; private arrive = 0; private thinkAt = 0; private lookAt = 0; private pauseUntil = 0; private repathAt = 0;
  private lastX = 0; private lastY = 0; private stuckAt = 0; private face: number | null = null; private bodyAt = 0;
  private greeted: Record<string, number> = {}; private myRooms: { room: string; t: number }[] = []; private coverUntil = 0; private planSab = 0; private ventAt = 0;
  // meeting state
  private queue: { act?: Act; text?: string; at: number; pr: number; key?: string }[] = []; private said = 0; private voteAt = 0; private claims: Record<string, string> = {};
  private myClaim: { room: string; with?: string } | null = null; private accused = 0; private repliedTo: Record<string, number> = {}; private bodyRoom = ''; private pushed: Record<string, string> = {};
  /** How long each toy has been near me without a break. */
  private along: Record<string, { from: number; to: number }> = {};
  /** What there is against each toy apart from other people's opinions. */
  private grounds: Record<string, number> = {};
  private hard: Record<string, number> = {}; private heard: Record<string, 1> = {}; private hold: Record<string, number> = {}; private spoke: Record<string, 1> = {};
  /** When anybody last saw the victim in one piece. */
  private lastAt = 0;
  /** Seconds somebody spent with me, right up to the meeting. */
  private together(id: string) { const a = this.along[id]; return a && this.callAt - a.to < 3.5 ? a.to - a.from : 0; }
  /** Nobody speaks before this moment. Shared by all bots, so there is one voice at a time. */
  static quiet = 0;

  private gait: Gait;
  constructor(private h: Host, private me: P, public persona: Persona) { this.gait = new Gait(persona); }
  get skill() { return [0.55, 0.8, 1][this.h.settings.botSkill] ?? 0.8; }
  rename(a: string, b: string) { for (const o of [this.sus, this.why, this.heat, this.seen, this.trail, this.near, this.claims, this.pushed, this.along, this.grounds, this.hard, this.hold, this.bond, this.noticed] as any[]) if (o[a] !== undefined) { o[b] = o[a]; delete o[a]; } if (this.dead.delete(a)) this.dead.add(b); if (this.proof?.who === a) this.proof.who = b; for (const p of this.piles) { p.who = p.who.map((v) => (v === a ? b : v)); p.all = p.all.map((v) => (v === a ? b : v)); if (p.victim === a) p.victim = b; } }

  begin() {
    const n = this.h.active.length; const prior = -Math.log((n - 1) / Math.max(1, this.h.settings.fakes));
    this.sus = {}; this.why = {}; this.heat = {}; this.seen = {}; this.trail = {}; this.near = {}; this.atSt = {}; this.shadow = {}; this.dead = new Set(); this.inspected = new Set(); this.pushed = {}; this.along = {}; this.grounds = {}; this.hard = {};
    for (const p of this.h.active) if (p !== this.me) { this.sus[p.id] = prior + (R() - 0.5) * 0.4; this.heat[p.id] = 0; }
    this.noticed = {}; this.stare = this.itchAt = this.aloneAt = this.hunch = 0; this.itch = ''; this.tailed = {}; for (const id in this.bond) { if (id in this.sus) this.sus[id] += clamp(this.bond[id], -0.4, 0.5); this.bond[id] *= 0.5; }
    BotMind.quiet = 0; this.proof = null; this.piles = []; this.bodySeen = null; this.goal = null; this.path = []; this.queue = []; this.greeted = {}; this.myRooms = []; this.visible = [];
    this.odd = {}; this.checkAt = this.sweep = 0; this.pauseUntil = this.h.playAt + R() * 1.8; this.planSab = this.h.playAt + 18 + R() * 25; this.coverUntil = 0; this.mine.clear(); this.settled.clear(); this.alibi = null; this.frame = ''; this.shutFor = ''; this.doubted = {}; this.ventWait = 0;
  }
  /** Smoke in the eyes: lose track of everyone until it clears. */
  blinded() { this.sweep = this.h.t + this.h.settings.blind + 9; this.goal = null; this.path = []; this.visible = []; this.pauseUntil = this.h.t + this.h.settings.blind; }
  private smokeAt = 0;
  /** Prop Hunt: somewhere close enough to reach before the smoke clears, out of the hunter's sight, best beside other furniture. */
  private hideout(foe: P): V2 | null {
    const h = this.h, w = h.world, me = this.me, far = h.speedOf(me) * h.settings.blind * 0.9; let best: V2 | null = null, top = -1e9;
    for (let i = 0; i < 22; i++) {
      const a = R() * 6.283, d = far * (0.45 + R() * 0.55), [x, y] = w.nearFree(me.x + Math.cos(a) * d, me.y + Math.sin(a) * d, w.navAt(h.gt)); if (dist(x, y, me.x, me.y) > far) continue;
      const p = w.path(me.x, me.y, x, y, h.gt); if (!p) continue; let len = 0, px = me.x, py = me.y; for (const q of p) { len += dist(px, py, q[0], q[1]); px = q[0]; py = q[1]; } if (len > far) continue;
      const v = (w.los(foe.x, foe.y, x, y, h.gt, h.doorList()) ? 0 : 6) + dist(x, y, foe.x, foe.y) * 0.5 + (h.map.props.some((q) => dist(q.x, q.y, x, y) < 2.4) ? 2 : 0) + R() * 2; if (v > top) { top = v; best = [x, y]; }
    }
    return best;
  }
  private odd: Record<string, [number, number]> = {}; private checkAt = 0; private sweep = 0;
  /** Prop Hunt: a hunter looks the furniture over. The longer a piece stays in view the more it seems wrong, until they walk up to it. Sometimes it really is furniture. */
  private sniff() {
    const h = this.h, me = this.me, t = h.t, idle = this.goal?.k !== 'hunt' && t > this.checkAt && t > me.kc - 3; if (t < h.playAt + h.settings.hideTime) return;
    for (const p of h.alive()) if (p.role === 'toy' && !p.moving && p.vent < 0) {
      const d = dist(p.x, p.y, me.x, me.y); if (d > 9 || !h.sees(me, p.x, p.y)) continue; const o = (this.odd[p.id] ||= [0, 0.8 + R() * 5]); o[0] += 0.26 * (1.35 - d / 9) * (0.65 + 0.35 * this.skill * this.persona.sharp) * (t < this.sweep ? 2.6 : 1); // whoever threw that smoke cannot have gone far
      if (idle && o[0] > o[1]) { this.odd[p.id] = [0, 3 + R() * 7]; this.checkAt = t + 1.2; this.go({ k: 'wander', x: p.x, y: p.y, stay: 0.4 }, ...this.stand(p.x, p.y)); return; }
    }
    if (idle && R() < 0.02) { const q = h.map.props.filter((o) => dist(o.x, o.y, me.x, me.y) < 7 && h.sees(me, o.x, o.y)); if (q.length) { const o = pick(q); this.checkAt = t + 4; this.go({ k: 'wander', x: o.x, y: o.y, stay: 0.3 + R() * 0.5 }, ...this.stand(o.x, o.y)); } }
  }
  converted() { this.goal = null; this.path = []; this.pauseUntil = this.h.t + 2.6; }
  private mate(id: string) { return this.me.role === 'fake' && this.h.players.get(id)?.role === 'fake'; }
  private blame(id: string, w: number, kind: string, room?: string) {
    if (!(id in this.sus)) return;
    this.sus[id] = clamp(this.sus[id] + w, -7, 8);
    if (w > 0 && !['told', 'pushed', 'none'].includes(kind)) this.grounds[id] = (this.grounds[id] || 0) + w;
    const old = this.why[id]; if (w > 0 && (!old || w >= old.w)) this.why[id] = { w, kind, room };
  }
  private room(x = this.me.x, y = this.me.y) { return this.h.world.place(x, y); }

  // ---------- the clock ----------
  update(dt: number) {
    const h = this.h, me = this.me, t = h.t;
    if (h.phase === 'lobby') return this.lobby(dt);
    if (h.phase === 'meeting') { if (me.alive && me.playing) this.talk(); return; }
    if (h.phase !== 'play' || !me.playing) return;
    if (t >= this.lookAt) { this.lookAt = t + 0.22 + R() * 0.08; if (me.alive) this.look(); }
    if (me.downUntil > t) { me.moving = false; return; }
    if(h.arena.watch?.botPause(me)){me.moving=false;return;}
    if (h.arena.stuck(me)) { me.moving = false; this.goal = null; this.path = []; [me.x, me.y] = h.world.move(me.x, me.y, 0, 0, h.gt, h.doorList()); return; }
    if (h.settings.mode !== 'classic') this.thinkChase(); else if (!me.alive) this.thinkGhost(); else if (me.role === 'fake') this.thinkFake(); else this.thinkToy();
    this.act(dt);
  }

  // ---------- seeing ----------
  private noticed: Record<string, number> = {}; private stare = 0; private itch = ''; private itchAt = 0; private aloneAt = 0; private hunch = 0; private tailed: Record<string, number> = {};
  /** How I feel about people from earlier rounds in this lobby. It fades. */
  private bond: Record<string, number> = {};
  /** Eyes on a task or the cameras, not on the room. */
  private busy() { const g = this.goal; return !!this.arrive && !!g && ((g.k === 'task' && !g.fake) || g.k === 'cams' || g.k === 'fix'); }
  /** Whether something this far away catches my eye in this instant. */
  private spots(x: number, y: number, still = false) {
    const h = this.h, me = this.me, d = dist(x, y, me.x, me.y), keen = 0.55 + 0.45 * this.persona.sharp * this.skill; let p = d < 2.5 ? 1 : d < 6 ? 0.8 : 0.55;
    if (still && d > 2.5) p *= d < 5 ? 0.16 : 0.05; // it is movement that gives people away
    if (this.busy()) p *= d < 2.5 ? 0.5 : 0.22; if (h.settings.camera === 'first' && d > 1.5) { const o = Math.atan2(y - me.y, x - me.x) - me.a; if (Math.abs(Math.atan2(Math.sin(o), Math.cos(o))) > 1.15) p *= 0.06; } // nobody has eyes in the back of their head
    return R() < p * keen;
  }
  private look() {
    const h = this.h, me = this.me, t = h.t; if (me.vent >= 0) { this.visible = []; return; }
    this.visible = h.alive().filter((p) => p !== me && p.vent < 0 && !(h.settings.mode==='prop'&&p.role==='toy'&&!p.moving&&dist(me.x,me.y,p.x,p.y)>1.7) && h.sees(me, p.x, p.y) && (this.noticed[p.id] > t || this.spots(p.x, p.y, h.settings.mode !== 'classic' && me.role === 'fake' && !p.moving)));
    for (const p of this.visible) this.noticed[p.id] = t + (this.busy() ? 0.5 : 1.4);
    if (h.settings.mode === 'prop' && me.role === 'fake') this.sniff();
    const here = this.room(), last = this.myRooms[this.myRooms.length - 1];
    if (!last || last.room !== here) { this.myRooms.push({ room: here, t }); if (this.myRooms.length > 12) this.myRooms.shift(); }
    for (const p of this.visible) {
      const s = { x: p.x, y: p.y, room: this.room(p.x, p.y), t }; this.seen[p.id] = s;
      if (dist(p.x, p.y, me.x, me.y) < 9) { const a = this.along[p.id]; if (a && t - a.to < 5) a.to = t; else this.along[p.id] = { from: t, to: t }; }
      const tr = (this.trail[p.id] ||= []); const l = tr[tr.length - 1]; if (!l || l.room !== s.room || t - l.t > 4) { tr.push(s); if (tr.length > 14) tr.shift(); }
      this.near[p.id] = this.visible.filter((q) => q !== p && dist(q.x, q.y, p.x, p.y) < 4.5).map((q) => q.id);
      if (me.role !== 'toy' || h.settings.mode !== 'classic') continue;
      // time spent alone with someone who could have struck, but did not
      if (this.visible.length === 1 && dist(p.x, p.y, me.x, me.y) < 3 && t > h.playAt + h.settings.killCd) this.blame(p.id, -0.012, 'none');
      // does their task work move the bar?
      const st = h.map.stations.find((q) => dist(q.x, q.y, p.x, p.y) < 2.1), a = this.atSt[p.id];
      if (st && !p.moving) { if (!a || a.st !== st.id) this.atSt[p.id] = { st: st.id, t }; }
      else if (a) {
        const spent = t - a.t; delete this.atSt[p.id];
        if (spent > 2.5 && h.settings.taskBar === 'always') {
          if (Math.abs(h.lastBar - t) < 1.4) this.blame(p.id, -1.1 * this.persona.sharp, 'none');
          else if (R() < this.persona.sharp * this.skill) this.blame(p.id, 0.35, 'fake', s.room);
        }
      }
      if (p.inspect && t - p.inspect > 1.5 && !this.inspected.has(p.id)) { this.inspected.add(p.id); this.sus[p.id] = -7; }
      // being shadowed
      const d = dist(p.x, p.y, me.x, me.y);
      this.shadow[p.id] = clamp((this.shadow[p.id] || 0) + (d < 4 && p.moving && me.moving ? 0.25 : -0.12), 0, 12);
      if (this.shadow[p.id] > 5 && t > this.stare && this.goal && !this.bodySeen && !h.sab?.end) { this.stare = t + 14 + R() * 12; if (R() < 0.6) { this.pauseUntil = t + 0.4 + R() * 0.8; this.face = Math.atan2(p.y - me.y, p.x - me.x); } } // stop and look at whoever is behind me
      if (this.shadow[p.id] > 9) { this.shadow[p.id] = 0; this.blame(p.id, 0.45, 'follow', s.room); }
      // a friendly hello
      if (this.persona.social > 0.45 && d < 4.5 && !(this.greeted[p.id] > t - 70) && !me.moving && R() < 0.05 && (this.sus[p.id] ?? 0) < 0.5) { this.greeted[p.id] = t; h.emote(me, 0); this.face = Math.atan2(p.y - me.y, p.x - me.x); }
    }
    if (h.settings.mode === 'classic' && !this.bodySeen && me.role === 'toy') for (const b of h.bodies) if (h.sees(me, b.x, b.y) && this.spots(b.x, b.y)) { this.bodySeen = b; this.bodyAt = t + 0.35 + R() * 0.9 * (1.4 - this.persona.sharp); this.foundBody(b); break; }
  }
  private foundBody(b: Body) {
    const t = this.h.t; this.dead.add(b.pid);
    if (R() < 0.6) this.h.emote(this.me, 3);
    if (this.me.role === 'fake') return;
    for (const id in this.sus) {
      const s = this.seen[id]; if (!s || id === b.pid || this.piles.some((p) => p.victim === b.pid && p.who.includes(id))) continue; // already weighed when I saw it
      const ago = t - s.t, d = dist(s.x, s.y, b.x, b.y), room = this.room(b.x, b.y);
      if (ago < 12 && d < 5) this.blame(id, 1.5 * (1 - ago / 18), 'near', room);
      else if (ago < 6 && d > 14) this.blame(id, -0.7, 'none');
      const v = this.trail[b.pid]?.slice(-1)[0];
      if (v && t - v.t < 45 && this.near[b.pid]?.includes(id)) this.blame(id, 0.9 * (1 - (t - v.t) / 60), 'victim', v.room);
    }
  }
  witness(kind: 'kill' | 'vent', who: string, x: number, y: number) {
    if (this.me.role === 'fake') return; if (this.busy() && dist(x, y, this.me.x, this.me.y) > 2.2 && R() < 0.5) return; // looking at the task, not at them
    if (R() > 0.55 + 0.45 * this.persona.sharp * this.skill) { this.blame(who, 1.2, 'near', this.room(x, y)); return; }
    this.proof = { who, what: kind, room: this.room(x, y) }; this.sus[who] = 8; this.why[who] = { w: 9, kind, room: this.proof.room };
    this.h.emote(this.me, 6); this.goal = null; this.thinkAt = 0; this.pauseUntil = this.h.t + 0.25 + R() * 0.4;
  }
  /** Somebody in a pile did it. Everyone in it looks equally guilty, apart from toys I have already proved real. */
  unsure(all: string[], victim: string, x: number, y: number) {
    if (this.me.role === 'fake' || (this.busy() && dist(x, y, this.me.x, this.me.y) > 2.2 && R() < 0.5)) return;
    const who = all.filter((id) => !this.inspected.has(id)); if (who.length < 2) { if (who[0]) this.witness('kill', who[0], x, y); return; }
    const room = this.room(x, y), w = who.length === 2 ? 1.3 : who.length === 3 ? 0.75 : 0.4; for (const id of who) this.blame(id, w, 'pile', room); for (const id in this.sus) if (!all.includes(id) && id !== victim) this.blame(id, -1.1, 'none'); // whoever was somewhere else did not do this one
    this.piles.push({ who, all: dist(this.me.x, this.me.y, x, y) < 1.8 ? [...all, this.me.id] : all, victim, room, w });
    this.h.emote(this.me, 3); this.goal = null; this.thinkAt = 0; this.pauseUntil = this.h.t + 0.25 + R() * 0.4;
  }
  /** One name fewer in a pile. If a single toy is left, it has to be that one. */
  private clear(id: string) { for (const p of this.piles) if (p.who.includes(id)) { p.who = p.who.filter((v) => v !== id); if (p.who.length === 1) this.blame(p.who[0], 3, 'pile', p.room); } }
  /** In a pile with somebody just as likely, and nothing else to tell them apart. */
  private muddy(id: string) { return this.piles.some((p) => p.who.length > 1 && p.who.includes(id) && p.who.some((v) => v !== id && !this.dead.has(v) && (this.sus[id] ?? 0) - (this.sus[v] ?? 0) < 0.9)); }
  private heaped(id: string) { return this.piles.some((p) => p.who.includes(id)); }
  onEmote(p: P, e: number) {
    if (this.h.phase === 'lobby' ? R() < 0.25 : this.visible.includes(p) && R() < 0.3 * this.persona.social && e === 0) { this.face = Math.atan2(p.y - this.me.y, p.x - this.me.x); this.h.onMessage(this.me.id, { k: 'emote', e: e === 0 ? 0 : 5 }); }
  }
  onSabotage(kind: SabKind) {
    if (this.me.role === 'fake' && R() < 0.5) return;
    if (this.goal && (this.goal.k === 'report' || this.goal.k === 'button' || this.goal.k === 'fix')) return;
    if (R() < 0.35) this.h.emote(this.me, kind === 'lights' ? 4 : 3);
    this.thinkAt = Math.min(this.thinkAt, this.h.t + 0.4 + R() * 1.6); this.sabRoll = R();
  }
  private sabRoll = 0;

  // ---------- deciding ----------
  /** A cannon, slide or mirror just carried this bot somewhere else. */
  landed(x: number, y: number) {
    const i = this.path.findIndex((p) => dist(p[0], p[1], x, y) < 0.05), end = this.path[this.path.length - 1];
    if (i >= 0) this.path = this.path.slice(i + 1); else if (end) this.path = this.h.world.path(this.me.x, this.me.y, end[0], end[1], this.h.gt) || [];
    this.stuckAt = this.h.t; this.lastX = this.me.x; this.lastY = this.me.y;
  }
  private go(g: Goal, x: number, y: number): boolean {
    const w = this.h.world, me = this.me, calm = g.k === 'task' || g.k === 'wander' || g.k === 'cams'; let p = me.alive ? w.trip(me.x, me.y, x, y, this.h.gt) : w.path(me.x, me.y, x, y, this.h.gt); if (!p) return false;
    if (calm && me.alive && R() < 0.3) { const L = pathLen(me.x, me.y, p); if (L > 18) { // people do not always know the quickest way
      const [vx, vy] = w.center(pick(w.def.rooms).id), a = dist(vx, vy, me.x, me.y) + dist(vx, vy, x, y) < L * 1.2 ? w.path(me.x, me.y, vx, vy, this.h.gt) : null, b = a && w.path(vx, vy, x, y, this.h.gt); if (a && b && pathLen(me.x, me.y, a) + pathLen(vx, vy, b) < L * 1.4) p = [...a, ...b]; } }
    if (me.alive) p = this.gait.shape(me.x, me.y, p, w, this.h.gt);
    if (g.k !== 'ride') this.h.dropSeat(this.me);
    this.goal = g; this.path = p; this.arrive = 0; this.repathAt = this.h.t + 4; this.stuckAt = this.h.t; return true;
  }
  private cellAt = 0;
  private stand(x: number, y: number): V2 { const q = this.h.world.nearFree(x + (R() - 0.5) * 0.8, y + (R() - 0.5) * 0.8, this.h.world.navAt(this.h.gt)); return q; }
  private commonSense(): boolean {
    const h = this.h, me = this.me, t = h.t;
    if (this.bodySeen && t >= this.bodyAt && this.goal?.k !== 'report') { if (me.role === 'toy') { if (this.go({ k: 'report', body: this.bodySeen }, this.bodySeen.x, this.bodySeen.y)) return true; } }
    if (me.role === 'toy' && this.proof && !this.bodySeen && this.goal?.k !== 'button' && me.meetingsLeft > 0 && !(h.sab?.end)) { const b = h.map.button; if (this.go({ k: 'button' }, b.x, b.y + 2)) return true; }
    const s = h.sab;
    if (s && this.goal?.k !== 'fix' && this.goal?.k !== 'report' && t >= this.thinkAt) {
      const eager = s.end ? 1 : s.kind === 'lights' ? 0.62 : 0.4;
      if ((me.role === 'toy' && this.sabRoll < eager) || (me.role === 'fake' && this.sabRoll < 0.25)) {
        const pts = s.kind === 'hold' ? h.map.fix.hold : s.kind === 'purge' ? h.map.fix.purge : [h.fixPoint(s.kind, 0)];
        const ord = pts.map((p, i) => ({ i, p, d: pathLen(me.x, me.y, h.world.path(me.x, me.y, p.x, p.y, h.gt) || [[p.x, p.y], [p.x + 60, p.y]]) })).filter((o) => !(s.done?.[o.i]));
        ord.sort((a, b) => a.d - b.d + (R() - 0.5) * 6);
        let c = ord[0]; if (ord[1] && s.held?.[c.i]) c = ord[1];
        if (c && (s.end || c.d < 45 || R() < 0.4)) { const [x, y] = this.stand(c.p.x, c.p.y); if (this.go({ k: 'fix', i: c.i, x: c.p.x, y: c.p.y }, x, y)) return true; }
        this.sabRoll = 1;
      }
    }
    return false;
  }
  private thinkToy() {
    const h = this.h, me = this.me, t = h.t;
    if (t < this.pauseUntil) return;
    if (this.commonSense()) return;
    if (t < this.thinkAt) return; this.thinkAt = t + 0.5;
    const g = this.goal, danger = this.visible.filter((p) => (this.sus[p.id] ?? 0) > 1.4 - this.persona.brave * 0.5);
    if (danger.length && this.visible.length === danger.length && g?.k !== 'flee' && g?.k !== 'report' && g?.k !== 'button' && !(h.sab?.end)) {
      const d = danger[0]; if (dist(d.x, d.y, me.x, me.y) < 6.5) {
        const safe = Object.entries(this.seen).filter(([id, s]) => (this.sus[id] ?? 0) < 0 && t - s.t < 40 && dist(s.x, s.y, d.x, d.y) > 9).sort((a, b) => b[1].t - a[1].t)[0];
        const c = safe ? ([safe[1].x, safe[1].y] as V2) : this.awayFrom(d.x, d.y); if (this.go({ k: 'flee', x: c[0], y: c[1] }, c[0], c[1])) return;
      }
    }
    if (this.uneasy()) return;
    if (this.goal) return;
    this.choose();
  }
  /** What suspecting somebody does to the way I play: slip away from them, keep an eye on them, or call everyone together. */
  private uneasy(): boolean {
    const h = this.h, me = this.me, t = h.t, P = this.persona, g = this.goal; if (h.settings.mode !== 'classic' || h.sab?.end || (g && g.k !== 'task' && g.k !== 'wander' && g.k !== 'follow')) return false;
    const [one] = this.visible, alone = this.visible.length === 1 && dist(one.x, one.y, me.x, me.y) < 6 ? one : null, v = alone ? this.sus[alone.id] ?? 0 : -9; if (!alone) this.aloneAt = t;
    if (alone && this.dead.size && v > 0.15 - (1 - P.brave) * 1.1 && t - this.aloneAt > 1.5 + P.brave * 4 && !(this.tailed[alone.id] > t)) { // not staying in here with that one
      this.tailed[alone.id] = t + 25; this.aloneAt = t; if (R() < 0.75) { const pal = Object.entries(this.seen).filter(([id, s]) => id !== alone.id && !this.dead.has(id) && (this.sus[id] ?? 0) < -0.8 && t - s.t < 40).sort((a, b) => b[1].t - a[1].t)[0], c: V2 = pal ? [pal[1].x, pal[1].y] : this.awayFrom(alone.x, alone.y); return this.go({ k: 'wander', x: c[0], y: c[1], stay: 0.3 + R() }, ...this.stand(c[0], c[1])); }
    }
    if (g?.k !== 'follow' && P.brave > 0.45 && P.sharp > 0.55) for (const p of this.visible) if ((this.sus[p.id] ?? 0) > 0.1 && (this.grounds[p.id] || 0) > 0.3 && !(this.tailed[p.id] > t) && this.visible.length > 1) { this.tailed[p.id] = t + 45; if (R() < 0.6) { this.goal = { k: 'follow', who: p.id, until: t + 9 + R() * 12, gap: 4.2 }; this.path = []; return true; } } // see what they get up to, from a distance
    if (!this.hunch && me.meetingsLeft > 0 && this.dead.size && P.brave > 0.5) { const [id, s] = this.top(); if (id && s > 2.2 && (this.grounds[id] || 0) > 1.4 && !this.muddy(id)) { this.hunch = t; if (R() < 0.4) { const b = h.map.button; return this.go({ k: 'button' }, b.x, b.y + 2); } } }
    return false;
  }
  private awayFrom(x: number, y: number): V2 {
    const w = this.h.world, me = this.me; let best = -1e9, out: V2 = [me.x, me.y];
    for (const r of w.def.rooms) { const c = w.center(r.id), q = dist(c[0], c[1], x, y) - dist(c[0], c[1], me.x, me.y) * 0.8 + R() * 6; if (q > best) { best = q; out = c; } }
    return out;
  }
  private choose() {
    const h = this.h, me = this.me, t = h.t, todo = me.tasks.filter((k) => !k.done), roll = R();
    const pals = this.visible.filter((p) => (this.sus[p.id] ?? 0) < -0.8);
    if (h.map.train && !h.sab && this.persona.goofy > 0.4 && roll < 0.12 && h.world.trainHead(h.gt).stopped) {
      for (let s = 0; s < h.world.seatCount(); s++) { const q = h.world.seatPos(s, h.gt); if (dist(q.x, q.y, me.x, me.y) < 3.8 && h.ride(me, s)) { this.goal = { k: 'ride', until: t + 9 + R() * 14 }; this.path = []; return; } }
    }
    if (pals.length && roll < 0.16 * this.persona.social + (this.dead.size ? 0.2 * (1 - this.persona.brave) : 0) + (todo.length ? 0 : 0.25)) { this.goal = { k: 'follow', who: pick(pals).id, until: t + 8 + R() * 14 }; this.path = []; return; }
    if (roll > 0.94 - 0.1 * (1 - this.persona.social) - (this.dead.size ? 0.05 * this.persona.sharp : 0) || (!todo.length && roll > 0.7)) {
      const c = h.map.camDesk, [x, y] = this.stand(c.x, c.y); if (this.go({ k: 'cams', x: c.x, y: c.y, stay: 6 + R() * 9 }, x, y)) return;
    }
    if (todo.length && roll < 0.88) {
      const opts = todo.map((k) => { const st = h.station(h.steps(k.id)[k.step]); return { k, st, d: dist(st.x, st.y, me.x, me.y) * (0.7 + R() * 0.7) + (this.crowdAt(st.x, st.y) ? -4 - 5 * this.persona.social : 0) }; }).sort((a, b) => a.d - b.d);
      const o = opts[0], [x, y] = this.stand(o.st.x, o.st.y);
      if (this.go({ k: 'task', id: o.k.id, st: o.st.id, x: o.st.x, y: o.st.y, stay: TASK_TIME[o.st.game] * (1.25 - 0.3 * this.skill + R() * 0.5), fake: false }, x, y)) return;
    }
    this.wander();
  }
  private crowdAt(x: number, y: number) { return Object.values(this.seen).some((s) => this.h.t - s.t < 15 && dist(s.x, s.y, x, y) < 5); }
  private wander() {
    const w = this.h.world, rooms = w.def.rooms.filter((r) => !r.hall), c = w.center(pick(rooms).id), [x, y] = w.nearFree(c[0] + (R() - 0.5) * 6, c[1] + (R() - 0.5) * 5, w.navAt(this.h.gt));
    this.go({ k: 'wander', x, y, stay: R() * 3 }, x, y);
  }
  private thinkGhost() {
    if (this.h.t < this.thinkAt || this.goal) return; this.thinkAt = this.h.t + 0.5;
    const me = this.me, todo = me.role === 'toy' ? me.tasks.filter((k) => !k.done) : [];
    if (todo.length) { const k = todo[0], st = this.h.station(this.h.steps(k.id)[k.step]); this.path = [[st.x + (R() - 0.5), st.y + (R() - 0.5)]]; this.arrive = 0; this.goal = { k: 'task', id: k.id, st: st.id, x: st.x, y: st.y, stay: TASK_TIME[st.game] * 1.5, fake: false }; }
    else { const c = this.h.world.center(pick(this.h.map.rooms).id); this.path = [c]; this.arrive = 0; this.goal = { k: 'wander', x: c[0], y: c[1], stay: 1 + R() * 3 }; }
  }

  // ---------- being the counterfeit ----------
  /** Bodies I made, and bodies I have already made up my mind about. */
  private mine = new Set<string>(); private settled = new Set<string>(); private shutFor = '';
  /** The last place a real toy could have seen me, which is the only story worth telling. */
  private alibi: { room: string; t: number; who: string } | null = null;
  private strangers() { return this.visible.filter((p) => !this.mate(p.id)); }
  /** How likely is it that breaking v right now gets me caught? Uses only what I can see and remember. */
  private witnessRisk(v: P) {
    let risk = 0; const h = this.h, t = h.t, dark = h.sab?.kind === 'lights', doors = h.doorList();
    const pile = this.visible.filter((p) => p !== v && dist(p.x, p.y, v.x, v.y) < 1.4); // in a crowd nobody can tell whose hand it was
    for (const p of this.strangers()) if (p !== v) { const d = dist(p.x, p.y, v.x, v.y), cover = pile.filter((q) => q !== p).length; risk += h.world.los(p.x, p.y, v.x, v.y, h.gt, doors) ? (dark && d > 3.4 ? 0.2 : 1 / (1 + cover)) : 0.4; }
    for (const id in this.seen) { // somebody who just left may walk back in, and remembers who I was with
      const s = this.seen[id], ago = t - s.t; if (id === v.id || this.mate(id) || this.dead.has(id) || ago > 11 || this.visible.some((p) => p.id === id)) continue;
      if (dist(s.x, s.y, v.x, v.y) < 13) risk += 0.5 * (1 - ago / 12);
    }
    if (h.active.some((p) => p.cams) && h.map.cams.some((c) => dist(c.x, c.y, v.x, v.y) < 11 && h.world.los(c.x, c.y, v.x, v.y, h.gt))) risk += 0.9; // the little red light is on
    return risk;
  }
  /** Fingers take a moment, and the first time in reach is not always the moment they press. */
  private nerve(id: string, wait: number) { const t = this.h.t; if (this.itch !== id || t > this.itchAt + 1.5) { this.itch = id; this.itchAt = t + wait; } return t >= this.itchAt; }
  /** The nearest mouse hole I could reach quickly. */
  private wayOut(r = 9) { const h = this.h, me = this.me; return h.map.vents.filter((q) => !q.box).map((q) => ({ q, d: dist(q.x, q.y, me.x, me.y) })).filter((o) => o.d < r && h.world.los(me.x, me.y, o.q.x, o.q.y, h.gt, h.doorList())).sort((a, b) => a.d - b.d)[0]?.q; }
  private thinkFake() {
    const h = this.h, me = this.me, t = h.t;
    if (me.vent >= 0) { if (t >= this.ventAt) this.leaveVent(); return; }
    const others = this.strangers(); if (others.length) { const w = others[0]; this.alibi = { room: this.room(), t, who: w.id }; }
    if (t < this.pauseUntil) return;
    const prey = this.visible.filter((p) => p.alive&&h.enemy(me,p)), toys = h.alive().filter((p) => p.role === 'toy').length, fakes = h.alive().length - toys;
    const ready = t >= me.kc + (h.settings.fakes > 1 && h.settings.mode === 'classic' ? 4 + this.persona.sharp * 12 : 0), winning = toys - 1 <= fakes; // with a partner about, each one waits a little longer so two breaks do not land at once
    if (ready && prey.length) {
      // proven toys are worth more broken, and a toy the table already doubts is worth more alive
      const o = prey.map((v) => { const risk = this.witnessRisk(v); return { v, d: dist(v.x, v.y, me.x, me.y), risk, s: risk * 7 + dist(v.x, v.y, me.x, me.y) - (this.inspected.has(v.id) ? 3 : 0) + (this.doubted[v.id] || 0) * 1.5 }; }).sort((a, b) => a.s - b.s)[0];
      const exit = this.wayOut(), nerve = winning ? 9 : 0.14 + this.persona.brave * 0.2 + (1 - this.skill) * 0.7 + (exit ? 0.1 : 0) + Math.min(0.45, Math.max(0, t - me.kc - 12) / 110);
      if (o.risk <= nerve) {
        const r = h.world.roomAt(me.x, me.y); // shut the doors first, if there is another way out
        if (exit && r && !r.hall && !winning && o.d < 6 && this.shutFor !== o.v.id && h.world.roomAt(o.v.x, o.v.y) === r && !h.sab?.end) { this.shutFor = o.v.id; if (R() < 0.45 * this.skill) h.closeDoor(r.id); }
        if (o.d < h.settings.killRange && this.nerve(o.v.id, 0.1 + R() * 0.55 * (1.3 - this.persona.brave)) && h.kill(me, o.v.id)) { this.afterKill(o.v); return; }
        if (o.d < 9 && (this.goal?.k !== 'hunt' || this.goal.who !== o.v.id)) { this.goal = { k: 'hunt', who: o.v.id, until: t + 7 }; this.path = []; }
      } else if (this.goal?.k === 'hunt') { this.goal = null; this.pauseUntil = t + 0.3 + R() * 0.5; }
    }
    if (t >= this.planSab && !h.sab && t >= h.sabCd) { this.planSab = t + 25 + R() * 35; const k = this.pickSab(ready); if (k) h.sabotage(me, k); }
    if (this.commonSense()) return;
    if (t < this.thinkAt) return; this.thinkAt = t + 0.4;
    // a body nearby. Decide once: slip away, or, now and then, be the one who found it
    const b = h.bodies.find((q) => dist(q.x, q.y, me.x, me.y) < 9 && h.sees(me, q.x, q.y));
    if (b && !this.settled.has(b.pid) && this.goal?.k !== 'vent') {
      const caught = others.length > 0; if (caught || !this.mine.has(b.pid)) this.settled.add(b.pid);
      if (caught && R() < (this.mine.has(b.pid) ? 0.08 : 0.3)) { this.go({ k: 'report', body: b }, b.x, b.y); return; }
      if (this.goal?.k !== 'flee') { this.blendIn(b.x, b.y); return; }
    }
    if (this.goal) return;
    if (ready || t > me.kc - 7) {
      const lone = Object.entries(this.seen).filter(([id, s]) => !this.mate(id) && !this.dead.has(id) && t - s.t < 30 && !(this.near[id] || []).some((q) => !this.mate(q))).sort((a, b) => b[1].t - a[1].t)[0];
      if (lone && R() < 0.75 * this.skill && this.go({ k: 'wander', x: lone[1].x, y: lone[1].y, stay: 0.4 + R() }, ...this.stand(lone[1].x, lone[1].y))) return;
      const hole = this.wayOut(7); if (hole && !others.length && !this.recent(8, 14) && R() < 0.22 * this.skill && this.go({ k: 'vent', id: hole.id }, hole.x, hole.y)) return; // nobody about: take the short cut
    }
    if (R() < 0.8) { this.pretend(); return; }
    this.wander();
  }
  private recent(age: number, r: number) { const t = this.h.t, me = this.me; return Object.entries(this.seen).some(([id, s]) => !this.mate(id) && !this.dead.has(id) && t - s.t < age && dist(s.x, s.y, me.x, me.y) < r); }
  /** Stand at a task like everyone else, usually one close by or near company. */
  private pretend(): boolean {
    const h = this.h, me = this.me, o = h.map.stations.filter((s) => s.game !== 'inspect').map((st) => ({ st, d: dist(st.x, st.y, me.x, me.y) * (0.6 + R() * 0.9) - (this.crowdAt(st.x, st.y) ? 5 : 0) + (dist(st.x, st.y, me.x, me.y) < 3 ? 14 : 0) })).sort((a, b) => a.d - b.d)[0]; if (!o) return false;
    const [x, y] = this.stand(o.st.x, o.st.y); return this.go({ k: 'task', id: '', st: o.st.id, x: o.st.x, y: o.st.y, stay: TASK_TIME[o.st.game] * (0.75 + this.skill * 0.45 + R() * 0.4), fake: true }, x, y);
  }
  /** Get away from (x, y), ideally to where people will see me being harmless. */
  private blendIn(x: number, y: number) {
    const h = this.h, me = this.me, t = h.t, spots = h.map.stations.filter((s) => s.game !== 'inspect' && dist(s.x, s.y, x, y) > 13).map((st) => { const w = Object.entries(this.seen).filter(([id, s]) => !this.mate(id) && !this.dead.has(id) && t - s.t < 45 && dist(s.x, s.y, st.x, st.y) < 8).length; return { st, v: Math.min(w, 2) * 9 - dist(st.x, st.y, me.x, me.y) * 0.45 + R() * 6 }; }).sort((a, b) => b.v - a.v);
    const c = spots.length ? this.stand(spots[0].st.x, spots[0].st.y) : this.awayFrom(x, y); this.go({ k: 'flee', x: c[0], y: c[1] }, c[0], c[1]); this.coverUntil = t + 15;
  }
  /** Each sabotage has a job: darkness to strike, a far-off alarm to empty the room with the body, or a panic when the toys are about to win. */
  private pickSab(ready: boolean): SabKind | null {
    const h = this.h, f = h.map.fix, body = h.bodies.find((b) => this.mine.has(b.pid)), done = h.settings.taskBar === 'never' ? 0 : h.barShown, all: SabKind[] = ['lights', 'radio', 'hold', 'purge'];
    if (done > 0.78) return R() < 0.5 ? 'hold' : 'purge';
    if (body) { const far = (k: SabKind) => { const p = k === 'hold' ? f.hold[0] : k === 'purge' ? f.purge[0] : k === 'lights' ? f.lights : f.radio; return dist(p.x, p.y, body.x, body.y); }; return all.sort((a, b) => far(b) - far(a) + (R() - 0.5) * 8)[0]; }
    if (ready) return R() < 0.55 ? 'lights' : pick(all); return R() < 0.6 ? pick(all) : null;
  }
  private afterKill(v: P) {
    const h = this.h, me = this.me, t = h.t; this.dead.add(v.id); this.mine.add(v.id); this.bodySeen = null; this.goal = null; this.thinkAt = t + 0.5;
    const eyes = this.strangers().filter((p) => p !== v && h.world.los(p.x, p.y, v.x, v.y, h.gt, h.doorList()));
    if (eyes.length === 1 && R() < 0.3 * this.persona.brave) { const b = h.bodies.find((q) => q.pid === v.id); if (b) { this.settled.add(v.id); this.frame = eyes[0].id; this.goal = { k: 'report', body: b }; this.path = []; this.pauseUntil = t + 0.4 + R() * 0.6; return; } } // one witness: get the story in first
    const hole = this.wayOut();
    if (hole && !eyes.length && R() < 0.35 + 0.5 * this.skill && this.go({ k: 'vent', id: hole.id }, hole.x, hole.y)) { /* gone */ } else this.blendIn(me.x, me.y);
    if (R() < 0.45 * this.skill) this.planSab = Math.min(this.planSab, t + 3 + R() * 6);
  }
  private frame = ''; private doubted: Record<string, number> = {};
  private leaveVent() {
    const h = this.h, me = this.me, v = h.map.vents[me.vent], t = h.t;
    const opts = [v.id, ...v.links].map((id) => { const q = h.map.vents[id]; return { id, crowd: Object.values(this.seen).filter((s) => t - s.t < 20 && dist(s.x, s.y, q.x, q.y) < 9).length + h.bodies.filter((b) => this.mine.has(b.pid) && dist(b.x, b.y, q.x, q.y) < 10).length * 3 + R() * 0.5 }; }).sort((a, b) => a.crowd - b.crowd);
    if (opts[0].id !== me.vent && h.useVent(me, opts[0].id)) { this.ventAt = t + 0.8 + R() * 1.6; return; }
    if (h.alive().some((p) => p !== me && p.role === 'toy' && dist(p.x, p.y, me.x, me.y) < 11 && h.sees(p, me.x, me.y)) && (this.ventWait += 1) < 12) { this.ventAt = t + 0.7; return; } // listen before climbing out
    this.ventWait = 0; h.onMessage(me.id, { k: 'unvent' }); this.goal = null; this.pauseUntil = t + 0.2; this.thinkAt = t + 0.3;
  }
  private ventWait = 0;

  // ---------- hide and seek, and recall ----------
  /** Somewhere to run to or hide in: out of the hunters' sight, away from where they were last, and not past them. */
  private refuge(foes: { x: number; y: number }[], far: number): V2 | null {
    const h = this.h, w = h.world, me = this.me, nav = w.navAt(h.gt), near = h.map.rooms.map((r) => w.center(r.id)).filter((c) => dist(c[0], c[1], me.x, me.y) < far); let best: V2 | null = null, top = -1e9;
    for (let i = 0; i < 9 && near.length; i++) {
      const c = pick(near), [x, y] = w.nearFree(c[0] + (R() - 0.5) * 11, c[1] + (R() - 0.5) * 9, nav), p = w.path(me.x, me.y, x, y, h.gt); if (!p) continue;
      let v = R() * 5 - pathLen(me.x, me.y, p) * 0.12, px = me.x, py = me.y; const wall = [0, 1.57, 3.14, 4.71].filter((a) => !w.clear(x, y, x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6, nav)).length; v += wall * 1.6; // corners feel safe
      for (const f of foes) { v += Math.min(24, dist(f.x, f.y, x, y)) * 0.5 + (w.los(f.x, f.y, x, y, h.gt) ? 0 : 7); const d0 = dist(f.x, f.y, me.x, me.y); for (const q of p) { const mx = (px + q[0]) / 2, my = (py + q[1]) / 2; if (Math.min(dist(mx, my, f.x, f.y), dist(q[0], q[1], f.x, f.y)) < Math.min(d0 - 0.5, 4.5)) { v -= 14; break; } px = q[0]; py = q[1]; } }
      if (v > top) { top = v; best = [x, y]; }
    }
    return best;
  }
  private thinkChase() {
    const h = this.h, me = this.me, t = h.t;
    if (!me.alive) return this.thinkGhost();
    if (h.settings.mode === 'midnight' && t > this.cellAt) { // look after the battery
      this.cellAt = t + 2 + R(); const c = h.arena.charge(me), cells = h.arena.state.cells || [], near = cells.map((q) => ({ q, d: dist(q[0], q[1], me.x, me.y) })).sort((a, b) => a.d - b.d)[0];
      if (near && c < 0.35 && near.d < 45 && this.goal?.k !== 'flee' && this.goal?.k !== 'hunt') { this.go({ k: 'wander', x: near.q[0], y: near.q[1], stay: 0.1 }, near.q[0], near.q[1]); return; }
    }
    if (me.role === 'fake') {
      if (t < h.playAt + grace(h.settings.mode,h.settings.hideTime)) { me.moving = false; this.goal = null; return; }
      if (h.arena.blind(me)) { me.moving = false; return; }
      const prey = this.visible.filter((p) => h.enemy(me, p)).sort((a, b) => dist(a.x, a.y, me.x, me.y) - dist(b.x, b.y, me.x, me.y))[0];
      if (prey) { if (dist(prey.x, prey.y, me.x, me.y) < h.settings.killRange && this.nerve(prey.id, (0.06 + R() * 0.24) * (1.6 - this.skill)) && h.kill(me, prey.id)) { this.goal = null; this.pauseUntil = t + 0.7; return; } if (this.goal?.k !== 'hunt' || this.goal.who !== prey.id) { this.goal = { k: 'hunt', who: prey.id, until: t + 6 }; this.path = []; } return; }
      if (this.goal || t < this.pauseUntil) return;
      const last = Object.entries(this.seen).filter(([id, s]) => h.players.get(id)?.alive && h.enemy(me, h.players.get(id)!) && t - s.t < 12 && dist(s.x, s.y, me.x, me.y) > 2).sort((a, b) => b[1].t - a[1].t)[0];
      if (last && this.go({ k: 'wander', x: last[1].x, y: last[1].y, stay: 0.2 }, ...this.stand(last[1].x, last[1].y))) { delete this.seen[last[0]]; return; }
      // clear the rooms in turn: somewhere not looked at lately, and not right across the map
      const been = (x: number, y: number) => { const n = this.room(x, y); for (let i = this.myRooms.length - 1; i >= 0; i--) if (this.myRooms[i].room === n) return t - this.myRooms[i].t; return 90; };
      const st = h.map.stations.map((q) => ({ q, v: Math.min(90, been(q.x, q.y)) * 0.5 - dist(q.x, q.y, me.x, me.y) * 0.55 + R() * 16 })).sort((a, b) => b.v - a.v)[0].q; this.go({ k: 'wander', x: st.x, y: st.y, stay: 0.3 }, ...this.stand(st.x, st.y)); return;
    }
    if (me.vent >= 0) { if (t > this.ventAt) { const v = h.map.vents[me.vent]; if (!v.box && R() < 0.5) h.useVent(me, pick(v.links)); h.onMessage(me.id, { k: 'unvent' }); } return; }
    const foe = this.visible.filter((p) => p.role === 'fake').sort((a, b) => dist(a.x, a.y, me.x, me.y) - dist(b.x, b.y, me.x, me.y))[0];
    if (h.arena.running(me)) { if (!this.goal) this.pauseUntil = t + 0.2; return; }
    if (foe && h.settings.mode === 'prop' && t > this.smokeAt && dist(foe.x, foe.y, me.x, me.y) < 5.5 && (me.moving || dist(foe.x, foe.y, me.x, me.y) < 2.6)) {
      this.smokeAt = t + 0.5 + R();
      if ((h.arena.state.smoke?.[me.id]?.[0] ?? 0) > 0 && R() < 0.35 + 0.5 * this.skill && h.arena.smoke(me)) {
        const c = this.hideout(foe) || this.awayFrom(foe.x, foe.y); this.pauseUntil = 0; this.go({ k: 'flee', x: c[0], y: c[1] }, c[0], c[1]); if (R() < 0.6) h.arena.alt(me); return;
      }
    }
    if (foe && dist(foe.x, foe.y, me.x, me.y) < 11 && (this.goal?.k !== 'flee' || t > this.thinkAt)) {
      this.thinkAt = t + 1.1; if (!me.moving && dist(foe.x, foe.y, me.x, me.y) > 4.5 && this.persona.sharp > 0.4 && R() < 0.6) { this.goal = null; this.path = []; this.pauseUntil = t + 0.5; return; } // hold still and hope
      const v = h.map.vents.find((q) => dist(q.x, q.y, me.x, me.y) < 2); if (v && (v.box || h.settings.mode === 'hide') && h.useVent(me, v.id)) { this.ventAt = t + 2 + R() * 3; this.goal = null; return; }
      const c = (h.settings.mode !== 'prop' && this.refuge(this.visible.filter((p) => p.role === 'fake'), 34)) || this.awayFrom(foe.x, foe.y); this.go({ k: 'flee', x: c[0], y: c[1] }, c[0], c[1]); if (R() < 0.2) h.emote(me, 6); return;
    }
    if (this.goal || t < this.thinkAt) return; this.thinkAt = t + 0.4;
    if(h.settings.mode==='prop'&&R()<.76){this.pauseUntil=t+4;return;}
    const scares = Object.entries(this.seen).filter(([id, s]) => h.players.get(id)?.role === 'fake' && t - s.t < 25).map(([, s]) => s), shy = h.settings.mode === 'hide' || h.settings.mode === 'recall' || h.settings.mode === 'infection' || h.settings.mode === 'midnight';
    if (shy && R() < (scares.length ? 0.9 : 0.65) + (h.settings.mode === 'hide' ? 0.1 : 0) - this.persona.brave * 0.3) { const c = this.refuge(scares, 30); if (c && this.go({ k: 'wander', x: c[0], y: c[1], stay: 6 + R() * 18 * (1.3 - this.persona.brave) }, c[0], c[1])) return; } // lie low for a while
    if (R() < 0.75 && me.tasks.length) this.choose(); else this.wander();
  }

  // ---------- doing ----------
  private act(dt: number) {
    const h = this.h, me = this.me, t = h.t, w = h.world, g = this.goal;
    me.moving = false; me.cams = false;
    if (me.vent >= 0) return;
    if (me.seat >= 0) { if (!g || g.k !== 'ride' || (t > g.until && w.trainHead(h.gt).stopped) || this.bodySeen || h.sab?.end) { h.dropSeat(me); this.goal = null; this.pauseUntil = t + 0.3; } else { me.a = w.seatPos(me.seat, h.gt).a; return; } }
    if (g && (g.k === 'follow' || g.k === 'hunt')) {
      const q = h.players.get(g.who), vis = q && this.visible.includes(q), s = this.seen[g.who];
      if (!q || !q.alive || t > g.until || !s || (!vis && t - s.t > 4)) { this.goal = null; this.path = []; }
      else {
        const d = dist(s.x, s.y, me.x, me.y);
        if (g.k === 'follow' && d < (g.gap || 2.2)) { if (this.path.length > 3 || !this.path.length) this.path = []; this.face = Math.atan2(s.y - me.y, s.x - me.x); if (!this.path.length) this.fidget(dt); }
        else if (!this.path.length || t > this.repathAt) { this.path = w.path(me.x, me.y, s.x, s.y, h.gt) || []; this.repathAt = t + 0.55; }
      }
    }
    if (g?.k === 'report') { const b = g.body; if (!h.bodies.includes(b)) { this.goal = null; this.bodySeen = null; } else if (t >= this.pauseUntil && dist(me.x, me.y, b.x, b.y) < 2.4) { h.callMeeting(me, b); return; } else if (!this.path.length) this.path = w.path(me.x, me.y, b.x, b.y, h.gt) || []; }
    if (g?.k === 'button') { const b = h.map.button; if (dist(me.x, me.y, b.x, b.y) < 2.7) { if (h.pressButton(me)) return; this.face = Math.atan2(b.y - me.y, b.x - me.x); } }
    const drift = me.alive ? w.drift(me.x, me.y, h.gt) : [0, 0];
    let vx = 0, vy = 0;
    if (this.path.length && t >= this.pauseUntil) {
      const rush = g?.k === 'flee' || g?.k === 'hunt' || g?.k === 'report' || g?.k === 'button' || (g?.k === 'fix' && !!h.sab?.end), way = me.alive ? this.gait.steer(me.x, me.y, this.path, w, h.gt) : null; if (!me.alive && dist(this.path[0][0], this.path[0][1], me.x, me.y) < 0.35) this.path.shift();
      if (this.path.length) {
        const [px, py] = this.path[0], d = dist(px, py, me.x, me.y) || 1, [ux, uy] = way || [(px - me.x) / d, (py - me.y) / d];
        const sp = h.speedOf(me) * (me.alive ? w.drag(me.x, me.y, h.gt) : 1.2) * (rush || this.gait.keys ? 1 : 0.95);
        vx = ux * sp; vy = uy * sp; if (sp * dt > d) { vx *= d / (sp * dt); vy *= d / (sp * dt); }
        if (!rush && me.alive && t > h.playAt + 3) this.dither(dt, g);
        me.moving = true; const a = Math.atan2(vy, vx); let da = a - me.a; da = Math.atan2(Math.sin(da), Math.cos(da)); me.a += da * Math.min(1, dt * 10); this.face = null;
        if (t > this.repathAt && me.alive && this.path.length) { this.repathAt = t + 5 + R() * 2; const e = this.path[this.path.length - 1]; if (h.map.gear && !this.path.some((q) => w.transfer(q[0], q[1]))) { const p = w.path(me.x, me.y, e[0], e[1], h.gt); if (p) this.path = p; } }
        if (t - this.stuckAt > 1.1) {
          if (dist(me.x, me.y, this.lastX, this.lastY) < 0.5 && me.alive) { const e = this.path[this.path.length - 1]; if (!e || R() < 0.3) { this.goal = null; this.path = []; this.pauseUntil = t + 0.6 + R(); } else { const s = w.nearFree(me.x + (R() - 0.5) * 3, me.y + (R() - 0.5) * 3, w.navAt(h.gt)); this.path = [s, ...(w.path(s[0], s[1], e[0], e[1], h.gt) || [])]; } }
          this.lastX = me.x; this.lastY = me.y; this.stuckAt = t;
        }
      }
    }
    if (me.alive) [me.x, me.y] = w.move(me.x, me.y, (vx + drift[0]) * dt, (vy + drift[1]) * dt, h.gt, h.doorList()); else { me.x += vx * dt; me.y += vy * dt; }
    if (!me.moving && this.face !== null) { const da = Math.atan2(Math.sin(this.face - me.a), Math.cos(this.face - me.a)); me.a += da * Math.min(1, dt * 7); }
    if (!g || this.path.length || t < this.pauseUntil) { if (!this.path.length && R() < dt * 0.4) this.face = me.a + (R() - 0.5) * 2.4; return; }
    if (!this.arrive) { this.arrive = t; if ('x' in g) this.face = Math.atan2(g.y - me.y, g.x - me.x); }
    const been = t - this.arrive, done = () => { this.goal = null; this.pauseUntil = t + R() * 0.9; };
    switch (g.k) {
      case 'task': {
        if (dist(me.x, me.y, g.x, g.y) > 3) { done(); break; }
        const st = h.station(g.st); if (st.game === 'inspect' && !g.fake && h.settings.visualTasks && !me.inspect) me.inspect = t;
        if (g.fake && been > g.stay && been < g.stay + 7 * this.skill && h.settings.taskBar === 'always' && t - h.lastBar > 0.7 && this.strangers().length) break; // walk off just as somebody's bar moves
        if (been > g.stay) { if (!g.fake) h.doTask(me, g.id, g.st); me.inspect = 0; done(); } break;
      }
      case 'wander': if (been > g.stay) done(); break;
      case 'cams': me.cams = true; h.stateDirty ||= been < 0.1; if (been > 1) this.watchCams(); if (been > g.stay) { me.cams = false; h.stateDirty = true; done(); } break;
      case 'flee': done(); break;
      case 'button': if (been > 6) done(); break;
      case 'vent': if (h.useVent(me, g.id)) { this.ventAt = t + 1 + R() * 2; this.goal = null; } else done(); break;
      case 'fix': {
        const s = h.sab; if (!s) { done(); break; }
        if (dist(me.x, me.y, g.x, g.y) > 3) { done(); break; }
        if (s.kind === 'hold') { h.fix(me, g.i, true); if (been > 14 && !s.held?.[1 - g.i] && R() < 0.004) this.goal = null; }
        else if (me.role === 'fake' && been < 6) break;
        else if (been > 2.2 + (s.kind === 'lights' ? 0.7 * (s.sw!.filter((x) => !x).length) : 1.5)) { if (s.kind === 'lights') { const i = s.sw!.indexOf(false); if (i >= 0) h.fix(me, i); this.arrive = t - 2.4; } else { h.fix(me, g.i); done(); } }
        break;
      }
    }
  }
  /** Stopping to look at the map, or remembering something and turning round. */
  private dither(dt: number, g: Goal | null) {
    const t = this.h.t, lazy = 1.4 - this.persona.sharp; if (R() < (dt / 24) * lazy) { this.pauseUntil = t + 0.25 + R() * R() * 1.8; if (R() < 0.4) this.face = this.me.a + (R() - 0.5) * 2.6; }
    else if (g && (g.k === 'task' || g.k === 'wander') && this.path.length > 2 && R() < (dt / 85) * lazy) { this.goal = null; this.path = []; this.pauseUntil = t + 0.15 + R() * 0.6; this.thinkAt = this.pauseUntil; }
  }
  /** Small steps on the spot while waiting, the way people tap the keys. */
  private fidget(dt: number) { const w = this.h.world, me = this.me; if (R() < dt * 0.22 * (0.4 + this.persona.goofy)) { const a = R() * 6.283, x = me.x + Math.cos(a) * 0.7, y = me.y + Math.sin(a) * 0.7; if (w.clear(me.x, me.y, x, y, w.navAt(this.h.gt))) this.path = R() < 0.5 ? [[x, y]] : [[x, y], [me.x, me.y], [x, y]]; } }
  private watchCams() {
    if (this.h.sab?.kind === 'radio' || R() > 0.03) return;
    const h = this.h, c = pick(h.map.cams);
    for (const p of h.alive()) if (p !== this.me && p.vent < 0 && dist(p.x, p.y, c.x, c.y) < 12 && h.world.los(c.x, c.y, p.x, p.y, h.gt)) { const s = { x: p.x, y: p.y, room: this.room(p.x, p.y), t: h.t }; this.seen[p.id] = s; (this.trail[p.id] ||= []).push(s); }
    for (const b of h.bodies) if (!this.bodySeen && dist(b.x, b.y, c.x, c.y) < 12 && h.world.los(c.x, c.y, b.x, b.y, h.gt)) { this.bodySeen = b; this.bodyAt = h.t + 0.6; this.foundBody(b); }
  }

  // ---------- meetings ----------
  meetingStart(by: P, body: Body | null, newDead: string[]) {
    const h = this.h, me = this.me, t = h.t, P = this.persona, st = h.meeting!.start;
    for (const d of newDead) this.dead.add(d); for (const p of h.active) if (!p.alive) this.dead.add(p.id);
    this.goal = null; this.path = []; this.bodySeen = null; this.queue = []; this.said = 0; this.saidLoc = 0; this.accused = 0; this.upFor = ''; this.repliedTo = {}; this.claims = {}; this.pushed = {}; this.atSt = {};
    for (const id in this.heat) this.heat[id] = 0; this.hard = {}; this.heard = {}; this.hold = {}; this.spoke = {}; this.lastAt = body && this.seen[body.pid] ? this.seen[body.pid].t : 0;
    this.bodyRoom = body ? h.meeting!.room : ''; this.callAt = t;
    this.called = ''; this.weighed = false; this.oops = null; this.against.clear();
    this.voteAt = h.meeting!.voteAt + 9 + R() * Math.min(22, h.settings.vote * 0.5);
    // what I will say about where I was
    const alive = (id: string) => !this.dead.has(id), withs = Object.entries(this.seen).filter(([id, s]) => alive(id) && t - s.t < 9 && (this.together(id) > 3 || dist(s.x, s.y, me.x, me.y) < 5)).map(([id]) => id), rooms = this.myRooms.filter((r) => roomOf(r.room) === r.room);
    let room = rooms.length ? rooms[rooms.length - 1].room : this.room();
    const al = this.alibi && t - this.alibi.t < 30 && roomOf(this.alibi.room) !== roomOf(this.bodyRoom) ? this.alibi : null;
    if (me.role === 'fake' && al) room = al.room; else if (me.role === 'fake') { const safe = rooms.filter((r) => r.room !== roomOf(this.bodyRoom)); const seenMe = withs.filter((w) => !this.mate(w)); if (!seenMe.length || roomOf(room) === roomOf(this.bodyRoom)) room = safe.length ? safe[safe.length - 1].room : pick(h.map.rooms.filter((r) => !r.hall && r.name !== roomOf(this.bodyRoom))).name; }
    this.myClaim = { room, with: me.role === 'fake' ? (al && alive(al.who) ? al.who : withs.find((w) => !this.mate(w) && this.seen[w].room === room)) : withs.sort((a, b) => this.together(b) - this.together(a))[0] };
    if (me.role === 'toy' && body && by !== me) for (const id in this.sus) if (alive(id) && !this.piles.some((p) => p.victim === body.pid && p.who.includes(id))) { // now that I know where it happened, who was there?
      const s = this.seen[id], ago = s ? t - s.t : 99, last = this.seen[body.pid]; if (ago < 14 && roomOf(s.room) === roomOf(this.bodyRoom)) this.blame(id, (id === by.id ? 0.3 : 1.1) * (1 - ago / 20), 'near', this.bodyRoom); else if (ago < 5 && dist(s.x, s.y, body.x, body.y) > 16) this.blame(id, -0.6, 'none');
      if (last && t - last.t < 40 && this.near[body.pid]?.includes(id) && (this.near[body.pid] || []).filter(alive).length === 1) this.blame(id, (t - last.t < 13 ? 1.9 : 0.8) * (1 - (t - last.t) / 60), 'victim', last.room); // moments before it was found, there is not much room for anybody else
      const shared = this.together(id); if (shared > 8 && (this.grounds[id] || 0) < 0.6) this.blame(id, last && this.along[id].from <= last.t + 2 ? -2.4 : -Math.min(1.5, shared / 20), 'none'); // they were beside me, so it was not them just now
    }
    const q = (act: Act, at: number, pr: number) => this.queue.push({ act, at: st + at, pr });
    // rooms get mixed up now and then, more so the longer ago it was. Most people notice and put it right
    const slipped = (name: string, ago: number) => R() < (0.02 + ago * 0.002) * (1.7 - P.sharp - 0.3 * this.skill) ? this.nextDoor(name) : name, mixed = me.role === 'toy' && !this.proof && by !== me ? slipped(room, 6) : room;
    if (mixed !== room) this.myClaim.room = mixed; this.meant = mixed !== room ? room : '';
    const back = this.after; this.after = null; if (back && !this.proof && R() < 0.3 + P.social * 0.3) { const l = back.fake ? (back.mine ? AFTER.right : null) : back.mine ? AFTER.wrong : this.stood.has(back.who) ? AFTER.told : null, n = h.players.get(back.who)?.name; if (l && n) this.queue.push({ text: styled(pick(l).replace('{n}', n), P), at: st + 1 + R() * 5, pr: 5.5, key: 'after' }); }
    if (by === me) { if (body) q({ a: 'found', who: body.pid, room: this.bodyRoom }, 0.2 + R() * 0.8, 9); }
    if (this.proof && me.role === 'toy') { q({ a: 'saw', who: this.proof.who, what: this.proof.what, room: this.proof.room }, 0.8 + R() * 1.8, 10); q({ a: 'vote', who: this.proof.who }, 5 + R() * 3, 7); this.voteAt = h.meeting!.voteAt + 0.5 + R() * 2; return; }
    const heap = this.piles.find((p) => !p.told); if (heap && me.role === 'toy') { heap.told = true; const them = heap.all.filter(alive); if (them.length > 1) q({ a: 'pile', them, room: heap.room }, 0.8 + R() * 2.5, 8.5); }
    if (R() < 0.15 + P.chatty * 0.2 && by !== me) q(body ? { a: 'where' } : { a: 'hi' }, 1.5 + R() * 2, 3);
    if (R() < 0.35 + P.chatty * 0.6) q({ a: 'loc', room: mixed, with: this.myClaim.with }, 3 + R() * 9, 5);
    if (me.role === 'toy') {
      for (const d of newDead) { const s = this.seen[d]; if (s && !this.piles.some((p) => p.victim === d) && t - s.t < 45 && s.t - h.playAt > 9 && R() < 0.4 + P.sharp * 0.5) { const c = (this.near[d] || []).filter(alive), w = c.length === 1 ? c[0] : undefined; const ago = Math.round((t - s.t) * (0.75 + R() * 0.5)), at = 4 + R() * 6, r = slipped(s.room, t - s.t); q({ a: 'last', who: d, room: r, with: w, ago, hazy: ago > 22 && R() > P.sharp || undefined }, at, 6); if (r !== s.room && R() < 0.75) this.oops = { a: 'last', who: d, room: s.room, with: w, ago, sorry: true }; } }
      const [top, v] = this.top(); const y = this.why[top];
      if (top && v > -0.4 && !this.muddy(top) && R() < (this.grounds[top] > 0.3 ? 0.3 + P.chatty * 0.6 : 0.08)) q(this.accuse(top, y), 6 + R() * 8, 6);
      const pal = Object.keys(this.sus).filter((id) => alive(id) && (this.inspected.has(id) || (this.sus[id] < -3.2 && withs.includes(id))))[0];
      if (pal && R() < 0.3 + P.social * 0.4) q({ a: 'vouch', who: pal, why: this.inspected.has(pal) ? 'inspect' : 'with' }, 8 + R() * 9, 4);
    } else {
      const prey = this.target(); // plant a little doubt, but only sometimes
      if (this.frame && alive(this.frame)) { q({ a: 'saw', who: this.frame, what: 'kill', room: this.bodyRoom }, 1.2 + R(), 9); this.frame = ''; }
      else if (prey && R() < 0.22 + P.brave * 0.3) q(body && R() < 0.5 ? { a: 'saw', who: prey, what: 'near', room: this.bodyRoom } : { a: 'sus', who: prey }, 7 + R() * 9, 5);
      else if (!body || R() < 0.3) q({ a: 'skip' }, 10 + R() * 10, 2);
    }
  }
  /** What I should have said, once I have said something wrong. */
  private against = new Set<string>(); private stood = new Set<string>(); private meant = ''; private oops: Act | null = null;
  private nextDoor(name: string) { const h = this.h, r = h.map.rooms.find((q) => q.name === roomOf(name)); if (!r) return name; const c = h.world.center(r.id), l = h.map.rooms.filter((q) => !q.hall && q !== r).map((q) => ({ q, d: dist(...h.world.center(q.id), ...c) })).sort((a, b) => a.d - b.d); return pick(l.slice(0, 2)).q.name; }
  private callAt = 0; private saidLoc = 0; private upFor = '';
  private accuse(id: string, y?: Why): Act { return y && y.kind === 'near' ? { a: 'saw', who: id, what: 'near', room: y.room } : y && y.kind === 'fake' ? { a: 'saw', who: id, what: 'fake', room: y.room } : y && y.kind === 'follow' ? { a: 'saw', who: id, what: 'follow', room: y.room } : { a: 'sus', who: id }; }
  private top(): [string, number] { const jig: Record<string, number> = {}; let b = '', v = -99; for (const id in this.sus) if (!this.dead.has(id) && this.h.players.get(id)?.alive && this.sus[id] + (jig[id] = R() * 0.3) > v) { v = this.sus[id] + jig[id]; b = id; } return [b, b ? v - jig[b] : v]; } // the jiggle keeps ties from always landing on the first player
  /** A fake picks whoever the table already doubts. */
  private target(): string { const v = (p: P) => (this.heat[p.id] || 0) + (this.seen[p.id] && roomOf(this.seen[p.id].room) === roomOf(this.bodyRoom) ? 0.7 : 0) - (this.inspected.has(p.id) ? 3 : 0) + R() * 0.6, c = this.h.alive().filter((p) => p.role === 'toy').map((p) => ({ p, v: v(p) })).sort((a, b) => b.v - a.v); return c[0]?.p.id || ''; }

  private talk() {
    const h = this.h, m = h.meeting; if (!m) return; const t = h.t, P = this.persona;
    if (t > m.start && this.queue.length) {
      // where I was, or doubts somebody already voiced, go on the vote cards without a line of chat
      const q = this.queue.find((q) => q.at <= t && q.act && this.isQuiet(q));
      if (q) { this.queue.splice(this.queue.indexOf(q), 1); this.state(q.act!); }
      else if (t >= BotMind.quiet - 1.6) {
        const mine = this.nextLine(t);
        if (mine && this.hasFloor(mine, t)) {
          if (t < BotMind.quiet) { if (this.typed !== mine) { this.typed = mine; h.all({ k: 'typing', id: this.me.id }); } }
          else {
            this.queue.splice(this.queue.indexOf(mine), 1); this.said++;
            const words = mine.act ? 6 : mine.text!.split(' ').length; BotMind.quiet = t + 1.5 + words * 0.26 + R() * R() * 2.2;
            if (mine.act) { h.chat(this.me, undefined, mine.act); this.state(mine.act, true); } else { if (mine.key) h.said[mine.key] = 1; h.chat(this.me, mine.text); }
          }
        }
      }
    }
    if (!this.called && t >= m.voteAt && t >= this.voteAt - 5 && !h.votes[this.me.id]) { const who = this.decideVote(); this.called = who; const y = this.why[who]; if (who !== 'skip' && R() < 0.35 + 0.6 * this.persona.chatty) this.queue.push({ act: { a: 'vote', who, for: this.me.role === 'toy' ? (y && y.kind !== 'pushed' && y.kind !== 'none' ? y.kind : this.hard[who] ? 'told' : undefined) : undefined }, at: t, pr: 6 }); }
    if (t >= this.voteAt && t >= m.voteAt && !h.votes[this.me.id] && this.me.role === 'toy' && !this.proof && t < m.end - 7) { const w = this.decideVote(), wait = this.hold[w] || 0; if (wait > t) this.voteAt = Math.min(wait, m.end - 7) + R() * 3; } // hear them out first
    if (t >= this.voteAt && t >= m.voteAt && !h.votes[this.me.id]) this.castVote();
  }
  private typed: unknown = null;
  /** Say it on the record, and stand by it. */
  private state(a: Act, loud = false) {
    if (a.a === 'vouch') this.stood.add(a.who); if (a.a === 'sus' || a.a === 'saw' || a.a === 'vote' || a.a === 'doubt') this.against.add(a.who);
    if (a.a === 'loc' && this.meant && !a.sorry) { const room = this.meant; this.meant = ''; if (R() < 0.94) { this.myClaim!.room = room; this.queue.push({ act: { a: 'loc', room, sorry: true }, at: this.h.t + 1.5 + R() * 2.5, pr: loud ? 9 : 6 }); } }
    if (a.a === 'last' && this.oops && !a.sorry) { this.queue.push({ act: this.oops, at: this.h.t + 1.5 + R() * 2.5, pr: loud ? 9 : 6 }); this.oops = null; }
    if (a.a === 'loc') this.saidLoc++; this.h.claim(this.me, a); if (a.a === 'sus' || a.a === 'saw' || a.a === 'vote') { this.pushed[this.me.id] = a.who; this.heat[a.who] = (this.heat[a.who] || 0) + 0.6; } }
  private isQuiet(q: { act?: Act; pr: number }) { const a = q.act!, k = topic(a); return (a.a === 'loc' && q.pr < 7) || (!!k && !!this.h.said[k] && (q.pr < 9 || a.a === 'doubt' || a.a === 'vouch')); }
  /** The best thing I have to say right now. Small talk goes stale, and a full table hears less of it. */
  private nextLine(t: number) {
    const n = this.h.alive().length, cap = n > 6 ? 1 + Math.round(this.persona.chatty * 2) : 2 + Math.round(this.persona.chatty * 4);
    this.queue = this.queue.filter((q) => !(q.act?.a === 'vouch' && this.against.has(q.act.who)) && !((q.act?.a === 'sus' || q.act?.a === 'saw') && this.stood.has(q.act.who) && q.pr < 9) && !(q.key && this.h.said[q.key]) && (q.pr >= 9 || t - q.at < 15) && !(q.act?.a === 'where' && q.act.who && (this.claims[q.act.who] || this.spoke[q.act.who])) && !(q.act?.a === 'why' && q.act.who && this.pushed[this.me.id] === q.act.who)); // no asking what was already answered
    return this.queue.filter((q) => q.at <= t && (q.pr >= 8 || this.said < cap) && !(n > 5 && q.pr <= 3)).sort((a, b) => b.pr - a.pr || a.at - b.at)[0];
  }
  private hasFloor(q: { pr: number; at: number }, t: number) {
    for (const p of this.h.alive()) if (p.mind && p.mind !== this) { const o = p.mind.nextLine(t); if (o && (o.pr > q.pr || (o.pr === q.pr && o.at < q.at))) return false; }
    return true;
  }
  onVoted(_p: P) { if (this.h.t > this.h.meeting!.voteAt) this.voteAt -= 0.2 + R() * 0.7; }
  private called = ''; private weighed = false;
  private castVote() { this.h.vote(this.me, this.decideVote()); }
  /** Decide from what I saw and what was said out loud. Votes already cast stay hidden from bots, as they are from players. */
  private decideVote(): string {
    const h = this.h, me = this.me, alive = h.alive(), P = this.persona; let who = 'skip';
    if (me.role === 'toy') {
      if (this.bodyRoom && !this.weighed) for (const p of alive) if (p !== me && p.id in this.sus) { // who can account for themselves?
        const s = this.seen[p.id], ok = s && this.callAt - s.t < 12 && s.room !== this.bodyRoom;
        if (ok) this.sus[p.id] -= 0.5; else if (this.heaped(p.id)) { /* I know where they were */ } else if (!this.claims[p.id]) this.sus[p.id] += 0.35 * P.sharp; else if (!s || this.callAt - s.t > 25) this.sus[p.id] += 0.25 * P.sharp;
      }
      this.weighed = true;
      for (const id in this.hold) if (h.t >= this.hold[id] && !this.spoke[id] && !this.heard['ok' + id] && !this.together(id)) { this.spoke[id] = 1; this.blame(id, 0.36, 'quiet'); } // named, given time, and never answered
      const spare = alive.length - 2 * h.settings.fakes, need = spare <= 2 ? -0.9 : (h.settings.fakes > 1 ? -0.8 : -0.45) + (this.bodyRoom ? 0 : 0.35); // the closer to losing, the less proof it takes
      const s = Object.keys(this.sus).filter((id) => h.players.get(id)?.alive).map((id) => ({ id, v: this.sus[id] + ((this.hard[id] || 0) + clamp((this.heat[id] || 0) - (this.hard[id] || 0), -0.6, 0.5)) * (0.75 - 0.35 * P.skeptic) + (R() - 0.5) * (1.3 - this.skill) })).sort((a, b) => b.v - a.v);
      if (s[0] && s[0].v > need + P.skeptic * 0.5 - P.brave * 0.4 && s[0].v - (s[1]?.v ?? -9) > 0.05) who = s[0].id;
      if (who !== 'skip' && spare > 2 && !this.hard[who] && (this.grounds[who] || 0) < 0.65) who = 'skip'; // a feeling, or one thin clue, is not enough while there is time to find out more
      const heap = this.piles.find((p) => p.who.includes(who)), rival = heap && s.find((o) => o.id !== who && heap.who.includes(o.id)); if (heap && heap.who.length > 1 && spare > 2 && rival && s[0].v - rival.v < 0.9) who = 'skip'; // a coin toss is not evidence
    } else {
      const hot = alive.filter((p) => p !== me).map((p) => ({ p, h: this.heat[p.id] || 0 })).sort((a, b) => b.h - a.h)[0];
      if (hot && hot.h > 1) who = hot.p.role === 'toy' || hot.h > 3.2 ? hot.p.id : 'skip'; else if (alive.length <= 5) who = this.target() || 'skip';
    }
    return who;
  }
  /** Weigh something said at the table against what I saw myself. */
  hear(from: P, act: Act) {
    const h = this.h, me = this.me, t = h.t, P = this.persona, toy = me.role === 'toy', id = from.id;
    const trust = sig(-(this.sus[id] ?? 0) - 0.4) * (1.05 - P.skeptic * 0.45);
    const say = (a: Act, delay: number, pr: number) => { if (a.a === 'loc') { if (this.saidLoc >= 2) return; this.queue = this.queue.filter((q) => q.act?.a !== 'loc'); } if (this.queue.length < 5) this.queue.push({ act: a, at: t + delay + 0.8 + R() * 1.8, pr }); };
    const once = (k: string) => { if (this.repliedTo[k]) return false; this.repliedTo[k] = 1; return true; };
    // the same point again is not new evidence; a second person saying it adds a little
    const key = topic(act), again = !!key && act.a !== 'pile' && !!this.heard[key]; if (key) this.heard[key] = 1; const fresh = again ? 0.3 : 1;
    if (!['hi', 'skip', 'agree', 'where', 'why'].includes(act.a)) this.spoke[id] = 1; if (id in this.hold) this.hold[id] = Math.min(this.hold[id], t + 3.5);
    const about = act.a === 'last' ? act.with : act.a === 'sus' || act.a === 'saw' || act.a === 'vote' || act.a === 'doubt' ? act.who : ''; if (about && !(about in this.hold)) this.hold[about] = t + (h.players.get(about)?.bot ? 9 : 15); // give them time to answer
    const mine = about && about !== me.id ? this.together(about) : 0; // I know where that toy was
    if (about && mine > 9 && !(toy && (this.proof || this.sus[about] > 3 || (this.grounds[about] || 0) > 0.6)) && (toy || this.mate(about) || R() < 0.4) && once('v' + about)) say({ a: 'vouch', who: about, why: 'with', t: Math.round(mine) }, 0.2, 9);
    if (act.a === 'last' && act.with === me.id && once('named')) say({ a: 'loc', room: this.myClaim!.room, with: this.myClaim!.with }, 0.2, 8.5);
    if (act.a === 'last' && act.sorry) return;
    if (act.a === 'last' && this.dead.has(act.who)) this.lastAt = Math.max(this.lastAt, this.callAt - (act.ago ?? 25));
    if ((act.a === 'vouch' && act.who === me.id && act.why === 'with') || (act.a === 'loc' && act.with === me.id)) { // they say I was with them. Was I?
      const s = this.seen[id], n = this.together(id);
      if (n > 4 || (s && this.callAt - s.t < 16)) { if (toy) this.blame(id, -0.3, 'none'); if ((toy ? (this.grounds[id] || 0) < 0.6 : this.mate(id) || R() < 0.6) && ((this.heat[id] || 0) > 0.2 || R() < 0.3 * P.social) && once('v' + id)) say({ a: 'vouch', who: id, why: 'with', t: n > 9 ? Math.round(n) : undefined }, 0.1, 9); }
      else if ((s && this.callAt - s.t < 32) || (act.a === 'loc' && this.myRooms.some((r, i) => roomOf(r.room) === roomOf(act.room) && this.callAt - (this.myRooms[i + 1]?.t ?? this.callAt) < 20))) { /* could be. I was not really looking */ }
      else { if (toy) this.blame(id, 1.4, 'lie'); if (toy || R() < 0.5) if (once('x' + id)) say({ a: 'doubt', who: id }, 0.2, 9); }
      if (act.a === 'vouch') return;
    }
    if ('who' in act && act.who === me.id) {
      if (act.a === 'where') { if (once('w' + id)) say({ a: 'loc', room: this.myClaim!.room, with: this.myClaim!.with }, 0, 9); return; }
      if (act.a === 'vouch') { if (toy) this.blame(id, -0.3, 'none'); return; }
      if (act.a === 'sus' || act.a === 'saw' || act.a === 'vote' || act.a === 'doubt') {
        this.accused++; const hard = act.a === 'saw' && (act.what === 'kill' || act.what === 'vent');
        if (toy) this.blame(id, hard ? 3.6 : 0.5, hard ? 'lie' : 'pushed');
        if (once('d' + id + act.a) && this.accused < 5) { if (once('deny')) say({ a: 'deny' }, 0, 8); if (R() < 0.7) say({ a: 'loc', room: this.myClaim!.room, with: this.myClaim!.with }, 1.6, 7); if (hard || R() < P.brave * 0.6) say({ a: 'sus', who: id }, 3, 6); }
        return;
      }
      if (act.a === 'why') { this.explain(this.pushed[me.id], t); return; }
      return;
    }
    switch (act.a) {
      case 'saw': case 'sus': case 'vote': {
        const w = act.who, hard = act.a === 'saw' && (act.what === 'kill' || act.what === 'vent'), f = act.a === 'saw' ? (hard ? 3.4 : act.what === 'near' ? 0.9 : 0.5) : act.a === 'vote' ? 0.35 : 0.45;
        this.heat[w] = (this.heat[w] || 0) + (hard ? 2.2 : 0.55); if (hard) this.hard[w] = (this.hard[w] || 0) + 2.2; this.pushed[id] = w; this.upFor = w;
        if (!toy) this.doubted[w] = (this.doubted[w] || 0) + (hard ? 1.5 : 0.5);
        if (!toy) { if (this.mate(w)) { if (hard && this.heat[w] > 2.5 && R() < 0.5) say({ a: 'agree' }, 1, 4); else if (R() < 0.35 * P.brave) say({ a: 'vouch', who: w }, 1, 5); } else if (R() < 0.35) say(R() < 0.5 ? { a: 'agree' } : { a: 'sus', who: w }, 1.5, 4); return; }
        const s = this.seen[w], withMe = s && this.callAt - s.t < 7 && this.bodyRoom && s.room !== this.bodyRoom;
        if (this.inspected.has(w) || (withMe && hard)) { this.blame(id, hard ? 2.2 : 0.5, 'lie'); if (once('v' + w)) say({ a: 'vouch', who: w, why: this.inspected.has(w) ? 'inspect' : 'with' }, 0.3, 8); return; }
        if (hard) this.blame(w, f * trust * (withMe ? 0.4 : 1), 'told'); else if (act.a === 'saw') this.blame(w, f * (act.what === 'near' && w === h.meeting?.by ? 0.3 : 1) * trust * fresh * (withMe ? 0.4 : 1), act.what); // something they saw
        else this.blame(w, (again ? 0.05 : 0.25) * trust, 'told'); // only an opinion
        if (hard && R() < 0.35 + P.chatty * 0.3 && once('a' + w)) say(trust > 0.5 ? { a: 'vote', who: w } : { a: 'why', who: w }, 1, 5);
        else if (!hard && once('q' + w)) { const r = R(); if (r < 0.22 * P.skeptic + 0.08) say({ a: 'why', who: w }, 0.6, 4); else if (this.sus[w] > 0.6 && r < 0.6 && !this.muddy(w)) say(this.why[w] && this.why[w].kind !== 'told' ? this.accuse(w, this.why[w]) : { a: 'agree' }, 1, 4); else if (r > 0.86 && !this.together(w)) say({ a: 'where', who: w }, 0.6, 5); }
        break;
      }
      case 'loc': {
        const before = this.claims[id], changed = !!before && before !== act.room; this.claims[id] = act.room; if (changed && toy) { this.blame(id, act.sorry ? 0.1 : 0.25 * P.skeptic, 'told'); if (act.sorry && this.heard['doubt' + id] && !this.repliedTo['l' + id]) { this.blame(id, -1.2 * (1 - 0.3 * P.skeptic), 'none'); this.grounds[id] = Math.max(0, (this.grounds[id] || 0) - 1.5); } } // a story that changes is a little odd, an honest mix-up is not
        const tr = (this.trail[id] || []).filter((s) => this.callAt - s.t < 14 && this.callAt - s.t >= 0), l = tr[tr.length - 1];
        if (l && this.callAt - l.t < 7) {
          const c1 = h.map.rooms.find((r) => r.name === roomOf(act.room)), c2 = h.map.rooms.find((r) => r.name === roomOf(l.room)); let far = 0;
          if (c1 && c2) { const a = h.world.center(c1.id), b = h.world.center(c2.id); far = dist(a[0], a[1], b[0], b[1]); }
          const walk = 16 + BASE_SPEED * h.settings.speed * (this.callAt - l.t), been = tr.some((s) => roomOf(s.room) === roomOf(act.room)); // could they have walked there since?
          if (far > walk && !been) { if (toy) this.blame(id, 2.3, 'lie', l.room); if (once('l' + id)) say({ a: 'doubt', who: id, room: l.room }, 1.2, 9); }
          else if (toy) { if (changed && this.repliedTo['l' + id]) { this.blame(id, -2, 'none'); this.grounds[id] = Math.max(0, (this.grounds[id] || 0) - 2.3); } // so that is what they meant
            if (!this.heaped(id)) this.blame(id, -0.5, 'none'); if (R() < 0.25 * P.social && once('c' + id)) say({ a: 'vouch', who: id, why: 'with' }, 1, 4); }
        }
        if (toy && act.with && act.with !== me.id && (this.hold[id] || 0) > 0 && once('ask' + id)) this.hold[id] = Math.max(this.hold[id], t + 7); // see whether that toy backs them up
        if (toy && this.bodyRoom && act.room === this.bodyRoom && id !== h.meeting?.by && !this.heaped(id)) this.blame(id, 0.5, 'near', act.room);
        break;
      }
      case 'last': if (toy && !this.heaped(act.who) && !this.dead.has(act.who) && !this.inspected.has(act.who)) { // where somebody else puts them
          const said = this.claims[act.who]; if (this.bodyRoom && roomOf(act.room) === roomOf(this.bodyRoom)) { this.blame(act.who, 0.7 * trust * fresh, 'near', act.room); this.heat[act.who] = (this.heat[act.who] || 0) + 0.4; }
          if (said && roomOf(said) !== roomOf(act.room)) { this.blame(act.who, 0.5 * trust * fresh, 'lie'); if (once('m' + act.who) && R() < 0.4 && !this.together(act.who)) say({ a: 'where', who: act.who }, 0.8, 5); } }
        if (toy && act.with && act.with !== me.id && !this.heaped(act.with) && this.dead.has(act.who)) { this.blame(act.with, ((act.ago ?? 25) < 13 ? 1.7 : 0.8) * trust * fresh * (act.hazy ? 0.6 : 1) * Math.max(0.2, 1 - (act.ago ?? 25) / 60), 'victim', act.room); this.heat[act.with] = (this.heat[act.with] || 0) + 0.4; if (R() < 0.45 && !this.together(act.with) && once('w' + act.with)) say({ a: 'where', who: act.with }, 0.8, 5); } break;
      case 'with': { const n = toy && (this.grounds[id] || 0) > 0.6 ? 0 : this.together(id); if ((this.heat[id] || 0) > 0.2 || this.hold[id]) { if (n > 9 && (toy || this.mate(id) || R() < 0.4) && once('v' + id)) say({ a: 'vouch', who: id, why: 'with', t: Math.round(n) }, 0.1, 9); if (this.hold[id]) this.hold[id] = Math.max(this.hold[id], t + 7); } break; }
      case 'vouch': if (toy && !(again && act.why !== 'inspect')) { // time spent together clears somebody best when it reaches back to when the victim was last seen
          const full = act.why === 'with' && act.t && this.lastAt && this.callAt - act.t <= this.lastAt + 4; this.blame(act.who, -(act.why === 'inspect' ? 1.6 : full ? 2.4 : act.why === 'with' ? 0.6 + Math.min(1.1, (act.t || 0) / 25) : 0.6) * trust, 'none'); if (act.why === 'with' && act.t) this.blame(id, full ? -0.8 : -0.3, 'none'); } this.heat[act.who] = (this.heat[act.who] || 0) - 0.4; break;
      case 'where': if (!act.who && once('where') && R() < 0.3 + P.chatty * 0.6) say({ a: 'loc', room: this.myClaim!.room, with: this.myClaim!.with }, R() * 3, 6); break;
      case 'why': { const mine = this.pushed[me.id]; if (mine && (!act.who || act.who === mine) && once('why' + mine)) this.explain(mine, t); break; }
      case 'doubt': if (toy) this.blame(act.who, 1.5 * trust * fresh, 'lie'); this.heat[act.who] = (this.heat[act.who] || 0) + (again ? 0.15 : 0.7); break;
      case 'pile': { // everyone in the pile shares the doubt, and hearing it twice adds nothing
        const l = act.them.filter((v) => v !== me.id && !this.dead.has(v)); if (!l.length || !once('pile' + (act.room || ''))) break;
        const known = this.piles.some((p) => p.room === act.room && p.who.some((v) => l.includes(v))); if (!known) this.piles.push({ who: l.filter((v) => !this.inspected.has(v)), all: act.them, victim: '', room: act.room || '', w: 0.4 * trust, told: true });
        if (toy && !known) for (const v in this.sus) if (!act.them.includes(v)) this.blame(v, -0.7 * trust, 'none');
        for (const v of l) { this.heat[v] = (this.heat[v] || 0) + 0.3; if (toy && !this.inspected.has(v) && !known) this.blame(v, (l.length < 3 ? 0.9 : 0.4) * trust, 'pile', act.room); } break;
      }
      case 'agree': if (this.upFor && this.upFor !== id) { this.heat[this.upFor] = (this.heat[this.upFor] || 0) + 0.25; this.pushed[id] = this.upFor; } break;
      case 'skip': if (toy && this.top()[1] < 0.4 && R() < 0.15) say({ a: 'agree' }, 1, 2); break;
      case 'own': this.heat[id] = (this.heat[id] || 0) + 1.6; if (toy) this.blame(id, 2.4, 'told'); if (R() < 0.5 && once('own' + id)) say({ a: 'vote', who: id }, 0.6, 7); break;
      case 'found': if (toy && act.room && !this.bodyRoom) this.bodyRoom = act.room; break;
    }
  }
  private explain(id: string | undefined, t: number) {
    if (!id) return; const y = this.why[id], nm = this.h.players.get(id)?.name || '?', k = this.me.role === 'fake' ? pick(['near', 'follow', 'none']) : y?.kind || 'none';
    const room = y?.room || this.bodyRoom || 'the hall'; this.queue.push({ text: styled(pick(REASON[k] || REASON.none).replace('{who}', nm).replace('{room}', room), this.persona), at: t + 1 + R() * 2, pr: 9 });
  }
  /** Who broke me. I will remember that next round. */
  grudge(id: string) { this.bond[id] = (this.bond[id] || 0) + 0.4; }
  private after: { who: string; fake: boolean; mine: boolean } | null = null;
  /** Learn from the result: who pushed for a real toy, who defended a fake. */
  meetingEnd(out: P | null, votes: Record<string, string[]>) {
    this.stood = new Set([...this.stood].filter((id) => id === out?.id)); this.proof = this.proof && this.h.players.get(this.proof.who)?.alive ? this.proof : null; this.myRooms = []; this.queue = [];
    this.along = {}; for (const id in this.seen) this.seen[id].t -= 100; this.goal = null; this.pauseUntil = this.h.endAt + R() * 1.5; this.thinkAt = 0;
    for (const id of this.dead) this.clear(id);
    for (const v of votes[this.me.id] || []) if (v !== '?') this.bond[v] = (this.bond[v] || 0) + 0.15; if (out && this.me.alive) this.after = { who: out.id, fake: out.role === 'fake', mine: (votes[out.id] || []).includes(this.me.id) };
    if (!out) return; this.dead.add(out.id);
    if (this.h.settings.confirmEject && this.me.role === 'toy') {
      const fake = out.role === 'fake'; if (!fake) this.clear(out.id); else for (const p of this.piles) if (p.who.includes(out.id)) { for (const v of p.who) if (v !== out.id) this.blame(v, -p.w, 'none'); p.who = []; }
      for (const v of votes[out.id] || []) if (v in this.sus) this.blame(v, fake ? -0.7 : 0.35, 'pushed');
      if (fake) { for (const k in votes) if (k !== out.id && k !== 'skip') for (const v of votes[k]) this.blame(v, 0.3, 'pushed'); }
      else for (const s in this.pushed) if (this.pushed[s] === out.id) this.blame(s, 0.55, 'pushed');
    }
  }

  // ---------- lobby ----------
  private lobbyGoal: V2 | null = null; private lobbyAt = 0;
  private playTill = 0;
  private lobby(dt: number) {
    const me = this.me, t = this.h.t; me.moving = false;
    if (t < this.playTill) { // run round behind the ball, then kick it at a goal
      const b = this.h.ball, side = me.id < 'bot-5' ? 1 : -1, a = Math.atan2(-b.y, side * 6.6 - b.x), ax = b.x - Math.cos(a) * 1.1, ay = b.y - Math.sin(a) * 1.1, behind = dist(ax, ay, me.x, me.y) < 0.5 || dist(b.x, b.y, me.x, me.y) < 0.95;
      this.lobbyGoal = behind ? [b.x, b.y] : [ax, ay]; const [gx, gy] = this.lobbyGoal, r = Math.hypot(gx, gy); if (r > 6.2) this.lobbyGoal = [gx * 6.2 / r, gy * 6.2 / r];
    }
    if (this.lobbyGoal) {
      const [x, y] = this.lobbyGoal, d = dist(x, y, me.x, me.y);
      if (d < 0.25) { this.lobbyGoal = null; this.lobbyAt = t + 1 + R() * 6; }
      else { const s = Math.min(d, BASE_SPEED * 0.6 * dt); me.x += ((x - me.x) / d) * s; me.y += ((y - me.y) / d) * s; me.a = Math.atan2(y - me.y, x - me.x); me.moving = true; }
    } else if (t > this.lobbyAt) { const a = R() * 6.28, r = 1.8 + R() * 4; if (R() < 0.3) { this.playTill = t + 4 + R() * 5; this.lobbyGoal = [me.x, me.y]; } else if (R() < 0.5) this.lobbyGoal = [Math.cos(a) * r, Math.sin(a) * r]; else { me.a = R() * 6.28; if (R() < 0.3) this.h.emote(me, pick([0, 1, 5])); this.lobbyAt = t + 2 + R() * 5; } }
    if (this.reply && t > this.reply.at) { this.h.chat(me, this.reply.text); this.reply = null; }
  }
  private reply: { text: string; at: number } | null = null;
  lobbyHear(p: P, text: string) { if (R() > 0.45 * this.persona.chatty) return; const r = lobbyReply(text, p.name); if (r) this.reply = { text: styled(r, this.persona), at: this.h.t + 1.2 + R() * 3 }; }
}
