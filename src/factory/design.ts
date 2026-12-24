export const palette=['#ff674d','#ffb626','#ffe696','#61edbb','#41cbef','#4261cf','#ad72ff','#ff83b2','#fff4df','#313253','#704027','#628275'];
export const choices={
  head:['Vulcan fox','Radar bot','Moon hare','Froglet','Little bear','Meteor','Gear king','Star moth'],
  body:['Bomber','Tin suit','Overalls','Space pod'],
  arms:['Mittens','Grabbers','Boxing gloves','Wing blades'],
  legs:['High tops','Moon boots','Wheels','Spring feet'],
  material:['Vinyl','Chrome','Matte','Glow'],
  gait:['Strut','Bounce','March','Glide'],
  idle:['Curious','Sleepy','Cheerful','Shy'],
  accessory:['None','Headphones','Rocket pack','Bow tie','Windmill']
};
export type Part=keyof typeof choices;
export const parts=Object.keys(choices) as Part[];
export type Design=Record<Part,number>&{title:string;paint:number;trim:number;badge:string;faceArt:string};
export const baseDesign:Design={
  faceArt:'0'.repeat(64),title:'Pip',head:0,body:0,arms:0,legs:0,material:0,gait:0,idle:0,accessory:1,paint:0,trim:4,
  badge:['00000000','02200220','22222222','22222222','02222220','00222200','00022000','00000000'].join('')
};
export const wings=[
  {goal:30,name:'Gear foundry',reward:'Meteor',part:5,event:'Meteor shower',color:'#ffac4b'},
  {goal:100,name:'Clock tower',reward:'Gear king',part:6,event:'Golden hour',color:'#74e4cd'},
  {goal:250,name:'Star hangar',reward:'Star moth',part:7,event:'Starlight parade',color:'#c3a3ff'}
];
export const secret= (i:number):Design=>({...baseDesign,title:wings[i].reward,head:5+i,body:i+1,paint:[0,1,6][i],trim:[1,9,3][i],arms:i+1,legs:i+1,material:3,gait:i+1,idle:2,accessory:0});
export function pack(d:Design){
  const title=d.title.replace(/[^a-zA-Z0-9 ]/g,'').trim().replace(/ +/g,'_').slice(0,18)||'Buddy';
  return [title,parts.map(k=>d[k]).join(''),d.paint,d.trim,d.badge,d.faceArt].join('.');
}
export function unpack(code:unknown):Design|undefined{
  if(typeof code!=='string'||code.length>175)return;
  const [title,s,p,t,badge,faceArt=baseDesign.faceArt,...more]=code.split('.');
  if(!/^[0-9abc]{64}$/.test(faceArt)||more.length||!/^[a-zA-Z0-9_]{1,18}$/.test(title)||!s||!/^\d{8}$/.test(s)||!/^([0-9]|1[01])$/.test(p)||!/^([0-9]|1[01])$/.test(t)||!badge||!/^[0-9abc]{64}$/.test(badge))return;
  const d={...baseDesign,title:title.replaceAll('_',' '),paint:+p,trim:+t,badge,faceArt};
  for(const [i,k] of parts.entries()){if(+s[i]>=choices[k].length)return;d[k]=+s[i];}
  return d;
}
