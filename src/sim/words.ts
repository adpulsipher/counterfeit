// The words bots understand. The typing box uses the same list, so whatever it underlines is exactly what they hear.
import type { Act } from './protocol';
import type { MapDef } from '../maps/types';
import { COLORS, ITEM, itemKey } from '../data/items';
import { HALL } from '../core/world';
import { inPoly } from '../core/geom';
import { PLAIN } from './plain';

export type Tag = 'KILLED' | 'VENTED' | 'SUS' | 'VOTE' | 'TRUST' | 'WITH ME' | 'WITH' | 'SAW' | 'NEAR' | 'FAKING' | 'FOLLOWED' | 'LYING' | 'BODY' | 'SELF REPORT' | 'INSPECTED' | 'TASK' | 'WHERE' | 'WHY' | 'WHO' | 'LAST SEEN' | 'SKIP' | 'AGREE' | 'NO' | 'NOT' | 'DID IT' | 'MAYBE' | 'HALL' | 'HI' | 'BY' | 'ME' | 'THEM' | 'YOU' | 'WAS';
interface Word { about: string; forms: string; soft?: boolean }
/** soft words are understood but too ordinary to underline. The first form is the one autofill offers. */
export const WORDS: Record<Tag, Word> = {
  KILLED: { about: 'You saw them break a toy', forms: 'killed,kill,kills,killing,killer,kil,klled,murdered,murder,murders,murdering,murderer,stabbed,stab,stabbing,offed,slayed,slay,slaughtered,smoked,iced,unalived,unalive,eliminated,eliminate,assassinated,executed,destroyed,wrecked,clapped,deleted,ended him,ended her,ended them,took out,took him out,took her out,took them out,broke,breaks,breaking,breaker,smashed,snapped,sliced,shanked,merked,murked,wasted,break,destroy,destroys,delete,deletes,execute,executes,eliminates,eliminating,double kill,double killed,caught red handed,red handed,caught in 4k,in 4k,pulled the key,pulled his key,pulled her key,pulled their key,stack kill,stack killed' },
  VENTED: { about: 'You saw them use a mouse hole', forms: 'vented,vent,vents,venting,venter,mouse hole,mousehole,mouse holes,mouseholes,hole,holes,jumped in a hole,went down a hole,down a hole,popped out,popped up,crawled out,climbed out,climbed in,went in the wall,came out of the wall,out of the wall,tunnel,tunneled,tunneling,hopped in,vent hopping' },
  SUS: { about: 'You suspect them', forms: 'sus,sussy,sussy baka,suss,sussed,sussing,sussin,susge,suspicious,suspicion,suspect,suspects,suspected,suspecting,suspicions,sketchy,sketch,shady,fishy,shifty,weird,strange,dodgy,creepy,guilty,odd,phony,impostor,imposter,impostors,imposters,imposta,impasta,imp,imps,counterfeit,counterfeits,the fake,a fake,traitor,evil,bad guy,baddie,villain,acting off,seems off,looks off,kinda off,acting weird,acting strange,acting different,dont like,bad feeling,bad vibes,100 percent,its them,quiet,too quiet,silent,hiding something,nervous,the one,my guess' },
  VOTE: { about: 'You want them sent back', forms: 'vote,voting,voted,votes,vote out,vote for,vote off,eject,ejected,ejecting,yeet,yeeted,kick,kick out,kicked,send back,send him back,send her back,send them back,send,get rid of,get rid,throw out,boot,boot out,launch,launched,off with,lynch,banish,get out,get him out,get her out,get them out' },
  TRUST: { about: 'You think they are a real toy', forms: 'trust,trusts,trusted,trusting,trustworthy,safe,innocent,inno,innocence,clear,cleared,clearing,clears,hard clear,hard cleared,hardclear,soft clear,softclear,vouch,vouched,vouching,legit,genuine,real toy,a real one,crew,crewmate,crewmates,good guy,is good,hes good,shes good,theyre good,is fine,hes fine,shes fine,theyre fine,is ok,is chill,not sus,isnt sus,not the imposter,not the impostor,not it,isnt it,valid,confirmed,proven,on our side' },
  'WITH ME': { about: 'You two were together', forms: 'with me,was with me,were with me,next to me,beside me,by my side,with us,near me,i was with,im with,i was next to,i was beside,together,we were,we both,same room as me,vouch for me,vouches for me,back me up,backs me up,saw me the whole time,my alibi' },
  WITH: { about: 'Two toys were together', forms: 'with,alongside,next to,beside,accompanied' },
  SAW: { about: 'You saw it yourself', forms: 'saw,see,sees,seen,seeing,watched,watching,noticed,spotted,spot,witnessed,witness,caught,catch,looked at' },
  NEAR: { about: 'They were close to the body', forms: 'near the body,near,nearby,near it,by the body,at the body,on the body,over the body,standing over,next to the body,beside the body,around the body,close to,close to the body,close by,at the scene,ran,ran away,ran off,ran from,running,running away,run away,left the body,leaving,left,fled,fleeing,sprinted,coming from,came from,walked away,walking away,walked out,came out of,passed the body,walked past the body,ignored the body' },
  FAKING: { about: 'They pretended to do a task', forms: 'faking,faked,fake,fakes,fake task,fake tasks,fake tasking,faking tasks,faked a task,pretended,pretending,pretend,bar didnt move,bar never moved,bar didnt go up,task bar didnt move,didnt do a task,not doing tasks,not doing task,no tasks,isnt doing tasks,standing still,standing there,just standing,afk,doing nothing' },
  FOLLOWED: { about: 'They kept following someone', forms: 'followed,following,follow,follows,followed me,following me,chased,chasing,chase,chased me,stalked,stalking,stalker,stalk,trailing,tailing,tailed,shadowing,hunting,hunted,creeping,on my tail' },
  LYING: { about: 'What they said is not true', forms: 'lying,lied,lies,lieing,lie,liar,lyin,false,cap,capping,capper,thats cap,bs,bull,nonsense,made up,making it up,not true,isnt true,bluffing,bluff,gaslighting,gaslight,deflecting,contradicted,wrong story' },
  BODY: { about: 'A broken toy', forms: 'body,bodies,corpse,dead,dead body,died,death,broken,broken toy,in pieces,got killed,was killed,were killed,been killed,got broken,was broken,got murdered,was murdered,is dead,found dead,found the body,found a body,found body,found it,found,find,finds,report,reports,reported,reporting' },
  'SELF REPORT': { about: 'They reported their own break', forms: 'self report,self reported,selfreport,self reporting,self reports,reported his own,reported her own,reported their own' },
  INSPECTED: { about: 'They passed inspection', forms: 'inspected,inspection,inspect,passed inspection,passed the inspection,stamp,stamped,got stamped,scanned,scan,scans,scanning,medbay scan,med scan,visual,visual task' },
  TASK: { about: 'They did a real task', forms: 'task,tasks,tasking,did a task,did his task,did her task,did their task,doing tasks,doing a task,doing his tasks,doing her tasks,finished a task,bar went up,bar moved,bar go up,task bar went up' },
  WHERE: { about: 'Ask where someone was', forms: 'where,wheres,where were you,where was,where were,where is,where at,whereabouts,location,locations,locs,loc,alibi,alibis,position,what room,which room' },
  WHY: { about: 'Ask for a reason', forms: 'why,why though,y tho,how come,how do you know,how do u know,what makes you,proof,prove it,prove,evidence,reason,reasons,explain,based on what,says who,what did,what was,what were,what are' },
  WHO: { about: 'Ask who it might be', forms: 'who,whos,who is it,who is,who was,whom,anyone,any sus,any ideas,ideas,thoughts,what happened' },
  'LAST SEEN': { about: 'Where you last saw them', forms: 'last seen,last saw,last,earlier,before that,a while ago,previously' },
  SKIP: { about: 'Vote for nobody', forms: 'skip,skips,skipping,skipped,skip vote,vote skip,no vote,no one,nobody,pass' },
  AGREE: { about: 'You agree', forms: 'agree,agrees,agreed,yes,yeah,yea,yep,yup,ya,yh,true,same,facts,fr,real,exactly,right,correct,makes sense,ok,okay,bet,sure,i think so too,me too,good point,good idea,also think' },
  NO: { about: 'You disagree', forms: 'no,nah,nope,naw,disagree,wrong,incorrect,no way,not really' },
  NOT: { about: 'Turns a word around', forms: 'not,didnt,didn,dident,did not,wasnt,was not,isnt,is not,arent,are not,werent,dont,do not,doesnt,does not,cant be,cant,cannot,couldnt,never,aint,havent,hasnt,wouldnt,wont,without' },
  'DID IT': { about: 'You are sure it was them', forms: 'did it,do it,done it,doing it,did that,does it,its him,its her,it was him,it was her' },
  MAYBE: { about: 'You are not certain', forms: 'maybe,not sure,dont know,idk,no idea,no clue,dunno,not certain,probably,prob,probs,prolly,might,mightve,might have,could be,could have,couldve,think,thinking,i think,guess,i guess,guessing,possibly,perhaps,likely,feel like,leaning,if', soft: true },
  HALL: { about: 'A hallway', forms: 'hall,hallway,halls,corridor,hallways,outside' },
  HI: { about: 'Say hello', forms: 'hi,hello,hey,heyo,yo,sup,hiya', soft: true },
  BY: { about: '', forms: 'by', soft: true },
  ME: { about: '', forms: 'i,me,im,i am,ive,ill,my,myself,mine,id', soft: true },
  THEM: { about: '', forms: 'he,she,they,him,her,them,hes,shes,theyre,theyve,his,their,that guy,that one,that,thats,this guy', soft: true },
  YOU: { about: '', forms: 'you,youre,your,u,ur,yourself,you are,you were', soft: true },
  WAS: { about: '', forms: 'was,were,is,are,went,been,am,in,at,inside,its,it was,it is,its gotta be,has to be,gotta be,must be,only', soft: true },
};
/** Ordinary words that must never be "corrected" into one of the words above. */
const COMMON = new Set('about above after again all almost alone also always and another any anybody anything around as ask asked away back bad be because become before being below best better between big both bro but buy call called came can care case change check come could cool cuz cause day did different do does doing done door doors down during each either else end enough even ever every everybody everyone everything exact eye eyes far fast feel feels few final fine first five floor for four from fun game games gave get gets getting girl give go goes going gone good got great guess guy guys had half hand happen happened hard has have he heard help here hers high hold home hope hour how huge idea into it item its join jump just keep kept key kind kinda knew know known large late later least less let lets light lights like line literally little live living long look looking looks lol lose lost lot loud love low mad made main make makes making man many map mate mean means meet meeting men might mind minute moment money more most move moved moving much must name need needs new next nice night none nothing now of off often oh old on once one only open or other our out over own part party people person place plan play played player players playing please point power pretty pull push put quick quickly quite radio rather read ready really rest right room rooms round said say saying says second seem seems self set she shop short should show shut sick side since sit six slow small so some someone something sometimes soon sorry sound speak stand start started stay still stop story stuff such take taken taking talk talking tell ten than thank thanks that the their then there these they thing things those though thought three through throw time times today told tomorrow tonight too took top train tried try trying turn turned two type under until up upon us use used using very wait walk walked wall walls want wanted wants watch way we well went what whats when which while whole will win wish without woman wood word words work working world would write yet you young your youre zero whether whose'.split(' '));

