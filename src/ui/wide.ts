import { toast } from './dom';
/** Phones play best sideways. Android can turn and fill the screen for you; an iPhone has to be turned by hand. */
const el = document.documentElement as any, doc = document as any;
export const phone = () => matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) <= 600;
export const small = () => innerWidth < 760 || innerHeight <= 480;
/** Safari on older iPads and Macs has its own names for all of this. */
export const canFill = () => !!(el.requestFullscreen ? document.fullscreenEnabled !== false : el.webkitRequestFullscreen && doc.webkitFullscreenEnabled !== false);
export const filled = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
const fill = async () => { await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen()); }, unfill = async () => { await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen()); };
export const swapFill = () => void (filled() ? unfill() : fill()).catch(() => {});
export async function sideways(): Promise<void> {
  if (filled()) { try { await unfill(); } catch { /* already out */ } return; }
  if (canFill()) try { await fill(); await (screen.orientation as any).lock('landscape'); return; } catch { /* no turning on this one */ }
  if (innerHeight > innerWidth) toast('Turn your phone sideways. If the screen stays put, switch off rotation lock.');
}
/** Some phones report the old size for a moment after they turn. */
export function onTurn(f: () => void) { const go = () => { f(); setTimeout(f, 120); setTimeout(f, 450); }; window.addEventListener('orientationchange', go); screen.orientation?.addEventListener?.('change', go); document.addEventListener('fullscreenchange', go); document.addEventListener('webkitfullscreenchange', go); window.visualViewport?.addEventListener('resize', f); }
