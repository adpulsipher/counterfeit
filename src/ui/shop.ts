import type { App } from './app';
import { toyshop } from '../render/toyshop';
import { profile as p, owns, save } from '../client/profile';
import { ITEMS, PRICE, RARITY_COLOR, SEASONS, SLOTS, forSale, itemKey, seasonId, type Item, type Slot } from '../data/items';
import { coin, fill, h, icon, toast } from './dom';
import { openRoom } from './room';
import { sfx } from '../audio/sfx';

let shop:ReturnType<typeof toyshop>|undefined, tick:(()=>void)|undefined;
export function renderShop(dt:number){if(!shop)return false;shop.frame(dt);tick?.();return true;}

/** Twelve things a day, the same for everyone. Things you do not own yet come first. */
export function window12(day=Math.floor(Date.now()/86400000)):Item[]{
  let s=day*7919+13;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
  const pool=(f:(i:Item)=>boolean)=>ITEMS.filter(i=>!i.free&&i.id!=='none'&&forSale(i)&&f(i)).map(i=>[+owns(itemKey(i.slot,i.id))+r(),i] as const).sort((a,b)=>a[0]-b[0]).map(q=>q[1]);
  const of=(k:Slot,n=1)=>pool(i=>i.slot===k&&i.season===undefined).slice(0,n),season=pool(i=>i.season!==undefined);
  const list=[...of('toy',4),...of('aura'),...of('finish'),...of('hat'),...of('key'),...of('pal'),...of('finisher'),...season.slice(0,2)];
  return list;
}
export function openShop(app:App){
  if(shop)return;
  const root=h('div.toyBedroom.shopFloor'),stock=window12();
  const purse=h('span.purse'),card=h('div.shopCard.panel'),tags=stock.map(()=>h('div.tagline'));
  const paintPurse=()=>fill(purse,coin(),String(p.buttons));let shown='';
  const close=(then?:()=>void)=>{
    shop?.dispose();shop=undefined;tick=undefined;root.remove();document.body.classList.remove('visiting');
    window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',blur);
    app.menu();then?.();
  };
  // A new toy takes the place of one designed in the workshop.
  const dressed=(i:Item)=>{const c={...p.cos,[i.slot]:i.id};if(i.slot==='toy')delete c.build;return c;};
  const buy=(i:Item)=>{
    const c=PRICE[i.rarity],k=itemKey(i.slot,i.id);if(owns(k)||p.buttons<c)return;
    p.buttons-=c;p.owned.push(k);p.cos=dressed(i);save();sfx.buy();shown='';
    app.showcase(i,'New in your collection',()=>{shop?.dispose();shop=toyshop(app.engine,p.cos,stock);paintPurse();shown='';});
  };
  const wear=(i:Item)=>{p.cos=dressed(i);save();shown='';shop?.dispose();shop=toyshop(app.engine,p.cos,stock);toast(i.name+' is on.');};
  function act(){
    const d=shop?.door;if(d){close(()=>d.k==='room'?openRoom(app):app.wardrobe());return;}
    const i=stock[shop?.near??-1];if(!i)return;if(owns(itemKey(i.slot,i.id)))wear(i);else buy(i);
  }
  function key(e:KeyboardEvent){
    if(document.querySelector('.veil:not(.out),.unboxing')){blur();return;}
    if(e.type==='keydown'){if(e.code==='Escape')return close();if(e.code==='KeyE'&&!e.repeat)return act();shop?.keys.add(e.code);}else shop?.keys.delete(e.code);
  }
  function blur(){shop?.keys.clear();}
  shop=toyshop(app.engine,p.cos,stock);paintPurse();
  tick=()=>{
    const s=shop!;
    tags.forEach((el,i)=>{const [x,y,on]=s.label(i);el.style.display=on?'':'none';el.classList.toggle('on',s.near===i);el.style.transform=`translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;});
    const d=s.door,i=stock[s.near],sig=(d?.k||'')+(i?itemKey(i.slot,i.id):'')+p.buttons+p.owned.length;if(sig===shown)return;shown=sig;
    stock.forEach((it,n)=>fill(tags[n],owns(itemKey(it.slot,it.id))?h('b',null,'Yours'):[coin(),String(PRICE[it.rarity])]));
    if(d){fill(card,h('span',null,h('b',null,d.name),h('small',null,'Through this door')),h('button.btn.lamp',{onclick:act},'Go in'));return;}
    if(!i){fill(card,h('span',null,h('b',null,SEASONS[seasonId()%4]),h('small',null,'Walk up to anything on a stand. New things arrive every day.')));return;}
    const own=owns(itemKey(i.slot,i.id)),short=PRICE[i.rarity]-p.buttons,on=p.cos[i.slot]===i.id;
    fill(card,h('span',null,h('b',null,i.name),h('small',{style:'--rc:'+RARITY_COLOR[i.rarity]},i.rarity[0].toUpperCase()+i.rarity.slice(1)+' '+SLOTS.find(q=>q.id===i.slot)!.name.toLowerCase().replace(/(sh)es$/,'$1').replace(/s$/,'')+(i.season!==undefined?', this season only':''))),
      own?h('button.btn.lamp',{disabled:on,onclick:()=>wear(i)},on?'Wearing it':'Wear it'):h('button.btn.lamp',{disabled:short>0,onclick:()=>buy(i)},short>0?short+' more needed':['Buy for ',coin(),String(PRICE[i.rarity])]));
  };
  root.append(...tags,h('div.roomHead',null,h('button.btn.quiet',{onclick:()=>close()},icon('back'),'Leave'),h('div.roomPlate',null,h('b',null,'Toy shop'),h('small',null,SEASONS[seasonId()%4])),purse),h('div.roomFoot',null,card));
  root.addEventListener('pointerdown',e=>{if(e.target===root)shop?.point(e.clientX,e.clientY);});
  document.getElementById('ui')!.append(root);document.body.classList.add('visiting');
  window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',blur);
}
