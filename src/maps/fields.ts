import { circ, oct, way, type MapDef, type RoomDef, type Solid } from './types';
import { dist, inPoly, closestOnSeg, rng, type V2 } from '../core/geom';
import { LOOK } from './look';
import { mix } from './expansion';


export const fields=['backyard','snowglobe','cardboard'] as const;
type Field=typeof fields[number];
type Site=[string,number,number,number,number,string,string,('rich'|'poor')?];
const sites:Record<Field,Site[]>={
  backyard:[
    ['Campfire',0,0,12,10,'tent','kiln','rich'],
    ['Sand Keep',-33,-19,10,9,'sandfort','castle','rich'],
    ['Splash Pool',-56,1,8,8,'ducky','paint'],
    ['Daisies',-35,16.5,9,8,'bloom','wood','poor'],
    ['Picnic',-8,23.5,12,7,'basket','rug'],
    ['Veg Patch',25,22,9,8,'carrot','craft'],
    ['Kennel',50,11.5,11,8,'kennel','dollhouse'],
    ['Potting Shed',54,-10.5,10,8,'pots','office','rich'],
    ['Windmill',29,-20,9,9,'pinwheel','springs'],
    ['Fireflies',-4,-24,8,6,'lantern','night','poor']
  ],
  snowglobe:[
    ['Ice Palace',-7,-32,11,8,'icefort','castle','rich'],
    ['Lodge',-33,-22,10,8,'chalet','dollhouse','rich'],
    ['Polar Express',-56,-3,10,7,'engine','depot'],
    ['Snowmen',-40,17,10,7,'frosty','assembly'],
    ['Bell Hill',-16,31,9,8,'bell','hub','poor'],
    ['Toy Village',12,31,11,8,'village','shipping','rich'],
    ['Sled Run',38,19.5,10,8,'sled','craft'],
    ['North Star',56,0,9,8,'starfir','wood','poor'],
    ['Gondola',39,-19.2,10,8,'cablecar','office'],
    ['Beacon',16,-20,7,7,'beacon','kiln']
  ],
  cardboard:[
    ['Box Castle',-49,-18,12,8,'boxfort','castle','rich'],
    ['Tape Bowl',-22,-24,10,8,'taperoll','hub'],
    ['Crayon Lot',9,-22,12,8,'crayons','craft'],
    ['Robot Works',40,-22,11,8,'giantbot','assembly','rich'],
    ['Post Office',58,0,9,8,'mail','office','poor'],
    ['Milk Street',40,22,12,8,'milk','paint'],
    ['Shipyard',11,24,10,7,'boat','shipping'],
    ['Tumble Tower',-18,19,11,10,'tumble','springs','rich'],
    ['Diner',-49,18,10,9,'fries','kiln'],
    ['Newsstand',-35,-1,7,6,'paper','rug','poor'],
    ['Sky Plaza',-3,-1,11,8,'plane','lookout'],
    ['Arcade',25,0,8,7,'joystick','fuses']
  ]
};
/** Every place has its own colour, on its floor and on the map, in the order of the lists above. */
const colors:Record<Field,string[]>={
  backyard:['#ffa056','#f8dc63','#55ceff','#64ef9a','#ff6474','#b9e04a','#df9876','#e987ff','#52f5dc','#9d8dff'],
  snowglobe:['#3fc2ff','#ffa056','#fc5f58','#8b9bff','#f8e05a','#ff78ab','#5fe08a','#c56bff','#35e0c8','#d98a68'],
  cardboard:['#ffa056','#ae99ff','#55ceff','#64ef9a','#ff78ab','#f8e963','#df9876','#e987ff','#52f5dc','#adcd53','#fc6961','#92aaff']
};
const meta={
 backyard:['Backyard Campout','A garden hose has flooded the lawn.','Creek crossings','Use the plank bridges or scramble across the shallows.','#537951'],
 snowglobe:['Snow Globe Valley','A winter railway under glass.','Thin ice','Race across the lake or hug the pine woods for cover.','#b1d5eb'],
 cardboard:['Cardboard City','A skyline of cereal cartons and packing tape.','Cut through','Slip through the side doors to flank the avenue.','#92786c']
};
/** The open maps are this much wider than the numbers above, and every place grows more than that. */
const WIDE=1.18,GROW=1.4;
/** A wall across a building, from corner to corner in units of its half size, with doors (d) and windows (w) along it. */
type Face=[number,number,number,number,...[number,'d'|'w'][]];
interface Plan { faces:Face[]; /** Where the landmark stands, or the corner it is tucked into, */ mark:V2; corner?:boolean; /** what to hide behind indoors, */ boxes:V2[]; /** and where the lamps hang. */ lamps:V2[] }
const plans:Plan[]=[
  // A house: one big room, two small ones.
  {faces:[[-1,-1,1,-1,[.22,'w'],[.72,'d']],[-1,1,1,1,[.28,'d'],[.8,'w']],[-1,-1,-1,1,[.3,'w'],[.7,'w']],[1,-1,1,1,[.25,'w'],[.74,'d']],[.22,-1,.22,1,[.3,'d'],[.78,'d']],[.22,.04,1,.04,[.5,'d']]],
    mark:[-.52,-.34],boxes:[[-.2,.5],[-.8,.62],[.84,-.72],[.6,.34]],lamps:[[-.4,.1],[.6,-.5],[.6,.55]]},
  // A keep: a corridor all round a walled yard.
  {faces:[[-1,-1,1,-1,[.2,'w'],[.5,'d'],[.8,'w']],[-1,1,1,1,[.2,'w'],[.5,'d'],[.8,'w']],[-1,-1,-1,1,[.5,'d']],[1,-1,1,1,[.5,'d']],[-.54,-.5,.54,-.5,[.72,'d']],[-.54,.5,.54,.5,[.72,'d']],[-.54,-.5,-.54,.5],[.54,-.5,.54,.5,[.5,'w']]],
    mark:[-.29,0],boxes:[[-.78,-.78],[.8,.78],[.78,-.24]],lamps:[[.15,0],[-.78,.6],[.78,-.6]]},
  // Four rooms round a crossing.
  {faces:[[-1,-1,1,-1,[.25,'d'],[.78,'w']],[-1,1,1,1,[.22,'w'],[.75,'d']],[-1,-1,-1,1,[.25,'w'],[.76,'d']],[1,-1,1,1,[.24,'d'],[.75,'w']],[0,-1,0,-.26,[.4,'w']],[0,.26,0,1,[.6,'w']],[-1,0,-.24,0,[.5,'d']],[.24,0,1,0,[.5,'d']]],
    mark:[-.58,-.42],boxes:[[.5,-.5],[-.5,.6],[.62,.45]],lamps:[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]},
  // A long hall with rooms on both sides.
  {faces:[[-1,-1,1,-1,[.36,'w'],[.6,'d'],[.85,'w']],[-1,1,1,1,[.16,'w'],[.5,'w'],[.82,'d']],[-1,-1,-1,-.3],[-1,.3,-1,1],[1,-1,1,-.3],[1,.3,1,1,[.5,'w']],[-1,-.3,1,-.3,[.36,'d'],[.8,'d']],[-1,.3,1,.3,[.2,'d'],[.64,'d']],[.2,.3,.2,1]],
    mark:[-1,-1],corner:true,boxes:[[.84,-.76],[-.35,.8],[.55,.66],[.66,0]],lamps:[[0,0],[-.4,-.65],[.6,-.65],[-.4,.65],[.6,.65]]},
  // Two huts across an alley.
  {faces:[[-1,-1,-.24,-1,[.5,'w']],[-1,1,-.24,1,[.5,'d']],[-1,-1,-1,1,[.24,'d'],[.72,'w']],[-.24,-1,-.24,1,[.28,'w'],[.62,'d']],[.24,-1,1,-1,[.5,'d']],[.24,1,1,1,[.5,'w']],[.24,-1,.24,1,[.34,'d'],[.74,'w']],[1,-1,1,1,[.3,'w'],[.74,'d']],[.24,.08,1,.08,[.68,'d']]],
    mark:[-.68,-.02],boxes:[[-.44,-.78],[.8,-.4],[.45,.6],[0,-.66]],lamps:[[-.6,.5],[.6,-.45],[.6,.55]]},
  // A winding hall: two long screens to fight around.
  {faces:[[-1,-1,1,-1,[.16,'d'],[.5,'w']],[-1,1,1,1,[.16,'w'],[.5,'w'],[.84,'d']],[-1,-1,-1,1,[.7,'d']],[1,-1,1,1,[.6,'d']],[-.36,-1,-.36,.34,[.45,'w']],[.36,-.34,.36,1,[.55,'w']]],
    mark:[1,-1],corner:true,boxes:[[-.72,.1],[0,-.55],[.7,.72]],lamps:[[-.7,0],[0,0],[.7,0]]}
];
/** Which building goes in which place, in the order of the lists above. */
const builds:Record<Field,number[]>={backyard:[3,1,5,2,4,0,0,3,2,4],snowglobe:[1,0,3,4,5,2,3,5,0,2],cardboard:[1,5,2,0,3,4,3,1,0,4,2,5]};
export function field(id:Field):MapDef{
 const snow=id==='snowglobe',city=id==='cardboard', [name,blurb,featureName,feature,tint]=meta[id];
 const rand=rng(541+fields.indexOf(id)), origin={x:0,y:0};
 const boundary:V2[]=snow?circ(0,0,1,48).map(([x,y]):V2=>[x*72*WIDE,y*44*WIDE]):(city?
 [[-72,-17],[-62,-31],[-29,-35],[23,-34],[56,-32],[70,-17],[72,10],[59,32],[17,34],[-24,33],[-60,31],[-71,14]]:
 [[-74,-8],[-62,-24],[-38,-32],[-2,-36],[34,-34],[59,-25],[73,-8],[69,19],[46,31],[11,36],[-27,34],[-57,26],[-71,12]] as V2[]).map(([x,y]):V2=>[x*WIDE,y*WIDE]);
 const solids:Solid[]=[],props:MapDef['props']=[],lamps:MapDef['lamps']=[],beams:NonNullable<MapDef['beams']>=[];
 const rooms:RoomDef[]=[{id:id+'Ground',name:'Outdoors',hall:true,noDoors:true,poly:boundary,wall:city?'boxes':snow?'blocks':'planks',floor:city?'cork':snow?'felt':'grass',tint}];
 const line=(a:V2,b:V2,width:number,height:number,look:Solid["look"],tall=true)=>solids.push({poly:way(...a,...b,width),height,look,tall});
 // Walls out in the open stay clear of the buildings, so they are planned here and built after them.
 const loose:[V2,V2,number,number,Solid['look']][]=[],homes:V2[][]=[];
 if(snow)rooms.push({id:'lake',name:'Lake',hall:true,poly:circ(0,0,1,28).map(([x,y])=>[x*21*WIDE,y*13*WIDE]),floor:'tile',tint:'#71c3e6'});
 if(!snow&&!city){
   const creek:V2[]=[[10,-34],[16,-16],[14,1],[11,14],[14,34]].map(([x,y]):V2=>[x*WIDE,y*WIDE]);
   creek.slice(1).forEach(([u,v],i)=>{
     const [x,y]=creek[i],a=(u+x)/2,b=(v+y)/2;
     line([x,y],[a-(u-x)*.13,b-(v-y)*.13],3.8,.11,'stream',false);
     line([a+(u-x)*.13,b+(v-y)*.13],[u,v],3.8,.11,'stream',false);
     rooms.push({id:'ford'+i,name:'Crossing',hall:true,poly:way(a-3,b,a+3,b,3.6),floor:i%2?'plank':'stone',tint:i%2?'#c88c58':'#90afad'});
   });
   for(const [x,y,a,b] of [[47,-26,53,-23],[-50,-12,-43,-5],[-29,9,-17,11],[-21,-26,-19,-14],[25,2,35,6],[40,-9,44,1],[50,23,57,19]])
     loose.push([[x*WIDE,y*WIDE],[a*WIDE,b*WIDE],1.8,2.25,'hedge']);
 }
 sites[id].forEach(([name,sx,sy,sa,sb,k,icon,loot],i)=>{
   const x=sx*WIDE,y=sy*WIDE,a=sa*GROW,b=sb*GROW;
   const key=id+i,color=colors[id][i];
   LOOK[key]={c:color,p:LOOK[icon]?.p??LOOK.bed.p};
   const poly=i%3===1?circ(0,0,1,12).map(([u,v]):V2=>[x+u*a,y+v*b]):oct(x-a,y-b,x+a,y+b,2+i%3);
   rooms.push({id:key,name,poly,noDoors:true,loot,floor:city?'paper':snow?'felt':(['felt','stone','tile','grass','checker'] as const)[i%5],
     tint:mix(color,tint,city?.42:.34),tint2:mix(color,tint,city?.56:.48)});
   // A building with rooms to fight through. Windows are low walls: shots and eyes pass, toys do not.
   const plan=plans[builds[id][i]],w=a*.76,h=b*.77,turn=(rand()-.5)*.24,flip=rand()<.5?-1:1,look=city?'carton':snow?'brick':'plank',high=2.7+i%3*.22;
   const at=(u:number,v:number):V2=>[+(x+u*flip*w*Math.cos(turn)-v*h*Math.sin(turn)).toFixed(3),+(y+u*flip*w*Math.sin(turn)+v*h*Math.cos(turn)).toFixed(3)];
   rooms[rooms.length-1].home=[at(-1,-1),at(1,-1),at(1,1),at(-1,1)];
   homes.push([at(-1.08,-1.1),at(1.08,-1.1),at(1.08,1.1),at(-1.08,1.1)]);
   for(const [u0,v0,u1,v1,...holes] of plan.faces){
     const p=at(u0,v0),q=at(u1,v1),L=dist(...p,...q),T=.72,on=(d:number):V2=>[p[0]+(q[0]-p[0])*d/L,p[1]+(q[1]-p[1])*d/L];
     const put=(from:number,to:number,low:boolean)=>{if(to-from>.15)solids.push({poly:way(...on(from),...on(to),T),height:low?.86:high,look,tall:!low,c:color});};
     let d=-T/2;
     for(const [t,kind] of holes){
       const half=kind==='d'?1.75:1.3,from=t*L-half,to=t*L+half;
       put(d,from,false);if(kind==='w')put(from,to,true);
       beams.push([...on(from),...on(to),high,color]);d=to;
     }
     put(d,L+T/2,false);
   }
   const [mx,my]=plan.corner?at(plan.mark[0]*(1-2.4/w),plan.mark[1]*(1-2.4/h)):at(...plan.mark);props.push({k:'br_'+k,x:mx,y:my,r:(rand()-.5)*.5,c:color});
   plan.boxes.forEach((q,j)=>{const [px,py]=at(...q);props.push({k:j?'br_parcel':'br_stacked',x:px,y:py,r:rand()*6.28,s:j?.8+rand()*.2:.82});});
   plan.lamps.forEach((q,j)=>{const [px,py]=at(...q);lamps.push({x:px,y:py,r:9+rand()*3,c:(i+j)%3?'#ffe8a6':'#ffb969',i:1.3});});
 });
 if(city)for(const [x,y,u,v] of [[-60,-2,-48,-4],[-30,8,-26,14],[-9,-30,-7,-19],[23,15,26,29],[44,4,48,9],[60,-22,63,-12],[-16,-9,-19,2],[15,-7,14,8]])
   loose.push([[x*WIDE,y*WIDE],[u*WIDE,v*WIDE],1.2,2.6,'carton']);
 const gap=(p:V2[],x:number,y:number)=>Math.min(...p.map(([ax,ay],i)=>{
   const [bx,by]=p[(i+1)%p.length];return dist(x,y,...closestOnSeg({ax,ay,bx,by},x,y));
 })); for(const [a,b,width,height,look] of loose){
   const L=dist(...a,...b);
   if(Array.from({length:9},(_,i):V2=>[a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8]).some(([x,y])=>homes.some(p=>inPoly(p,x,y)||gap(p,x,y)<width/2+1.9)))continue;
   if(L>1)line(a,b,width,height,look);
 }

 const lake=snow?rooms[1].poly:undefined;
 // Poisson spacing preserves flanking lanes and keeps random props off the roads.
 for(let i=0;i<9000;i++){
   const x=Math.round(rand()*1460*WIDE-730*WIDE)/10,y=Math.round(rand()*880*WIDE-440*WIDE)/10;
   if(!inPoly(boundary,x,y)||gap(boundary,x,y)<2.5||lake&&inPoly(lake,x,y)||Math.hypot(x,y)<4)continue;
   if(homes.some(p=>inPoly(p,x,y)))continue;
   if(solids.some(s=>inPoly(s.poly,x,y)||gap(s.poly,x,y)<2.6))continue;
   if(props.some(p=>dist(x,y,p.x,p.y)<(city?5.2:snow?6.1:6.7)))continue;
   const low=rand()<(city?.32:snow?.20:.33)&&!(snow&&y< -26*WIDE||!snow&&x< -47*WIDE&&y>11*WIDE);
   const k=city?(low?'parcel':'stacked'):snow?(low?'drift':'pine'):(low?'pebble':'shrub');
   props.push({x,y,k:'br_'+k,r:rand()*6.28,s:.78+rand()*.45});
 }
 // Turn low props along the exposed banks into full-height shelter.
 if(!city&&!snow)for(const p of props)if(p.k==='br_pebble'&&Math.abs(p.x-13*WIDE)<16)p.k='br_shrub';
 return {id,name,feature,featureName,blurb,rooms,props,lamps,solids,beams,royale:{round:375,sight:snow?19:city?16:17,exposed:lake},
   ambient:snow?'#a5b8ea':'#a288ad',key:'#ffe3ac',outside:'#252143',button:origin,spawnR:2,stations:[],cams:[],vents:[],tasks:[],camDesk:origin,
   fix:{lights:origin,radio:origin,hold:[origin,origin],purge:[origin,origin]},sabNames:{lights:'',radio:'',hold:'',purge:''}};
}
export const markers=Object.values(sites).flat().map(s=>'br_'+s[5]);
