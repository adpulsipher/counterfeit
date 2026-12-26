import { Spectacle } from './spectacle';
import { RoyaleView } from './royale';
import { beam, charge, dances, grace, lit } from '../sim/modes';
import * as THREE from 'three';
import type { Engine } from '../render/engine';
import type { Input } from './input';
import type { Session } from '../net/session';
import { World } from '../core/world';
import { MAPS } from '../maps'; import { LOBBY } from '../maps/lobby';
import { dist, clamp, angLerp } from '../core/geom';
import { Toy, brokenToy } from '../render/toy';
import { cv } from '../render/materials';
import { BASE_SPEED } from '../sim/host';
import { COLORS } from '../data/items';
import { type FromHost, type LobbyPlayer, type Settings, type Phase, type Role, type MyTask, type Sab, type Body, type Meeting, type ToHost, type Act, DEFAULTS, EMOTES, F } from '../sim/protocol';
import type { MapDef, Station } from '../maps/types';
import { sfx } from '../audio/sfx';
import { profile } from './profile';

interface Ent { id: string; toy: Toy; key: string; buf: { t: number; x: number; y: number; a: number; f: number; s: number }[]; x: number; y: number; a: number; f: number; seat: number; sp: number; vis: boolean; step: number; stepN: number; label: HTMLElement; bub: HTMLElement; bubT: number; down: number; /** 1 when it stands on the bare floor as an object. */ low: number; fade: number }
export type StateMsg = Extract<FromHost, { k: 'state' }>;
export type Use = { t: 'task'; st: Station; task: string; name: string } | { t: 'cams' } | { t: 'button' } | { t: 'fix'; i: number; kind: Sab['kind'] } | { t: 'ride'; seat: number } | { t: 'off' } | { t: 'hide'; id: number } | null;
/** What each toy round the lobby rug does when you play with it. */
export const POKE: Record<string, [string, string]> = { bear: ['Hug the bear', 'feathers'], nightlight: ['Tap the nightlight', 'fireworks'], robot: ['Wind the robot', 'springs'], drum: ['Bang the drum', 'popcorn'], rocket: ['Launch the rocket', 'fireworks'], blockstack: ['Topple the blocks', 'buttons'], duck: ['Squeak the duck', 'feathers'], marblejar: ['Shake the marbles', 'marbles'], jack: ['Pop the jack', 'confetti'], horse: ['Rock the horse', 'butterflies'], spool: ['Spin the spool', 'buttons'] };
let lobbyWorld: World | null = null; const worlds = new Map<string, World>(); const getWorld = (d: MapDef) => { let w = worlds.get(d.id); if (!w) worlds.set(d.id, (w = new World(d))); return w; };

/** This player's view of the game: predicts their own movement, smooths everyone else, and works out what they can do. */
import {Pickup} from '../render/pickup';
import {carried,watching} from '../sim/awake';
export class Game {
  private pickup=new Pickup();
  private spectacle = new Spectacle(this); /** Toy Royale's own rules, while a round of it is on. */ br?: RoyaleView;
  me = ''; players: LobbyPlayer[] = []; settings: Settings = { ...DEFAULTS }; phase: Phase = 'lobby'; role: Role = 'toy'; fakes: string[] = []; tasks: MyTask[] = []; dead = false; inGame = false; world!: World; map!: MapDef;
  st: StateMsg | null = null; meeting: Meeting | null = null; t0 = 0; playAt = 0; x = 0; y = 2; a = Math.PI / 2; kc = 0; private kcAt = 0; vent = -1; seat = -1; cams = false; busy = false; inspectT = 0;
  use: Use = null; target: string | null = null; body: Body | null = null; hole = -1; ents = new Map<string, Ent>(); private off: number | null = null; private bodies = new Map<number, THREE.Group>(); private sendT = 0; private last = ''; private bob = 0; private steps = 0; private vx = 0; private vy = 0; private marks: THREE.Sprite[] = []; private labels: HTMLElement; private heart = 0; view: 'top' | 'first' = 'top'; private stampFx = 0; camRects: { x: number; y: number; w: number; h: number }[] = []; private visionNow = 9; private alarmT = 0; private hearT = 0; onHear: (id: string, v: number) => void = () => {}; talking: (id: string) => boolean = () => false; private holeArrows: { id: number; el: HTMLElement }[] = [];
  /** Rooms I have been in since the last meeting, newest last, and what each player has put on record in this one. */
  /** Who last said something about me, so "you" in my reply means them. */
  asker = '';
  trail: string[] = []; notes: Record<string, { room?: string; with?: string; by: Set<string>; ok: Set<string> }> = {};
  onVent: (id: number) => void = () => {};
  constructor(public e: Engine, public input: Input, public session: Session) { this.labels = document.createElement('div'); this.labels.className = 'labels'; document.getElementById('ui')!.before(this.labels); this.toLobby(); }
  get now() { return performance.now() / 1000 + (this.off ?? 0); }
  get gt() { return this.now - this.t0; }
  get alive() { return this.inGame && !this.dead; }
  get killLeft() { return Math.max(0, this.kc - (performance.now() / 1000 - this.kcAt)); }
  get doors() { return this.st?.doors || []; }
  get first() { return this.view === 'first'; }
  get frozen() { return this.inGame && this.settings.mode !== 'classic' && this.role === 'fake' && this.now < this.playAt + grace(this.settings.mode,this.settings.hideTime); }
  /** Prop Hunt: smoke I have left, when my last one clears, and when I can move again. */
  get smoke(): [number, number, number] { return this.st?.arena?.smoke?.[this.me] || [0, 0, 0]; }
  /** Seconds I still have to run, or have to stay frozen as my shape, or cannot see. */
  get smokeRun() { return this.dead ? 0 : Math.max(0, this.smoke[1] - this.now); }
  get stuckFor() { return this.dead || this.smokeRun > 0 ? 0 : Math.max(0, this.smoke[2] - this.now); }
  get blindFor() { return this.dead ? 0 : Math.max(0, (this.st?.arena?.blind?.[this.me] || 0) - this.now); }
  player(id: string) { return this.players.find((p) => p.id === id); }
  send(m: ToHost) { this.session.send(m); }
  setView(v: 'top' | 'first') { const r = this.settings.camera; this.view = this.inGame && r !== 'choice' ? r : v; this.input.first = this.first; if (this.first) this.input.yaw = this.a; else if (this.input.locked) document.exitPointerLock(); this.e.snap = true; document.body.classList.toggle('fp', this.first); }

