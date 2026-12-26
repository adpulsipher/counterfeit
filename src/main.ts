import './client/compat'; import './ui/type.css'; import '@fontsource-variable/familjen-grotesk/wght.css';
import { App } from './ui/app'; import { GAME_NAME } from './config'; import { loadToys, closeUps, KITS } from './render/toykit'; import { onlyToys } from './sim/bots'; import { giving } from './client/movein'; import { stock } from './client/keep'; import './ui/wide.css';
document.title = GAME_NAME;
/** The tape measure on the loading screen is pulled out as far as the game has come. */
const tape = document.querySelector<HTMLElement>('#windup i'), pull = (k: number) => { if (tape) tape.style.width = `${14 + 188 * k}px`; }, stop = (t: string) => { document.body.innerHTML = '<div style="padding:40px;font:600 18px system-ui;color:#fff4e2;max-width:36em"></div>'; document.body.firstElementChild!.textContent = t; };
pull(0.3); const hold = new Promise((r) => setTimeout(r, 2500)), fonts = Promise.race([Promise.all([document.fonts.load('40px "Londrina Solid"'), document.fonts.load('600 16px "Familjen Grotesk Variable"')]), hold]).catch(() => {});
(async () => {
  for (let i = 0; ; i++) try { await loadToys((k) => pull(0.3 + 0.6 * k)); onlyToys(Object.keys(KITS)); break; } catch (e) { if (i > 3) { stop('The toys did not finish loading. Check the connection, then reload the page.'); console.error(e); return; } await new Promise((r) => setTimeout(r, 600 * (i + 1))); }
  await fonts; if (await giving()) return; let app: App;
  try { app = (window as any).app = new App(); document.getElementById('windup')?.remove(); } catch (e) { console.error(e); stop('This game needs WebGL 2, and your browser has it turned off or missing. Update the browser, turn on hardware acceleration in its settings, or try another one.'); return; }
  // The offline copy is made once the game is open, so it never slows the first visit down.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext && location.protocol === 'https:') { navigator.serviceWorker.register('./sw.js').catch(() => {}); navigator.serviceWorker.ready.then(() => stock(closeUps, () => !app.session)).catch(() => {}); }
})();
