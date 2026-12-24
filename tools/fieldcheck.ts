import {writeFileSync} from 'node:fs';
import {MAPS,mapsFor,ROYALE_IDS} from '../src/maps';
import {LOOK} from '../src/maps/look';
import {World} from '../src/core/world';
import {FOOT} from '../src/core/propdefs';
import {dist,inPoly,segHit,closestOnSeg,polyArea,rng,type V2} from '../src/core/geom';
import * as T from 'three';
import {scenery} from '../src/render/fieldview';
import {reach} from '../src/sim/reach';
import {Host} from '../src/sim/host';
import {forMode} from '../src/sim/protocol';
export function fieldsCheck(err:(s:string)=>void){
 const random=rng(821);
 for(const id of mapsFor('royale')){
   const d=MAPS[id],t0=performance.now(),w=new World(d),ms=performance.now()-t0;
   const width=w.maxX-w.minX-6,height=w.maxY-w.minY-6;
   for(let i=0;i<4000;i++){
     const ax=w.minX+random()*(width+6),ay=w.minY+random()*(height+6),bx=w.minX+random()*(width+6),by=w.minY+random()*(height+6);
     const doors=i%7===0?Object.keys(w.doorSegs):[];
     if(w.los(ax,ay,bx,by,i,doors)===w.sightSegs(i,doors).some(s=>segHit(ax,ay,bx,by,s))){err(id+' LOS '+i);break;}
   }
   if(!ROYALE_IDS.includes(id))continue;
   const fail=(s:string)=>err(id+' '+s);
   // Upper bound on a single scenery pass, with no camera culling.
   for(const high of [true,false]){
     const mat=new T.MeshBasicMaterial(),root=scenery(d,high,mat);let tris=0;
     for(const obj of root.children){
       const geo=(obj as T.Mesh).geometry;
       geo.computeBoundingSphere();if(!Number.isFinite(geo.boundingSphere?.radius))fail('bad geometry');
       tris+=(geo.index?.count??geo.attributes.position.count)/3*(obj instanceof T.InstancedMesh?obj.count:1);
       geo.dispose();
     }
     mat.dispose();
     console.log(id,high?'high':'low',tris,'scenery triangles',root.children.length,'batches');
     if(tris>250000||root.children.length>120)fail('scenery budget');
   }
   const area=Math.abs(polyArea(w.polys[0]))-(d.solids??[]).reduce((a,q)=>a+Math.abs(polyArea(q.poly)),0);
   if(ms>400||area<9000||area>15000||width<160||width>190||w.disconnected>10)fail('area, loading or connectivity');
   for(const tall of [true,false]){
     const q=d.solids?.find(s=>s.tall===tall);
     if(!q)continue;
     const [[x,y],[u,v],[a,b]]=q.poly;
     const X=(x+u)/2,Y=(y+v)/2,L=Math.hypot(a-u,b-v),dx=(a-u)/L,dy=(b-v)/L;
     if(w.inside(X+dx*.1,Y+dy*.1)||w.los(X-dx*.2,Y-dy*.2,X+dx*.2,Y+dy*.2,0)===tall||
       (reach(w,0,X-dx*.2,Y-dy*.2,Math.atan2(dy,dx),.4)<.4)!==tall)fail('solid collision or gunfire');
     const [px,py]=w.move(X-dx*.65,Y-dy*.65,dx,dy,0);
     if(!w.inside(px,py))fail('walked through solid');
   }
   const sites=d.rooms.filter(r=>!r.hall);
   for(const [i,r] of sites.entries()){
     if(r.poly.some(([x,y])=>!inPoly(d.rooms[0].poly,x,y)))fail(r.name+' sticks out of the map');
     if(!r.home||r.home.some(([x,y])=>!inPoly(d.rooms[0].poly,x,y)))fail(r.name+' has no building');
     for(const q of sites.slice(0,i))if(r.poly.some(([x,y])=>inPoly(q.poly,x,y))||q.poly.some(([x,y])=>inPoly(r.poly,x,y)))fail(r.name+' overlaps '+q.name);
   }
   if(sites.length<9||sites.length>12||mapsFor('classic').includes(id)||!d.royale)fail('selection');
   const labels=new Set<string>();
   for(const r of sites){
     for(const v of [r.name.toLowerCase().replace(/[^a-z]/g,'').slice(0,4),LOOK[r.id]?.c,LOOK[r.id]?.p]){
       if(!v||labels.has(v))fail('duplicate or missing label '+r.name);labels.add(v);
     }
     const [x,y]=w.center(r.id),entry:V2[]=[];
     if(!w.walkable(x,y)||!w.path(0,0,x,y,0)||Math.hypot(x,y)>100)fail('unreachable '+r.name);
     // Distinct routes across the boundary, including a clear approach on both sides.
     for(let i=0;i<96;i++){
       const a=i*Math.PI/48,u=Math.cos(a),v=Math.sin(a);
       let l=0;while(l<22&&inPoly(r.poly,x+u*l,y+v*l))l+=.25;
       if([-1,-.5,0,.5,1].every(m=>w.walkable(x+u*(l+m),y+v*(l+m))))entry.push([u,v]);
     }
     if(!entry.some(([u,v])=>entry.some(([a,b])=>a*u+b*v<-.15)))fail('no alternate entrance '+r.name);
   }
   const circles=d.props.map(p=>({...p,radius:(FOOT[p.k].r??0)*(p.s??1)}));
   for(const [i,p] of circles.entries()){
     const {x,y,radius}=p;
     if(!radius||!w.inside(x,y)||w.walls.some(s=>dist(x,y,...closestOnSeg(s,x,y))<radius-.001))fail(p.k+' intersects wall at '+[x,y]);
     if(circles.slice(0,i).some(b=>dist(x,y,b.x,b.y)<radius+b.radius))fail(p.k+' overlaps prop');
   }
   const host=new Host(()=>{}) as any;
   host.settings={...host.settings,...forMode('royale',id),mode:'royale',map:id,bots:9};
   host.syncBots();host.hostId=[...host.players.keys()][0];host.start();
   const all:{x:number;y:number;ammo?:boolean}[]=host.arena.br.chests,chests=all.filter(c=>!c.ammo);
   if(all.length-chests.length<40)fail('ammo crates');
   if(chests.length<24||chests.length>50)fail('chest count');
   for(const c of all)if(!w.walkable(c.x,c.y)||!w.path(0,0,c.x,c.y,0))fail('isolated chest');
   // Every connected half-unit cell must have a hiding place within a 12-unit sprint.
   const high=w.walls.filter(s=>s.solid&&!s.low);
   let worst=0,loc=[0,0];
   for(let i=0;i<w.nav[0].length;i++)if(w.nav[0][i]){
     const x=w.minX+(i%w.gw+.5)*.5,y=w.minY+(Math.floor(i/w.gw)+.5)*.5;
     if(d.royale?.exposed&&inPoly(d.royale.exposed,x,y))continue;
     let nearest=Infinity;
     for(const p of circles)if(FOOT[p.k].tall)nearest=Math.min(nearest,Math.sqrt((p.x-x)**2+(p.y-y)**2)-p.radius);
     if(nearest>worst)for(const s of high)nearest=Math.min(nearest,dist(x,y,...closestOnSeg(s,x,y)));
     if(nearest>worst){worst=nearest;loc=[x,y];}
   }
   if(worst>13)fail('cover gap at '+loc);
   console.log(id,width.toFixed(1),'wide',area.toFixed(0),'floor',ms.toFixed(1),'ms',sites.length,'places',chests.length,'chests',w.disconnected,'isolated cells',worst.toFixed(1),'to cover');
   let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="960" viewBox="-90 -54 180 108"><rect x="-90" y="-54" width="180" height="108" fill="#181830"/>';
   for(const r of d.rooms)svg+='<polygon points="'+r.poly.join(' ')+'" fill="'+(r.hall?r.tint:LOOK[r.id].c)+'" fill-opacity="'+(r.hall?1:.65)+'"/>';
   for(const s of d.solids??[])svg+='<polygon points="'+s.poly.join(' ')+'" fill="'+(s.tall?'#342039':s.look==='stream'?'#65daff':'#ffb967')+'"/>';
   for(const p of circles)svg+='<circle cx="'+p.x+'" cy="'+p.y+'" r="'+p.radius+'" fill="'+(FOOT[p.k].tall?'#20223e':'#f5d7a7')+'"/>';
   for(const c of chests)svg+='<circle cx="'+c.x+'" cy="'+c.y+'" r=".64" fill="#ffb503" stroke="#512c1d" stroke-width=".2"/>';
   for(const c of all)if(c.ammo)svg+='<rect x="'+(c.x-.6)+'" y="'+(c.y-.6)+'" width="1.2" height="1.2" fill="#4fb6ff" stroke="#152a55" stroke-width=".2"/>';
   for(const r of sites){const [x,y]=w.center(r.id);svg+='<text x="'+x+'" y="'+y+'" font-size="2" text-anchor="middle" stroke="#151429" stroke-width=".55" paint-order="stroke" fill="white">'+r.name+'</text>';}
   writeFileSync('shots/map_'+id+'.svg',svg+'</svg>');
 }
 console.log('LOS comparison complete, 4,000 segments per map');
}