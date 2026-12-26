import type {MeshStandardMaterial} from 'three';
import type {Scars} from '../data/scars';

// Use undeformed coordinates so the finish follows the skin through every pose.
export function weather(m:MeshStandardMaterial,marks:Scars|undefined,height=1,kit=true){
  if(!marks||!(marks.scratches||marks.stitches||marks.storms||marks.gold))return m;
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-scars-'+kit;
  m.onBeforeCompile=(s,r)=>{
    compile.call(m,s,r);
    s.uniforms.uScars={value:[Math.min(marks.scratches,10),Math.min(marks.stitches,6),1-Math.exp(-marks.storms*.27),Math.min(marks.gold,9)]};
    s.uniforms.uMarkSeed={value:(marks.seed%99991)/99991};
    s.uniforms.uMarkHeight={value:height};
    s.vertexShader='varying vec3 vUnposed;uniform float uMarkHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvUnposed=position/uMarkHeight;');
    s.fragmentShader='varying vec3 vUnposed;uniform vec4 uScars;uniform float uMarkSeed;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
    ${kit?'if(int(vMt.x+.5)/16<2)':''}{
      vec3 p=vUnposed;
      float seed=uMarkSeed*6.283185, side=sign(.5-uMarkSeed);
      float x=p.x*side+p.z*.21, y=p.y, aa=clamp(length(fwidth(p))*.45,.002,.028);
      vec3 paint=diffuseColor.rgb;
      float bleach=.47+.16*sin(12.*x+seed)+.07*sin(y*21.-p.z*7.);
      paint=mix(paint,vec3(dot(paint,vec3(.24,.65,.11))*.74+.23),bleach*uScars.z);
      if(uScars.x>0.){
        // Tapered parallel gouges with a bright lip along the chipped edge.
        float line=y-.69-.35*x-.12*sin(seed*3.)+.025*sin(seed+8.*x);
        float blade=clamp(floor(line/.052+.5),0.,min(3.,floor(uScars.x*.5)));
        float cut=line-blade*.052;
        float taper=1.-smoothstep(.09,.19+.013*uScars.x,abs(x+.16-blade*.02));
        float scratch=(1.-smoothstep(.007,.011+aa,abs(cut)))*taper;
        paint=mix(paint,cut<0.?vec3(.045,.022,.036):vec3(.91,.81,.65),scratch);
      }
      if(uScars.y>0.){
        float u=x-.19+.37*(y-.83)+.035*sin(10.*y+seed);
        float span=1.-smoothstep(.105,.13+.045*uScars.y,abs(y-.77));
        float gap=1.-smoothstep(.009,.016+aa,abs(u));
        float loop=abs(fract((y-.18*u)*15.+uMarkSeed)-.5)/15.;
        float thread=(1.-smoothstep(.007,.012+aa,loop))*(1.-smoothstep(.036,.052,abs(u)));
        paint=mix(paint,vec3(.045,.018,.022),gap*span);
        paint=mix(paint,vec3(1.,.84,.55),thread*span);
      }
      if(uScars.w>0.){
        float crack=y-.515-.13*sin(seed+3.*x)+.057*abs(fract(x*6.+uMarkSeed)-.5)+.022*sin(29.*x+seed);
        float seam=(1.-smoothstep(.011,.018+aa,abs(crack)))*(1.-smoothstep(.17,.23+.035*uScars.w,abs(x-.06)));
        paint=mix(paint,vec3(1.,.54,.055),seam);
        totalEmissiveRadiance+=vec3(.55,.23,.019)*seam;
      }
      diffuseColor.rgb=paint;
    }`);
  };
  return m;
}
