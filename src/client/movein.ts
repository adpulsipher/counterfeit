import { profile, save, exportCode, readCode, blend, type Profile } from './profile';
import { lan } from '../net/session';
/** Browsers keep a separate save for every address, so the same game looks empty at localhost and at 192.168.x.x.
 *  To bring a save over, this page opens the other address, which sends its save straight back in the part after the #. */
const at = (host: string) => new URL(`http://${host}:${location.port || 80}`).origin;
/** Every address this game server answers at. Saves are only ever sent to one of these. */
async function addresses(): Promise<string[]> { const L = await lan(); return L ? [...new Set([at('localhost'), ...L.urls.map((u: string) => new URL(u).origin)])] : []; }
export const others = async () => (await addresses()).filter((o) => o !== location.origin);
export const fetchFrom = (origin: string) => { location.href = `${origin}/#give=${encodeURIComponent(location.origin)}`; };
const part = (name: string) => { const m = location.hash.match(new RegExp(`^#${name}=(.+)$`)); if (!m) return ''; history.replaceState(null, '', location.pathname + location.search); try { return decodeURIComponent(m[1]); } catch { return ''; } };
/** Runs before the game opens. True when this page is only here to hand its save back. */
export async function giving(): Promise<boolean> { const to = part('give'); if (!to || to === location.origin || !(await addresses()).includes(to)) return false; location.replace(`${to}/#save=${encodeURIComponent(exportCode())}`); return true; }
export const arriving = (): Profile | null => { const c = part('save'); return c ? readCode(c) : null; };
export function moveIn(p: Profile) { Object.assign(profile, blend(profile, p)); save(); }
