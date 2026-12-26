import {applyHistory} from '../data/scars';
import * as T from 'three';
import type { App } from '../ui/app';
import { h,fill,toast } from '../ui/dom';
import { profile,save } from '../client/profile';
import { Toy } from '../render/toy';
import { Geo,gearShape } from '../render/geo';
import { toyMat } from '../render/materials';
import { factory,workshop,week,DESIGNS } from './community';
import { floor,render } from './floor';
import { choices,baseDesign,unpack,pack,parts,palette,secret,wings,type Design,type Part } from './design';
import { openPlay,type Play } from './play';
import './works.css';

let active:((dt:number)=>void)|undefined;
/** Your factory while it is on screen. */
export let mine:Play|undefined;
export function renderFactory(dt:number){if(!active)return false;active(dt);return true;}
export function contribute(won:boolean){
  void factory.send(won?'win':'round').catch(()=>toast('Could not queue factory parts.'));
}

const btn=(text:string,onclick:()=>void,on=false)=>h('button',{class:on?'hot':'',onclick},text);
const note=(text:string)=>h('p',null,text);
const tag=(text:string)=>h('small',null,text);
const tabs=['Mine','Workshop','Showroom','Factory'] as const;
type Tab=typeof tabs[number];
const names:Record<Tab,string>={Mine:'My factory',Workshop:'Workshop',Showroom:'Showroom',Factory:'Shared'};

