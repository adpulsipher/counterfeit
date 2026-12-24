import { featured, type FeaturedId } from '../data/series';
import * as THREE from 'three';
import { Geo, starShape } from './geo';
import type { Part, Motion } from './collection';

const {sin,cos,PI}=Math, tau=2*PI, sides=[-1,1];
const gold='#ffc137', cyan='#5cffff', pink='#ff56be', violet='#9348ff', ink='#221934', white='#fff8dd';
const glow={gloss:.95,glow:.74}, shine={gloss:.94,glow:.17};
const arc=(r:number,t:number,a:number)=>new THREE.TorusGeometry(r,t,6,24,a);
const stone=(r:number)=>new THREE.OctahedronGeometry(r);
const clamp=(u:number)=>Math.min(1,Math.max(0,u));
const burst=(t:number)=>sin(PI*clamp(t));

// The particle clusters stay on the toy's skeleton so shadows, ghosts and previews share one pose.
function sparkRing(n:number,r:number,colors:string[]){
  const g=new Geo();
  for(let j=0;j<n;j++){
    const a=j*tau/n;
    g.add(stone(.031+j%3*.012),r*sin(a),r*cos(a),.067*sin(3*a),colors[j%colors.length],{rz:-a,sy:1.74,...glow});
  }
  return g;
}

export function voyagerMotion(id:string,part:Part,hat:boolean):Motion|undefined {
  const motion = signature(id,part,hat);
  if(!motion) return;
  const {series,colors} = featured[id as FeaturedId];
  const sparks=part(sparkRing(19,.882,series==='Pirate'?[gold,white,colors[0]]:[cyan,pink,white]),0,1.194,-.342);
  return (t,w,v,wave)=>{
    motion(t,w,v,wave);
    sparks.visible=wave>.01;
    if (sparks.visible) {
      sparks.scale.setScalar(.45+.675*wave);
      sparks.rotation.set(.218*cos(t*5),.117*sin(t*4),t*2.7);
      sparks.position.y=1.03+.206*wave;
    }
  };
}

