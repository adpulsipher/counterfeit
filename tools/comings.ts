// People joining, dropping out, coming back and being removed, in every state a game can be in.  npx tsx tools/comings.ts
import { Host } from '../src/sim/host';
import { MODES } from '../src/sim/modes';
import { mapsFor } from '../src/maps';
import type { FromHost } from '../src/sim/protocol';

let bad = 0; const ok = (name: string, v: boolean, more = '') => { if (!v) { bad++; console.log('  FAIL', name, more); } };
interface World { h: Host; box: Record<string, FromHost[]>; run: (s: number) => void; got: (id: string, k: string) => number }
function table(people: number, set: any = {}): World {
  const box: Record<string, FromHost[]> = {}, h = new Host((id, m) => { (box[id] ||= []).push(m); });
  const w: World = { h, box, run: (s) => { for (let i = 0; i < s / 0.05; i++) h.tick(0.05); }, got: (id, k) => (box[id] || []).filter((m) => m.k === k).length };
  for (let i = 0; i < people; i++) h.addPlayer('p' + i, 'P' + i, {}, 'u' + i);
  h.onMessage('p0', { k: 'settings', s: { bots: 0, mode: 'classic', map: 'playroom', tasks: 3, ...set } } as any); return w;
}
const go = (w: World) => { w.h.onMessage('p0', { k: 'start' }); w.h.playAt = w.h.t + 0.1; w.run(0.3); };
const fair = (w: World) => { for (const p of w.h.active) p.role = 'toy'; [...w.h.active].pop()!.role = 'fake'; };

