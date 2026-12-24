import {unpack,wings} from './design';

const day=86400000;
export const week=(t:number)=>Math.floor((t+3*day)/(7*day));
export interface Entry {owner:string;code:string;votes:number;week:number;id:string}
/** Everything a player needs to see, small enough to send whole. The website's factory sends this instead of the full history. */
export interface Snapshot {v:number;total:number;opened:number[];event:number;eventIndex:number;scores:[string,number][];entries:Entry[];pick:string;week:number}

/** The rules of the shared factory. Players' browsers, the Wi-Fi servers' tests and the Cloudflare service all use this one copy. */
export class Journal {
  total=0;
  scores=new Map<string,number>();
  entries=new Map<string,Entry>();
  ballots=new Map<string,string>();
  opened:number[]=[];
  event=0;
  eventIndex=-1;
  count=0;
  ingest(row:string){
    this.count++;
    const [ts,owner,nonce,action]=row.split(' '),time=Number(ts);
    if(!action||!owner||!nonce||!Number.isFinite(time))return;
    const cycle=week(time);
    if(action.startsWith('design.')){
      const code=action.slice(7),d=unpack(code);
      if(!d||d.head>4+this.opened.length)return;
      const id=owner+'_'+nonce;
      if([...this.entries.values()].some(e=>e.owner===owner&&e.week===cycle))return;
      this.entries.set(id,{owner,code,votes:0,week:cycle,id});return;
    }
    if(action.startsWith('vote.')){
      const id=action.slice(5),entry=this.entries.get(id),k=cycle+':'+owner;
      if(!entry||entry.owner===owner||entry.week!==cycle)return;
      const prev=this.entries.get(this.ballots.get(k)||'');
      if(prev)prev.votes--;
      this.ballots.set(k,id);entry.votes++;return;
    }
    const points=action==='win'?8:action==='round'?5:action==='part'?1:0;
    if(!points)return;
    const value=points*(time<this.event?2:1),old=this.total;
    this.total+=value;
    this.scores.set(owner,(this.scores.get(owner)||0)+value);
    const unlocked=wings.findIndex(w=>old<w.goal&&this.total>=w.goal);
    if(unlocked>=0)this.opened.push(time);
    if(unlocked>=0||Math.floor(this.total/250)>Math.floor(old/250)){
      this.event=time+3600000;
      this.eventIndex=unlocked>=0?unlocked:Math.floor(this.total/250)%3;
    }
  }
  results(cycle:number){
    return [...this.entries.values()].filter(e=>e.week===cycle).sort((a,b)=>b.votes-a.votes);
  }
  winners(at:number){
    const now=week(at);
    return [...new Set([...this.entries.values()].map(e=>e.week))].filter(k=>k<now).reverse().map(k=>this.results(k)[0]);
  }
  /** A view for one player: the leaders, their own score and vote, this week's toys and past winners. */
  snapshot(who:string,at:number,v:number):Snapshot{
    const now=week(at),mine=this.scores.get(who),top=[...this.scores].sort((a,b)=>b[1]-a[1]).slice(0,5);
    if(mine&&!top.some(s=>s[0]===who))top.push([who,mine]);
    const week1=this.results(now),show=week1.slice(0,60);
    for(const e of week1)if(e.owner===who&&!show.includes(e))show.push(e);
    return {v,total:this.total,opened:this.opened,event:this.event,eventIndex:this.eventIndex,scores:top,entries:[...show,...this.winners(at).slice(0,60)],pick:this.ballots.get(now+':'+who)||'',week:now};
  }
  static from(s:Snapshot,who:string){
    const b=new Journal();
    Object.assign(b,{total:s.total,opened:[...s.opened],event:s.event,eventIndex:s.eventIndex,count:s.v});
    b.scores=new Map(s.scores);b.entries=new Map(s.entries.map(e=>[e.id,{...e}]));
    if(s.pick)b.ballots.set(s.week+':'+who,s.pick);
    return b;
  }
}
