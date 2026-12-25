// Plays the toy factory by itself at high speed and checks its pace: `tsx tools/tycoon.ts`.
import { Plant, works, STEPS, GOLD, HALLS, further, played, money, SOLD, type Works } from '../src/factory/tycoon';
let bad = 0; const ok = (c: boolean, s: string) => { console.log(c ? 'ok  ' : 'BAD ', s); if (!c) bad++; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
interface Run { t: number; buttons: number; items: [number, string][]; doors: number[]; gap: number; sold: number[]; hour: number[]; w: Works; log: string[] }
/** wins: a win every so many seconds of factory time. care: how much of the time the player winds, catches things and sends trucks. */
function play(hours: number, o: { wins?: number; care: number; w?: Works }): Run {
  const w = o.w || works(), p = new Plant(w, rnd), r: Run = { t: 0, buttons: 0, items: [], doors: [], gap: 0, sold: [], hour: [], w, log: [] }, own = new Set<string>(); let last = 0, busy = 0, nextWin = o.wins || 1e9, m = 0; const modes = ['classic', 'prop', 'potato', 'royale', 'boss', 'infection', 'midnight', 'recall', 'double', 'hide'];
  while (r.t < hours * 3600) {
    p.tick(0.1, p.halls - 1); r.t += 0.1; busy -= 0.1; for (const e of p.events) if (e.k === 'chute' && !(e.v >= 0)) throw Error('bad cash'); p.events.length = 0; if (rnd() < 0.1 * o.care) p.wound = Math.min(1, p.wound + 0.12);
    if (r.t > nextWin) { nextWin += o.wins!; played(w, true, modes[m++ % modes.length]); }
    if (Math.round(r.t * 10) % 36000 === 0) r.hour.push(r.buttons);
    if (busy > 0) continue; busy = 1.4; // walking from one thing to the next
    p.collect(); const n = p.empty(); r.buttons += n; if (o.care > 0.3 && p.send()) { r.buttons++; busy = 2; } for (const q of p.parts) if (q.odd && rnd() < o.care * 0.5) { p.grab(q.id); break; }
    const next = p.left[0], can = p.pads().filter((q) => !q.locked && q.kind !== 'sell' && q.cost <= w.cash && !(q.kind === 'tune' && next && q.cost > p.cost(next) * 0.25)).sort((a, b) => +(b.kind === 'gold') - +(a.kind === 'gold') || a.cost - b.cost)[0];
    if (can) { const q = p.buy(can.id)!; if (q.step) { if (!r.sold.length) r.gap = Math.max(r.gap, r.t - last); last = r.t; r.log.push(`${(r.t / 60).toFixed(1)}m ${q.name} ${money(q.cost)}`); if (q.step.kind === 'item') { own.add(q.step.item!); r.items.push([r.t / 60, q.name]); } if (q.kind === 'door') r.doors.push(r.t / 60); } busy = 2.2; }
    else if (!p.left.length) { const s = p.sell((k) => own.has(k))!; r.sold.push(r.t / 60); last = r.t; if (s.item) { own.add(s.item); r.items.push([r.t / 60, s.item]); } else r.buttons += s.buttons!; }
  }
  return r;
}
const f = (l: number[]) => l.map((v) => v.toFixed(0)).join(', ');
console.log(STEPS.map((s) => s.name + ' ' + money(s.cost)).join(' | '));
const calm = play(5, { care: 0.6 }), idle = play(5, { care: 0 }), winner = play(5, { care: 0.6, wins: 900 }), long = play(24, { care: 1, wins: 600 });
for (const [n, r] of [['no wins', calm], ['hands off', idle], ['a win every 15 min', winner], ['24 hours, winning all day', long]] as const) console.log(`\n${n}\n  halls open at ${f(r.doors.slice(0, 3))} min | sold at ${f(r.sold.slice(0, 8))} (${r.sold.length} times) | longest wait ${(r.gap / 60).toFixed(1)} min\n  items ${r.items.map(([t, s]) => t.toFixed(0) + 'm ' + s).join(', ')}\n  buttons by hour ${r.hour.slice(0, 6).join(', ')}${r.hour.length > 6 ? ' … ' + r.hour.at(-1) : ''}`);
if (process.argv[2]) console.log(calm.log.join('\n'));
ok(calm.items.filter(([t]) => t <= 60).length >= 4, 'an hour with no wins earns at least four factory items'); ok(calm.items[0][0] < 8, 'the first item comes in the first few minutes');
ok(calm.sold.length > 0 && idle.sold.length > 0, 'the whole factory can be finished without ever winning a match'); ok(calm.gap < 12 * 60, 'nobody waits more than twelve minutes for the next thing');
ok(winner.sold[0] < calm.sold[0] * 0.72, `winning is much faster (${winner.sold[0]?.toFixed(0)} against ${calm.sold[0]?.toFixed(0)} min)`);
const most = Math.max(...long.hour.map((b, i) => b - (long.hour[i - 1] || 0))); ok(most < 120, `never more than 120 buttons in an hour, even after a day (most was ${most})`); ok(calm.hour[0] >= 25, `an hour is worth buttons too (${calm.hour[0]})`);
// rules
{ const w = works({ cash: 1e9, got: [...STEPS.filter((s) => s.hall === 0).map((s) => s.id), 'drop10'] }), p = new Plant(w, rnd); ok(!p.buy('g2'), 'a golden machine stays shut without the win'); played(w, true, 'prop'); ok(!!p.buy('g2'), 'and opens with it'); ok(p.pads().some((q) => q.kind === 'tune'), 'a finished hall can be tuned up'); }
{ const p = new Plant(works(), rnd); ok(p.pads().length === 1 && p.pads()[0].cost === 0, 'a new factory starts with one free pad'); ok(!p.sell(() => false), 'an unfinished factory cannot be sold'); p.buy('drop00'); ok(!p.buy('door01'), 'pads cannot be bought out of turn'); }
{ const w = works({ got: STEPS.map((s) => s.id), tray: 3 }), p = new Plant(w, rnd), a = p.away(1e9); ok(w.tray === p.tray, 'the tray stops at the brim while away'); ok(a.cash > 0 && Number.isFinite(a.cash), 'the line keeps earning while away'); const c = w.pile; p.away(-50); ok(w.pile === c, 'a clock set back changes nothing'); w.gold.push('g0'); const s = p.sell(() => false)!; ok(s.item === SOLD[0] && w.gold.includes('g0') && p.has('press01') && !p.has('drop00') && w.stars === 1, 'selling keeps golden machines and the button machine'); }
for (const j of [null, 5, 'x', { cash: NaN, got: ['nope', 'drop00', 'drop00'], order: { hall: 9 }, tune: 'a', wins: { any: -4, junk: 3 }, tray: 1e9 }, { order: { hall: 0, need: 1e99 } }]) { const w = works(j), p = new Plant(w, rnd); for (let i = 0; i < 200; i++) p.tick(0.1); ok(Number.isFinite(w.cash + w.pile + w.tray) && w.tray <= 99, 'reads a broken save: ' + JSON.stringify(j)); }
{ const a = works({ got: ['drop00', 'drop01'], gold: ['g0'], wins: { any: 2 } }), b = works({ got: ['drop00'], stars: 1, gold: ['g1'], wins: { any: 1, classic: 1 } }), c = further(a, b); ok(c.stars === 1 && c.gold.length === 2 && c.wins.any === 2 && c.wins.classic === 1, 'joining two saves keeps the best of both'); ok(JSON.stringify(works(JSON.parse(JSON.stringify(long.w)))) === JSON.stringify(long.w), 'a save reads back the same'); }
ok(new Set(STEPS.map((s) => s.id)).size === STEPS.length && GOLD.every((g) => g.hall < HALLS.length), 'every pad has its own name');
console.log(bad ? bad + ' BAD' : 'all good'); process.exit(bad ? 1 : 0);
