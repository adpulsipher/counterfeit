import { profile as p, owns, save } from '../client/profile';
import { periods, toys } from '../client/album';
import { SERIES } from '../data/series';
import { ITEM, ITEMS, SEASONS, forSale, itemKey, seasonEnd } from '../data/items';
import { h, fill, sheet, coin } from './dom';
import type { App } from './app';

const titles=['Apprentice','Collector','Arcade ace','Clockmaker','Toymaker'];
export const themes=['#504690','#17655f','#9a365d','#87451e','#3a2670','#d9433b','#e0952c','#1f7a72'];
const TRACK=[['flake','antlers','snowman'],['fan','bloom','koi'],['sun','sunhat','crab'],['leaf','pumpkin','hedgehog']];
export function rank(xp:number){
  const tier=Math.floor(xp/250);
  return (tier>=20?'Prestige '+Math.floor(tier/20)+', ':'')+'Level '+(1+tier%20);
}
import { contribute } from '../factory/view';
import { played } from '../factory/tycoon';
export function recordRound(toy:string,won:boolean,tasks:number,kills:number,mode='classic'){
  contribute(won);
  played(p.works,won,mode);
  const a=p.album;
  periods(a);
  const before=Math.floor(a.xp/250);
  a.xp+=100+Number(won)*50+10*tasks+15*kills;
  a.mastery[toy]=(a.mastery[toy]||0)+1;
  for(const key of ['day','week','season'] as const){
    a[key].games++; a[key].tasks+=tasks; a[key].wins+=Number(won);
  }
  a.boxes+=Math.floor(a.xp/250)-before;
  save();
}
const badges=()=>[
  ['First wind',p.stats.games,1,'game'],
  ['Winning streaks',p.stats.wins,5,'wins'],
  ['Helping hands',p.stats.tasks,25,'tasks'],
  ['Loose springs',p.stats.breaks,10,'breaks'],
  ['Arcade star',p.album.taps,15,'hits in a run'],
  ['Ribbon collector',p.owned.length,15,'unlocks'],
  ['Master maker',p.album.xp,5000,'XP']
] as const;
export const trophies=()=>badges().filter(([,v,n])=>v>=n).length;
const MEDAL:Record<string,string>={'First wind':'↻','Winning streaks':'♛','Helping hands':'✔','Loose springs':'⚡','Arcade star':'★','Ribbon collector':'❀','Master maker':'✦'};
const btn=(t:string,fn:()=>void)=>h('button.btn.quiet',{onclick:fn},t);
function reveal(app:App,done:()=>void){
  const a=p.album;
  if(!a.boxes)return;
  const pool=ITEMS.filter(i=>forSale(i)&&!owns(itemKey(i.slot,i.id)));
  const item=pool[Math.floor(Math.random()*pool.length)];
  a.boxes--;
  if(item)p.owned.push(itemKey(item.slot,item.id));else {p.buttons+=150;p.stats.earned+=150;}
  save();done();
  if(item){app.showcase(item,item.rarity[0].toUpperCase()+item.rarity.slice(1),done);return;}
  const body=h('div.giftStage',null,h('div.giftSun'),h('div.giftBox',null,h('i'),h('b',null,'?')),
    h('div.giftPrize',null,coin(),h('h2',null,'150 buttons'),h('div',null,'You already own everything in the box')));
  sheet('Mystery box',body,{cls:'small'});
}
export function openProgress(app:App){
  const root=h('div.journal'),a=p.album;
  periods(a);
  let tab='Quests';
  const choices=['Quests','Badges','Mastery','Sets'];
  function paint(){
    const list=h('div.journalList');
    const cycle=(k:'banner'|'title')=>{a[k]=(a[k]+1)%(k==='banner'?themes.length:titles.length);save();paint();};
    fill(root,h('section.playerCard',{class:'c'+a.banner,style:'--card:'+themes[a.banner]},
      h('img',{src:app.engine.itemThumb(ITEM['toy:'+p.cos.toy],p.cos),alt:''}),
      h('div',null,h('h2',null,p.name),h('b',null,titles[a.title]+', '+rank(a.xp).replace('Level','level')),
      h('progress',{max:250,value:a.xp%250}),h('small',null,(250-a.xp%250)+' XP until your next box')),
      h('div',null,btn('Title',()=>cycle('title')),btn('Background',()=>cycle('banner')))),
      h('div.journalBar',null,h('b',null,coin(),' '+p.buttons),h('span',null,p.stats.wins+' wins in '+p.stats.games+' games'),
      h('button.btn.lamp',{disabled:!a.boxes,onclick:()=>reveal(app,paint)},a.boxes?a.boxes>1?'Open a box ('+a.boxes+')':'Open your box':'No boxes yet')),
      h('div.journalBar',null,choices.map(c=>h('button',{onclick:()=>{tab=c;paint()},'aria-pressed':String(tab===c)},c))),list);
    function quest(name:string,v:number,n:number,desc:string,key:string,amount:number,box=0,reward?:string,medal=''){
      const period=key==='day'||key==='week'||key==='season'?a[key]:null;
      const claimed=period?period.claimed:a.claims.includes(key);
      const prize=reward&&!owns(reward)?ITEM[reward].name:box?(box>1?box+' boxes':'1 box'):amount+' buttons';
      list.append(h('div.questRow',null,medal?h('span.medal',{class:claimed||v>=n?'won':'','aria-hidden':'true'},medal):null,h('div',null,h('b',null,(claimed?'★ ':'')+name),
        h('small',null,Math.min(n,v)+'/'+n+' '+desc),h('progress',{max:n,value:Math.min(n,v)})),
        h('button.btn.lamp',{disabled:claimed||v<n,onclick:()=>{
          if(period)period.claimed=true;else a.claims.push(key);
          if(reward&&!owns(reward))p.owned.push(reward);
          else {p.buttons+=amount;p.stats.earned+=amount;a.boxes+=box;}
          save();paint();
        }},claimed?'Claimed':v<n?prize:'Claim '+prize)));
    }
    if(tab==='Quests'){
      quest('Daily wind-up',a.day.games,2,'games today','day',90);
      quest('Weekly workshop',a.week.tasks,15,'tasks this week','week',0,2);
      const id=a.season.start,ends=new Date(seasonEnd()).toLocaleDateString(undefined,{month:'long',day:'numeric',timeZone:'UTC'});
      list.append(h('h3',null,SEASONS[id%4]),h('p.mut',null,'Win games before '+ends+' to earn this season’s toys. They leave the shop when it ends.'));
      TRACK[id%4].forEach((q,i)=>{const n=[3,8,15][i],slot=(['key','hat','pal'] as const)[i];quest(ITEM[slot+':'+q].name,a.season.wins,n,'wins this season','season:'+id+':'+q,[150,250,400][i],0,slot+':'+q,['❄✿☀☘'[id%4],'★','♛'][i]);});
      list.append(h('p.mut',null,'Daily reset at midnight UTC. Weekly reset on Monday. Every 20 levels grants prestige. Boxes always give an unowned item while available.'));
    } else if(tab==='Badges') {
      for(const [name,v,n,d] of badges())quest(name,v,n,d,'badge:'+name,100,0,undefined,MEDAL[name]);
    } else if(tab==='Sets'){
      for(const name of SERIES){
        const set=toys.filter(i=>i.series===name);
        quest(name,set.filter(i=>owns('toy:'+i.id)).length,set.length,'toys','set:'+name,0,3);
      }
      quest('Full toy shelf',toys.filter(i=>owns('toy:'+i.id)).length,toys.length,'toys','complete',1000);
    } else {
      list.append(h('p.mut',null,'Play five games as one toy to earn Collector’s foil, and twenty for Master’s prism. Neither is ever sold. After that, each toy you master pays buttons.'));
      for(const i of toys.filter(i=>owns('toy:'+i.id))){
        quest(i.name,a.mastery[i.id],5,'games','shine:'+i.id,180,0,'finish:foil');
        quest('Master the '+i.name,a.mastery[i.id],20,'games','master:'+i.id,500,0,'finish:prism');
      }
    }
  }
  paint();sheet('My rewards',root);
}
