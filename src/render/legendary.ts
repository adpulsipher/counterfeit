import { voyagerMotion } from './voyagers';
import { seriesMotion } from './series';
import { collectionMotion } from './collection';
import * as THREE from 'three';
import { Geo, starShape } from './geo';

const gold = '#ffb731', cyan = '#38fff4', shine = { gloss: .96, glow: .32 };
const sin = Math.sin;

export function animateLegend(id: string, tail: THREE.Bone, attach: (g: Geo, bone: 'head' | 'body') => THREE.Mesh, hat: boolean) {
  if (!['sol','luna','abyss','ronin'].includes(id)) return voyagerMotion(id, part, hat) ?? seriesMotion(id, part, hat) ?? collectionMotion(id, part);
  function part(g: Geo, x: number, y: number, z: number, bone: 'head' | 'body' = 'body') {
    const mesh = attach(g, bone);
    mesh.userData.legend = true;
    mesh.position.set(x, y, z);
    return mesh;
  }
  const gem = part(new Geo().flat(starShape(.073, id === 'sol' ? 8 : 4, .47), .019, 0, 0, 0,
    id === 'abyss' ? cyan : gold, { glow: .8 }), 0, 1.043, .39);
  const tick = (t: number) => gem.scale.setScalar(.89 + .14*sin(t*4));

  if (id === 'sol') {
    const wings = [-1,1].map(s => {
      const g = new Geo();
      for(let i=0;i<5;i++) {
        const a = 1.46 - i*.246, len = .52 - i*.048;
        const x = s*(.25 + len*sin(a)*.55), y = .15 + len*Math.cos(a)*.55;
        g.sph(.099,x,y,0,['#ce233e','#ff4520','#ff7814','#ffb31b','#ffe46a'][i],
          {rz:-s*a, sy:len*6.9, sz:.55, ...shine});
        g.sph(.043,x,y,.049,'#fff1a0',{rz:-s*a,sy:len*9,sz:.34,glow:.65});
      }
      g.cap(.098,.41,.16*s,.13,.04,gold,{rz:-s*.95,...shine});
      g.tor(.095,.022,.319*s,.234,.107,gold,shine);
      g.sph(.081,.319*s,.234,.109,'#ff3612',shine);
      return { s, mesh:part(g,s*.286,1.065,-.178) };
    });
    return (t:number, walk:number, w:number) => {
      tick(t);
      const flap = sin(t*2.6)*(1-w) + sin(walk)*w;
      for (const {s,mesh} of wings) mesh.rotation.set(.13,s*(.27+.25*flap),s*(.24+.24*flap));
    };
  }
  if (id === 'luna') {
    const g = new Geo().tor(.687,.009,0,0,0,gold,{rx:Math.PI/2,seg:48,glow:.51});
    for(let i=0;i<8;i++) {
      const a = i*Math.PI/4;
      g.at(.687*sin(a),0,.687*Math.cos(a),a);
      if(i%2) g.sph(.035,0,0,0,'#ff9bea',{glow:.67});
      else g.flat(starShape(i===0?.108:.063,4),.018,0,0,0,'#ffe77c',{glow:.75});
    }
    const orbit = part(g,0,1.39,0);
    return (t:number, walk:number, w:number) => {
      tick(t);
      orbit.rotation.set(.14+.08*sin(t),t*1.45,.39,'ZXY');
      orbit.position.y = 1.36+.064*sin(t*2);
      tail.rotation.x += .16*sin(t*3.2) + w*(.23+.18*sin(walk*2));
      tail.rotation.z += .103*sin(t*2.2);
    };
  }
  if (id === 'abyss') {
    const arc = new THREE.CatmullRomCurve3([[0,0,0],[0,.25,.084],[0,.286,.33],[0,.161,.493]].map(p=>new THREE.Vector3(...p)));
    const pole = part(new Geo().add(new THREE.TubeGeometry(arc,16,.025,7),0,0,0,'#183459')
      .tor(.119,.011,0,.113,.493,cyan,shine),0,.735,0,'head');
    const light = part(new Geo().sph(.088,0,0,0,cyan,{glow:1.2}).sph(.04,0,.018,.068,'#ffffff',{glow:.84}),0,0,0,'head');
    const tip = new THREE.Vector3(0,.113,.493);
    return (t:number, walk:number, w:number) => {
      tick(t);
      pole.rotation.set(.089*sin(3*t)+.07*w*sin(walk*2),.49*sin(2.4*t),0);
      light.position.copy(tip).applyEuler(pole.rotation).add(pole.position);
      light.scale.setScalar(.8+.31*sin(5*t));
      tail.rotation.y += .51*sin(t*4)+w*.33*sin(walk);
    };
  }
  const g = new Geo().tor(.707,.026,0,0,0,gold,{seg:44,gloss:.96});
  for(let i=0;i<6;i++){
    const a = i*Math.PI/3, x=.707*sin(a), y=.707*Math.cos(a);
    g.cap(.157,.078,x,y,0,'#bb1d34',{rx:Math.PI/2,sz:1,sy:1,gloss:.86});
    for(const s of [-1,1]){
      g.tor(.144,.022,x,y,s*.115,gold,shine);
      g.sph(.136,x,y,s*.134,'#211535',{sz:.28});
      g.flat(starShape(.097,4),.013,x,y,s*.174,cyan,{glow:.88,rz:a});
    }
  }
  const wheel = part(g,0,1.445,-.426);
  return (t:number, _walk:number, w:number) => {
    tick(t);
    wheel.rotation.z = t*.65-.135*sin(t*3.9);
    wheel.rotation.y = .118*sin(t*1.97);
    wheel.position.y = 1.445+.036*sin(t*3)+w*.055;
  };
}

