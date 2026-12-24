// Append-only community journal. Only the anonymous public player ID is stored.
import {createHash} from 'node:crypto';
import {appendFileSync,readFileSync,existsSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';

const pattern=/^([a-f0-9]{32})\|(\d{1,10})\|([a-z0-9]{0,24})\|([a-zA-Z0-9._-]{0,240})\|(-?\d{1,4},-?\d{1,4}|)$/;
export function community(dir=process.env.TOY_FACTORY_DIR||join(homedir(),'.counterfeit')){
  const file=join(dir,'factory-v1.txt');
  let events;
  const visitors=new Map(),seen=new Set();
  return (req,res,next)=>{
    if(req.url.split('?')[0]!=='/factory/v1')return next();
    const fail=status=>{res.writeHead(status);res.end()};
    if(req.headers.origin && !['https://','http://'].some(protocol=>req.headers.origin===protocol+req.headers.host))return fail(403);
    if(req.method!=='POST'||req.headers['content-type']!=='text/plain')return fail(400);
    let body='';
    req.on('data',chunk=>{if(body.length<360)body+=chunk.toString().slice(0,360)});
    req.on('end',()=>{
      const parsed=pattern.exec(body);
      if(!parsed)return fail(400);
      const [,token,start,nonce,action,pos]=parsed;
      const who=createHash('sha256').update(token).digest('hex').slice(0,16),now=Date.now();
      try{
        if(!events){
          mkdirSync(dir,{recursive:true});
          events=existsSync(file)?readFileSync(file,'utf8').split(/\r?\n/).filter(Boolean):[];
          for(const row of events)seen.add(row.split(' ').slice(1,3).join(' '));
        }
        const key=who+' '+nonce;
        if(nonce&&action&&!seen.has(key)){
          const row=now+' '+key+' '+action;
          appendFileSync(file,row+'\n');
          events.push(row);seen.add(key);
        }
        if(pos)visitors.set(who,{pos,until:now+7000});
        const live=[];
        for(const [id,v] of visitors)if(v.until<now)visitors.delete(id);else live.push(id+','+v.pos);
        res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'});
        res.end([now+' '+who+' '+events.length+' '+live.slice(-48).join(';'),...events.slice(+start)].join('\n'));
      }catch{fail(503)}
    });
  };
}
