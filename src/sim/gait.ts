import type { World } from '../core/world';
import { type V2, clamp, dist } from '../core/geom';
import type { Persona } from './language';

const R = Math.random, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), OCT = Math.PI / 4;

/**
 * How one person steers. Some play on a keyboard, so they can only go eight ways and keep correcting themselves;
 * the rest have a thumb on a stick, which wobbles. Everyone rounds corners their own way.
 */
export class Gait {
  readonly keys = R() < 0.55;
  /** Which side of a corridor this person drifts to. */
  private lane = (R() - 0.5) * 1.1;
  private loose: number; private dir = 0; private held = 0; private wob = 0; private wobTo = 0; private wobAt = 0; private plain = 0; private last = 1e9; private lastAt = 0; private aim: V2 | null = null;
  constructor(p: Persona) { this.loose = 0.5 + (1 - p.sharp) * 0.8; }

  /** Turns the shortest line into one a person would walk: wide or tight corners, and a bow in long straights. */
  shape(x: number, y: number, path: V2[], w: World, t: number): V2[] {
    if (path.length < 1) return path; const nav = w.navAt(t), out: V2[] = []; let px = x, py = y;
    for (let i = 0; i < path.length; i++) {
      const [bx, by] = path[i], next = path[i + 1], L = dist(px, py, bx, by), fixed = w.transfer(bx, by) || (next && w.transfer(next[0], next[1]) && dist(bx, by, next[0], next[1]) > 6);
      if (L > 6 && !fixed) { // nobody walks a long line dead straight
        const k = 0.3 + R() * 0.4, nx = -(by - py) / L, ny = (bx - px) / L, o = (this.lane + (R() - 0.5) * 1.6) * this.loose, c: V2 = [px + (bx - px) * k + nx * o, py + (by - py) * k + ny * o];
        if (w.clear(px, py, c[0], c[1], nav) && w.clear(c[0], c[1], bx, by, nav)) { out.push(c); px = c[0]; py = c[1]; }
      }
      let q: V2 = [bx, by];
      if (next && !fixed) for (let n = 0; n < 3; n++) { const a = R() * 6.283, d = R() * this.loose, c: V2 = [bx + Math.cos(a) * d, by + Math.sin(a) * d]; if (w.clear(px, py, c[0], c[1], nav) && w.clear(c[0], c[1], next[0], next[1], nav)) { q = c; break; } }
      out.push(q); px = q[0]; py = q[1];
    }
    return out;
  }

  /** Which way the keys or the stick point right now. Drops points of the path as they are passed. */
  steer(x: number, y: number, path: V2[], w: World, t: number): V2 | null {
    const nav = w.navAt(t);
    while (path.length) {
      const [px, py] = path[0], d = dist(px, py, x, y);
      if (d < (path.length > 1 ? 0.5 : 0.3)) { path.shift(); this.last = 1e9; continue; }
      if (path.length > 1 && d < 1.5 && !w.transfer(px, py) && w.clear(x, y, path[1][0], path[1][1], nav)) { path.shift(); this.last = 1e9; continue; } // cut the corner
      break;
    }
    const p = path[0]; if (!p) return null; const d = dist(p[0], p[1], x, y), want = Math.atan2(p[1] - y, p[0] - x);
    if (this.aim !== p) { this.aim = p; this.last = d; this.lastAt = t; }
    if (t - this.lastAt > 0.4) { if (this.last - d < 0.35) this.plain = t + 1.3; this.last = d; this.lastAt = t; } // caught on something: steer carefully for a moment
    if (d < 0.9 || t < this.plain) { this.dir = want; return [Math.cos(want), Math.sin(want)]; }
    let a = want;
    if (this.keys) {
      if (t > this.held && Math.abs(turn(want - this.dir)) > OCT / 2 + 0.16 || Math.abs(turn(want - this.dir)) > 1.1) { this.dir = Math.round(want / OCT) * OCT; this.held = t + 0.1 + R() * 0.16; }
      a = this.dir;
    } else {
      if (t > this.wobAt) { this.wobAt = t + 0.25 + R() * 0.7; this.wobTo = (R() + R() - 1) * 0.32 * this.loose; } this.wob += (this.wobTo - this.wob) * 0.12; a = want + this.wob;
      this.dir = a = this.dir + clamp(turn(a - this.dir), -0.55, 0.55);
    }
    if (!w.clear(x, y, x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, nav)) a = want;
    return [Math.cos(a), Math.sin(a)];
  }
}
