import * as T from 'three';
import { Geo, starShape } from './geo';
import { Toy, hatGeo, keyGeo, palGeo } from './toy';
import { MODELS } from './props';
import { prop } from './show';
import { toyMat } from './materials';
import { DEFAULT_COS, COLORS, RARITY_COLOR, seasonId, type Cosmetics, type Item } from '../data/items';
import type { Engine } from './engine';

const {sin,cos,PI}=Math, gild='#ffc85c', ivory='#ffe9c4', dark='#231734', wood='#9a5a3c', deep='#6d3d33';
const moods=[['#2f5d8f','#dff4ff'],['#a8486f','#ffd0e0'],['#c2662f','#ffe48a'],['#7a4a2c','#ffb04a']];
/** Where each thing on sale stands: a back wall of toys, side tables, and the season's stand in the middle. */
export const SPOTS=[[-8,-3.3],[-4.8,-3.7],[-1.6,-3.9],[1.6,-3.9],[4.8,-3.7],[8,-3.3],[-8.4,.6],[-5.4,1.9],[5.4,1.9],[8.4,.6],[-1.15,-.5],[1.15,-.5]] as const;
export const DOORS=[{x:-10.1,z:3.2,k:'wardrobe',name:'Fitting room'},{x:10.1,z:3.2,k:'room',name:'My toy room'}] as const;

function build(season:number){
  const g=new Geo(),[wall,trim]=moods[season],b=(x:number,y:number,z:number,w:number,h:number,d:number,c:string,o={})=>g.box(w,h,d,x,y,z,c,{bevel:.05,...o});
  for(let i=-5;i<7;i++)for(let j=-6;j<6;j++)b(j*2+1,-.2,i,1.97,.2,.97,(i+j)%2?'#b8764b':'#a7663f');
  b(0,0,-5.6,24.4,6.4,.3,wall);b(0,0,-5.4,24,.4,.2,deep);b(0,6.1,-5.5,24.4,.5,.5,deep);
  for(let i=-11;i<=11;i+=2){b(i,.4,-5.43,.09,5.7,.06,trim,{});g.flat(starShape(.13),.03,i+1,2+(i&2),-5.42,trim,{glow:.2});}
  for(const s of [-1,1]){
    b(12.1*s,0,0,.3,6.4,11.4,wall);b(11.9*s,0,0,.16,.4,11,deep);
    // tall shelves of boxed toys either side of the back wall
    b(9.9*s,0,-4.95,3.6,4.9,.6,deep);
    for(let r=0;r<3;r++){b(9.9*s,.4+r*1.5,-4.6,3.4,.12,.7,gild);for(let k=0;k<5;k++){const c=COLORS[(k*3+r*5+(s>0?2:0))%14].hex;b(9.9*s-1.3+k*.65,.54+r*1.5,-4.62,.52,.85+(k%2)*.2,.46,c,{gloss:.6});g.sph(.13,9.9*s-1.3+k*.65,.98+r*1.5,-4.38,ivory,{sz:.3});}}
    // doorway
    b(11.95*s,0,3.2,.24,3.4,2.5,gild);b(11.86*s,0,3.2,.24,3.05,2,s<0?'#ff8fb0':'#5fd0c0',{glow:.35});g.flat(starShape(.35),.08,11.7*s,3.75,3.2,gild,{ry:-s*PI/2,glow:.5});
    g.at(10.6*s,0,5.1,0,1.1);MODELS[s<0?'bear':'rocket'](g);g.at();
  }
  // round window with the season outside
  g.cyl(1.75,1.75,.14,0,3.9,-5.36,gild,{rx:PI/2,seg:40}).cyl(1.55,1.55,.17,0,3.9,-5.33,'#16204c',{rx:PI/2,seg:40});
  b(0,2.35,-5.12,.12,3.1,.08,gild);b(0,3.84,-5.12,3.1,.12,.08,gild);
  // spots
  SPOTS.forEach(([x,z],i)=>{
    if(i>9)return;
    g.cyl(.92,.98,.16,x,0,z,dark,{seg:28}).cyl(.78,.84,i<6?.62:.8,x,.16,z,i<6?'#7650b0':'#c04a5a',{seg:28,gloss:.6}).cyl(.86,.86,.09,x,i<6?.78:.96,z,gild,{seg:28,glow:.12});
  });
  g.cyl(2.5,2.6,.2,0,0,-.5,dark,{seg:44}).cyl(2.35,2.4,.26,0,.2,-.5,wall,{seg:44,gloss:.6}).cyl(2.44,2.44,.07,0,.46,-.5,trim,{seg:44,glow:.2});
  // counter, till and rug
  b(0,0,4.7,3.6,1.05,1,wood);b(0,1.05,4.7,3.9,.14,1.2,gild);g.at(-1,1.19,4.7,PI,.5);MODELS.till(g);g.at(1.1,1.19,4.7,.4,.5);MODELS.marblejar(g);g.at();
  for(const [r,c] of [[2.1,trim],[1.95,wall]] as const)g.cyl(r,r,.03,0,r>2?0:.02,2.1,c,{seg:40,sz:.5});
  return g.build();
}

