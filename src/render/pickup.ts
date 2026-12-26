import * as T from 'three';
import {Geo} from './geo';
import {toyMat} from './materials';
import type {Watch} from '../sim/awake';

const peach='#f7a873',pink='#ffd3b1';
function hand(){
  const root=new T.Group(),fingers:T.Group[]=[];
  const mesh=(g:Geo)=>new T.Mesh(g.build(),toyMat(true));
  root.add(mesh(new Geo().sph(1.06,0,.65,0,peach,{sy:.61,sz:.85})
    .cyl(.65,.93,4.6,0,.7,0,peach).cyl(.93,1.23,4,0,2.1,0,'#6656a4')
    .cyl(.97,.96,.39,0,1.93,0,'#ffbf58')));
  for(let i=0;i<5;i++){
    const thumb=i===4;
    const pivot=new T.Group();
    pivot.position.set(thumb?-.88:.73,.43,thumb?.11:(i-1.5)*.36);
    const length=thumb?.52:.61-.06*Math.abs(i-1.4),r=thumb?.28:.205;
    pivot.add(mesh(new Geo().cap(r,length,0,-length/2,0,peach)));
    const tip=new T.Group();tip.position.y=-length;
    tip.add(mesh(new Geo().cap(r*.95,.47,0,-.23,0,peach)
      .sph(r*.66,(thumb?-1:1)*r*.84,-.37,0,pink,{sy:1.27,sx:.39})));
    pivot.add(tip);fingers.push(pivot);root.add(pivot);
  }
  return {root,fingers};
}
export class Pickup {
  private hands=new Map<string,ReturnType<typeof hand>>();
  clear(){
    for(const q of this.hands.values()){
      q.root.removeFromParent();
      q.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()});
    }
    this.hands.clear();
  }
  begin(){for(const q of this.hands.values())q.root.visible=false;}
  lift(scene:T.Scene,id:string,x:number,y:number,z:number,s:Watch,t:number,visible:boolean){
    const u=T.MathUtils.clamp(1-(s.held[id]-t)/1.55,0,1);
    const up=T.MathUtils.smoothstep(u,.34,.92)*5;
    if(visible){
      let q=this.hands.get(id);
      if(!q){q=hand();this.hands.set(id,q);scene.add(q.root)}
      q.root.visible=true;
      q.root.position.set(x,y+2.14+up+6*(1-T.MathUtils.smoothstep(u,0,.27)),z);
      const grip=T.MathUtils.smoothstep(u,.21,.41);
      q.root.rotation.y=.3*grip;
      q.fingers.forEach((f,i)=>{
        const sign=i===4?-1:1;
        f.rotation.z=sign*(.69-grip*.86);
        f.children[1].rotation.z=-sign*(.21+grip*.42);
      });
    }
    return up;
  }
}
