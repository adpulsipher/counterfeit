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
    ['Daisies',-37,20,9,8,'bloom','wood','poor'],
    ['Picnic',-9,25,12,7,'basket','rug'],
    ['Veg Patch',21,24,9,8,'carrot','craft'],
    ['Kennel',49,16,11,8,'kennel','dollhouse'],
    ['Potting Shed',56,-9,10,8,'pots','office','rich'],
    ['Windmill',29,-20,9,9,'pinwheel','springs'],
    ['Fireflies',-4,-24,8,6,'lantern','night','poor']
  ],
  snowglobe:[
    ['Ice Palace',-5,-32,11,8,'icefort','castle','rich'],
    ['Lodge',-33,-22,10,8,'chalet','dollhouse','rich'],
    ['Polar Express',-56,-3,10,7,'engine','depot'],
    ['Snowmen',-40,17,10,7,'frosty','assembly'],
    ['Bell Hill',-16,31,9,8,'bell','hub','poor'],
    ['Toy Village',12,31,11,8,'village','shipping','rich'],
    ['Sled Run',35,19,10,8,'sled','craft'],
    ['North Star',56,2,9,8,'starfir','wood','poor'],
    ['Gondola',36,-20,10,8,'cablecar','office'],
    ['Beacon',14,-15,7,7,'beacon','kiln']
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
export function field(id:Field):MapDef{
 const snow=id==='snowglobe',city=id==='cardboard', [name,blurb,featureName,feature,tint]=meta[id];
 const rand=rng(541+fields.indexOf(id)), origin={x:0,y:0};
 const boundary:V2[]=snow?circ(0,0,1,48).map(([x,y])=>[x*72,y*44]):city?
 [[-72,-17],[-62,-31],[-29,-35],[23,-34],[56,-32],[70,-17],[72,10],[59,32],[17,34],[-24,33],[-60,31],[-71,14]]:
 [[-74,-8],[-62,-24],[-38,-32],[-2,-36],[34,-34],[59,-25],[73,-8],[69,19],[46,31],[11,36],[-27,34],[-57,26],[-71,12]];
 const solids:Solid[]=[],props:MapDef['props']=[],lamps:MapDef['lamps']=[];
 const rooms:RoomDef[]=[{id:id+'Ground',name:'Outdoors',hall:true,noDoors:true,poly:boundary,wall:city?'boxes':snow?'blocks':'planks',floor:city?'cork':snow?'felt':'grass',tint}];
 const line=(a:V2,b:V2,width:number,height:number,look:Solid["look"],tall=true)=>solids.push({poly:way(...a,...b,width),height,look,tall});
 if(snow)rooms.push({id:'lake',name:'Lake',hall:true,poly:circ(0,0,1,28).map(([x,y])=>[x*21,y*13]),floor:'tile',tint:'#71c3e6'});
 if(!snow&&!city){
   const creek:V2[]=[[10,-34],[16,-16],[14,1],[11,14],[14,34]];
   creek.slice(1).forEach(([u,v],i)=>{
     const [x,y]=creek[i],a=(u+x)/2,b=(v+y)/2;
     line([x,y],[a-(u-x)*.13,b-(v-y)*.13],3.8,.11,'stream',false);
     line([a+(u-x)*.13,b+(v-y)*.13],[u,v],3.8,.11,'stream',false);
     rooms.push({id:'ford'+i,name:'Crossing',hall:true,poly:way(a-3,b,a+3,b,3.6),floor:i%2?'plank':'stone',tint:i%2?'#c88c58':'#90afad'});
   });
   for(const [x,y,a,b] of [[47,-26,53,-23],[-50,-12,-43,-5],[-29,9,-17,11],[-21,-26,-19,-14],[25,2,35,6],[40,-9,44,1],[50,23,57,19]])
     line([x,y],[a,b],1.8,2.25,'hedge');
 }
 sites[id].forEach(([name,x,y,a,b,k,icon,loot],i)=>{
   const key=id+i,color=colors[id][i];
   LOOK[key]={c:color,p:LOOK[icon]?.p??LOOK.bed.p};
   const poly=i%3===1?circ(0,0,1,12).map(([u,v]):V2=>[x+u*a,y+v*b]):oct(x-a,y-b,x+a,y+b,2+i%3);
   rooms.push({id:key,name,poly,noDoors:true,loot,floor:city?'paper':snow?'felt':(['felt','stone','tile','grass','checker'] as const)[i%5],
     tint:mix(color,tint,city?.42:.34),tint2:mix(color,tint,city?.56:.48)});
   props.push({k:'br_'+k,x:x+(k==='paper'?3:i%2?2:-2),y:y-(k==='paper'?.3:k==='joystick'?1.75:2.9),r:(rand()-.5)*.8,c:color});
   lamps.push({x,y:y+1,r:12+rand()*4,c:i%3?'#ffe8a6':'#ffb969',i:1.35});
   if(city){
     // Freestanding facades. Offset the gaps on opposite faces.
     const angle=(rand()-.5)*.54, X=(u:number,v:number):V2=>[x+u*Math.cos(angle)-v*Math.sin(angle),y+u*Math.sin(angle)+v*Math.cos(angle)];
     const w=a*.87,h=b*.89;
     for(const s of [-1,1]){
       line(X(-w,s*h),X(s*1.8-2,s*h),.8,2.9+i%3*.47,'carton');
       line(X(s*1.8+2,s*h),X(w,s*h),.8,2.9+i%3*.47,'carton');
       line(X(s*w,-h+.36),X(s*w,-1.65),.8,2.55,'carton');
       line(X(s*w,1.65),X(s*w,h-.36),.8,s===1&&i%2?.66:2.55,'tape',!(s===1&&i%2));
     }
   }
 });
 if(city)for(const [x,y,u,v] of [[-60,-4,-48,-6],[-30,8,-26,14],[-9,-30,-7,-19],[23,15,26,29],[44,4,48,9],[60,-22,63,-12],[-16,-9,-19,2],[15,-7,14,8]])
   line([x,y],[u,v],1.2,2.6,'carton');
 const gap=(p:V2[],x:number,y:number)=>Math.min(...p.map(([ax,ay],i)=>{
   const [bx,by]=p[(i+1)%p.length];return dist(x,y,...closestOnSeg({ax,ay,bx,by},x,y));
 }));
 const lake=snow?rooms[1].poly:undefined;
 // Poisson spacing preserves flanking lanes and keeps random props off the roads.
 for(let i=0;i<3000;i++){
   const x=Math.round(rand()*1460-730)/10,y=Math.round(rand()*880-440)/10;
   if(!inPoly(boundary,x,y)||gap(boundary,x,y)<2.5||lake&&inPoly(lake,x,y)||Math.hypot(x,y)<4)continue;
   if(solids.some(s=>inPoly(s.poly,x,y)||gap(s.poly,x,y)<2.6))continue;
   if(props.some(p=>dist(x,y,p.x,p.y)<(city?5.2:snow?6.1:6.7)))continue;
   const low=rand()<(city?.32:snow?.20:.33)&&!(snow&&y< -26||!snow&&x< -47&&y>11);
   const k=city?(low?'parcel':'stacked'):snow?(low?'drift':'pine'):(low?'pebble':'shrub');
   props.push({x,y,k:'br_'+k,r:rand()*6.28,s:.78+rand()*.45});
 }
 // Turn low props along the exposed banks into full-height shelter.
 if(!city&&!snow)for(const p of props)if(p.k==='br_pebble'&&Math.abs(p.x-13)<16)p.k='br_shrub';
 return {id,name,feature,featureName,blurb,rooms,props,lamps,solids,royale:{round:345,sight:snow?19:city?16:17,exposed:lake},
   ambient:snow?'#a5b8ea':'#a288ad',key:'#ffe3ac',outside:'#252143',button:origin,spawnR:2,stations:[],cams:[],vents:[],tasks:[],camDesk:origin,
   fix:{lights:origin,radio:origin,hold:[origin,origin],purge:[origin,origin]},sabNames:{lights:'',radio:'',hold:'',purge:''}};
}
export const markers=Object.values(sites).flat().map(s=>'br_'+s[5]);
