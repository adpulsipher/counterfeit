import { type FloorStyle, type WallStyle, type MapDef, type RoomDef, oct, circ, way, rect } from './types';
import type { V2 } from '../core/geom';
import { playroom } from './playroom';
import { LOOK } from './look';

export const destinations = ['pirate','space','dinosaur','city','haunted','candy','water','arcade','market','west'] as const;
export type Destination = typeof destinations[number];

/**
 * One line per room: name | what people call it | symbol | colour | floor | big prop, small prop, middle prop.
 * The first room is the meeting room. Every room has its own colour, floor and furniture, so it is easy to say where you were.
 */
interface Theme {
  name:string; title:string; hint:string; wall:WallStyle; shine:string; outside:string; ambient:string;
  rooms:string[];
  /** Middle of each room, and optionally its half width and half height. */
  at:[number,number,number?,number?][];
  shape:'oct'|'box'|'round'; hall:number; floor:FloorStyle; halls:string;
  /** Extra corridors that do not run from room to room. */
  lanes?:[number,number,number,number][];
  /** Rooms joined by walk-on pads, two by two. */
  warp?:number[];
}
const themes:Record<Destination,Theme>={
  pirate:{name:'Pirate Ship',title:'High tide',wall:'planks',shine:'#ffd567',outside:'#12324a',ambient:'#676c91',
    hint:'The deck rolls with the waves, and the tide floods the Cargo Hold and the Brig: wading is slow. Step into a gold cannon ring to be fired across the ship.',
    rooms:['Main Deck|deck,middle,ship|shipping|#ffb35c|plank|helm,barrel','Forecastle|fore,bow,front|lookout|#8fd3ff|wood|anchor,telescope,crate','Bow Cannons|front cannons,bow guns|fuses|#ff6a55|plank|cannon,barrel',
      'Galley|kitchen,cook|kiln|#ff9ab0|tile|stove,barrel','Treasure Vault|treasure,vault,gold|chest|#ffd23f|stone|treasure,trunk,treasure','Cargo Hold|cargo,hold|trunks|#4fd0c4|wood|crate,barrel,crate',
      'Brig|jail,cells,prison|wiring|#a9b0c8|stone|cage,barrel','Stern Cannons|back cannons,stern,stern guns|fuses|#c78bff|plank|cannon,crate','Chart Room|charts,map room,maps|rug|#9be36b|chart|globe,telescope,table'],
    at:[[0,0,9,7],[37,0],[20,-11],[20,11],[2,21,7],[-17,20,7],[-36,13],[-18,-11],[-36,-6]],shape:'oct',hall:4.2,floor:'plank',
    halls:'0-2 0-3 2-1 3-1 3-4 4-0 4-5 5-0 5-6 6-8 8-7 7-0 7-2',warp:[2,7,3,6]},
  space:{name:'Space Station',title:'Rotating corridor',wall:'pegboard',shine:'#79faff',outside:'#0b0a26',ambient:'#5f6a9c',
    hint:'The spin tunnel turns every 20 seconds and sends you to different labs. You float outside the core, and paired airlocks cross the whole station.',
    rooms:['Gravity Core|core,gravity,middle|hub|#79e4ff|metal|pod,battery','Observation|window,obs|sky|#b9a4ff|velvet|telescope,globe,telescope','Starboard Lock|right airlock,starboard|wiring|#ff9d4d|hazard|rocket,battery',
      'Hydroponics|plants,garden,hydro|birdcage|#7de36b|grass|planter,fern,planter','Radio Array|radio,dishes|fuses|#ffe14f|checker|dish,battery,dish','Moon Dock|dock,moon,rocket bay|depot|#e8ecff|dust|rocket,crate,rocket',
      'Port Lock|left airlock,port|wiring|#ff6f8f|hazard|pod,battery','Cryo Lab|cryo,freezer,ice lab|quality|#5fd0ff|tile|pod,battery,pod','Solar Array|solar,panels|springs|#ffb12e|metal|solar,battery,solar'],
    at:[[0,0,7.6,7.6],[18,-18],[38,-18],[36,0],[38,18],[18,18],[-34,15],[-19,0],[-34,-15]],shape:'oct',hall:4.2,floor:'metal',
    halls:'0-1 0-5 1-2 2-3 3-4 4-5 0-7 7-8 7-6 8-6 8-1',warp:[2,6]},
  dinosaur:{name:'Dinosaur Island',title:'Eruption',wall:'bricks',shine:'#ff9950',outside:'#1d3a44',ambient:'#676c91',
    hint:'Wind-up dinosaurs roam the paths and shove toys aside. When the volcano glows, leave the crater: the eruption throws everyone out.',
    rooms:['Crater Camp|crater,camp,volcano|kiln|#ff7b3d|lava|boulder,crate','Egg Nest|eggs,nest|birdcage|#ffe9b0|dust|nest,fern,nest','Lagoon|pond,lake|sky|#4fc8ff|tile|palm,duck,duck','Raptor Rock|raptors,rock|lookout|#c79a72|stone|boulder,fern,boulder',
      'Ferns|jungle,forest,plants|wood|#58d66a|grass|palm,fern,fern','Tidal Flats|beach,flats,sand|springs|#ffd58a|dust|palm,ball,boat','Fossil Bed|fossils,bones|quality|#efe6d2|cork|fossil,crate,fossil','Swamp|bog,mud|mirrors|#a48cff|splat|fern,fern,palm','Lookout|tower,view|lookout|#ff8fa8|wood|tower,telescope'],
    at:[[0,0,8.4],[-5,-22],[17,-18],[32,-2],[21,17],[0,22],[-21,16],[-32,-3],[-23,-19]],shape:'round',hall:4.8,floor:'grass',
    halls:'0-1 0-2 0-4 0-6 0-7 2-3 3-4 4-5 5-6 7-8 8-1'},
  city:{name:'Toy City',title:'Rush hour',wall:'blocks',shine:'#ffdf72',outside:'#1e2549',ambient:'#676c91',
    hint:'Cars circle the square and buses run up and down the avenues, so look both ways. The lift pads take you up to the two roofs.',
    rooms:['Town Square|square,middle,fountain|hub|#ffd65a|stone|tree,hydrant','North Station|station,trains|depot|#6fb6ff|checker|bench,signal','Sky Roof|right roof,east roof|sky|#c4a2ff|metal|tower,hydrant','Garage|cars,parking|assembly|#ff9a3d|hazard|taxi,pump','Fire Hall|fire station,fire,firehouse|chimney|#ff5548|tile|firetruck,hydrant,hydrant',
      'Main Street|street,road|shipping|#c9d0e0|cork|tree,hydrant','West Roof|left roof|sky|#ff94cf|metal|tower,battery','Taxi Rank|taxis,taxi,cabs|depot|#ffe83d|checker|taxi,hydrant','Library|books|rug|#6fdc8c|rug|shelf,bookpile,bookpile'],
    at:[[0,0,7.4,7.4],[0,-20,7],[25,-20,6.4],[25,0],[25,20],[0,20,7],[-25,20,6.4],[-25,0],[-25,-20]],shape:'box',hall:5.8,floor:'track',
    halls:'1-2 2-3 3-4 4-5 5-6 6-7 7-8 8-1 0-1 0-3 0-5 0-7',warp:[1,2,5,6]},
  haunted:{name:'Haunted Dollhouse',title:'Poltergeist',wall:'books',shine:'#81ffc9',outside:'#241837',ambient:'#564573',
    hint:'The furniture moves on its own and the lights flicker out. The Nursery and the Library are dead ends, unless you know the mirrors are secret passages.',
    rooms:['Ballroom|dance floor,ball,middle|records|#a78bff|checker|candle,candle','Portraits|paintings,gallery,pictures|mirrors|#ff9a62|rug|portrait,candle,portrait','Nursery|baby room,crib|bed|#ff9fd0|stripe|cradle,bear','Music Room|music,piano|records|#7ff0ff|velvet|piano,gramophone,gramophone','Library|books|rug|#7de08a|rug|shelf,bookpile',
      'Cellar|basement|trunks|#c2a078|stone|barrel,barrel,crate','Conservatory|greenhouse,plants|birdcage|#c9f26b|tile|plant,birdcage,plant','Guest Room|guest,bedroom|wardrobe|#6fa8ff|felt|bed,chair,dresser','Mirror Hall|mirrors|mirrors|#f0f0ff|metal|mirror,candle'],
    at:[[0,0,9.5,7],[0,-17.5,8.5],[21,-17.5],[20.5,0],[21,17.5],[0,17.5,8],[-21,17.5],[-20.5,0],[-21,-17.5]],shape:'box',hall:4.2,floor:'velvet',
    halls:'8-1 1-2 0-1 0-3 3-4 0-5 5-6 6-7 7-8 0-7',warp:[2,5,4,8]},
  candy:{name:'Candy Factory',title:'Production line',wall:'crayons',shine:'#ffddb5',outside:'#45243f',ambient:'#676c91',
    hint:'One long conveyor runs through the whole factory and changes direction every 14 seconds. The mixer spins toys round and the chocolate river slows them down.',
    rooms:['Mixing Bowl|mixer,bowl,middle|springs|#ff8fc0|stripe|lolly,lolly','Gum Drops|gum,gumdrops,gumballs|chest|#6fe08a|splat|marblejar,lolly,marblejar','Oven|bakery|kiln|#ff7440|hazard|oven,sacks','Toffee Works|toffee|assembly|#ffb84a|wood|press,barrel,sacks','Chocolate River|chocolate,river,choc|paint|#c98a5e|cork|canes,canes',
      'Sprinkles|sprinkle|craft|#ffe55a|splat|cake,lolly,cake','Packing|boxes,parcels|shipping|#8fc2ff|checker|parcel,parcel','Sugar Mill|sugar,mill|hub|#fff2ee|tile|sacks,canes,sacks','Cooler|fridge,ice,cold|quality|#7de8ff|tile|icebox,canes'],
    at:[[0,0,7.6,7.2],[-31,-19],[-9,-19],[14,-19],[25,0,6.4,6.6],[31,19],[9,19],[-14,19],[-25,0]],shape:'box',hall:4.6,floor:'stripe',
    halls:'1-2 2-3 3-4 4-0 0-8 8-7 7-6 6-5 0-2 0-6'},
  water:{name:'Water Park',title:'White water',wall:'blocks',shine:'#fff4a5',outside:'#114a6b',ambient:'#6f86a8',
    hint:'Climb into a slide ring to shoot across the park. The lazy river carries you clockwise round the outside, and waves sweep the pool in the middle.',
    rooms:['Wave Pool|pool,waves,middle|springs|#5fdcff|tile|umbrella,ball','High Slide|big slide,top slide|sky|#ff6a6a|stripe|shower,ball','Diving Board|diving,board|depot|#ffe14a|checker|lifechair,duck,duck','Coral Bay|coral,reef|birdcage|#ff9a7a|dust|coral,duck,coral','Spa|bath,hot tub|mirrors|#d9b4ff|velvet|bath,candle',
      'Low Slide|small slide,little slide|sky|#ff8fd0|stripe|shower,duck','Lockers|changing room,locker|wardrobe|#8fa6ff|tile|lockers,umbrella,lockers','Splash Zone|splash,sprinklers|paint|#54f0c0|splat|umbrella,ball,shower','Lifeguard|guard,tower|lookout|#ffb04a|wood|lifechair,ball'],
    at:[[0,0,8.6],[0,-23],[16.3,-16.3],[23,0],[16.3,16.3],[0,23],[-16.3,16.3],[-23,0],[-16.3,-16.3]],shape:'round',hall:4.6,floor:'tile',
    halls:'1-2 2-3 3-4 4-5 5-6 6-7 7-8 8-1 0-1 0-3 0-5 0-7',warp:[1,4,5,8]},
  arcade:{name:'Arcade World',title:'Warp zone',wall:'pegboard',shine:'#ff78ee',outside:'#120c32',ambient:'#676c91',
    hint:'Four arms, each ending in a dead end. Run into a glowing cabinet to climb out of a different game on the other side of the arcade.',
    rooms:['High Score|scores,middle,hub|arcade|#ff7ae8|checker|tv,battery','Pinball|flippers|hub|#ff5f6f|stripe|pinball,battery','Raceway|racing,race,cars|depot|#ffb02e|track|racer,battery','Laser Grid|lasers,laser|fuses|#6bff9a|metal|robot,battery','Prize Booth|prizes,prize|chest|#ffe95a|felt|prizes,bear','Claw Machine|claw,grabber|assembly|#ff9fd6|splat|claw,jack',
      'Pixel Maze|pixels,maze|arcade|#b18bff|checker|cubes,cubes','Bonus Zone|bonus|sky|#5fe8ff|velvet|drum,ball','Pachinko|balls|springs|#ff8a4a|hazard|marblejar,jack'],
    at:[[0,0,8,8],[0,-19],[22,-25],[23,0],[29,20],[0,19],[-22,25],[-23,0],[-29,-20]],shape:'oct',hall:4.4,floor:'checker',
    halls:'0-1 1-2 0-3 3-4 0-5 5-6 0-7 7-8',warp:[2,6,4,8,1,5,3,7]},
  market:{name:'Giant Supermarket',title:'Hide in a box',wall:'boxes',shine:'#fff3ab',outside:'#282349',ambient:'#676c91',
    hint:'Anyone can hop into a packing box and hide for a few seconds. Ride the shopping carts round the aisles, or climb the display shelves for a better view.',
    rooms:['Checkout|tills,till,cash,registers|shipping|#ffd84a|checker|till,till','Freezer|frozen,ice|quality|#8fe6ff|tile|freezer,crate','Top Shelf|shelf,high shelf|trunks|#c79bff|wood|parcel,parcel','Produce|fruit,veg,vegetables|birdcage|#8fe04a|grass|fruit,barrel','Bakery|bread|kiln|#ffb36a|cork|bread,barrel','Toy Aisle|toys|chest|#ff6f6f|stripe|shelf,ball',
      'Stockroom|stock,storage,warehouse|wardrobe|#c9b08f|stone|crate,parcel','Cereal Shelf|cereal|trunks|#ffe88f|splat|cereal,parcel','Dairy|milk,cheese|springs|#f4f6ff|checker|icebox,barrel'],
    at:[[0,2,11,6.4],[-30,-34,6.6],[10,-34],[-30,-16,6.6],[-10,-16],[10,-16],[30,-34,6.6],[30,-16,6.6],[-10,-34]],shape:'box',hall:5.8,floor:'track',
    halls:'1-8 8-2 2-6 6-7 7-5 5-4 4-3 3-1 4-8 5-2 0-4 0-5 0-3 0-7'},
  west:{name:'Wild West Town',title:'Gold rush',wall:'planks',shine:'#ffdb86',outside:'#472640',ambient:'#676c91',
    hint:'The train circles the whole town: hop on. Main street runs straight through the Saloon, and the mine carts are a shortcut under it.',
    rooms:['Saloon|bar,pub,middle|records|#ffb04f|plank|table,barrel','Sheriff|jail,police|lookout|#7fb2ff|wood|cage,poster','Gold Mine|gold,top mine|chest|#ffe03d|stone|minecart,crate','Canyon|desert,cactus|wood|#ff8a5a|dust|cactus,cactus','Bank|money,safe|office|#7de08f|checker|safe,barrel','Depot|train station,station,trains|depot|#ff6a62|hazard|crate,signal',
      'Old Mine|bottom mine,mine|chest|#b99aff|stone|minecart,barrel','Stables|horses,stable,barn|birdcage|#f2d38a|cork|horse,hay','Post Office|post,mail|rug|#ffa3c4|tile|mailbox,parcel'],
    at:[[0,0,9,6.6],[-33,-17],[-11,-17],[11,-17],[33,-17],[33,17],[11,17],[-11,17],[-33,17]],shape:'box',hall:5.8,floor:'track',
    halls:'1-2 2-3 3-4 4-5 5-6 6-7 7-8 8-1 0-2 0-6',lanes:[[-33,0,-5,0],[5,0,33,0]],warp:[2,6]}
};