  toLobby() {
    this.inGame = false; this.dead = false; this.st = null; this.meeting = null; this.fakes = []; this.role = 'toy'; this.tasks = []; this.vent = this.seat = -1; this.cams = false; this.busy = false; this.phase = 'lobby'; this.world = lobbyWorld ||= new World(LOBBY); this.map = LOBBY; this.e.loadMap(this.world); this.clearEnts(); this.setView(profile.prefs.view); this.setMarks();
  }
  private clearEnts() { this.pickup.clear(); this.br?.dispose(); this.br = undefined; this.spectacle.reset(); for (const e of this.ents.values()) this.dropEnt(e); this.ents.clear(); for (const b of this.bodies.values()) { b.userData.dispose?.(); b.removeFromParent(); } this.bodies.clear(); }
  private dropEnt(e: Ent) { e.toy.dispose(); e.label.remove(); e.bub.remove(); }
  showLabels(on: boolean) { this.labels.style.display = on ? '' : 'none'; }
  dispose() { this.clearEnts(); this.labels.remove(); for (const m of this.marks) m.removeFromParent(); }

  // ---------- messages ----------
  onMsg(m: FromHost) {
    switch (m.k) {
      case 'welcome': this.me = m.id; this.sync(m.t, true); break;
      case 'lobby': this.players = m.players; if (!this.inGame) this.settings = m.settings; if (this.inGame && m.phase === 'lobby') { this.settings = m.settings; this.toLobby(); } this.phase = m.phase; break;
      case 'begin': this.sync(m.t, true); this.inGame = true; this.trail = []; this.notes = {}; this.dead = !!m.ghost; this.settings = m.settings; this.role = m.role; this.fakes = m.fakes; this.tasks = m.tasks; this.players = m.players; this.playAt = m.playAt; this.t0 = m.t; this.x = m.x; this.y = m.y; this.st = null; this.phase = 'intro'; this.map = MAPS[m.settings.map]; this.world = getWorld(this.map); this.e.loadMap(this.world); this.clearEnts(); if (m.settings.mode === 'royale') this.br = new RoyaleView(this); this.vent = this.seat = -1; this.a = Math.atan2(this.map.button.y - m.y, this.map.button.x - m.x); this.setView(profile.prefs.view); this.input.yaw = this.a; this.input.pitch = -0.05; this.setMarks(); break;
      case 's': this.snap(m); break;
      case 'br': this.br?.on(m.ev); break;
      case 'state': { const o = this.st; if(m.sab&&!o?.sab)for(const e of this.ents.values())e.toy.react('panic');
        this.st = m; this.phase = m.phase; this.syncBodies(m.bodies); this.seat = -1; for (const s in m.seats) if (m.seats[s] === this.me) this.seat = +s; if (o && o.meetAt === m.meetAt && JSON.stringify(o.doors) !== JSON.stringify(m.doors) && m.doors.length) sfx.door(); if (m.phase !== 'meeting') this.meeting = m.phase === 'play' ? null : this.meeting; this.setMarks(); break; }
      case 'tp': this.x = m.x; this.y = m.y; this.e.snap = true; if (this.phase !== 'lobby') { const b = this.map.button; if (this.phase === 'meeting' || this.phase === 'eject') { this.a = Math.atan2(b.y - m.y, b.x - m.x); this.input.yaw = this.a; } } this.last = ''; break;
      case 'role': if (m.role !== this.role) sfx.reveal(true); this.role = m.role; this.fakes = m.fakes; break;
      case 'killed': this.dead = true; this.vent = this.seat = -1; this.cams = false; break;
      case 'mytasks': this.ents.get(this.me)?.toy.react('win'); this.tasks = m.tasks; this.setMarks(); break;
      case 'claim': if ('who' in m.act && m.act.who === this.me && m.id !== this.me) this.asker = m.id; this.note(m.id, m.act); break;
      case 'meet': if (!this.meeting) { this.notes = {}; this.asker = ''; } this.meeting = m.m; this.phase = 'meeting'; this.syncBodies([]); if (m.m.dead.includes(this.me)) this.dead = true; this.cams = false; this.vent = -1; break;
      case 'eject': if (m.out === this.me) this.dead = true; this.phase = 'eject'; this.trail = []; break;
      case 'over': this.phase = 'end'; break;
      case 'emote': if(m.e>=8){this.spectacle.dance(m.id,m.e-8,m.at??this.now);this.bubble(m.id,dances[m.e-8]||'Dance',1.5);break;} this.bubble(m.id, EMOTES[m.e] || '👋', 2.4); break;
      case 'fx': this.fxEvent(m); break;
      case 'chat': if (this.phase === 'lobby' || (this.phase === 'play' && m.ghost)) this.bubble(m.id, m.text, Math.min(7, 2.4 + m.text.length * 0.05)); break;
    }
  }
  private note(from: string, a: Act) {
    const of = (id: string) => (this.notes[id] ||= { by: new Set(), ok: new Set() });
    if (a.a === 'loc') { const n = of(from); n.room = a.room; n.with = a.with; }
    else if (a.a === 'sus' || a.a === 'vote' || a.a === 'saw' || a.a === 'doubt') { of(a.who).by.add(from); of(a.who).ok.delete(from); }
    else if (a.a === 'own') of(from).by.add(from);
    else if (a.a === 'vouch') { of(a.who).ok.add(from); of(a.who).by.delete(from); }
  }
  private sync(t: number, hard = false) { const o = t - performance.now() / 1000; if (this.off === null || hard || Math.abs(o - this.off) > 1.5) this.off = o; else if (o > this.off) this.off += (o - this.off) * 0.25; else this.off += (o - this.off) * 0.01; }
  private snap(m: Extract<FromHost, { k: 's' }>) {
    this.sync(m.t); this.kc = m.kc; this.kcAt = performance.now() / 1000; if (m.b) this.ball = m.b; if (!this.inGame && this.phase !== 'lobby') return; const seen = new Set<string>();
    for (const [id, x, y, a, f, s] of m.p) {
      seen.add(id); if (id === this.me) { this.dead = !!(f & F.GHOST); const v = !!(f & F.VENT); if (v && this.vent < 0) { this.vent = this.nearHole(x, y); this.x = x; this.y = y; } else if (v) this.vent = this.nearHole(this.x, this.y); else if (this.vent >= 0) this.vent = -1; const e = this.ent(id); if (e) { e.f = f; e.seat = s; } continue; }
      const e = this.ent(id); if (!e) continue; const L = e.buf[e.buf.length - 1]; if (L && (dist(L.x, L.y, x, y) > 4 || (L.f & F.VENT) !== (f & F.VENT))) e.buf = []; e.buf.push({ t: m.t, x, y, a, f, s }); if (e.buf.length > 14) e.buf.shift(); if (e.buf.length === 1 && !(f & F.VENT)) { e.x = x; e.y = y; e.a = a; e.toy.followPal(0, x, y, a, true); }
    }
    for (const [id, e] of this.ents) if (!seen.has(id)) { this.dropEnt(e); this.ents.delete(id); }
  }
  private nearHole(x: number, y: number) { let b = -1, m = 3; for (const v of this.map.vents) { const d = dist(v.x, v.y, x, y); if (d < m) { m = d; b = v.id; } } return b; }
  private ent(id: string): Ent | null {
    const p = this.player(id); if (!p) return null; const key = JSON.stringify(p.cos) + p.name; let e = this.ents.get(id); if (e && e.key === key) return e; const mk = (c: string) => { const d = document.createElement('div'); d.className = c; this.labels.append(d); return d; };
    const toy = new Toy(p.cos).shadows(false); this.e.scene.add(toy.root); if (toy.pal) this.e.scene.add(toy.pal); if (e) { e.toy.dispose(); e.toy = toy; e.key = key; e.label.textContent = p.name; toy.followPal(0, e.x, e.y, e.a, true); return e; }
    e = { id, toy, key, buf: [], x: id === this.me ? this.x : 0, y: id === this.me ? this.y : 0, a: 0, f: 0, seat: -1, sp: 0, vis: true, step: 0, stepN: 0, label: mk('nm'), bub: mk('bub'), bubT: 0, down: 0, fade: 1, low: 0 }; e.label.textContent = p.name; toy.followPal(0, e.x, e.y, 0, true); this.ents.set(id, e); toy.react('spawn'); return e;
  }
  bubble(id: string, text: string, secs: number) { const e = this.ents.get(id); if (!e) return; e.bub.textContent = text; e.bub.classList.toggle('big', [...text].length <= 2); e.bubT = secs; }
  private syncBodies(list: Body[]) { for (const [id, g] of this.bodies) if (!list.some((b) => b.id === id)) { g.userData.dispose?.(); g.removeFromParent(); this.bodies.delete(id); } for (const b of list) if (!this.bodies.has(b.id)) { const g = brokenToy(b.cos); g.position.set(b.x, 0, b.y); g.rotation.y = -b.a; this.e.scene.add(g); this.bodies.set(b.id, g); } }
  /** The lobby's ball, and which toy around the rug is close enough to play with. */
  ball: [number, number] = [0, 2.6]; near = -1; onFun: (e: 'poke' | 'goal', m: Extract<FromHost, { k: 'fx' }>) => void = () => {};
  poke() { if (this.near >= 0) this.send({ k: 'poke', i: this.near }); }
  private fxEvent(m: Extract<FromHost, { k: 'fx' }>) {
    if (m.e === 'poke' || m.e === 'goal') {
      if (this.inGame) return; const k = m.e === 'goal' ? 'fireworks' : POKE[LOBBY.props[m.n!]?.k]?.[1] || 'confetti'; this.e.fx.burst(k, m.x * 0.94, m.y * 0.94, '#ffd84a');
      if (m.e === 'poke') { this.spectacle.hopToy(m.n!); sfx.note((m.n! * 3) % 8); if (LOBBY.props[m.n!].k === 'rocket') sfx.vent(); else sfx.pop(); } else { this.e.fx.burst('confetti', 0, 0, '#fff'); sfx.task(); } this.onFun(m.e, m); return;
    }
    const d = dist(m.x, m.y, this.x, this.y), v = this.dead || (d < this.visionNow * 1.15 && this.world.los(this.x, this.y, m.x, m.y, this.gt, this.doors)), c = m.id ? this.player(m.id)?.cos : null; if (!v && d > 5) return;
    if (m.e === 'kill' && c) { if (m.f) this.spectacle.takedown(m.f, c, m.x, m.y); if(m.id)this.ents.get(m.id)?.toy.react('break'); this.e.fx.burst(c.brk, m.x, m.y, COLORS[c.color].hex); if (m.id !== this.me) sfx.kill(); if (profile.prefs.shake) { this.e.shake = 0.6; this.e.hit = 1; } }
    if (m.e === 'convert') { this.e.fx.burst('springs', m.x, m.y, '#fff'); const e = m.id && this.ents.get(m.id); if (e) e.down = 2.5; sfx.kill(); if (profile.prefs.shake) this.e.shake = 0.5; }
    if (m.e === 'smoke') { const n = this.settings.blind; for (let i = 0; i < 34; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 2.6; this.e.fx.add('puff', m.x + Math.cos(a) * r * 0.35, 0.3 + Math.random() * 1.1, m.y + Math.sin(a) * r * 0.35, ['#e9e2f4', '#cfc3e2', '#b8a9d2'][i % 3], { vx: Math.cos(a) * r * 0.5, vz: Math.sin(a) * r * 0.5, vy: 0.25, max: n * (0.75 + Math.random() * 0.4), s: 1.5, grow: 0.8 }); } sfx.vent(); if (m.id === this.me && profile.prefs.shake) this.e.shake = 0.25; }
    if (m.e === 'pad') { this.e.fx.burst('fireworks', m.x, m.y, this.map.zone?.shine || '#fff'); sfx.vent(); }
    if (m.e === 'vent') { for (let i = 0; i < 7; i++) this.e.fx.add('puff', m.x + (Math.random() - 0.5), 0.2, m.y + (Math.random() - 0.5), '#c9b9d8', { vy: 0.7, max: 0.8, s: 0.5, grow: 0.8 }); sfx.vent(); }
  }

