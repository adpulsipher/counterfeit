import * as T from 'three';
import { Geo,gearShape,starShape } from '../render/geo';
import { toyMat } from '../render/materials';
import { Toy } from '../render/toy';
import type { Engine } from '../render/engine';
import { DEFAULT_COS, type Cosmetics } from '../data/items';
import { factory } from './community';
import { pack,secret,wings } from './design';

const ink='#302844',teal='#126576',brass='#ffa933',milk='#fff0ce',red='#df4454',mint='#68ffdc';
const tau=Math.PI*2;
const centers=[-9,0,9];

export function floor(e:Engine,look:Cosmetics){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.1,105);
  scene.background=new T.Color('#1a1837');scene.fog=new T.FogExp2('#312446',.019);
  scene.environment=e.stage.scene.environment;scene.environmentIntensity=.49;
  const sun=new T.DirectionalLight(0xffe6b3,2.22);sun.position.set(-5,12,6);
  scene.add(sun,new T.HemisphereLight(0xfff4ec,0xdca5f4,1.78));
  const moving:((t:number)=>void)[]=[],objects:T.Mesh[]=[],toys:Toy[]=[];
  const put=(g:Geo,x=0,y=0,z=0)=>{
    const m=new T.Mesh(g.build(),toyMat(true));objects.push(m);scene.add(m);m.position.set(x,y,z);return m;
  };
  const g=new Geo();
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>g.box(w,h,d,x,y,z,c);
  for(let j=-7;j<=7;j++)for(let k=-2;k<4;k++){
    box(j*2,-.352,k*2,1.997,.35,1.997,(k+j)%2?'#535379':'#484769');
    for(const s of [-1,1])g.sph(.042,j*2+s*.891,-.005,k*2-.895,'#aca2c5',{seg:6});
  }
  for(const z of [.25,4.84])for(let i=-13;i<=13;i++)box(i,.001,z,.658,.014,.072,brass);
  for(let i=-15;i<=15;i++){
    const height=3+3*Math.sin(i*3.4)+2*cos(i*1.834);
    box(i*2,0,-9,1.855,height+2,3,'#353153');
    for(let j=0;j<height+1;j++)for(const s of [-1,1])box(i*2+.36*s,j+.43,-7.472,.333,.397,.072,(i+j)%4?'#594b77':'#ffd78e');
  }
  // The overhead gantry carries a jointed hook and a swinging crate.
  for(const s of [-1,1]){
    box(s*13.228,0,-1.59,.5,6.84,.64,brass);
    for(let i=0;i<7;i++)box(s*13.228,.92*i,-1.58,.546,.235,.671,ink);
  }
  box(0,6.44,-1.56,27.3,.51,.644,brass);
  for(let i=-13;i<=13;i++)g.box(.277,.512,.024,i,6.44,-1.222,ink,{rz:-.528});
  const hoist=put(new Geo().box(1.355,.794,.943,0,-.39,0,red).rod(.029,1.349,0,-.969,0,ink)
    .tor(.162,.038,0,-1.639,0,brass).box(.776,.664,.746,0,-2.39,0,teal)
    .box(.164,.686,.76,0,-2.398,0,brass),0,6.69,-1.308);
  moving.push(t=>{hoist.position.x=10.66*Math.sin(.39*t);hoist.rotation.z=.069*Math.sin(1.56*t)});
  // Conveyor with individual parcels and enamel safety stripes.
  box(0,0,6.137,29,.48,1.55,teal);box(0,.48,6.137,29,.085,1.293,ink);
  for(let i=-23;i<=23;i++)g.rod(.119,1.218,.616*i,.551,6.137,'#9189a6',{rx:Math.PI/2});
  for(let i=0;i<9;i++){
    const parcel=put(new Geo().box(.858,.712,.767,0,0,0,[red,teal,'#9361ce'][i%3])
      .box(.155,.745,.811,0,-.01,0,brass).box(.889,.162,.793,0,.282,0,brass),0,.65,6.134);
    moving.push(t=>parcel.position.x=(t*1.153+i*3.21)%29-14.5);
  }
  const book=factory.book,level=book.opened.length;
  centers.forEach((x,i)=>{
    const open=i<level,from=wings[i-1]?.goal||0;
    const fraction=Math.max(0,Math.min(1,(book.total-from)/(wings[i].goal-from)));
    const color=wings[i].color, metal=open?teal:'#584567';
    box(x,0,-4.666,8.715,5.43,.501,metal);
    for(const s of [-1,1]){
      box(x+s*4.119,0,-3.953,.535,5.931,1.493,ink);
      box(x+s*4.119,5.851,-3.953,.66,.216,1.511,brass);
      for(let j=0;j<2;j++)g.rod(.145,5.281,x+s*(2.965+j*.399),2.684,-3.726,open?color:'#957283');
      for(let j=0;j<3;j++)g.tor(.359,.054,x+s*3.149,.741+j*1.72,-3.73,ink,{rx:Math.PI/2,sz:.618});
    }
    box(x,5.163,-3.854,8.451,.424,1.354,metal);
    box(x,0,-4.052,4.743,4.405,.488,ink);
    for(let j=0;j<10;j++)box(x,.086+j*.386,-3.765,4.472,.348,.145,open?'#25405a':j/10<fraction?color:'#433857');
    if(!open){
      for(const s of [-1,1])g.box(.236,5.895,.112,x,-.981,-3.459,brass,{rz:s*.83});
      for(let j=0;j<Math.ceil(9*fraction);j++)box(x-1.982+.489*j,.128,-3.212,.445,.462,.42,color);
    }
    const gear=put(new Geo().flat(gearShape(.826,12,.147,.251),.14,0,0,0,open?color:brass,{gloss:.89})
      .flat(starShape(.198),.148,0,0,.048,milk,{glow:.42}),x,4.714,-2.994);
    moving.push(t=>gear.rotation.z=t*(open?1.06:.158)*(i===1?-1:1));
    g.cyl(1.66,1.66,.249,x,0,-1.772,ink).cyl(1.54,1.54,.164,x,.249,-1.772,open?color:'#7a6180');
    if(open){
      const toy=new Toy({...DEFAULT_COS,toy:'robot',build:pack(secret(i))} as Cosmetics,true);
      scene.add(toy.root);toys.push(toy);toy.root.scale.setScalar(1.48);toy.root.position.set(x,.427,-1.772);
    }else{
      const crate=put(new Geo().box(1.81,1.621,1.567,0,0,0,metal).box(.241,1.646,1.59,0,0,0,color)
        .box(1.827,.239,1.589,0,.672,0,color).flat(starShape(.358),.102,0,.798,.795,milk,{glow:.17}),x,.421,-1.772);
      moving.push(t=>crate.rotation.y=.13*Math.sin(t*1.8+i));
    }
  });
  // A second row of walkable interiors, separated from the main line by a wall.
  const inner=32;
  centers.slice(0,level).forEach((x,i)=>{
    const c=wings[i].color,base=['#703949','#225664','#393064'][i];
    box(x,0,inner-4.86,9,8,.51,base);
    for(let col=-4;col<=4;col++)for(let row=-4;row<=6;row++)
      box(x+col,-.19,inner+row,.986,.19,.986,(col+row)%2?base:ink);
    for(const side of [-1,1]){
      box(x+side*4.44,0,inner,.21,7,12,base);
      for(let j=0;j<5;j++){
        g.rod(.092,8.55,x,1.12*j+.12,inner-4.47,c,{rz:Math.PI/2,glow:.41});
        box(x+side*4.3,.7,inner+2*j-3.91,.19,3.72,.24,c);
      }
      for(let j=0;j<4;j++)box(x+side*2.8,0,inner+j*1.8-2,1.22,.04,.126,c);
    }
    g.cyl(1.78,1.96,.36,x,0,inner-1.69,ink).cyl(1.67,1.73,.087,x,.36,inner-1.69,c,{glow:.62});
    const toy=new Toy({...DEFAULT_COS,toy:'robot',build:pack(secret(i))},true);
    toys.push(toy);scene.add(toy.root);toy.root.scale.setScalar(1.28);
    toy.root.position.set(x,.45,inner-1.69);
    moving.push(t=>toy.root.position.y=.59+.12*Math.sin(2*t));
    if(i===0){
      for(const side of [-1,1]){
        const a=x+side*2.98;
        g.cyl(.83,1.08,1.18,a,0,inner-2.53,ink).cyl(.75,.77,.16,a,1.18,inner-2.53,brass,{glow:1});
        const press=put(new Geo().cyl(.71,.76,.74,0,0,0,red).rod(.29,5.34,0,3.1,0,brass)
          .cyl(.72,.75,.16,0,.11,0,ink),a,2,inner-2.53);
        moving.push(t=>press.position.y=1.35+2.03*Math.abs(Math.sin(t*1.9+side*.69)));
        for(let j=0;j<14;j++){
          const spark=put(new Geo().sph(.049,0,0,0,milk,{glow:1,seg:5}),a,1,inner-2.53);
          moving.push(t=>{const f=(t+j*.254)%1;spark.position.set(a+f*Math.cos(j*27),1.31+2*f-f*f,inner-2.53+f*Math.sin(j*27))});
        }
      }
    }else if(i===1){
      g.tor(2.26,.132,x,3.76,inner-4.14,brass);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        g.sph(.126,x+1.96*Math.sin(a),3.76+1.96*cos(a),inner-4.11,milk,{glow:.78});
      }
      for(const side of [-1,1]){
        const cog=put(new Geo().flat(gearShape(1.53,15,.262,.75),.187,0,0,0,brass),x+3*side,1.81,inner-3.68);
        const hand=put(new Geo().box(.104,side<0?1.72:1.07,.092,0,-.12,0,c),x,3.76,inner-3.93);
        moving.push(t=>{hand.rotation.z=-t*(side<0?.92:.077);cog.rotation.z=t*.62*side});
      }
    }else{
      g.sph(2.71,x,3.06,inner-4.19,'#161735',{sz:.11});
      for(let k=0;k<3;k++){
        const r=1.9+k*.33;
        const orbit=put(new Geo().tor(r,.027,0,0,0,c,{glow:.78}).sph(.22,r,0,0,[mint,brass,red][k]),x,3.17,inner-3.42+k*.28);
        moving.push(t=>orbit.rotation.z=k*2+t*(.32+k*.24));
      }
      for(let j=0;j<46;j++)g.sph(.04,x+2.36*cos(j)*Math.sin(j*42),3.06+2.36*Math.sin(j)*Math.sin(j*42),inner-3.85,milk,{seg:5,glow:1});
    }
  });
  put(g);
  const festival=book.eventIndex;
  const confetti=festival===0?
    new Geo().sph(.086,0,0,0,milk,{glow:1}).add(new T.ConeGeometry(.079,.48,7),0,.25,0,brass,{glow:.76}):
    festival===1?new Geo().flat(gearShape(.125,8,.03,.049),.031,0,0,0,brass,{glow:.69}):
    new Geo().flat(starShape(.112),.03,0,0,0,mint,{glow:.8});
  const party=put(confetti);
  party.visible=false;
  const glitter=Array.from({length:40},(_,i)=>{
    const q=party.clone();scene.add(q);q.position.set(13*Math.sin(i*57),0,3.522*cos(i*2));return q;
  });
  const player=new Toy(look,true);scene.add(player.root);player.root.position.set(-9,0,2.2);
  const guests=new Map<string,Toy>(),keys=new Set<string>(),goal=new T.Vector3(-9,0,2.2);
  let t=0,yaw=Math.PI/2,focus=-9,room=-1;
  function point(x:number,y:number){
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(x,y),cam);
    const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
    if(hit)goal.copy(hit);
  }
  function frame(dt:number,rect:DOMRect){
    t+=dt;moving.forEach(fn=>fn(t));
    const p=player.root.position;
    const axis=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
    const dx=axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft'),dz=axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp');
    if(dx||dz)goal.set(p.x+dx*.32,0,p.z+dz*.32);
    const z=room>=0?inner:0;
    goal.x=room>=0?T.MathUtils.clamp(goal.x,centers[room]-3.85,centers[room]+3.85):T.MathUtils.clamp(goal.x,-13,13);
    goal.z=T.MathUtils.clamp(goal.z,z+.141,z+4.885);
    const speed=p.distanceTo(goal)>.074?4.8:0;
    if(speed){yaw=Math.atan2(goal.z-p.z,goal.x-p.x);p.lerp(goal,Math.min(1,dt*speed/p.distanceTo(goal)));}
    player.update(dt,speed,yaw);
    toys.forEach((q,i)=>q.update(dt,0,Math.PI/2+.453*Math.sin(t*1.4+i)));
    const partyOn=factory.now()<factory.book.event;
    glitter.forEach((m,i)=>{m.visible=partyOn;m.position.z=z+3.522*cos(i*2);const f=(t*(festival===0?4.8:1.64)+i*4.17)%7;
      m.position.y=festival===2?f:7-f;
      m.position.x=13*Math.sin(i*57)+(festival===0?-f*.54:Math.sin(t*2+i));
      m.rotation.z=festival===0?-.49:t*2+i;});
    const live=factory.live.filter(v=>v.id!==factory.id&&Math.abs(v.z-z)<6).slice(0,12);
    for(const [id,q] of guests)if(!live.some(v=>v.id===id)){q.dispose();guests.delete(id);}
    for(const v of live){
      let q=guests.get(v.id);
      if(!q){q=new Toy({...DEFAULT_COS,toy:'robot',color:parseInt(v.id.slice(0,3),16)%14},true);guests.set(v.id,q);scene.add(q.root);q.root.position.set(v.x,0,v.z);}
      const at=q.root.position;
      q.update(dt,Math.hypot(v.x-at.x,v.z-at.z)>.15?3:0,Math.atan2(v.z-at.z,v.x-at.x));
      at.lerp(new T.Vector3(v.x,0,v.z),Math.min(1,dt*3));
    }
    const segment=Math.round(p.x/9)+1;
    focus+=(p.x-focus)*Math.min(1,dt*6);
    cam.aspect=rect.width/rect.height;
    const depth=Math.max(room>=0?11.2:13.8,7.713/cam.aspect);
    cam.position.set(focus+1.092,depth*.5+2.511,depth+z);
    cam.lookAt(focus,room>=0?1.46:1.923,z+.115);cam.updateProjectionMatrix();
    render(e,scene,cam,rect);
    return {segment,pos:Math.round(p.x*10)+','+Math.round(p.z*10)};
  }
  return {frame,point,keys,position:player.root.position,visit(i:number,enter=false,at?:T.Vector3){room=enter?i:-1;goal.set(centers[i],0,enter?inner+1.118:2.18);if(at)goal.copy(at);player.root.position.copy(goal);focus=goal.x;},
    dispose(){objects.forEach(m=>m.geometry.dispose());toys.forEach(q=>q.dispose());player.dispose();guests.forEach(q=>q.dispose())}};
}
const cos=Math.cos;
export function render(e:Engine,scene:T.Scene,cam:T.Camera,rect:DOMRect){
  e.r.setScissorTest(false);e.r.setViewport(0,0,e.w,e.h);
  e.r.setClearColor(0x19152f);e.r.clear();
  const y=e.h-rect.bottom;
  e.r.setScissor(rect.x,y,rect.width,rect.height);e.r.setViewport(rect.x,y,rect.width,rect.height);
  e.r.setScissorTest(true);e.r.render(scene,cam);e.r.setScissorTest(false);e.r.setViewport(0,0,e.w,e.h);
}
