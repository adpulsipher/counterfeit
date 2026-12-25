import type { Mode } from '../sim/modes';

/**
 * The toy factory you own. Droppers put toys on a belt, machines over the belt multiply what each one is worth, and the
 * chute turns them into cash. Cash builds more of the factory. Real buttons come from one machine at a slow, fixed pace
 * that cash can barely move, so a rich factory never floods the shop. Nothing in the main line ever waits for a win:
 * wins open golden machines on the side and start a rush.
 */
export const HALLS = [
  { name: 'Block shed', part: 'wooden blocks', one: 'Block' },
  { name: 'Ball works', part: 'rubber balls', one: 'Ball' },
  { name: 'Tin line', part: 'tin robots', one: 'Robot' },
  { name: 'Moon room', part: 'moon rockets', one: 'Rocket' },
] as const;
/** Along the belt, measured from the middle of a hall. The first dropper and the last arch are the golden ones. */
export const DROP_X = [-5.5, -4.1, -2.7, -1.3, -6.9], ARCH_X = [0.7, 2.3, 3.9], CHUTE = 6, SPEED = 1.9;
const PERIOD = [1.5, 1.8, 2.1, 2.5, 2.2], VALUE = [1, 2.4, 6, 15], SCALE = [1, 26, 640, 15000], ARCH = [2, 2];

export type Kind = 'drop' | 'arch' | 'door' | 'press' | 'item' | 'perk' | 'truck';
export interface Step { id: string; kind: Kind; hall: number; n: number; name: string; cost: number; item?: string }
const PLAN: [Kind, number, string, string?][][] = [
  [['drop', 0, 'Block dropper'], ['drop', 1, 'Letter dropper'], ['arch', 0, 'Paint roller'], ['drop', 2, 'Big block dropper'], ['press', 1, 'Button machine'], ['truck', 0, 'Delivery truck'], ['arch', 1, 'Varnish oven'], ['item', 0, 'Hard hat', 'hat:hardhat'], ['drop', 3, 'Giant block dropper'], ['door', 1, 'Ball works']],
  [['drop', 0, 'Ball dropper'], ['perk', 0, 'Roller skates'], ['drop', 1, 'Bouncer dropper'], ['arch', 0, 'Stripe spinner'], ['item', 0, 'Spanner key', 'key:wrench'], ['drop', 2, 'Beach ball dropper'], ['press', 2, 'Faster button machine'], ['arch', 1, 'Bounce tester'], ['drop', 3, 'Boulder ball dropper'], ['item', 1, 'Blueprint finish', 'finish:blueprint'], ['door', 2, 'Tin line']],
  [['drop', 0, 'Robot dropper'], ['drop', 1, 'Guard robot dropper'], ['perk', 1, 'Cash magnet'], ['arch', 0, 'Stamping press'], ['item', 0, 'Valve wheel key', 'key:valve'], ['drop', 2, 'Boss robot dropper'], ['press', 3, 'Third button die'], ['arch', 1, 'Polishing brushes'], ['item', 1, 'Dropper bot', 'pal:hopper'], ['drop', 3, 'Mega robot dropper'], ['perk', 2, 'Bigger button tray'], ['door', 3, 'Moon room']],
  [['drop', 0, 'Rocket dropper'], ['drop', 1, 'Shuttle dropper'], ['arch', 0, 'Star sprayer'], ['press', 4, 'Fourth button die'], ['drop', 2, 'Moonship dropper'], ['item', 0, 'Smokestack hat', 'hat:chimney'], ['arch', 1, 'Gift wrapper'], ['perk', 3, 'Night shift'], ['drop', 3, 'Mothership dropper'], ['press', 5, 'Fifth button die'], ['item', 1, 'Conveyor loop aura', 'aura:parcels']],
];
export const PERKS = ['Walk half as fast again', 'Cash comes to you by itself', 'The tray holds 20 buttons', 'Earn for 6 hours while you are away'];

