import { sph, ell, cap, path, box, tor, uni, sub, at, type S } from '../lab/sculpt';
import { Rig, byY, type V } from './rig';

const gold = '#ffc258', ivory = '#fff2d5', ink = '#211c38', aqua = '#48f6ed';
const sides = [1,-1] as const;
type Design = 'sol' | 'luna' | 'abyss' | 'ronin';

export function legendary(id: Design) {
  const d = new Rig(), bird = id === 'sol', bun = id === 'luna', fish = id === 'abyss', sam = id === 'ronin';
  const trim = fish ? aqua : gold, base = bird ? '#992239' : bun ? '#503184' : fish ? '#123256' : ink;
  const accent = bird ? '#ff6924' : bun ? '#ff91cb' : fish ? '#1686a9' : '#ed4037';
  const add = (shape:S, color:string, kind='plastic', n=36) => d.add(shape,kind,color,n);
  const gilt = (shape:S) => add(shape,trim,'plastic');
  d.joints = {body:[0,0,0],head:[0,1.23,0],tail:fish?[0,.76,-.18]:[0,1.83,0]};
  d.meta.tailOf = fish ? 'body' : 'head';
  add(ell([0,.91,0],bun?[.32,.39,.27]:[.34,.38,.25]),base,bun?'knit':'vinyl',58);
  if (sam) {
    for(let i=0;i<3;i++) {
      add(box([0,.75+i*.13,0],[.32-i*.018,.09,.242],.06),base,'*plastic');
      gilt(cap([-.25,.69+i*.13,.242],[.25,.69+i*.13,.242],.015));
    }
  } else {
    add(ell([0,.91,.09],[.28,.34,.197]),ivory,bun?'*knit':'vinyl');
  }
  add(tor([0,1.18,0],.289,.089),accent,bun?'*knit':'leather',52);
  gilt(tor([0,1.12,0],.3,.028));
  gilt(at(tor([0,0,0],.101,.026),[0,1.043,.303],[Math.PI/2,0,0]));
  add(sph([0,1.043,.304],.091),base);
  for(const s of sides) {
    const l = s>0?'L':'R', x=s*.17, elbow:V=[s*.46,.91,0];
    const arm = ('arm'+l) as 'armL'|'armR', fore = ('fore'+l) as 'foreL'|'foreR';
    const leg = ('leg'+l) as 'legL'|'legR', shin = ('shin'+l) as 'shinL'|'shinR';
    d.joints[arm]=[s*.31,1.12,0];
    d.joints[fore]=elbow;
    d.joints[leg]=[x,.66,0];
    d.joints[shin]=[x,.39,.01];
    d.on(byY(shin,leg,.33,.46));
    add(cap([x,.64,0],[x,.16,0],.121),base,bun?'knit':'leather');
    d.on(shin);
    add(ell([x,.156,.06],bun?[.16,.151,.234]:[.157,.15,.202]),base,bun?'*cloth':'*vinyl');
    add(ell([x,.069,.06],[.16,.065,.205]),bun?accent:ink);
    gilt(tor([x,.289,0],.124,.024));
    if (!bun) add(ell([x,.32,.112],[.103,.128,.055]),accent,'plastic');
    d.on(byY(fore,arm,.84,.98));
    add(cap([s*.32,1.096,0],[s*.49,.68,.04],.12,.093),bun?ivory:base,bun?'cloth':'vinyl');
    d.on(arm);
    if(sam) for(let i=0;i<3;i++){
      add(box([s*(.41+i*.04),1.145-i*.072,0],[.136,.05,.17],.038),i===1?accent:ink,'plastic');
      gilt(sph([s*(.48+i*.04),1.145-i*.072,.168],.024));
    } else {
      add(ell([s*.38,1.075,0],[.155,.15,.17]),base,bun?'*knit':'*plastic');
      gilt(tor([s*.38,1.03,0],.149,.019));
    }
    d.on(fore);
    add(ell([s*.49,.65,.061],[.14,.161,.145]),bun?ivory:base,bun?'cloth':'*vinyl');
    add(sph([s*.417,.678,.151],.066),bun?ivory:base,bun?'cloth':'*vinyl');
    gilt(tor([s*.48,.788,.021],.121,.027));
  }
  d.on('head');
  const head=ell([0,1.588,0],[.468,.416,.389]);
  if(bun) d.fur(head,ivory,64,.023);
  else add(head,base,sam?'plastic':'*vinyl',70);
  if(bird) {
    for(const s of sides) {
      add(ell([s*.155,1.565,.232],[.223,.235,.16]),ivory);
      gilt(path([[s*.05,1.69,.405],[s*.29,1.802,.319],[s*.49,1.898,.089]],[.037,.057,.009]));
      for(let i=0;i<3;i++) add(cap([s*.331,1.55-i*.071,.122],[s*(.621-i*.06),1.79-i*.16,-.097],.102,.008),i===1?gold:accent,'plastic');
    }
    add(cap([0,1.517,.394],[0,1.42,.54],.108,.014),gold,'plastic');
    add(ell([0,1.416,.411],[.079,.056,.072]),accent);
    d.own=true; d.on('tail');
    for(const s of [-1,0,1]) add(path([[0,1.89,0],[s*.121,2.044,-.023],[s*.223,2.274-Math.abs(s)*.111,-.19]],[.1,.082,.01]),s?accent:gold,'plastic');
    d.own=false;
  } else if(bun) {
    for(const s of sides) {
      d.on('tail');
      const ear=(z:number,w:number,h:number)=>at(ell([0,0,0],[w,h,w*.72]),[s*.23,2.036,z],[-.17,0,-s*.311]);
      add(ear(-.065,.126,.379),ivory,'cloth',50);
      add(ear(-.013,.082,.31),accent,'vinyl',46);
      d.on('head');
      add(ell([s*.283,1.495,.302],[.071,.035,.02]),accent);
      add(ell([s*.058,1.48,.371],[.077,.063,.044]),ivory);
      d.on('tail'); gilt(tor([s*.283,2.218,-.09],.126,.021));
    }
    d.on('head'); add(ell([0,1.52,.418],[.047,.033,.026]),base);
    add(sub(ell([0,1.843,.351],[.094,.096,.03]),sph([.036,1.881,.35],.08)),gold,'plastic',44);
    d.on('body'); d.fur(sph([0,.675,-.276],.132),ivory,36,.03);
  } else if(fish) {
    add(ell([0,1.444,.185],[.437,.234,.24]),base);
    add(ell([0,1.436,.342],[.33,.133,.113]),ink);
    for(let i=-3;i<=3;i++){
      const a=i*.076, z=.459-i*i*.005;
      add(cap([a,1.537-i*i*.004,z-.014],[a,1.431-i*i*.001,z],.038,.004),ivory);
      add(cap([a,1.35+i*i*.004,z-.013],[a,1.405+i*i*.003,z],.032,.004),aqua);
    }
    for(const s of sides) {
      for(let i=0;i<3;i++) add(cap([s*.381,1.578-i*.079,0],[s*(.668-i*.056),1.76-i*.173,-.156],.095,.009),i===1?aqua:base);
      for(let i=0;i<3;i++) gilt(sph([s*(.36+i*.028),1.645-i*.034,.242-i*.036],.022));
    }
    d.on('tail');
    add(cap([0,.758,-.15],[0,.625,-.624],.164,.069),base,'*vinyl');
    for(const s of sides) add(cap([0,.628,-.608],[s*.311,.772,-.821],.095,.013),aqua);
  } else {
    add(ell([0,1.78,-.045],[.526,.31,.435]),base,'*plastic',64);
    add(ell([0,1.769,.037],[.543,.066,.462]),ink,'plastic',54);
    gilt(ell([0,1.793,.039],[.537,.041,.466]));
    add(box([0,1.433,.292],[.29,.125,.118],.084),accent,'plastic');
    for(let i=-2;i<=2;i++) add(cap([i*.054,1.388,.408],[i*.061,1.472,.408],.014),ink);
    for(const s of sides) {
      for(let i=0;i<3;i++) add(box([s*(.419+i*.027),1.677-i*.113,-.051],[.077,.077,.268],.045),i===1?accent:ink,'plastic');
      add(cap([s*.19,1.402,.388],[s*.247,1.551,.434],.055,.006),ivory);
      gilt(path([[0,1.827,.457],[s*.235,1.89,.404],[s*.451,2.051,.238],[s*.56,2.284,.074]],[.056,.079,.056,.006]));
    }
    add(sph([0,1.852,.469],.079),accent,'plastic');
  }
  d.on('head');
  for(const s of sides) d.eye([s*(fish?.19:.171),fish?1.702:1.626,bird?.376:.345],fish?.115:.121,
    {lid:bun?ivory:base,turn:s*.16,look:[-s*.19,.015],low:bun?1.12:.88,iris:fish?aqua:bun?'#9354ec':bird?'#fa651a':'#ff3930',size:bun?.84:.74,up:bun?1.23:fish?.75:.45,tilt:bun?0:s*.34});
  d.drape(head,[0,1.59,0],.38,.301,.007);
  Object.assign(d.meta,{scale:bun?.705:.739,hat:[0,sam?2.049:1.962,.038,.75,0],key:[0,.96,-.251,1.1],mouth:[0,1.43,bird?.533:.457,.162],nose:[0,1.53,.434,.065],brow:[.17,1.758,.373,.112],top:bun?2.42:2.31});
  return d;
}



