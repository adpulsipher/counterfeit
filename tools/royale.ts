// Bots play Toy Royale and report how the fights went. npx tsx tools/royale.ts <games per map> [bots] [map,map] [skill]
import { Host } from '../src/sim/host'; import { forMode } from '../src/sim/protocol'; import { MAP_IDS } from '../src/maps'; import { dist } from '../src/core/geom'; import { GUNS } from '../src/sim/guns';
import { roomOf } from '../src/core/world';
import { mapsFor } from '../src/maps';
type Counts=Record<string,number>;
const results:Record<string,{land:Counts;fall:Counts;wins:Counts;visits:Counts;first:number[];times:number[];ticks:number;ms:number;unfinished:number}>={};
const add=(c:Counts,name:string)=>{c[name]=(c[name]||0)+1};

const [n = '2', bots = '9', only = '', skill = '1'] = process.argv.slice(2), T: Record<string, number> = {}; let games = 0, len = 0, stuck = 0, outside = 0, unarmed = 0, slow = 0, first = 0, winHp = 0, top = 0, bytes = 0; const lens: number[] = [];
for (const map of only ? only.split(',') : MAP_IDS) for (let i = 0; i < +n; i++) {
  if(!mapsFor('royale').includes(map as any))throw Error('Unknown map '+map);
  const metrics=results[map]??={land:{},fall:{},wins:{},visits:{},first:[],times:[],ticks:0,ms:0,unfinished:0};
  let over = ''; const h = new Host((_, m) => { bytes += JSON.stringify(m).length; }) as any; h.settings = { ...h.settings, ...forMode('royale',map as any), map, mode: 'royale', bots: +bots, botSkill: +skill }; h.syncBots(); h.hostId = [...h.players.keys()][0]; if (!h.start()) { console.log('no start', map); continue; } h.onOver = (_: string, y: string) => { over = y; };
  const game=h.arena.br,land=game.land.bind(game),out=game.out.bind(game),dropped=new Set(),seen=new Set();
  const place=(p:any)=>roomOf(h.world.place(p.x,p.y));
  game.land=(p:any)=>{land(p);if(!dropped.has(p)){add(metrics.land,place(p));dropped.add(p);}};
  game.out=(p:any,by:any,how:string)=>{out(p,by,how);if(!p.alive)add(metrics.fall,place(p));};
  const at = new Map<string, any>(), t0 = performance.now(); let k = 0, f = 0;
  while (!over && h.gt < 600) { h.tick(0.05); const br = h.arena.br; if (!f && h.alive().length < +bots) f = h.gt; if (!(k++ % 20) && h.phase === 'play') for (const p of h.alive()) { if(!br.air(p)){const r=h.world.roomAt(p.x,p.y);if(r&&!r.hall&&!seen.has(p.id+r.id)){seen.add(p.id+r.id);add(metrics.visits,r.name);}}
    if (!h.world.inside(p.x, p.y) && !br.air(p)) { outside++; } const b = br.bots.get(p), o = at.get(p.id); if (!o || dist(p.x, p.y, o[0], o[1]) > 0.6 || !b?.path.length || br.air(p) || br.pack(p).heal) at.set(p.id, [p.x, p.y, h.t]); else if (h.t - o[2] > 8) { stuck++; if (stuck < 5) console.log('stuck', map, p.x.toFixed(1), p.y.toFixed(1), b.going); at.set(p.id, [p.x, p.y, h.t]); } if (Math.abs(h.gt - 45) < 0.6) unarmed += br.pack(p).guns.some(Boolean) ? 0 : 1; } }
  metrics.ms+=performance.now()-t0;metrics.ticks+=k;metrics.times.push(Math.round(h.gt));metrics.first.push(Math.floor(f));if(!over)metrics.unfinished++;
  games++; len += h.gt; lens.push(Math.round(h.gt)); first += f; slow = Math.max(slow, (performance.now() - t0) / (h.gt * 20)); for (const q in h.arena.br.tally) T[q] = (T[q] || 0) + h.arena.br.tally[q]; const w = h.alive()[0]; if(w)add(metrics.wins,game.held(w)||'unarmed');
  if (w) { winHp += h.arena.br.pack(w).hp; top += w.kills; } if (!over) console.log('UNFINISHED', map, h.alive().length);
}
for(const [id,m] of Object.entries(results)){
 const {land,fall,visits,wins,times,first,ms,ticks,unfinished}=m;
 console.log(id,JSON.stringify({land,fall,visits,wins,times,first,unfinished,avgTick:+(ms/ticks).toFixed(4)}));
}
const per = (q: string) => ((T[q] || 0) / games).toFixed(1); console.log(games, 'games |', (len / games).toFixed(0) + 's', `(${Math.min(...lens)}-${Math.max(...lens)})`, '| first out', (first / games).toFixed(0) + 's', '| no gun at 45s', (unarmed / games).toFixed(1), '| winner', (winHp / games).toFixed(0), 'hp', (top / games).toFixed(1), 'breaks | stuck', stuck, 'outside', outside, '| ms/tick', slow.toFixed(2));
console.log('  outs  ', Object.keys(T).filter((q) => q.startsWith('out')).map((q) => q.slice(4) + ' ' + per(q)).join(', '), '| cracks', per('crack'), 'chests', per('chest'), 'deliveries', per('crate'), 'ammo crates', per('ammo'), 'dry', per('dry'), 'springs', per('spring')); console.log('  aim   ', Object.keys(GUNS).map((g) => `${g} ${per('fire ' + g)} shots ${Math.round(100 * (T['hit ' + g] || 0) / Math.max(1, (T['fire ' + g] || 0) * GUNS[g as 'dart'].n))}%`).join(', '));
