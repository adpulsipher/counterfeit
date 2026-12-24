import * as THREE from 'three';
import { Geo, gearShape, starShape } from './geo';
import type { Part, Motion } from './collection';

const gold='#ffbf36', aqua='#66ffdf', silver='#e4f5ff', dark='#272039';
const shine={gloss:.95,glow:.21}, lit={gloss:.8,glow:.68}, sides=[-1,1];
const {sin,cos,PI}=Math;

function blossom(g:Geo,x:number,y:number,z:number,color:string,size:number){
  for(let i=0;i<5;i++){
    const a=i*2*PI/5;
    g.sph(size*.37,x+size*.56*sin(a),y+size*.56*cos(a),z,color,{rz:-a,sy:1.44,sz:.52,...shine});
  }
  g.sph(size*.32,x,y,z+.024,gold,shine);
}

export function seriesMotion(id:string,part:Part,hat:boolean):Motion|undefined {
  switch(id){
    case 'shade': {
      const stars=sides.map(s=>part(new Geo().flat(starShape(.164,4,.38),.017,0,0,0,silver,shine)
        .tor(.049,.014,0,0,.031,aqua,lit).sph(.033,0,0,.03,dark),s*.65,1.24,.116));
      return t=>stars.forEach((m,i)=>{
        m.rotation.z=(i?1:-1)*t*4.6;
        m.position.y=1.283+.142*sin(t*3+i*PI);
        m.position.z=.11+.134*cos(t*3+i*PI);
      });
    }
    case 'sakura': {
      const fans=sides.map(s=>{
        const g=new Geo();
        for(let i=0;i<6;i++){
          const a=(.35+i*.253)*s;
          g.sph(.096,.341*sin(a),.341*cos(a),0,i%2?'#ff85bb':'#fff1e1',{rz:-a,sy:3.87,sz:.43,gloss:.7});
          g.cap(.012,.64,.336*sin(a),.336*cos(a),.049,gold,{rz:-a});
        }
        blossom(g,.243*s,.163,.074,'#ed3279',.108);
        return part(g,.241*s,1.036,-.179);
      });
      return (t,w,v)=>fans.forEach((m,i)=>{
        const s=i?1:-1;
        m.rotation.set(.1,s*(.16+.175*cos(t*2.66)),s*(.084+.24*sin(t*2.66)+.19*v*cos(w)));
      });
    }
    case 'kappa': {
      const g=new Geo();
      for(let i=0;i<9;i++){
        const a=i*2*PI/9;
        g.at(.66*sin(a),.13*sin(2*a),.514*cos(a),a);
        g.sph(.063,0,0,0,'#44dfff',{sx:1.48,sy:.7,...lit});
        g.sph(.021,-.016,.018,.048,silver,lit);
      }
      const wave=part(g,0,.982,0);
      return t=>{wave.rotation.set(.12*sin(2*t),t*2.1,.21,'ZXY');wave.position.y=.977+.126*cos(t*2);};
    }
    case 'kitsune': {
      const tails=[-2,-1,0,1,2].map(i=>{
        const g=new Geo().sph(.15,0,.38,0,'#ed4817',{sy:2.88,sz:.79,gloss:.85})
          .sph(.121,0,.639,0,'#ff9c19',{sy:1.82,sz:.8,...shine})
          .add(new THREE.ConeGeometry(.106,.282,12),0,.815,0,'#fff5a2',lit);
        return part(g,i*.121,.872,-.318-Math.abs(i)*.018);
      });
      return (t,w,v)=>tails.forEach((m,i)=>{
        m.rotation.set(-.14+.147*sin(t*3+i),.09*sin(t*2+i),(.438+v*.046)*(2-i)+.128*sin(t*2.89+i)+.07*v*cos(w));
      });
    }
    case 'oni': {
      const flames=sides.map(s=>part(new Geo().sph(.102,0,0,0,'#4daaff',{sy:1.24,...lit})
        .add(new THREE.ConeGeometry(.093,.241,9),0,.156,0,aqua,{rz:-s*.23,...lit})
        .sph(.056,0,-.013,.075,'#ebffff',{sy:1.6,...lit}),s*.688,1.13,.124));
      return t=>flames.forEach((m,i)=>{
        m.position.y=1.198+.121*sin(3*t+i*2);
        m.rotation.z=.233*sin(4*t+i);
        m.scale.y=.91+.17*cos(8*t+i);
      });
    }
    case 'tanuki': {
      const pin=new Geo().rod(.021,.516,0,-.232,0,gold);
      part(pin,.609,1.438,.03);
      const wheel=new Geo();
      for(let i=0;i<4;i++){
        const a=i*PI/2;
        wheel.add(new THREE.ConeGeometry(.09,.215,3),.105*sin(a),.105*cos(a),0,i%2?aqua:'#37a18e',{rz:PI-a+.22,sz:.46,...shine});
      }
      wheel.sph(.054,0,0,.037,gold,shine);
      const fan=part(wheel,.609,1.438,.044);
      return t=>{fan.rotation.z=t*5+1.2*sin(2.3*t);};
    }
    case 'bison': {
      const g=new Geo().flat(starShape(.14,6,.53),.024,0,0,0,gold,shine).tor(.058,.012,0,0,.041,'#fff197',shine);
      for(let i=0;i<6;i++)g.sph(.021,.137*sin(i*PI/3),.137*cos(i*PI/3),.01,gold);
      const badge=part(g,.156,.978,.316);
      const flash=part(new Geo().flat(starShape(.045,4,.22),.012,0,0,0,'#fffde2',lit),.215,1.041,.38);
      return (t,w,v)=>{
        badge.rotation.z=.153*sin(2*t)+.106*v*sin(w);
        flash.rotation.z=t*3;
        flash.scale.setScalar(.015+Math.pow(Math.max(0,sin(t*2.63)),9));
      };
    }
    case 'bandit': {
      const bag=new Geo().sph(.183,0,-.131,0,'#d09a50',{sy:1.1})
        .tor(.073,.018,0,.043,0,'#783e19',{rx:PI/2}).cap(.062,.099,0,.073,0,'#ce9750');
      bag.flat(starShape(.087),.021,0,-.133,.171,gold,shine);
      const sack=part(bag,-.613,.801,.096);
      const loot=part(new Geo().rod(.081,.031,0,0,0,gold,{rx:PI/2,seg:16,...shine})
        .tor(.061,.009,0,0,.02,'#fff7a7',lit),-.648,1.136,.157);
      return (t,w,v)=>{
        sack.rotation.z=-.35+.133*sin(t*3)+.135*v*cos(w);
        loot.rotation.x=t*7;
        loot.position.y=.914+.405*Math.abs(sin(t*2.51));
      };
    }
    case 'belle': {
      const g=new Geo();
      blossom(g,0,0,0,'#ff6caa',.122);
      const flower=part(g,-.22,hat?.514:.742,.302,'head');
      const parasol=new Geo().rod(.018,.827,0,-.374,0,gold)
        .sph(.319,0,0,0,'#e33283',{sy:.36,gloss:.72});
      for(let i=0;i<8;i++){
        const a=i*PI/4;
        parasol.sph(.071,.264*cos(a),-.033,.264*sin(a),i%2?'#ff8fbf':'#ffeed4',{sy:.55});
      }
      parasol.sph(.047,0,.121,0,gold);
      const umbrella=part(parasol,.737,1.618,-.084);
      return t=>{
        umbrella.rotation.set(.08,t*1.65,-.246+.108*sin(t*2.29),'ZXY');
        flower.rotation.z=.35*cos(t*2);
      };
    }
    case 'digger': {
      const g=new Geo().sph(.131,0,0,0,dark).tor(.122,.023,0,0,.083,gold,shine);
      const y=hat?.512:.671,z=hat?.395:.437;
      part(g,0,y,z,'head');
      const light=part(new Geo().sph(.105,0,0,0,'#fff6a4',{sz:.44,glow:1.13}),0,y,z+.103,'head');
      const pick=part(new Geo().cap(.028,.913,0,-.41,0,'#93412a')
        .sph(.072,0,0,0,silver,{sx:3.74,sy:.77,gloss:.95})
        .sph(.079,0,0,0,gold),-.603,1.437,-.118);
      return (t,w,v)=>{
        light.scale.setScalar(.868+.132*sin(t*4));
        pick.rotation.z=.181+.176*sin(t*2.76)+.105*v*sin(w);
      };
    }
    case 'boiler': {
      const wheels=sides.map(s=>part(new Geo().flat(gearShape(.194,10,.039,.051),.044,0,0,0,gold,shine)
        .tor(.109,.021,0,0,.055,'#d7352a').sph(.048,0,0,.055,silver),s*.428,.362,.097));
      const steam=hat?[]:[0,1,2].map(()=>part(new Geo().sph(.068,0,0,0,'#c9eaff',{glow:.34}),0,1,0,'head'));
      return (t,w,v)=>{
        wheels.forEach(m=>m.rotation.z=-t*2.11-.411*v*sin(w));
        steam.forEach((m,i)=>{
          const u=(t*.811+i/3)%1;
          m.position.set(.17*u*sin(t*3+i),.97+.294*u,-.32*u);
          m.scale.setScalar(1.25*sin(PI*u));
        });
      };
    }
    case 'phantom': {
      const horseshoe=new Geo().add(new THREE.TorusGeometry(.127,.026,8,22,PI*1.52),0,0,0,aqua,{rz:PI*.74,...lit});
      for(const s of sides)horseshoe.sph(.037,s*.089,.09,0,silver,shine);
      const charm=part(horseshoe,.664,1.223,.1);
      const plume=part(new Geo().sph(.109,0,.23,0,aqua,{sy:2.93,...lit})
        .sph(.082,.114,.239,0,'#aa75ff',{rz:-.343,sy:3.04,...lit}),-.171,.743,-.292);
      return t=>{
        charm.rotation.y=t*2.96;
        charm.position.y=1.258+.129*sin(t*3.26);
        plume.rotation.set(-.84+.193*cos(t*3),.18,1.233+.286*sin(t*3.11));
      };
    }
  }
}
