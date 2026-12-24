import * as THREE from 'three';
import type { Toy } from './toy';
import { Geo, gearShape, starShape } from './geo';
import { toyMat } from './materials';

const {sin,cos,PI}=Math, tau=PI*2, gold='#ffb932', red='#f33752', ice='#71eeff', dark='#241536', cream='#fff1bc', violet='#a96bff';
const lit={gloss:.95,glow:.6}, brass={gloss:.9}, both=[-1,1], spectrum=[gold,red,ice,violet,cream,'#5df797'];
const clamp=(x:number)=>Math.min(1,Math.max(0,x)), ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));
/** The full-screen stage, or a small patch of the map where a takedown plays. */
export interface Set3 { mode:string; scene:THREE.Object3D; toys:{t:Toy;x:number;z:number}[]; extra:THREE.Object3D[] }
const knot=()=>new Geo().tor(.164,.049,-.152,.133,0,gold,{rz:-.49,sy:.63,...brass})
  .tor(.164,.049,.152,.133,0,gold,{rz:.49,sy:.63,...brass}).sph(.098,0,.064,0,gold,brass);
const bits=(kind:string)=>{
  const g=new Geo();
  for(let i=0;i<20;i++){
    const a=i*2.4,x=cos(a)*(.6+i%3*.16),y=sin(a)*(.6+i%3*.16),z=.2*cos(2*a),c=spectrum[i%6];
    if(kind==='magnet')g.flat(gearShape(.082,7,.024,.02),.026,x,y,z,i%2?gold:cream,{rz:a});
    else if(kind==='pixel')g.box(.113,.113,.113,x,y,z,c,{bevel:.004,rz:a});
    else g.flat(starShape(.039+i%4*.014,4),.018,x,y,z,c,{rz:a,...lit});
  }
  return g;
};

/** The same prop meshes appear in the wardrobe thumbnails and full-screen sequences. */
export function prop(id:string){
  const g=new Geo();
  switch(id){
    case 'magnet':
      g.add(new THREE.TorusGeometry(.337,.124,9,21,PI),0,0,0,red,brass);
      for(const s of both) g.rod(.124,.46,s*.337,-.23,0,red,brass).rod(.127,.139,s*.337,-.502,0,cream,brass);
      break;
    case 'hole':
      g.sph(.57,0,0,0,'#060214',{seg:32}).tor(.6,.054,0,0,0,violet,{...lit,seg:36})
        .tor(.825,.042,0,0,0,gold,{rx:1.22,ry:.31,...lit,seg:42});
      for(let j=0;j<22;j++)g.sph(.017+j%4*.006,.837*sin(j),.837*cos(j),0,j%2?ice:gold,lit);
      break;
    case 'gift':
      g.box(1.39,1.48,1.39,0,-.74,0,red,brass).box(.223,1.5,1.405,0,-.75,0,gold,brass)
        .box(1.415,.184,1.415,0,-.087,0,gold,brass).box(1.477,.233,1.477,0,.532,0,'#bd2550',brass)
        .box(.227,.25,1.489,0,.528,0,gold,brass);
      for(const s of both)g.tor(.178,.052,s*.163,.905,0,gold,{rz:.51*s,sy:.635,...brass});
      break;
    case 'hammer':
      g.cap(.086,1.19,.667,.048,0,gold,{rz:PI/2}).rod(.324,.566,0,0,0,red,brass)
        .flat(starShape(.167),.016,0,0,.329,cream,lit);
      for(const s of both)g.rod(.359,.102,0,s*.289,0,gold,{seg:24,...brass});
      break;
    case 'unravel':
      g.sph(.359,0,0,0,red);
      for(let j=0;j<16;j++)g.tor(.366,.023,0,0,0,j%3?'#f55187':cream,{ry:j*.41,rx:sin(j)*.7});
      break;
    case 'pixel':
      for(let i=0;i<7;i++)for(let j=0;j<7;j++){
        if((i===0||i===6)&&(j===0||j===6))continue;
        const eye=(i===2||i===4)&&j===4,smile=j===1&&i>=2&&i<=4||j===2&&(i===1||i===5);
        g.box(.115,.115,.129,(i-3)*.12,(j-3)*.12,0,eye||smile?dark:ice,{bevel:.006});
      } break;
    case 'magic':
      g.rod(.38,.653,0,0,0,dark,{seg:22}).rod(.393,.131,0,.173,0,red,{seg:22})
        .rod(.585,.073,0,.33,0,dark,{seg:30}).tor(.379,.026,0,.371,0,gold,{rx:PI/2,...lit})
        .flat(starShape(.124),.013,0,.15,.398,gold,lit);
      break;
  }
  return g;
}

function rig(stage:Set3,id:string,make:()=>Geo[]){
  let group=stage.extra.find(m=>m.userData.show===id);
  if(!group){
    group=new THREE.Group();group.userData.show=id;
    for(const g of make())group.add(new THREE.Mesh(g.build(),toyMat(stage.mode!=='world')));
    group.userData.dispose=()=>group!.children.forEach(m=>(m as THREE.Mesh).geometry.dispose());
    stage.scene.add(group);stage.extra.push(group);
  }
  for(const other of stage.extra)if(other.userData.show)other.visible=other===group;
  return group;
}

