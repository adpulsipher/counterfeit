export type V2 = [number, number];
export interface Seg { ax: number; ay: number; bx: number; by: number }

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const angLerp = (a: number, b: number, t: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

/** Small seedable random generator. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(a: readonly T[], r: () => number = Math.random): T => a[Math.floor(r() * a.length)];
export function shuffle<T>(a: T[], r: () => number = Math.random): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function inPoly(p: V2[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function polyArea(p: V2[]): number {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  return a / 2;
}
export function centroid(p: V2[]): V2 {
  let x = 0, y = 0;
  for (const q of p) { x += q[0]; y += q[1]; }
  return [x / p.length, y / p.length];
}
export function closestOnSeg(s: Seg, x: number, y: number): V2 {
  const dx = s.bx - s.ax, dy = s.by - s.ay, l = dx * dx + dy * dy;
  const t = l ? clamp(((x - s.ax) * dx + (y - s.ay) * dy) / l, 0, 1) : 0;
  return [s.ax + dx * t, s.ay + dy * t];
}
export function segHit(ax: number, ay: number, bx: number, by: number, s: Seg): boolean {
  const d1x = bx - ax, d1y = by - ay, d2x = s.bx - s.ax, d2y = s.by - s.ay;
  const den = d1x * d2y - d1y * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((s.ax - ax) * d2y - (s.ay - ay) * d2x) / den;
  const u = ((s.ax - ax) * d1y - (s.ay - ay) * d1x) / den;
  return t > 0 && t < 1 && u >= 0 && u <= 1;
}

/** Outline of a union of polygons, plus the openings where room edges were cut by a neighbour. */
export function unionOutline(polys: V2[][]) {
  const walls: (Seg & { owner: number; nx: number; ny: number })[] = [];
  const gaps: (Seg & { owner: number; other: number })[] = [];
  const E = 0.05;
  polys.forEach((P, pi) => {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 1e-6) continue;
      const nx = dy / L, ny = -dx / L; // outward, polygons are wound with positive area
      const ts = [0, 1];
      polys.forEach((Q, qi) => {
        if (qi === pi) return;
        for (let j = 0; j < Q.length; j++) {
          const c = Q[j], d = Q[(j + 1) % Q.length];
          const ex = d[0] - c[0], ey = d[1] - c[1], den = dx * ey - dy * ex;
          if (Math.abs(den) > 1e-9) {
            const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den;
            const u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / den;
            if (t > 0 && t < 1 && u > -1e-6 && u < 1 + 1e-6) ts.push(t);
          }
          const t2 = ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / (L * L);
          if (t2 > 0 && t2 < 1 && Math.abs((c[0] - a[0]) * nx + (c[1] - a[1]) * ny) < 0.02) ts.push(t2);
        }
      });
      ts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < ts.length; k++) {
        if ((ts[k + 1] - ts[k]) * L < 0.02) continue;
        const m = (ts[k] + ts[k + 1]) / 2, mx = a[0] + dx * m, my = a[1] + dy * m;
        const s = { ax: a[0] + dx * ts[k], ay: a[1] + dy * ts[k], bx: a[0] + dx * ts[k + 1], by: a[1] + dy * ts[k + 1] };
        let other = -1, dup = false;
        polys.forEach((Q, qi) => {
          if (qi === pi) return;
          if (inPoly(Q, mx + nx * E, my + ny * E)) other = qi;
          else if (qi < pi && !dup)
            for (let j = 0; j < Q.length && !dup; j++) {
              const c = Q[j], d = Q[(j + 1) % Q.length];
              const [cx, cy] = closestOnSeg({ ax: c[0], ay: c[1], bx: d[0], by: d[1] }, mx, my);
              if (Math.hypot(cx - mx, cy - my) < 0.02) dup = true;
            }
        });
        if (other >= 0) gaps.push({ ...s, owner: pi, other });
        else if (!dup) walls.push({ ...s, owner: pi, nx, ny });
      }
    }
  });
  // join collinear neighbours
  for (let again = true; again;) {
    again = false;
    outer: for (let i = 0; i < walls.length; i++)
      for (let j = 0; j < walls.length; j++) {
        if (i === j) continue;
        const a = walls[i], b = walls[j];
        if (Math.hypot(a.bx - b.ax, a.by - b.ay) < 0.02 && a.nx * b.nx + a.ny * b.ny > 0.9999) {
          a.bx = b.bx; a.by = b.by; walls.splice(j, 1); again = true; break outer;
        }
      }
  }
  return { walls: walls.filter((w) => Math.hypot(w.ax - w.bx, w.ay - w.by) > 0.04), gaps };
}

/** Polygon of everything visible from a point, as a flat [x,y,...] fan. `push` lets light bleed into walls. */
export function visibility(ox: number, oy: number, R: number, segs: Seg[], push = 0): number[] {
  const near: Seg[] = [];
  for (const s of segs) {
    const [cx, cy] = closestOnSeg(s, ox, oy);
    if ((cx - ox) ** 2 + (cy - oy) ** 2 < R * R) near.push(s);
  }
  const angs: number[] = [];
  for (let i = 0; i < 48; i++) angs.push((i / 48) * Math.PI * 2 - Math.PI);
  for (const s of near) {
    const a = Math.atan2(s.ay - oy, s.ax - ox), b = Math.atan2(s.by - oy, s.bx - ox);
    angs.push(a - 0.0004, a + 0.0004, b - 0.0004, b + 0.0004);
  }
  angs.sort((a, b) => a - b);
  const out: number[] = [];
  let last = -10;
  for (const a of angs) {
    if (a - last < 1e-5) continue;
    last = a;
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = R;
    for (const s of near) {
      const ex = s.bx - s.ax, ey = s.by - s.ay, den = dx * ey - dy * ex;
      if (den > -1e-9 && den < 1e-9) continue;
      const qx = s.ax - ox, qy = s.ay - oy;
      const t = (qx * ey - qy * ex) / den;
      if (t <= 0 || t >= best) continue;
      const u = (qx * dy - qy * dx) / den;
      if (u >= -1e-4 && u <= 1.0001) best = t;
    }
    const d = Math.min(R, best + (best < R ? push : 0));
    out.push(ox + dx * d, oy + dy * d);
  }
  return out;
}
