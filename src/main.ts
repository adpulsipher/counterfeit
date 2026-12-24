import '@fontsource/bagel-fat-one/latin-400.css'; import '@fontsource-variable/grandstander/wght.css';
import { App } from './ui/app'; import { GAME_NAME } from './config'; import { loadToys, KITS } from './render/toykit'; import { onlyToys } from './sim/bots'; import { giving } from './client/movein'; import './ui/wide.css';
document.title = GAME_NAME;
const hold = new Promise((r) => setTimeout(r, 2500));
Promise.race([Promise.all([document.fonts.load('40px "Bagel Fat One"'), document.fonts.load('600 16px "Grandstander Variable"')]), hold]).catch(() => {}).then(async () => {
  for (let i = 0; ; i++) try { await loadToys(); onlyToys(Object.keys(KITS)); break; } catch (e) { if (i > 3) { document.body.innerHTML = '<div style="padding:40px;font:600 18px system-ui;color:#fff4e2;max-width:36em">The toys did not finish loading. Check the connection, then reload the page.</div>'; console.error(e); return; } await new Promise((r) => setTimeout(r, 600 * (i + 1))); }
  if (await giving()) return;
  try { (window as any).app = new App(); document.getElementById('windup')?.remove(); } catch (e) { console.error(e); document.body.innerHTML = '<div style="padding:40px;font:600 18px system-ui;color:#fff4e2;max-width:36em">This game needs WebGL, and your browser has it turned off or missing. Turn on hardware acceleration in the browser settings, or try another browser.</div>'; }
});
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
