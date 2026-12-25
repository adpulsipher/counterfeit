import * as T from 'three';
import type { Game } from './game';
import { Geo, starShape } from '../render/geo';
import { elimination, type Set3 } from '../render/show';
import { Toy } from '../render/toy';
import type { Cosmetics } from '../data/items';
import { LOBBY } from '../maps/lobby';
import { MODELS } from '../render/props';
import { toyMat } from '../render/materials';
import { CREWS, shapes } from '../sim/modes';

export class Spectacle {
  private meshes=new Map<string,T.Mesh>();
  private dances=new Map<string,[number,number]>();
  private light?:T.SpotLight;
  private scenes:{set:Set3;id:string;at:number;x:number;y:number;last:number}[]=[];
  private hop=new Map<number,number>();
  constructor(private g:Game){}
  /** Everyone who can see it watches the counterfeit's own takedown, right there on the floor. */
  takedown(id:string,cos:Cosmetics,x:number,y:number){
    if(!id||id==='none'||this.scenes.length>2)return;
    const t=new Toy({...cos,pal:'none',aura:'none'}),scene=new T.Group();
    scene.position.set(x,.02,y);scene.add(t.root);this.g.e.scene.add(scene);
    this.scenes.push({set:{mode:'world',scene,toys:[{t,x:0,z:0}],extra:[]},id,at:this.g.now,last:this.g.now,x,y});
  }
  /** A broken toy stays hidden until its scene is over. */
  hides(x:number,y:number){return this.scenes.some(s=>Math.hypot(s.x-x,s.y-y)<.4&&this.g.now-s.at<1.3);}
  private endScene(s:{set:Set3}){for(const q of s.set.toys)q.t.dispose();for(const m of s.set.extra)m.userData.dispose?.();s.set.scene.removeFromParent();}
  hopToy(i:number){this.hop.set(i,this.g.now);}
  private lobby(){
    const g=this.g,now=g.now,[bx,by]=g.ball;
    const ball=this.mesh('ball',()=>{const m=new Geo().sph(.42,0,0,0,'#fff4e2',{gloss:.8,seg:22});['#ff5b5b','#ffc23a','#3fb6ff','#5fdc7a','#ff5b5b','#ffc23a'].forEach((c,i)=>{const v=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][i];m.sph(.2,v[0]*.27,v[1]*.27,v[2]*.27,c,{gloss:.8});});return new T.Mesh(m.build(),toyMat());});
    const px=ball.position.x,pz=ball.position.z,dx=bx-px,dz=by-pz,d=Math.hypot(dx,dz),far=d>2;
    const k=far?1:.35;ball.position.set(px+dx*k,.42+.05*Math.abs(Math.sin(now*6))*Math.min(1,d*6),pz+dz*k);
    if(d>.002&&!far)ball.rotateOnWorldAxis(new T.Vector3(dz/d,0,-dx/d),d*k/.42);
    for(const s of [-1,1])this.mesh('goal'+s,()=>{
      const c=s<0?'#ff5b5b':'#3fb6ff',m=new Geo();
      for(const z of [-1.15,1.15])m.cyl(.09,.09,1.3,0,0,z,c,{gloss:.7}).sph(.13,0,1.36,z,'#ffc23a',{glow:.5});
      m.rod(.075,2.3,0,1.3,0,'#fff4e2',{rx:Math.PI/2});for(let i=-2;i<=2;i++)m.box(.03,1.2,.03,s*.12,.05,i*.42,'#fff4e2').box(.03,.03,2.2,s*.12,.25+(i+2)*.22,0,'#fff4e2');
      m.flat(starShape(.2),.05,0,1.62,0,c,{ry:Math.PI/2,glow:.6});
      const o=new T.Mesh(m.build(),toyMat());o.position.set(s*6.75,0,0);return o;
    });
    for(const [i,at] of this.hop){
      const p=LOBBY.props[i],u=(now-at)/1.5;if(u>=1||!p){this.hop.delete(i);continue;}
      const copy=this.mesh('hop'+i,()=>{const m=new Geo();MODELS[p.k](m,p.c);return new T.Mesh(m.build(),toyMat());});
      const high=p.k==='rocket'?7:1.4;
      copy.position.set(p.x,.02+high*Math.sin(u*Math.PI),p.y);copy.scale.setScalar((p.s||1)*1.02);copy.rotation.y=(p.r||0)+u*Math.PI*(p.k==='rocket'?6:2);
    }
  }
  reset(){
    for(const s of this.scenes)this.endScene(s);
    this.scenes=[];this.hop.clear();
    for(const m of this.meshes.values()){
      m.removeFromParent();m.geometry.dispose();
      if(m.material instanceof T.MeshBasicMaterial)m.material.dispose();
    }
    this.meshes.clear();this.dances.clear();
    if(this.light){this.light.target.removeFromParent();this.light.removeFromParent();this.light.dispose();this.light=undefined;}
  }
  private mesh(key:string,create:()=>T.Mesh){
    let m=this.meshes.get(key);
    if(!m){m=create();this.meshes.set(key,m);this.g.e.scene.add(m);}
    m.visible=true;
    return m;
  }
  dance(id:string,index:number,at:number){
    this.dances.set(id,[index,at]);
    if(index===7)for(const [peer,[n,start]] of this.dances)if(n===7&&at-start<3)this.dances.set(peer,[7,at]);
  }
  frame(){
    for(const m of this.meshes.values())m.visible=false;
    const g=this.g,mode=g.settings.mode;
    for(const s of [...this.scenes]){
      const t=g.now-s.at,{t:doll}=s.set.toys[0];
      if(t>1.62){this.endScene(s);this.scenes.splice(this.scenes.indexOf(s),1);continue;}
      elimination(s.set,s.id,t);doll.update(Math.max(0,g.now-s.last),0,Math.PI/2);s.last=g.now;
      s.set.scene.visible=g.cams||g.sees(s.x,s.y);
    }
    if(!g.inGame){this.lobby();return;}
    if(mode==='midnight'){
      if(!this.light){this.light=new T.SpotLight(0xffefbd,75,12,.658,.48,1.25);g.e.scene.add(this.light,this.light.target);}
      this.light.position.set(g.x,1.58,g.y);
      this.light.target.position.set(g.x+6*Math.cos(g.a),0,g.y+6*Math.sin(g.a));
      const k=g.beam;
      this.light.visible=!g.dead&&k>0;
      this.light.intensity=75*(k<1?.45+.25*Math.sin(g.now*23)*Math.sin(g.now*7):1);
      (g.st?.arena?.cells||[]).forEach(([x,y],i)=>{
        const cell=this.mesh('cell-'+i,()=>{const geo=new Geo();MODELS.battery(geo);geo.at().tor(.62,.05,0,.05,0,'#b8ff6a',{rx:1.57,glow:1.6,seg:24});return new T.Mesh(geo.build(),toyMat());});
        cell.position.set(x,.1+.07*Math.sin(g.now*3+i),y);cell.rotation.y=g.now*1.4+i;cell.scale.setScalar(.8);
      });
    }
  }
  /** Standing still in Prop Hunt, a hiding toy looks like a thing from the room. */
  shaped(id:string,speed:number,ghost:boolean){const g=this.g;return g.inGame&&!ghost&&g.settings.mode==='prop'&&!g.fakes.includes(id)&&speed<.5;}
  actor(id:string,speed:number,ghost:boolean){
    const g=this.g,e=g.ents.get(id)!,m=g.settings.mode,t=e.toy,anim=this.dances.get(id);
    if(anim){
      const dt=g.now-anim[1];
      if(dt>=3)this.dances.delete(id);
      else if(dt>=0)t.dance(anim[0],dt);
    }
    if(ghost||!g.inGame)return false;
    const fake=g.fakes.includes(id);
    if(m==='boss'&&fake)t.root.scale.multiplyScalar(2.45);
    if(this.shaped(id,speed,ghost)){
      if(t.root.visible){
        const kinds=shapes(g.map),kind=kinds[(g.st?.arena?.shape?.[id]??0)%kinds.length];
        const prop=this.mesh('prop-'+id+kind,()=>{
          const geo=new Geo();
          MODELS[kind](geo);
          return new T.Mesh(geo.build(),toyMat());
        });
        prop.position.copy(t.root.position);prop.position.y+=.03;prop.scale.setScalar(.85);prop.rotation.y=Math.round(e.a/(Math.PI/4))*Math.PI/4;
      }
      t.root.visible=false;if(t.pal)t.pal.visible=false;return true;
    }
    if(!t.root.visible)return false;
    if(m==='potato'&&fake){
      const bomb=this.mesh('bomb',()=>new T.Mesh(new Geo().sph(.26,0,0,0,'#362637').cap(.036,.219,0,.291,0,'#ff962e')
        .sph(.089,0,.448,0,'#ff462e',{glow:1.5}).tor(.27,.032,0,0,0,'#ff482e',{glow:.82,rx:1.57}).build(),toyMat()));
      bomb.position.set(e.x,2.03+.083*Math.sin(10*g.gt),e.y);
    }
    if(m==='double'){
      const team=g.st?.arena?.crew[id]??0;
      const ring=this.mesh('team-'+id+team,()=>new T.Mesh(new T.RingGeometry(.62,.72,32),new T.MeshBasicMaterial({color:(CREWS[team]||CREWS[0])[1],side:T.DoubleSide})));
      ring.position.set(e.x,.09,e.y);ring.rotation.x=-Math.PI/2;
    }
    return false;
  }
}