// Keep the familiar control schemes while tying the objectives to each location.
const jobs: Record<Destination, string[]> = {
  pirate:['Tune the sea shanty','Load the cannonballs','Wind the capstan','Mend the mainsail','Deliver the treasure map'],
  space:['Tune the radio beacon','Route the meteorites','Wind the gyro','Patch a spacesuit','Deliver the oxygen tank'],
  dinosaur:['Tune the raptor call','Roll the eggs to safety','Wind the T. rex','Repair the field tent','Deliver the fossil'],
  city:['Tune the car horn','Route the traffic','Wind the town clock','Sew a taxi flag','Deliver the parking pass'],
  haunted:['Tune the haunted piano','Guide the lost spirits','Wind the grandfather clock','Mend the ghost sheet','Deliver the invitation'],
  candy:['Tune the candy jingle','Sort the gumballs','Wind the mixer','Stitch the sugar sack','Deliver the truffles'],
  water:['Tune the pool whistle','Test the slide','Wind the wave motor','Patch the float','Deliver the pool keys'],
  arcade:['Tune the victory theme','Load the pinball table','Wind the claw','Mend the plush prize','Deliver the prize tickets'],
  market:['Tune the till chime','Sort the fruit','Wind the checkout belt','Mend the shopping bag','Deliver the groceries'],
  west:['Tune the saloon piano','Load the gold nuggets','Wind the depot clock','Mend a saddle','Deliver the saddlebag']
};
/** Floors are the room's colour, dimmed for the night light. */
export const mix=(c:string,d:string,k:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-k)+parseInt(d.slice(i,i+2),16)*k).toString(16).padStart(2,'0')).join('');
/** The rails on the train maps go through the middle of these rooms, so nothing may stand there. */
const roofs:Partial<Record<Destination,[number,number,number,number][]>>={city:[[2,.3,.6,2.64],[6,-.3,.6,2.64]],market:[[2,-3.1,2.5,1.6],[7,3.3,2.5,1.6]]};