/** Golden machines. Each opens with one win, costs next to nothing, and survives selling the factory. */
export interface Gold { id: string; hall: number; kind: 'drop' | 'arch' | 'press' | 'truck'; name: string; mode: Mode | 'any' }
export const GOLD: Gold[] = [
  { id: 'g0', hall: 0, kind: 'drop', name: 'Golden block dropper', mode: 'any' }, { id: 'g1', hall: 0, kind: 'arch', name: 'Golden inspector', mode: 'classic' },
  { id: 'g2', hall: 1, kind: 'drop', name: 'Golden ball dropper', mode: 'prop' }, { id: 'g3', hall: 1, kind: 'arch', name: 'Golden fuse', mode: 'potato' },
  { id: 'g4', hall: 2, kind: 'drop', name: 'Golden robot dropper', mode: 'royale' }, { id: 'g5', hall: 2, kind: 'arch', name: 'Golden hammer', mode: 'boss' },
  { id: 'g6', hall: 3, kind: 'drop', name: 'Golden rocket dropper', mode: 'infection' }, { id: 'g7', hall: 3, kind: 'arch', name: 'Golden lantern', mode: 'midnight' },
  { id: 'g8', hall: -1, kind: 'press', name: 'Golden button die', mode: 'recall' }, { id: 'g9', hall: -1, kind: 'truck', name: 'Golden truck', mode: 'double' },
  { id: 'g10', hall: -1, kind: 'press', name: 'Golden tray', mode: 'hide' },
];
/** What selling the factory pays, the first three times. After that it pays buttons, but only once an hour of play, or quick sales would flood the purse. */
export const SOLD = ['finish:copper', 'pal:forklift', 'hat:goldhat'], SOLD_AFTER = 15;

const neat = (v: number) => { if (v < 10) return Math.ceil(v); const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
/** What one hall earns a second, before the rush and the spring. */
const hallRate = (h: number, drops: number[], arches: number[], gold: boolean, garch: boolean) => {
  let r = 0; for (const d of drops) r += (VALUE[d] * SCALE[h]) / PERIOD[d]; if (gold) r += goldValue(h) / PERIOD[4];
  for (const a of arches) r *= ARCH[a]; return garch ? r * 2 : r;
};
/** A golden dropper is worth all four ordinary ones together. */
const goldValue = (h: number) => VALUE.reduce((s, v, i) => s + v / PERIOD[i], 0) * PERIOD[4] * SCALE[h];
/** Prices come from how long each thing should take at the income you have by then: seconds at first, minutes later. */
export const STEPS: Step[] = (() => {
  const out: Step[] = [], own = HALLS.map(() => ({ d: [] as number[], a: [] as number[] })), all = PLAN.flat().length; let i = 0;
  PLAN.forEach((rows, hall) => rows.forEach(([kind, n, name, item]) => {
    const rate = own.reduce((s, o, h) => s + hallRate(h, o.d, o.a, false, false), 0), wait = 22 * 40 ** (i / (all - 1)) * (kind === 'door' ? 1.35 : kind === 'item' ? 1.15 : kind === 'perk' ? 0.8 : 1);
    out.push({ id: kind + hall + n, kind, hall, n, name, item, cost: i ? neat(Math.max(rate, 0.6) * wait) : 0 });
    if (kind === 'drop') own[hall].d.push(n); if (kind === 'arch') own[hall].a.push(n); i++;
  }));
  return out;
})();
export const STEP: Record<string, Step> = Object.fromEntries(STEPS.map((s) => [s.id, s]));
/** These stay when the factory is sold. */
const keeps = (s: Step) => s.kind === 'item' || s.kind === 'press' || s.kind === 'perk' || s.kind === 'truck';

export interface Order { hall: number; need: number; have: number }
export interface Works { cash: number; pile: number; made: number; got: string[]; gold: string[]; wins: Record<string, number>; stars: number; rush: number; tray: number; tune: number[]; order: Order | null; sent: number; wait: number; at: number; time: number; paid: number }
const num = (v: any, d = 0, hi = 1e30) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(0, v)) : d);
/** Reads a saved factory, however old or broken it is. */
export function works(j: any = {}): Works {
  j = j && typeof j === 'object' ? j : {}; const list = (v: any, ok: (k: string) => boolean) => (Array.isArray(v) ? [...new Set<string>(v.filter((k: any) => typeof k === 'string' && ok(k)))] : []), o = j.order;
  return {
    cash: num(j.cash), pile: num(j.pile), made: num(j.made), got: list(j.got, (k) => !!STEP[k]), gold: list(j.gold, (k) => GOLD.some((g) => g.id === k)),
    wins: Object.fromEntries(Object.entries(j.wins && typeof j.wins === 'object' ? j.wins : {}).filter(([k]) => k === 'any' || GOLD.some((g) => g.mode === k)).map(([k, v]) => [k, Math.floor(num(v, 0, 1e6))])),
    stars: Math.floor(num(j.stars, 0, 999)), rush: num(j.rush, 0, RUSH_MAX), tray: num(j.tray, 0, 99), tune: HALLS.map((_, i) => Math.floor(num(j.tune?.[i], 0, 200))),
    order: o && HALLS[o.hall] && num(o.need) > 0 ? { hall: o.hall, need: Math.ceil(num(o.need, 1, 1e4)), have: Math.floor(num(o.have, 0, 1e4)) } : null, sent: Math.floor(num(j.sent)), wait: num(j.wait, 0, 600), at: num(j.at), time: num(j.time), paid: num(j.paid),
  };
}
/** The further of two factories, with every win and golden machine from both. */
export function further(a: Works, b: Works): Works {
  const score = (w: Works) => w.stars * 1000 + w.got.length, [lo, hi] = score(a) > score(b) || (score(a) === score(b) && a.made > b.made) ? [b, a] : [a, b], wins = { ...lo.wins };
  for (const k in hi.wins) wins[k] = Math.max(wins[k] || 0, hi.wins[k]); return { ...hi, gold: [...new Set([...lo.gold, ...hi.gold])], wins };
}

