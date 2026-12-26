import {unpack} from './design';
import {Journal,week,type Snapshot} from './journal';
import {FACTORY_URL} from '../config';
export {Journal,week};

export type Visitor={id:string;x:number;z:number};
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const key='toyworks-v1';
function read(k:string){try{return localStorage.getItem(key+k)}catch{return null}}
function write(k:string,v:string){try{localStorage.setItem(key+k,v);return true}catch{return false}}
const token=read('token')||rand();
write('token',token);
export const DESIGNS=200;
export const workshop={
  saved():string[]{try{return JSON.parse(read('designs')||'[]').filter((v:string)=>unpack(v))}catch{return []}},
  /** False when there is no room left. Nothing already saved is ever pushed out. */
  save(code:string){const old=this.saved().filter(x=>x!==code);return old.length<DESIGNS&&write('designs',JSON.stringify([code,...old]))},
  forget(code:string){write('designs',JSON.stringify(this.saved().filter(x=>x!==code)))}
};

type Job={nonce:string;action:string;time:number};
function pending():Job[]{try{return JSON.parse(read('queue')||'[]').filter((j:Job)=>j&&typeof j.action==='string'&&typeof j.nonce==='string')}catch{return []}}
const site=typeof location!=='undefined'&&location.protocol==='https:';
/** On the website the factory lives on Cloudflare, or nowhere if no address is set. On Wi-Fi it is the host's. */
const cloud=site&&!!FACTORY_URL, alone=site&&!FACTORY_URL;
let rows:string[]=[];
let snap:Snapshot|undefined;
try{rows=JSON.parse(read('events')||'[]').filter((s:unknown)=>typeof s==='string')}catch{}
let journal=new Journal();
for(const r of rows)journal.ingest(r);
if(cloud)try{const s=JSON.parse(read('snap')||'null');if(s&&s.scores&&s.entries&&s.opened){snap=s;journal=Journal.from(s,read('id')||'local');}}catch{snap=undefined;journal=new Journal();}
let draft:Journal|undefined,stamp='';
function provisional(id:string){
  const jobs=pending().filter(j=>['win','round','part'].includes(j.action));
  const next=journal.count+':'+id+':'+jobs.length+':'+jobs.at(-1)?.nonce;
  if(next===stamp)return;
  stamp=next;draft=undefined;
  if(!jobs.length)return;
  // Pending parts are shown locally until the host confirms their official timestamps.
  draft=snap?Journal.from(snap,id):new Journal();
  const seen=new Set<string>();
  for(const r of rows){
    draft.ingest(r);
    const [,who,nonce]=r.split(' ');
    if(who===id)seen.add(nonce);
  }
  for(const j of jobs)if(!seen.has(j.nonce))draft.ingest([j.time||Date.now(),id,j.nonce,j.action].join(' '));
}
let syncing:Promise<void>|undefined;
type Reply={t:number;id:string;v:number;live:[string,number,number][];drop?:string;snap?:Snapshot};
/** One exchange with the Cloudflare factory. It sends the current state when ours is out of date. */
async function talk(job:Job|undefined,pos:string){
  const response=await fetch(FACTORY_URL+'/v2',{method:'POST',cache:'no-store',headers:{'Content-Type':'text/plain'},
    body:[token,snap?.v??0,job?.nonce||'',job?.action||'',pos].join('|'),signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error();
  const r=await response.json() as Reply;
  if(!Number.isFinite(r.t)||!/^[a-f0-9]{16}$/.test(r.id)||!Array.isArray(r.live))throw Error();
  if(r.snap){snap=r.snap;journal=Journal.from(snap,r.id);write('snap',JSON.stringify(snap));}
  return r;
}
export const factory={
  /** Shared through Cloudflare, so toys can be reported and polling should be gentle. */
  cloud,alone,notice:'',
  get book(){return !this.online&&draft?draft:journal},id:read('id')||'local',live:[] as Visitor[],online:false,offset:0,
  now(){return Date.now()+this.offset},
  alias(id:string){return 'Maker '+id.slice(0,5).toUpperCase()},
  pending(){return pending().length},
  async send(action:string){
    const job={nonce:rand().slice(0,20),action,time:this.now()};
    if(!write('queue',JSON.stringify([...pending(),job])))throw Error('Browser storage is full.');
    await this.sync();
    if(this.online&&pending().some(q=>q.nonce===job.nonce))await this.sync();
  },
  sync(pos=''):Promise<void>{
    if(syncing)return syncing;
    syncing=(async()=>{
      try{
        do{
          if(alone)throw Error();
          const job=pending()[0];
          if(cloud){
            const r=await talk(job,pos);
            this.offset=r.t-Date.now();this.id=r.id;write('id',r.id);
            this.live=r.live.map(([id,x,z])=>({id,x:x/10,z:z/10}));
            if(r.drop)this.notice=r.drop;
            if(job&&!write('queue',JSON.stringify(pending().filter(j=>j.nonce!==job.nonce))))throw Error();
            this.online=true;continue;
          }
          const response=await fetch('./factory/v1',{method:'POST',cache:'no-store',headers:{'Content-Type':'text/plain'},
            body:[token,rows.length,job?.nonce||'',job?.action||'',pos].join('|'),signal:AbortSignal.timeout(4200)});
          if(!response.ok)throw Error();
          const [header,...fresh]=(await response.text()).trimEnd().split('\n');
          const [time,id,count,live]=header.split(' ');
          if(!/^\d{13}$/.test(time)||!/^[a-f0-9]{16}$/.test(id)||!/^\d+$/.test(count))throw Error();
          this.offset=Number(time)-Date.now();this.id=id;write('id',id);
          this.live=(live||'').split(';').filter(Boolean).map(s=>{const [who,x,z]=s.split(',');return {id:who,x:+x/10,z:+z/10}});
          if(+count<rows.length){rows=[];write('events','[]');journal=new Journal();this.online=false;provisional(this.id);return;}
          if(fresh.length+rows.length!==+count)throw Error();
          for(const r of fresh){journal.ingest(r);rows.push(r);}
          // The copy kept here shares its space with the player's saved progress, so it must never fill it up.
          if(fresh.length&&rows.length<8000)write('events',JSON.stringify(rows));
          if(job&&!write('queue',JSON.stringify(pending().filter(j=>j.nonce!==job.nonce))))throw Error();
          this.online=true;
        }while(pending().length);
      }catch{this.online=false;this.live=[];provisional(this.id)}
    })().finally(()=>{syncing=undefined});
    return syncing;
  }
};
provisional(factory.id);
const flush=()=>{if(factory.pending())void factory.sync()};
if(typeof window!=='undefined')window.addEventListener('online',flush);
flush();
