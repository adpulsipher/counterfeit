// Broke a toy alone, then crossed the map with somebody. Do the bots weigh that, or pile on? npx tsx tools/alibi.ts [games per case] [case] [-v]
import { Host } from '../src/sim/host';
const N = +(process.argv[2] || 60), only = process.argv[3]?.startsWith('-') ? '' : process.argv[3], v = process.argv.includes('-v');
// seen: seconds before the break that a witness saw me alone with the toy. walk: seconds spent with a companion after. say: what I type once I am named (or after 12 s).
type Case = { name: string; seen?: number; walk: number; say?: (c: string, r: string) => string[]; kill?: number; two?: boolean; lie?: boolean; most?: number; least?: number };
const cases: Case[] = [
  { name: 'alibi, I speak up', seen: 4, walk: 30, say: (c) => [`i was with ${c} the whole time`], most: 0.08 },
  { name: 'alibi, "the other guy"', seen: 4, walk: 30, say: () => ['i was with the other guy the whole time'], most: 0.12 },
  { name: 'alibi, I say nothing', seen: 4, walk: 30, most: 0.2 },
  { name: 'no alibi, just seen with it', seen: 4, walk: 0, most: 0.45 },
  { name: 'no alibi, but I answer', seen: 4, walk: 0, say: (_c, r) => [`i was in ${r}`], most: 0.35 },
  { name: 'alibi is a lie', seen: 4, walk: 0, lie: true, say: (c) => [`i was with ${c} the whole time`], least: 0.5 },
  { name: 'one saw me do it', walk: 0, kill: 1, least: 0.55 },
  { name: 'two saw me do it', walk: 0, kill: 2, least: 0.85 },
];
let bad = 0;
for (const c of cases) {
  if (only && !c.name.includes(only)) continue; let me = 0, other = 0, none = 0, first = 0, firstN = 0, votes = 0, n = 0;
  for (let g = 0; g < N; g++) {
    const h = new Host(() => {}) as any; h.onMessage('me', { k: 'hello', name: 'Techtron', uid: 'u', cos: {} }); h.settings = { ...h.settings, map: ['playroom', 'workshop', 'pirate', 'candy'][g % 4], bots: 8, fakes: 1, part: 'fake' }; h.hostId = 'me'; h.syncBots(); h.start(); while (h.phase !== 'play') h.tick(0.05); h.playAt -= 40;
    const m = h.players.get('me'), B = [...h.players.values()].filter((p: any) => p.bot), rooms = h.map.rooms.filter((r: any) => !r.hall).sort(() => Math.random() - 0.5), mid = (r: any) => h.world.nearFree(...h.world.center(r.id));
    const [vic, wit, pal, wit2, ...rest] = B, at = (p: any, q: number[], j = 0) => { [p.x, p.y] = h.world.nearFree(q[0] + j, q[1]); p.vent = p.seat = -1; p.moving = false; if (p.mind) { p.mind.goal = null; p.mind.path = []; p.mind.pauseUntil = h.t + 9; } };
    for (const p of B) for (const q in p.mind.sus) p.mind.sus[q] = p.mind.sus[q] * 0.8; const A = mid(rooms[0]), Z = mid(rooms[1]), away = (p: any, i: number) => at(p, mid(rooms[2 + (i % (rooms.length - 2))]));
    const run = (s: number, f: (k: number) => void) => { for (let t = 0; t < s && h.phase === 'play'; t += 0.05) { h.sab = null; f(t / s); h.tick(0.05); } };
    const others = () => { rest.forEach((p: any, i: number) => away(p, i + 2)); away(wit2, 1); };
    run(1, () => { others(); away(pal, 0); away(vic, 5); away(wit, 3); }); for (const p of B) { const q = p.mind; q.seen = {}; q.trail = {}; q.near = {}; q.myRooms = []; q.along = {}; }
    run(2, () => { others(); away(pal, 0); at(vic, A, 1); at(m, A); if (c.seen) at(wit, A, -2.5); else away(wit, 3); });
    run(c.seen || 2, () => { others(); away(pal, 0); away(wit, 3); at(vic, A, 1); at(m, A); });
    if (c.kill) { at(wit, A, -2.5); if (c.kill > 1) at(wit2, A, -3); for (const p of B) for (const w of [wit, wit2]) { delete p.mind.seen[w.id]; delete p.mind.trail[w.id]; delete p.mind.along[w.id]; delete w.mind.along[p.id]; delete w.mind.seen[p.id]; } for (const p of [wit, wit2]) p.mind.look(); }
    m.kc = 0; at(vic, A, 0.8); at(m, A); if (!h.kill(m, vic.id)) continue; if (h.phase !== 'play') continue; const body = h.bodies[0];
    if (!c.kill) { const path = h.world.path(m.x, m.y, Z[0], Z[1], h.gt) || [Z]; if (c.walk) run(c.walk, (k) => { others(); away(wit, 3); const i = Math.min(path.length - 1, Math.floor(k * path.length)); at(m, path[i]); at(pal, path[i], 1); m.moving = pal.moving = true; }); else run(12, () => { others(); away(wit, 3); away(pal, 0); at(m, Z); }); }
    if (h.phase !== 'play') continue; const by = c.kill ? wit : rest[0]; if (!c.kill) { at(by, [body.x + 1.5, body.y]); by.mind.look(); } h.callMeeting(by, body); n++;
    let out: any, named = 0, vt: number[] = []; const all = h.all.bind(h), log: string[] = [], nm = (id: string) => h.players.get(id)?.name; h.all = (x: any, f: any) => { if (x.k === 'eject') out = x; if (x.k === 'claim' && x.act.who === 'me' || x.k === 'claim' && x.act.with === 'me') named ||= h.t; if (x.k === 'chat' && !x.ghost) log.push(`  ${(h.t - h.meeting.start).toFixed(0)}s ${nm(x.id)}: ${x.text}`); all(x, f); };
    const vote = h.vote.bind(h); h.vote = (p: any, w: string) => { const had = h.votes[p.id]; vote(p, w); if (!had && h.votes[p.id]) { log.push(`  ${(h.t - h.meeting.start).toFixed(0)}s [${p.name} votes ${nm(w) || w}]`); if (p.bot && w === 'me') vt.push(h.t); } };
    const words = c.say?.(pal.name, rooms[1].name) || []; let i = 0, t0 = 0; for (let t = 0; t < 20 * 150 && h.phase === 'meeting'; t++) { const s = h.t - h.meeting.start; if (i < words.length && ((named && h.t > named + 6) || s > 14) && h.t > t0 + 4) { h.onMessage('me', { k: 'chat', text: words[i++] }); t0 = h.t; } h.tick(0.05); }
    votes += vt.length; if (named && vt.length) { first += vt[0] - named; firstN++; } if (!out?.out) none++; else if (out.out === 'me') me++; else other++;
    if (v && (process.argv.includes('-wrong') ? out?.out && out.out !== 'me' : g < 3)) console.log(`${c.name}: with ${pal.name}, broke ${vic.name}, seen by ${wit.name}\n` + log.join('\n') + `\n  => ${nm(out?.out) || 'nobody'}`);
  }
  const r = me / n, ok = !(c.most !== undefined && r > c.most) && !(c.least !== undefined && r < c.least); if (!ok) bad++;
  console.log((ok ? 'ok   ' : 'BAD  ') + c.name.padEnd(30), `me sent back ${Math.round(r * 100)}%`, `| somebody else ${Math.round((other / n) * 100)}%`, `| nobody ${Math.round((none / n) * 100)}%`, `| votes on me ${(votes / n).toFixed(1)} of 8`, firstN ? `| first one ${(first / firstN).toFixed(0)}s after I was named` : '', `(${n})`);
}
console.log(bad ? bad + ' bad' : 'all good'); process.exit(bad ? 1 : 0);
