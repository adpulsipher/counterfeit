import type { Vector3 } from 'three';

/** Moves a toy the way a body moves: it picks up speed, swings round corners and brakes before it stops. */
export class Stroll {
  x = 0; z = 0; speed = 0;
  constructor(public yaw = Math.PI / 2) {}
  /** `dx, dz` is the way the keys point, or 0, 0 to head for `goal`. `box` is x from, x to, z from, z to. */
  step(dt: number, p: Vector3, goal: Vector3, top: number, dx: number, dz: number, box: readonly [number, number, number, number]) {
    const BRAKE = top * 7, keyed = !!(dx || dz), lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)); let wx = 0, wz = 0; dt = Math.min(dt, 0.1);
    if (keyed) { const l = Math.hypot(dx, dz); wx = (dx / l) * top; wz = (dz / l) * top; }
    else { goal.x = lim(goal.x, box[0], box[1]); goal.z = lim(goal.z, box[2], box[3]); const gx = goal.x - p.x, gz = goal.z - p.z, far = Math.hypot(gx, gz); if (far > 0.03) { const v = Math.min(top, Math.sqrt(1.7 * BRAKE * far)); wx = (gx / far) * v; wz = (gz / far) * v; } }
    const ax = wx - this.x, az = wz - this.z, need = Math.hypot(ax, az), can = (wx * this.x + wz * this.z < this.speed * this.speed * 0.9 ? BRAKE : top * 5.5) * dt, k = need > can ? can / need : 1; this.x += ax * k; this.z += az * k;
    const ox = p.x, oz = p.z, was = Math.hypot(goal.x - ox, goal.z - oz), go = Math.hypot(this.x, this.z) * dt;
    if (!keyed && was <= Math.max(0.03, go) && go < top * dt * 0.75) { p.x = goal.x; p.z = goal.z; this.x *= 0.4; this.z *= 0.4; if (was < 0.03) this.x = this.z = 0; } else { p.x += this.x * dt; p.z += this.z * dt; }
    if (p.x < box[0] || p.x > box[1]) { p.x = lim(p.x, box[0], box[1]); this.x = 0; } if (p.z < box[2] || p.z > box[3]) { p.z = lim(p.z, box[2], box[3]); this.z = 0; }
    this.speed = Math.hypot(this.x, this.z); if (keyed) { const s = this.speed / (2 * BRAKE); goal.x = p.x + this.x * s; goal.z = p.z + this.z * s; }
    if (this.speed > 0.35) this.face(Math.atan2(this.z, this.x), dt, 13); return this.speed;
  }
  face(a: number, dt: number, rate = 6) { this.yaw += Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)) * (1 - Math.exp(-dt * rate)); }
}
