import { sph, ell, cap, path, box, tor, cyl, at, type S } from '../lab/sculpt';
import { Rig, byY, type V } from './rig';

const ink='#201930', cream='#fff1d3', gold='#ffbc39', pink='#ff709d', mint='#4bfadc';
const palette = {
  coral: ['#ffa2b5','#fa3979',mint],
  pixel: ['#29254f','#fc437b','#3fefff'],
  frost: ['#142757','#77dfff',cream],
  scarab: ['#103658','#11c7ab',gold],
  sprout: ['#7acd54','#e63834','#ffe793'],
  kraken: ['#7540b0','#c580e6',gold],
  lucky: [cream,'#ff7937','#da2239'],
  volt: ['#353158','#a58aff','#70f5ff'],
  buzz: ['#ffb62a','#4a2333','#a9f5ff'],
  cactus: ['#41ad64','#783b33','#ffdc64']
};
type Model = keyof typeof palette;
const sides = [-1,1] as const;

function sculpt(id: Model) {
  const d = new Rig(), [base,accent,trim]=palette[id];
  const plush = id==='lucky'||id==='volt'||id==='frost', mech=id==='pixel'||id==='scarab';
  const paint = (shape:S,color:string,kind='plastic',detail=34)=>d.add(shape,kind,color,detail);
  const oval = (p:V,r:V,c:string,kind='vinyl')=>paint(ell(p,r),c,kind);
  const dot = (p:V,r:number,c:string)=>paint(sph(p,r),c,'plastic',20);
  const stripe = (a:V,b:V,r:number,c:string,end=r)=>paint(cap(a,b,r,end),c);
  const ring = (p:V,r:number,w:number,c:string)=>paint(at(tor([0,0,0],r,w),p,[Math.PI/2,0,0]),c);
  const crown = (fn:()=>void)=>{ d.own=true; fn(); d.own=false; };
  const height = id==='pixel'?1.94:id==='sprout'?1.89:1.987;
  d.joints={body:[0,0,0],head:[0,1.24,0],tail:[0,.74,-.19]};
  d.meta.tailOf='body';
  const width=mech?.315:id==='frost'||id==='buzz'?.373:.322;
  paint(mech?box([0,.916,0],[width,.314,.241],.097):ell([0,.91,0],[width,.396,.281]),base,plush?'*cloth':'*vinyl',58);
  if (id==='frost') {
    oval([0,.756,0],[.383,.469,.291],base,'*cloth');
    oval([0,.768,.104],[.315,.398,.205],cream,'knit');
  } else if (id==='pixel') {
    paint(box([0,.94,.236],[.249,.192,.044],.039),ink);
    stripe([-.195,.959,.285],[-.065,.959,.285],.024,cream);
    stripe([-.13,.894,.286],[-.13,1.024,.286],.024,cream);
    dot([.072,.926,.277],.047,accent); dot([.172,.99,.277],.047,trim);
  } else if(id==='buzz'||id==='scarab') {
    for(let i=0;i<3;i++) oval([0,.72+.153*i,0],[width*(i===0?.91:1.02),.082,.291],id==='buzz'?accent:trim);
  } else if(id==='kraken'||id==='cactus'){
    for(const s of sides) stripe([s*.234,1.16,.094],[s*.176,.678,.148],.091,ink);
    for(let i=0;i<3;i++) dot([0,.78+i*.119,.281],.033,gold);
    oval([0,.692,0],[.324,.069,.263],accent);
  } else {
    oval([0,.902,.131],[.256,.311,.167],id==='volt'?accent:cream,plush?'knit':'vinyl');
  }
  paint(tor([0,1.18,0],.275,.083),id==='lucky'?trim:accent,mech?'plastic':'cloth',52);
  if(id==='sprout'||id==='frost'||id==='cactus') {
    for(const s of sides) stripe([0,1.158,.3],[s*.166,1.049,.285],.058,accent,.089);
    dot([0,1.151,.329],.067,trim);
  }
  for(const s of sides){
    const arm=s>0?'armL':'armR', fore=s>0?'foreL':'foreR', leg=s>0?'legL':'legR', shin=s>0?'shinL':'shinR';
    const x=s*.167, hand=s*(width+.151);
    d.joints[leg]=[x,.65,0]; d.joints[shin]=[x,.37,0];
    d.joints[arm]=[s*width,1.1,0]; d.joints[fore]=[hand,.89,0];
    d.on(byY(shin,leg,.3,.451));
    stripe([x,.64,0],[x,.16,0],mech?.096:.117,mech?ink:base);
    d.on(shin);
    if(id==='frost'||id==='sprout'){
      for(let i=-1;i<=1;i++) stripe([x,.119,0],[x+i*.093,.082,.211-Math.abs(i)*.04],.108,id==='frost'?gold:base,.069);
    } else {
      paint(mech?box([x,.147,.052],[.15,.144,.201],.062):ell([x,.148,.055],[.158,.146,.218]),id==='cactus'?accent:base,plush?'cloth':'*plastic');
      if(mech){
        paint(box([x,.048,.052],[.154,.042,.207],.027),ink);
        stripe([x-.077,.162,.252],[x+.077,.162,.252],.024,trim);
      } else oval([x,.063,.058],[.157,.058,.206],id==='lucky'?pink:ink);
      paint(tor([x,.259,0],.122,.031),trim);
      if(id==='lucky'||id==='coral') for(let i=-1;i<=1;i++)dot([x+i*.072,.13,.237-Math.abs(i)*.017],.042,base);
    }
    if(id==='frost'||id==='sprout') {
      oval([x,.435,0],[.151,.215,.139],base,id==='sprout'?'*cloth':'cloth');
      paint(tor([x,.271,0],.119,.027),id==='frost'?gold:trim);
    } else if (id==='kraken'||id==='cactus'||mech) {
      paint(cyl([x,.302,0],.131,.108,.023,.147),id==='cactus'?accent:ink);
      paint(tor([x,.395,0],.136,.021),gold);
    }
    d.on(byY(fore,arm,.824,.956));
    if(id==='frost'){
      paint(at(ell([0,0,0],[.105,.327,.152]),[s*.447,.88,0],[0,0,s*.322]),base);
    } else {
      stripe([s*width,1.1,0],[hand,.69,.02],.11,mech?ink:base,.084);
      d.on(s>0?'armL':'armR');
      oval([s*(width+.04),1.091,0],[.146,.139,.155],base,plush?'*cloth':'*plastic');
      d.on(fore);
      paint(tor([hand,.798,.022],.107,.031),trim);
      oval([hand,.669,.066],[.137,.161,.143],id==='buzz'||id==='kraken'?accent:base);
      dot([hand-s*.064,.676,.16],.065,base);
      if(id==='kraken'||id==='cactus'){
        paint(cyl([hand,.844,.022],.134,.06,.023),ink);
        dot([hand,.856,.154],.031,gold);
      }
      if(id==='scarab'||id==='volt')stripe([hand,.692,.191],[hand,.825,.152],.026,trim);
    }
  }
  if(id==='coral'||id==='volt'){
    d.on('body');
    ring([0,1.124,.337],.083,.021,gold);
    dot([0,1.124,.336],.069,trim);
  }
  d.on('head');
  let head=ell([0,1.606,0],[.462,.399,.387]);
  let ex=.174,ey=1.624,ez=.35,r=.121,iris=trim,lid=base,up=1.05,tilt=0,mouth=.411;
  const smile=(y:number,z:number,c=ink)=>paint(path([[-.085,y+.03,z-.009],[0,y,z],[.085,y+.03,z-.009]],[.015,.016,.015]),c);
  switch(id){
    case 'coral':
      head=ell([0,1.587,0],[.509,.354,.403]); paint(head,base,'vinyl',64);
      ex=.213; ez=.363; iris='#8f3583'; r=.114;
      for(const s of sides){
        oval([s*.302,1.494,.302],[.09,.038,.027],accent);
        for(let i=0;i<3;i++)dot([s*(.054+i*.055),1.805+.024*(i%2),.301-i*.016],.019,cream);
      }
      smile(1.486,.392);
      d.on('tail');stripe([0,.74,-.15],[0,.766,-.692],.137,base,.049);
      oval([0,.805,-.543],[.053,.151,.31],accent);
      break;
    case 'pixel':
      head=box([0,1.601,0],[.498,.347,.344],.111);paint(head,base,'*plastic',66);
      paint(box([0,1.608,.302],[.464,.302,.091],.084),trim,'plastic',54);
      paint(box([0,1.61,.355],[.441,.28,.062],.058),ink,'plastic',56);
      ez=.412;lid=ink;ey=1.67;iris=trim;
      for(let i=-2;i<=2;i++)paint(box([.051*i,1.482+.036*(Math.abs(i)===2?1:0),.421],[.023,.021,.012],.006),accent);
      for(const s of sides) for(let j=0;j<3;j++)stripe([s*.494,1.5+j*.093,-.109],[s*.494,1.5+j*.093,.109],.024,ink);
      break;
    case 'frost':
      paint(head,base,'cloth',60); iris='#3075bd';ez=.382;lid=cream;
      for(const s of sides)oval([s*.149,1.56,.227],[.236,.254,.169],cream,'cloth');
      stripe([0,1.519,.386],[0,1.456,.568],.104,gold,.019);
      oval([0,1.433,.418],[.088,.049,.092],'#ed772a');mouth=.548;
      crown(()=>{
        paint(cyl([0,1.977,0],.246,.058,.017,.265),gold);
        for(let i=0;i<7;i++){
          const x=Math.sin(i*6.283/7),z=Math.cos(i*6.283/7);
          stripe([x*.217,2.017,z*.217],[x*.274,2.199,z*.274],.078,accent,.009);
          dot([x*.274,2.199,z*.274],.032,cream);
        }
        dot([0,1.986,.247],.063,'#299bfa');
      });
      break;
    case 'scarab':
      paint(head,base,'*plastic',64);up=.5;tilt=.36;lid=ink;iris=mint;
      oval([0,1.589,.268],[.42,.219,.133],ink);ez=.385;
      for(const s of sides){
        stripe([0,1.694,.403],[s*.399,1.819,.219],.041,gold);
        paint(path([[s*.298,1.468,.26],[s*.21,1.351,.385],[s*.078,1.513,.476]],[.084,.062,.012]),accent);
        for(let i=0;i<3;i++)stripe([s*.369,1.687-i*.091,.105],[s*.522,1.58-i*.086,-.125],.061,i===1?gold:accent,.02);
      }
      crown(()=>{
        stripe([0,1.778,.333],[0,2.129,.166],.088,gold,.054);
        for(const s of sides)stripe([0,2.085,.177],[s*.139,2.254,.127],.064,gold,.018);
        dot([0,1.833,.388],.071,accent);
      });
      break;
    case 'sprout':
      head=ell([0,1.528,0],[.46,.297,.387]);paint(head,base,'vinyl',60);
      ex=.236;ey=1.691;ez=.318;r=.141;iris='#e78b23';
      for(const s of sides){
        dot([s*.239,1.68,.212],.191,base);
        oval([s*.299,1.504,.301],[.075,.033,.015],pink);
      }
      smile(1.458,.381);
      crown(()=>{
        oval([0,1.859,-.05],[.586,.112,.458],cream);
        paint(ell([0,1.952,-.063],[.573,.303,.464]),accent,'vinyl',66);
        for(let i=0;i<8;i++){
          const a=i*.7854;
          oval([.471*Math.sin(a),2.057,-.063+.384*Math.cos(a)],[.092,.068,.078],cream);
        }
        oval([-.101,2.222,.021],[.131,.039,.112],cream);
      });
      break;
    case 'kraken':
      paint(head,base,'vinyl',62);iris='#ff9931';up=.61;tilt=.24;
      ring([0,1.48,.402],.074,.033,accent);
      oval([0,1.48,.393],[.062,.062,.026],ink);
      for(const s of sides)for(let i=0;i<3;i++)dot([s*(.287+i*.053),1.529,.305-i*.046],.021,pink);
      crown(()=>{
        oval([0,1.912,0],[.485,.19,.395],'#cb254b');
        oval([0,1.991,0],[.521,.222,.409],ink);
        for(const s of sides){
          stripe([0,1.876,.319],[s*.612,2.097,.024],.139,ink,.06);
          stripe([0,1.815,.429],[s*.607,2.06,.082],.027,gold);
        }
        dot([0,2.018,.398],.104,cream);
        for(const s of sides)dot([s*.043,2.024,.485],.031,ink);
      });
      break;
    case 'lucky':
      d.fur(head,cream,58,.021);iris='#338c69';
      for(const s of sides){
        const patch=s>0?ink:accent;
        stripe([s*.303,1.798,-.014],[s*.403,2.162,-.023],.161,patch,.021);
        stripe([s*.321,1.896,.106],[s*.383,2.083,.041],.072,pink,.012);
        oval([s*.081,1.507,.37],[.103,.069,.055],cream);
        for(let i=-1;i<=1;i++)stripe([s*.188,1.497,.359],[s*.479,1.482+.062*i,.265],.011,ink);
      }
      oval([-.18,1.837,.189],[.139,.102,.112],accent);
      oval([0,1.565,.42],[.054,.035,.032],pink);
      d.on('tail');
      paint(path([[0,.734,-.201],[.247,.617,-.48],[.546,.86,-.515],[.568,1.108,-.47]],[.081,.083,.077,.08]),accent);
      dot([.568,1.108,-.47],.086,cream);
      break;
    case 'volt':
      d.fur(head,base,56,.024);up=.57;tilt=.31;
      for(const s of sides){
        for(let i=0;i<3;i++)dot([s*(.055+i*.111),1.911-i*.026,.165],.134,cream);
        oval([s*.445,1.477,0],[.161,.081,.102],accent);
      }
      oval([0,1.487,.331],[.203,.117,.122],accent);
      oval([0,1.541,.448],[.074,.044,.03],ink);
      break;
    case 'buzz':
      paint(head,base,'vinyl',58);iris='#502c42';ez=.383;
      oval([0,1.762,-.083],[.471,.291,.387],accent,'leather');
      for(const s of sides){
        ring([s*.186,1.64,.357],.158,.032,gold);
        oval([s*.455,1.636,0],[.082,.164,.164],accent);
        dot([s*.488,1.636,0],.091,gold);
        stripe([s*.152,1.981,0],[s*.288,2.168,0],.019,ink);
        dot([s*.288,2.168,0],.055,accent);
      }
      smile(1.437,.362);
      break;
    case 'cactus':
      head=box([0,1.602,0],[.415,.383,.364],.244);paint(head,base,'vinyl',68);
      up=.64;tilt=.21;iris='#99632e';
      for(const s of sides){
        for(let i=0;i<3;i++)stripe([s*.338,1.51+i*.091,.272],[s*.407,1.53+i*.091,.313],.022,trim,.004);
        paint(path([[0,1.51,.402],[s*.156,1.454,.423],[s*.269,1.533,.371]],[.052,.069,.008]),accent);
      }
      crown(()=>{
        oval([0,1.903,0],[.627,.077,.525],'#e49642');
        paint(cyl([0,2.023,0],.362,.163,.052,.299),'#ce7632','leather');
        paint(tor([0,1.997,0],.339,.042),accent);
        dot([0,1.999,.368],.061,gold);
      });
  }
  d.on('head');
  for(const s of sides)d.eye([s*ex,ey,ez],r,{lid,iris,turn:s*.111,look:[-s*.162,.01],up,low:1.04,tilt:s*tilt,size:.769});
  d.drape(head,[0,1.59,0],.369,.28,.006);
  Object.assign(d.meta,{scale:.733,hat:[0,height,0,.768,0],key:[0,.93,-.261,1.06],mouth:[0,1.467,mouth,.147],nose:[0,1.55,.416,.069],brow:[ex,ey+.127,ez,.109],top:2.257});
  return d;
}
export const collection = Object.fromEntries((Object.keys(palette) as Model[]).map(id=>[id,()=>sculpt(id)]));
