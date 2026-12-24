import { h, fill, sheet, fmt } from './dom';
import { dances, type Replay } from '../sim/modes';
import { EMOTES, type FromHost } from '../sim/protocol';
import { COLORS } from '../data/items';
import type { Game } from '../client/game';
import { plan } from './plan';
import { Geo } from '../render/geo';
import { toyMat } from '../render/materials';
import * as THREE from 'three';
import type { Stage } from '../render/engine';
import './theater.css';

export function wheel(g:Game,close:()=>void){
  const box=h('div.danceWheel.panel',{role:'group','aria-label':'Emotes and dances'});
  const page=(move:boolean)=>{
    const names=move?dances:EMOTES;
    fill(box,h('button.switchWheel',{onclick:()=>page(!move)},move?'Emoji':'Dances'),
      h('button.wheelClose',{'aria-label':'Close emotes',onclick:close},'×'),
      names.map((n,i)=>{
        const a=i*Math.PI/4;
        return h('button.spoke',{title:n,'aria-label':move?n:'Emote '+n,
          style:'left:'+(50+36*sin(a))+'%;top:'+(50-36*Math.cos(a))+'%',
          onclick:()=>{g.send({k:'emote',e:i+(move?8:0)});close();}},
          move?h('span',null,['↻','✺','☾','ϟ','×','✦','☂','∞'][i]):n,move?h('small',null,n):null);
      }));
  };
  const sin=Math.sin;
  page(true);return box;
}

export function replay(g:Game,r:Replay){
  if(!r.frames.length)return;
  const map=h('div.playback'),status=h('p'),clock=h('b'),slider=h('input',{type:'range',min:'0',max:String(r.frames.length-1),value:'0',step:'1','aria-label':'Round timeline'});
  map.innerHTML=plan(g.map,false,'',g.world);
  const svg=map.querySelector('svg')!,ns='http://www.w3.org/2000/svg';
  const names=r.ids.map(id=>g.player(id)?.name??'Guest');
  const dots=r.ids.map((id,i)=>{
    const group=document.createElementNS(ns,'g'),dot=document.createElementNS(ns,'circle'),label=document.createElementNS(ns,'text');
    dot.setAttribute('fill',COLORS[g.player(id)?.cos.color??0].hex);
    dot.setAttribute('r','1');dot.setAttribute('stroke','#fff');dot.setAttribute('stroke-width','.16');
    label.textContent=names[i];label.setAttribute('y','-1.45');label.setAttribute('style','font:700 1.5px system-ui;text-anchor:middle;paint-order:stroke;stroke:#20132e;stroke-width:.34;fill:white');
    group.append(dot,label);svg.append(group);return group;
  });
  let playing=true;
  const toggle=h('button.btn',{onclick:()=>{if(+slider.value===r.frames.length-1)slider.value='0';playing=!playing;draw();}},'Pause');
  function draw(){
    const row=r.frames[+slider.value];
    clock.textContent=fmt(row[0]);toggle.textContent=playing?'Pause':'Play';
    dots.forEach((m,i)=>{
      m.setAttribute('transform','translate('+row[1+i*3]/4+','+row[2+i*3]/4+')');
      m.setAttribute('opacity',row[3+i*3]?'1':'.26');
    });
    status.textContent=r.events.filter(([time])=>time<=row[0]&&time>row[0]-5).map(([,a,b])=>a===b?names[r.ids.indexOf(a)]+' went out':names[r.ids.indexOf(a)]+' caught '+names[r.ids.indexOf(b)]).join(' · ')||'';
  }
  slider.oninput=()=>{playing=false;draw();};draw();
  const timer=setInterval(()=>{
    if(!playing)return;
    slider.value=String(+slider.value+1);
    if(+slider.value>=r.frames.length-1)playing=false;
    draw();
  },Math.max(70,Math.min(350,16000/r.frames.length)));
  return sheet('Round replay',h('div.replayBox',null,map,h('div.row',null,toggle,slider,clock),status),{cls:'wide',onclose:()=>clearInterval(timer)});
}

/** The last scene before the podium: counterfeits boxed up, or everyone who lost toppling over. */
export function finale(s:Stage,players:Game['players'],m:Extract<FromHost,{k:'over'}>,classic:boolean){
  const lost=players.filter(p=>m.roles[p.id]!==m.win),won=players.filter(p=>m.roles[p.id]===m.win);
  if(classic&&m.win==='toy'&&lost.length){
    s.set('eject',lost.map(p=>p.cos));s.boxLid(0);
    s.script=t=>{
      s.toys.forEach((q,i)=>{const u=Math.max(0,Math.min(1,(t-.25-i*.4)/.75));q.x=(i-(lost.length-1)/2)*.8;q.t.root.position.y=5.5*(1-u*u)-.65*u;q.t.root.visible=u>0&&t<2.3;q.a=Math.PI/2+(1-u)*7;q.wave=u>=1?1:0;});
      s.boxLid(Math.max(0,Math.min(1,(t-1.7)*2.6)));if(t>2.05&&t<2.1)s.fx.burst('confetti',0,.6,'#fff');
    };
    return 3.1;
  }
  const row=[...won],half=Math.ceil(lost.length/2);row.unshift(...lost.slice(0,half));row.push(...lost.slice(half));
  s.set('line',row.map(p=>p.cos));let n=0;
  s.script=t=>s.toys.forEach((q,i)=>{const up=m.roles[row[i].id]===m.win;if(up){q.wave=t>.9?1:0;q.t.root.position.y=t>.9?.22*Math.abs(Math.sin(t*6+i)):0;}else if(t>.5+n*.22&&i===row.indexOf(lost[n])){s.fx.burst(row[i].cos.brk,q.x,q.z,COLORS[row[i].cos.color].hex);n++;}});
  s.late=t=>s.toys.forEach((q,i)=>{const k=lost.indexOf(row[i]);if(k>=0)q.t.dance(4,Math.min(1.4,Math.max(0,t-.5-k*.22)));});
  return 3.3;
}

export function podium(s:Stage,team:Game['players'],result:Extract<FromHost,{k:'over'}>){
  const score=(id:string)=>result.stats[id].place?-result.stats[id].place!:result.stats[id].tasks+result.stats[id].kills*2;
  team.sort((a,b)=>score(b.id)-score(a.id));
  const mvp=team[0];
  if(!mvp)return '';
  team.splice(0,1);team.splice(Math.floor((team.length+1)/2),0,mvp);
  s.set('line',team.map(p=>p.cos));if(team.length<4&&innerHeight>480)s.back=1.5;
  const platforms=s.toys.map((q,i)=>{
    const best=team[i]===mvp;
    const g=new Geo().cyl(.69,.66,.28,0,0,0,best?'#ffad34':'#7560ac')
      .cyl(.665,.661,.041,0,.274,0,best?'#fff4b0':'#b2b6ff',{glow:.41});
    const b=new THREE.Mesh(g.build(),toyMat(true));b.position.set(q.x,0,q.z);
    b.userData.dispose=()=>b.geometry.dispose();s.scene.add(b);s.extra.push(b);
    q.t.react('win');return {b,q,best};
  });
  s.script=t=>platforms.forEach(({b,q,best},i)=>{
    const up=Math.min(1,Math.max(0,(t-i*.045)*2.3));
    b.scale.y=Math.max(.001,(best?1.43:team.length===3&&result.stats[team[i].id].place===2?.85:.49)*up);
    q.t.root.position.y=.316*b.scale.y;
    q.wave=best?1:.37+.27*Math.sin(t*3+i);
  });
  return mvp.name;
}
