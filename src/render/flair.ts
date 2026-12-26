import * as THREE from 'three';
import { Geo, starShape } from './geo';
import { toyMat } from './materials';
import type { BoneName } from './toykit';

const {sin,cos,PI}=Math,tau=2*PI, gold='#ffbd36',blue='#64eaff',pink='#ff729a',mint='#5dffbf',snow='#fff6dd',violet='#aa77ff';
const shine={gloss:.9,glow:.3},lit={gloss:.8,glow:.825}, sides=[-1,1];
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const mesh=(g:Geo,flat:boolean)=>new THREE.Mesh(g.build(),toyMat(flat));

function particles(id:string){
  const g=new Geo();
  if(id==='galaxy'){
    for(let i=0;i<82;i++){
      const u=(i%41)/40,a=6*u+(i>40?PI:0),r=.48+u*.454;
      g.sph(.013+i%4*.005,r*sin(a),.075*sin(4*a),r*cos(a),[violet,pink,blue,snow][i%4],{...lit,seg:6});
    }
    for(let j=0;j<3;j++)g.at(.727*sin(2*j),0,.727*cos(2*j),2*j).sph(.083,0,0,0,[violet,pink,blue][j],shine).tor(.11,.012,0,0,0,gold,{rx:1.281});
  }
  if(id==='dragon'){
    for(let i=0;i<29;i++){
      const a=-i*.166,r=.11-i*.0025;
      g.at(.723*sin(a),.163*sin(2*a),.723*cos(a),a).sph(r,0,0,0,i%4?mint:gold,{...shine,seg:9,sx:1.66})
        .add(new THREE.ConeGeometry(r*.44,r*1.5,5),0,r*.99,0,gold,{rz:.515});
    }
    g.at(0,0,.723).sph(.126,.104,.011,0,mint,shine).sph(.083,.242,0,0,'#ffeaaa',{sx:1.34});
    for(const s of sides)g.sph(.036,.161,.06,s*.098,'#202051')
      .cap(.023,.181,.035,.138,s*.102,gold,{rz:.734,rx:s*.27});
  }
  if(id==='lightning'){
    for(let j=0;j<3;j++){
      g.at(.691*sin(j*tau/3),0,.691*cos(j*tau/3),j*tau/3);
      const p=[[0,.51],[-.099,.166],[.066,.218],[-.043,-.144],[.077,-.082],[-.024,-.466]];
      p.slice(1).forEach(([x,y],i)=>{
        const [a,b]=p[i];
        g.rod(.02,Math.hypot(x-a,y-b),(x+a)/2,(b+y)/2,0,i%2?snow:blue,{rz:-Math.atan2(x-a,y-b),...lit});
      });
    }
  }
  if(id==='parcels'){
    // A belt that runs all the way round, with parcels riding on it.
    for(let i=0;i<30;i++){const a=i*tau/30;g.at(.79*sin(a),0,.79*cos(a),a).box(.15,.03,.15,0,-.1,0,i%2?'#26365a':'#31456f',{gloss:.5});}
    g.at().tor(.875,.016,0,-.078,0,gold,{rx:PI/2,seg:48,...shine}).tor(.705,.016,0,-.078,0,gold,{rx:PI/2,seg:40,...shine});
    for(let i=0;i<6;i++){
      const a=i*tau/6,s=.105+i%3*.022,c=['#c99a5b','#d6412d','#2f9e8f'][i%3];
      g.at(.79*sin(a),0,.79*cos(a),a+.2).box(s,s,s,0,-.07,0,c).box(s*.22,s*1.02,s*1.03,0,-.07,0,snow,{glow:.25});
    }
  }
  for(let i=0;i<24;i++){
    const a=2.4*i,r=.57+i%4*.065;
    g.at(r*sin(a),.039*i-.448,r*cos(a),a);
    if(id==='swords'&&i%5===0){
      g.box(.066,.432,.031,0,-.163,0,snow,shine).add(new THREE.ConeGeometry(.046,.116,4),0,.319,0,blue,{sz:.4,...lit})
        .cap(.024,.176,0,-.162,0,gold,{rz:PI/2}).cap(.021,.103,0,-.246,0,violet).sph(.03,0,-.309,0,gold);
    }else if(id==='blossoms'){
      if(i%4)g.sph(.033,0,0,0,i%2?pink:snow,{sy:1.67,sz:.383,rz:a,...shine});
      else{
        for(let k=0;k<5;k++)g.sph(.032,.048*cos(k*tau/5),.048*sin(k*tau/5),0,pink,{sz:.32});
        g.sph(.026,0,0,.016,gold);
      }
    }else if(id==='snow'){
      if(i%4)g.sph(.022+i%3*.01,0,0,0,snow,{...shine,seg:6});
      else for(let k=0;k<3;k++)g.cap(.011,.15,0,0,0,i%8?blue:snow,{rz:k*PI/3,...lit});
    }else if(id==='leaves'){
      const c=['#e2562a','#f0a02e','#b8432a','#d9b13a'][i%4];
      g.sph(.052,0,0,0,c,{sy:1.7,sz:.24,rz:a,...shine}).cap(.007,.09,0,-.09,0,'#8a4a24',{rz:a});
    }else if(id==='fireflies'&&i%2===0)g.sph(.032,0,0,0,i%4?'#d8ff62':gold,{...lit,seg:7}).sph(.02,0,.025,.02,'#33263a',{seg:5});
    else if(id==='lanterns'&&i%4===0){
      const c=[pink,gold,'#ff6a4d'][i/4%3];
      g.sph(.105,0,.03,0,c,{sy:1.15,...lit}).cyl(.05,.05,.03,0,.13,0,'#5c2b39').cyl(.05,.05,.03,0,-.11,0,'#5c2b39').rod(.007,.1,0,-.17,0,gold);
    }else if(id==='glitch')g.box(.029+i%5*.036,.016+i%4*.012,.039,0,0,0,i%3?blue:pink,lit);
    else if(id==='treasure'&&i%2===0){
      g.rod(.072,.027,0,0,0,gold,{rx:PI/2,seg:13,...shine}).tor(.053,.009,0,0,.019,snow,shine);
    }else if(id==='treasure')g.add(new THREE.OctahedronGeometry(.053),0,0,0,[blue,violet,mint][i%3],lit);
    else if(id==='confetti')g.box(.072,.121,.019,0,0,0,[gold,blue,mint,pink,violet][i%5],{rz:a,...lit});
    else if(id==='spawn'&&i%2===0)g.flat(starShape(.054,4),.01,0,0,0,i%4?gold:snow,lit);
  }
  return g;
}

