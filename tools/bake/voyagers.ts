import { featured, type FeaturedId } from '../../src/data/series';
import { sph, ell, cap, path, box, tor, cyl, at, type S } from '../lab/sculpt';
import { Rig, byY, type V } from './rig';

const ink='#1b1630', cream='#fff0ce', gold='#ffb831', hide='#653324', ice='#66ffff';
const sides=[-1,1] as const;

export function voyager(id:FeaturedId) {
  const d=new Rig(), {series, colors:[base,accent,trim]}=featured[id];
  const sea=series==='Pirate', heavy=['tusk','cannon','loot','pincer','eclipse'].includes(id);
  const add=(shape:S,color:string,kind='plastic',n=34)=>d.add(shape,kind,color,n);
  const oval=(p:V,r:V,c:string,k='vinyl')=>add(ell(p,r),c,k);
  const dot=(p:V,r:number,c:string)=>add(sph(p,r),c,'plastic',22);
  const line=(a:V,b:V,r:number,c:string,end=r,k='plastic')=>add(cap(a,b,r,end),c,k);
  const rim=(p:V,r:number,w:number,c:string)=>add(at(tor([0,0,0],r,w),p,[Math.PI/2,0,0]),c);
  const own=(fn:()=>void)=>{d.own=true;fn();d.own=false;};
  const width=heavy?.352:.309, boot=sea?hide:accent, edge=sea?gold:trim;
  d.joints={body:[0,0,0],head:[0,1.232,0],tail:[0,.73,-.217]};
  d.meta.tailOf='body';
  add(ell([0,.909,0],[width,.411,.28]),base,sea?'*cloth':'*plastic',55);
  if(sea){
    oval([0,.924,.127],[.188,.293,.164],cream,'cloth');
    for(const s of sides){
      line([s*.222,1.114,.154],[s*.177,.723,.155],.113,accent,.096,'leather');
      line([s*.155,1.092,.241],[s*.119,.765,.236],.023,gold);
      for(let i=0;i<3;i++)dot([s*.196,.837+.101*i,.263],.024,gold);
    }
    if(id==='specter') {
      for(let i=-1;i<=1;i++)line([-.095,.937+i*.073,.292],[.095,.937+i*.073,.292],.021,ink);
      line([0,.826,.29],[0,1.065,.29],.019,ink);
    } else if(id==='tusk') {
      for(const s of sides)line([s*.068,.865,.28],[s*.068,1.031,.28],.023,accent);
    } else if(id==='cannon'||id==='macaw'){
      for(let i=-1;i<=1;i++)line([-.104,.934+i*.079,.283],[.104,.934+i*.079,.283],.023,accent);
    } else if(id==='loot'){
      rim([0,.961,.29],.084,.023,gold);
      line([0,.966,.289],[0,.842,.297],.022,ink,.039);
    }
    add(tor([0,1.176,0],.266,.079),id==='specter'?trim:'#b71c41','cloth');
    oval([0,.724,0],[width+.01,.079,.294],ink,'leather');
    add(box([0,.728,.296],[.108,.073,.027],.018),gold);
    add(box([0,.728,.319],[.068,.04,.016],.012),hide);
  } else {
    for(let i=0;i<3;i++)add(tor([0,1.116+i*.058,0],.278,.043),i===1?trim:accent);
    if(id==='pulsar'){
      oval([0,.911,.169],[.209,.199,.134],cream);
      for(const s of sides)dot([s*.055,.966,.29],.066,trim);
      line([0,.952,.293],[0,.834,.287],.073,trim,.017);
    }else if(id==='orbit'){
      oval([0,.915,.245],[.139,.14,.081],accent);
      add(at(tor([0,0,0],.166,.021),[0,.915,.254],[.392,0,-.471]),gold);
      dot([.047,.964,.319],.023,cream);
    }else if(id==='eclipse'){
      for(const s of sides){
        line([0,.816,.261],[s*.231,1.092,.163],.061,accent,.068);
        line([0,.816,.319],[s*.231,1.092,.23],.016,trim);
      }
      add(at(box([0,0,0],[.076,.076,.034],.009),[0,.975,.298],[0,0,.785]),gold);
    }else if(id==='rocket'){
      rim([0,.921,.265],.14,.03,accent);
      oval([0,.921,.261],[.124,.124,.041],ink);
      for(let i=-2;i<=2;i++)line([i*.038,.874,.306],[i*.038,.976,.306],.011,trim);
    }else if(id==='nebula'){
      for(let j=0;j<3;j++)oval([0,.758+j*.129,0],[.307,.054,.287],j===1?trim:accent);
    }else{
    add(box([0,.928,.224],[.186,.149,.083],.046),accent);
    add(box([0,.96,.302],[.135,.051,.018],.012),ink);
    for(let i=-1;i<=1;i++){
      dot([i*.089,.859,.305],.028,i===0?cream:trim);
      line([i*.063,.943,.322],[i*.063,.958+.012*(i+1),.322],.013,trim);
    }
    }
    oval([0,.675,0],[width,.073,.255],accent);
  }
  for(const s of sides){
    const arm=s>0?'armL':'armR',fore=s>0?'foreL':'foreR',leg=s>0?'legL':'legR',shin=s>0?'shinL':'shinR';
    const x=.17*s,h=(width+.164)*s;
    d.joints[leg]=[x,.646,0];d.joints[shin]=[x,.398,0];
    d.joints[arm]=[s*width,1.103,0];d.joints[fore]=[h,.9,0];
    d.on(byY(shin,leg,.322,.47));
    line([x,.64,0],[x,.18,0],.129,sea?ink:base,.11,sea?'cloth':'*plastic');
    d.on(shin);
    add(cyl([x,.29,0],.122,.115,.025,.147),boot,sea?'leather':'plastic');
    add(tor([x,.376,0],.136,.025),edge);
    oval([x,.151,.061],[.16,.146,.213],boot);
    oval([x,.057,.06],[.16,.051,.215],sea?ink:trim);
    if(sea) add(box([x,.28,.135],[.058,.05,.015],.01),gold);
    else oval([x,.158,.172],[.158,.103,.122],base,'*plastic');
    d.on(byY(fore,arm,.829,.956));
    line([s*width,1.095,0],[h,.679,.027],.123,accent,.099);
    d.on(arm);
    oval([s*(width+.056),1.069,0],[.155,.163,.156],base,sea?'*cloth':'*plastic');
    add(tor([s*(width+.056),1.066,0],.147,.023),edge);
    if(sea)for(let j=-1;j<=1;j++)line([s*(width+.178),1.063,j*.069],[s*(width+.197),.957,j*.069],.022,gold);
    d.on(fore);
    add(cyl([h,.843,.018],.121,.074,.025,.112),sea?cream:base);
    add(tor([h,.801,.018],.122,.02),edge);
    oval([h,.67,.064],[.134,.147,.131],sea?base:accent);
    dot([h-.075*s,.675,.16],.067,sea?base:accent);
  }

  d.on('head');
  const head=id==='loot'?box([0,1.559,0],[.5,.259,.354],.062):
    id==='rocket'?cyl([0,1.612,0],.408,.344,.098,.402):
    ell([0,1.603,0],[heavy?.497:.46,id==='pincer'?.309:.397,.386]);
  add(head,base,id==='pulsar'?'cloth':'vinyl',64);
  let ex=.174,ey=1.616,ez=.352,r=.117,lid=base,iris=trim,up=.89,tilt=.141,front=.415,top=1.983;
  const smile=(y:number,z:number,c=ink)=>add(path([[-.092,y+.031,z-.009],[0,y,z],[.092,y+.031,z-.009]],[.015,.017,.015]),c);
  const skull=(y:number,z:number)=>{
    oval([0,y,z],[.107,.09,.053],cream);
    for(const s of sides){
      dot([s*.041,y+.008,z+.046],.027,ink);
      line([s*.115,y-.062,z+.025],[-s*.114,y-.125,z+.025],.016,cream);
    }
  };
  const tricorn=(color:string)=>own(()=>{
    oval([0,1.961,0],[.482,.222,.375],color);
    for(const s of sides){
      line([0,1.919,.254],[s*.598,2.085,.01],.151,color,.069);
      line([0,1.833,.376],[s*.607,2.042,.07],.024,gold);
    }
    skull(2.016,.396);
  });
  switch(id){
    case 'macaw':
      ez=.384;iris='#33a2df';lid=cream;
      for(const s of sides){
        oval([s*.167,1.582,.236],[.217,.207,.168],cream);
        for(let j=0;j<3;j++)line([s*.349,1.65-j*.084,.081],[s*(.56-j*.052),1.744-j*.161,-.11],.097,[accent,gold,base][j],.011);
      }
      add(path([[0,1.531,.371],[0,1.485,.516],[0,1.358,.522]],[.133,.084,.014]),gold);
      oval([0,1.407,.405],[.114,.063,.086],ink);front=.544;
      tricorn(ink);break;
    case 'cannon':
      up=.56;tilt=.34;ey=1.683;ex=.191;
      oval([0,1.46,.162],[.453,.231,.292],cream);
      oval([0,1.465,.321],[.324,.128,.167],ink);
      for(let j=-3;j<=3;j++){
        const z=.486-.004*j*j;
        line([j*.077,1.557-.005*j*j,z-.016],[j*.077,1.457,z],.037,cream,.004);
        line([j*.077,1.374+.004*j*j,z-.016],[j*.077,1.423,z],.031,cream,.004);
      }
      for(const s of sides)line([s*.331,1.566,0],[s*.637,1.445,-.249],.141,base,.014);
      oval([0,1.844,0],[.46,.082,.35],'#d51d3c','cloth');
      own(()=>line([0,1.921,0],[0,2.229,-.242],.155,base,.016));
      front=.495;break;
    case 'loot':
      top=1.811;ey=1.622;ez=.363;up=.62;tilt=.32;lid=accent;
      for(const s of sides)add(box([s*.397,1.56,0],[.049,.259,.361],.021),gold);
      for(const y of [1.354,1.783])add(box([0,y,0],[.516,.038,.368],.014),gold);
      add(box([0,1.438,.353],[.303,.057,.031],.026),ink);
      for(let j=-3;j<=3;j++)line([j*.077,1.48,.386],[j*.077,1.404,.396],.039,cream,.004);
      for(let j=-3;j<=3;j++)dot([j*.106,1.824,.142*Math.cos(j)],.071,gold);
      break;
    case 'specter':
      up=.481;tilt=.37;ez=.378;lid=ink;
      for(const s of sides){
        oval([s*.175,1.629,.268],[.179,.165,.136],ink);
        dot([s*.304,1.483,.215],.084,base);
      }
      for(let i=-2;i<=2;i++)add(box([i*.077,1.391,.31],[.033,.077,.061],.017),cream);
      oval([0,1.504,.379],[.046,.052,.026],ink);
      tricorn(accent);break;
    case 'pincer':
      ex=.229;ey=1.799;ez=.24;r=.133;iris='#1f79a1';top=1.908;up=1.18;
      for(const s of sides){
        dot([s*.232,1.779,.129],.17,base);
        for(let i=0;i<3;i++)dot([s*(.224+.054*i),1.542,.343-i*.026],.023,cream);
      }
      smile(1.48,.358);
      own(()=>{oval([0,1.953,0],[.386,.125,.279],accent,'cloth');skull(1.996,.244)});
      break;
    case 'tusk':
      up=.551;tilt=.202;ey=1.67;
      for(const s of sides){
        oval([s*.123,1.49,.348],[.174,.112,.112],'#e1a263','cloth');
        line([s*.18,1.454,.396],[s*.149,1.17,.465],.063,cream,.018);
        for(let j=-1;j<=1;j++)line([s*.131,1.505,.452],[s*.407,1.49+j*.058,.375],.009,cream);
      }
      oval([0,1.561,.441],[.089,.046,.041],ink);
      own(()=>{
        add(cyl([0,1.966,0],.371,.146,.057,.471),cream,'cloth',50);
        oval([0,1.882,.124],[.431,.061,.407],accent);
        add(tor([0,1.95,0],.398,.039),gold);skull(2.025,.419);
      });break;
    case 'pulsar':
      ez=.387;lid=accent;up=1.09;
      for(const s of sides){
        dot([s*.361,1.877,-.036],.163,accent);
        rim([s*.377,1.892,.081],.094,.023,trim);
        oval([s*.168,1.607,.255],[.177,.175,.151],accent);
        oval([s*.08,1.484,.361],[.097,.069,.061],base);
      }
      oval([0,1.535,.42],[.068,.039,.032],ink);
      break;
    case 'orbit':
      up=.7;tilt=.26;
      for(let j=0;j<3;j++)add(at(tor([0,0,0],.388-j*.034,.031),[0,1.761+.059*j,0],[.031,0,.104],1),j===1?cream:accent);
      smile(1.466,.374);
      for(const s of sides)for(let j=0;j<3;j++)dot([s*(.213+j*.05),1.495+.015*j,.329-.028*j],.019,cream);
      break;
    case 'cosmo':
      ex=.204;ez=.347;r=.149;iris='#9d40ea';up=1.25;
      for(const s of sides){
        line([s*.367,1.561,0],[s*.612,1.753,-.112],.117,base,.016);
        oval([s*.282,1.468,.276],[.066,.026,.022],'#fa70ab');
      }
      smile(1.456,.366);break;
    case 'eclipse':
      up=.425;tilt=.394;ey=1.671;ez=.39;lid=ink;
      oval([0,1.66,.272],[.398,.177,.142],ink);
      for(const s of sides){
        line([0,1.711,.414],[s*.385,1.839,.207],.034,gold);
        line([s*.353,1.495,.119],[s*.528,2.097,-.072],.102,accent,.012);
        for(let i=0;i<3;i++)line([s*(.046+.047*i),1.391,.361],[s*(.056+.061*i),1.514,.39],.014,trim);
      }
      add(at(box([0,0,0],[.061,.061,.02],.007),[0,1.816,.351],[0,0,.785]),trim);
      break;
    case 'rocket':
      ez=.409;lid=ink;top=1.943;
      add(box([0,1.613,.306],[.359,.204,.117],.104),ink,'plastic',49);
      for(const s of sides){
        rim([s*.174,1.636,.421],.14,.021,accent);
        dot([s*.393,1.617,0],.112,accent);
      }
      for(let j=-2;j<=2;j++)dot([j*.041,1.467,.421],.016,trim);
      own(()=>{
        add(cyl([0,2,0],.389,.225,.044,.041),accent,'plastic',53);
        dot([0,2.228,0],.054,gold);
        add(tor([0,1.858,0],.36,.027),gold);
      });break;
    case 'nebula':
      up=1.21;iris='#eb408c';
      smile(1.465,.373);
      for(const s of sides)oval([s*.271,1.513,.301],[.068,.026,.02],'#ff96eb');
      own(()=>{
        add(ell([0,1.889,-.047],[.552,.298,.439]),base,'plastic',58);
        for(let j=0;j<14;j++){
          const a=j*Math.PI/7;
          dot([.477*Math.sin(a),1.798,.367*Math.cos(a)-.036],.084,j%2?trim:'#eb9cff');
          if(j%2===0)oval([.397*Math.sin(a),2.052,.327*Math.cos(a)-.036],[.078,.054,.067],cream);
        }
      });break;
  }
  for(const s of sides)d.eye([s*ex,ey,ez],r,{lid,iris,turn:s*.13,look:[-s*.16,0],up,low:.984,tilt:s*tilt,size:.76});
  d.drape(head,[0,1.59,0],.364,.268,.006);
  Object.assign(d.meta,{scale:heavy?.702:.717,hat:[0,top,0,.777,0],key:[0,.942,-.279,1],mouth:[0,1.45,front,.166],nose:[0,1.532,front,.064],brow:[ex,ey+.126,ez,.099],top:2.35});
  return d;
}
