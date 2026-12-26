import {watching} from './awake';
import { LOBBY } from '../maps/lobby';
import { Arena } from './arena';
import { combat, grace, lit } from './modes';
import { World, HALL } from '../core/world';
import { MAPS } from '../maps';
import type { MapDef, GameId } from '../maps/types';
import { dist, shuffle, clamp } from '../core/geom';
import { cleanCos, COLORS, type Cosmetics } from '../data/items';
import { MAX_PLAYERS } from '../config';
import { type Settings, type FromHost, type ToHost, type Phase, type Role, type MyTask, type Sab, type SabKind, type Body, type Meeting, type LobbyPlayer, type Reward, type Snap, type Act, DEFAULTS, cleanSettings, forMode, badGuys, evenly, roundLength, F } from './protocol';
import { BotMind, botIdentity, TOYS, topic } from './bots';
import { phrase } from './language'; import { understand, lexicon, type Talk } from './words';

const ACTS = ['found', 'saw', 'where', 'loc', 'last', 'vouch', 'sus', 'why', 'skip', 'vote', 'deny', 'agree', 'doubt', 'hi', 'own', 'with'];

export const BASE_SPEED = 4.4;
const HOLD_TIME = 45, PURGE_TIME = 55, SAB_CD = 28, DOOR_TIME = 9, DOOR_CD = 28;
export const TASK_TIME: Record<GameId, number> = { marble: 9, wind: 5, music: 9, sew: 7, shadow: 8, paint: 8, sticker: 6, domino: 8, magnet: 8, kaleido: 7, eye: 7, gears: 8, stuff: 6, slot: 10, mobile: 8, inspect: 8, pickup: 2.5, deliver: 2.5 };

export interface P {
  id: string; name: string; cos: Cosmetics; bot: boolean; uid: string; connected: boolean; goneAt: number;
  x: number; y: number; a: number; moving: boolean; alive: boolean; role: Role; playing: boolean;
  tasks: MyTask[]; kc: number; vent: number; inspect: number; cams: boolean; seat: number; meetingsLeft: number; lastMv: number; downUntil: number; /** What they earned in a game that ended while they were cut off. */ over?: FromHost; heard?: number;
  tasksDone: number; kills: number; goodVotes: number; wins: number; lastEmote: number; lastChat: number; ventUses: number; /** In a packing box: when it is time to come out. Otherwise: when they may hide again. */ boxAt: number; bank: number; mind?: BotMind;
}

export class Host {
  settings: Settings = { ...DEFAULTS };
  players = new Map<string, P>();
  phase: Phase = 'lobby';
  world!: World; map!: MapDef;
  t = 0; t0 = 0;
  hostId = '';
  sab: Sab | null = null; sabCd = 0; doors: Record<string, number> = {}; doorCd: Record<string, number> = {};
  bodies: Body[] = []; private bodyN = 0;
  meeting: Meeting | null = null; votes: Record<string, string> = {};
  playAt = 0; endAt = 0; roundEnd = 0; meetAt = 0; barShown = 0; barAt = 0; lastBar = 0;
  seats: Record<number, string> = {};
  tasksTotal = 0; tasksDone = 0;
  stateDirty = false; private snapT = 0; private stateT = 0; private seq = 0;
  /** Statistics for the balance simulator. */
  log: string[] = []; onOver?: (win: Role, why: string) => void;
  locked = false;
  arena = new Arena(this); private hunters = 1; even = { rest: 1, round: 1, work: 1 };

  constructor(private out: (id: string, m: FromHost) => void) {}

  // ---------- helpers ----------
  send(id: string, m: FromHost) { const p = this.players.get(id); if (p && !p.bot && p.connected) this.out(id, m); }
  all(m: FromHost, f?: (p: P) => boolean) { for (const p of this.players.values()) if (!p.bot && p.connected && (p.playing || this.phase === 'lobby' || m.k === 'lobby' || m.k === 'note') && (!f || f(p))) this.out(p.id, m); } // whoever is waiting for the next game hears nothing of this one
  get active() { return [...this.players.values()].filter((p) => p.playing); }
  alive() { return this.active.filter((p) => p.alive); }
  fakes() { return this.active.filter((p) => p.role === 'fake'); }
  doorList() { return Object.keys(this.doors); }
  get gt() { return this.t - this.t0; } // game clock that drives trains, belts and moonlight
  speedOf(p: P) {
    let s = BASE_SPEED * this.settings.speed; if (this.arena.br) return s * this.arena.br.pace(p);
    if (this.settings.mode === 'boss' && p.role === 'fake') s *= this.settings.bossSpeed;
    if (this.settings.mode !== 'classic' && p.role === 'fake') s *= this.settings.mode === 'recall' ? 1 : this.roundEnd - this.t < 40 ? 1.14 : 1.03;
    return s;
  }
  visionOf(p: P) {
    let r = this.arena.br ? this.map.royale?.sight ?? 13 : 8.6 * (p.role === 'fake' ? this.settings.fakeVision : this.settings.toyVision);
    if (p.role !== 'fake' && this.sab?.kind === 'lights') r *= 0.36;
    if (this.map.moon) r *= 0.72 + 0.6 * this.world.moonAt(p.x, p.y, this.gt);
    return r;
  }
  /** Can p see the point right now? Moonlit points are visible from further away. */
  sees(p: P, x: number, y: number) {
    if (this.arena.blind(p)) return false;
    if(this.settings.mode==='midnight'&&!lit(p.x,p.y,p.a,x,y,this.arena.beam(p)))return false;
    let r = this.visionOf(p);
    if (this.map.moon && this.world.moonAt(x, y, this.gt) > 0.5) r = Math.max(r, 15);
    const d = dist(p.x, p.y, x, y);
    return d < r && (d < 0.6 || this.world.los(p.x, p.y, x, y, this.gt, this.doorList()));
  }