export const RUSH = 3, RUSH_WIN = 600, RUSH_PLAYED = 180, RUSH_MAX = 1800, WOUND = 0.6;
/** A match was finished. Any match starts a rush, and a win makes a long one. */
export function played(w: Works, won: boolean, mode: string) { w.rush = Math.min(RUSH_MAX, w.rush + (won ? RUSH_WIN : RUSH_PLAYED)); if (won) { w.wins.any = (w.wins.any || 0) + 1; w.wins[mode] = (w.wins[mode] || 0) + 1; } }

export type Pad = { id: string; name: string; cost: number; hall: number; kind: Kind | 'gold' | 'tune' | 'sell'; locked?: Mode | 'any'; gold?: Gold; step?: Step };
/** `from` is where the dropper hangs: a toy starts a little before it, so it has time to fall before the belt takes it. */
export interface Part { hall: number; x: number; from: number; v: number; size: number; arches: number; odd: '' | 'gold' | 'fake'; gold: boolean; id: number }
export type Event = { k: 'drop'; hall: number; d: number } | { k: 'arch'; hall: number; a: number } | { k: 'chute'; hall: number; v: number; odd: Part['odd'] } | { k: 'button' } | { k: 'order' } | { k: 'full' };

/** The running factory. Knows nothing about pictures, so it can be played by a test at any speed. */
export class Plant {
  parts: Part[] = []; wound = 0; events: Event[] = []; private clock: number[][] = HALLS.map(() => [0.2, 0.7, 1.1, 1.5, 0.4]); private n = 0; private oddIn = 26; private fakeIn = 48;
  constructor(public w: Works, private rnd: () => number = Math.random) {}
  has(id: string) { return this.w.got.includes(id); }
  open(h: number) { return h <= 0 || this.has('door' + (h - 1) + h); }
  get halls() { let n = 1; while (n < HALLS.length && this.open(n)) n++; return n; }
  drops(h: number) { return [0, 1, 2, 3].filter((n) => this.has('drop' + h + n)); }
  arches(h: number) { return [0, 1].filter((n) => this.has('arch' + h + n)); }
  gold(h: number, kind: Gold['kind']) { return GOLD.some((g) => g.hall === h && g.kind === kind && this.w.gold.includes(g.id)); }
  get press() { let n = 0; for (const s of STEPS) if (s.kind === 'press' && this.has(s.id)) n++; return n; }
  /** Real buttons an hour. This is the whole of what the factory can add to your purse, besides one for each order. */
  get perHour() { const n = this.press; return n ? 14 + n * 6 + (this.w.gold.includes('g8') ? 10 : 0) : 0; }
  get tray() { return (this.has('perk22') ? 20 : 8) + (this.w.gold.includes('g10') ? 10 : 0); }
  get awayHours() { return this.has('perk33') ? 6 : 2; }
  get mult() { return (1 + this.w.stars) * (this.w.rush > 0 ? RUSH : 1); }
  hall(h: number) { return this.open(h) ? hallRate(h, this.drops(h), this.arches(h), this.gold(h, 'drop'), this.gold(h, 'arch')) * 1.25 ** this.w.tune[h] : 0; }
  /** Cash a second without winding. */
  get rate() { let r = 0; for (let h = 0; h < HALLS.length; h++) r += this.hall(h); return r * this.mult; }
  private dear() { return (1 + this.w.stars) ** 1.35; }
  cost(s: Step) { return s.cost ? neat(s.cost * this.dear()) : 0; }
  get left() { return STEPS.filter((s) => !this.has(s.id)); }
  /** What can be built now: the next three things, golden machines, tune-ups for finished halls, and selling up at the end. */
  pads(): Pad[] {
    const out: Pad[] = [], left = this.left; for (const s of left) { if (out.length === 3 || !this.open(s.hall)) break; out.push({ id: s.id, name: s.name, cost: this.cost(s), hall: s.kind === 'press' || s.kind === 'truck' ? -1 : s.hall, kind: s.kind, step: s }); if (!s.cost) break; }
    const base = Math.max(this.rate / this.mult, 1);
    if (this.has('drop01')) for (const g of GOLD) if (!this.w.gold.includes(g.id) && (g.hall < 0 ? (g.kind === 'truck' ? this.has('truck00') : this.press > 0) : this.open(g.hall) && this.drops(g.hall).length)) out.push({ id: g.id, name: g.name, cost: neat(base * 20), hall: g.hall, kind: 'gold', gold: g, locked: this.w.wins[g.mode] ? undefined : g.mode });
    for (let h = 0; h < HALLS.length; h++) if (this.open(h) && !left.some((s) => s.hall === h)) out.push({ id: 'tune' + h, name: 'Tune up', cost: this.tuneCost(h), hall: h, kind: 'tune' });
    if (!left.length) out.push({ id: 'sell', name: 'Sell the factory', cost: 0, hall: -1, kind: 'sell' });
    return out;
  }
  private tuneCost(h: number) { const full = hallRate(h, [0, 1, 2, 3], [0, 1], false, false); return neat(full * 150 * 1.6 ** this.w.tune[h] * this.dear()); }
  /** Pays for a pad and builds it. False if it is locked or too dear. */
  buy(id: string): Pad | null {
    const p = this.pads().find((q) => q.id === id); if (!p || p.locked || p.kind === 'sell' || p.cost > this.w.cash) return null; this.w.cash -= p.cost;
    if (p.kind === 'gold') this.w.gold.push(p.id); else if (p.kind === 'tune') this.w.tune[p.hall]++; else this.w.got.push(p.id);
    if (p.id === 'press01') this.w.tray = Math.max(this.w.tray, 5); if (p.kind === 'truck') this.w.wait = 0; return p;
  }
  /** Start again with a bigger name. Hands back the item that was won, or buttons. */
  sell(owned: (k: string) => boolean): { item?: string; buttons?: number } | null {
    if (this.left.length) return null; const w = this.w; w.got = w.got.filter((k) => keeps(STEP[k])); w.cash = 0; w.pile = 0; w.stars++; w.tune = HALLS.map(() => 0); w.order = null; w.wait = 30; this.parts = [];
    const item = SOLD.find((k) => !owned(k)); if (item) return { item }; if (w.paid && w.time - w.paid < 3600) return { buttons: 0 }; w.paid = w.time; return { buttons: SOLD_AFTER };
  }
  /** Takes what is in the tray. Only whole buttons come out. */
  empty() { const n = Math.floor(this.w.tray + 1e-6); this.w.tray = Math.max(0, this.w.tray - n); return n; }
  collect() { const c = this.w.pile; this.w.cash += c; this.w.pile = 0; return c; }
  /** Sends a full truck: cash worth a minute and a quarter of work, and one real button. */
  send() { const o = this.w.order; if (!o || o.have < o.need) return 0; const pay = this.rate * 75 * (this.w.gold.includes('g9') ? 2 : 1); this.w.cash += pay; this.w.order = null; this.w.wait = 60; this.w.sent++; return pay; }
  /** Catches a golden toy or a counterfeit off the belt. */
  grab(id: number) { const i = this.parts.findIndex((p) => p.id === id && p.odd); if (i < 0) return 0; const p = this.parts[i], pay = Math.max(5, this.rate * (p.odd === 'gold' ? 18 : 26)); this.parts.splice(i, 1); this.w.cash += pay; return pay; }
  /** Time away: half pay for up to a few hours, and the button tray fills to its brim and no further. */
  away(sec: number) {
    if (!(sec > 0)) return { cash: 0, buttons: 0 }; const w = this.w, t = Math.min(sec, this.awayHours * 3600), cash = ((this.rate / this.mult) * (1 + w.stars) * t) / 2, had = Math.floor(w.tray);
    w.pile += cash; w.made += cash; if (this.press) w.tray = Math.max(w.tray, Math.min(this.tray, w.tray + (sec / 3600) * this.perHour)); return { cash, buttons: Math.floor(w.tray) - had };
  }
  tick(dt: number, near = 0) {
    const w = this.w, s = dt * (1 + WOUND * this.wound), n = this.halls; w.time += dt; this.wound = Math.max(0, this.wound - dt / 22); if (w.rush > 0) w.rush = Math.max(0, w.rush - dt);
    this.oddIn -= dt; this.fakeIn -= dt;
    for (let h = 0; h < n; h++) {
      const ds = this.drops(h); if (this.gold(h, 'drop')) ds.push(4); const c = this.clock[h];
      for (const d of ds) if ((c[d] -= s) <= 0) {
        c[d] += PERIOD[d]; if (c[d] < 0) c[d] = PERIOD[d]; let odd: Part['odd'] = ''; if (h === near && d !== 4 && w.time > 40) { if (this.oddIn <= 0) { odd = 'gold'; this.oddIn = 34 + this.rnd() * 26; } else if (this.fakeIn <= 0) { odd = 'fake'; this.fakeIn = 55 + this.rnd() * 40; } }
        this.parts.push({ hall: h, x: DROP_X[d] - 0.7, from: DROP_X[d], v: d === 4 ? goldValue(h) : VALUE[d] * SCALE[h], size: d === 4 ? 1.25 : 0.85 + d * 0.17, arches: 0, odd, gold: d === 4, id: ++this.n }); this.events.push({ k: 'drop', hall: h, d });
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i], x0 = p.x; p.x += SPEED * s;
      for (let a = 0; a < 3; a++) if (x0 < ARCH_X[a] && p.x >= ARCH_X[a] && (a === 2 ? this.gold(p.hall, 'arch') : this.has('arch' + p.hall + a))) { p.v *= a === 2 ? 2 : ARCH[a]; p.arches++; this.events.push({ k: 'arch', hall: p.hall, a }); }
      if (p.x < CHUTE) continue; this.parts.splice(i, 1); const v = p.v * 1.25 ** w.tune[p.hall] * this.mult; w.made += v; if (this.has('perk21')) w.cash += v; else w.pile += v; this.events.push({ k: 'chute', hall: p.hall, v, odd: p.odd });
      const o = w.order; if (o && o.hall === p.hall && o.have < o.need && ++o.have === o.need) this.events.push({ k: 'order' });
    }
    if (this.press) { const cap = this.tray, b = Math.floor(w.tray); if (w.tray < cap) { w.tray = Math.min(cap, w.tray + (dt / 3600) * this.perHour); if (Math.floor(w.tray) > b) this.events.push({ k: w.tray >= cap ? 'full' : 'button' }); } }
    if (this.has('truck00') && !w.order && (w.wait -= dt) <= 0) {
      const from = [...Array(n).keys()].filter((h) => this.drops(h).length), h = from[Math.floor(this.rnd() * from.length)] ?? 0; let per = 0; for (const d of this.drops(h)) per += 1 / PERIOD[d]; if (this.gold(h, 'drop')) per += 1 / PERIOD[4];
      w.order = { hall: h, need: Math.max(10, Math.round((per * (85 + this.rnd() * 50)) / 5) * 5), have: 0 }; w.wait = 0;
    }
  }
}
/** $950, $12.4K, $3.1M and so on. */
export function money(v: number) { if (v < 1000) return '$' + (v < 10 && v % 1 ? v.toFixed(1) : Math.floor(v)); const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc']; let i = -1; while (v >= 999.5 && i < u.length - 1) { v /= 1000; i++; } return '$' + (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + u[i]; }
