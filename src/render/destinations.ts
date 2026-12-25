import * as THREE from 'three';
import { World, RIVER } from '../core/world';
import { rng } from '../core/geom';
import { Geo, starShape } from './geo';
import { MODELS } from './props';
import { waterPark } from './water';

const {PI,sin,cos}=Math, half=PI/2, both=[-1,1], gold='#ffbf41',dark='#2c2341',foam='#fff3cf', blue='#5deeff', pink='#ff546e', wood='#8d492d';
const light={glow:.69,gloss:.74},flat={rx:half,seg:48}, glow={...flat,...light};
type Mount=(g:Geo)=>THREE.Mesh;

/** Geometry grouped by animation. All moving landmarks use the host's elapsed game time. */
export function landmarks(world:World, mount:Mount, add:(o:THREE.Object3D)=>void) {
  const z=world.def.zone!;
  const {id,shine,centers,pads,half:size}=z, hub=world.def.button, callbacks:((t:number)=>void)[]=[];
  const decor=new Geo(),rand=rng(7361);
  const place=(g:Geo,x:number,y:number,h=0)=>{
    const obj=mount(g);obj.position.set(x,h,y);return obj;
  };
  const pool=(x:number,y:number,r:number,c:string)=>{
    const g=new Geo().cyl(r,r,.052,0,-.052,0,c,{seg:48,gloss:.99});
    for(let i=0;i<44;i++){
      const a=i*2.398,d=r*Math.sqrt(i/46);
      g.sph(.055,cos(a)*d,.009,sin(a)*d,c===blue?foam:'#e6a366',{sx:3+rand()*4,sy:.19,sz:1,seg:6,glow:.33});
    }
    return place(g,x,y,.064);
  };
  const circle=(g:Geo,r:number,c:string)=>g.tor(r,.046,0,.09,0,c,glow);
  // Portals pair by colour. Travel starts in the unobstructed centre of the floor emblem.
  pads.forEach(({x,y},i)=>{
    const c=[shine,pink,blue,gold][i>>1];
    const g=decor.at(x,.076,y);
    g.cyl(1.09,1.09,.037,0,0,0,dark,{seg:24});
    circle(g,1.035,c);circle(g,.64,c);
    for(const s of both)g.cap(.045,.53,s*.197,.109,0,c,{rz:s*.76,rx:half,...light});
    if(id==='pirate'){
      g.rod(.42,1.41,0,.94,-1.4,dark,{rx:1.03,gloss:.86}).tor(.434,.079,0,1.309,-.804,gold,{rx:-.54});
      for(const s of both)g.rod(.479,.15,s*.52,.472,-1.4,wood,{rz:half});
    }else if(id==='arcade'){
      g.at(x,.05,y-1.57,0,1.24);MODELS.arcade(g,c);
      g.at(x,0,y).flat(starShape(.4),.061,0,2.92,-1.34,c,light);
    }else if(id==='water'){
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(1.39,2.014,-2),new THREE.Vector3(.4,1.43,-1.96),new THREE.Vector3(0,.416,-1.49),new THREE.Vector3(0,.186,-.74)]);
      for(const s of both)g.add(new THREE.TubeGeometry(curve,18,.152,8),s*.456,0,0,s>0?gold:pink,{gloss:.91});
      g.add(new THREE.TubeGeometry(curve,18,.422,9),0,-.36,0,blue);
    }else if(id==='haunted'){
      g.sph(.88,0,1.35,-.945,'#5f4681',{sz:.08,sy:1.36,gloss:1}).tor(.89,.117,0,1.35,-.936,gold,{sy:1.36});
    }else if(id==='west'){
      for(const s of both)g.box(.26,2.3,.34,s*1.25,0,-1.1,wood).box(.09,.08,2.3,s*.42,.02,-.4,'#c3c7d8',{gloss:.9});
      g.box(3.1,.34,.51,0,2.2,-1.1,wood).flat(starShape(.3),.06,0,2.42,-.83,c,light);g.at(x,.12,y-.95,half);MODELS.minecart(g);
    }else{
      for(const s of both)g.box(.26,2.48,.34,s*1.07,0,-.66,dark).rod(.043,2.16,s*.951,1.22,-.49,c,light);
      g.box(2.59,.291,.51,0,2.39,-.66,dark).box(1.93,.077,.526,0,2.478,-.66,c,light);
    }
  });
  // A low stage ring frames the emergency button without obscuring players.
  if(id!=='water'){decor.at(hub.x,0,hub.y);circle(decor,2.095,shine);}
  for(let i=0;i<12&&id!=='water';i++){
    const a=i*PI/6;
    decor.at(hub.x+2.443*sin(a),.071,hub.y+2.443*cos(a),a).box(.187,.029,i%3?.281:.597,0,0,0,shine,light);
  }
  if(id==='space'||id==='candy'){
    const disk=new Geo();
    for(const r of [3.16,5.57,6.16])circle(disk,r,shine);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      disk.at(sin(a)*4.335,0,cos(a)*4.335,a);
      if(id==='space')disk.box(.537,.04,2.16,0,.034,0,dark).box(.084,.044,1.756,0,.083,0,blue,light);
      else disk.sph(.267,0,.241,0,i%2?pink:foam,{sz:4,sy:.49,gloss:.83});
    }
    const rotor=place(disk,0,0);
    callbacks.push(t=>rotor.rotation.y=t*(id==='space'?-.44:.51));
  }
  if(id==='city'||id==='market'){
    for(const {x,y,r} of world.platforms()){

      const g=decor.at(x,0,y);
      for(let j=0;j<6;j++)g.box(r*(2-j*.129),.143,r*(2-j*.129),0,.143*j,0,j===5?world.def.rooms[2].tint:j%2?dark:shine);
      if(id==='market')for(let j=-2;j<=2;j++)g.cyl(.174,.174,.517,j*.438,.866,-.92,j%2?pink:gold).cyl(.182,.182,.05,j*.438,1.37,-.92,foam);
    }
    if(id==='city')for(let i=0;i<24;i++){
      const a=i*PI/12;
      decor.at(5.5*cos(a),.053,4.9*sin(a),-a).box(2.22,.023,1.576,0,0,0,'#3b374d').box(.076,.029,.518,0,.031,0,foam);
    }
  }
  if(id==='dinosaur'||id==='city'||id==='haunted'){
    for(let j=0;j<world.roamers();j++){
      const g=new Geo(),big=id==='dinosaur'&&j>1;
      if(id==='city'&&j>1){
        const c=j>2?blue:'#8dde62';
        g.box(2.9,.95,1.24,0,.3,0,c,{gloss:.8}).box(2.7,.5,1.1,0,1.2,0,foam).box(2.9,.12,1.24,0,1.7,0,c);
        for(let i=0;i<5;i++)g.box(.44,.36,1.16,-1.08+i*.54,1.26,0,'#32658c',{gloss:1});
        for(const s of both){for(const e of both)g.sph(.11,e*1.46,.62,s*.4,e>0?foam:pink,light);for(const f of both)g.rod(.29,.18,f*.86,.29,s*.6,dark,{rx:half}).rod(.12,.21,f*.86,.29,s*.6,foam,{rx:half});}
      }else if(id==='haunted'&&j>1){
        MODELS[['shelf','wardrobe','bed'][j-2]](g);for(const s of both)g.sph(.13,s*.3,j===4?1.3:1.5,j===4?-1.2:.45,shine,{glow:1.5});
      }else if(id==='city'){
        const c=j?pink:gold;
        g.box(1.96,.49,1.13,0,.279,0,c).box(1.139,.44,.942,-.147,.74,0,'#32658c').box(1.22,.108,1,-.147,1.128,0,c);
        for(const s of both){
          g.sph(.117,.962,.573,s*.34,foam,light);
          for(const f of both)g.rod(.273,.18,f*.56,.27,s*.547,dark,{rx:half}).rod(.104,.21,f*.56,.27,s*.547,foam,{rx:half});
        }
      }else if(id==='dinosaur'){
        const c=big?'#8d6be0':j?'#63c252':'#f59035';
        g.sph(.749,0,.873,0,c,{sx:1.251}).cap(.39,.728,.561,1.39,0,c,{rz:-.493})
          .box(1.217,.721,.819,1.029,1.78,0,c).box(.898,.143,.677,1.173,1.581,0,foam)
          .add(new THREE.ConeGeometry(.382,1.769,11),-1.212,1.044,0,c,{rz:1.31});
        for(let k=0;k<6;k++)g.add(new THREE.ConeGeometry(.196,.445,4),-.291*k,1.614-.078*k,0,pink);
        for(const s of both){
          g.sph(.146,.974,2.254,s*.391,foam).sph(.09,1.012,2.257,s*.464,dark);
          for(const f of both)g.rod(.338,.196,f*.487,.331,s*.531,dark,{rx:half}).rod(.212,.228,f*.487,.331,s*.531,gold,{rx:half});
          for(let i=0;i<4;i++)g.add(new THREE.ConeGeometry(.065,.164,4),.899+i*.201,1.742,s*.33,foam,{rz:PI});
        }
      }else{
        MODELS.chair(g);g.sph(.125,-.21,1.331,.397,shine,light).sph(.125,.21,1.331,.397,shine,light);
      }
      const obj=place(g,0,0);
      callbacks.push(t=>{
        const [x,y]=world.roaming(t,j),[u,v]=world.roaming(t+.05,j);
        const slide=id==='haunted'&&j>1,still=Math.hypot(u-x,v-y)<.002;
        if(big)obj.scale.setScalar(1.7);
        obj.position.set(x,slide?.09+.06*Math.abs(sin(t*5+j)):id==='haunted'?.42+.33*sin(4*t+j):.079,y);
        if(slide)obj.rotation.y=.12*sin(t*1.7+j);else if(id==='haunted')obj.rotation.y=t*1.873;else if(!still)obj.rotation.y=-Math.atan2(v-y,u-x);
        obj.rotation.z=id==='city'?0:sin(t*7+j)*.106;
      });
    }
  }
  if(id==='pirate'){
    const water=new Geo();
    for(const i of [5,6]){
      const [w,h]=size[i],[x,y]=centers[i];water.at(x,0,y).box(w*2-.5,.05,h*2-.5,0,0,0,'#3fbfe6',{gloss:.99,glow:.16,bevel:.01});
      for(let k=0;k<40;k++)water.sph(.055,(rand()*2-1)*(w-.8),.06,(rand()*2-1)*(h-.8),foam,{sx:3+rand()*5,sy:.19,seg:6,glow:.33});
    }
    const sea=place(water,0,0);
    const mast=new Geo().rod(.125,3.751,0,1.88,0,wood).box(1.838,.961,.066,.931,2.633,0,dark)
      .sph(.309,.915,3.21,.031,foam,{sz:.25});
    for(const s of both)mast.sph(.074,.915+s*.119,3.21,.114,dark).cap(.035,.774,.915,2.866,.05,foam,{rz:half+s*.412});
    const flag=place(mast,-5.2,-5.1);
    callbacks.push(t=>{const up=world.tide(t);sea.visible=up>.01;sea.position.y=-.1+up*.5+.03*sin(t*2);flag.rotation.z=-.17*sin(t*1.3);});
  }
  if(id==='dinosaur'){
    const g=decor.at(-4.491,.035,-4.521);
    g.cyl(1.57,.737,1.791,0,0,0,'#784837',{seg:9}).cyl(.759,.628,.246,0,1.775,0,'#ff5e2c',light);
    const fire=new Geo();
    for(let j=0;j<19;j++)fire.sph(.085+rand()*.128,rand()*2-1,.421+rand()*2.741,rand()*2-1,j%2?gold:'#ff451a',light);
    const sparks=place(fire,-4.491,-4.521,1.976);
    const ring=place(circle(new Geo(),1,'#ff5329'),0,0,.057);
    callbacks.push(t=>{const u=t%14;ring.scale.set(u<11?.001:2+6*(u-11)/3,1,u<11?.001:2+6*(u-11)/3);sparks.scale.y=u<9?.001:u<11?.133:.206+.921*sin((u-11)*PI/3);sparks.rotation.y=t*2;});
  }
  if(id==='candy'){
    pool(...centers[4],5.32,'#773228');
    for(const x of both)for(const y of both){
      const g=decor.at(4.74*x,0,4.74*y);
      g.rod(.091,1.985,0,1,0,foam).rod(.795,.286,0,2,0,pink,{rx:half,seg:24});
      for(let j=0;j<14;j++)g.sph(.105,.043*j*sin(j),2+.043*j*cos(j),.139,foam);
    }
  }
  if(id==='water'){
    callbacks.push(waterPark(add));
    // Tiled kerbs hold the water in. They stop short of the slide rings.
    const kerb=(a:number,r:number,len:number,i:number)=>{
      const x=r*cos(a),y=r*sin(a);
      if(!pads.some(p=>Math.hypot(p.x-x,p.y-y)<1.3))decor.at(x,0,y,-a).box(.24,.17,len,0,0,0,i%2?foam:'#3f9fc4',{gloss:.8,bevel:.03});
    };
    for(let i=0;i<48;i++)kerb(i*PI/24,RIVER.pool+.08,.9,i);
    for(const s of both)for(let i=0;i<144;i++){const a=(i+.5)*PI/72;kerb(a,World.bank(a,s*(RIVER.half+.08)),(21.7+s*1.7)*PI/72-.02,i);}
    for(const q of world.circs)if(world.wet(q.x,q.y)>0&&Math.hypot(q.x,q.y)>9)decor.at(q.x,.125,q.y).tor(q.r+.1,.035,0,0,0,foam,{...flat,glow:.12});
    both.forEach(s=>{const ring=place(new Geo().tor(.756,.214,0,0,0,pink,flat),4.6*s,3.2);callbacks.push(t=>{ring.position.y=.24+.12*sin(t*2.2+4.6*s*.45);ring.rotation.z=.07*sin(t*2.2+s);});});
  }
  if(id==='west')for(const s of both)for(const e of both){ // saloon doors at both ends of main street
    const g=new Geo();
    for(let j=0;j<5;j++)g.box(.242,1.09+.228*cos(j*.687),.131,-s*(.149+j*.248),.311,0,wood);
    g.flat(starShape(.224),.071,-s*.543,.969,.101,gold,light);
    const door=place(g,e*size[0][0],s*1.391);
    callbacks.push(t=>door.rotation.y=-half+s*(.88+.593*sin(t*2.768+e)));
  }
  if(id==='arcade'||id==='haunted'){
    const g=new Geo();
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      g.at(5.894*sin(a),.094,5.894*cos(a),a);
      if(id==='arcade')g.flat(starShape(.68),.059,0,0,0,i%2?blue:pink,{rx:half,...light});
      else {MODELS.candle(g);g.sph(.149,0,.831,0,shine,light);}
    }
    const circle=place(g,0,0);
    callbacks.push(t=>{circle.rotation.y=t*(id==='arcade'?.58:.145);circle.scale.y=id==='haunted'?.8+.15*sin(15*t)+.058*cos(t*19):1;});
  }
  place(decor,0,0);
  const weather=new Geo(),rain=id==='pirate'||id==='city';
  for(let j=0;j<560;j++){
    const x=world.minX+rand()*(world.maxX-world.minX),y=world.minY+rand()*(world.maxY-world.minY),h=rand()*7;
    weather.sph(rain?.016:.034,x,h,y,shine,{seg:4,glow:.456,sy:rain?12:1.163,rz:.151});
  }
  const sky=place(weather,0,0);
  callbacks.push(t=>{sky.position.y=-(t*(rain?5:.69)%3.5);sky.position.x=1.735*sin(t*.614);});
  return (t:number)=>{for(const step of callbacks)step(t);};
}

