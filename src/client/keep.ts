// Small favours a browser can do a game: keep the screen lit, keep the save, and ask before a slip of the finger closes a round.
let lock: any = null, want = false, asking = false;
async function light() {
  if (!want || lock || asking || document.hidden || !('wakeLock' in navigator)) return; asking = true;
  try { lock = await (navigator as any).wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { /* battery is low, or it is not allowed here */ } asking = false; if (!want) dark();
}
const dark = () => { lock?.release?.().catch?.(() => {}); lock = null; };
/** Phones dim and lock when nobody touches them, which drops the player out of the lobby. */
export function stayLit(on: boolean) { if (on === want) return; want = on; if (on) void light(); else dark(); }
document.addEventListener('visibilitychange', () => void light());
/** Asks the browser not to clear this site's saves when space runs low. Firefox shows a question for this, so it is left alone. */
export function keepSaves() { if (!/firefox/i.test(navigator.userAgent)) void navigator.storage?.persist?.().catch(() => false); }
/** Safari clears a site's saves after a week of use without a visit to that site, except for games on the Home Screen. */
export const forgetful = () => /^Apple/.test(navigator.vendor || '') && !(navigator as any).standalone && !matchMedia('(display-mode: standalone)').matches;
/** Ctrl and W closes a tab, and W walks. busy says whether closing now would cost anyone a game. */
export function guardTab(busy: () => boolean) { window.addEventListener('beforeunload', (e) => { if (busy()) { e.preventDefault(); e.returnValue = ''; } }); }
/** Fetches files for the offline copy one after another, while nothing else is going on. */
export function stock(files: () => string[], idle: () => boolean) {
  const link = (navigator as any).connection; if (link?.saveData || /2g|3g/.test(link?.effectiveType || '') || !navigator.serviceWorker?.controller) return; const list = files();
  const next = () => { if (!list.length) return; if (!idle() || document.hidden) { setTimeout(next, 8000); return; } fetch(list.pop()!, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()).then(() => setTimeout(next, 250), () => {}); }; setTimeout(next, 6000);
}