{ // somebody already broken who leaves for good takes their tasks with them
  const w = table(6); go(w); const h = w.h, toys = h.active.filter((p) => p.role === 'toy' && p.id !== 'p0'), v = toys[0], sum = () => h.active.filter((p) => p.role === 'toy' && p.connected).reduce((n, p) => n + p.tasks.filter((t) => !t.done).length, 0);
  v.alive = false; h.removePlayer(v.id); w.run(27); ok('a broken toy that left keeps no tasks', v.tasks.every((t) => t.done), String(v.tasks.length)); const before = h.tasksTotal; w.run(5); ok('its tasks are only taken off once', h.tasksTotal === before && before > 0 && sum() > 0);
  const k = toys[1]; k.alive = false; const t = h.tasksTotal; h.onMessage('p0', { k: 'kick', id: k.id }); ok('removing a broken toy takes its tasks off too', h.phase !== 'play' || h.tasksTotal < t);
}
{ // removing one bot from a full lobby
  const w = table(3, { bots: 9 }), bots = () => [...w.h.players.values()].filter((p) => p.bot); const n = bots().length; w.h.onMessage('p0', { k: 'kick', id: bots()[0].id }); ok('a bot that is removed stays away', bots().length === n - 1, `${n} then ${bots().length}`);
}
{ // somebody waiting for the next game
  const w = table(5); go(w); const h = w.h; h.addPlayer('late', 'Late', {}, 'late'); w.box.late = []; h.callMeeting(h.alive()[0], null); w.run(4); h.onMessage('late', { k: 'chat', text: 'red is sus' }); w.run(2);
  for (const k of ['meet', 'chat', 'claim', 'eject', 'fx', 'state', 'over', 'br']) ok(`someone waiting is not sent "${k}"`, w.got('late', k) === 0); ok('nobody hears someone who is waiting', w.got('p0', 'chat') === 0);
  h.toLobby(); h.onMessage('late', { k: 'chat', text: 'hello' }); ok('they can talk in the lobby', w.got('p0', 'chat') === 1);
}
{ // voted out, but already removed
  const w = table(6); go(w); fair(w); const h = w.h; h.callMeeting(h.alive()[0], null); h.meeting!.voteAt = h.t; const v = h.players.get('p2')!; for (const p of h.alive()) h.vote(p, 'p2'); h.onMessage('p0', { k: 'kick', id: v.id }); w.run(3); const e = (w.box.p1 || []).find((m) => m.k === 'eject') as any; ok('nobody is sent back when the pick has gone', !!e && e.out === null, JSON.stringify(e?.out));
}
{ // coming back under a new id in the middle of a meeting
  const w = table(6); go(w); const h = w.h, a = h.players.get('p3')!; a.alive = false; h.bodies = [{ id: 'b', pid: 'p3', x: a.x, y: a.y, a: 0, cos: a.cos, at: h.t } as any]; h.removePlayer('p3'); h.callMeeting(h.alive()[0], h.bodies[0]); h.addPlayer('n3', 'P3', {}, 'u3');
  ok('the one who came back is known by the new id', h.meeting!.newDead.includes('n3') && !h.meeting!.newDead.includes('p3') && h.meeting!.victim === 'n3'); ok('they are shown the meeting', w.got('n3', 'meet') > 0 && w.got('n3', 'begin') === 1);
}
{ // coming back when you were inside a mouse hole
  const w = table(5); go(w); const h = w.h, f = h.fakes()[0]; if (f.id === 'p0') f.uid = 'u0'; const v = h.map.vents[0]; f.x = v.x; f.y = v.y; f.vent = 0; if (f.id !== 'p0') { h.removePlayer(f.id); h.addPlayer('back', 'Back', {}, f.uid); ok('coming back lets you out of the hole', f.vent < 0 && f.id === 'back'); }
}
{ // the game ended while you were cut off: it still pays, once
  const w = table(5); go(w); const h = w.h; h.removePlayer('p2'); h.finish('toy', 'test'); h.addPlayer('b2', 'P2', {}, 'u2'); const o = (w.box.b2 || []).filter((m) => m.k === 'over') as any[];
  ok('a finished game still pays someone who was cut off', o.length === 1 && o[0].roles.b2 !== undefined && !('p2' in o[0].roles), String(o.length)); h.removePlayer('b2'); h.addPlayer('c2', 'P2', {}, 'u2'); ok('but only once', w.got('c2', 'over') === 0 && w.got('c2', 'begin') === 0);
}
{ // nonsense seats
  const w = table(4, { map: 'playroom' }); go(w); for (const s of [NaN, 0.5, Infinity, '1', null, undefined]) { try { w.h.ride(w.h.alive()[0], s as any); } catch (e) { ok('odd seat ' + s, false, String(e)); } } ok('nobody sits on half a seat', w.h.alive()[0].seat < 0);
}
// every mode and map: people come and go at random, and the round must still end
const modes = Object.keys(MODES) as (keyof typeof MODES)[]; let rounds = 0, r = 5; const R = () => ((r = (r * 1103515245 + 12345) % 2147483648) / 2147483648);
for (const mode of modes) for (const map of mapsFor(mode)) {
  const w = table(3 + Math.floor(R() * 4), { mode, map, bots: 3, roundTime: 90 }), h = w.h; let n = 0, over = 0; h.onOver = () => { over++; }; w.h.onMessage('p0', { k: 'start' });
  try {
    for (let s = 0; s < 420 && !over; s += 1) {
      w.run(1); const all = [...h.players.values()].filter((p) => !p.bot && p.id !== 'p0'), p = all[Math.floor(R() * all.length)], u = R();
      if (p && u < 0.05) h.removePlayer(p.id); else if (u < 0.12) h.addPlayer('j' + ++n, 'J' + n, {}, p && !p.connected ? p.uid : 'x' + n); else if (p && u < 0.13) h.onMessage('p0', { k: 'kick', id: p.id }); else if (u < 0.16 && h.phase === 'play' && mode === 'classic' && h.alive()[0]) h.callMeeting(h.alive()[0], null);
      for (const q of h.players.values()) if (![q.x, q.y].every(Number.isFinite)) throw Error(q.name + ' is nowhere');
      if (h.tasksTotal < 0 || h.tasksDone > h.tasksTotal + 0.01) throw Error(`tasks ${h.tasksDone} of ${h.tasksTotal}`);
    }
    if (mode !== 'classic') ok(`${mode} on ${map} ends`, over === 1, `phase ${h.phase}, ${h.alive().length} left`); h.toLobby(); h.onMessage('p0', { k: 'start' }); w.run(2); ok(`${mode} on ${map} starts again`, h.phase !== 'lobby', h.phase); rounds++;
  } catch (e: any) { ok(`${mode} on ${map}`, false, e.stack.split('\n').slice(0, 4).join(' ')); }
}
console.log(bad ? `${bad} problems` : `comings and goings ok, ${rounds} rounds`); process.exit(bad ? 1 : 0);
