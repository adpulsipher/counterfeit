import { FOOT } from '../core/propdefs';
import type { MapDef } from '../maps/types';

export const MODES = {
  classic: ['Classic','Do tasks, find the counterfeits, vote them out.'],
  awake: ['The Human Is Awake','Survive until morning or catch every toy. When the eyes open, both sides must freeze. Tasks shorten the night.'],
  hide: ['Hide and seek','Survive until morning. Finish tasks to shorten the night.'],
  recall: ['Recall','Every toy that gets caught joins the hunters.'],
  infection: ['Infection','Infected toys spread a short-range curse. Break contact before it takes hold.'],
  prop: ['Prop Hunt','Stand still and you become a piece of the room’s furniture. If a hunter is on to you, throw smoke and run. When it clears you freeze as your shape for a while.'],
  royale: ['Toy Royale','Glide in, open chests for toy guns and armour, and outrun the storm. Last toy standing wins.'],
  potato: ['Hot Potato','Pass the fuse with Break. Whoever holds it when time runs out explodes.'],
  double: ['Double Trouble','Rival counterfeit crews. Break the others before they break yours.'],
  midnight: ['Midnight','Total darkness. Your flashlight runs on a battery, so switch it off to save it and hunt for fresh ones.'],
  boss: ['Boss Battle','Team up against a giant wind-up toy. Complete task steps to drain its power.']
} as const;
export type Mode=keyof typeof MODES;
export const combat=(m:Mode)=>m==='double'||m==='royale';
export const grace=(m:Mode,n:number)=>combat(m)||m==='potato'?0:n;
export const dances=['Backflip','Breakdance','Moonwalk','Malfunction','Play dead','Confetti','Cry','In sync'];
export interface ArenaState { watch?:import("./awake").Watch; fuse:number; holder:string; power:number; crew:Record<string,number>;
  /** Midnight: charge from 0 to 1, when it was measured, and whether the flashlight is on. */
  bat?:Record<string,[number,number,number]>; cells?:[number,number][];
  /** Prop Hunt: which piece of furniture each toy turns into. */
  shape?:Record<string,number>;
  /** Prop Hunt: smoke left, when the last one clears, and when its thrower can move again. */
  smoke?:Record<string,[number,number,number]>;
  /** Prop Hunt: when each hunter caught in smoke can see again. */ blind?:Record<string,number> }
/** How close a hunter must be for smoke to reach them. */
export const SMOKE_REACH=12;
/** Double Trouble's crews, in order. */
export const CREWS:[string,number][]=[['Red',0xff4e69],['Blue',0x44dfff],['Green',0x7dff6a],['Yellow',0xffd84a]];
/** Seconds a full battery lasts, unless the host changed it. */
export const BATTERY=55;
export const charge=(b:[number,number,number]|undefined,t:number,life=BATTERY)=>b?Math.max(0,b[0]-(b[2]?Math.max(0,t-b[1])/life:0)):1;
/** How well a flashlight works: 0 off or flat, a weak beam when nearly flat, 1 bright. */
export const beam=(b:[number,number,number]|undefined,t:number,life=BATTERY)=>{const c=charge(b,t,life);return !b||b[2]&&c>0?c>.15?1:.55:0;};
/** Furniture on this map that a toy could pass for. */
export function shapes(map:MapDef):string[] {
  const n=new Map<string,number>();
  for(const p of map.props){const f=FOOT[p.k];if(!f.none&&!f.tall&&(f.r??Math.max(f.w!,f.d!)/2)<1.15)n.set(p.k,(n.get(p.k)||0)+1);}
  return [...n].sort((a,b)=>b[1]-a[1]).map(q=>q[0]).slice(0,8);
}
export type ReplayFrame=[number,...number[]];
export interface Replay { ids:string[]; frames:ReplayFrame[]; events:[number,string,string][] }
export function lit(x:number,y:number,a:number,tx:number,ty:number,power=1) {
  const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
  return d<2.3 || (d<10*power && dx*Math.cos(a)+dy*Math.sin(a)>d*.79);
}
