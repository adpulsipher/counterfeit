import {sfx} from '../audio/sfx';
import {watching,carried} from '../sim/awake';
import type {Game} from '../client/game';
import {h} from './dom';
import './nightwatch.css';

export class WatchOverlay{
 private root=h('div.watchOverlay');
 private lastCue='';
 private text=h('strong');
 private face=h('div.watchFace');
 private beam=h('div.watchBeam');
 private pupils:Element[]=[];
 private lids:Element[]=[];
 constructor(parent:HTMLElement){
   const eye=(x:number)=>`<g transform="translate(${x},120)">
    <ellipse cy="3" rx="54" ry="48" fill="#632f3b"/>
    <g class="watchLid">
     <ellipse rx="49" ry="42" fill="#fff5d5"/>
     <g class="watchPupil"><circle r="27" fill="#20253f"/><circle r="23" fill="#367582"/>
      <circle r="16" fill="#161831"/><circle cx="-10" cy="-10" r="7" fill="white"/>
      <circle cx="9" cy="6" r="3" fill="#b4eeff"/></g></g>
    <path d="M-52 -47Q-7 -74 43 -55" fill="none" stroke="#542937" stroke-width="13" stroke-linecap="round"/>
   </g>`;
   this.face.innerHTML=`<svg viewBox="0 0 560 234" aria-hidden="true">
    <defs><linearGradient id="lampSkin" x2="0" y2="1"><stop stop-color="#b45742"/><stop offset="1" stop-color="#ffbd80"/></linearGradient></defs>
    <path fill="#4d4264" stroke="#261d3b" stroke-width="9" d="M43 0H520L550 108Q504 194 282 188Q70 177 12 118Z"/>
    <g fill="#d47852" stroke="#50263b" stroke-width="9"><circle cx="102" cy="101" r="40"/><circle cx="458" cy="101" r="40"/></g>
    <path fill="url(#lampSkin)" stroke="#3b2032" stroke-width="8" d="M96 -5H464L453 115Q429 213 280 219Q133 213 107 115Z"/>
    <path fill="#52283b" d="M94 116L62 0H500L461 112L423 41Q351 8 279 47L293 23L196 61L202 32Q141 41 129 68Z"/>
    <path fill="#352035" d="M49 4Q170 66 274 12L270 38Q362 -4 485 45L511 -6H52Z"/>
    ${eye(200)}${eye(360)}
    <path fill="#b55a48" d="M276 138Q242 168 282 168Q318 168 291 146Z"/>
    <path fill="#61283a" d="M264 195Q280 178 296 195Q278 206 264 195"/>
    <g fill="#ffb57e" stroke="#6c3642" stroke-width="5">
      ${[41,76,111,449,484,519].map((x,i)=>`<rect x="${x-19}" y="130" width="38" height="${i%3===1?72:57}" rx="19"/>`).join('')}
    </g></svg>`;
   this.lids=Array.from(this.face.querySelectorAll('.watchLid'));
   this.pupils=Array.from(this.face.querySelectorAll('.watchPupil'));
   this.root.append(this.beam,this.face,this.text);parent.append(this.root);this.root.hidden=true;
 }
 update(g:Game){
   const s=g.st?.arena?.watch,t=g.now;
   if(!s||g.phase!=='play'||g.dead||t<s.enter||t>Math.max(s.leave+.6,s.held[g.me]??0)){this.root.hidden=true;this.root.parentElement?.classList.remove('watched');return;}
   this.root.hidden=false;this.root.parentElement?.classList.add('watched');
   const caught=carried(s,g.me,t),away=t<s.distracted,look=watching(s,t);
   const pos=away?-s.side:Math.sin((t-s.enter)*1.17)*s.side;
   const lift=Math.max(0,1-(t-s.enter)*1.7,(t-s.leave)*1.65);
   this.face.style.transform=`translate(${pos*9}%,${-lift*125}%) rotate(${pos*3}deg)`;
   for(const p of this.pupils)p.setAttribute('transform',`translate(${pos*19} 7)`);
   for(const e of this.lids)e.setAttribute('transform',`scale(1 ${look?1:away?.41:.09})`);
   this.beam.hidden=!look;
   this.beam.style.transform='rotate('+(-pos*29)+'deg)';
   const phase=caught?'caught':look?'watch':away?'away':'warn';
   const cue=s.enter+phase+(phase==='warn'?Math.ceil(s.look-t):'');
   if(cue!==this.lastCue){
     this.lastCue=cue;
     if(phase==='warn'&&t<s.look)sfx.knock();
     if(phase==='watch')sfx.tick();
     if(phase==='away'||phase==='caught')sfx.wind();
   }
   this.root.dataset.phase=phase;
   const text=caught?'Spotted! Picked up':away?'Distracted. Move!':look?'Freeze! '+Math.ceil(s.leave-t):
     t>=s.leave?'All clear':(g.role==='fake'&&s.ready<=t?'Distract them! ':'Footsteps! ')+Math.ceil(s.look-t);
   if(text!==this.text.textContent)this.text.textContent=text;
 }
}
