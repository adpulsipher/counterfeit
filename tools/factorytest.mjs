// node --import tsx --test tools/factorytest.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {community} from '../lan/factory.mjs';
import {Journal,week} from '../src/factory/community.ts';
import {pack,unpack,baseDesign,secret} from '../src/factory/design.ts';
import {Readable} from 'node:stream';
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('factory journal survives restart, hides tokens and ignores retried jobs',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'toyfactory-')),file=join(dir,'factory-v1.txt');
  t.after(()=>{unlinkSync(file);rmdirSync(dir)});
  const token='1'.repeat(32);
  const post=(handler,body)=>new Promise((resolve,reject)=>{
    const request=Object.assign(Readable.from([body]),{headers:{'content-type':'text/plain'},method:'POST',url:'/factory/v1'});
    handler(request,{writeHead(code){if(code!==200)reject(Error(String(code)))},end:resolve},reject);
  });
  const first=community(dir);
  const msg=token+'|0|abc|win|10,30';
  const result=await post(first,msg);
  assert.match(result.split('\n')[0],/ 1 [0-9a-f]{16},10,30$/);
  const second=community(dir);
  assert.equal((await post(second,msg)).split('\n').length,2);
  assert.equal((await post(second,token+'|1|xyz|round|')).split('\n')[1].split(' ')[3],'round');
  assert.ok(!readFileSync(file,'utf8').includes(token));
  await assert.rejects(post(second,'invalid'),/400/);
});
test('milestones, bonus expiry, locked heads, ballots and Monday rollover',()=>{
  const b=new Journal(),start=Date.UTC(2026,11,24);
  let time=start;
  const act=(action,who='a')=>b.ingest([time,who,b.count,action].join(' '));
  act('design.'+pack(secret(0)));assert.equal(b.entries.size,0);
  for(let i=0;i<4;i++)act('win');
  assert.equal(b.total,32);act('round');assert.equal(b.total,42);
  time+=3600001;act('round');assert.equal(b.total,47);
  while(b.total<250)act('win');
  assert.equal(b.opened.length,3);
  act('design.'+pack(secret(2)));act('design.'+pack(secret(0)));
  act('design.'+pack(baseDesign),'b');
  const [a,c]=b.results(week(time));assert.equal(b.entries.size,2);
  act('vote.'+a.id);assert.equal(a.votes,0);
  act('vote.'+a.id,'v');act('vote.'+c.id,'v');assert.equal(a.votes,0);assert.equal(c.votes,1);
  time=Date.UTC(2026,11,28);
  assert.deepEqual(b.winners(time-1),[]);assert.equal(b.winners(time)[0],c);
  act('vote.'+a.id,'v');assert.equal(a.votes,0);
});
test('compact designs retain both pixel grids and reject invalid values',()=>{
  const d={...secret(2),title:'Moon Hop',faceArt:'c'.repeat(64)};
  assert.deepEqual(unpack(pack(d)),d);
  assert.equal(unpack(pack({...d,arms:9})),undefined);
  assert.equal(unpack(pack(d)+'z'),undefined);
});