  // ---------- players ----------
  addPlayer(id: string, name: string, cos: any, uid = id, bot = false): boolean {
    // someone who dropped out and came back keeps their seat
    if (!bot) for (const p of this.players.values()) if (p.uid === uid && !p.bot && p.id !== this.hostId && (!p.connected || this.t - (p.heard ?? this.t) > 3.5)) { // silent for longer than its heartbeat: the old line is dead
      this.players.delete(p.id); const old = p.id; p.id = id; p.connected = true; p.goneAt = 0; this.players.set(id, p); this.rename(old, id);
      if (this.hostId === old) this.hostId = id;
      this.out(id, { k: 'welcome', id, t: this.t }); this.lobbyChanged(); this.resume(p); return true;
    }
    if (this.players.size >= MAX_PLAYERS) {
      const b = !bot && [...this.players.values()].reverse().find((p) => p.bot && !p.playing);
      if (!b) { if (!bot) this.out(id, { k: 'no', why: 'This lobby is full.' }); return false; }
      this.players.delete(b.id);
    }
    const c = cleanCos(cos); c.color = this.freeColor(c.color);
    name = this.freeName(String(name || 'Toy').replace(/[<>\n\r]/g, '').trim().slice(0, 12) || 'Toy');
    const p: P = { id, name, cos: c, bot, uid, connected: true, goneAt: 0, x: 0, y: 0, a: 0, moving: false, alive: true, role: 'toy', playing: false, tasks: [], kc: 0, vent: -1, inspect: 0, cams: false, seat: -1, meetingsLeft: 0, lastMv: 0, downUntil: 0, tasksDone: 0, kills: 0, goodVotes: 0, wins: 0, lastEmote: 0, lastChat: 0, ventUses: 0, boxAt: 0, bank: 1 };
    this.players.set(id, p);
    if (!bot) {
      if (!this.hostId) this.hostId = id;
      this.out(id, { k: 'welcome', id, t: this.t });
      if (this.phase !== 'lobby') this.out(id, { k: 'note', text: 'A game is in progress. You will join when it ends.' });
    }
    if (this.phase === 'lobby') this.placeLobby(p);
    this.syncBots(); this.lobbyChanged();
    return true;
  }
  private rename(a: string, b: string) {
    this.arena.rename(a,b);
    for (const s in this.seats) if (this.seats[s] === a) this.seats[s] = b;
    for (const x of this.bodies) if (x.pid === a) x.pid = b;
    if (this.votes[a]) { this.votes[b] = this.votes[a]; delete this.votes[a]; }
    for (const k in this.votes) if (this.votes[k] === a) this.votes[k] = b;
    if (this.meeting) { const m = this.meeting; m.voted = m.voted.map((v) => (v === a ? b : v)); m.dead = m.dead.map((v) => (v === a ? b : v)); m.newDead = m.newDead.map((v) => (v === a ? b : v)); if (m.by === a) m.by = b; if (m.victim === a) m.victim = b; }
    for (const h of this.holders) if (h.has(a)) { h.set(b, h.get(a)!); h.delete(a); }
    for (const k in this.talks) if (this.talks[k].to === a) this.talks[k].to = b; if (this.talks[a]) { this.talks[b] = this.talks[a]; delete this.talks[a]; }
    for (const p of this.players.values()) { p.mind?.rename(a, b); if (p.over?.k === 'over') { const o = p.over, mv = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k === a ? b : k, v])); p.over = { ...o, roles: mv(o.roles), stats: mv(o.stats) }; } }
  }
  private freeColor(c: number) { const used = new Set([...this.players.values()].map((p) => p.cos.color)); for (let i = 0; i < COLORS.length; i++) { const k = (c + i) % COLORS.length; if (!used.has(k)) return k; } return c; }
  private freeName(n: string) { const used = new Set([...this.players.values()].map((p) => p.name.toLowerCase())); let o = n, i = 2; while (used.has(o.toLowerCase())) o = n.slice(0, 10) + ' ' + i++; return o; }
  removePlayer(id: string, kicked = false) {
    const p = this.players.get(id); if (!p) return;
    if (this.phase === 'lobby' || !p.playing || kicked) {
      this.players.delete(id); if (p.playing) { this.dropSeat(p); if (p.alive) this.gone(p); this.forgetTasks(p); this.everyoneVoted(); this.stateDirty = true; this.checkEnd(); } this.syncBots(); this.lobbyChanged(); return;
    }
    p.connected = false; p.goneAt = this.t; p.cams = false; p.moving = false; this.dropSeat(p); this.everyoneVoted(); this.lobbyChanged();
  }
  /** Someone who has gone for good must not leave tasks behind that nobody can finish. */
  private forgetTasks(p: P) { if (p.role !== 'toy') return; for (const t of p.tasks) if (!t.done) this.tasksTotal -= this.steps(t.id).length - t.step; p.tasks = p.tasks.filter((t) => t.done); }
  private gone(p: P) { if (p.role === 'fake' && !this.alive().some((q) => q !== p && q.role === 'fake')) this.quit = true; }
  private everyoneVoted() { const m = this.meeting; if (this.phase === 'meeting' && m && this.t >= m.voteAt && this.alive().every((q) => this.votes[q.id] || !q.connected)) m.end = Math.min(m.end, this.t + 1); }
  private resume(p: P) {
    if (this.phase === 'lobby') return;
    if (!p.playing) return;
    if (this.phase === 'end' && !p.over) { p.playing = false; this.send(p.id, { k: 'note', text: 'That game just ended. You are in the next one.' }); return; }
    this.dropSeat(p); p.vent = -1; p.inspect = 0; p.cams = false; // their screen starts afresh, so they do too
    this.send(p.id, { k: 'begin', t: this.t, settings: this.settings, role: p.role, fakes: this.knownFakes(p), tasks: p.tasks, x: p.x, y: p.y, playAt: this.playAt, players: this.lobbyList(), ghost: !p.alive }); this.arena.br?.full(p);
    if (this.meeting) this.send(p.id, { k: 'meet', m: this.meeting });
    if (p.over) { this.send(p.id, p.over); p.over = undefined; }
    this.stateDirty = true;
  }
  syncBots() {
    if (this.phase !== 'lobby') return;
    const humans = [...this.players.values()].filter((p) => !p.bot).length, bots = [...this.players.values()].filter((p) => p.bot);
    const want = Math.min(Math.max(this.settings.mode==='boss'?this.settings.bosses:0,this.settings.bots), MAX_PLAYERS - humans);
    while (bots.length > want) this.players.delete(bots.pop()!.id);
    for (let n = bots.length; n < want; n++) {
      const b = botIdentity(new Set([...this.players.values()].map((p) => p.name)));
      const id = 'b' + (++this.seq).toString(36);
      const c = cleanCos(b.cos); c.color = this.freeColor(c.color);
      const p: P = { id, name: b.name, cos: c, bot: true, uid: id, connected: true, goneAt: 0, x: 0, y: 0, a: 0, moving: false, alive: true, role: 'toy', playing: false, tasks: [], kc: 0, vent: -1, inspect: 0, cams: false, seat: -1, meetingsLeft: 0, lastMv: 0, downUntil: 0, tasksDone: 0, kills: 0, goodVotes: 0, wins: 0, lastEmote: 0, lastChat: 0, ventUses: 0, boxAt: 0, bank: 1 };
      p.mind = new BotMind(this, p, b.persona);
      this.players.set(id, p); this.placeLobby(p);
    }
    this.spreadToys();
  }
  /** No bot is ever the same toy as anyone else, while there are toys to go round. People keep what they picked. */
  private spreadToys() {
    const used = new Set([...this.players.values()].filter((p) => !p.bot).map((p) => p.cos.toy));
    for (const p of this.players.values()) if (p.bot) {
      if (used.has(p.cos.toy)) { const free = TOYS.filter((t) => !used.has(t)); if (free.length) p.cos = { ...p.cos, toy: free[Math.floor(Math.random() * free.length)] }; }
      used.add(p.cos.toy);
    }
  }
  private placeLobby(p: P) { const a = Math.random() * 6.28, r = 2.6 + Math.random() * 1.6; p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.a = Math.random() * 6; }
  lobbyList(): LobbyPlayer[] { return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, cos: p.cos, bot: p.bot, host: p.id === this.hostId, away: !p.connected, wins: p.wins })); }
  lobbyChanged() { this.all({ k: 'lobby', players: this.lobbyList(), settings: this.settings, phase: this.phase }); }
  knownFakes(p: P) { if(combat(this.settings.mode))return this.active.filter(q=>!this.enemy(p,q)).map(q=>q.id); return p.role === 'fake' || this.settings.mode !== 'classic' ? this.fakes().map((f) => f.id) : []; }

  // ---------- game start ----------
  start(): boolean {
    if (this.phase !== 'lobby') return false;
    this.syncBots();
    const list = [...this.players.values()].filter((p) => p.connected), s = this.settings, min = s.mode === 'classic' ? 4 : 2;
    if (list.length < min) { this.send(this.hostId, { k: 'note', text: `You need at least ${min} players. Add bots or invite someone.` }); return false; }
    this.map = MAPS[s.map]; if (this.world?.def !== this.map) this.world = new World(this.map);
    if(s.mode==='boss'&&!list.some(p=>p.bot)){this.send(this.hostId,{k:'note',text:'Leave one slot open for the giant.'});return false;}
    const nf = (this.hunters = badGuys(s, list.length, list.filter((p) => p.bot).length));
    shuffle(list);
    const solo = list.filter((p) => !p.bot); // choosing a side is only fair when the rest are bots
    if (solo.length === 1 && s.part !== 'any' && ['classic', 'awake', 'hide', 'recall', 'infection', 'prop', 'midnight'].includes(s.mode)) { list.splice(list.indexOf(solo[0]), 1); if (s.part === 'fake') list.unshift(solo[0]); else list.push(solo[0]); }
    list.forEach((p, i) => { p.role = i < nf ? 'fake' : 'toy'; });
    this.t0 = this.t; this.sab = null; this.sabCd = this.t + 15; this.doors = {}; this.doorCd = {}; this.bodies = []; this.meeting = null; this.votes = {}; this.seats = {};
    this.quit = false; this.phase = 'intro'; this.playAt = this.t + 6; this.meetAt = this.playAt + s.meetingCd;
    this.arena = new Arena(this);
    this.even = evenly(s, (list.length - nf) / nf);
    this.roundEnd = this.playAt + grace(s.mode,s.hideTime) + roundLength(s, (list.length - nf) / nf);
    this.arena.start(list);
    const T = this.map.tasks, common = shuffle(T.filter((t) => t.kind === 'common' && this.taskOk(t.steps))).slice(0, s.common);
    this.tasksTotal = 0; this.tasksDone = 0;
    for (const p of list) {
      Object.assign(p, { playing: true, alive: true, vent: -1, inspect: 0, cams: false, seat: -1, meetingsLeft: s.meetings, tasksDone: 0, kills: 0, goodVotes: 0, kc: this.playAt + (s.mode === 'classic' ? Math.min(s.killCd, 20) * Math.max(1, this.even.rest) : s.mode==='double'?s.catchCd+1:combat(s.mode)?3:grace(s.mode,s.hideTime)), downUntil: 0, ventUses: s.holes, boxAt: 0, lastMv: this.t, moving: false });
      const short = shuffle(T.filter((t) => t.kind === 'short' && this.taskOk(t.steps))).slice(0, s.short), long = shuffle(T.filter((t) => t.kind === 'long')).slice(0, s.long);
      p.tasks = [...common, ...short, ...long].map((t) => ({ id: t.id, step: 0, done: false }));
      if(combat(s.mode)||s.mode==='potato')p.tasks=[];
      if (p.role === 'toy') this.tasksTotal += p.tasks.reduce((n, t) => n + this.steps(t.id).length, 0);
    }
    this.spawnRing(list); this.barShown = 0; this.lastBar = 0;
    for (const p of list) { p.mind?.begin(); this.send(p.id, { k: 'begin', t: this.t, settings: s, role: p.role, fakes: this.knownFakes(p), tasks: p.tasks, x: p.x, y: p.y, playAt: this.playAt, players: this.lobbyList() }); }
    this.arena.br?.begin(); this.lobbyChanged(); this.stateDirty = true; this.log = [];
    return true;
  }
  private taskOk(steps: string[]) { return this.settings.visualTasks || !steps.some((s) => this.station(s).game === 'inspect'); }
  steps(id: string) { return this.map.tasks.find((t) => t.id === id)!.steps; }
  station(id: string) { return this.map.stations.find((s) => s.id === id)!; }
  private spawnRing(list: P[]) {
    shuffle([...list]).forEach((p, i) => {
      const a = (i / list.length) * Math.PI * 2, b = this.map.button;
      [p.x, p.y] = this.world.nearFree(b.x + Math.cos(a) * this.map.spawnR, b.y + Math.sin(a) * this.map.spawnR); p.a = Math.atan2(b.y - p.y, b.x - p.x);
      p.vent = -1; p.seat = -1; p.inspect = 0; p.cams = false; p.moving = false;
      if (!p.bot) this.send(p.id, { k: 'tp', x: p.x, y: p.y });
    });
    if (this.settings.mode === 'double') { // every crew starts as far from the others as the map allows
      const c = this.map.rooms.filter((r) => !r.hall).map((r) => this.world.nearFree(...this.world.center(r.id))), n = Math.min(this.settings.crews, c.length); let best = 0, ends = [c[0], c[1]]; for (const a of c) for (const b of c) { const d = dist(a[0], a[1], b[0], b[1]); if (d > best) { best = d; ends = [a, b]; } }
      while (ends.length < n) ends.push(c.filter((q) => !ends.includes(q)).sort((a, b) => Math.min(...ends.map((e) => dist(b[0], b[1], e[0], e[1]))) - Math.min(...ends.map((e) => dist(a[0], a[1], e[0], e[1]))))[0]);
      list.forEach((p, i) => { const e = ends[this.arena.state.crew[p.id] % ends.length]; [p.x, p.y] = this.world.nearFree(e[0] + Math.cos(i * 1.3) * 1.6, e[1] + Math.sin(i * 1.3) * 1.6); this.send(p.id, { k: 'tp', x: p.x, y: p.y }); });
    }
    this.seats = {};
  }

  // ---------- messages ----------
  onMessage(id: string, m: ToHost) {
    const p = this.players.get(id);
    if (m.k === 'hello') { if (!p) this.addPlayer(id, m.name, m.cos, String(m.uid || id).slice(0, 40)); return; }
    if (!p) return;
    p.heard = this.t; const playing = p.playing && this.phase === 'play', live = playing && p.alive, s = this.settings;
    if(playing&&this.arena.state.watch?.held[p.id]&& !['ping','bye','chat','kick','lobby'].includes(m.k))return;
    switch (m.k) {
      case 'ping': this.send(id, { k: 'pong', n: m.n, t: this.t }); break;
      case 'bye': this.removePlayer(id); break;
      case 'cos': if (this.phase === 'lobby' || !p.playing) {
        const c = cleanCos(m.cos); const old = p.cos.color; p.cos = { ...p.cos, color: -1 }; c.color = this.freeColor(c.color); if (c.color !== cleanCos(m.cos).color) c.color = old >= 0 && this.freeColor(old) === old ? old : c.color; p.cos = c;
        const n = String(m.name || '').replace(/[<>\n\r]/g, '').trim().slice(0, 12); if (n && n !== p.name) { p.name = ''; p.name = this.freeName(n); }
        if (this.phase === 'lobby') this.spreadToys(); this.lobbyChanged();
      } break;
      case 'settings': if (id === this.hostId && this.phase === 'lobby') { this.settings = cleanSettings({ ...s, ...(m.s?.mode && m.s.mode !== s.mode ? forMode(m.s.mode, m.s.map ?? s.map) : {}), ...m.s }); this.syncBots(); this.lobbyChanged(); } break;
      case 'start': if (id === this.hostId) this.start(); break;
      case 'lobby': if (id === this.hostId && this.phase !== 'lobby') this.toLobby(); break;
      case 'kick': if (id === this.hostId && m.id !== id) { this.send(m.id, { k: 'no', why: 'The host removed you from the lobby.' }); if (this.players.get(m.id)?.bot) { this.settings.bots = Math.max(0, [...this.players.values()].filter((q) => q.bot).length - 1); } this.removePlayer(m.id, true); } break;
      case 'mv': {
        if (![m.x, m.y, m.a].every(Number.isFinite)) break;
        if (this.phase === 'lobby') { const d = Math.hypot(m.x, m.y); const k = d > 6.4 ? 6.4 / d : 1; p.x = m.x * k; p.y = m.y * k; p.a = m.a; p.moving = !!m.m; break; }
        if (!playing || p.vent >= 0) break;
        const dt = Math.max(0.01, this.t - p.lastMv); p.lastMv = this.t; const held = this.arena.stuck(p); if (!held) p.a = m.a; p.moving = !!m.m && !held;
        if (p.seat >= 0) { const q = this.world.seatPos(p.seat, this.gt); p.x = q.x; p.y = q.y; break; }
        if (p.role === 'fake' && s.mode !== 'classic' && this.t < this.playAt + grace(s.mode,s.hideTime)) break;
        if (held && this.t > this.arena.state.smoke![p.id][1] + 0.25) { // locked as a shape, though a train or a turning wall can still push it. Steps already on their way still count.
          [p.x, p.y] = this.world.move(p.x, p.y, 0, 0, this.gt, this.doorList());
          if (dist(m.x, m.y, p.x, p.y) > 0.12) this.send(id, { k: 'tp', x: p.x, y: p.y }); break;
        }
        // allow for lag, but refuse impossible jumps
        p.bank = Math.min(3.5, p.bank + (this.speedOf(p) * (p.alive ? 1.25 : 1.6) + 3) * dt);
        const d = dist(m.x, m.y, p.x, p.y);
        if (this.arena.br?.air(p)) { const w = this.world; p.x = clamp(m.x, w.minX, w.maxX); p.y = clamp(m.y, w.minY, w.maxY); break; }
        if (d > p.bank + 0.6) { this.send(id, { k: 'tp', x: p.x, y: p.y }); break; }
        p.bank = Math.max(0, p.bank - d);
        if (p.alive && !this.world.inside(m.x, m.y)) { this.send(id, { k: 'tp', x: p.x, y: p.y }); break; }
        p.x = m.x; p.y = m.y; break;
      }
      case 'kill': if (live) this.kill(p, m.id); break;
      case 'report': if (live) { const b = this.bodies.find((b) => b.id === m.id); if (b && dist(p.x, p.y, b.x, b.y) < 4.5 && p.vent < 0) this.callMeeting(p, b); } break;
      case 'button': if (live) this.pressButton(p); break;
      case 'vent': if (live && !this.arena.br && !this.arena.running(p) && !this.arena.stuck(p)) this.useVent(p, m.id); break;
      case 'poke': { const q = LOBBY.props[m.i | 0]; if (this.phase === 'lobby' && q && this.t > this.pokeAt && dist(p.x, p.y, q.x, q.y) < 2.6) { this.pokeAt = this.t + 0.25; this.all({ k: 'fx', e: 'poke', x: q.x, y: q.y, id: p.id, n: m.i | 0 }); } break; }
      case 'alt': if (live) this.arena.alt(p); break;
      case 'smoke': if (live) this.arena.smoke(p); break;
      case 'br': if (live) this.arena.br?.act(p, m.m); break;
      case 'unvent': if (p.vent >= 0 && this.map.vents[p.vent].box) this.unbox(p); else if (p.vent >= 0) { p.vent = -1; this.all({ k: 'fx', e: 'vent', x: p.x, y: p.y }); this.witness('vent', p, p.x, p.y); } break;
      case 'task': if (playing) this.doTask(p, m.id, m.st); break;
      case 'inspect': if (live) p.inspect = m.on && s.visualTasks && p.role === 'toy' && this.map.stations.some((q) => q.game === 'inspect' && dist(q.x, q.y, p.x, p.y) < 2) ? this.t : 0; break;
      case 'sab': if (playing && p.role === 'fake') this.sabotage(p, m.kind); break;
      case 'door': if (playing && p.role === 'fake') this.closeDoor(m.room); break;
      case 'fix': if (live) this.fix(p, m.i | 0, !!m.on); break;
      case 'cams': p.cams = m.on && playing; this.stateDirty = true; break;
      case 'ride': if (playing && !this.arena.running(p) && !this.arena.stuck(p)) this.ride(p, m.seat); break;
      case 'vote': this.vote(p, m.who); break;
      case 'chat': this.chat(p, m.text, m.act); break;
      case 'emote': if (this.t - p.lastEmote > 1) { p.lastEmote = this.t; this.emote(p, m.e | 0); } break;
      case 'sig': this.send(m.to, { k: 'sig', from: id, d: m.d }); break;
    }
  }
  emote(p: P, e: number) {
    const f = (q: P) => this.phase === 'lobby' || this.phase === 'meeting' || (p.alive ? true : !q.alive);
    if(e<0||e>15)return;
    this.all({ k: 'emote', id: p.id, e, at:this.t }, f);
    for (const q of this.players.values()) if (q !== p && q.mind) q.mind.onEmote(p, e);
  }

  // ---------- actions ----------
  enemy(p:P,q:P){return combat(this.settings.mode)?this.arena.state.crew[p.id]!==this.arena.state.crew[q.id]:q.role==='toy';}
  /** How long a hunter waits after a catch. */
  rest(): number {
    const s = this.settings, m = s.mode, base = m === 'classic' ? s.killCd * (this.map.pace || 1) : m === 'infection' ? 3 : s.catchCd;
    if (m === 'infection') return base * this.even.rest; if (combat(m) || m === 'potato') return base;
    if (s.even) return base * this.even.rest;
    return base * (m === 'recall' ? 1 : 1 + 0.6 * (this.hunters - 1));
  }
  kill(p: P, id: string, exposure=false): boolean {
    const v = this.players.get(id), s = this.settings;
    const gaze=this.arena.state.watch;
    if(gaze&&watching(gaze,this.t))return false;
    if (!v || this.arena.state.watch?.held[p.id] || this.arena.state.watch?.held[v.id] || !v.alive || !v.playing || !p.alive || !this.enemy(p,v) || p.role !== 'fake' || p.vent >= 0 || v.vent >= 0 && s.mode !== 'hide' || this.t < p.kc || v.downUntil > this.t || this.arena.blind(p)) return false;
    if (this.arena.br) return this.arena.br.smash(p, v);
    if (dist(p.x, p.y, v.x, v.y) > (exposure?2.6:s.killRange * 1.35 + 0.4) || !this.world.los(p.x, p.y, v.x, v.y, this.gt, this.doorList())) return false;
    if(s.mode==='midnight'&&!this.sees(p,v.x,v.y))return false;
    if(s.mode==='potato'){this.arena.pass(p,v);return true;}
    this.arena.replay.events.push([Math.round(this.gt),p.id,v.id]);
    p.kills++; p.kc = this.t + this.rest();
    this.dropSeat(v); v.cams = false; v.inspect = 0; v.vent = -1;
    this.log.push(`${this.gt.toFixed(0)}s ${p.name} broke ${v.name} in ${this.world.roomAt(v.x, v.y)?.name}`);
    if (s.mode === 'recall'||s.mode==='infection') {
      v.role = 'fake'; v.downUntil = this.t + 2.5; v.kc = this.t + (s.mode==='infection'?16:24);
      this.all({ k: 'fx', e: 'convert', x: v.x, y: v.y, id: v.id }); v.mind?.converted();
      for (const q of this.active) this.send(q.id, { k: 'role', role: q.role, fakes: this.knownFakes(q) });
      this.stateDirty = true; this.checkEnd(); return true;
    }
    v.alive = false;
    this.bodies.push({ id: ++this.bodyN, pid: v.id, x: v.x, y: v.y, a: v.a, cos: v.cos });
    v.mind?.grudge(p.id); this.witness('kill', p, v.x, v.y, v);
    if (dist(p.x, p.y, v.x, v.y) > 0.8) { p.x = v.x; p.y = v.y; this.dropSeat(p); this.send(p.id, { k: 'tp', x: v.x, y: v.y }); }
    this.all({ k: 'fx', e: 'kill', x: v.x, y: v.y, id: v.id, f: p.cos.finisher });
    this.send(v.id, { k: 'killed', by: p.id, x: v.x, y: v.y });
    this.stateDirty = true; this.checkEnd(); return true;
  }
  /** A toy is out of the round, whoever or whatever did it. */
  fall(v: P, by: P | null, scene: boolean) {
    v.alive = false; this.dropSeat(v); v.vent = -1; v.cams = false; if (by) by.kills++;
    this.arena.replay.events.push([Math.round(this.gt), by?.id || v.id, v.id]); this.bodies.push({ id: ++this.bodyN, pid: v.id, x: v.x, y: v.y, a: v.a, cos: v.cos });
    this.all({ k: 'fx', e: 'kill', x: v.x, y: v.y, id: v.id, f: scene ? by?.cos.finisher : undefined }); this.send(v.id, { k: 'killed', by: by?.id || v.id, x: v.x, y: v.y }); this.stateDirty = true;
  }
  /** Bots that can see something incriminating remember it. */
  witness(kind: 'kill' | 'vent', who: P, x: number, y: number, victim?: P) {
    if (this.settings.mode !== 'classic' || who.role !== 'fake') return;
    const reach = Math.min(2, Math.max(1.4, dist(who.x, who.y, x, y) + 0.2)); // the killer lands on the victim, so anyone this close looks just as guilty
    for (const q of this.alive()) if (q.mind && q !== who && q !== victim && this.sees(q, x, y)) {
      const pile = kind === 'kill' ? this.alive().filter((o) => o !== who && o !== q && o !== victim && o.vent < 0 && dist(o.x, o.y, x, y) <= reach && this.sees(q, o.x, o.y)) : [];
      if (pile.length) q.mind.unsure([who, ...pile].map((o) => o.id), victim!.id, x, y); else q.mind.witness(kind, who.id, x, y);
    }
  }
  pressButton(p: P): boolean {
    const b = this.map.button;
    if (this.settings.mode !== 'classic' || this.phase !== 'play' || p.meetingsLeft <= 0 || this.t < this.meetAt || (this.sab && (this.sab.kind === 'hold' || this.sab.kind === 'purge')) || dist(p.x, p.y, b.x, b.y) > 3.2) return false;
    p.meetingsLeft--; this.callMeeting(p, null); return true;
  }
  useVent(p: P, id: number): boolean {
    const v = this.map.vents[id]; if (!v || p.seat >= 0) return false;
    if (v.box) { // anybody may duck into a packing box, for a moment
      if (p.vent >= 0 || !p.alive || this.t < p.boxAt || dist(p.x, p.y, v.x, v.y) > 2 || this.active.some((q) => q.vent === id)) return false;
      p.vent = id; p.x = v.x; p.y = v.y; p.moving = false; p.boxAt = this.t + 8; this.all({ k: 'fx', e: 'vent', x: v.x, y: v.y }); this.send(p.id, { k: 'tp', x: v.x, y: v.y }); return true;
    }
    if (p.role !== 'fake' && !(this.settings.mode === 'hide' && (p.vent >= 0 || p.ventUses > 0))) return false;
    if (this.settings.mode !== 'classic' && !(this.settings.mode==='hide' && p.role==='toy')) return false;
    if (p.vent < 0) { if (dist(p.x, p.y, v.x, v.y) > 2) return false; if (p.role !== 'fake') p.ventUses--; this.witness('vent', p, v.x, v.y); this.all({ k: 'fx', e: 'vent', x: v.x, y: v.y }); }
    else if (!this.map.vents[p.vent].links.includes(id)) return false;
    p.vent = id; p.x = v.x; p.y = v.y; p.moving = false; this.send(p.id, { k: 'tp', x: v.x, y: v.y }); return true;
  }
  private unbox(p: P) { p.vent = -1; p.boxAt = this.t + 14; this.all({ k: 'fx', e: 'vent', x: p.x, y: p.y }); }
  doTask(p: P, id: string, st: string): boolean {
    const t = p.tasks.find((t) => t.id === id);
    if (!t || t.done || p.role === 'fake') return false;
    const steps = this.steps(id), s = this.station(steps[t.step]);
    if (steps[t.step] !== st || dist(p.x, p.y, s.x, s.y) > 3.6 || p.vent >= 0) return false;
    t.step++; if (t.step >= steps.length) { t.done = true; p.tasksDone++; }
    this.tasksDone++; p.inspect = 0;
    if (this.settings.mode !== 'classic' && this.settings.mode!=='boss') this.roundEnd -= clamp(this.settings.roundTime * 0.35 / Math.max(1, this.tasksTotal), 0.5, 4);
    if (this.settings.taskBar === 'always') { this.barShown = this.tasksDone / Math.max(1, this.tasksTotal); this.lastBar = this.t; }
    this.send(p.id, { k: 'mytasks', tasks: p.tasks }); this.stateDirty = true; this.checkEnd(); return true;
  }
  sabotage(_p: P, kind: SabKind): boolean {
    if (this.settings.mode !== 'classic' || this.phase !== 'play' || this.sab || this.t < this.sabCd) return false;
    this.sab = kind === 'lights' ? { kind, end: 0, sw: shuffle([false, false, false, true, true]) } : kind === 'radio' ? { kind, end: 0, freq: 0.12 + Math.random() * 0.76 }
      : kind === 'hold' ? { kind, end: this.t + HOLD_TIME, held: [false, false] } : { kind, end: this.t + PURGE_TIME, done: [false, false] };
    this.holders = [new Map(), new Map()];
    this.log.push(`${this.gt.toFixed(0)}s sabotage ${kind}`);
    if (kind === 'hold' || kind === 'purge') this.doors = {};
    for (const q of this.alive()) q.mind?.onSabotage(kind);
    this.stateDirty = true; return true;
  }
  private holders: Map<string, number>[] = [new Map(), new Map()];
  closeDoor(room: string): boolean {
    if (this.settings.mode !== 'classic' || this.phase !== 'play' || !this.world.doorSegs[room] || this.doors[room] || this.t < (this.doorCd[room] || 0) || (this.sab && this.sab.end)) return false;
    this.doors[room] = this.t + DOOR_TIME; this.doorCd[room] = this.t + DOOR_CD;
    const seg = this.world.doorSegs[room][0]; this.all({ k: 'fx', e: 'door', x: seg.ax, y: seg.ay });
    this.stateDirty = true; return true;
  }
  fixPoint(kind: SabKind, i: number) { const f = this.map.fix; return kind === 'lights' ? f.lights : kind === 'radio' ? f.radio : kind === 'hold' ? f.hold[i & 1] : f.purge[i & 1]; }
  fix(p: P, i: number, on = true): boolean {
    const s = this.sab; if (!s) return false;
    const q = this.fixPoint(s.kind, i); if (dist(p.x, p.y, q.x, q.y) > 3.4) return false;
    if (s.kind === 'lights') { if (i < 0 || i > 4) return false; s.sw![i] = !s.sw![i]; if (s.sw!.every(Boolean)) this.clearSab(p); }
    else if (s.kind === 'radio') this.clearSab(p);
    else if (s.kind === 'purge') { s.done![i & 1] = true; if (s.done!.every(Boolean)) this.clearSab(p); }
    else { if (on) this.holders[i & 1].set(p.id, this.t); else this.holders[i & 1].delete(p.id); }
    this.stateDirty = true; return true;
  }
  private clearSab(_p?: P) { this.sab = null; this.sabCd = this.t + SAB_CD; this.stateDirty = true; }
  ride(p: P, seat: number): boolean {
    if (!Number.isInteger(seat)) return false; if (seat < 0) { this.dropSeat(p); return true; }
    if (!this.map.train || seat >= this.world.seatCount() || this.seats[seat] || !p.alive || p.seat >= 0) return false;
    const q = this.world.seatPos(seat, this.gt); if (dist(p.x, p.y, q.x, q.y) > 4) return false;
    this.seats[seat] = p.id; p.seat = seat; this.stateDirty = true; return true;
  }
  dropSeat(p: P) { if (p.seat >= 0) { delete this.seats[p.seat]; p.seat = -1; this.stateDirty = true; } }

  // ---------- meetings ----------
  callMeeting(by: P, body: Body | null) {
    if (this.phase !== 'play' || this.settings.mode !== 'classic') return;
    const s = this.settings, room = this.world.place(body ? body.x : by.x, body ? body.y : by.y);
    this.phase = 'meeting'; this.votes = {}; this.said = {}; this.talks = {};
    const newDead = this.bodies.map((b) => b.pid);
    for (const p of this.active) { p.cams = false; p.inspect = 0; if (p.vent >= 0) p.vent = -1; }
    if (this.sab && (this.sab.kind === 'hold' || this.sab.kind === 'purge')) this.sab = null;
    this.doors = {};
    if (s.taskBar === 'meetings') this.barShown = this.tasksDone / Math.max(1, this.tasksTotal);
    const lead = 3;
    this.meeting = { by: by.id, victim: body ? body.pid : null, room, start: this.t + lead, voteAt: this.t + lead + s.discuss, end: this.t + lead + s.discuss + s.vote, voted: [], dead: this.active.filter((p) => !p.alive).map((p) => p.id), newDead };
    this.log.push(`${this.gt.toFixed(0)}s meeting by ${by.name} (${body ? 'found ' + this.players.get(body.pid)?.name + ' in ' + room : 'button'})`);
    for (const p of this.alive()) p.mind?.meetingStart(by, body, newDead);
    this.bodies = []; this.spawnRing(this.active);
    this.all({ k: 'meet', m: this.meeting }); this.stateDirty = true;
  }
  vote(p: P, who: string) {
    const m = this.meeting;
    if (this.phase !== 'meeting' || !m || m.result || !p.alive || !p.playing || this.votes[p.id] || this.t < m.voteAt) return;
    if (who !== 'skip' && !this.players.get(who)?.alive) return;
    this.votes[p.id] = who; m.voted.push(p.id); this.all({ k: 'meet', m });
    for (const q of this.alive()) if (q !== p) q.mind?.onVoted(p);
    this.everyoneVoted();
  }
  private tally() {
    const m = this.meeting!, by: Record<string, string[]> = {};
    for (const v in this.votes) (by[this.votes[v]] ||= []).push(v);
    const top = Object.entries(by).sort((a, b) => b[1].length - a[1].length);
    const tie = top.length > 1 && top[0][1].length === top[1][1].length, out = top.length && !tie && this.players.has(top[0][0]) ? top[0][0] : null;
    m.result = { votes: this.settings.anonVotes ? Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.map(() => '?')])) : by, out, tie };
    const o = out ? this.players.get(out)! : null;
    for (const v in this.votes) { const p = this.players.get(v), w = this.players.get(this.votes[v]); if (p && w && p.role === 'toy' && w.role === 'fake') p.goodVotes++; }
    if (o) o.alive = false;
    this.log.push(`  votes ${JSON.stringify(Object.fromEntries(Object.entries(by).map(([k, v]) => [this.players.get(k)?.name || k, v.length])))} -> ${o ? o.name + ' (' + o.role + ')' : 'nobody'}`);
    this.phase = 'eject'; this.endAt = this.t + 9.5;
    const left = this.alive().filter((p) => p.role === 'fake').length;
    this.all({ k: 'eject', out, fake: this.settings.confirmEject ? o?.role === 'fake' : false, tie, left: this.settings.confirmEject ? left : -1, votes: m.result.votes, until: this.endAt });
    for (const p of this.active) p.mind?.meetingEnd(o, by);
    this.meeting = null; this.stateDirty = true;
  }
  /** Statements come from other people's browsers, so only well-formed ones about real toys and rooms get through. */
  private sound(a: any): Act | undefined {
    if (!a || typeof a !== 'object' || !ACTS.includes(a.a)) return; const o: any = { a: a.a }, toy = (v: any) => typeof v === 'string' && !!this.players.get(v)?.playing, place = (v: any) => typeof v === 'string' && this.map.rooms.some((r) => v === r.name || v === HALL + r.name);
    if (toy(a.who)) o.who = a.who; if (toy(a.with)) o.with = a.with; if (place(a.room)) o.room = a.room; if (['kill', 'vent', 'near', 'fake', 'follow'].includes(a.what)) o.what = a.what; if (['task', 'with', 'inspect'].includes(a.why)) o.why = a.why;
    if (['saw', 'last', 'vouch', 'sus', 'vote', 'doubt'].includes(a.a) && !o.who) return; if (['loc', 'last'].includes(a.a) && !o.room) return; if (a.a === 'saw' && !o.what) return; return o;
  }
  chat(p: P, text?: string, act?: Act) {
    if (act && !p.bot && !(act = this.sound(act))) return;
    if (act) { try { text = phrase(act, p.mind?.persona || null, (id) => this.players.get(id)?.name || '?'); } catch { return; } }
    text = String(text || '').replace(/[\n\r]/g, ' ').trim().slice(0, 140); if (!text) return;
    if (!p.bot && this.t - p.lastChat < 0.6) return; p.lastChat = this.t;
    if (!p.playing && this.phase !== 'lobby') { this.send(p.id, { k: 'note', text: 'You can chat when this game ends.' }); return; }
    const ghost = p.playing && !p.alive && this.phase !== 'lobby' && this.phase !== 'end';
    if (!ghost && this.phase !== 'meeting' && this.phase !== 'lobby' && this.phase !== 'end') return;
    this.all({ k: 'chat', id: p.id, text, ghost, t: this.t }, (q) => !ghost || !q.alive);
    if (ghost) return;
    if (this.phase === 'meeting' && !p.bot) {
      BotMind.quiet = Math.max(BotMind.quiet, this.t + 2.2); // let a person's message sink in first
      const acts = act ? [act] : understand(text, lexicon(this.active.map((q) => ({ id: q.id, name: q.name, color: q.cos.color, toy: q.cos.toy })), p.id, this.map, this.active.filter((q) => !q.alive).map((q) => q.id), this.meeting?.by), (this.talks[p.id] ||= {}));
      for (const a of acts) this.claim(p, a);
    } else if (this.phase === 'lobby') for (const q of this.players.values()) if (q.mind && q !== p) q.mind.lobbyHear(p, text);
  }
  /** Puts a statement on the table: it shows on the vote cards and the bots weigh it, without a line of chat. */
  claim(from: P, act: Act) { if ('who' in act && act.who && act.who !== from.id) (this.talks[act.who] ||= {}).to = from.id; const k = topic(act); if (k) this.said[k] = (this.said[k] || 0) + 1; this.all({ k: 'claim', id: from.id, act }); this.hear(from, act); }
  private quit = false; said: Record<string, number> = {}; private talks: Record<string, Talk> = {};
  hear(from: P, act: Act) { for (const q of this.alive()) if (q !== from) q.mind?.hear(from, act); }

  // ---------- winning ----------
  checkEnd() {
    if (this.phase !== 'play') return;
    const w = this.outcome(); if (w) this.finish(w[0], w[1]);
  }
  private outcome(): [Role, string] | null {
    const a = this.alive(), f = a.filter((p) => p.role === 'fake').length, c = a.length - f, m = this.settings.mode;
    if(combat(m)||m==='potato'||m==='boss')return this.arena.outcome();
    if (m !== 'classic') {
      if (c === 0) return ['fake', m==='infection'?'The curse spread to every toy.':m==='recall'?'Every toy was recalled.':'Every toy was found.'];
      if (f === 0) return ['toy', m === 'hide' ? 'The seeker left.' : 'The hunters left.'];
      if (this.t >= this.roundEnd) return ['toy', m === 'recall' ? 'Some toys escaped the recall.' : 'The toys survived until morning.'];
      return null;
    }
    if (f === 0) return ['toy', this.quit ? 'The last counterfeit left the game.' : 'Every counterfeit was sent back.'];
    if (this.tasksTotal > 0 && this.tasksDone >= this.tasksTotal) return ['toy', 'The toys finished every task.'];
    if (f >= c) return ['fake', 'The counterfeits took over the toybox.'];
    if (this.sab?.end && this.t >= this.sab.end) return ['fake', this.sab.kind === 'hold' ? this.map.sabNames.hold + '. Nobody stopped it.' : this.map.sabNames.purge + '. Nobody fixed it.'];
    return null;
  }
  finish(win: Role, why: string) {
    this.phase = 'end'; this.endAt = this.t + 75; this.sab = null; this.meeting = null;
    this.log.push(`${this.gt.toFixed(0)}s ${win} win: ${why}`);
    const roles = Object.fromEntries(this.active.map((p) => [p.id, this.arena.result(p)])), stats = Object.fromEntries(this.active.map((p) => [p.id, { tasks: p.tasksDone, kills: p.kills,...this.arena.wear.get(p),broken:(this.arena.wear.get(p)?.broken??0)+Number(!p.alive), place: this.arena.br?.pack(p)?.place || (this.arena.br ? 1 : undefined) }]));
    for (const p of this.active) {
      const won = roles[p.id] === win, r: Reward = { base: 50, win: won ? 40 : 0, tasks: p.tasksDone * 4, kills: Math.min(p.kills, 6) * 8, extra: this.arena.br ? this.arena.br.bonus(p) : p.goodVotes * 6, total: 0 };
      r.total = r.base + r.win + r.tasks + r.kills + r.extra; if (won) p.wins++;
      const over: FromHost = { k: 'over', win, why, roles, reward: r, stats, replay: this.arena.replay }; p.over = p.bot || p.connected ? undefined : over; this.send(p.id, over);
    }
    this.stateDirty = true; this.onOver?.(win, why);
  }
  toLobby() {
    this.phase = 'lobby'; this.arena = new Arena(this); this.meeting = null; this.sab = null; this.bodies = []; this.doors = {}; this.seats = {};
    for (const p of [...this.players.values()]) { p.playing = false; p.alive = true; p.vent = -1; p.seat = -1; p.role = 'toy'; if (!p.connected) this.players.delete(p.id); else { this.placeLobby(p); this.send(p.id, { k: 'tp', x: p.x, y: p.y }); } }
    this.syncBots(); this.lobbyChanged(); this.stateDirty = true;
  }

  // ---------- clock ----------
  tick(dt: number) {
    this.t += dt; const t = this.t, s = this.settings;
    if (this.phase === 'intro' && t >= this.playAt) { this.phase = 'play'; this.stateDirty = true; for (const p of this.active) p.lastMv = t; }
    if (this.phase === 'meeting' && this.meeting && t >= this.meeting.end) this.tally();
    if (this.phase === 'eject' && t >= this.endAt) {
      this.phase = 'play'; this.meetAt = t + s.meetingCd; this.sabCd = Math.max(this.sabCd, t + 12);
      for (const p of this.active) { p.lastMv = t; if (p.role === 'fake') p.kc = t + Math.min(s.killCd, Math.max(10, s.killCd * 0.8)) * (this.map.pace || 1); }
      this.stateDirty = true; this.checkEnd();
    }
    if (this.phase === 'end' && t >= this.endAt) this.toLobby();
    if (this.phase === 'play') {
      for (const r in this.doors) if (t >= this.doors[r]) { delete this.doors[r]; this.stateDirty = true; }
      if (this.sab?.kind === 'hold') {
        const h = this.holders.map((m, i) => { for (const [id, at] of m) { const p = this.players.get(id); const q = this.map.fix.hold[i]; if (!p?.alive || t - at > 1.2 || dist(p.x, p.y, q.x, q.y) > 3) m.delete(id); } return m.size > 0; });
        if (h[0] !== this.sab.held![0] || h[1] !== this.sab.held![1]) { this.sab.held = h; this.stateDirty = true; }
        const ids = new Set([...this.holders[0].keys(), ...this.holders[1].keys()]);
        if (h[0] && h[1] && ids.size > 1) this.clearSab();
      }
      for (const p of this.active) {
        if (!p.connected && p.goneAt && t - p.goneAt > 25) { p.goneAt = 0; if (p.alive) { p.alive = false; this.gone(p); this.note(p.name + ' left the game.'); } this.forgetTasks(p); this.stateDirty = true; }
        if(p.alive&&!this.arena.state.watch?.held[p.id]&&p.seat<0&&p.vent<0&&!this.arena.br?.air(p)){
          const pad=this.world.transfer(p.x,p.y);
          if(pad){p.x=pad.dest.x;p.y=pad.dest.y;this.send(p.id,{k:'tp',x:p.x,y:p.y});this.all({k:'fx',e:'pad',x:pad.x,y:pad.y});this.all({k:'fx',e:'pad',x:p.x,y:p.y});p.mind?.landed(pad.x,pad.y);}
        }
        if (p.vent >= 0 && t > p.boxAt && this.map.vents[p.vent].box) this.unbox(p);
        if (p.seat >= 0) { const q = this.world.seatPos(p.seat, this.gt); p.x = q.x; p.y = q.y; }
      }
      this.arena.tick(dt);
      this.checkEnd();
    }
    if (this.phase === 'lobby') this.kickabout(dt);
    if (this.phase === 'end' || this.phase === 'eject' || this.phase === 'intro') { /* bots rest */ }
    else { const br = this.phase === 'play' ? this.arena.br : undefined; for (const p of this.players.values()) if (br && p.playing) { if (p.alive) br.bots.get(p)?.update(dt); } else p.mind?.update(dt); }
    if (t - this.snapT > 0.062) { this.snapT = t; this.sendSnaps(); }
    if (this.stateDirty || t - this.stateT > 2) { this.stateT = t; this.stateDirty = false; this.sendState(); }
  }
  ball = { x: 0, y: 2.6, vx: 0, vy: 0, by: '', back: 0 }; score = [0, 0]; private pokeAt = 0;
  /** A ball and two goals on the lobby rug, so waiting is fun. */
  private kickabout(dt: number) {
    const b = this.ball;
    if (b.back > this.t) return; if (b.back) { Object.assign(b, { x: 0, y: 0, vx: 0, vy: 0, back: 0 }); }
    for (const p of this.players.values()) {
      const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 0.01; if (d > 0.82) continue;
      b.x = p.x + (dx / d) * 0.82; b.y = p.y + (dy / d) * 0.82; const v = p.moving ? 7.5 : 1.5, now = (b.vx * dx + b.vy * dy) / d;
      if (now < v) { b.vx += (dx / d) * (v - now); b.vy += (dy / d) * (v - now); } if (p.moving) b.by = p.id;
    }
    const drag = Math.exp(-dt * 1.15); b.vx *= drag; b.vy *= drag; b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.hypot(b.x, b.y);
    if (Math.abs(b.x) > 6.3 && Math.abs(b.y) < 1.05) { const n = b.x > 0 ? 0 : 1; this.score[n]++; b.back = this.t + 1.6; this.all({ k: 'fx', e: 'goal', x: b.x, y: b.y, id: b.by, n: this.score[0] * 1000 + this.score[1] }); return; }
    if (d > 6.45) { const nx = b.x / d, ny = b.y / d, v = b.vx * nx + b.vy * ny; b.x = nx * 6.45; b.y = ny * 6.45; if (v > 0) { b.vx -= 1.75 * v * nx; b.vy -= 1.75 * v * ny; } }
  }
  note(text: string) { this.all({ k: 'note', text }); }
  private sendSnaps() {
    if (this.phase === 'meeting' || this.phase === 'eject' || this.phase === 'end') return;
    const r = (n: number) => Math.round(n * 100) / 100;
    for (const q of this.players.values()) {
      if (q.bot || !q.connected) continue;
      const list: Snap['p'] = [];
      for (const p of this.players.values()) {
        if (this.phase !== 'lobby' && !p.playing) continue;
        if (this.phase !== 'lobby' && !p.alive && q.alive && p !== q) continue;
        const hidden = p.vent >= 0 && p !== q && q.alive && q.role !== 'fake';
        const f = (p.moving ? F.MOVE : 0) | (p.vent >= 0 ? F.VENT : 0) | (p.alive ? 0 : F.GHOST) | (p.inspect ? F.INSPECT : 0) | (p.connected ? 0 : F.AWAY) | (this.settings.mode !== 'classic' && p.role === 'fake' ? F.FAKE : 0) | (p.downUntil > this.t ? F.DOWN : 0) | (this.arena.br?.air(p) ? F.AIR : 0);
        list.push([p.id, hidden ? 0 : r(p.x), hidden ? 0 : r(p.y), r(p.a), f, p.seat]);
      }
      this.out(q.id, { k: 's', t: r(this.t), p: list, kc: q.role === 'fake' ? Math.max(0, r(q.kc - this.t)) : 0, b: this.phase === 'lobby' ? [r(this.ball.x), r(this.ball.y)] : undefined });
    }
  }
  private sendState() {
    if (this.phase === 'lobby') return;
    const bar = this.settings.taskBar === 'never' ? null : this.barShown;
    const sab = this.sab && { ...this.sab };
    for (const p of this.active) this.send(p.id, { k: 'state', arena:this.arena.state, phase: this.phase, bar, sab, sabCd: this.sabCd, doorCd: p.role === 'fake' ? this.doorCd : {}, doors: this.doorList(), bodies: this.bodies, cams: this.active.filter((q) => q.cams).length, seats: this.seats, end: this.settings.mode === 'classic' ? 0 : this.roundEnd, meetings: p.meetingsLeft, meetAt: this.meetAt });
  }
}
