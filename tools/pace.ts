// Pretend screens and graphics cards, to check that the picture settles at a good size on each. npx tsx tools/pace.ts
import { Pace } from '../src/render/pace';
/** card: milliseconds to draw the picture at one pixel per point, cpu: milliseconds that do not depend on its size, tick: the screen's refresh, sync: waits for it. */
function play(name: string, o: { card: number; cpu?: number; tick?: number; cap?: number; max?: number; sync?: boolean; secs?: number }, ok: (at: number, fps: number, low: number) => boolean) {
  const max = o.max ?? 2, p = new Pace(max, max), tick = o.tick ?? 1 / 60; let t = 0, seed = 7, n = 0, last = 0, low = 0, end = 0; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), secs = o.secs ?? 120;
  while (t < secs) { let d = Math.max(o.cpu ?? 3, o.card * p.at * p.at) / 1000; d *= 0.96 + R() * 0.08; if (o.cap) d = Math.max(d, o.cap); if (o.sync !== false) d = Math.ceil(d / tick - 0.02) * tick; d = Math.max(tick, d) + (R() - 0.5) * 0.0008; if (R() < 0.004) d += 0.05; t += d; p.frame(d); if (t > secs - 40) { n++; last += d; if (p.at < 0.8 * Math.min(max, 1.6)) low += d; } end = p.at; }
  const fps = n / last, good = ok(end, fps, low / last); console.log(good ? 'ok  ' : 'BAD ', name.padEnd(44), 'sharpness', end.toFixed(2), 'of', max, ' frames a second', fps.toFixed(0)); if (!good) process.exitCode = 1;
}
play('a fast computer', { card: 2 }, (a, f) => a === 2 && f > 57);
play('a fast computer with a 144 Hz screen', { card: 1.2, tick: 1 / 144 }, (a, f) => a === 2 && f > 100);
play('an iPhone in Low Power Mode', { card: 4, cap: 1 / 30, max: 1.5 }, (a, _f, low) => a === 1.5 && low < 0.1);
play('a laptop that is a little too slow', { card: 6 }, (a, f) => f > 48 && a > 1.1);
play('the same laptop without screen sync', { card: 6, sync: false, tick: 0.001 }, (a, f) => f > 48 && a > 1.1);
play('an old laptop', { card: 20 }, (a, f) => f > 48 && a < 1);
play('a very old phone', { card: 60, max: 1.5 }, (a) => a <= 0.61);
play('a slow processor and a good card', { card: 2, cpu: 27, sync: false, tick: 0.001 }, (a, _f, low) => a > 1.7 && low < 0.35);