export type Reaction='panic'|'win'|'break'|'spawn';
const companions=new Set<Flair>();

/** Motion outside the walking rig. Kept below the network root so replication and visibility remain untouched. */
export class Flair {
  pivot=new THREE.Group();
  private aura?:THREE.Mesh;
  private spark?:THREE.Mesh;
  private party?:THREE.Mesh;
  private tears?:THREE.Mesh;
  private age=0;
  private still=0;
  private spawnAt=-10;
  private mood:Reaction='spawn';
  private when=-10;
  private danced=false;
  private fx:THREE.Mesh[]=[];
  constructor(private root:THREE.Group,private flat:boolean,private id:string,private pet:THREE.Mesh|null){
    root.add(this.pivot);
    if(id&&id!=='none')this.aura=this.effect(id);
    if(pet&&!flat)companions.add(this);
  }
  private effect(id:string){
    const obj=mesh(particles(id),this.flat);
    this.root.add(obj);this.fx.push(obj);return obj;
  }
  /** In first person, sparkles right in front of your eyes would fill the whole view. */
  crowd(on:boolean){const m=on?0:1;for(const q of this.fx)q.layers.mask=m;}
  react(event:Reaction){
    if(event==='break'&&!this.flat){
      for(const other of companions){
        if(other!==this && other.pet?.visible && other.root.parent===this.root.parent && this.root.position.distanceTo(other.root.position)<3.2)other.react('panic');
      }
    }
    if(event==='spawn'){this.spawnAt=this.age;this.spark??=this.effect('spawn');this.spark.visible=true;}
    if(event!==this.mood||this.age-this.when>1.42){this.mood=event;this.when=this.age;}
  }
  tick(dt:number,t:number,speed:number,ghost:boolean){
    this.age+=dt;
    this.still=speed>.09?0:this.still+dt;
    const p=this.pivot;
    if(this.danced||this.spark?.visible){
      p.rotation.set(0,0,0);p.position.set(0,0,0);p.scale.setScalar(1);this.danced=false;
      if(this.party)this.party.visible=false;
      if(this.tears)this.tears.visible=false;
    }
    if(this.spark&&this.spark.visible){
      const u=clamp((this.age-this.spawnAt)/.864);
      this.spark.visible=u<1;
      if(u<1){
        this.spark.rotation.y=u*tau;this.spark.position.y=.218+u*1.31;
        this.spark.scale.setScalar(.01+1.163*sin(PI*u));
        p.position.y=.58*(1-u)**3;p.scale.set(1+.15*sin(u*tau),1-.22*sin(u*tau),1+.15*sin(u*tau));
      }
    }
    const a=this.aura;
    if(a){
      a.visible=!ghost;
      const belt=this.id==='parcels',arc=this.id==='galaxy'||this.id==='dragon',glitch=this.id==='glitch',storm=this.id==='lightning';
      a.rotation.set(arc?.293*sin(2*t):.021,glitch?Math.floor(t*7)*.319:t*(storm?3.49:1.94),arc?.24:0);
      if(belt)a.rotation.set(0,t*.9,.07);
      a.position.y=belt?.62+.02*sin(2*t):(this.id==='swords'?.846:.661)+.108*sin(3*t)+(glitch?.139*sin(Math.floor(t*9)):0);
      a.scale.y=storm?.62+.419*Math.abs(sin(t*10)):1;
    }
  }
  animatePet(x:number,z:number,stage=false,a=0){
    const m=this.pet;if(!m)return;
    const t=this.age,e=t-this.when,mode=e<1.53?this.mood:null;
    if(stage)m.rotation.y=0;
    else if(this.still<.18||e<1.6||this.still>4.5)m.rotation.y=PI/2-a;
    m.rotation.x=m.rotation.z=0;m.scale.setScalar(1);
    if(mode==='panic'){m.rotation.z=.34*sin(23*t);m.position.y+=.226*Math.abs(sin(13*t));}
    else if(mode==='break'){m.rotation.x=-1.32*clamp(e*3);m.position.y+=.139*clamp(e*3);}
    else if(mode==='win'||mode==='spawn'){
      m.rotation.y=(stage?0:PI/2-a)+tau*clamp(e);m.position.y+=.53*Math.abs(sin(PI*e*2))*(1-e/1.53);
    }else if(this.still>5.2){
      m.rotation.z=-1.11;m.position.y=.124;m.scale.y=.87+.066*sin(t*2);
    }else if(this.still===0&&t%10>6&&!stage){
      m.scale.setScalar(.58);m.position.set(x+.366*sin(a),.921,z-.366*cos(a));m.rotation.y=PI/2-a;
    }else if(!stage&&this.still>.4&&t%7<3){
      for(const other of companions){
        if(other===this||!other.pet?.visible||other.root.parent!==this.root.parent)continue;
        const q=other.root.position;
        if(Math.hypot(q.x-x,q.z-z)>2.34)continue;
        const a=t*4+this.root.id;
        m.position.set((x+q.x)/2+.57*cos(a),.085*Math.abs(sin(2*a)),(z+q.z)/2+.57*sin(a));
        m.rotation.y=-a;break;
      }
    }
  }
  dance(index:number,t:number,b:Record<BoneName,THREE.Bone>){
    if(t<0||t>=3)return;
    this.danced=true;
    const p=this.pivot,k=clamp(Math.min(t,3-t)*5),a=t*tau,beat=sin(a*2),u=clamp((t-.232)/1.21);
    const arms=(r:number)=>{b.armL.rotation.z=r*k;b.armR.rotation.z=-r*k;};
    switch(index){
      case 0:
        arms(1.713);p.rotation.x=-tau*(u*u*(3-2*u));p.position.y=.71*(1-cos(p.rotation.x))+3.68*u*(1-u);
        b.shinL.rotation.x=b.shinR.rotation.x=1.66*sin(u*PI);break;
      case 1:
        p.rotation.set(0,a*1.432*k,1.385*k,'YXZ');p.position.y=.399*k;
        b.legL.rotation.z=(.52+.36*beat)*k;b.legR.rotation.z=(-.54+.36*beat)*k;arms(1.192);break;
      case 2:
        p.position.z=-.36*k*sin(a*.5);p.rotation.y=.74*k;
        b.legL.rotation.x=.413*beat*k;b.legR.rotation.x=-.413*beat*k;
        b.shinL.rotation.x=Math.max(0,-beat)*.807*k;b.shinR.rotation.x=Math.max(0,beat)*.807*k;arms(.65);break;
      case 3:
        b.head.rotation.z=Math.round(2*sin(18*t))*.282*k;
        b.foreL.rotation.x=-1.5*k;p.rotation.z=.19*Math.sign(beat)*k;arms(1+.68*Math.sign(sin(23*t)));break;
      case 4:{
        const f=clamp(Math.min(t*1.65,(3-t)*2));p.rotation.x=-1.56*f;p.position.y=.28*f;arms(.79);
        b.lidL.rotation.x=b.lidR.rotation.x=1.42*f;break;
      }
      case 5:{
        arms(2.44);p.position.y=.273*Math.abs(beat)*k;
        const c=this.party??=this.effect('confetti');c.visible=true;c.rotation.y=t*4;
        c.position.y=.61+1.185*sin(t%1*PI);c.scale.setScalar((.564+t%1*.748)*k);break;
      }
      case 6:{
        arms(.449);b.head.rotation.x=.329*k;b.body.rotation.z=.092*sin(a*4)*k;
        if(!this.tears){
          const g=new Geo();for(const s of sides)for(let j=0;j<4;j++)g.sph(.029,s*(.131+j*.019),-.096*j,0,blue,{sy:1.65,...lit});
          this.tears=mesh(g,this.flat);this.root.add(this.tears);this.fx.push(this.tears);
        }
        this.tears.visible=true;this.tears.position.set(.037*beat,1.064-.104*(t*7%1),.344);this.tears.scale.setScalar(k);break;
      }
      case 7:
        p.position.x=.259*sin(a)*k;p.position.y=.139*Math.abs(beat)*k;p.rotation.z=.172*sin(a)*k;
        b.armL.rotation.z=(1.7+beat)*k;b.armR.rotation.z=(-1.7+beat)*k;
        b.legL.rotation.z=.46*Math.max(0,sin(a))*k;b.legR.rotation.z=.46*Math.min(0,sin(a))*k;break;
    }
  }
  dispose(){companions.delete(this);for(const q of this.fx)q.geometry.dispose();}
}