export function expansion(id:Destination):MapDef {
  const theme=themes[id],{shine,warp=[]}=theme,rail=id==='west'||id==='market',tops=roofs[id]||[];
  const spec=theme.rooms.map(r=>r.split('|')),names=spec.map(r=>r[0]),centers=theme.at.map(([x,y]):V2=>[x,y]);
  const half=theme.at.map(([,,w,h],i)=>[w??(theme.shape==='round'?6.8:6.2),h??(i?6.1:w??6.2)]);
  /** A spot in a room. Every other room is mirrored, so neighbours are not laid out alike. */
  const loc=(i:number,dx:number,dy:number)=>({x:centers[i][0]+dx*(i%2?1:-1)*Math.min(1.28,half[i][0]/(theme.shape==='round'?6.6:5.9)),y:centers[i][1]+dy*Math.min(1.1,theme.shape==='round'?1:half[i][1]/5.9)});
  const cut=(i:number)=>theme.shape==='box'?.5:i?2.2:3;
  const rooms:RoomDef[]=centers.map(([x,y],i)=>{
    const [name,nick,icon,c,floor]=spec[i],key=id+i,[w,h]=half[i];
    LOOK[key]={...LOOK[icon],c};
    return {id:key,name,nick,poly:theme.shape==='round'?circ(x,y,w,24):oct(x-w,y-h,x+w,y+h,cut(i)),floor:floor as FloorStyle,wall:theme.wall,tint:mix(c,'#2b2348',.5),tint2:mix(c,'#2b2348',.66)};
  });
  const base=mix(shine,'#2b2348',.66),base2=mix(shine,'#2b2348',.76);
  const lane=(key:string,x0:number,y0:number,x1:number,y1:number)=>rooms.push({id:id+'h'+key,name:'Walk',hall:true,wall:theme.wall,floor:theme.floor,tint:base,tint2:base2,poly:way(x0,y0,x1,y1,theme.hall)});
  /** Corridors start just inside the room, so there is never a gap at a rounded or cut corner. */
  const reach=(i:number,u:number,v:number)=>{
    const [w,h]=half[i],a=Math.abs(u)||1e-6,b=Math.abs(v)||1e-6;
    return (theme.shape==='round'?w:Math.min(w/a,h/b,(w+h-cut(i))/(a+b)))-2;
  };
  for(const link of theme.halls.split(' ')){
    const [a,b]=link.split('-').map(Number),[x,y]=centers[a],[u,v]=centers[b],L=Math.hypot(u-x,v-y),dx=(u-x)/L,dy=(v-y)/L,j=Math.max(2.4,reach(a,dx,dy)),k=Math.max(2.4,reach(b,dx,dy));
    lane(a+'_'+b,x+dx*j,y+dy*j,u-dx*k,v-dy*k);
  }
  (theme.lanes||[]).forEach((l,i)=>lane('m'+i,...l));
  const gear=id==='space'?{x:18,y:0,r:5.4,period:20,turn:2.4}:undefined;
  if(gear){
    rooms.push({id:'spaceSpin',name:'Spin Tunnel',hall:true,wall:theme.wall,floor:'metal',tint:base,tint2:base2,poly:circ(gear.x,gear.y,gear.r,24)});
    lane('s1',5.6,0,14,0);lane('s2',22,0,32,0);lane('s3',18,-14,18,-3.6);lane('s4',18,3.6,18,14);
  }
  const stations=playroom.stations.map((s,j)=>({...s,...loc(j%8+1,j<8?-3.4:j<16?3.4:-3.4,j<16?-3.4:3.4),r:j<16?0:Math.PI}));
  const props:MapDef['props']=[];
  for(let i=1;i<=8;i++){
    const [a,b,c]=spec[i][5].split(','),roof=tops.some(t=>t[0]===i);
    props.push({k:a,...loc(i,3.6,3.55)});
    if(!roof)props.push({k:b,...loc(i,4.05,1.55),s:.7});
    if(c&&!rail&&!warp.includes(i)&&!roof)props.push({k:c,...loc(i,-1.7,.9),s:.8,r:.48});
  }
  { const [a,b]=spec[0][5].split(','),[w,h]=half[0],round=theme.shape==='round'?.66:.82;
    if(!['candy','city','space','dinosaur'].includes(id))for(const s of [-1,1])props.push({k:a,x:centers[0][0]+s*w*round,y:centers[0][1]-h*round+.4,s:.85},{k:b,x:centers[0][0]+s*w*round,y:centers[0][1]+h*round-.5,s:.75}); }
  const pads=warp.map((from,j)=>({...loc(from,-2.95,1.8),dest:loc(warp[j^1],.4,2.5)}));
  const lamps=centers.map(([x,y],i)=>({x,y,r:i?9:13,c:mix(spec[i][3],'#ffe2b0',.45),i:id==='haunted'?.8:1.08}));
  if(gear)lamps.push({x:gear.x,y:0,r:7,c:shine,i:.9});
  const [t1,t2,t3,t6,t14]=jobs[id],labels:Record<string,string>={t1,t2,t3,t6,t14};
  const line=(i:number,j:number,s:number)=>{const l=Math.min(centers[i][0],centers[j][0])+5.4,r=Math.max(centers[i][0],centers[j][0])-5.4;return {x:l,y:centers[i][1]-1.4,w:r-l,h:2.8,vx:2.6*s,vy:0};};
  const vents:MapDef['vents']=centers.slice(1).map((_,i)=>({id:i,...loc(i+1,1.5,3.75),links:[(i+2)%8,(i+6)%8]}));
  if(id==='market')for(const [i,x,y] of [[1,-2.9,1.4],[3,-2.9,1.4],[4,-2.9,1.4],[6,-2.9,1.4],[8,-2.9,1.4],[0,7.4,-3]] as const)vents.push({id:vents.length,...(i?loc(i,x,y):{x:centers[0][0]+x,y:centers[0][1]+y}),links:[],box:true});
  return {id,name:theme.name,blurb:names[0]+' and eight rooms around it.',featureName:theme.title,feature:theme.hint,
    rooms,props,stations,lamps,tasks:playroom.tasks.map(t=>({...t,name:labels[t.id]??t.name})),ambient:theme.ambient,outside:theme.outside,key:shine,button:{x:centers[0][0],y:centers[0][1]},spawnR:3.3,
    cams:[1,3,5,7].map(i=>({name:names[i],...loc(i,-3,4),h:3.5,tx:centers[i][0],ty:centers[i][1]})),
    camDesk:loc(1,-1.2,-4),fix:{lights:loc(2,-1.3,-4),radio:loc(6,-1.3,-4),hold:[loc(3,1.6,-4),loc(7,1.6,-4)],purge:[loc(4,1.6,-4),loc(8,1.6,-4)]},
    vents,sabNames:{lights:'Lights out',radio:'Radio jammed',hold:'Pressure overload',purge:'Steam leak'},gear,
    train:id==='market'?{path:rect(-30,-34,30,-16),speed:5,stops:[.1,.36,.6,.86],cars:4,dwell:4,out:[0,0]}:id==='west'?{path:rect(-33,-17,33,17),speed:9,stops:[.1,.34,.6,.84],cars:4,dwell:4,out:[0,0]}:undefined,
    belts:id==='candy'?[line(1,2,1),line(2,3,1),line(0,4,-1),line(8,0,-1),line(7,6,1),line(6,5,1)]:undefined,beltPeriod:14,
    moon:id==='haunted'?[0,2,4].map(ph=>({cx:0,cy:0,ax:21,ay:17,px:24,py:13,ph,r:5})):undefined,
    pace:id==='candy'?1.6:undefined,
    zone:{id,centers,pads,shine,half,roofs:tops}};
}
