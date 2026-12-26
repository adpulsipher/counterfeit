import type {Host,P} from './host';
import {dist} from '../core/geom';

export interface Watch {
  enter:number; look:number; leave:number; distracted:number; ready:number;
  held:Record<string,number>; side:number;
}
export const watching=(s:Watch,t:number)=>t>=s.look&&t<s.leave&&t>=s.distracted;
export const carried=(s:Watch|undefined,id:string,t:number)=>(s?.held[id]??0)>t;
export class NightWatch {
  readonly state:Watch={enter:0,look:0,leave:0,distracted:0,ready:0,held:{},side:1};
  private tracks=new Map<P,{x:number;y:number;since:number}>();
  private reaction=new Map<P,number>();
  constructor(private h:Host){this.schedule(h.playAt+h.settings.hideTime+3);}
  private schedule(after:number){
    const enter=after+4+Math.random()*9;
    Object.assign(this.state,{enter,look:enter+2.7,leave:enter+8+Math.random()*2,side:Math.random()<.5?-1:1});
    this.reaction.clear();this.tracks.clear();
  }
  distract(p:P){
    const s=this.state,t=this.h.t;
    if(!p.alive||p.role!=='fake'||t<s.enter||t>s.leave-.3||t<s.ready||carried(s,p.id,t))return;
    s.distracted=t+2.75;s.ready=t+23;
    // The human turns back with a short warning. A late distraction can end the visit.
    s.look=s.distracted+.85;this.tracks.clear();this.h.stateDirty=true;
  }
  botPause(p:P){
    const s=this.state,t=this.h.t;
    if(carried(s,p.id,t))return true;
    if(!p.alive||t<s.enter||t<s.distracted||t>=s.leave)return false;
    if(!this.reaction.has(p))this.reaction.set(p,Math.random()<.16? .76:-.15-Math.random()*1.8);
    if(p.role==='fake'&&t>=s.ready&&t>s.look-.4&&t<s.leave-1&&Math.random()<.026)this.distract(p);
    return t>=s.distracted&&t>=s.look+this.reaction.get(p)!;
  }
  private release(p:P){
    const h=this.h,w=h.world;
    const rooms=h.map.rooms.filter(r=>!r.hall).map(r=>w.nearFree(...w.center(r.id)))
      .filter(([x,y])=>dist(p.x,p.y,x,y)>9&&w.walkable(x,y)&&!w.transfer(x,y));
    const open=rooms.filter(([x,y])=>h.alive().every(q=>q===p||dist(x,y,q.x,q.y)>4));
    const pool=open.length?open:rooms;
    [p.x,p.y]=pool[Math.floor(Math.random()*pool.length)]??w.nearFree(0,0);
    p.moving=false;p.lastMv=h.t;p.bank=0;p.kc=Math.max(p.kc,h.t+1);
    p.mind?.landed(p.x,p.y);
    h.send(p.id,{k:'tp',x:p.x,y:p.y});
    delete this.state.held[p.id];this.tracks.delete(p);h.stateDirty=true;
  }
  tick(){
    const h=this.h,s=this.state,t=h.t;
    if(t>s.leave+1.65){this.schedule(t+6);h.stateDirty=true;}
    for(const p of h.alive()){
      if(s.held[p.id]){
        if(t>=s.held[p.id])this.release(p);
        continue;
      }
      if(!watching(s,t)||p.vent>=0||p.seat>=0){this.tracks.delete(p);continue;}
      const q=this.tracks.get(p);
      if(!q||t<s.look+.16){this.tracks.set(p,{x:p.x,y:p.y,since:t});continue;}
      // Allow a short braking/network grace period. Check actual displacement as well as movement input.
      const moving=dist(q.x,q.y,p.x,p.y)>.16;
      const [dx,dy]=h.world.drift(p.x,p.y,h.gt);
      if(!p.moving&&(!moving||dx||dy||h.world.transfer(q.x,q.y))){
        if(dx||dy||moving){q.x=p.x;q.y=p.y;}
        q.since=t;continue;
      }
      if(t-q.since<.31)continue;
      if(!p.moving&&t-q.since<.38)continue;
      s.held[p.id]=t+1.55;p.moving=false;p.inspect=0;p.cams=false;
      h.stateDirty=true;
    }
  }
}