function signature(id:string,part:Part,hat:boolean):Motion|undefined {
  switch(id){
    case 'macaw': {
      const wings=sides.map(s=>{
        const g=new Geo();
        for(let i=0;i<7;i++){
          const a=s*(.5+i*.217),len=.79-i*.049;
          const feather=(d:number,r:number,z:number,c:string)=>g.sph(r,d*sin(a),d*cos(a),z,c,{rz:-a,sy:len*.41/r,sz:.49,...shine});
          feather(.54*len,.092,-i*.014,i<3?'#196ff3':'#17cefb');
          feather(.351*len,.076,.056-i*.014,gold);
          feather(.19*len,.073,.105-i*.014,'#ff303c');
        }
        g.sph(.107,.172*s,.139,.124,'#fc3330',shine);
        return part(g,.232*s,1.119,-.173);
      });
      return (t,w,v)=>wings.forEach((m,i)=>{
        const s=2*i-1,beat=sin(t*4.6)*(1-v)+sin(w)*v;
        m.rotation.set(.22*beat,s*(.46+.432*beat),s*(.32*beat+.192*sin(t*2)));
        m.scale.y=.89+.12*beat+.15*v;
      });
    }
    case 'cannon': {
      const barrels=sides.map(s=>{
        const g=new Geo().rod(.141,.383,0,.123,0,ink,{seg:16,gloss:.94})
          .tor(.139,.031,0,.308,0,gold,{rx:PI/2,...shine})
          .tor(.141,.018,0,.05,0,'#db6737',{rx:PI/2})
          .sph(.154,0,-.066,0,'#3b3b54').sph(.103,0,.315,0,'#0b0921',{sy:.05});
        const gun=part(g,s*.509,1.163,-.047);
        const pop=part(sparkRing(11,.184,[pink,cyan,gold,white]),0,0,0);
        const flash=part(new Geo().flat(starShape(.147,8,.46),.025,0,0,0,'#ffda3c',glow),0,0,0);
        return {s,gun,pop,flash};
      });
      return (t,w,v)=>barrels.forEach(({s,gun,pop,flash},i)=>{
        const u=(t*.56+i*.5)%1, fire=clamp(u*3.1),kick=burst(u*9);
        gun.rotation.set(.71+.124*sin(t*3)+v*.105*cos(w)-.29*kick,0,-s*.477);
        gun.position.y=1.177-.098*kick;
        flash.position.set(0,.345,0).applyEuler(gun.rotation).add(gun.position);
        flash.scale.setScalar(.001+kick);
        pop.position.set(0,.349+.57*fire,0).applyEuler(gun.rotation).add(gun.position);
        pop.position.y-=.421*fire*fire;
        pop.rotation.set(fire*2,0,fire*4);
        pop.scale.setScalar(.001+1.23*sin(PI*fire));
      });
    }
    case 'loot': {
      const g=new Geo().box(1.021,.18,.73,0,0,.365,'#aa4023').box(1.041,.055,.75,0,0,.365,gold,shine);
      for(const s of sides)g.box(.094,.202,.741,.389*s,0,.365,gold,shine);
      g.box(.172,.143,.066,0,-.055,.75,gold,shine).sph(.04,0,.015,.79,ink,{sz:.3});
      const lid=hat?null:part(g,0,.601,-.367,'head');
      const coins=Array.from({length:5},(_,i)=>part(new Geo()
        .rod(.066,.029,0,0,0,gold,{rx:PI/2,seg:14,...shine})
        .tor(.05,.008,0,0,.017,'#fff391',glow)
        .flat(starShape(.029,4),.005,0,0,.016,white,glow),0,0,0,'head'));
      return (t,w,v)=>{
        const u=(t*.593)%1;
        if(lid)lid.rotation.x=-.07-.79*burst(u*1.28)-.081*Math.abs(sin(w))*v;
        coins.forEach((m,i)=>{
          const p=clamp((u-.092-i*.039)*1.58);
          m.position.set((i-2)*(.132+.303*p),.606+4*p*(1-p)*(.46+i%2*.087)-.46*p*p,.408+p*.184);
          m.rotation.set(6*p+i*.3,1.29*sin(6*p+i),4*p);
          m.scale.setScalar(.001+clamp(6*burst(p)));
        });
      };
    }
    case 'specter': {
      const souls=sides.map(s=>{
        const g=new Geo().sph(.105,0,0,0,'#3fffbe',glow).add(new THREE.ConeGeometry(.093,.221,10),0,.131,0,'#8ffff1',{rz:s*.298,...glow});
        for(const x of sides)g.sph(.025,.04*x,0,.095,ink,{sy:1.55});
        for(let i=1;i<=5;i++)g.sph(.061-i*.008,.133*s*sin(i*.69),-i*.068,-.046*i,cyan,{sy:1.28,...glow});
        return part(g,s*.7,1.26,0);
      });
      return (t,w,v)=>souls.forEach((m,i)=>{
        const a=t*3.22+i*PI;
        m.position.set(.724*cos(a),1.252+.315*sin(2*a+i*PI)+v*.069*cos(w),.527*sin(a));
        m.rotation.set(.179*cos(a),.54*cos(a),.41*sin(a));
      });
    }
    case 'pincer': {
      const claws=sides.map(s=>{
        const g=new Geo().sph(.164,0,-.056,0,'#fd381e',{sy:1.11,gloss:.92})
          .sph(.093,s*.092,.084,0,'#ff4726',{sy:1.69,rz:s*.16,gloss:.95})
          .add(new THREE.ConeGeometry(.073,.18,10),s*.048,.257,0,'#ff8a41',{rz:s*.523});
        const palm=part(g,s*.635,1.069,.122);
        const thumb=part(new Geo().sph(.063,0,.087,0,'#ff5b28',{sy:1.87,gloss:.93})
          .add(new THREE.ConeGeometry(.052,.14,9),s*.026,.214,0,'#ffb241',{rz:-s*.44}),0,0,0);
        return {s,palm,thumb};
      });
      return (t,w,v)=>claws.forEach(({s,palm,thumb},i)=>{
        const a=t*4+i*PI, snap=Math.pow(Math.max(0,cos(a*2)),3);
        palm.position.y=1.069+.143*sin(a)+.085*v*cos(w);
        palm.rotation.z=s*(.322+.237*sin(a)-.139*snap);
        thumb.position.set(-s*.092,0,.016).applyEuler(palm.rotation).add(palm.position);
        thumb.rotation.z=palm.rotation.z+s*(.69-.946*snap);
      });
    }
    case 'tusk': {
      const g=new Geo().tor(.597,.048,0,0,0,'#a54c20',{seg:40}).tor(.602,.016,0,0,.047,gold,shine);
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        g.cap(.032,.721,.379*sin(a),.379*cos(a),0,'#ad5428',{rz:-a});
        g.sph(.052,.733*sin(a),.733*cos(a),0,gold,shine);
      }
      g.tor(.148,.035,0,0,0,gold,shine);
      const helm=part(g,0,1.153,-.402);
      const spray=part(sparkRing(15,.789,[cyan,white]),0,1.142,-.392);
      return (t,w,v)=>{
        helm.rotation.z=t*1.96-.711*sin(t*2.48)+.109*v*sin(w);
        spray.rotation.z=-helm.rotation.z*.63;
        spray.scale.setScalar(.786+.226*Math.abs(sin(t*1.24)));
      };
    }
    case 'pulsar': {
      const packs=sides.map(s=>{
        const g=new Geo().rod(.119,.354,0,0,0,'#e9f3ff',{seg:12})
          .sph(.122,0,.187,0,pink,{sy:1.38,gloss:.97})
          .tor(.112,.035,0,-.177,0,ink,{rx:PI/2}).tor(.119,.023,0,.107,0,pink,{rx:PI/2});
        const pack=part(g,s*.52,1.149,-.191);
        const flame=part(new Geo().add(new THREE.ConeGeometry(.101,.492,10),0,-.246,0,cyan,{rz:PI,...glow})
          .add(new THREE.ConeGeometry(.069,.317,10),0,-.16,.054,white,{rz:PI,...glow})
          .sph(.031,0,-.566,0,pink,glow),0,0,0);
        return {s,pack,flame};
      });
      return (t,w,v)=>packs.forEach(({s,pack,flame})=>{
        pack.rotation.z=s*(.452+.184*sin(t*3)+.169*v);
        flame.position.set(0,-.207,0).applyEuler(pack.rotation).add(pack.position);
        flame.rotation.z=pack.rotation.z+.093*sin(t*16);
        flame.scale.y=.63+.193*sin(t*19+s)+.55*v+.139*cos(w)*v;
      });
    }
    case 'orbit': {
      const ring=new Geo().tor(.676,.038,0,0,0,gold,{seg:48,...shine}).tor(.761,.01,0,0,0,white,{seg:54,...glow});
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        ring.sph(i%4?.029:.082,.729*cos(a),.729*sin(a),0,[cyan,pink,white][i%3],shine);
      }
      const halo=part(ring,0,.427,0,'head');
      const moon=part(new Geo().sph(.12,0,0,0,'#bddfff').sph(.038,.031,.047,.092,'#687ba7')
        .sph(.026,-.056,-.029,.092,'#687ba7').tor(.159,.013,0,0,0,pink,{rx:1.2,...glow}),0,0,0);
      return (t,w,v)=>{
        halo.rotation.set(1.174+.102*cos(t*2),.48*sin(t*1.75),t*2.95);
        moon.position.set(.694*sin(t*3.7),.937+.233*cos(t*3.7)+.067*v*cos(w),.563*cos(t*3.7));
        moon.rotation.z=t*2;
      };
    }
    case 'cosmo': {
      const dish=new Geo().sph(.477,0,0,0,'#8b81cd',{sy:.216,gloss:1})
        .sph(.256,0,.072,0,'#41ffaa',{sy:.78,...shine}).tor(.451,.024,0,0,0,cyan,{rx:PI/2,...glow});
      for(let i=0;i<10;i++){
        const a=tau*i/10;
        dish.sph(.041,.398*sin(a),.051,.398*cos(a),i%2?pink:gold,glow);
      }
      const saucer=part(dish,0,.82,0,'head');
      const beam=part(new Geo().tor(.235,.012,0,0,0,cyan,{rx:PI/2,...glow})
        .tor(.144,.013,0,.086,0,white,{rx:PI/2,...glow}),0,.75,0,'head');
      return (t,w,v)=>{
        const a=t*2.2;
        saucer.position.set(.201*sin(a),.938+.084*cos(2*a)+.044*v*sin(w),.111*cos(a));
        saucer.rotation.set(.125*cos(a),t*5.37,.246*sin(a),'ZXY');
        beam.position.copy(saucer.position);beam.position.y-=.216;
        beam.scale.setScalar(.67+.284*sin(t*8));
        if(hat){saucer.position.x+=.466;beam.position.x+=.466;}
      };
    }
    case 'eclipse': {
      const g=new Geo().tor(.669,.047,0,0,0,'#ff6838',{seg:54,...glow})
        .tor(.717,.011,0,0,0,gold,{seg:54,...glow});
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        g.add(stone(.066),.764*sin(a),.764*cos(a),0,i%2?gold:violet,{rz:-a,sy:i%2?1.5:2.13,...shine});
      }
      const corona=part(g,0,1.499,-.409);
      const rifts=sides.map(s=>part(new Geo().add(arc(.62,.029,PI*.8),0,0,0,cyan,glow)
        .add(stone(.097),.62,0,0,white,glow),0,1.422,-.333));
      return (t,w,v)=>{
        const pulse=Math.pow((1+sin(t*2.281))/2,4);
        corona.rotation.z=t*.76+.48*pulse;
        corona.scale.setScalar(.856+.196*pulse+.042*v*cos(w));
        rifts.forEach((m,i)=>m.rotation.set(.59*sin(t*2+i*PI),.48*cos(t*2+i*PI),-t*3.16+i*PI));
      };
    }
    case 'rocket': {
      const fins=sides.map(s=>{
        const g=new Geo().add(new THREE.ConeGeometry(.163,.746,4),0,.33,0,'#ed313d',{sz:.44})
          .sph(.063,0,.531,0,white,{sy:3.211,gloss:.96})
          .sph(.054,0,.737,0,cyan,glow);
        return part(g,.281*s,1.047,-.19);
      });
      const streaks=part(sparkRing(13,.699,[pink,white,cyan]),0,1,-.25);
      return (t,w,v)=>{
        const deploy=clamp(.49+.517*sin(t*2.88)+.411*v);
        fins.forEach((m,i)=>{
          m.rotation.z=(1-i*2)*(2.611-1.613*deploy);
          m.rotation.x=.309*sin(t*4+i*PI);
        });
        streaks.rotation.z=t*3.31;
        streaks.scale.setScalar(.56+.5*deploy);
        streaks.position.y=.997+.097*v*sin(w);
      };
    }
    case 'nebula': {
      const ribbons=sides.flatMap(s=>[0,1].map(j=>{
        const g=new Geo();
        for(let k=0;k<7;k++)g.sph(.057-.004*k,.071*sin(k*1.03),-.111*k,0,k%2?cyan:'#f887ff',{sy:1.48,...shine});
        g.flat(starShape(.067,4),.013,-.01,-.777,0,white,glow);
        return {s,j,m:part(g,s*(.408+.084*j),1.747,-.196-.15*j)};
      }));
      const stars=part(sparkRing(11,.639,[cyan,pink,white]),0,1.137,0);
      return (t,w,v)=>{
        ribbons.forEach(({s,j,m})=>{
          const a=t*3.47+j*1.74+s;
          m.rotation.set(.238*cos(a),a,s*(.297+.29*j+.246*sin(a)));
          m.scale.y=.876+.179*cos(a)+.11*v*sin(w);
        });
        stars.rotation.set(1.16,.28*cos(t*2),-t*2.35);
        stars.position.y=1.07+.201*sin(2.66*t);
      };
    }
  }
}
