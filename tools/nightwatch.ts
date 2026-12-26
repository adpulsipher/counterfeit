// Headless checks for the host rules, toy history, materials and legacy saves.
import assert from 'node:assert/strict';
import {Host} from '../src/sim/host';
import {forMode} from '../src/sim/protocol';
import {MAP_IDS} from '../src/maps';
import {cleanCos} from '../src/data/items';
import {applyHistory,recordScars,scarKey,type History} from '../src/data/scars';
import {MeshStandardMaterial,ShaderLib} from 'three';
import {weather} from '../src/render/scars';
import {watching} from '../src/sim/awake';

const messages:any[]=[];
const h:any=new Host((id,m)=>messages.push({id,...JSON.parse(JSON.stringify(m))}));
for(const id of ['a','b'])h.onMessage(id,{k:'hello',uid:id,name:id,cos:{}});
h.settings={...h.settings,...forMode('awake'),mode:'awake',bots:0,hideTime:5};
h.syncBots();assert(h.start());
const run=(until:number)=>{while(h.t<until)h.tick(.05)};
const s=h.arena.state.watch,p=h.fakes()[0],q=h.alive().find((a:any)=>a!==p);
run(s.enter+.1);assert(!watching(s,h.t));
h.onMessage(q.id,{k:'alt'});assert.equal(s.distracted,0);
run(s.look+.1);assert(watching(s,h.t));
p.kc=0;p.x=q.x;p.y=q.y;
assert.equal(h.kill(p,q.id),false);
h.onMessage(p.id,{k:'alt'});assert(!watching(s,h.t));const ready=s.ready;
h.onMessage(p.id,{k:'alt'});assert.equal(s.ready,ready);
run(s.look+.1);
const x=q.x,y=q.y;
h.onMessage(q.id,{k:'mv',x:x+.18,y,a:0,m:1});run(h.t+.64);
assert(s.held[q.id]);assert(!s.held[p.id]);assert(!h.kill(p,q.id));
run(s.held[q.id]+.1);
assert(!s.held[q.id]);assert(Math.hypot(q.x-x,q.y-y)>8);assert(h.world.walkable(q.x,q.y));
assert(messages.some(m=>m.k==='tp'&&m.id===q.id&&m.x===q.x));
assert(messages.some(m=>m.k==='state'&&m.arena?.watch?.held[q.id]));
const prior=s.enter;
while(s.enter===prior&&h.phase==='play')h.tick(.05);
assert.notEqual(prior,s.enter);
run(s.look+.2);
h.onMessage(p.id,{k:'mv',x:p.x+.2,y:p.y,a:0,m:1});
run(h.t+.62);assert(s.held[p.id]);
console.log('Both roles, warning, cooldown, distraction, freeze, carry and landing passed');
let visits=0,pickups=0;
for(const map of MAP_IDS){
 const host:any=new Host(()=>{});
 host.settings={...host.settings,...forMode('awake'),mode:'awake',map,bots:8};
 host.syncBots();host.hostId=[...host.players.keys()][0];assert(host.start());
 const watch=host.arena.state.watch;
 let last=0,held=0;
 while(host.phase!=='end'&&host.gt<300){
   host.tick(.05);
   if(watch.enter!==last&&host.t>=watch.enter){visits++;last=watch.enter}
   const n=Object.keys(watch.held).length;
   if(n>held)pickups+=n-held;held=n;
   for(const a of host.alive())assert(host.world.inside(a.x,a.y),map);
 }
 assert.equal(host.phase,'end',map);
}
console.log(MAP_IDS.length,'maps finished',visits,'visits',pickups,'pickups');
// Entering a storm is not enough. The toy has to get back to safety.
const battle:any=new Host(()=>{});
battle.settings={...battle.settings,...forMode('royale'),mode:'royale',bots:4};
battle.syncBots();battle.hostId=[...battle.players.keys()][0];battle.start();
while(battle.phase!=='play')battle.tick(.05);
const br=battle.arena.br, survivor=battle.alive()[0];
br.land(survivor);
br.wound(survivor,1,null,'storm',0,0);
assert.equal(battle.arena.damage(survivor).storms,0);
battle.tick(.05);assert.equal(battle.arena.damage(survivor).storms,1);
br.wound(survivor,1,battle.alive()[1],'dart',0,0);
assert.equal(battle.arena.damage(survivor).hits,1);
console.log('Royale hit and storm recovery passed');
const history:History={},look=cleanCos({toy:'fox'});
recordScars(look,history,true,{hits:5,kills:1,broken:1,storms:1});applyHistory(look,history);
const marks=look.scars!;
assert.deepEqual([marks.scratches,marks.stitches,marks.storms,marks.gold],[4,1,1,1]);
assert.deepEqual(cleanCos(look).scars,marks);
assert.notEqual(scarKey({toy:'robot',build:'a'}),scarKey({toy:'robot',build:'b'}));
const shader:any={...ShaderLib.standard,uniforms:{}};
const m=weather(new MeshStandardMaterial(),marks,1.3,false);
m.onBeforeCompile(shader,{} as any);assert(shader.fragmentShader.includes('vec3 paint='));assert(shader.vertexShader.includes('vUnposed=position'));
const store=new Map<string,string>();store.set('cf_profile',JSON.stringify({buttons:234,cos:{toy:'fox'}}));
Object.assign(globalThis,{matchMedia:()=>({matches:false}),localStorage:{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v)}});
const {profile,save,exportCode,readCode,blend}=await import('../src/client/profile');
assert.equal(profile.buttons,234);assert.deepEqual(profile.history,{});
profile.history=history;save();const saved=readCode(exportCode())!;
assert.deepEqual(saved.history,history);assert.deepEqual(saved.cos.scars,marks);
assert.deepEqual(blend(saved,{...saved,history:{}}).history,history);
console.log('History, network cosmetics, shader injection, legacy save, transfer and merge passed');
