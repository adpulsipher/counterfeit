// Prop Hunt's smoke, rule by rule, with people instead of bots. npx tsx tools/smoke.ts
import { Host } from '../src/sim/host'; import { forMode } from '../src/sim/protocol'; import { dist } from '../src/core/geom';
let bad = 0; const ok = (c: boolean, s: string) => { console.log(c ? 'ok  ' : 'BAD ', s); if (!c) bad++; };
const box: Record<string, any[]> = {}, h = new Host((id: string, m: any) => { (box[id] ||= []).push(m); }), ids = ['a', 'b', 'c', 'd'];
for (const id of ids) h.onMessage(id, { k: 'hello', name: id, cos: {}, uid: id + '-uid' } as any);
h.hostId = 'a'; h.settings = { ...h.settings, ...forMode('prop'), map: 'playroom', mode: 'prop', bots: 0, fakes: 1 }; if (!h.start()) throw new Error('would not start');
const run = (s: number) => { for (let i = 0; i < s * 20; i++) h.tick(0.05); }, A = h.arena;
const fake = h.active.find((p) => p.role === 'fake')!, toy = h.active.find((p) => p.role === 'toy')!, far = h.active.filter((p) => p.role === 'toy')[1];
while (h.phase !== 'play') run(0.1); const near = () => { for (let i = 0; i < 16; i++) { [fake.x, fake.y] = h.world.nearFree(toy.x + Math.cos(i * 0.393) * 1.2, toy.y + Math.sin(i * 0.393) * 1.2); if (h.sees(fake, toy.x, toy.y) || h.arena.blind(fake) && h.world.los(fake.x, fake.y, toy.x, toy.y, h.gt, h.doorList())) return; } };
near(); h.onMessage(toy.id, { k: 'smoke' }); ok(A.state.smoke![toy.id][0] === 2, 'no smoke is wasted while hunters are still wound down');
while (h.t < h.playAt + h.settings.hideTime + 0.2) run(0.1);
[fake.x, fake.y] = h.world.nearFree(h.world.minX + 2, h.world.minY + 2); if (dist(fake.x, fake.y, toy.x, toy.y) > 13) { h.onMessage(toy.id, { k: 'smoke' }); ok(A.state.smoke![toy.id][0] === 2, 'no smoke is wasted with no hunter close'); }
near(); fake.kc = 0; ok(h.sees(fake, toy.x, toy.y), 'the hunter sees the toy first'); h.onMessage(toy.id, { k: 'smoke' }); const t0 = h.t;
ok(A.state.smoke![toy.id][0] === 1, 'one smoke used'); ok(!h.sees(fake, toy.x, toy.y), 'the hunter is blind'); h.onMessage(fake.id, { k: 'kill', id: toy.id }); ok(toy.alive, 'a blind hunter cannot break a toy');
const sh = A.state.shape![toy.id]; h.onMessage(toy.id, { k: 'alt' }); ok(A.state.shape![toy.id] !== sh, 'the toy can change shape in the smoke');
let gone = 0; const step = () => { for (let i = 0; i < 16; i++) { const a = i * 0.393 + 0.2, x = toy.x + Math.cos(a) * 0.2, y = toy.y + Math.sin(a) * 0.2; if (h.world.inside(x, y)) { const ox = toy.x, oy = toy.y; h.onMessage(toy.id, { k: 'mv', x, y, a, m: 1 } as any); const d = dist(ox, oy, toy.x, toy.y); gone += d; return d; } } return 0; };
while (h.t < t0 + 1.9) { h.tick(0.05); step(); } ok(gone > 4, `the toy can run in the smoke (${gone.toFixed(1)} steps' worth)`); while (h.t < t0 + 2.35) { h.tick(0.05); step(); }
ok(h.t - t0 >= 2 && !A.blind(fake), 'the hunter sees again after 2 seconds'); const x = toy.x, y = toy.y, a = toy.a, s2 = A.state.shape![toy.id]; let moved = 0;
while (h.t < t0 + 11.9) { h.tick(0.05); step(); moved = Math.max(moved, dist(x, y, toy.x, toy.y)); if (toy.moving) moved = 99; } h.onMessage(toy.id, { k: 'alt' }); h.onMessage(toy.id, { k: 'smoke' });
ok(moved < 0.01, 'frozen in place for 10 seconds'); ok(toy.a === a, 'and cannot turn'); ok(A.state.shape![toy.id] === s2, 'or change shape'); ok(A.state.smoke![toy.id][0] === 1, 'or throw more smoke');
while (h.t < t0 + 12.1) h.tick(0.05); toy.bank = 3; ok(step() > 0.1, 'then free again'); near(); fake.kc = 0; h.onMessage(toy.id, { k: 'smoke' }); while (A.running(toy)) h.tick(0.05); near(); fake.kc = 0; h.onMessage(fake.id, { k: 'kill', id: toy.id }); ok(!toy.alive, 'a frozen toy can still be caught if it is found');
A.rename(far.id, 'zz'); ok(!!A.state.smoke!.zz && !A.state.smoke![far.id], 'smoke survives reconnecting'); console.log(bad ? bad + ' BAD' : 'all good'); process.exit(bad ? 1 : 0);