export function elimination(stage:Set3,id:string,time:number){
  const v=stage.toys[0]; if(!v)return;
  if(stage.mode==='kill' && v.t.pal) {
    const pet=v.t.pal;
    if(!pet.parent) stage.scene.add(pet);
    if(time>=1.06 && !pet.userData.shocked) {
      pet.userData.shocked=true;
      v.t.react('break');
    }
  }
  if(!id||id==='none')return;
  const group=rig(stage,id,()=>{
    const props=[prop(id),bits(id)];
    if(id==='unravel')props.push(new Geo().coil(.333,1.373,9,.025,0,0,0,'#fb5684'));
    if(id==='magic')props.push(new Geo().cap(.043,.815,0,0,0,dark).rod(.047,.16,0,.392,0,cream).flat(starShape(.091),.021,0,.537,.04,gold,lit));
    return props;
  });
  const [object,dust,extra]=group.children, root=v.t.root, t=time/1.15, hit=ease((t-.541)/.459), fade=1-ease((t-1)/.353);
  const intro=ease(t*4), pulse=sin(PI*clamp((t-.635)/.766)), x=v.x;
  group.position.set(x,0,v.z);
  object.position.set(0,1,0);object.rotation.set(0,0,0);object.scale.setScalar(intro*fade);
  dust.position.set(0,.78,.38);dust.scale.setScalar(pulse*1.24);dust.rotation.z=t*3;
  root.scale.setScalar(1-hit);root.position.y=0;root.rotation.z=0;
  switch(id){
    case 'magnet':
      object.position.set(-.16,2.44-.797*intro+hit*.235,.269);object.rotation.z=.153*sin(19*t);
      root.position.y=hit*.957;root.rotation.z=.2*sin(t*38)*(1-hit)*intro;
      dust.position.y=.61+1.119*hit;dust.scale.setScalar((1-hit)*sin(PI*clamp(t)));break;
    case 'hole':
      object.position.set(0,.824,-.373);object.rotation.z=t*5;
      root.rotation.z=-hit*tau*1.5;root.position.y=.824-(1-hit)*.824*cos(root.rotation.z);
      dust.rotation.z=-t*6;dust.scale.setScalar(intro*(1-hit)*1.311);break;
    case 'gift':
      object.position.y=.743*hit;
      object.scale.set(1.013,Math.max(.001,hit),1.013).multiplyScalar(fade);
      object.rotation.y=(1-hit)*2.57;break;
    case 'hammer': {
      const impact=ease((t-.47)/.39);
      object.rotation.z=-1.16*(1-impact);object.position.set(0,2.418-impact*1.989+.31*ease((t-.86)/.14),.223);
      root.scale.set(1+impact*.446,1-impact*.93,1+impact*.446).multiplyScalar(1-ease((t-.915)/.085));
      dust.position.y=.332;break;
    }
    case 'unravel':
      object.position.set(-.596-.494*hit,.371,.303);object.rotation.z=t*12;
      extra.position.y=.031;extra.rotation.y=t*14;extra.scale.set(1,1-hit,1).multiplyScalar(intro*(1-hit));
      root.scale.y=(1-hit)**2;break;
    case 'pixel':
      object.position.set(0,.822,.521);
      object.scale.setScalar(ease((t-.477)/.212)*(1-ease((t-.74)/.257)));
      dust.rotation.z=.021;dust.position.z=.551;root.scale.setScalar(1-Math.floor(hit*9)/9);
      break;
    case 'magic':
      object.position.set(0,.356,.227);object.rotation.y=.383;
      extra.position.set(.692,1.352,.401);extra.rotation.z=t<.61?.68*sin(t*9):1.031;
      extra.scale.setScalar(intro*fade);root.position.y=.52*(1-hit)*intro;
      break;
  }
  if(t>=1&&stage.mode==='wardrobe'){root.scale.setScalar(ease((t-1.243)/.4));root.position.y=0;root.rotation.z=0;}
}

export function unbox(stage:Set3,time:number){
  const v=stage.toys[0];if(!v)return;
  const group=rig(stage,'unlock',()=>[
    new Geo().box(1.558,1.535,1.52,0,0,0,'#5733a6',brass)
      .box(.211,1.536,1.536,0,0,0,gold,brass).box(1.578,.181,1.543,0,.624,0,gold,brass)
      .flat(starShape(.239),.063,0,.734,.791,cream,lit),
    knot().at(0,-.194,0).box(1.632,.218,1.615,0,0,0,'#9851d5',brass).box(.218,.234,1.631,0,0,0,gold,brass),
    bits('gift')
  ]);
  const [base,lid,flare]=group.children, jump=ease((time-.373)/.441), open=ease((time-.661)/.397);
  group.visible=time<1.85;
  group.rotation.y=.118*sin(time*25)*(1-jump);
  base.scale.y=1-open;lid.position.y=1.611+jump*.649;lid.rotation.z=jump*.691;lid.scale.setScalar(1-open);
  flare.position.y=1.041;flare.rotation.z=time*2.14;flare.scale.setScalar(1.3*sin(PI*clamp((time-.637)/1.167)));
  v.t.root.scale.setScalar(open+.198*sin(PI*open));v.t.root.position.y=.346*sin(PI*open);
}
