import * as T from 'three';
import {Geo} from './geo';
import {model,repeat} from './fieldmodels';
import type {MapDef} from '../maps/types';

const cream='#ffedbc',blue='#84ddff',gold='#ffb341',ink='#47304b';
// One geometry per 22-unit tile. Repeated cover shares a geometry per family.
export function scenery(d:MapDef,hi:boolean,material:T.Material){
  const root=new T.Group(),chunks=new Map<string,Geo>();
  function chunk(x:number,z:number){
    const key=Math.floor(x/22)+','+Math.floor(z/22);
    if(!chunks.has(key))chunks.set(key,new Geo());
    return chunks.get(key)!.at(x,0,z);
  }
  for(const s of d.solids??[]){
    const x=s.poly.reduce((n,v)=>n+v[0],0)/s.poly.length,z=s.poly.reduce((n,v)=>n+v[1],0)/s.poly.length;
    const shape=new T.Shape(s.poly.map(([u,v])=>new T.Vector2(u-x,z-v)));
    const water=s.look==='stream',hedge=s.look==='hedge',h=s.height;
    const g=chunk(x,z);
    g.flat(shape,h,0,.013,0,water?'#34aad2':hedge?'#316640':s.look==='tape'?'#ca8752':s.look==='plank'?'#c08a58':s.look==='brick'?'#d5e6f3':'#d8a773',{rx:-Math.PI/2,gloss:water?.95:.21});
    if(s.c)g.flat(shape,.1,0,h,0,s.c,{rx:-Math.PI/2,gloss:.3}); // painted tops, so rooms read from above
    if(!hi)continue;
    // Edge trim follows the polygon, even on diagonally cut pieces.
    for(let i=0;i<s.poly.length;i++){
      const [u,v]=s.poly[i],[p,q]=s.poly[(i+1)%s.poly.length],L=Math.hypot(p-u,q-v);
      if(L<2)continue;
      g.at((p+u)/2,0,(q+v)/2,-Math.atan2(q-v,p-u));
      if(water){
        for(let j=1;j<L;j+=1.67)g.box(.61,.014,.076,j-L/2,h+.04,0,blue,{glow:.45});
      }else if(hedge){
        for(let j=.6;j<L;j+=1.18)g.sph(.64,j-L/2,h,-.04,'#5e9851',{seg:7,sy:.73});
      }else if(s.look==='plank'){
        for(let y=.62;y<h-.2;y+=.68)g.box(L,.045,.05,0,y,0,'#8d5f3c');
        if(h>2)g.box(L,.2,.09,0,h-.22,0,cream);
      }else if(s.look==='brick'){
        for(let y=.1,n=0;y<h-.35;y+=.86,n++)for(let j=n%2?1.3:.35;j<L-.5;j+=2.3)g.box(Math.min(1.7,L-j),.66,.07,j-L/2+.5,y,0,n%2?'#eef7ff':'#c3d9ec');
      }else{
        g.box(L,.19,.072,0,h-.24,0,cream);
        for(let j=1;j<L-.5;j+=2.08){
          g.box(.38,h+.03,.071,j-L/2,0,0,'#ae6336');
          if(h>2)g.box(.73,.52,.089,j-L/2+.63,1.42,0,ink).box(.56,.35,.104,j-L/2+.63,1.49,0,cream,{glow:.69});
        }
      }
    }
  }
  for(const [x,z,u,v,h,c] of d.beams??[]){
    const L=Math.hypot(u-x,v-z);
    chunk((x+u)/2,(z+v)/2).at((x+u)/2,0,(z+v)/2,-Math.atan2(v-z,u-x)).box(L+.1,.2,.3,0,h-.1,0,c);
  }
  const snow=d.id==='snowglobe',yard=d.id==='backyard',bounds=d.rooms[0].poly;
  bounds.forEach(([x,z],i)=>{
    const [u,v]=bounds[(i+1)%bounds.length],len=Math.hypot(u-x,v-z),a=-Math.atan2(v-z,u-x);
    const count=Math.ceil(len/(yard?1.65:3.1));
    for(let j=0;j<count;j++){
      const X=x+(u-x)*(j+.5)/count,Z=z+(v-z)*(j+.5)/count;
      const g=chunk(X,Z).at(X,0,Z,a),h=yard?3.64:snow?1.38:3.5+Math.abs(Math.sin(X*Z))*2.2;
      g.box(len/count+.025,h,.39,0,0,0,snow?'#badef1':yard?'#85523a':'#a56c48');
      if(!hi)continue;
      g.box(len/count,.19,.52,0,h,0,snow?cream:yard?'#ac7148':gold);
      g.sph(.117,0,h-.42,.25,j%2?cream:gold,{glow:1,seg:6});
      if(snow&&i%4===0&&j===0){
        // Curved glass ribs mark the edge of the globe.
        const arc=new T.TorusGeometry(1,.0021,5,18,Math.PI/2);
        const radius=Math.hypot(X,Z);
        g.at(0,0,0,-Math.atan2(Z,X)).add(arc,0,0,0,blue,{sx:radius,sy:49,sz:radius,glow:.34});
      }
    }
  });
  if(yard){
    // Hose feeding the creek from the north bank.
    const g=chunk(8,-32);
    for(let i=0;i<3;i++)g.tor(1.4,.17,0,.19+i*.35,0,'#28a172',{rx:Math.PI/2});
    g.rod(.31,1.48,1.48,.58,0,gold,{rz:Math.PI/2});
  }
  if(snow&&hi){
    const g=chunk(0,0);
    for(let i=0;i<28;i++){
      const x=15*Math.cos(i*2.14),z=8*Math.sin(i*1.57);
      g.box(2.7,.009,.036,x,.024,z,cream,{ry:i*1.61});
    }
  }
  for(const p of d.props)if(!repeat.includes(p.k)){
    model(chunk(p.x,p.y).at(p.x,.04,p.y,p.r,p.s),p.k,p.c,hi);
  }
  for(const g of chunks.values()){
    const mesh=new T.Mesh(g.build(),material);mesh.receiveShadow=true;mesh.castShadow=hi;root.add(mesh);
  }
  for(const k of repeat){
    const list=d.props.filter(p=>p.k===k);
    if(!list.length)continue;
    const geo=new Geo();model(geo,k,undefined,hi);
    const shape=geo.build();
    // Split instance batches into quadrants for frustum culling.
    for(let i=0;i<4;i++){
      const batch=list.filter(p=>Number(p.x>0)+2*Number(p.y>0)===i);
      if(!batch.length)continue;
      const m=new T.InstancedMesh(shape,material,batch.length);
      batch.forEach((p,j)=>m.setMatrixAt(j,new T.Matrix4().makeRotationY(p.r??0).scale(new T.Vector3().setScalar(p.s??1)).setPosition(p.x,.033,p.y)));
      m.computeBoundingSphere();m.receiveShadow=true;m.castShadow=hi;root.add(m);
    }
  }
  return root;
}