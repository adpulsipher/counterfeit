import type { App } from './app';
import { album, toys } from '../client/album';
import { profile as p, owns, save } from '../client/profile';
import { bedroom, type Display } from '../render/bedroom';
import { cleanCos, ITEM, ITEMS } from '../data/items';
import { coin, copy, fill, h, sheet } from './dom';
import { openProgress, rank, trophies } from './rewards';
import './room.css';
import { openShop } from './shop';

export {openProgress,recordRound} from './rewards';
let current:ReturnType<typeof bedroom>|undefined;
export function renderRoom(dt:number){
  if(!current)return false;
  current.frame(dt);
  return true;
}
function localRoom():Display{
  const a=p.album;
  const available=toys.filter(i=>owns('toy:'+i.id)).map(i=>i.id);
  const lineup=Array.from(new Set([...a.display,...available])).filter(id=>available.includes(id)).slice(0,6);
  return {design:a,name:p.name,rank:rank(a.xp),cosmetics:p.cos,awards:trophies(),toys:lineup,
    pets:ITEMS.filter(i=>i.slot==='pal'&&i.id!=='none'&&owns('pal:'+i.id)).map(i=>i.id).slice(0,5)};
}
function roomCode(){
  const d=localRoom(), {wall,wood,light,rug,furniture}=d.design;
  return 'TOY1'+btoa(unescape(encodeURIComponent(JSON.stringify({...d,design:{wall,wood,light,rug,furniture}}))));
}
function visitor(raw:string):Display{
  if(!raw.startsWith('TOY1')||raw.length>5000)throw Error();
  const j=JSON.parse(decodeURIComponent(escape(atob(raw.slice(4)))));
  const valid=(a:any,s:string,n:number)=>a.filter((v:unknown)=>typeof v==='string'&&ITEM[s+':'+v]).slice(0,n);
  return {name:String(j.name).slice(0,12),rank:String(j.rank).slice(0,28),cosmetics:cleanCos(j.cosmetics),toys:valid(j.toys,'toy',6),
    pets:valid(j.pets,'pal',5),design:album(j.design),awards:Math.max(0,Math.min(7,Number(j.awards)||0))};
}
const control=(title:string,onclick:()=>void,lamp=false)=>h('button.btn',{class:lamp?'lamp':'quiet',onclick},title);
function arcade(){
  const root=h('div.arcadeCase');
  const panel=sheet('Pocket arcade',root);
  let timer=0;
  function score(v:number,tap:boolean){
    clearInterval(timer);
    const key=tap?'taps':'best';
    const best=p.album[key];
    p.album[key]=Math.max(v,best);
    save();
    fill(root,h('h2',null,v>best?'New record!':'Round over'),h('p',null,v+' points. Your best is '+p.album[key]+'.'),control('Play again',tap?reflex:memory,true),control('Other games',select));
  }
  function reflex(){
    const board=h('div.arcadeTiles'), clock=h('h3');
    let points=0,active=4;
    const end=performance.now()+15000;
    function draw(){
      fill(board,...Array.from({length:9},(_,i)=>h('button',{onclick:()=>{
        if(performance.now()>=end)return;
        points=Math.max(0,points+(active===i?1:-1));active=(active+1+Math.floor(Math.random()*8))%9;draw();
      },'aria-label':'Tile '+(i+1)},active===i?coin():null)));
    }
    fill(root,clock,h('p',null,'Tap the moving button. Misses cost one point.'),board);
    draw();
    timer=window.setInterval(()=>{
      if(!panel.el.isConnected)return clearInterval(timer);
      const t=Math.ceil((end-performance.now())/1000);
      clock.textContent=points+' points, '+t+' s left';
      if(t<=0)score(points,true);
    },80);
  }
  function memory(){
    const board=h('div.arcadeTiles.echo'),clock=h('h3');
    const seq:number[]=[];
    let cursor=0,ready=false;
    const pads=['Sun','Moon','Star','Cloud'].map((name,i)=>control(name,()=>{
      if(!ready)return;
      if(i!==seq[cursor++]){ready=false;score(seq.length-1,false);return;}
      if(cursor===seq.length)next();
    }));
    function next(){
      ready=false;cursor=0;seq.push(Math.floor(Math.random()*4));clock.textContent='Watch closely. Round '+seq.length;
      let step=0;
      timer=window.setInterval(()=>{
        if(!panel.el.isConnected)return clearInterval(timer);
        pads.forEach(el=>el.classList.remove('lit'));
        if(step>=seq.length*2){clearInterval(timer);ready=true;clock.textContent='Your turn';return;}
        if(step%2===0)pads[seq[step/2]].classList.add('lit');
        step++;
      },344);
    }
    board.append(...pads);fill(root,clock,h('p',null,'Repeat the pattern in order.'),board);next();
  }
  function select(){fill(root,control('Button rush (best '+p.album.taps+')',reflex,true),control('Echo (best '+p.album.best+')',memory));}
  select();
}
export function openRoom(app:App){
  if(current)return;
  const root=h('div.toyBedroom'), a=p.album;
  let visit:Display|undefined;
  const close=()=>{
    current?.dispose(); current=undefined; root.remove();document.body.classList.remove('visiting');
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);
    window.removeEventListener('blur',blur);
    app.menu();
  };
  function key(e:KeyboardEvent){
    if(document.querySelector('.veil:not(.out)')){blur();return;}
    if(e.code==='Escape'&&e.type==='keydown'){close();return;}
    if(e.type==='keydown')current?.keys.add(e.code);else current?.keys.delete(e.code);
  }
  function blur(){current?.keys.clear()}
  function draw(){
    const d=visit||localRoom();
    current?.dispose();current=bedroom(app.engine,d);
    const bar=h('div.roomDock',null,visit?control('My room',()=>{visit=undefined;draw()},true):[
      control('Decorate',decorate,true),control('Shelf',shelf),control('Shop',()=>{close();openShop(app)}),control('Friends',friends)],
      control('Arcade',arcade),control('Zoom',()=>current?.zoom()));
    fill(root,h('div.roomHead',null,control('Done',close),
      h('div.roomPlate',null,h('b',null,d.name+'’s room'),h('small',null,d.rank+', '+d.awards+' of 7 trophies')),
      control('Rewards',()=>openProgress(app))),
      h('div.roomFoot',null,h('p',null,matchMedia('(pointer:coarse)').matches?'Tap the floor to walk':'Click the floor or use WASD to walk'),bar));
  }
  function decorate(){
    const list=h('div.decoration');
    const options={wall:['Harbour','Pine','Berry','Cocoa'],wood:['Cherry','Plum','Honey'],rug:['Ocean','Forest','Rose','Spice'],light:['Amber','Ice','Pink'],furniture:['Daybed','Bunks','Canopy']};
    const labels={wall:'Wallpaper',wood:'Timber',rug:'Rug',light:'Lamp',furniture:'Bed'};
    function paint(){
      fill(list,...(Object.keys(options) as (keyof typeof options)[]).map(k=>h('div',null,h('b',null,labels[k]),
        h('div',null,options[k].map((label,i)=>h('button',{'aria-pressed':String(i===a[k]),onclick:()=>{
          a[k]=i;save();draw();paint();
        }},label))))));
    }
    paint();sheet('Decorate',list,{cls:'roomEdit'});
  }
  function shelf(){
    if(visit)return;
    const body=h('div');
    let slot=0;
    function paint(){
      const show=localRoom().toys;
      fill(body,h('p',null,'Choose a shelf spot, then select a toy.'),
        h('div.shelfTabs',null,Array.from({length:show.length},(_,i)=>h('button',{onclick:()=>{slot=i;paint()},'aria-pressed':String(slot===i)},String(i+1)))),
        h('div.shelfList',null,toys.filter(t=>owns('toy:'+t.id)).map(i=>h('button',{'aria-pressed':String(show[slot]===i.id),onclick:()=>{
          const from=show.indexOf(i.id);
          if(from>=0&&show[slot])show[from]=show[slot];
          show[slot]=i.id;a.display=Array.from(new Set(show));save();draw();paint();
        }},h('img',{src:app.engine.itemThumb(i,p.cos),alt:''}),i.name))));
    }
    paint();sheet('Display shelf',body);
  }
  function friends(){
    const input=h('textarea',{maxlength:5000,placeholder:'Paste a room code',rows:3}),msg=h('p.mut');
    const panel=sheet('Visit a friend',h('div.arcadeCase',null,h('p',null,'Share a snapshot of your display, decor and trophies. Only copy this code to friends you choose.'),
      control('Copy my room code',()=>copy(roomCode(),'Room code copied')),input,msg,control('Visit room',()=>{
        try{visit=visitor(input.value.trim());panel.close();draw();}catch{msg.textContent='That room code is incomplete or invalid.';}
      },true)));
  }
  root.addEventListener('pointerdown',e=>{
    if(e.target!==root)return;
    const hit=current?.point(e.clientX,e.clientY);
    if(hit==='arcade')arcade();else if(hit==='shelf')shelf();
  });
  document.getElementById('ui')!.append(root);document.body.classList.add('visiting');
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',blur);
  draw();
}

