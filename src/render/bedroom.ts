import * as T from 'three';
import { Geo, starShape } from './geo';
import { Toy, palGeo } from './toy';
import { toyMat } from './materials';
import { DEFAULT_COS, type Cosmetics } from '../data/items';
import type { Album } from '../client/album';
import type { Engine } from './engine';

export interface Display {
  name:string; design:Album; cosmetics:Cosmetics; awards:number; toys:string[]; pets:string[]; rank:string;
}
export const paints=['#485785','#17695f','#993f5f','#814732'];
const woods=['#a55940','#5c3c59','#cb8853'], gild='#ffc85c', ivory='#ffe5b3', shadow='#231734';

function build(d:Display){
  const a=d.design,g=new Geo(),wood=woods[a.wood],paint=paints[a.wall],rug=paints[a.rug];
  const b=(x:number,y:number,z:number,w:number,h:number,depth:number,c:string)=>g.box(w,h,depth,x,y,z,c,{bevel:.064});
  const star=(x:number,y:number,z:number,r:number,c:string)=>g.flat(starShape(r),.05,x,y,z,c,{glow:.24});
  // Wide maple boards, shadow gaps, baseboard, and wallpaper inlaid with stars.
  for(let i=-5;i<=4;i++){
    b(0,-.295,i+.5,16,.29,.994,i%2?wood:['#9b503d','#543550','#b8764b'][a.wood]);
    for(let j=-6;j<=6;j+=4)b(j+(i%2?1:0),-.011,i+.5,.02,.011,.99,shadow);
  }
  b(0,0,-5.12,16.3,7,.3,paint);b(0,0,-4.9,16,.36,.24,wood);
  for(let i=-7;i<=7;i++){
    b(i,0,-4.97,.06,7,.08,shadow);
    for(let j=0;j<6;j++)star(i+.5,j+1,-4.968,.072,i%2?ivory:gild);
  }
  for(const s of [-1,1]){
    b(8.08*s,0,0,.25,7,10.5,paint);b(7.92*s,0,0,.16,.32,10.2,wood);
    for(let j=-4;j<=4;j++)b(7.934*s,0,j,.07,7,.064,shadow);
    b(8*s,0,5,.34,7,.31,wood);b(8*s,6.882,0,.42,.236,10.5,wood);
  }
  b(0,6.826,-5,16.44,.331,.44,wood);
  // Three layers of woven rug and a contrasting wind-up key.
  for(const [r,y,c] of [[3.56,.01,shadow],[3.48,.03,ivory],[3.28,.052,rug]] as const)
    g.cyl(r,r,.028,0,y,1,c,{sz:.69,seg:48});
  for(const s of [-1,1])g.tor(.456,.117,.461*s,.083,1.65,gild,{rx:Math.PI/2,seg:28});
  b(0,.079,.593,.224,.035,1.737,gild);
  for(const z of [-.2,.24])b(.225,.08,z,.562,.035,.226,gild);
  for(let i=0;i<28;i++){
    const theta=i*Math.PI/14;
    g.sph(.057,3.044*Math.sin(theta),.084,1+2.053*Math.cos(theta),ivory,{sy:.32,seg:7});
  }
  // Backlit display case.
  const shelf=-2.01;
  b(shelf,.23,-4.835,7.09,5.265,.178,shadow);
  for(const s of [-1,1])b(shelf+s*3.493,.166,-4.19,.248,5.467,1.55,wood);
  for(const y of [.282,2.626,5.069]){
    b(shelf,y,-4.15,7.261,.244,1.675,wood);
    b(shelf,y+.038,-3.304,7.146,.056,.058,gild);
    if(y>1)g.box(6.84,.074,.171,shelf,y-.043,-3.543,'#ffea9e',{glow:1.15});
  }
  for(let i=0;i<3;i++){
    const x=shelf+(i-1)*2.23;
    for(const y of [.56,2.909])g.cyl(.777,.777,.082,x,y,-4.056,'#533968',{seg:24}).cyl(.731,.731,.031,x,y+.081,-4.056,gild,{seg:24});
  }
  // Trophy ledge, each cup appears for an earned badge.
  b(4.68,3.24,-4.465,5.594,.184,.942,wood);
  for(let i=0;i<7;i++){
    const x=2.355+i*.771;
    b(x,3.417,-4.415,.512,.143,.555,shadow);
    if(i>=d.awards){star(x,3.942,-4.749,.212,'#735e86');continue;}
    g.cyl(.19,.073,.25,x,3.551,-4.41,gild).cyl(.119,.26,.38,x,3.791,-4.41,gild,{gloss:1});
    for(const s of [-1,1])g.tor(.114,.039,x+.183*s,4.022,-4.409,gild);
  }
  // Moonlit window.
  b(4.706,4.62,-4.92,4.067,1.964,.22,ivory);
  b(4.706,4.743,-4.792,3.81,1.712,.134,'#171f53');
  g.sph(.496,5.611,5.703,-4.663,'#ffea91',{sz:.136,glow:.65});
  for(let i=0;i<8;i++)star(3.096+(i*.639)%1.39,4.946+(i*.49)%1.27,-4.689,.061,ivory);
  b(4.706,4.69,-4.673,.127,1.856,.113,ivory);
  // Reading nook, canopy or bunk.
  const bed=(y:number)=>{
    b(5.846,y,-1.533,3.348,.4,4.87,wood);
    b(5.846,y+.389,-1.533,3.221,.511,4.747,ivory);
    b(5.846,y+.867,-.858,3.257,.188,3.377,rug);
    b(5.846,y+1.039,-2.351,3.241,.046,.268,gild);
    for(const s of [-1,1])g.sph(.714,5.846+s*.72,y+1.029,-3.179,'#fff4e7',{sy:.302,sz:.68});
  };
  bed(.292); if(a.furniture===1)bed(2.22);
  for(const s of [-1,1])for(const z of [-3.922,.851]){
    const x=5.846+s*1.603,y=a.furniture?3.363:1.214;
    g.rod(.096,y,x,y/2,z,wood).sph(.151,x,y,z,gild);
  }
  if(a.furniture===2)b(5.846,3.39,-1.533,3.373,.184,4.98,rug);
  // Lamp and nightstand.
  b(2.913,0,-2.89,1.492,1.154,1.56,wood);b(2.913,.314,-2.08,1.285,.636,.093,'#64333b');
  g.sph(.11,2.913,.651,-2,gild).cyl(.342,.11,.692,2.913,1.15,-2.89,gild)
    .cyl(.559,.336,.684,2.913,1.788,-2.89,['#ffd177','#52f6ff','#ff7ecb'][a.light],{glow:.537,seg:18});
  // Cabinet with marquee, glowing screen, joystick and buttons.
  b(-6.736,0,-2.57,1.878,3.226,1.868,'#db474a');
  b(-6.736,.168,-1.587,1.563,1.259,.123,'#732443');
  b(-6.736,1.68,-1.595,1.657,1.281,.222,shadow);
  b(-6.736,1.797,-1.446,1.399,1.041,.072,'#224465');
  b(-6.736,2.956,-1.542,1.951,.528,.301,gild);
  for(let j=-1;j<=1;j++)star(-6.736+j*.47,3.233,-1.365,.171,'#db474a');
  for(let j=-2;j<=2;j++)for(let k=0;k<3;k++)if(k!==1||Math.abs(j)!==1)
    g.box(.137,.131,.068,-6.736+j*.144,2.199+k*.147,-1.367,'#93f484',{glow:.65,bevel:.006});
  b(-6.736,1.486,-1.261,1.928,.197,.95,shadow);
  g.rod(.037,.327,-7.121,1.817,-1.171,gild).sph(.148,-7.121,2,-1.171,'#ff4143');
  for(let i=0;i<2;i++)g.cyl(.116,.116,.113,-6.541+i*.311,1.68,-1.112,i?gild:'#37deba');
  // Stacks of building blocks.
  for(const [x,z,c] of [[-6.9,2.6,'#ff7751'],[-5.851,2.4,'#30b4ae'],[6.684,3.565,'#8654d2']] as const){
    b(x,0,z,1,.913,1,c);star(x,.441,z+.49,.287,ivory);g.cyl(.415,.069,.813,x,.915,z,gild);
  }
  return g.build();
}