export interface Speaker { id: string; name: string; color: number; toy?: string }
export interface Item { kind: 'word' | 'name' | 'room'; tag?: Tag; id?: string; label: string; form: string; soft?: boolean; rank: number }
export interface Token extends Item { at: number; end: number; exact: boolean }
export interface Lexicon { keys: Map<string, Item>; single: string[]; offers: { key: string; item: Item }[]; me: string; map: MapDef; players: Speaker[]; dead: Set<string>; by?: string }
/** What has been said so far, so "he vented" and "kiln" as an answer both make sense. */
export interface Talk { who?: string; to?: string } // to: whoever last spoke about this player, for "you're lying"

const squash = (s: string) => s.toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const NICK: Record<string, string> = { // other things people call the rooms
  rug: 'story,rug,carpet,middle,center,centre', castle: 'castle,blocks,fort', dollhouse: 'doll house,dollhouse,dolls', lookout: 'lookout,look out', night: 'nightlight,night light,moon,lamp', bed: 'under bed,bed,beds,underbed', craft: 'crafts,craft,crayons,arts', chest: 'chest,toybox,toy box', depot: 'depot,train station,station,trains',
  hub: 'hub,clockwork,clock,middle,center,centre', assembly: 'assembly,assembly line,factory', shipping: 'shipping,packing,boxes,conveyor', paint: 'paint,painting,paints', kiln: 'kiln,oven,furnace,fire', springs: 'spring,springs,testing', quality: 'quality,qc,control', wood: 'woodshop,wood shop,sawmill', office: 'office,toymaker,toymakers', fuses: 'boiler,boiler room,closet,fuses,fuse box,electrical,elec',
  sky: 'skylight,sky,middle,center,centre', arcade: 'arcade,games room', mirrors: 'mirrors,mirror,gallery', wardrobe: 'wardrobe,grandmas,grandma,clothes', records: 'records,record,den,vinyl', chimney: 'chimney,fireplace,bricks', trunks: 'trunk,trunks,maze', birdcage: 'birdcage,bird cage,cage,bird,birds', wiring: 'wiring,wires,nook',
};
export function lexicon(players: Speaker[], me: string, map: MapDef, dead: Iterable<string> = [], by?: string): Lexicon {
  const keys = new Map<string, Item>(), put = (k: string, it: Item) => { k = squash(k); if (!k) return; if (!keys.has(k)) keys.set(k, it); const j = k.replace(/ /g, ''); if (j !== k && j.length > 5 && !keys.has(j)) keys.set(j, it); };
  for (const p of players) { const it: Item = { kind: 'name', id: p.id, label: p.name, form: p.name, rank: 0 }; put(p.name, it); }
  const once = (f: (p: Speaker) => string[]) => { const n: Record<string, Speaker[]> = {}; for (const p of players) for (const w of new Set(f(p).map(squash))) (n[w] ||= []).push(p); for (const w in n) if (n[w].length === 1 && !(w in WORD_KEYS) && !COMMON.has(w)) put(w, { kind: 'name', id: n[w][0].id, label: n[w][0].name, form: n[w][0].name, rank: 3 }); };
  for (const r of map.rooms) if (!r.hall) put(r.name, { kind: 'room', id: r.name, label: r.name, form: r.name, rank: 1 });
  for (const r of map.rooms) if (!r.hall) for (const k of (NICK[r.id] || r.nick || '').split(',')) put(k, { kind: 'room', id: r.name, label: r.name, form: r.name, rank: 4 });
  const desk = map.rooms.find((r) => !r.hall && inPoly(r.poly, map.camDesk.x, map.camDesk.y)); if (desk) for (const k of ['cams', 'cameras', 'camera', 'cam', 'security', 'on cams', 'watching cams']) put(k, { kind: 'room', id: desk.name, label: desk.name, form: desk.name, rank: 5 });
  once((p) => { const n = p.toy ? ITEM[itemKey('toy', p.toy)]?.name || '' : ''; return n ? [n, p.toy!, ...n.split(/[ -]/).filter((w) => w.length > 3)] : []; });
  once((p) => [COLORS[p.color]?.name || '', ...(COLORS[p.color]?.alt || [])].filter((w) => w && !keys.has(squash(w))));
  for (const k in WORD_KEYS) if (!keys.has(k)) keys.set(k, WORD_KEYS[k]);
  const offers = [...keys].map(([key, item]) => ({ key, item })).filter((o) => !o.item.soft && (o.item.kind === 'word' || o.item.rank < 5));
  return { keys, single: [...keys.keys()].filter((k) => !k.includes(' ') && k.length > 3), offers, me, map, players, dead: new Set(dead), by };
}
const WORD_KEYS: Record<string, Item> = {};
for (const t in WORDS) { const w = WORDS[t as Tag]; w.forms.split(',').forEach((f, i) => { WORD_KEYS[f] ||= { kind: 'word', tag: t as Tag, label: t, form: f, soft: w.soft, rank: i ? 6 + i * 0.01 : 2 }; }); }