export function openFactory(app:App,initial:Tab='Mine'){
  if(active)return;
  const e=app.engine,menu=document.querySelector<HTMLElement>('.menu')!;
  const root=h('section.works'),nav=h('nav'),view=h('div.workView'),panel=h('section.workPanel.scroll'),actions=h('div.workActions'),status=h('div.workStatus'),badge=h('div.workBadge');
  let tab:Tab=initial,d=unpack(profile.cos.build)??unpack(workshop.saved()[0])??{...baseDesign};
  let canvas:'badge'|'faceArt'='badge';
  let draft:Design|undefined;
  let page='Parts',paint=2,running=false,angle=.14,t=0,subPage='This week',selectedId='',selectedCode='';
  let factoryScene:ReturnType<typeof floor>|undefined,zone=0,inside=false,level=-1,stamp='',built='',poll=0,marker:HTMLElement|undefined;
  let stampButton:HTMLButtonElement|undefined;
  let hits=0,rest=0,down:undefined|number;
  let toy:Toy|undefined,play:Play|undefined;
  const studio=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,75);
  studio.background=new T.Color('#242045');studio.environment=e.stage.scene.environment;studio.environmentIntensity=.66;
  const light=new T.DirectionalLight(0xfff2df,2.23);light.position.set(2,6,4);
  const rim=new T.DirectionalLight(0x8edaff,2.24);rim.position.set(-3,4,-4);
  studio.add(light,rim,new T.HemisphereLight(0xfff3ff,0xffbfdb,1.57));
  const plinth=new T.Mesh(new Geo().cyl(1.195,1.186,.161,0,-.21,0,'#543a74',{seg:56})
    .cyl(1.128,1.109,.049,0,-.055,0,'#7764b3',{seg:56})
    .tor(1.065,.019,0,.001,0,'#63f4de',{rx:Math.PI/2,glow:.69,seg:64})
    .flat(gearShape(.934,24,.066,.682),.012,0,.004,0,'#65509a',{rx:-Math.PI/2}).build(),toyMat(true));
  studio.add(plinth);
  const sync=async(action:string)=>{
    try{factory.notice='';await factory.send(action);if(factory.notice)toast(factory.notice,'bad');else if(!factory.online&&!factory.alone)toast('Saved offline. Will sync on reconnect.');}
    catch{toast('Storage full. Could not save.');}
  };
  function preview(){
    toy?.dispose();
    const look={...profile.cos,toy:'robot',build:pack(d),hat:'none',face:'classic',pal:'none',aura:'none'};
    applyHistory(look,profile.history);toy=new Toy(look,true);
  }
  // Painting can change the toy many times a second, so rebuild it at most ten times a second.
  let stale=false,builtAt=-1;
  function setToy(){if(toy)stale=true;else build();}
  function build(){
    stale=false;builtAt=t;preview();studio.add(toy!.root);
  }
  function equip(){
    const code=pack(d);
    if(!workshop.save(code))return toast('Storage full. Unable to save.');
    profile.cos={...profile.cos,toy:'robot',build:code,hat:'none',face:'classic'};
    save();toast('Equipped '+unpack(code)!.title);close();
  }
  const keys=(ev:KeyboardEvent)=>{
    if(ev.key==='Escape'){if(ev.type==='keydown'&&!document.querySelector('.veil:not(.out),.unboxing')){ev.preventDefault();close();}return;}
    if(play){if(!(ev.target instanceof HTMLInputElement)){if(/^(Space|Arrow|Tab)/.test(ev.code)&&!document.querySelector('.veil:not(.out),.unboxing'))ev.preventDefault();play.key(ev.code,ev.type==='keydown');}return;}
    if(ev.target instanceof HTMLInputElement||tab!=='Factory')return;
    if(ev.type==='keydown')factoryScene?.keys.add(ev.code);else factoryScene?.keys.delete(ev.code);
  };
  function close(){
    active=undefined;play?.dispose();mine=play=undefined;root.remove();document.body.classList.remove('inWorks');factoryScene?.dispose();toy?.dispose();plinth.geometry.dispose();
    window.removeEventListener('keydown',keys);window.removeEventListener('keyup',keys);window.removeEventListener('blur',blur);window.removeEventListener('pagehide',leave);
    menu.style.visibility='';app.menu();
  }
  const blur=()=>{play?.blur();factoryScene?.keys.clear();},leave=()=>{if(play){profile.works.at=Date.now();save();}};
  function visit(i:number,enter=false){
    zone=i;inside=enter;factoryScene?.visit(i,enter);hits=0;marker=undefined;draw();
  }
  /** What the floor shows. It only needs rebuilding when this changes, not for every part. */
  function scenery(){
    const b=factory.book,i=b.opened.length,from=wings[i-1]?.goal??0,f=wings[i]?(b.total-from)/(wings[i].goal-from):1;
    return [i,Math.floor(f*10),Math.ceil(f*9),b.eventIndex].join();
  }
  function construct(){
    const at=factoryScene?.position.clone(),held=factoryScene?.keys;
    factoryScene?.dispose();factoryScene=floor(e,profile.cos);
    level=factory.book.opened.length;stamp=level+':'+factory.book.total;built=scenery();
    if(zone>=level)inside=false;
    factoryScene.visit(zone,inside,at);
    held?.forEach(k=>factoryScene?.keys.add(k));
  }
  function switchTab(next:Tab){
    if(next==='Showroom'&&tab!=='Showroom')draft=d;
    if(tab==='Showroom'&&next!=='Showroom'&&draft){d=draft;draft=undefined;}
    tab=next;root.classList.toggle('mine',tab==='Mine');
    if(tab==='Mine'){factoryScene?.dispose();factoryScene=undefined;toy?.dispose();toy=undefined;mine=play??=openPlay(app,root);}
    else{play?.dispose();mine=play=undefined;}
    if(tab==='Factory'&&!factoryScene)construct();
    else if(tab!=='Factory'&&tab!=='Mine'){factoryScene?.dispose();factoryScene=undefined;setToy();}
    fill(nav,...tabs.map(n=>btn(names[n],()=>switchTab(n),tab===n)));
    panel.scrollTop=0;if(tab!=='Mine')draw();
  }
  function draw(){
    const top=panel.scrollTop;
    fill(panel);fill(actions);fill(badge);marker=undefined;
    if(tab==='Factory')factoryPanel();
    else if(tab==='Workshop')editor();else gallery();
    panel.scrollTop=top;
  }
  function factoryPanel(){
    const b=factory.book,current=wings[zone],open=zone<b.opened.length;
    const next=wings[b.opened.length];
    const goal=next?.goal??250*(1+Math.floor(b.total/250)),from=next?(wings[b.opened.length-1]?.goal??0):goal-250;
    const progress=h('progress',{max:goal-from,value:Math.min(goal,b.total)-from});
    fill(badge,tag(inside?'Inside':'Assembly line '+(zone+1)),h('strong',null,current.name));
    fill(actions, ...wings.map((q,i)=>btn((i<level?'★ ':'')+q.name,()=>visit(i),zone===i)));
    const users=[...b.scores].sort((a,c)=>c[1]-a[1]).slice(0,5);
    panel.append(tag('Everyone is building'),h('h2',null,next?.name??'Festival power'),
      h('div.partsLine',null,h('b',null,b.total+' / '+goal),' parts'),progress,
      note(next?'Unlock '+next.reward+' and start a double-parts event for everyone.':'The factory is complete! Every 250 parts starts a new festival.'));
    if(!factory.online&&factory.pending())panel.append(note(factory.alone?'These parts are only counted in this browser.':'Includes pending parts. Bonuses and totals are confirmed when you reconnect.'));
    if(factory.now()<b.event)panel.append(h('div.workEvent',null,wings[b.eventIndex].event,h('b',null,'Double parts')));
    panel.append(h('div.rule'),h('h3',null,inside?current.name:'Your shift'),
      note('Each finished match adds 5 parts, or 8 for a win. You’ve contributed '+(b.scores.get(factory.id)||0)+'.'));
    if(open)panel.append(btn(inside?'Build '+current.reward:'Enter '+current.name,()=>{
      if(!inside)return visit(zone,true);
      d=secret(zone);page='Parts';switchTab('Workshop');
    },true));
    else panel.append(note(current.name+' opens at '+current.goal+' parts.'));
    if(inside)panel.append(btn('Return to the floor',()=>visit(zone)));
    else panel.append(note('Tap the floor to move or use WASD and the arrow keys.'));
    const track=h('div.workTrack',null,h('i'),marker=h('span'));
    const strike=btn('Stamp a gear ('+hits+' of 3)',()=>{
      if(t<rest)return;
      const good=Math.abs(Math.sin(t*3.62))<.312;
      hits=good?hits+1:0;
      if(hits===3){hits=0;rest=t+3;void sync('part');toast('Gear complete!');}
      strike.textContent=good?'Stamp a gear ('+hits+' of 3)':'Missed! Try again';
    });
    stampButton=strike;
    panel.append(note('Stamp three times in the mint zone to add a part.'),track,strike,h('div.rule'),h('h3',null,'Founders’ wall'),
      note('You are '+factory.alias(factory.id||'local')));
    if(!users.length)panel.append(note('Be the first to add your maker stamp.'));
    users.forEach(([who,n],i)=>panel.append(h('div.workRank',null,'#'+(i+1)+'  '+factory.alias(who),h('b',null,n+' parts'))));
  }
  function editor(){
    const title=h('input',{value:d.title,maxLength:18,'aria-label':'Toy name',oninput:()=>{d.title=title.value;badge.textContent=d.title;}});
    fill(badge,h('strong',null,d.title));
    fill(actions,btn(running?'Stand still':'Test walk',()=>{running=!running;draw()}),btn('Shuffle',()=>{
      for(const k of parts)d[k]=Math.floor(Math.random()*(k==='head'?5+factory.book.opened.length:choices[k].length));
      d.paint=Math.floor(Math.random()*palette.length);d.trim=(d.paint+4)%palette.length;
      setToy();draw();
    }),btn('Equip',equip,true));
    panel.append(tag('Your workbench'),title,
      h('div.workRow',null,...['Parts','Paint','Motion','Saved'].map(k=>btn(k,()=>{page=k;draw()},page===k))));
    const field=(k:Part)=>{
      const a=choices[k];
      const row=h('div.choiceGrid');
      a.forEach((name,i)=>{
        const locked=k==='head'&&i>4+factory.book.opened.length;
        const b=btn(locked?name+' ('+wings[i-5].goal+' parts)':name,()=>{d[k]=i;setToy();draw()},d[k]===i);
        b.disabled=locked;row.append(b);
      });
      panel.append(h('h3',null,k[0].toUpperCase()+k.slice(1)),row);
    };
    if(page==='Parts'){field('head');field('body');field('arms');field('legs');field('accessory');}
    if(page==='Motion'){field('gait');field('idle');panel.append(note('Test walk shows your stride. Stand still to see your toy’s personality.'));}
    if(page==='Paint'){
      function swatches(label:string,slot:'paint'|'trim'|'ink'){
        const grid=h('div.worksColors');
        palette.forEach((c,i)=>{
          const sw=btn('',()=>{if(slot==='ink')paint=i+1;else d[slot]=i;setToy();draw()},false);
          sw.style.background=c;sw.setAttribute('aria-label',label+' '+c);sw.classList.toggle('picked',slot==='ink'?paint===i+1:d[slot]===i);grid.append(sw);
        });
        panel.append(h('h3',null,label),grid);
      }
      swatches('Shell','paint');swatches('Trim','trim');field('material');swatches('Pixel ink','ink');
      panel.append(h('div.workRow',null,btn('Badge',()=>{canvas='badge';draw()},canvas==='badge'),btn('Face',()=>{canvas='faceArt';draw()},canvas==='faceArt')));
      const pixels=h('div.workPixels',{'aria-label':'Draw '+canvas});
      d[canvas].split('').forEach((v,i)=>{
        const cell=h('span');cell.style.background=palette[parseInt(v,16)-1]||'#231b3b';cell.dataset.i=String(i);pixels.append(cell);
      });
      const brush=(ev:PointerEvent)=>{
        if(ev.type==='pointermove'&&!ev.buttons)return;
        const target=document.elementFromPoint(ev.clientX,ev.clientY) as HTMLElement;
        if(!pixels.contains(target)||target.dataset.i===undefined)return;
        const i=+target.dataset.i;
        if(d[canvas][i]===paint.toString(16))return;
        d[canvas]=d[canvas].slice(0,i)+paint.toString(16)+d[canvas].slice(i+1);
        target.style.background=palette[paint-1]||'#231b3b';setToy();
      };
      pixels.onpointerdown=brush;pixels.onpointermove=brush;
      panel.append(pixels,h('div.workRow',null,btn('Eraser',()=>{paint=0;draw()},!paint),btn('Clear',()=>{d[canvas]='0'.repeat(64);setToy();draw()})));
    }
    if(page==='Saved'){
      const saved=workshop.saved();
      panel.append(h('h3',null,'Your designs ('+saved.length+' of '+DESIGNS+')'));
      if(!saved.length)panel.append(note('Save your first design below. Your saved toys stay on this device.'));
      saved.forEach(code=>panel.append(h('div.workRow',null,btn(unpack(code)!.title,()=>{d=unpack(code)!;setToy();draw()},code===pack(d)),btn('Remove',()=>{workshop.forget(code);draw()}))));
    }
    panel.append(h('div.rule'),h('div.workRow',null,btn('Save design',()=>{toast(workshop.save(pack(d))?'Design saved':'Storage full');draw()}),
      btn('Publish…',()=>{page='Publish';draw()},true)));
    if(page==='Publish'){
      const submitted=factory.book.results(week(factory.now())).some(v=>v.owner===factory.id);
      panel.append(note('Publish '+unpack(pack(d))!.title+' and its badge to '+(factory.cloud?'the showroom that everyone on this site sees':'this server’s showroom')+' under your anonymous maker ID. One entry per week. You cannot take it back.'));
      const send=btn(submitted?'Already entered':'Enter weekly contest',async()=>{
        send.disabled=true;await sync('design.'+pack(d));if(!root.isConnected)return;subPage='This week';selectedId='';switchTab('Showroom');
      },true);
      send.disabled=submitted||!factory.online;panel.append(send);
      if(!factory.online)panel.append(note(factory.alone?'This site has no shared factory yet, so toys cannot be published.':'Connect to a factory server to publish.'));
    }
  }
  function gallery(){
    const b=factory.book,cycle=week(factory.now()),entries=subPage==='This week'?b.results(cycle):b.winners(factory.now());
    panel.append(tag('Made by players'),h('h2',null,'Maker’s choice'),
      note('One vote per maker. Change your pick until Monday at 00:00 UTC. The top toy joins the permanent collection for everyone. Earliest entry wins ties.'),
      h('div.workRow',null,...['This week','Winners'].map(n=>btn(n,()=>{subPage=n;selectedId='';draw()},subPage===n))));
    const selected=entries.find(v=>v.id===selectedId)??entries[0];
    if(!selected){panel.append(note(subPage==='Winners'?'The first winner arrives next Monday.':'No entries yet. Build a toy and enter it here.'),btn('Open workshop',()=>switchTab('Workshop'),true));return;}
    selectedId=selected.id;
    d=unpack(selected.code)!;setToy();
    fill(badge,h('strong',null,d.title),tag(factory.alias(selected.owner)));
    for(const entry of entries){
      const design=unpack(entry.code)!;
      const choice=btn(design.title+'  '+entry.votes+' ♥',()=>{selectedId=entry.id;draw()},entry===selected);
      panel.append(choice);
    }
    if(subPage==='Winners'){actions.append(btn('Collect & equip',equip,true));return;}
    const own=selected.owner===factory.id,chosen=b.ballots.get(cycle+':'+factory.id)===selectedId;
    const vote=btn(own?'Your entry':chosen?'♥ Your pick':'Vote for this toy',async()=>{
      vote.disabled=true;await sync('vote.'+selected.id);draw();
    },true);
    vote.disabled=own||chosen||!factory.online;actions.append(vote);
    if(factory.cloud&&!own){
      // Asks a second time in place. Enough reports hide a toy until the owner of the site checks it.
      let sure=false;
      const report=btn('Report',async()=>{
        if(!sure){sure=true;report.textContent='Rude? Tap to report';return;}
        report.disabled=true;await sync('report.'+selected.id);if(factory.online&&!factory.notice){report.textContent='Reported';toast('Thanks. It has been reported.');}
      });
      report.disabled=!factory.online;actions.append(report);
    }
  }
  const keyMove=(ev:PointerEvent)=>{
    const r=view.getBoundingClientRect();
    if(tab==='Factory')factoryScene?.point((ev.clientX-r.x)*2/r.width-1,1-(ev.clientY-r.y)*2/r.height);
    else if(down!==undefined)angle+=(ev.clientX-down)*.012;
    down=ev.clientX;
  };
  view.onpointerdown=ev=>{if((ev.target as HTMLElement).closest('button'))return;view.setPointerCapture(ev.pointerId);keyMove(ev)};
  view.onpointermove=ev=>{if(down!==undefined)keyMove(ev)};
  view.onpointerup=view.onpointercancel=()=>{down=undefined};
  view.append(badge,actions);
  root.append(h('header',null,btn('‹ Back',close),nav,status),view,panel);
  document.body.append(root);document.body.classList.add('inWorks');menu.style.visibility='hidden';
  window.addEventListener('keydown',keys);window.addEventListener('keyup',keys);window.addEventListener('blur',blur);window.addEventListener('pagehide',leave);
  switchTab(initial);
  active=dt=>{
    t+=dt;poll-=dt;
    const rect=view.getBoundingClientRect();
    let pos='';
    if(play)play.frame(dt);
    else if(factoryScene){
      const step=factoryScene.frame(dt,rect);pos=step.pos;
      if(zone!==step.segment){zone=step.segment;inside=false;draw();}
      if(marker)marker.style.left=(50+48*Math.sin(t*3.62))+'%';
      if(marker)marker.style.opacity=rest>t?'.18':'1';
      if(stampButton){
        if(rest>t){stampButton.disabled=true;stampButton.textContent='Cooling down, '+Math.ceil(rest-t)+' s';}
        else if(stampButton.disabled){stampButton.disabled=false;stampButton.textContent='Stamp a gear (0 of 3)';}
      }
    }else if(toy){
      if(stale&&t-builtAt>.1)build();
      cam.aspect=rect.width/rect.height;
      const distance=Math.max(4.959,3.952/cam.aspect);
      cam.position.set(0,1.566,distance);cam.lookAt(0,.864,0);cam.updateProjectionMatrix();
      toy.update(dt,running?4:0,Math.PI/2-angle);render(e,studio,cam,rect);
    }
    if(poll<=0){
      poll=factory.cloud?(factory.online?4:12):factory.online?1.2:4;
      void factory.sync(pos).then(()=>{
        if(!root.isConnected)return;
        const label=factory.alone?'Just this browser':factory.online?'Shared, '+factory.live.length+' here now':(factory.pending()?'Offline, '+factory.pending()+' waiting to send':'Offline');
        const changed=status.textContent!==label;
        status.textContent=label;
        if(tab==='Factory'){
          if(stamp!==factory.book.opened.length+':'+factory.book.total){if(built!==scenery())construct();stamp=factory.book.opened.length+':'+factory.book.total;draw();}
          else if(changed||!!root.querySelector('.workEvent')!==(factory.now()<factory.book.event))draw();
        }
        if(tab==='Showroom'&&(selectedCode!==factory.book.count+':'+week(factory.now())||changed)){selectedCode=factory.book.count+':'+week(factory.now());draw();}
        if(tab==='Workshop'&&(level!==factory.book.opened.length||page==='Publish'&&changed)&&document.activeElement?.tagName!=='INPUT'){level=factory.book.opened.length;draw();}
      });
    }
  };
}
