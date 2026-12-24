import * as T from 'three';
import { Geo, gearShape, starShape } from '../render/geo';
import { palette, type Design } from './design';
import type { BoneName } from '../render/toykit';

const black='#201931', cream='#fff3cf', brass='#ffb635', sides=[-1,1], pi=Math.PI;
type Mount=(g:Geo,b:BoneName)=>T.Mesh;
/** Components are rigid parts mounted to the Tin Robot skeleton. All dimensions are in its joint space. */
export function assemble(d:Design,mount:Mount,hat:boolean,team:string){
  const paint=palette[d.paint],trim=palette[d.trim],finish=[{gloss:.86},{gloss:1,glow:.13},{gloss:0},{glow:.65,gloss:.79}][d.material];
  const shiny={gloss:.98},light={glow:.7,gloss:.95};
  const skull=new Geo(),body=new Geo(),eyes=new Geo(),crest=new Geo();
  const orbital:T.Mesh[]=[];
  const main=d.material===1?'#bebfd2':paint;
  if(d.head===1||d.head===6){
    skull.box(.902,.677,.702,0,.024,0,main,{...finish,bevel:.161})
      .box(.785,.43,.21,0,.14,.304,trim,{bevel:.105})
      .box(.734,.38,.17,0,.16,.341,black,{bevel:.084});
    for(const s of sides)skull.sph(.119,s*.443,.367,0,brass,{sx:.61,...shiny});
  }else{
    skull.sph(.439,0,.366,0,main,{...finish,sy:.877,sz:.878,seg:28});
    for(const s of sides)skull.sph(.048,.274*s,.261,.299,trim,{sy:.56,sz:.56,...finish});
  }
  for(const s of sides){
    const x=.169*s;
    const bot=d.head===1||d.head===6;
    eyes.sph(.102,x,0,0,bot?trim:black,{sy:1.21,sz:.65,...(bot?light:shiny)})
      .sph(.035,x-.026,.04,.058,'#ffffff',light);
    if(!bot)eyes.sph(.017,x+.026,-.041,.061,cream,light);
    if(d.head===0){
      skull.add(new T.ConeGeometry(.187,.399,4),s*.308,.696,-.042,main,{rz:-s*.29,...finish})
        .add(new T.ConeGeometry(.107,.221,4),s*.316,.718,.025,trim,{rz:-s*.29})
        .sph(.117,s*.089,.233,.349,cream,{sy:.644,sz:.64});
      for(let i=0;i<2;i++)skull.cap(.011,.171,s*.317,.216+i*.044,.313,black,{rz:pi/2+s*(i-.5)*.29});
    }else if(d.head===2){
      skull.cap(.118,.343,s*.229,.813,-.052,main,{rz:-s*.31,...finish}).cap(.065,.298,s*.228,.834,.031,trim,{rz:-s*.31});
    }else if(d.head===3){
      skull.sph(.156,.254*s,.629,.088,main,finish).sph(.084,.254*s,.649,.216,trim);
    }else if(d.head===4){
      skull.sph(.159,.322*s,.669,-.039,main,finish).sph(.097,.331*s,.681,.061,trim);
    }else if(d.head===7){
      skull.cap(.018,.287,.168*s,.785,-.014,black,{rz:-s*.634}).sph(.061,s*.26,.91,0,trim,light);
      const wing=new Geo();
      for(const side of [-1,1]){
        wing.sph(.201,s*.289,side*.223,0,trim,{sy:1.93,sz:.236,rz:-s*side*.71,...light})
          .sph(.114,s*.323,side*.256,.048,main,{sy:1.79,sz:.249,rz:-s*side*.71});
      }
      const mesh=mount(wing,'body');mesh.position.set(s*.167,1.185,-.213);orbital.push(mesh);
    }
    if(d.accessory===1)skull.sph(.142,.443*s,.368,0,black,{sx:.692,sy:1.319})
      .sph(.116,.49*s,.368,0,trim,{sx:.682,sy:1.311,...finish});
    if(d.accessory===2)body.cap(.121,.379,.306*s,.957,-.207,trim,{rz:s*.131,...finish})
      .add(new T.ConeGeometry(.112,.326,9),s*.34,.535,-.187,brass,{rz:pi,...light});
    if(d.accessory===3)body.sph(.089,s*.09,1.19,.281,trim,{sx:1.37,sz:.487,rz:s*.37,...finish});
  }
  if(d.head===0||d.head===4)skull.sph(.055,0,.266,.415,black,{sy:.68,...shiny});
  else skull.add(new T.TorusGeometry(.088,.014,6,15,2.024),0,.274,d.head===1||d.head===6?.433:.374,cream,{rz:3.71});
  if(d.head===5){
    for(let i=-2;i<=2;i++)skull.add(new T.ConeGeometry(.141,.363-.071*Math.abs(i),7),.136*i,.737,-.112,trim,{rz:-.247*i,rx:-.51,...light});
  }
  if(d.head===6&&!hat){
    for(let i=-2;i<=2;i++)skull.add(new T.ConeGeometry(.082,.202,5),.111*i,.794,0,brass,{rz:-.208*i,...shiny});
    skull.box(.591,.068,.286,0,.681,0,brass);
  }
  if(d.head===1&&!hat)skull.cap(.024,.205,0,.78,0,black).sph(.079,0,.916,0,trim,light);
  if(/[1-9abc]/.test(d.faceArt)){
    skull.box(.679,.461,.11,0,.15,.436,black,{bevel:.045});
    [...d.faceArt].forEach((c,i)=>{
      if(c!=='0')skull.box(.067,.045,.014,(i%8-3.5)*.074,.536-Math.floor(i/8)*.049,.496,palette[parseInt(c,16)-1],light);
    });
  }
  body.tor(.256,.041,0,.638,0,team,{rx:pi/2,...light});
  mount(skull,'head');
  const eye=mount(eyes,'head');eye.visible=!/[1-9abc]/.test(d.faceArt);eye.position.set(0,.401,d.head===1||d.head===6?.445:.343);
  if(d.accessory===4&&!hat){
    for(let i=0;i<4;i++)crest.sph(.055,.156*Math.sin(i*pi/2),.156*Math.cos(i*pi/2),0,i%2?brass:trim,{sy:2.52,rz:i*pi/2+.193,...finish});
    crest.sph(.071,0,0,.062,cream);
  }
  const prop=crest.empty?null:mount(crest,'head');prop?.position.set(0,.808,.157);
  if(d.body===1)body.box(.653,.612,.489,0,.644,0,main,{bevel:.075,...finish});
  else body.sph(.344,0,.933,0,main,{sy:1.079,sz:.799,...finish});
  if(d.body===0)body.tor(.284,.059,0,1.189,0,trim,{rx:pi/2});
  if(d.body===2)for(const s of sides)body.cap(.048,.41,.197*s,1.046,.185,trim,{rz:-s*.208});
  if(d.body===3)for(const y of [.711,1.18])body.tor(.277,.043,0,y,0,trim,{rx:pi/2,...light});
  body.box(.373,.362,.082,0,.758,.254,black,{bevel:.034});
  for(let i=0;i<64;i++){
    const color=parseInt(d.badge[i],16);
    if(color)body.box(.038,.038,.016,(i%8-3.5)*.04,1.06-Math.floor(i/8)*.04,.301,palette[color-1],{glow:.34,bevel:.003});
  }
  mount(body,'body');
  for(const s of sides){
    const arm=new Geo().cap(.097,.311,s*.104,-.108,0,main,{rz:s*.738,...finish})
      .sph(.134,0,0,0,trim,finish);
    mount(arm,s>0?'armL':'armR');
    const fore=new Geo().cap(.093,.152,0,-.071,.02,black).tor(.097,.021,0,-.097,.021,brass,{rx:pi/2});
    if(d.arms===1)fore.add(new T.TorusGeometry(.119,.04,8,20,4.52),0,-.247,.047,trim,{rz:-.672,...finish});
    else fore.sph(d.arms===2?.172:.128,0,-.221,.064,trim,finish).sph(.06,-.085*s,-.205,.135,main,finish);
    if(d.arms===3)for(let j=0;j<3;j++)fore.sph(.059,.163*s,-.152+j*.081,0,trim,{sy:2.311,rz:-s*1.024,...light});
    mount(fore,s>0?'foreL':'foreR');
    mount(new Geo().cap(.111,.243,0,-.12,0,black),s>0?'legL':'legR');
    const shin=new Geo().sph(.121,0,0,0,trim,finish);
    if(d.legs===3)shin.coil(.093,.231,4,.021,0,-.124,0,brass);
    else shin.cap(.11,.162,0,-.108,0,d.legs===1?trim:black);
    if(d.legs===2)shin.rod(.179,.229,0,-.254,0,black,{rz:pi/2,seg:16}).sph(.098,.109*s,-.254,0,trim,{sx:.34,...light});
    else shin.sph(.154,0,-.296,.059,main,{sz:1.424,...finish}).box(.301,.067,.389,0,-.43,.061,trim);
    mount(shin,s>0?'shinL':'shinR');
  }
  return (t:number,w:number,blink:number)=>{
    eye.scale.y=Math.max(.025,1-blink);
    if(prop)prop.rotation.z=t*5.28;
    orbital.forEach((q,i)=>q.rotation.y=(i?1:-1)*(.53+.5*Math.sin(t*(4+6*w))));
  };
}