function exhibit(i:Item,look:Cosmetics){
  if(i.slot==='toy'||i.slot==='aura'||i.slot==='finish'){const t=new Toy({...DEFAULT_COS,color:look.color,[i.slot]:i.id},true,false,1);return {root:t.root as T.Object3D,t,geo:null};}
  const geo=i.slot==='hat'?hatGeo(i.id,COLORS[look.color].hex):i.slot==='key'?keyGeo(i.id):i.slot==='pal'?palGeo(i.id):prop(i.id).build();
  if(!geo)return null;
  geo.computeBoundingBox();const s=geo.boundingBox!.getSize(new T.Vector3()),c=geo.boundingBox!.getCenter(new T.Vector3());
  geo.translate(-c.x,-geo.boundingBox!.min.y,-c.z);
  const m=new T.Mesh(geo,toyMat(true)),root=new T.Group();m.scale.setScalar(1.25/Math.max(s.x,s.y,s.z));root.add(m);m.castShadow=true;return {root:root as T.Object3D,t:null,geo};
}

export function toyshop(e:Engine,look:Cosmetics,stock:Item[]){
  const season=seasonId()%4,scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,70);
  scene.background=new T.Color('#1a1230');scene.environment=e.stage.scene.environment;scene.environmentIntensity=.36;
  scene.add(new T.HemisphereLight(0xfff3ed,0x9e78a6,1.05));
  const sun=new T.DirectionalLight(0xffe9c4,1.9);sun.position.set(-4,12,7);sun.castShadow=e.quality>0;
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:10,bottom:-10,near:.4,far:32});sun.shadow.mapSize.setScalar(e.quality===2?2048:1024);sun.shadow.normalBias=.03;sun.shadow.bias=-.00045;scene.add(sun);
  const geo=build(season),mat=toyMat(true),shop=new T.Mesh(geo,mat);shop.castShadow=shop.receiveShadow=true;scene.add(shop);
  const flakes=new T.Mesh((()=>{const g=new Geo();for(let i=0;i<46;i++)g.sph(.035+(i%3)*.012,((i*.739)%2.6)-1.3,(i*.417)%2.6,0,['#ffffff','#ffb3d1','#fff0a0','#f0a02e'][season],{seg:5,glow:.7,sz:.4});return g.build();})(),mat);
  flakes.position.set(0,2.6,-5.15);scene.add(flakes);
  const hero=new Toy(look,true).shadows(true),keeper=new Toy({...DEFAULT_COS,toy:'robot',hat:'tophat',color:3},true).shadows(true);
  scene.add(hero.root,keeper.root);keeper.root.position.set(0,0,5.75);if(hero.pal)scene.add(hero.pal);
  const items=stock.slice(0,SPOTS.length).map((it,i)=>{
    const x=exhibit(it,look);if(!x)return null;
    const [px,pz]=SPOTS[i],y=i<6?.87:i<10?1.05:.53;x.root.position.set(px,y,pz);if(x.t)x.t.shadows(true);scene.add(x.root);
    const halo=new T.Mesh(new T.RingGeometry(.8,.95,40),new T.MeshBasicMaterial({color:RARITY_COLOR[it.rarity],transparent:true,opacity:.8}));halo.rotation.x=-PI/2;halo.position.set(px,y+.012,pz);scene.add(halo);
    return {...x,i,it,px,pz,y,halo};
  });
  const at=new T.Vector3(0,0,2.4),goal=at.clone(),keys=new Set<string>(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0),p=new T.Vector3();
  let t=0,head=-PI/2,cx=0,cz=1,sp=0,near=-1,door=-1;
  function frame(dt:number){
    t+=dt;
    const dx=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft')),dz=+(keys.has('KeyS')||keys.has('ArrowDown'))-+(keys.has('KeyW')||keys.has('ArrowUp'));
    if(dx||dz)goal.copy(at).add(p.set(dx,0,dz).normalize());
    goal.x=T.MathUtils.clamp(goal.x,-11,11);goal.z=T.MathUtils.clamp(goal.z,-4.4,5);goal.y=0;
    const len=goal.distanceTo(at),bx=at.x,bz=at.z;
    if(len>.04){const a=Math.atan2(goal.z-at.z,goal.x-at.x);head+=Math.atan2(sin(a-head),cos(a-head))*Math.min(1,dt*12);at.addScaledVector(p.copy(goal).sub(at),Math.min(1,dt*5.2/len));}
    const push=(x:number,z:number,r:number)=>{const ex=at.x-x,ez=at.z-z,d=Math.hypot(ex,ez)||.01;if(d<r){at.x=x+ex/d*r;at.z=z+ez/d*r;}};
    SPOTS.forEach(([x,z],i)=>i<10&&push(x,z,1.35));push(0,-.5,2.75);
    if(at.z>3.85&&Math.abs(at.x)<2.3)at.z=3.85;
    const moved=Math.hypot(at.x-bx,at.z-bz)/Math.max(dt,.001);sp+=((len>.04?Math.min(5,moved):0)-sp)*Math.min(1,dt*12);
    if(len>.04&&moved<.5&&!dx&&!dz)goal.copy(at);
    hero.root.position.copy(at);hero.update(dt,sp,head);if(hero.pal)hero.followPal(dt,at.x,at.z,head);
    keeper.update(dt,0,-PI/2+.3*sin(t*.7));if(t<2.6||Math.hypot(at.x,at.z-4)<2.4)keeper.wave(1);
    near=-1;let best=2.15;
    for(const q of items){
      if(!q)continue;const big=q.i>9,d=Math.hypot(at.x-q.px,at.z-q.pz)-(big?1:0);if(d<best){best=d;near=q.i;}
    }
    door=DOORS.findIndex(d=>Math.hypot(at.x-d.x,at.z-d.z)<1.5);
    for(const q of items){
      if(!q)continue;const on=q.i===near;q.root.position.y=q.y+(q.t?0:.1+.06*sin(t*2+q.i))+(on?.12*Math.abs(sin(t*5)):0);
      if(q.t){q.t.update(dt,0,PI/2+.35*sin(t*.8+q.i));if(on)q.t.wave(1);}else q.root.rotation.y=t*.9+q.i;
      q.halo.scale.setScalar(on?1.12+.06*sin(t*6):1);
    }
    flakes.position.y=2.6-(t*.4%.42);flakes.position.x=.12*sin(t);
    camera.aspect=e.w/e.h;const tall=camera.aspect<1,depth=tall?14.5:Math.max(10.5,15/camera.aspect);
    cx+=(at.x*.86-cx)*Math.min(1,dt*4);cz+=(at.z*.5-cz)*Math.min(1,dt*4);
    camera.position.set(cx,3.1+depth*.4,cz+depth);camera.lookAt(cx,1.5,cz-.8);camera.updateProjectionMatrix();
    if(e.quality)e.r.shadowMap.needsUpdate=true;
    e.r.setScissorTest(false);e.r.setViewport(0,0,e.w,e.h);e.lens.draw(scene,camera,dt,{focus:depth,deep:4,soft:.6,vignette:.8});
  }
  return {frame,keys,
    /** Tap the floor to walk, or something on sale to walk up to it. */
    point(u:number,v:number){
      ray.setFromCamera(new T.Vector2(2*u/e.w-1,1-2*v/e.h),camera);
      let hit=-1,d=1.1;for(const q of items){if(!q)continue;p.set(q.px,q.y+.6,q.pz);const k=ray.ray.distanceToPoint(p);if(k<d){d=k;hit=q.i;}}
      if(hit>=0){const [x,z]=SPOTS[hit];goal.set(x*(hit>9?2.2:1),0,z+(hit>9?2.5:1.5));}else ray.ray.intersectPlane(floor,goal);
      return hit;
    },
    get near(){return near;},get door(){return door>=0?DOORS[door]:null;},
    label(i:number):[number,number,boolean]{const q=items[i];if(!q)return [0,0,false];p.set(q.px,q.y+(q.t?2.15:1.6),q.pz).project(camera);return [(p.x+1)/2*e.w,(1-p.y)/2*e.h,Math.abs(p.x)<1.05];},
    dispose(){sun.shadow.dispose();geo.dispose();flakes.geometry.dispose();hero.dispose();keeper.dispose();for(const q of items){q?.t?.dispose();q?.geo?.dispose();q?.halo.geometry.dispose();(q?.halo.material as T.Material)?.dispose();}}
  };
}
