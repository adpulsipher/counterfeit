import type { Host, P } from './host';
import { CREWS, SMOKE_REACH, beam, charge, combat, shapes, type ArenaState, type Replay } from './modes';
import { dist } from '../core/geom';
import { RANGES, badGuys, type Role } from './protocol';
import {NightWatch} from './awake';
import { Royale } from './royale';

export class Arena {
  state:ArenaState={holder:'',fuse:0,power:1,crew:{}};
  br?:Royale;
  watch?:NightWatch;
  wear=new Map<P,{hits:number;broken:number;storms:number}>();
  damage(p:P){
    if(!this.wear.has(p))this.wear.set(p,{hits:0,broken:0,storms:0});
    return this.wear.get(p)!;
  }
  replay:Replay={ids:[],frames:[],events:[]};
  private morphed=new Map<string,number>();
  private exposure=new Map<P,number>();
  private nextFrame=0;
  private winner?:P;
  constructor(private h:Host){}
  start(players:P[]){
    const h=this.h,m=h.settings.mode;
    this.replay.ids=players.map(p=>p.id);
    if(combat(m))players.forEach((p,i)=>{p.role='fake';this.state.crew[p.id]=m==='double'?i%h.settings.crews:i;});
    if(m==='boss'){
      const bots=players.filter(p=>p.bot),bosses=bots.slice(0,badGuys(h.settings,players.length,bots.length));
      for(const p of players)p.role=bosses.includes(p)?'fake':'toy';
    }
    if(m==='potato'){
      this.state.holder=players[0].id;
      this.state.fuse=h.playAt+h.settings.fuse;
      players.forEach((p,i)=>p.role=i?'toy':'fake');
    }
    if(m==='awake'){this.watch=new NightWatch(h);this.state.watch=this.watch.state;}
    if(m==='royale')this.br=new Royale(h,players);
    if(m==='midnight'){
      this.state.bat=Object.fromEntries(players.map(p=>[p.id,[1,h.playAt,1]]));
      this.state.cells=[];for(let i=0,n=Math.round(Math.max(4,Math.ceil(players.length*.7))*h.settings.cells);i<n;i++)this.state.cells.push(this.spot());
    }
    if(m==='prop'){const n=shapes(h.map).length;this.state.shape=Object.fromEntries(players.map((p,i)=>[p.id,(i*3+Math.floor(Math.random()*n))%n]));this.state.smoke=Object.fromEntries(players.map(p=>[p.id,[h.settings.smokes,0,0]]));this.state.blind={};}
  }
  /** A free place for a battery, in a room without one. */
  private spot():[number,number]{
    const w=this.h.world,rooms=this.h.map.rooms.filter(r=>!r.hall),used=(this.state.cells||[]).map(c=>w.roomAt(...c)?.id),free=rooms.filter(r=>!used.includes(r.id)),r=(free.length?free:rooms)[Math.floor(Math.random()*(free.length||rooms.length))],[x,y]=w.center(r.id);
    return w.nearFree(x+(Math.random()-.5)*6,y+2+(Math.random()-.5)*4).map(v=>+v.toFixed(1)) as [number,number];
  }
  beam(p:P){return beam(this.state.bat?.[p.id],this.h.t,this.h.settings.battery);}
  charge(p:P){return charge(this.state.bat?.[p.id],this.h.t,this.h.settings.battery);}
  /** Prop Hunt: smoke is in this hunter's eyes. */
  blind(p:P){return (this.state.blind?.[p.id]??0)>this.h.t;}
  /** Prop Hunt: this toy's smoke is still up, so it is running for a new spot. */
  running(p:P){return p.alive&&(this.state.smoke?.[p.id]?.[1]??0)>this.h.t;}
  /** Prop Hunt: the smoke has cleared and this toy is locked as its shape. */
  stuck(p:P){const s=this.state.smoke?.[p.id];return !!s&&p.alive&&s[1]<=this.h.t&&s[2]>this.h.t;}
  /** Throw smoke: every hunter close by goes blind, and the thrower has until it clears to find a new spot. */
  smoke(p:P):boolean{
    const h=this.h,s=this.state.smoke?.[p.id],no=(text:string)=>{h.send(p.id,{k:'note',text});return false;};
    if(!s||!p.alive||p.role!=='toy'||s[2]>h.t)return false;
    if(!h.settings.smokes)return no('Smoke is turned off.');
    if(s[0]<1)return no('No smoke left.');
    if(p.seat>=0||p.vent>=0)return no('Get out first, then throw smoke.');
    const near=h.t<h.playAt+h.settings.hideTime?[]:h.alive().filter(q=>q.role==='fake'&&dist(q.x,q.y,p.x,p.y)<SMOKE_REACH);
    if(!near.length)return no('No hunter is close enough for smoke.');
    const clears=+(h.t+h.settings.blind).toFixed(2);
    this.state.smoke![p.id]=[s[0]-1,clears,clears+h.settings.stuck];
    for(const q of near){this.state.blind![q.id]=clears;q.mind?.blinded();}
    h.all({k:'fx',e:'smoke',x:p.x,y:p.y,id:p.id});h.stateDirty=true;return true;
  }
  /** The spare action button: the flashlight switch at midnight, a new shape in Prop Hunt. */
  alt(p:P){
    const h=this.h,b=this.state.bat?.[p.id],s=this.state.shape;
    if(!p.alive)return;
    if(this.watch)return this.watch.distract(p);
    if(b){this.state.bat![p.id]=[+this.charge(p).toFixed(3),+h.t.toFixed(2),b[2]?0:1];h.stateDirty=true;}
    else if(s&&p.role==='toy'){
      if(this.stuck(p))return;
      const most=h.settings.morphs,used=this.morphed.get(p.uid)||0;
      if(most<RANGES.morphs![1]){if(used>=most){h.send(p.id,{k:'note',text:most?'No shape changes left.':'Shape changes are turned off.'});return;}this.morphed.set(p.uid,used+1);}
      s[p.id]=((s[p.id]??0)+1)%shapes(h.map).length;h.stateDirty=true;}
  }
  rename(from:string,to:string){
    this.replay.ids=this.replay.ids.map(id=>id===from?to:id);
    if(this.state.holder===from)this.state.holder=to;
    const held=this.state.watch?.held;if(held?.[from]){held[to]=held[from];delete held[from];}
    this.br?.rename(from,to);
    for(const m of [this.state.bat,this.state.shape,this.state.smoke,this.state.blind] as (Record<string,any>|undefined)[])if(m&&Object.hasOwn(m,from)){m[to]=m[from];delete m[from];}
    if(Object.hasOwn(this.state.crew,from)){this.state.crew[to]=this.state.crew[from];delete this.state.crew[from];}
  }
  private holder(next:P){
    const h=this.h;
    this.state.holder=next.id;
    for(const p of h.active)p.role=p===next?'fake':'toy';
    next.kc=h.t+h.settings.passCd;
    for(const p of h.active){
      p.mind?.converted();
      h.send(p.id,{k:'role',role:p.role,fakes:[next.id]});
    }
    h.stateDirty=true;
  }
  pass(p:P,v:P){
    this.holder(v);
    this.h.all({k:'fx',e:'turn',x:v.x,y:v.y,id:v.id});
    this.h.note(p.name+' passed the fuse to '+v.name);
  }
  private remove(p:P){
    const h=this.h;
    p.alive=false;h.dropSeat(p);p.vent=-1;p.cams=false;
    h.all({k:'fx',e:'kill',x:p.x,y:p.y,id:p.id});
    h.send(p.id,{k:'killed',by:p.id,x:p.x,y:p.y});
    this.replay.events.push([Math.round(h.gt),p.id,p.id]);
    h.stateDirty=true;
  }
  sample(){
    const h=this.h;
    if(h.t<this.nextFrame)return;
    this.nextFrame=h.t+1;
    const frame:[number,...number[]]=[Math.round(h.gt)];
    for(const id of this.replay.ids){
      const p=h.players.get(id);
      frame.push(Math.round((p?.x??0)*4),Math.round((p?.y??0)*4),p?.alive?1:0);
    }
    this.replay.frames.push(frame);
    // Keep the post-match packet small on long games without losing the opening.
    if(this.replay.frames.length>240){
      this.replay.frames=this.replay.frames.filter((_,i)=>i%2===0);
      this.nextFrame=h.t+(this.replay.frames[1][0]-this.replay.frames[0][0]);
    }
  }
  tick(dt:number){
    const h=this.h,m=h.settings.mode,a=h.alive(),b=h.map.button;
    this.sample();
    if(m==='potato'&&a.length>1){
      const p=a.find(q=>q.id===this.state.holder);
      if(!p||h.t>=this.state.fuse){
        if(p)this.remove(p);
        const left=h.alive();
        this.state.fuse=h.t+Math.max(Math.min(8,h.settings.fuse),Math.min(h.settings.fuse,(h.roundEnd-h.t)/Math.max(1,left.length-1)));
        if(left.length)this.holder(left[Math.floor(Math.random()*left.length)]);
      }
    }
    this.watch?.tick();
    this.br?.tick(dt);
    if(m==='prop')for(const p of a)if(this.stuck(p))p.moving=false;
    if(m==='infection'&&h.t>=h.playAt+h.settings.hideTime){
      for(const v of a.filter(p=>p.role==='toy')){
        const source=a.find(p=>p.role==='fake'&&p.downUntil<=h.t&&p.kc<=h.t&&dist(p.x,p.y,v.x,v.y)<h.settings.spread&&h.sees(p,v.x,v.y));
        const seconds=source?(this.exposure.get(v)||0)+dt:0;
        this.exposure.set(v,seconds);
        if(source&&seconds>=h.settings.curse)h.kill(source,v.id,true);
      }
    }
    if(m==='midnight')this.state.cells!.forEach((c,i)=>{
      const p=a.find(q=>q.vent<0&&dist(q.x,q.y,c[0],c[1])<1.3&&this.charge(q)<.92);
      if(!p)return;
      this.state.bat![p.id]=[Math.min(1,this.charge(p)+.6),+h.t.toFixed(2),this.state.bat![p.id][2]];
      this.state.cells![i]=this.spot();h.send(p.id,{k:'note',text:'Fresh battery!'});h.stateDirty=true;
    });
    if(m==='boss')this.state.power=Math.max(0,1-h.tasksDone/this.work());
  }
  /** Task steps it takes to stop the giants. */
  private work(){return Math.max(1,Math.min(this.h.tasksTotal,Math.ceil(this.h.tasksTotal*.56*this.h.even.work*this.h.settings.bossHp)));}
  outcome():[Role,string]|null{
    const h=this.h,m=h.settings.mode,a=h.alive(),b=h.map.button;
    if(m==='boss'){
      const many=h.fakes().length>1;
      if(h.tasksDone>=this.work())return ['toy','The team shut down the giant'+(many?'s!':'!')];
      if(!h.fakes().length)return ['toy','The giant left.'];
      if(!a.some(p=>p.role==='toy')||h.t>=h.roundEnd)return ['fake','The giant'+(many?'s':'')+' took over the toy box.'];
    }
    if(combat(m)||m==='potato'){
      const crews=this.state.crew;
      if(a.length<=1||!this.br&&h.t>=h.roundEnd||(m==='double'&&a.every(p=>crews[p.id]===crews[a[0].id]))){
        const score=(p:P)=>m==='double'?a.filter(q=>crews[q.id]===crews[p.id]).length:m==='potato'?Number(p.role==='toy'):p.kills;
        this.winner=a.sort((p,q)=>score(q)-score(p)||q.kills-p.kills||dist(p.x,p.y,b.x,b.y)-dist(q.x,q.y,b.x,b.y))[0];
        if(!this.winner)return ['toy','The arena is empty.'];
        return ['toy',m==='double'?CREWS[crews[this.winner.id]][0]+' crew wins!':this.winner.name+' wins the round!'];
      }
    }
    return null;
  }
  result(p:P):Role{
    if(!this.winner)return p.role;
    const won=this.h.settings.mode==='double'?this.state.crew[p.id]===this.state.crew[this.winner.id]:p===this.winner;
    return won?'toy':'fake';
  }
}