  // ---------- abilities ----------
  /** Midnight: how strong my flashlight is right now, and how full its battery is. */
  get beam() { return beam(this.st?.arena?.bat?.[this.me], this.now, this.settings.battery); }
  get battery() { return charge(this.st?.arena?.bat?.[this.me], this.now, this.settings.battery); }
  private vision() { const s = this.settings; if (!this.inGame) return 14; if (this.blindFor > 0) return 1.1; let r = this.br ? this.map.royale?.sight ?? 13 : 8.6 * (this.role === 'fake' ? s.fakeVision : s.toyVision); if (this.role !== 'fake' && this.st?.sab?.kind === 'lights') r *= 0.36; if (this.map.moon) r *= 0.72 + 0.6 * this.world.moonAt(this.x, this.y, this.gt); return r; }
  sees(x: number, y: number) {
    if (this.dead || !this.inGame || this.br?.air) return true; if (this.blindFor > 0) return false; if(this.settings.mode==='midnight'&&!lit(this.x,this.y,this.a,x,y,this.beam))return false; const d = dist(this.x, this.y, x, y); if (this.first) return d < this.visionNow * 1.65 || (!!this.map.moon && d < 15 && this.world.moonAt(x, y, this.gt) > 0.5); if (d < 0.7) return true; let r = this.visionNow; if (this.map.moon && this.world.moonAt(x, y, this.gt) > 0.5) r = Math.max(r, 15); return d < r * 0.97 && this.world.los(this.x, this.y, x, y, this.gt, this.doors);
  }
  def(id: string) { return this.map.tasks.find((t) => t.id === id)!; }
  station(id: string) { return this.map.stations.find((s) => s.id === id)!; }
  fixPoints() { const s = this.st?.sab, f = this.map.fix; if (!s) return []; return s.kind === 'lights' ? [f.lights] : s.kind === 'radio' ? [f.radio] : s.kind === 'hold' ? f.hold : f.purge.map((p, i) => (s.done?.[i] ? null : p)); }
  private scan() {
    this.use = null; this.target = null; this.body = null; this.hole = -1; if (!this.inGame || this.phase !== 'play') return; if (this.br) { this.br.scan(); if (this.br.air) return; } const X = this.x, Y = this.y, S = this.settings; if (this.vent >= 0) return;
    if (this.seat >= 0) { this.use = { t: 'off' }; }
    else {
      let best = 2.35; const near = (x: number, y: number, r = 2.35) => { const d = dist(X, Y, x, y); return d < Math.min(r, best + 1e-6) ? d : -1; };
      for (const t of this.tasks) { if (t.done) continue; const st = this.station(this.def(t.id).steps[t.step]), d = near(st.x, st.y); if (d >= 0) { best = d; this.use = { t: 'task', st, task: t.id, name: this.def(t.id).name }; } }
      if (!this.dead) {
        const c = this.map.camDesk; let d = near(c.x, c.y, 2.3); if (d >= 0 && !this.use && S.mode === 'classic') { best = d; this.use = { t: 'cams' }; }
        const b = this.map.button; d = near(b.x, b.y, 2.35); if (d >= 0 && !this.use && S.mode === 'classic') { best = d; this.use = { t: 'button' }; }
        if (this.map.train && !this.use) for (let i = 0; i < this.world.seatCount(); i++) { if (this.st?.seats[i]) continue; const q = this.world.seatPos(i, this.gt), e = near(q.x, q.y, 2); if (e >= 0) { best = e; this.use = { t: 'ride', seat: i }; } }
        best = 9; const sab = this.st?.sab; if (sab) this.fixPoints().forEach((p, i) => { if (!p) return; const e = near(p.x, p.y, 2.4); if (e >= 0) { best = e; this.use = { t: 'fix', i, kind: sab.kind }; } });
      }
    }
    if (this.dead) return; if (this.br) { this.target = this.br.near; return; }
    if (S.mode === 'classic') { let m = 3.4; for (const b of this.st?.bodies || []) { const d = dist(X, Y, b.x, b.y); if (d < m && this.sees(b.x, b.y)) { m = d; this.body = b; } } }
    if (this.role === 'fake' || (S.mode === 'hide' && this.role === 'toy')) { let m = 1.7; if (!(S.mode !== 'classic' && this.role === 'fake') && this.seat < 0) for (const v of this.map.vents) { const d = dist(X, Y, v.x, v.y); if (d < m && !v.box) { m = d; this.hole = v.id; } } }
    if (this.hole < 0 && this.seat < 0) for (const v of this.map.vents) if (v.box && dist(X, Y, v.x, v.y) < 1.7) this.hole = v.id;
    if (this.role === 'fake') { let m = S.killRange; for (const e of this.ents.values()) { if (e.id === this.me || this.fakes.includes(e.id) || e.f & (F.GHOST | F.VENT | F.DOWN) || !e.vis) continue; const d = dist(X, Y, e.x, e.y); if (d < m && this.world.los(X, Y, e.x, e.y, this.gt, this.doors)) { m = d; this.target = e.id; } } }
  }
  ventLinks() { return this.vent >= 0 ? this.map.vents[this.vent].links : []; }
  enterVent(id: number) { this.send({ k: 'vent', id }); const v = this.map.vents[id]; this.vent = id; this.x = v.x; this.y = v.y; const r = this.world.roomAt(v.x, v.y); if (r && this.first) { const c = this.world.center(r.id); this.input.yaw = Math.atan2(c[1] - v.y, c[0] - v.x); this.input.pitch = 0; } }