export function bedroom(e:Engine,d:Display){
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(39,1,.1,75);
  scene.background=new T.Color('#17132c');
  scene.environment=e.stage.scene.environment;
  scene.environmentIntensity=.36;
  scene.add(new T.HemisphereLight(0xfff3ed,0x9e78a6,1.24));
  const sun=new T.DirectionalLight(0xfff2ce,1.88);
  sun.position.set(-2,10,5);
  sun.castShadow=e.quality>0;
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.4,far:26});
  sun.shadow.mapSize.setScalar(e.quality===2?1024:512);
  sun.shadow.normalBias=.03; sun.shadow.bias=-.00045;
  scene.add(sun);
  const lamp=new T.PointLight([0xffaf50,0x46dfff,0xff46bc][d.design.light],34,11);
  lamp.position.set(2.913,2,-2.18);scene.add(lamp);
  const geo=build(d),mat=toyMat(true);const interior=new T.Mesh(geo,mat);
  interior.castShadow=interior.receiveShadow=true;
  scene.add(interior);
  const player=new Toy(d.cosmetics,true),stand=new T.Vector3(0,.095,1.05),goal=stand.clone();
  player.shadows(true);scene.add(player.root);player.root.position.copy(stand);
  const exhibits=d.toys.map((toy,i)=>{
    const doll=new Toy({...DEFAULT_COS,toy,color:[0,5,2,3,8,1][i]},true,false,1);
    doll.root.position.set(-2.01+(i%3-1)*2.23,i<3?3.025:.679,-4.056);
    doll.shadows(true);scene.add(doll.root);
    return doll;
  });
  const pets=d.pets.map(id=>palGeo(id)).filter(g=>g!==null).map(g=>{
    const m=new T.Mesh(g,mat);scene.add(m);m.castShadow=true;m.scale.setScalar(1.37);return m;
  });
  let t=0,x=0,z=0,zoom=1,heading=Math.PI/2;
  const keys=new Set<string>(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  function point(u:number,v:number){
    ray.setFromCamera(new T.Vector2(2*u/e.w-1,1-2*v/e.h),camera);
    const hit=ray.intersectObject(interior)[0];
    if(hit?.point.x<-5.65&&hit.point.z<-0.67)return 'arcade';
    if(hit?.point.z<-3.26&&hit.point.x<1.65)return 'shelf';
    ray.ray.intersectPlane(floor,goal);
    return '';
  }
  function frame(dt:number){
    t+=dt;
    const dx=+keys.has('KeyD')-+keys.has('KeyA'),dz=+keys.has('KeyS')-+keys.has('KeyW');
    if(dx||dz)goal.copy(stand).add(new T.Vector3(dx,0,dz));
    goal.x=T.MathUtils.clamp(goal.x,-5,3.51);goal.z=T.MathUtils.clamp(goal.z,-1.81,4.1);goal.y=.095;
    const len=goal.distanceTo(stand);
    if(len>.015){heading=Math.atan2(goal.z-stand.z,goal.x-stand.x);stand.lerp(goal,Math.min(1,dt*4.45/len));}
    else heading=Math.PI/2;
    player.root.position.copy(stand);player.update(dt,len>.015?4:0,heading);
    exhibits.forEach((toy,i)=>{toy.update(dt,0,Math.PI/2+Math.sin(t*.86+i)*.242);if(Math.sin(t*1.7+i)>0.5)toy.wave((Math.sin(t*1.7+i)-.5)*2)});
    pets.forEach((m,i)=>{
      const a=t*.662+i*2.11;
      m.position.set(-.3+3.1*Math.cos(a),.115+Math.abs(Math.sin(a*7))*.171,.933+1.981*Math.sin(a));
      m.rotation.y=Math.atan2(-3.1*Math.sin(a),1.981*Math.cos(a));
    });
    camera.aspect=e.w/e.h;
    const portrait=camera.aspect<1;
    const depth=(portrait?Math.max(17,11.8/camera.aspect):Math.max(13.8,20/camera.aspect))/zoom;
    x+=(stand.x*(portrait?.97:zoom===1?.21:.76)-x)*Math.min(1,dt*4);
    z+=(stand.z*(zoom===1?.09:.5)-z)*Math.min(1,dt*4);
    camera.position.set(x,2.28+depth*.432,z+depth);
    camera.lookAt(x,1.875,z-.07);camera.updateProjectionMatrix();
    if(e.quality)e.r.shadowMap.needsUpdate=true;
    e.r.setScissorTest(false);e.r.setViewport(0,0,e.w,e.h);e.lens.draw(scene,camera,dt,{focus:depth,deep:4.5,soft:.6,vignette:.8});
  }
  return {frame,keys,point,zoom:()=>zoom=zoom===1?1.61:1,dispose(){
    sun.shadow.dispose();geo.dispose();player.dispose();exhibits.forEach(q=>q.dispose());pets.forEach(q=>q.geometry.dispose());
  }};
}
