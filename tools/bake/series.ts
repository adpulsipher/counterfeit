import { voyager } from './voyagers';
import { featured, type FeaturedId } from '../../src/data/series';
import { sph, ell, cap, path, box, tor, cyl, at, type S } from '../lab/sculpt';
import { Rig, byY, type V } from './rig';

const ink='#211c34', ivory='#fff2d9', gold='#ffc344', leather='#6f3728', silver='#c3d4e2';
const sides=[-1,1] as const;

function sculpt(id:FeaturedId) {
  if(featured[id].series==='Pirate'||featured[id].series==='Space') return voyager(id);
  const d=new Rig(), model=featured[id], [base,accent,trim]=model.colors;
  const ninja=model.series==='Ninja', iron=id==='boiler', wide=id==='bison'||id==='oni'||iron;
  const add=(shape:S,color:string,kind='plastic',n=32)=>d.add(shape,kind,color,n);
  const oval=(p:V,r:V,c:string,k='vinyl')=>add(ell(p,r),c,k);
  const bead=(p:V,r:number,c:string)=>add(sph(p,r),c,'plastic',20);
  const line=(a:V,b:V,r:number,c:string,end=r,k='plastic')=>add(cap(a,b,r,end),c,k);
  const rim=(p:V,r:number,w:number,c:string)=>add(at(tor([0,0,0],r,w),p,[Math.PI/2,0,0]),c);
  const hat=(fn:()=>void)=>{d.own=true;fn();d.own=false;};
  const width=wide?.365:.311, suit=ninja?ink:leather, boots=iron?ink:suit;
  d.joints={body:[0,0,0],head:[0,1.235,0],tail:[0,.737,-.219]};
  d.meta.tailOf='body';
  add(iron?box([0,.908,0],[width,.32,.268],.105):ell([0,.898,0],[width,.395,.271]),base,iron?'*vinyl':'*cloth',54);
  if(ninja){
    for(const s of sides){
      add(path([[s*.227,1.154,.136],[s*.117,1.051,.234],[-s*.128,.782,.242]],[.068,.059,.053]),suit,'cloth');
      add(path([[s*.197,1.13,.217],[s*.112,1.051,.289],[-s*.116,.797,.293]],[.016,.017,.016]),accent);
    }
    add(tor([0,1.184,0],.271,.091),accent,'cloth',48);
    if(id==='kappa'){
      oval([0,.95,-.244],[.421,.42,.218],trim);
      oval([0,.956,-.291],[.371,.379,.22],accent);
    }
  } else if(iron){
    rim([0,.987,.286],.172,.032,gold);
    oval([0,.987,.284],[.15,.15,.041],ink);
    for(let i=-2;i<=2;i++)line([i*.05,.902,.328],[i*.05,1.068,.328],.013,silver);
  } else {
    oval([0,.94,.128],[.176,.277,.156],ivory,'cloth');
    for(const s of sides){
      line([s*.22,1.1,.131],[s*.165,.743,.166],.104,id==='belle'?accent:leather,.087,'leather');
      for(let i=0;i<2;i++)bead([s*.152,.829+i*.102,.256],.023,gold);
    }
    add(tor([0,1.174,0],.268,.071),accent,'cloth');
    line([0,1.162,.265],[0,.995,.303],.121,accent,.026,'cloth');
    if(id==='belle'){
      add(cyl([0,.691,0],.409,.128,.031,.276),accent,'cloth',54);
      add(tor([0,.591,0],.382,.031),ivory);
    }
  }
  oval([0,.727,0],[width+.009,.079,.286],ninja?accent:ink,'leather');
  add(box([0,.732,.272],[.108,.074,.032],.026),gold);
  add(box([0,.732,.299],[.07,.042,.015],.013),accent);
  for(const s of sides){
    const arm=s>0?'armL':'armR',fore=s>0?'foreL':'foreR',leg=s>0?'legL':'legR',shin=s>0?'shinL':'shinR';
    const x=.17*s,h=(width+.159)*s;
    d.joints[leg]=[x,.649,0];d.joints[shin]=[x,.388,0];
    d.joints[arm]=[s*width,1.095,0];d.joints[fore]=[h,.89,0];
    d.on(byY(shin,leg,.314,.456));
    line([x,.623,0],[x,.188,0],.132,ninja?ink:'#34345b',.103,'cloth');
    d.on(shin);
    add(cyl([x,.287,0],.119,.124,.026,.145),boots,'leather');
    oval([x,.142,.063],[.158,.14,.22],boots,'leather');
    oval([x,.054,.062],[.156,.051,.217],ink);
    if(ninja){
      for(const k of sides)line([x+k*.086,.348,.097],[x-k*.078,.208,.103],.023,accent);
      oval([x,.134,.21],[.146,.086,.095],base,'*cloth');
    }else{
      add(tor([x,.39,0],.132,.023),gold);
      bead([x+s*.145,.193,-.014],.043,trim);
      oval([x,.122,.212],[.129,.078,.084],id==='phantom'?trim:gold);
    }
    d.on(byY(fore,arm,.817,.961));
    line([s*width,1.111,0],[h,.691,.038],wide?.136:.116,suit,.091,'cloth');
    d.on(arm);
    oval([s*(width+.049),1.06,0],[.156,.162,.156],base,iron?'*vinyl':'*cloth');
    if(wide) add(tor([s*(width+.049),1.055,0],.151,.024),trim);
    d.on(fore);
    add(cyl([h,.824,.021],.124,.079,.022,.115),ninja?accent:leather,'leather');
    for(const k of sides)add(tor([h,.82+k*.059,.021],.118,.015),ninja?ivory:gold);
    oval([h,.664,.066],[.134,.143,.146],iron?accent:ninja?ink:base);
    bead([h-.078*s,.677,.159],.068,iron?accent:ninja?ink:base);
    if(id==='digger'||id==='shade')for(let i=-1;i<=1;i++)line([h+i*.062,.659,.178],[h+i*.06,.563,.208],.026,silver,.006);
  }
  d.on('head');
  const head=iron?box([0,1.602,0],[.46,.351,.344],.141):ell([0,1.601,0],[wide?.498:.456,.409,.387]);
  if(id==='belle'||id==='tanuki'||id==='bison')d.fur(head,base,56,.018);
  else add(head,base,id==='shade'?'cloth':'vinyl',62);
  let ex=.174,ey=1.629,ez=.351,iris=trim,lid=base,up=ninja?.57:.88,tilt=ninja?.33:.12,front=.423;
  const ears=(c:string,inside:string,y=2.142)=>{
    for(const s of sides){
      line([s*.283,1.827,-.052],[s*.415,y,-.062],.157,c,.017);
      line([s*.307,1.885,.072],[s*.391,y-.072,-.006],.073,inside,.009);
    }
  };
  const muzzle=(color:string,nose:string)=>{
    for(const s of sides)oval([s*.079,1.491,.368],[.112,.08,.064],color);
    oval([0,1.556,.421],[.064,.042,.041],nose);
  };
  if(ninja){
    oval([0,1.804,0],[.438,.088,.369],accent,'cloth');
    add(box([0,1.81,.359],[.137,.06,.025],.019),silver);
    for(const s of sides)bead([s*.101,1.81,.386],.014,ink);
    add(at(box([0,0,0],[.033,.033,.011],.006),[0,1.811,.388],[0,0,.785]),ink);
  }
  const stetson=(c:string,band:string)=>hat(()=>{
    oval([0,1.883,0],[.606,.072,.501],c,'leather');
    for(const s of sides)line([s*.421,1.884,0],[s*.614,1.98,-.043],.073,c,.032,'leather');
    add(cyl([0,2.012,0],.365,.173,.061,.299),c,'leather',50);
    add(tor([0,1.966,0],.344,.041),band);
    bead([0,1.969,.375],.049,gold);
  });
  switch(id){
    case 'shade':
      ears(ink,accent);
      oval([0,1.479,.239],[.401,.174,.18],ink,'cloth');
      for(const s of sides)for(let i=0;i<2;i++)line([s*.193,1.482-i*.048,.399],[s*.301,1.542-i*.043,.352],.012,trim);
      d.on('tail');
      add(path([[0,.734,-.2],[.332,.633,-.506],[.611,.781,-.48],[.654,1.077,-.381]],[.065,.063,.057,.046]),base);
      bead([.654,1.077,-.381],.061,trim);
      break;
    case 'sakura':
      for(const s of sides) {
        for(let j=0;j<3;j++)line([s*.324,1.649-j*.061,.081],[s*(.562-.041*j),1.843-j*.15,-.143],.095,j===1?accent:ivory,.009);
        line([s*.268,1.538,.297],[s*.349,1.581,.258],.016,accent);
      }
      line([0,1.531,.376],[0,1.431,.603],.093,gold,.011);front=.551;
      hat(()=>{for(let i=-1;i<=1;i++)line([0,1.95,0],[.156*i,2.212-.088*Math.abs(i),-.146],.081,i?ivory:accent,.014)});
      break;
    case 'kappa':
      up=.81;tilt=.14;
      for(const s of sides)for(let j=0;j<2;j++)line([s*.356,1.552+j*.102,0],[s*.55,1.588+j*.143,-.113],.088,accent,.017);
      oval([0,1.483,.363],[.234,.071,.171],gold);oval([0,1.422,.373],[.197,.048,.144],'#ee8022');front=.529;
      hat(()=>{
        for(let i=0;i<10;i++){const a=.6283*i;line([.234*Math.sin(a),1.913,.234*Math.cos(a)],[.37*Math.sin(a),2.086,.37*Math.cos(a)],.091,accent,.011)}
        add(tor([0,2.007,0],.214,.042),gold);
        oval([0,2.012,0],[.207,.038,.207],'#41fbea');
      });
      break;
    case 'kitsune':
      ears(base,ink,2.222);muzzle(ivory,ink);
      for(const s of sides){
        for(let i=0;i<2;i++)line([s*.239,1.51-i*.063,.218],[s*.516,1.633-i*.153,.053],.104,ivory,.012);
        line([s*.23,1.512,.331],[s*.342,1.575,.282],.024,accent,.009);
      }
      break;
    case 'oni':
      up=.39;tilt=.43;
      for(const s of sides){
        add(path([[s*.24,1.885,.084],[s*.356,2.066,.028],[s*.297,2.247,-.071]],[.097,.062,.007]),ivory);
        line([s*.384,1.607,0],[s*.631,1.772,-.106],.121,base,.009);
        rim([s*.482,1.484,.038],.071,.018,gold);
      }
      oval([0,1.451,.345],[.281,.106,.088],accent);
      for(const s of sides)line([s*.161,1.404,.413],[s*.223,1.558,.462],.052,ivory,.007);
      break;
    case 'tanuki':
    case 'bandit':
      for(const s of sides){
        bead([s*.352,1.846,-.079],.146,base);
        bead([s*.366,1.853,.007],.091,ink);
        oval([s*.182,1.611,.239],[.223,.157,.151],ink);
      }
      ez=.38;lid=ink;
      if(ninja){
        muzzle(ivory,ink);
        hat(()=>{oval([0,1.856,0],[.563,.049,.563],leather);add(cyl([0,1.998,0],.565,.157,.026,.063),'#ebb154','cloth',54);add(tor([0,1.851,0],.531,.033),accent)});
      }else{
        oval([0,1.445,.221],[.386,.181,.197],accent,'cloth');
        for(let i=-2;i<=2;i++)bead([.089*i,1.455,.417-.007*i*i],.019,ivory);
        stetson(ink,accent);
      }
      d.on('tail');
      for(let i=0;i<6;i++)oval([.094*i,.708+.011*i*i,-.256-.067*i],[.138,.127,.152],i%2?ink:base,'cloth');
      break;
    case 'bison':
      up=.59;tilt=.26;
      for(const s of sides)add(path([[s*.39,1.686,0],[s*.598,1.704,.042],[s*.71,1.913,.051]],[.099,.069,.007]),ivory);
      oval([0,1.457,.325],[.296,.145,.17],'#efab74');
      for(const s of sides)oval([s*.111,1.474,.479],[.041,.034,.022],ink);
      rim([0,1.395,.488],.073,.017,gold);front=.493;
      stetson('#c27634',leather);
      break;
    case 'belle':
      for(const s of sides){
        line([s*.277,1.794,-.071],[s*.524,2.211,-.104],.117,ivory,.092,'cloth');
        line([s*.332,1.921,.025],[s*.511,2.187,-.034],.061,'#ff93b9',.052);
        oval([s*.278,1.513,.314],[.062,.027,.018],'#ff85a8');
      }
      muzzle(ivory,accent);iris='#247993';up=1.14;
      hat(()=>{oval([0,1.978,0],[.351,.055,.392],accent);add(cyl([0,2.064,0],.239,.115,.038,.188),accent);add(tor([0,2.054,0],.21,.028),trim)});
      break;
    case 'digger':
      for(const s of sides){
        bead([s*.394,1.693,0],.107,base);
        rim([s*.175,1.628,.361],.153,.026,gold);
        for(let i=-1;i<=1;i++)line([s*.151,1.471,.37],[s*.443,1.474+i*.065,.283],.01,ivory);
        add(box([s*.04,1.414,.424],[.035,.054,.038],.009),ivory);
      }
      oval([0,1.512,.372],[.151,.086,.112],'#fd8f99');ez=.369;
      hat(()=>{oval([0,1.893,0],[.481,.209,.417],accent);oval([0,1.826,.069],[.525,.047,.488],gold)});
      break;
    case 'boiler':
      add(box([0,1.641,.307],[.392,.175,.063],.056),ink);
      ez=.368;lid=ink;
      for(const s of sides){
        rim([s*.181,1.646,.372],.154,.023,gold);
        bead([s*.453,1.616,0],.112,accent);
      }
      for(let i=-3;i<=3;i++)line([i*.073,1.373,.339],[i*.069,1.473,.341],.024,silver);
      hat(()=>{
        add(box([0,1.936,0],[.51,.052,.407],.03),accent);
        add(cyl([0,2.076,0],.117,.136,.012,.187),ink);
        add(tor([0,2.187,0],.172,.028),gold);
      });
      break;
    case 'phantom':
      ears(base,trim,2.224);up=.43;tilt=.26;
      oval([0,1.436,.326],[.218,.156,.188],'#675584');
      for(const s of sides)oval([s*.087,1.463,.495],[.026,.045,.02],ink);
      line([0,1.883,.339],[0,1.529,.419],.055,trim,.024);
      for(let i=0;i<5;i++)line([0,1.883-i*.127,-.215],[.226,1.937-i*.118,-.555],.132,i%2?accent:trim,.024);
      front=.517;ez=.335;stetson(ink,trim);
  }
  d.on('head');
  for(const s of sides)d.eye([s*ex,ey,ez],.118,{lid,iris,turn:s*.12,look:[-s*.166,0],up,low:.984,tilt:s*tilt,size:.74});
  d.drape(head,[0,1.601,0],.38,.269,.006);
  Object.assign(d.meta,{scale:wide?.712:.735,hat:[0,iron?1.934:1.983,0,.764,0],key:[0,.933,id==='kappa'?-.511:-.272,1.04],mouth:[0,1.453,front,.158],nose:[0,1.54,front,.067],brow:[ex,1.741,ez,.109],top:2.265});
  return d;
}
export const seriesToys=Object.fromEntries((Object.keys(featured) as FeaturedId[]).map(id=>[id,()=>sculpt(id)]));