  // ---------- frame ----------
  private setMarks() {
    if (!this.marks.length) { const mk = (bg: string, ch: string) => cv(128, 128, (c) => { c.fillStyle = 'rgba(30,15,45,.55)'; c.beginPath(); c.arc(64, 60, 48, 0, 7); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(64, 54, 45, 0, 7); c.moveTo(48, 92); c.lineTo(80, 92); c.lineTo(64, 122); c.fill(); c.strokeStyle = '#fff4e0'; c.lineWidth = 6; c.beginPath(); c.arc(64, 54, 38, 0, 7); c.stroke(); c.fillStyle = '#fff4e0'; c.font = '58px "Londrina Solid",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 64, 58); }); const T = [mk('#e8912c', '!'), mk('#d9433b', '!')]; for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T[i < 10 ? 0 : 1], depthTest: false, transparent: true, toneMapped: false })); s.renderOrder = 8; s.visible = false; this.marks.push(s); } }
    for (const m of this.marks) { if (!m.parent) this.e.scene.add(m); m.userData.p = null; } if (!this.inGame) return; let i = 0; for (const t of this.tasks) { if (t.done || i > 9) continue; const s = this.station(this.def(t.id).steps[t.step]); this.marks[i++].userData.p = [s.x, s.y]; } if (this.st?.sab && !this.dead) this.fixPoints().forEach((p, k) => { if (p) this.marks[10 + k].userData.p = [p.x, p.y]; });
  }
  frame(dt: number) {
    this.near = -1; if (!this.inGame) { let m = 1.75; LOBBY.props.forEach((p, i) => { const d = dist(p.x, p.y, this.x, this.y); if (d < m) { m = d; this.near = i; } }); }
    const now = this.now, gt = this.gt, W = this.world, first = this.first; const watch=this.st?.arena?.watch;
    this.pickup.begin();
    const canMove = !carried(watch,this.me,now)&&(this.phase === 'play' || this.phase === 'lobby') && this.vent < 0 && this.seat < 0 && !this.frozen && !this.stuckFor && !this.cams && !(this.phase === 'lobby' && this.inGame); let sp = 0;
    let me = this.ent(this.me); const down = !!(me && me.f & F.DOWN);
    const br = this.br, air = !!br?.air; br?.control(dt);
    if (canMove && !down) {
      let [dx, dy] = this.busy ? [0, 0] : this.input.dir(first); if (br && !this.dead) [dx, dy] = br.dir(dx, dy); let v = BASE_SPEED * (this.inGame ? this.settings.speed : 1); if (this.inGame && this.settings.mode !== 'classic' && this.role === 'fake') v *= br && !this.dead ? br.pace() : this.settings.mode === 'recall' ? 1 : (this.st?.end || 1e9) - now < 40 ? 1.14 : 1.03; v *= this.dead ? 1.25 : this.inGame && !air ? W.drag(this.x, this.y, gt) : 1; 
      // It takes a moment to get going and a moment to stop, but never goes faster than it is allowed to.
      { const tx = dx * v, ty = dy * v, k = br?.dashing||watch&&now>=watch.enter&&now<watch.leave&&!dx&&!dy ? 1 : 1 - Math.exp(-dt * (tx || ty ? 22 : 26)); this.vx += (tx - this.vx) * k; this.vy += (ty - this.vy) * k; const l = Math.hypot(this.vx, this.vy), top = l > v ? v / l : l < 0.08 && !tx && !ty ? 0 : 1; this.vx *= top; this.vy *= top; sp = l * top; }
      if (br?.aiming && !first && br.gun) this.a = br.face(this.a, dt); else if ((dx || dy) && !first) this.a = angLerp(this.a, Math.atan2(dy, dx), 1 - Math.exp(-dt * 13)); let mx = this.vx * dt, my = this.vy * dt; const ox = this.x, oy = this.y;
      if (this.dead || air) { this.x = clamp(this.x + mx, W.minX, W.maxX); this.y = clamp(this.y + my, W.minY, W.maxY); } else { const [fx, fy] = this.inGame ? W.drift(this.x, this.y, gt) : [0, 0]; mx += fx * dt; my += fy * dt; if (mx || my || W.def.train || W.def.gear) [this.x, this.y] = W.move(this.x, this.y, mx, my, gt, this.doors); if (br) [this.x, this.y] = br.solid(W, this.x, this.y, gt); if (!this.inGame) { const d = Math.hypot(this.x, this.y); if (d > 6.35) { this.x *= 6.35 / d; this.y *= 6.35 / d; } } }
      if (dt > 0) sp = Math.min(sp, Math.hypot(this.x - ox, this.y - oy) / dt + 0.6); // up against a wall the feet slow down too
    } else this.vx = this.vy = 0;
    if (this.stuckFor) [this.x, this.y] = W.move(this.x, this.y, 0, 0, gt, this.doors); else if (first) this.a = this.input.yaw; if (this.seat >= 0 && W.def.train) { const q = W.seatPos(this.seat, gt); this.x = q.x; this.y = q.y; }
    if (sp > 0.3) { this.bob += dt * sp * 2.3; }
    this.sendT -= dt; const sig = `${this.x.toFixed(2)},${this.y.toFixed(2)},${this.a.toFixed(1)},${sp > 0.3 ? 1 : 0}`; if (this.sendT <= 0 && (this.phase === 'play' || this.phase === 'lobby') && (sig !== this.last || this.sendT < -0.6)) { this.sendT = 0.062; this.last = sig; this.send({ k: 'mv', x: +this.x.toFixed(3), y: +this.y.toFixed(3), a: +this.a.toFixed(2), m: sp > 0.3 ? 1 : 0 }); }
    this.visionNow += (this.vision() - this.visionNow) * Math.min(1, dt * 5); this.scan(); me = this.ents.get(this.me) || null;
    this.spectacle.frame();
    const rt = now - 0.13; let near = 99;
    for (const e of this.ents.values()) {
      const mine = e.id === this.me; let spd = 0;
      if (mine) { e.x = this.x; e.y = this.y; e.a = this.a; spd = sp; e.f = (e.f & ~F.GHOST) | (this.dead ? F.GHOST : 0); }
      else if (e.buf.length) { const B = e.buf; let i = B.length - 1; while (i > 0 && B[i - 1].t > rt) i--; const b = B[i], a = B[i - 1]; e.f = B[B.length - 1].f; e.seat = B[B.length - 1].s; if (a && b.t > a.t) { const k = clamp((rt - a.t) / (b.t - a.t), 0, 1.35); e.x = a.x + (b.x - a.x) * k; e.y = a.y + (b.y - a.y) * k; e.a = angLerp(e.a, b.a, 1 - Math.exp(-dt * 14)); spd = b.f & F.MOVE ? Math.max(1.5, dist(a.x, a.y, b.x, b.y) / (b.t - a.t)) : 0; } else { e.x = b.x; e.y = b.y; e.a = b.a; } }
      const fly = !!br && (mine ? air : !!(e.f & F.AIR)); let h = W.lift(e.x,e.y,gt) + (br ? br.up(e.id, fly, dt) : 0); if (e.seat >= 0 && W.def.train) { const q = W.seatPos(e.seat, gt); e.x = q.x; e.y = q.y; if (!mine) e.a = q.a; h = 0.42; spd = 0; } e.sp += (spd - e.sp) * Math.min(1, dt * 12); const ghost = !!(e.f & F.GHOST) && this.inGame, hidden = !!(e.f & F.VENT) && !(mine || this.role === 'fake' || this.dead) || (ghost && !this.dead) || (!mine && !e.buf.length);
      e.vis = !hidden && (mine || this.sees(e.x, e.y)); e.fade += ((e.vis ? 1 : 0) - e.fade) * Math.min(1, dt * 14); const show = e.fade > 0.05 && !hidden && !(first && !this.cams && (mine || dist(e.x, e.y, this.x, this.y) < 0.4)), T = e.toy; T.crowd(first && !this.cams && dist(e.x, e.y, this.x, this.y) < 1.3); T.root.visible = show; if (T.pal) T.pal.visible = show && !ghost && e.seat < 0 && !(e.f & F.VENT); if (this.cams && !hidden) { T.root.visible = !(e.f & F.VENT) && !ghost; }
      if (this.settings.mode === 'prop' && this.inGame) { const still = this.spectacle.shaped(e.id, e.sp, ghost); e.low = still ? Math.min(1, e.low + dt * 12) : Math.max(0, e.low - dt * 6); if (still && !mine) e.low = 1; h += (W.ground(e.x, e.y) - W.lift(e.x, e.y, gt)) * e.low; } else e.low = 0; // an object does not bob about
      if(watch&&carried(watch,e.id,now))h+=this.pickup.lift(this.e.scene,e.id,e.x,h,e.y,watch,now,show||mine);
      T.setGhost(ghost); br?.dress(e.id, T, fly, ghost); T.root.position.set(e.x, h - (e.f & F.VENT ? 0.75 : 0), e.y); if(!watch||!watching(watch,now)||ghost||e.sp>.25)T.update(dt, fly ? 0 : e.sp, e.a); if (mine && T.steps !== this.steps) { this.steps = T.steps; if (sp > 0.3 && !this.dead && !air) W.wet(e.x, e.y) > 0.1 ? sfx.wade(0.7) : sfx.step(0.62); } T.followPal(dt, e.x, e.y, e.a); if (e.down > 0 || e.f & F.DOWN) { e.down -= dt; T.root.rotation.z = 1.35; T.root.position.y = 0.35; } else T.root.rotation.z = 0; if (e.fade < 0.98) T.root.scale.setScalar(0.6 + 0.4 * e.fade); else T.root.scale.setScalar(1);
      if (show && e.vis && !ghost && e.sp > 0.6 && e.seat < 0 && !fly) { e.step += e.sp * dt; if (e.step > 0.46) { e.step = 0; if (W.wet(e.x, e.y) > 0.1) this.e.fx.splash(e.x - Math.cos(e.a) * 0.1, h + 0.13, e.y - Math.sin(e.a) * 0.1); const p = this.player(e.id); if (p && p.cos.trail !== 'none' && !(mine && first)) this.e.fx.trail(p.cos.trail, e.x, e.y, e.a, COLORS[p.cos.color].hex, e.stepN); e.stepN++; } }
      if (e.f & F.INSPECT && e.vis && Math.random() < dt * 9) this.e.fx.add('star', e.x + (Math.random() - 0.5) * 1.6, 0.3, e.y + (Math.random() - 0.5) * 1.6, '#9dff8a', { vy: 1.7, max: 1.1, s: 0.32, vr: 2 });
      if (this.inGame && this.settings.mode !== 'classic' && this.role === 'toy' && !this.dead && this.fakes.includes(e.id)) near = Math.min(near, dist(e.x, e.y, this.x, this.y));
      const disguised=this.spectacle.actor(e.id,e.sp,ghost);
      // names and speech
      const lab = !disguised && e.vis && !this.cams && !hidden && e.fade > 0.5 && !this.busy; let [sx, sy, sz] = [0, 0, 2]; if (lab && !(mine && first)) [sx, sy, sz] = this.e.project(e.x, h + 2.15, e.y); const on = sz < 1 && (!first || dist(e.x, e.y, this.x, this.y) < 11 && (dist(e.x, e.y, this.x, this.y) < 0.5 || W.los(this.x, this.y, e.x, e.y, gt, this.doors))); e.label.style.display = on ? '' : 'none'; if (on) { e.label.style.transform = `translate(-50%,-100%) translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; const cls = 'nm' + (!br && this.fakes.includes(e.id) && (this.role === 'fake' || this.settings.mode !== 'classic') ? ' bad' : '') + (this.target === e.id ? ' aim' : '') + (this.talking(e.id) ? ' talk' : '') + (ghost ? ' gone' : ''); if (e.label.className !== cls) e.label.className = cls; }
      e.bubT -= dt; const bo = on && e.bubT > 0; e.bub.style.display = bo ? '' : 'none'; if (bo) e.bub.style.transform = `translate(-50%,-100%) translate(${sx.toFixed(1)}px,${(sy - 20).toFixed(1)}px)`;
    }
    for (const g of this.bodies.values()) g.visible = this.cams || this.sees(g.position.x, g.position.z) && !this.spectacle.hides(g.position.x, g.position.z);
    br?.frame(dt);
    // heartbeat when a seeker is close
    if (near < 13) { this.heart -= dt; if (this.heart <= 0) { const k = 1 - near / 13; sfx.heart(0.35 + k * 0.65); this.heart = 1.25 - k * 0.75; } }
    const sab = this.st?.sab; if (sab?.end && this.phase === 'play') { this.alarmT -= dt; if (this.alarmT <= 0) { this.alarmT = 1.6; sfx.alarm(); } }
    this.hearT -= dt; if (this.hearT <= 0) { this.hearT = 0.12; this.hear(); }
    this.marks.forEach((m, i) => { const p = m.userData.p; m.visible = !!p && !this.cams && this.phase === 'play'; if (!m.visible) return; const d = dist(p[0], p[1], this.x, this.y), s = first ? clamp(d * 0.12, 0.26, 0.7) : 0.8; m.scale.setScalar(s * (d < 2.35 ? 1.25 : 1)); m.position.set(p[0], (first ? 1.9 : 2.2) + Math.sin(performance.now() / 300 + i) * 0.1, p[1]); (m.material as THREE.SpriteMaterial).opacity = first && !this.sees(p[0], p[1]) ? 0.25 : 1; if (first) m.visible = i >= 10 || d < 3 || (d < 14 && W.los(this.x, this.y, p[0], p[1] + 0.01, gt)); });
    const dim = this.inGame&&!this.dead&&this.settings.mode==='midnight'?.1:this.inGame&&!this.dead&&W.flicker(gt)<1?W.flicker(gt):sab?.kind === 'lights' ? (this.role === 'fake' || this.dead ? 0.75 : 0.42) : 1;
    if (this.cams && this.camRects.length) this.e.renderCams(dt, gt, this.doors, this.camRects); else this.e.renderWorld(dt, { view: this.view, x: this.x, y: this.y, yaw: this.input.yaw, pitch: this.input.pitch, bob: this.bob, vision: this.visionNow, all: this.dead || !this.inGame || air, up: me?.low ? (W.ground(this.x, this.y) - W.lift(this.x, this.y, gt)) * me.low : 0, ...(br ? br.camera(dt) : null), dim, gt, doors: this.doors, watched: (this.st?.cams || 0) > 0 });
    this.drawHoles(); this.drawLeads();
  }
  private drawHoles() {
    const L = this.ventLinks(); if (this.holeArrows.map((h) => h.id).join() !== L.join()) { this.holeArrows.forEach((h) => h.el.remove()); this.holeArrows = L.map((id) => { const el = document.createElement('button'); el.className = 'holearrow'; el.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12h13M12 5l7 7-7 7"/></svg>'; el.setAttribute('aria-label', 'Crawl to the next mouse hole'); el.onclick = () => this.onVent(id); this.labels.append(el); return { id, el }; }); }
    const o = this.first ? null : this.e.project(this.x, 0, this.y); for (const h of this.holeArrows) { const v = this.map.vents[h.id], a = Math.atan2(v.y - this.y, v.x - this.x) - (this.first ? this.input.yaw + Math.PI / 2 : 0), R = this.first ? 120 : 92, cx = o ? o[0] : innerWidth / 2, cy = o ? o[1] : innerHeight / 2; h.el.style.transform = `translate(-50%,-50%) translate(${cx + Math.cos(a) * R}px,${cy + Math.sin(a) * R}px) rotate(${a}rad)`; }
  }
  private leads: { el: HTMLElement; p: [number, number] | null }[] = [];
  /** Points at the nearest job, or at what has been sabotaged, while its marker is off the screen. */
  private drawLeads() {
    const M = this.marks, on = this.inGame && this.phase === 'play' && !this.cams && !this.busy && this.vent < 0 && !this.meeting, at = (m: THREE.Sprite) => m.userData.p as [number, number] | null, far = (p: [number, number]) => dist(p[0], p[1], this.x, this.y);
    const fix = on ? M.slice(10).map(at).filter((p) => !!p) as [number, number][] : [], jobs = on && !fix.length && this.role === 'toy' ? M.slice(0, 10).map(at).filter((p) => !!p) as [number, number][] : [];
    // Stay with the job it already points at unless another is clearly nearer, so the arrow does not swing about.
    const old = this.leads[0]?.p, near = jobs.sort((a, b) => far(a) - far(b))[0], same = old && jobs.find((p) => p[0] === old[0] && p[1] === old[1]), want = fix.length ? fix : near ? [same && far(same) < far(near) + 3 ? same : near] : [];
    while (this.leads.length < want.length) { const el = document.createElement('div'); el.className = 'lead'; el.innerHTML = '<i></i><b>!</b>'; this.labels.append(el); this.leads.push({ el, p: null }); }
    this.leads.forEach((l, i) => {
      const p = (l.p = want[i] || null); let show = !!p; if (p) {
        const w = innerWidth, h = innerHeight; let cx = w / 2, cy = h / 2, a: number;
        if (this.first) { const turn = Math.atan2(p[1] - this.y, p[0] - this.x) - this.input.yaw; a = turn - Math.PI / 2; show = far(p) > 3 && !(Math.cos(turn) > 0.88 && far(p) < 14 && this.world.los(this.x, this.y, p[0], p[1] + 0.01, this.gt)); }
        else { const [sx, sy] = this.e.project(p[0], 2.2, p[1]), [mx, my] = this.e.project(this.x, 0.8, this.y); show = sx < 30 || sx > w - 30 || sy < 30 || sy > h - 30; cx = mx; cy = my; a = Math.atan2(sy - my, sx - mx); }
        if (show) { const R = Math.min(w, h) * (h < 481 ? 0.36 : 0.3), c = fix.length ? 'lead bad' : 'lead'; l.el.style.transform = `translate(-50%,-50%) translate(${(cx + Math.cos(a) * R).toFixed(1)}px,${(cy + Math.sin(a) * R).toFixed(1)}px)`; (l.el.firstChild as HTMLElement).style.transform = `rotate(${a.toFixed(3)}rad)`; if (l.el.className !== c) l.el.className = c; }
      } const d = show ? '' : 'none'; if (l.el.style.display !== d) l.el.style.display = d;
    });
  }
  private hear() {
    const v = this.settings.voice; for (const p of this.players) { if (p.bot || p.id === this.me) continue; const e = this.ents.get(p.id); let k = 0;
      if (v === 'off') k = 0; else if (!this.inGame || this.phase === 'end') k = 1; else { const ghost = !!((e?.f || 0) & F.GHOST) || !!this.meeting?.dead.includes(p.id); if (ghost) k = this.dead ? 1 : 0; else if (this.phase !== 'play' || v === 'all') k = 1; else if (e && !(e.f & F.VENT && !this.dead)) { const d = dist(e.x, e.y, this.x, this.y); k = clamp(1.15 - d / 10, 0, 1) * (this.world.los(this.x, this.y, e.x, e.y, this.gt, this.doors) ? 1 : 0.35); } } this.onHear(p.id, k); }
  }
}