/** Edits needed to turn a into b. Two swapped letters count as one slip. Stops early past `max`. */
export function slips(a: string, b: string, max: number): number {
  const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1; let p2: number[] = [], p = Array.from({ length: m + 1 }, (_, i) => i);
  for (let i = 1; i <= n; i++) { const c = [i]; let low = i; for (let j = 1; j <= m; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c.push(v); low = Math.min(low, v); } if (low > max) return max + 1; p2 = p; p = c; } return p[m];
}
/** The word somebody most likely meant, or nothing if it is a guess. */
function near(w: string, L: Lexicon): Item | null {
  for (const r of ['$1$1', '$1']) { const t = w.replace(/(.)\1{2,}/g, r); if (t !== w && L.keys.has(t)) return L.keys.get(t)!; }
  if (COMMON.has(w) || PLAIN.has(w) || /^\d+$/.test(w)) return null;
  if (w.length > 4 && w.endsWith('s') && L.keys.get(w.slice(0, -1))?.kind === 'name') return L.keys.get(w.slice(0, -1))!;
  if (w.length < 4) return null;
  const bare = (x: string) => x.replace(/[aeiouy]/g, ''), wb = bare(w);
  const max = w.length < 6 ? 1 : w.length < 9 ? 2 : 3; let best: Item | null = null, score = 99, tie = false;
  for (const k of L.single) {
    if (Math.abs(k.length - w.length) > max || (k.length < 5 && w.length < 4)) continue; const d = slips(w, k, max); if (d > max || (d > 1 && k.length < 6)) continue; if (k[0] !== w[0] && (d > 1 || k.length < 5)) continue;
    const it = L.keys.get(k)!; if (it.kind === 'word' && d > 1 && w.length < 9 && (w.length < 7 || slips(wb, bare(k), 1) > 1 || w[0] !== k[0])) continue;
    const v = d + (k[0] === w[0] ? 0 : 0.6) + (it.kind === 'name' ? -0.15 : 0) + (k[k.length - 1] === w[w.length - 1] ? -0.1 : 0) + (it.soft ? 0.3 : 0) - (wb.length > 1 && bare(k) === wb ? 0.4 : 0), same = best && (best.kind === it.kind && best.id === it.id && best.tag === it.tag);
    if (v < score - 0.05) { score = v; best = it; tie = false; } else if (v < score + 0.05 && !same) tie = true;
  }
  return tie ? null : best;
}
const RAW = /[a-z0-9]+(?:['’`][a-z]+)*/gi;
/** Finds every word the bots know in a line of text, with its place in the line. */
export function read(text: string, L: Lexicon): Token[] {
  const raw = [...text.matchAll(RAW)].map((m) => ({ w: squash(m[0]), at: m.index!, end: m.index! + m[0].length })), out: Token[] = [];
  for (let i = 0; i < raw.length; ) {
    let hit: Item | undefined, n = 0;
    for (let k = Math.min(4, raw.length - i); k > 0 && !hit; k--) { if (k > 1 && /[.,;!?]/.test(text.slice(raw[i].at, raw[i + k - 1].end))) continue; const q = L.keys.get(raw.slice(i, i + k).map((r) => r.w).join(' ')); if (q) { hit = q; n = k; } }
    const exact = !!hit; if (!hit) { const q = near(raw[i].w, L); if (q) { hit = q; n = 1; } }
    if (hit) out.push({ ...hit, at: raw[i].at, end: raw[i + n - 1].end, exact }); i += n || 1;
  }
  return out;
}

/** Words that say something happened, so a clause with one can stand on its own. */
const VERBS = new Set<Tag>(['KILLED', 'VENTED', 'SUS', 'VOTE', 'TRUST', 'WITH ME', 'SAW', 'NEAR', 'FAKING', 'FOLLOWED', 'LYING', 'BODY', 'SELF REPORT', 'INSPECTED', 'TASK', 'WHERE', 'WHY', 'LAST SEEN', 'SKIP', 'DID IT', 'WAS']);
const PIVOT = /^(but|because|bc|cuz|cause|then|also|while|plus|however)$/i;
function clauses(text: string, toks: Token[]): { t: Token[]; q: boolean; words: number }[] {
  const cuts: { at: number; q: boolean; soft?: boolean }[] = []; for (const m of text.matchAll(/[.,;!?\n]+/g)) cuts.push({ at: m.index!, q: m[0].includes('?') });
  for (const m of text.matchAll(RAW)) if (PIVOT.test(m[0]) && !toks.some((k) => k.at <= m.index! && k.end > m.index!)) cuts.push({ at: m.index!, q: false }); else if (/^so$/i.test(m[0]) && /^so,?\s+(i|he|she|they|we|its|it|lets|vote|im)\b/i.test(text.slice(m.index!))) cuts.push({ at: m.index!, q: false }); else if (/^(and|n)$/i.test(m[0])) cuts.push({ at: m.index!, q: false, soft: true });
  cuts.sort((a, b) => a.at - b.at); cuts.push({ at: text.length + 1, q: false }); const out: { t: Token[]; q: boolean; words: number }[] = []; let from = 0;
  const verb = (l: Token[]) => l.some((k) => (k.tag && VERBS.has(k.tag)) || k.kind === 'room');
  cuts.forEach((c, i) => {
    const t = toks.filter((k) => k.at >= from && k.at < c.at);
    if (c.soft) { const next = cuts[i + 1].at, r = toks.filter((k) => k.at > c.at && k.at < next); if (!verb(t) || !verb(r)) return; } // "Biscuit and Olive were" stays whole
    out.push({ t, q: c.q, words: (text.slice(from, c.at).match(RAW) || []).length }); from = c.at;
  });
  // "Biscuit, where were you?" is one thought: hand a name on its own to the question next to it
  const only = (l: Token[]) => l.length === 1 && l[0].kind === 'name', open = (c?: { t: Token[] }) => !!c && !c.t.some((k) => k.kind === 'name' || k.tag === 'ME') && c.t.some((k) => k.tag && ['WHERE', 'WHY', 'SUS', 'LYING', 'KILLED', 'VENTED', 'VOTE', 'TRUST'].includes(k.tag));
  for (let i = 0; i < out.length; i++) if (only(out[i].t)) { const to = open(out[i + 1]) ? out[i + 1] : open(out[i - 1]) ? out[i - 1] : null; if (to) { to.t = [...out[i].t, ...to.t]; to.words++; out[i].t = []; out[i].words = 0; } }
  return out.filter((c) => c.words);
}
/** Turns a line of chat into statements bots can weigh. */
export function understand(text: string, L: Lexicon, talk: Talk = {}): Act[] {
  const toks = read(text, L), cl = clauses(text, toks), out: Act[] = [], lone = cl.length === 1;
  for (const [i, c] of cl.entries()) {
    if (i && talk.who && !c.t.some((k) => k.kind === 'name' || k.kind === 'room' || k.tag === 'ME' || k.tag === 'THEM') && c.t.some((k) => k.tag && ['KILLED', 'VENTED', 'FAKING', 'NEAR', 'LYING', 'SUS'].includes(k.tag))) c.t = [{ kind: 'word', tag: 'THEM', label: '', form: '', rank: 9, at: 0, end: 0, exact: true }, ...c.t]; // "... and vented"
    const a = clause(c.t, c.q || /\?\s*$/.test(text) && lone, c.words, L, talk, lone && c.words <= 3);
    for (const x of a) { const k = JSON.stringify(x); if (!out.some((o) => JSON.stringify(o) === k || (o.a === 'loc' && x.a === 'loc'))) out.push(x); }
  }
  // "Biscuit is sus, kill in Kiln Room": keep the strongest thing said about each toy
  const hard = new Set(out.filter((o) => o.a === 'saw').map((o) => (o as any).who)); return out.filter((o) => !(o.a === 'sus' && hard.has(o.who))).slice(0, 4);
}
function clause(t: Token[], q: boolean, words: number, L: Lexicon, talk: Talk, alone: boolean): Act[] {
  const has = (...g: Tag[]) => t.some((k) => k.tag && g.includes(k.tag)), at = (g: Tag) => t.findIndex((k) => k.tag === g), me = has('ME') || t.some((k) => k.kind === 'name' && k.id === L.me);
  const named = t.map((k, i) => ({ k, i })).filter((o) => o.k.kind === 'name' && o.k.id !== L.me); let who = [...new Set(named.map((o) => o.k.id!))];
  if (!who.length && has('THEM', 'DID IT') && talk.who) who = [talk.who];
  if (!who.length && talk.to && has('YOU') && has('SUS', 'LYING', 'KILLED', 'VENTED', 'FOLLOWED', 'FAKING', 'DID IT', 'TRUST', 'SELF REPORT', 'VOTE')) who = [talk.to];
  const nots = t.filter((k) => k.tag === 'NOT').length, neg = nots % 2 === 1, w = who[0], maybe = has('MAYBE'); if (named.length) talk.who = w;
  let r = t.find((k) => k.kind === 'room')?.id; const hall = at('HALL'); if (r && hall >= 0) { r = HALL + r; t = t.filter((k, i) => !(k.tag === 'NEAR' && i > hall)); }
  if ((has('SKIP') && !neg && !w) || (neg && has('VOTE') && !w)) return [{ a: 'skip' }];
  if (has('AGREE') && has('WITH') && !r) return [{ a: 'agree' }];
  if (has('WHERE') && !(w && has('KILLED', 'VENTED') && !q)) return [w ? { a: 'where', who: w } : { a: 'where' }];
  if (has('WHY')) return [w ? { a: 'why', who: w } : { a: 'why' }];
  if (has('WHO') && !w) return [has('NEAR', 'BODY', 'WITH') ? { a: 'where' } : { a: 'why' }];
  if (w) {
    const before = (g: Tag) => { const i = at(g), l = named.filter((o) => o.i < i); return l.length ? l[l.length - 1].k.id! : ''; }, by = at('BY'), byWho = by >= 0 ? named.find((o) => o.i > by)?.k.id : undefined;
    const claim = (what: 'kill' | 'vent', g: Tag): Act[] => {
      const i = at(g), subj = byWho || before(g) || (named.length && me && !has('SAW') && t.findIndex((k) => k.tag === 'ME') < i && !has('THEM') ? '' : w);
      if (!subj) return neg ? [{ a: 'deny' }] : [{ a: 'own' }]; if (q) return [{ a: 'where', who: subj }]; talk.who = subj;
      if (neg) return [{ a: 'vouch', who: subj }]; if (what === 'kill' && L.dead.has(subj)) return [{ a: 'found', who: subj, room: r }]; return maybe && !has('SAW') ? [{ a: 'sus', who: subj }] : [{ a: 'saw', who: subj, what, room: r }];
    };
    if (byWho && has('BODY')) return claim('kill', 'BODY');
    if (has('KILLED')) return claim('kill', 'KILLED');
    if (has('VENTED')) return claim('vent', 'VENTED');
    if (has('SELF REPORT')) return neg ? [{ a: 'vouch', who: w }] : [{ a: 'sus', who: w }];
    if (has('INSPECTED')) return neg ? [] : [{ a: 'vouch', who: w, why: 'inspect' }];
    if (has('VOTE')) return neg ? [{ a: 'vouch', who: w }] : [{ a: 'sus', who: w }, { a: 'vote', who: w }];
    if (has('TRUST')) return neg ? [{ a: 'sus', who: w }] : [{ a: 'vouch', who: w }];
    if (has('FAKING')) return neg ? [{ a: 'vouch', who: w, why: 'task' }] : [{ a: 'saw', who: w, what: 'fake', room: r }];
    if (has('FOLLOWED')) return neg ? [] : [{ a: 'saw', who: w, what: 'follow', room: r }];
    if (has('LYING')) return neg ? [{ a: 'vouch', who: w }] : [{ a: 'doubt', who: w, room: r }];
    if (who.length > 1 && !me && r && t.some((k) => k.form === 'together')) return [{ a: 'last', who: w, room: r, with: who[1] }];
    if (has('WITH ME') || (me && has('WITH') && !has('SAW'))) return neg ? [{ a: 'doubt', who: w }] : r ? [{ a: 'loc', room: r, with: w }, { a: 'vouch', who: w, why: 'with' }] : [{ a: 'vouch', who: w, why: 'with' }];
    if (has('NEAR')) return q ? [{ a: 'where', who: w }] : neg ? [{ a: 'vouch', who: w }] : [{ a: 'saw', who: w, what: 'near', room: r }];
    if (has('BODY') && L.dead.has(w)) return [{ a: 'found', who: w, room: r }];
    if (has('SUS')) return neg ? who.slice(0, 2).map((x) => ({ a: 'vouch', who: x })) : who.slice(0, 2).map((x) => ({ a: 'sus', who: x }));
    if (has('DID IT')) return neg ? [{ a: 'vouch', who: w }] : has('SAW') ? [{ a: 'saw', who: w, what: 'kill', room: r }] : [{ a: 'sus', who: w }];
    if (has('TASK')) return neg ? [{ a: 'saw', who: w, what: 'fake', room: r }] : [{ a: 'vouch', who: w, why: 'task' }];
    if (r) { if (neg) return [{ a: 'doubt', who: w }]; if (me && !has('SAW', 'LAST SEEN')) return [{ a: 'loc', room: r, with: w }]; return [{ a: 'last', who: w, room: r, with: who[1] }]; }
    if (neg || (has('NO') && !has('SAW'))) return has('SAW') ? [{ a: 'where', who: w }] : [{ a: 'vouch', who: w }];
    if (has('AGREE')) return [{ a: 'agree' }];
    if (q) return [{ a: 'where', who: w }];
    if (maybe || (has('WAS') && words <= 5 && !has('SAW')) || (alone && !has('HI', 'SAW'))) return who.slice(0, 2).map((x) => ({ a: 'sus', who: x }));
    return [];
  }
  if (me && (has('KILLED', 'VENTED', 'DID IT', 'SUS', 'FAKING', 'LYING') || (alone && t.every((k) => k.tag === 'ME' || k.tag === 'WAS' || k.tag === 'NOT')))) return neg || !has('KILLED', 'VENTED', 'DID IT', 'SUS') && !(has('WAS') && words >= 3) ? [{ a: 'deny' }] : [{ a: 'own' }];
  if (neg && has('KILLED', 'VENTED', 'DID IT')) return [{ a: 'deny' }]; // "didnt do it"
  if (me && has('TRUST')) return [{ a: 'deny' }];
  if (has('SELF REPORT') && L.by && L.by !== L.me) { talk.who = L.by; return [{ a: 'sus', who: L.by }]; }
  if (!neg && (has('WITH ME') || (me && has('WITH')))) return r ? [{ a: 'loc', room: r }, { a: 'with' }] : [{ a: 'with' }]; // "i was with the other guy"
  if (r) return neg ? [] : has('BODY') ? [{ a: 'found', room: r }] : [{ a: 'loc', room: r }];
  if (has('SKIP')) return [];
  if (has('NO') || (has('LYING') && !talk.who)) return [{ a: 'deny' }];
  if (has('AGREE')) return [{ a: 'agree' }];
  if (has('HI')) return [{ a: 'hi' }];
  return [];
}

export interface Offer { form: string; label: string; kind: Item['kind']; id?: string; from: number; to: number }
/** What the word being typed could become. The first one is what Tab fills in. */
export function offers(text: string, caret: number, L: Lexicon, n = 5): Offer[] {
  const head = text.slice(0, caret), m = [...head.matchAll(RAW)], last = m[m.length - 1]; if (!last || last.index! + last[0].length !== caret || /^[a-z0-9'’]/i.test(text.slice(caret))) return [];
  const before = read(head.slice(0, last.index!), L).pop(), prev = m.length > 1 ? squash(m[m.length - 2][0]) : '', lean = (k: Item['kind']) => (/^(in|at|the|inside|near|by|to|from)$/.test(prev) ? (k === 'room' ? -4 : 0) : before?.kind === 'name' ? (k === 'word' ? -7 : 0) : 0); // after a name comes a verb, after "in the" comes a room
  const got: (Offer & { v: number })[] = [], add = (item: Item, key: string, from: number, v: number) => {
    v += lean(item.kind); const form = item.kind === 'word' ? key : item.form, id = item.kind + (item.id || item.tag); const old = got.findIndex((g) => g.kind + (g.id || g.label) === id); const o = { form, label: item.label, kind: item.kind, id: item.kind === 'word' ? undefined : item.id, from, to: caret, v }; if (old < 0) got.push(o); else if (v < got[old].v) got[old] = o; };
  for (let k = Math.min(3, m.length); k > 0; k--) { // "mouse ho" can grow into a phrase
    const from = m[m.length - k].index!, typed = squash(head.slice(from)); if (typed.length < 2 || (k > 1 && /[.,;!?]/.test(head.slice(from)))) continue;
    for (const { key, item } of L.offers) if (key.startsWith(typed) && (k > 1 ? typed.includes(' ') : true)) { if (key === typed && item.kind === 'word') continue; if (key === typed && squash(item.form) === typed) continue; if ((item.id === L.me && item.kind === 'name') || (item.kind === 'word' && k === 1 && typed.length < 5 && key.includes(' '))) continue; add(item, key, from, item.rank - (k > 1 ? 2.5 : 0) + key.length * 0.002); }
  }
  const w = squash(last[0]); // a slip in the middle of a word: offer the word it is closest to
  if (w.length > 3 && !L.keys.has(w)) { const it = near(w, L); if (it && !it.soft && it.id !== L.me) add(it, it.form, last.index!, 1.5); if (!got.length && !COMMON.has(w)) for (const { key, item } of L.offers) if (!key.includes(' ') && key.length > w.length && item.rank < 6 && slips(w, key.slice(0, w.length), 1) <= 1) add(item, key, last.index!, item.rank + 1); }
  return got.sort((a, b) => a.v - b.v).slice(0, n).map(({ v, ...o }) => o);
}
/** Good next words once a word is finished, for thumbs. */
export function follow(text: string, L: Lexicon, rooms: string[]): string[] {
  if (!/\s$/.test(text)) return []; const t = read(text, L), l = t[t.length - 1]; if (!l || text.slice(l.end).trim()) return [];
  if (l.kind === 'name') return t.length > 1 && t[t.length - 2].tag && VERBS.has(t[t.length - 2].tag!) && t[t.length - 2].tag !== 'WAS' && t[t.length - 2].tag !== 'SAW' ? rooms.slice(0, 3).map((r) => 'in ' + r) : ['killed', 'vented', 'is sus', 'was with me', 'was near the body', 'was faking', 'is safe'];
  if (l.tag === 'KILLED' || l.tag === 'VENTED' || l.tag === 'NEAR' || l.tag === 'WITH ME' || l.tag === 'FAKING') return rooms.slice(0, 4).map((r) => 'in ' + r);
  return [];
}
/** Says back, in plain words, what the bots took from a message. */
export function echo(acts: Act[], nm: (id: string) => string): string {
  const inn = (r?: string) => (r ? ` in ${r}` : ''), one = (a: Act): string => {
    switch (a.a) {
      case 'saw': return a.what === 'kill' ? `you saw ${nm(a.who)} break someone${inn(a.room)}` : a.what === 'vent' ? `you saw ${nm(a.who)} use a mouse hole${inn(a.room)}` : a.what === 'near' ? `${nm(a.who)} was close to ${a.room || 'the body'}` : a.what === 'fake' ? `${nm(a.who)} faked a task${inn(a.room)}` : `${nm(a.who)} was following you`;
      case 'loc': return `you were in ${a.room}${a.with ? ' with ' + nm(a.with) : ''}`; case 'last': return `${nm(a.who)} was in ${a.room}${a.with ? ' with ' + nm(a.with) : ''}`; case 'where': return a.who ? `you ask where ${nm(a.who)} was` : 'you ask where everyone was';
      case 'why': return a.who ? `you ask why ${nm(a.who)}` : 'you ask for a reason'; case 'vouch': return a.why === 'inspect' ? `${nm(a.who)} passed inspection` : a.why === 'with' ? `${nm(a.who)} was with you` : a.why === 'task' ? `${nm(a.who)} did a real task` : `you trust ${nm(a.who)}`;
      case 'sus': return `you suspect ${nm(a.who)}`; case 'vote': return `you want ${nm(a.who)} voted out`; case 'skip': return 'you want to skip'; case 'with': return 'somebody was with you'; case 'deny': return 'it was not you'; case 'own': return 'you admit it was you'; case 'agree': return 'you agree';
      case 'doubt': return `${nm(a.who)} is not telling the truth`; case 'found': return a.who ? `${nm(a.who)} was found broken${inn(a.room)}` : `a broken toy was found${inn(a.room)}`; case 'hi': return 'hello'; case 'pile': return `it was one of ${a.them.map(nm).join(', ')}`;
    }
  };
  const seen = new Set(acts.filter((a) => a.a === 'vote').map((a) => (a as any).who)), l = acts.filter((a) => !(a.a === 'sus' && seen.has(a.who)) && !(a.a === 'vouch' && a.why === 'with' && acts.some((b) => b.a === 'loc' && b.with === a.who))).map(one); const s = l.join(', and '); return s && s[0].toUpperCase() + s.slice(1);
}
