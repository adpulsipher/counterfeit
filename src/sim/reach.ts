import type { World } from '../core/world';
/** How far a shot flies before it meets a wall. Screens use it too, so shots end where they should. */
export function reach(w: World, gt: number, x: number, y: number, a: number, max: number) {
  const dx = Math.cos(a), dy = Math.sin(a), ok = (m: number, n: number) => w.los(x + dx * m, y + dy * m, x + dx * n, y + dy * n, gt) && w.inside(x + dx * n, y + dy * n,true); let d = 0;
  while (d < max) { const n = Math.min(max, d + 1.5); if (ok(d, n)) { d = n; continue; } let lo = d, hi = n; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (ok(d, m)) lo = m; else hi = m; } return lo; }
  return max;
}
