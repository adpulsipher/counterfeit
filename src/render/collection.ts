import * as THREE from 'three';
import { Geo, starShape } from './geo';

export type Part = (g:Geo,x:number,y:number,z:number,bone?:'body'|'head')=>THREE.Mesh;
export type Motion = (time:number,walk:number,speed:number,wave:number)=>void;
const {sin,cos,PI}=Math, gold='#ffb528', cyan='#55faff', pink='#ff558f', ink='#271836';
const shine={gloss:.95,glow:.23}, glow={glow:.83,gloss:.85};
const curve=(pts:number[][],r:number)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>new THREE.Vector3(x,y,z))),20,r,8);
const sides=[-1,1];

export function collectionMotion(id:string,part:Part):Motion|undefined {
  switch(id) {
    case 'coral': {
      const fans=sides.map(s=>{
        const g=new Geo();
        for(const i of [-1,0,1]){
          const a=i*.79;
          g.at(0,0,0);
          g.cap(.05,.277,s*.156*cos(a),.156*sin(a),0,pink,{rz:s*(a-PI/2),gloss:.96});
          for(const j of [-1,1])g.sph(.041,s*(.194*cos(a)-j*.05*sin(a)),.194*sin(a)+j*.05*cos(a),0,'#ff80bd',{sy:1.55,rz:s*(a-.44*j)});
          g.sph(.052,s*.309*cos(a),.309*sin(a),0,cyan,glow);
        }
        return part(g,.417*s,.371,-.052,'head');
      });
      return (t,w,v)=>fans.forEach((m,i)=>{
        m.rotation.z=(2*i-1)*(.143*sin(t*3)+.14*v*cos(w));
        m.rotation.y=(2*i-1)*(.28+.24*sin(t*4));
      });
    }
    case 'pixel': {
      const stick=part(new Geo().rod(.033,.222,0,.108,0,cyan,shine).sph(.104,0,.246,0,pink,shine),0,.674,0,'head');
      const meter=new Geo();
      for(const s of sides)for(let i=0;i<4;i++)meter.box(.053,.048,.096,s*(.116+.075*i),0,0,i%2?cyan:gold,glow);
      const lights=part(meter,0,.707,0,'head');
      return t=>{
        stick.rotation.z=Math.tanh(3*sin(t*3.1))*.55;
        lights.scale.y=1.1+1.35*Math.abs(sin(t*5));
      };
    }
    case 'frost': {
      const g=new Geo();
      for(let i=0;i<7;i++){
        const a=2*PI*i/7;
        g.at(.641*cos(a),.181*sin(a*2),.556*sin(a),-a+PI/2);
        g.flat(starShape(.086,6,.34),.014,0,0,0,'#a0ebff',glow);
        g.sph(.031,0,0,.025,'#fff',glow);
      }
      const snow=part(g,0,1,0);
      return t=>{snow.rotation.y=t*1.39;snow.position.y=1.026+.146*sin(2.2*t);};
    }
    case 'scarab': {
      const wings=sides.map(s=>{
        const g=new Geo();
        for(let i=0;i<4;i++){
          const a=.67+i*.316,x=.358*s*sin(a),y=.358*cos(a);
          g.sph(.101,x,y,0,i%2?'#14bdc4':'#104e95',{sy:4.25,sz:.58,rz:-s*a,gloss:1});
          g.sph(.02,x,y,.057,gold,{sy:18,rz:-s*a,...shine});
        }
        g.tor(.095,.024,s*.389,.18,.031,gold,shine);
        g.sph(.076,s*.389,.18,.051,cyan,glow);
        return part(g,.22*s,1.018,-.203);
      });
      return (t,w,v)=>wings.forEach((m,i)=>{
        const s=2*i-1;
        m.rotation.y=s*(.46+.37*sin(t*2.4)+v*.21*sin(w*2));
        m.rotation.z=s*(.31*sin(t*2.4)+.29*v);
      });
    }
    case 'sprout': {
      const bugs=sides.map(s=>part(new Geo().sph(.065,0,0,0,'#ffdf39',glow)
        .sph(.045,0,.043,.023,ink).sph(.037,-.047,.071,0,'#a1ffff',{sy:1.62,rz:.68,...glow})
        .sph(.037,.047,.071,0,'#a1ffff',{sy:1.62,rz:-.68,...glow}),s*.62,1.6,0));
      return t=>bugs.forEach((m,i)=>{
        const u=t*2.41+3*i;
        m.position.set((2*i-1)*(.635+.084*sin(u)),1.582+.256*sin(u*1.48),.18+.206*cos(u));
        m.rotation.z=.31*sin(u*2);
      });
    }
    case 'kraken': {
      const arms=sides.map(s=>{
        const pts=[[0,0,0],[s*.084,-.205,.041],[s*.276,-.251,.103],[s*.357,-.114,.074],[s*.263,-.052,.032]];
        const g=new Geo().add(curve(pts,.071),0,0,0,'#8f47d2',shine);
        for(const [x,y,z] of pts.slice(1))g.tor(.033,.012,x,y,z+.068,'#ff94cb',shine);
        return part(g,s*.184,.235,.286,'head');
      });
      return (t,w,v)=>arms.forEach((m,i)=>{
        m.rotation.z=(i*2-1)*(.19+.29*sin(t*3+i)+.18*v*cos(w));
        m.rotation.x=-.29+.21*sin(t*4+i);
      });
    }
    case 'lucky': {
      const bell=part(new Geo().sph(.102,0,-.091,0,gold,shine).tor(.1,.015,0,-.083,0,'#ffde70',{rx:PI/2})
        .sph(.022,0,-.125,.094,ink),0,1.161,.344);
      const coin=part(new Geo().tor(.116,.028,0,0,0,gold,shine)
        .rod(.107,.044,0,0,0,'#ff8d16',{rx:PI/2,seg:26})
        .flat(starShape(.079,4),.023,0,0,.022,'#fff3a6',glow)
        .flat(starShape(.079,4),.023,0,0,-.045,'#fff3a6',glow),.653,1.37,.181);
      return (t,w,v)=>{
        coin.rotation.y=3.74*t;coin.position.y=1.432+.136*sin(t*3.2);
        bell.rotation.z=.4*sin(t*3)+v*.6*sin(w);
      };
    }
    case 'volt': {
      const coils=sides.map(s=>{
        const pts=Array.from({length:26},(_,i)=>{
          const a=i*.257,r=.291-i*.008;
          return [s*r*sin(a),r*cos(a),i*.013];
        });
        const g=new Geo().add(curve(pts,.068),0,0,0,'#9e7dff',shine);
        pts.forEach(([x,y,z],i)=>{if(i%4===0)g.sph(.073,x,y,z,i===24?gold:cyan,glow)});
        return part(g,s*.488,.516,-.187,'head');
      });
      return t=>coils.forEach((m,i)=>{m.rotation.z=(2*i-1)*(.22*sin(t*2.5));m.scale.setScalar(.967+.045*sin(6*t));});
    }
    case 'buzz': {
      const wings=sides.map(s=>part(new Geo().sph(.132,.236*s,.192,0,'#b5faff',{sy:2.76,sz:.24,rz:-s*.876,...shine})
        .sph(.101,.251*s,-.036,0,'#78cdff',{sy:2.57,sz:.29,rz:s*1.45,...shine})
        .cap(.016,.458,.239*s,.183,.036,'#fff',{rz:-s*.876,glow:.67}),s*.267,1.145,-.19));
      const rotor=part(new Geo().rod(.023,.178,0,-.066,0,ink)
        .sph(.056,0,0,0,pink).sph(.044,.154,0,0,gold,{sx:3.42,sy:.56})
        .sph(.044,-.154,0,0,gold,{sx:3.42,sy:.56}),0,.976,0,'head');
      return (t,w,v)=>{
        rotor.rotation.y=8*t+v*1.7*sin(w);
        wings.forEach((m,i)=>m.rotation.y=(2*i-1)*(.61+.54*sin(t*18)));
      };
    }
    case 'cactus': {
      const g=new Geo();
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        g.sph(.045,.068*sin(a),.068*cos(a),0,pink,{sy:1.64,rz:-a,sz:.55,...shine});
      }
      g.sph(.059,0,0,.021,gold,shine);
      const flower=part(g,-.333,.786,.231,'head');
      const rope=new Geo().tor(.284,.018,0,0,0,'#ffcf69',{seg:36})
        .tor(.258,.014,.019,-.013,0,'#bf7528',{seg:36})
        .cap(.02,.35,-.182,-.299,0,gold,{rz:-.61});
      const lasso=part(rope,.612,1.086,-.172);
      return t=>{
        flower.rotation.z=.54*sin(2.6*t);
        lasso.rotation.set(.19*sin(t*3),.48*sin(t*2.3),.28+.28*cos(t*3));
        lasso.position.y=1.116+.093*sin(t*3);
      };
    }
  }
}
