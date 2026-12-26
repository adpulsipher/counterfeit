import { ITEM, ITEMS, seasonId } from '../data/items';

export const toys = ITEMS.filter(i=>i.slot==='toy');
const count = (v:unknown) => typeof v==='number' && Number.isFinite(v) ? Math.min(1e8,Math.max(0,Math.floor(v))) : 0;
export function album(a:any={}) {
  const period=(v:any)=>({start:count(v?.start), games:count(v?.games), wins:count(v?.wins), tasks:count(v?.tasks), claimed:!!v?.claimed});
  const choice=(v:any,n:number)=>count(v)%n;
  return {
    xp:count(a?.xp), boxes:count(a?.boxes), day:period(a?.day), week:period(a?.week), season:period(a?.season),
    claims:Array.isArray(a?.claims)?a.claims.filter((k:any)=>typeof k==='string' && k.length<50).slice(-1000) as string[]:[] as string[],
    mastery:Object.fromEntries(toys.map(i=>[i.id,count(a?.mastery?.[i.id])])),
    best:count(a?.best), taps:count(a?.taps),
    wall:choice(a?.wall,4), wood:choice(a?.wood,3), light:choice(a?.light,3), rug:choice(a?.rug,4), furniture:choice(a?.furniture,3),
    title:choice(a?.title,5), banner:choice(a?.banner,8), secret:count(a?.secret),
    display:Array.isArray(a?.display)?[...new Set<string>(a.display.filter((k:any)=>typeof k==='string'&&ITEM['toy:'+k]))].slice(0,6):[] as string[]
  };
}
export type Album=ReturnType<typeof album>;
export function periods(a:Album){
  const day=Math.floor(Date.now()/86400000);
  for(const [key,start] of [['day',day],['week',Math.floor((day+3)/7)],['season',seasonId()]] as const)
    if(a[key].start!==start) a[key]={start,games:0,wins:0,tasks:0,claimed:false};
}

