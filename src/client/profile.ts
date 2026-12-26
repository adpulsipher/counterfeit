import { album, type Album } from './album';
import { works, further, type Works } from '../factory/tycoon';
import { DEFAULT_COS, ITEM, ITEMS, itemKey, cleanCos, type Cosmetics } from '../data/items';
export interface Prefs { quality: number; sfx: number; music: number; voice: number; view: 'top' | 'first'; sens: number; ptt: boolean; big: boolean; shake: boolean; scars: boolean }
import {histories,applyHistory,marks,type History} from '../data/scars';
export interface Profile { history:History; album: Album; works: Works; v: 1; name: string; cos: Cosmetics; buttons: number; owned: string[]; stats: { games: number; wins: number; breaks: number; tasks: number; earned: number }; prefs: Prefs; seen: boolean }
const TOY_IDS = ITEMS.filter((i) => i.slot === 'toy' && i.free).map((i) => i.id), phone = matchMedia('(pointer: coarse)').matches, NAMES = ['Pip', 'Dot', 'Bolt', 'Patch', 'Biscuit', 'Domino', 'Marbles', 'Tick', 'Waffle', 'Sprocket', 'Bobbin', 'Cog', 'Velcro', 'Jitter', 'Tumble', 'Whirly'];
const fresh = (): Profile => ({ v: 1, history:{}, album:album(), works:works(), name: NAMES[Math.floor(Math.random() * NAMES.length)], cos: { ...DEFAULT_COS, toy: TOY_IDS[Math.floor(Math.random() * TOY_IDS.length)], color: Math.floor(Math.random() * 14) }, buttons: 60, owned: [], stats: { games: 0, wins: 0, breaks: 0, tasks: 0, earned: 0 }, prefs: { quality: phone ? 1 : 2, sfx: 0.8, music: 0.45, voice: 1, view: 'top', sens: 1, ptt: false, big: false, shake: true, scars: true }, seen: false });
const num = (v: any, d: number, a = 0, b = 1e7) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d);
function clean(j: any): Profile {
  const f = fresh(); if (!j || typeof j !== 'object') return f; const owned = Array.isArray(j.owned) ? [...new Set<string>(j.owned.filter((k: any) => typeof k === 'string' && ITEM[k]))] : [];
  const p: Profile = { v: 1, history:histories(j.history),album:album(j.album), works:works(j.works), name: String(j.name || f.name).replace(/[<>\n\r]/g, '').slice(0, 12), cos: cleanCos({ toy: f.cos.toy, ...(j.cos || f.cos) }), buttons: Math.floor(num(j.buttons, 60)), owned, stats: { ...f.stats }, prefs: { ...f.prefs }, seen: !!j.seen };
  const toyKey = itemKey('toy', p.cos.toy);
  if (!ITEM[toyKey].free && !owned.includes(toyKey)) p.cos.toy = DEFAULT_COS.toy;
  for (const k in p.stats) (p.stats as any)[k] = num(j.stats?.[k], 0); for (const k in p.prefs) { const v = j.prefs?.[k]; if (typeof v === typeof (p.prefs as any)[k]) (p.prefs as any)[k] = v; } if(!j.album) p.album.xp=p.stats.games*100+p.stats.wins*50+p.stats.tasks*10; p.prefs.quality = Math.round(num(p.prefs.quality, 1, 0, 2)); marks.on = p.prefs.scars; applyHistory(p.cos,p.history);return p;
}
export const profile: Profile = (() => { try { return clean(JSON.parse(localStorage.getItem('cf_profile') || 'null')); } catch { return fresh(); } })();
export function save() { marks.on = profile.prefs.scars; applyHistory(profile.cos,profile.history);try { localStorage.setItem('cf_profile', JSON.stringify(profile)); } catch { /* private mode: progress lasts until the tab closes */ } }
export const owns = (key: string) => !!ITEM[key]?.free || profile.owned.includes(key);
export const progress = () => [ITEMS.filter((i) => owns(itemKey(i.slot, i.id))).length, ITEMS.length];
/** Move progress between the website and a LAN launcher, which browsers treat as separate places. */
export const exportCode = () => 'CF' + btoa(unescape(encodeURIComponent(JSON.stringify({ name: profile.name, cos: profile.cos, buttons: profile.buttons, owned: profile.owned, stats: profile.stats, album:profile.album, works:profile.works,history:profile.history }))));
export function readCode(code: string): Profile | null { try { const t = code.trim(); if (!t.startsWith('CF')) return null; return clean({ ...JSON.parse(decodeURIComponent(escape(atob(t.slice(2))))), prefs: profile.prefs, seen: true }); } catch { return null; } }
export function importCode(code: string): boolean { const n = readCode(code); if (!n) return false; Object.assign(profile, n); save(); return true; }
/** Two saves into one, keeping the better of each, so nothing that was owned or earned in either is lost. */
export function blend(a: Profile, b: Profile): Profile {
  const most = <T extends Record<string, any>>(x: T, y: T): T => Object.fromEntries(Object.keys(x).map((k) => [k, Math.max(x[k] || 0, y[k] || 0)])) as T, [lo, hi] = a.album.xp > b.album.xp ? [b.album, a.album] : [a.album, b.album];
  const history=histories(a.history,b.history),cos={...b.cos};applyHistory(cos,history);
  return { ...a, history,name: b.name, cos, buttons: Math.max(a.buttons, b.buttons), owned: [...new Set([...a.owned, ...b.owned])], stats: most(a.stats, b.stats), works: further(a.works, b.works),
    album: { ...hi, boxes: Math.max(lo.boxes, hi.boxes), best: Math.max(lo.best, hi.best), taps: Math.max(lo.taps, hi.taps), secret: Math.max(lo.secret, hi.secret), mastery: most(lo.mastery, hi.mastery), claims: [...new Set([...lo.claims, ...hi.claims])], display: hi.display.length ? hi.display : lo.display } };
}
save();

