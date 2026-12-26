/** Stored by toy, including a separate entry for each workshop build. */
export type Scars={seed:number;scratches:number;stitches:number;storms:number;gold:number};
export type History=Record<string,Scars>;
type Look={toy:string;build?:string;scars?:Scars};
export const scarKey=(c:Look)=>c.toy==='robot'&&c.build?'build/'+c.build:c.toy;
const count=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)?Math.max(0,Math.min(999999,Math.floor(x))):0;
export function scars(raw?:Partial<Scars>):Scars|undefined {
  if(!raw||!count(raw.seed))return;
  return {seed:count(raw.seed),scratches:count(raw.scratches),stitches:count(raw.stitches),storms:count(raw.storms),gold:count(raw.gold)};
}
export function histories(...sources:History[]){
  const out:History={};
  for(const src of sources)for(const [key,value] of Object.entries(src??{})){
    if(!/^(?:build\/)?[a-zA-Z0-9._-]{1,200}$/.test(key)||key in Object.prototype)continue;
    const v=scars(value);if(!v)continue;
    const old=out[key];
    if(old)for(const k of ['scratches','stitches','storms','gold'] as const)v[k]=Math.max(old[k],v[k]);
    out[key]=v;
  }
  return out;
}
/** Players who like their toys clean can keep the marks off. The history is still kept. */
export const marks={on:true};
export function applyHistory(c:Look,history:History){
  const v=history[scarKey(c)];if(v&&marks.on)c.scars=v;else delete c.scars;
}
export function recordScars(c:Look,history:History,won:boolean,round:{kills:number;hits?:number;broken?:number;storms?:number}){
  const key=scarKey(c),old=scars(history[key])??{seed:1+Math.floor(Math.random()*999998),scratches:0,stitches:0,storms:0,gold:0};
  const broken=count(round.broken),scratches=Math.min(4,count(round.kills)+Math.ceil(count(round.hits)/4)+broken);
  history[key]=scars({seed:old.seed,scratches:old.scratches+scratches,stitches:old.stitches+broken,storms:old.storms+count(round.storms),gold:old.gold+Number(won)})!;
  return [scratches&&'Scratched',broken&&'Stitched up',round.storms&&'Storm faded',won&&'Gold repair'].filter(Boolean).join(', ');
}
