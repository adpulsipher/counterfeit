import { Geo,starShape } from './geo';
import { markers } from '../maps/fields';
const red='#d04440',ink='#352947',gold='#ffb52c',cream='#fff4dc',mint='#4cdbb1',green='#206e59',blue='#3879ab',tan='#cf905a',snow='#eafaff';
const lit={glow:.84},half=Math.PI/2;
export const repeat=['pine','shrub','stacked','drift','pebble','parcel'].map(k=>'br_'+k);
export const fieldModels:Record<string,(g:Geo,c?:string)=>void>=Object.fromEntries([...markers,...repeat].map(k=>[k,(g:Geo,c?:string)=>model(g,k,c)]));
export function model(g:Geo,key:string,color=gold,hi=true){
 const k=key.slice(3), sides=[-1,1],N=hi?12:7;
 const star=(y:number,z:number,size=.61)=>g.flat(starShape(size),.14,0,y,z,gold,lit);
 const bulb=(x:number,y:number,z:number,c=gold,r=.13)=>g.sph(r,x,y,z,c,{seg:7,...lit});
 const roof=(y:number,c:string)=>{for(const s of sides)g.box(2.29,.24,3,s*.85,y,0,c,{rz:-s*.64})};
 const stripe=(y:number,c:string)=>g.box(2.94,.21,2.32,0,y,0,c);
 const windows=(y:number)=>{for(const s of sides)g.box(.46,.64,.1,.86*s,y,1.15,cream,lit)};
 const wheels=()=>{for(const s of sides)for(const t of sides)g.rod(.53,.26,s*.93,.55,t*1.05,ink,{rx:half}).rod(.26,.29,s*.93,.55,t*1.05,gold,{rx:half})};
 switch(k){
 case 'pine':case 'starfir':
   g.cyl(.41,.3,1.6,0,0,0,tan);
   for(let j=0;j<3;j++){
    const y=.76+j*1.06,r=1.34-j*.21;
    g.cyl(r,0,2.2,0,y,0,green,{seg:N}).cyl(r*.92,0,2,0,y+.34,0,snow,{seg:N});
    if(k==='starfir')for(let i=0;i<8;i++)bulb(Math.cos(i*.785)*r,y+.21,Math.sin(i*.785)*r,i%2?gold:red);
   }
   if(k==='starfir')star(5.27,0,.9);break;
 case 'shrub':
   g.sph(1,0,1,0,green,{sy:1.25,seg:N});
   if(hi)for(const s of sides)g.sph(.68,s*.55,1.53,.23,'#58974d',{seg:8}).sph(.23,s*.51,2,.68,red,{seg:7});
   break;
 case 'drift':case 'pebble':
   g.sph(1,0,.14,0,k==='drift'?snow:'#928299',{sy:.6,seg:N});
   if(hi)g.sph(.47,.6,.23,.38,k==='drift'?'#ace3ff':'#b39aad',{seg:7});break;
 case 'stacked':case 'parcel':
   for(let i=0;i<(k==='parcel'?1:3);i++){
     g.box(1.56,.77,1.38,0,i*.77,0,i===1?'#b27545':tan,{ry:i*.05});
     if(hi)g.box(.27,.79,1.4,0,i*.77,0,i===1?red:cream,{ry:i*.05});
   }break;
 case 'tent':
   for(const s of sides)g.box(.16,4.72,3.05,s*.94,-.25,0,s===1?gold:red,{rz:s*.43});
   g.cyl(2.26,0,4.32,0,0,0,'#ffab3b',{seg:4,ry:.785,...lit});
   g.cyl(1.2,0,2.8,0,0,1.01,ink,{seg:4,ry:.785});
   for(let i=-3;i<=3;i++)bulb(i*.55,4.2-Math.abs(i)*1.15,1.57,cream);
   star(4.71,0);break;
 case 'sandfort':case 'icefort':case 'boxfort':{
   const c=k==='icefort'?'#75dfff':k==='boxfort'?tan:'#f8be65';
   g.box(3.2,2.8,2,0,0,0,c).box(1.09,1.8,.1,0,0,1,ink);
   for(const s of sides){
     g.cyl(.75,.57,4,s*1.22,0,.28,c,{seg:k==='boxfort'?4:9});
     if(k==='icefort')g.cyl(.9,0,2,s*1.22,4,.28,cream,lit);
     else for(let i=0;i<4;i++)g.box(.36,.58,.36,s*1.22+.43*Math.sin(i*half),4,.28+.43*Math.cos(i*half),c);
   }
   g.rod(.058,3,0,4,0,ink).box(1.43,.8,.08,.7,4.69,0,red);star(2.3,1.1,.37);break;
 }
 case 'ducky':
   g.tor(1.65,.26,0,.35,0,blue,{rx:half}).sph(1.43,0,1.36,0,gold,{sy:.84}).sph(1.06,0,2.86,.26,gold).sph(.66,0,2.59,1.25,'#ff7022',{sy:.35});
   for(const s of sides)g.sph(.13,s*.42,3.11,1.22,ink).sph(.72,s*1.19,1.52,0,'#ffcc37',{sx:.5});break;
 case 'bloom':case 'pinwheel':
   g.cyl(.94,.81,1.2,0,0,0,tan).cyl(.17,.15,3.4,0,1,0,green);
   for(let i=0;i<8;i++){
     const a=i*Math.PI/4;
     g.sph(.48,1.16*Math.sin(a),4+1.16*Math.cos(a),0,k==='bloom'?cream:[red,mint,gold,blue][i%4],{sy:1.95,rz:-a+(k==='bloom'?0:.46),sz:.35});
   }
   bulb(0,4,.15,gold,.72);break;
 case 'basket':
   g.box(3.3,1.8,2.16,0,0,0,tan).tor(1.45,.14,0,1.91,0,tan);
   for(let i=0;i<8;i++)g.box(.415,.53,2.21,(i-3.5)*.415,1.41,0,i%2?cream:red);
   for(const s of sides)g.sph(.55,s*.66,2.12,.1,red);break;
 case 'carrot':
   g.cyl(.34,1.18,3.53,0,0,0,'#fb7729');
   for(let i=-1;i<2;i++)g.sph(.49,i*.73,4.3,0,green,{sy:2.83,rz:-i*.45});break;
 case 'kennel':case 'chalet':case 'milk':
   g.box(2.88,3,2.26,0,0,0,k==='milk'?cream:tan).box(1.14,1.86,.07,0,0,1.15,ink);
   roof(3,k==='milk'?blue:red);stripe(2.52,k==='milk'?blue:cream);
   if(k==='chalet'){roof(3.19,snow);windows(1.29);g.box(.53,2,.6,1,2.5,-.63,tan)}
   if(k==='milk')g.box(.14,.56,2.5,0,3.58,0,blue);
   if(k==='kennel')g.sph(.57,0,1.78,1.14,ink);break;
 case 'pots':
   for(const s of sides)for(let i=0;i<(s===1?3:2);i++)g.cyl(.55,.91,1.11,s*.95,i*1.06,0,'#c65332').cyl(.98,.98,.2,s*.95,i*1.06+1,0,cream);
   g.rod(.12,4.5,0,2.23,0,green);star(4.5,0);break;
 case 'lantern':case 'beacon':
   g.cyl(1.42,.86,2.87,0,0,0,k==='beacon'?red:green).cyl(1.08,1.08,1.65,0,2.87,0,'#ffdb76',lit).cyl(1.48,0,1.17,0,4.52,0,ink);
   for(let i=0;i<6;i++)g.rod(.061,1.77,1.08*Math.cos(i*1.047),3.7,1.08*Math.sin(i*1.047),ink);
   if(k==='beacon')g.cyl(1.23,1.09,.71,0,1.04,0,cream);
   else for(let i=0;i<14;i++)bulb(1.8*Math.cos(i*2),1+i*.32,1.8*Math.sin(i*2),mint,.07);break;
 case 'engine':case 'cablecar':
   g.box(3.14,1.97,2.22,0,.69,0,red);windows(1.73);stripe(2.63,ink);
   if(k==='engine'){wheels();g.cyl(.34,.57,1.25,.91,2.76,0,ink);bulb(1.59,1.51,0,gold,.38)}
   else g.tor(.72,.15,0,3.5,0,ink).rod(.08,7,0,4.13,0,ink,{rz:half});break;
 case 'frosty':
   g.sph(1.5,0,1.23,0,snow).sph(1.12,0,3.28,0,snow).cyl(1.12,1.12,.26,0,2.26,0,red).cyl(1.32,1.32,.21,0,4.02,0,ink).cyl(.83,.83,1,0,4.21,0,ink);
   for(const s of sides)g.sph(.138,s*.41,3.53,1.01,ink);
   g.sph(.22,0,3.23,1.2,'#ff7013',{sz:2.67});break;
 case 'bell':
   g.cyl(1.6,.76,2.7,0,.54,0,gold).tor(.48,.13,0,3.6,0,red).tor(1.6,.19,0,.6,0,cream,{rx:half});bulb(0,.35,0,red,.5);break;
 case 'village':
   for(const s of sides){
     const y=s===1?3:2;
     g.box(1.56,y,1.86,s*.83,0,0,s===1?red:green).cyl(1.48,0,1.55,s*.83,y,0,snow,{seg:4,ry:.785});
     for(let j=0;j<y;j++)bulb(s*.84,.58+j,1,cream,.19);
   }break;
 case 'sled':
   for(const s of sides)g.tor(.84,.13,s*.95,.74,-.98,gold,{ry:half}).box(.21,.21,3.2,s*.95,.1,0,gold);
   for(let i=0;i<7;i++)g.box(2.29,.27,.39,0,.76,i*.44-1.32,red);
   g.box(2,1.33,.4,0,1,1.21,tan);star(1.71,1.43);break;
 case 'taperoll':
   for(let i=0;i<3;i++)g.tor(1.33,.58,0,.58+i*1.02,0,[red,cream,blue][i],{rx:half});
   g.box(2,.1,1,1.3,.12,0,red);break;
 case 'crayons':
   for(let i=-1;i<2;i++){const c=[red,gold,blue][i+1],h=4-i*.77;
     g.cyl(.58,.58,h,i*1.2,0,0,c).cyl(.58,.06,1,i*1.2,h,0,c).cyl(.6,.6,.32,i*1.2,h-.72,0,ink);
   }break;
 case 'giantbot':
   g.box(2.31,2.56,1.92,0,0,0,blue).box(3.1,1.88,2,0,2.6,0,tan);
   for(const s of sides)bulb(s*.6,3.6,1,mint,.33);
   g.cyl(.09,.09,.99,0,4.4,0,ink);bulb(0,5.46,0,red,.32);star(1.5,1);break;
 case 'mail':
   g.box(2.8,3.2,2.19,0,0,0,red).box(1.89,.43,.1,0,2.26,1.1,ink);
   g.box(2.3,1.24,.17,0,3.31,0,cream);
   for(const s of sides)g.box(1.33,.093,.1,s*.56,4, .121,blue,{rz:s*.56});break;
 case 'boat':
   g.cyl(1.33,1.83,1.31,0,0,0,blue,{seg:6}).rod(.09,4.51,0,2.37,0,tan);
   for(const s of sides)g.cyl(1.14,0,s<0?2.9:1.99,s*.72,1.35,0,s<0?cream:red,{seg:3,sz:.27});break;
 case 'tumble':
   for(let i=0;i<4;i++)g.box(2.16,1.32,2,i*.33-.5,i*1.29,0,i%2?tan:cream,{ry:i*.33,rz:-i*.06});break;
 case 'fries':
   g.box(2.56,2.09,1.69,0,0,0,red);
   for(let i=-3;i<=3;i++)g.box(.36,2.2+Math.cos(i*3)*.47,.51,i*.39,1.82,0,gold,{rz:-i*.074});
   star(1,.89);break;
 case 'paper':
   g.box(2.83,2.39,1.92,0,0,0,tan);roof(2.69,mint);
   for(let i=0;i<7;i++)g.box(2.28,.19,1.1,0,.22+i*.27,1.04,i%2?cream:ink);break;
 case 'plane':
   g.box(3.82,.22,1.1,0,2.37,0,cream).box(.8,.71,3.34,0,2.2,0,red).cyl(.78,.2,2.35,0,0,0,blue);
   g.tor(.76,.06,0,2.56,1.79,gold).box(.2,1.56,.11,0,1.78,1.8,cream,{rz:.72});break;
 case 'joystick':
   g.box(2.95,1.81,2.25,0,0,0,ink).cyl(.24,.24,1.92,0,1.8,0,cream).sph(.87,0,3.69,0,red);
   for(const s of sides)bulb(s*.94,1.87,.76,mint,.22);break;
 default:throw Error('Unknown landmark '+key);
 }
}