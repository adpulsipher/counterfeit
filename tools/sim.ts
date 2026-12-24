// Plays many bot-only games as fast as possible. Usage: npm run sim -- <map> <mode> <games> [fakes] [-v]
import { Host } from '../src/sim/host'; import { forMode } from '../src/sim/protocol';
const [map = 'playroom', mode = 'classic', n = '10', fakes = '1'] = process.argv.slice(2), v = process.argv.includes('-v');
const wins: Record<string, number> = {}; let time = 0, stuck = 0; const T0 = Date.now();
for (let g = 0; g < +n; g++) {
  let over = ''; const h = new Host(() => {});
  h.settings = { ...h.settings, ...forMode(mode as any), map: map as any, mode: mode as any, bots: 9, fakes: +fakes };
  if (v) { const c = h.chat.bind(h); h.chat = (p, t, a) => { const s = h.all.bind(h); (h as any).all = (m: any, f: any) => { if (m.k === 'chat' && !m.ghost && h.phase === 'meeting') h.log.push(`    ${p.name}: ${m.text}`); s(m, f); }; c(p, t, a); (h as any).all = s; }; }
  h.syncBots(); h.start(); h.onOver = (w, why) => (over = w + ': ' + why);
  while (!over && h.gt < 1500) h.tick(0.05);
  if (!over) { stuck++; over = 'timeout'; }
  wins[over] = (wins[over] || 0) + 1; time += h.gt; if (v) console.log(h.log.join('\n') + '\n');
}
console.log(map, mode, fakes, JSON.stringify(wins), 'avg', (time / +n).toFixed(0) + 's', 'timeouts', stuck, 'cpu', ((Date.now() - T0) / time).toFixed(2) + 'ms per game second');
