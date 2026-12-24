// Checks every map: all points of interest reachable, nothing overlapping, and writes an SVG plan of each.
import { writeFileSync, mkdirSync } from 'fs';
import { MAPS, MAP_IDS } from '../src/maps';
import { World, pathLen } from '../src/core/world';
import { dist } from '../src/core/geom';
import { FOOT } from '../src/core/propdefs';
mkdirSync('shots', { recursive: true });
let bad = 0;
const err = (m: string) => { bad++; console.log('  !!', m); };
for (const id of MAP_IDS) {
  const d = MAPS[id], w = new World(d);
  console.log(id, 'walls', w.walls.length, 'nav', w.gw + 'x' + w.gh, 'tasks', d.tasks.length, 'doors', Object.keys(w.doorSegs).join(','));
  const pts: [string, number, number, number][] = [
    ...d.stations.map((s) => ['st ' + s.id, s.x, s.y, 1.7] as any), ...d.vents.map((v) => ['vent' + v.id, v.x, v.y, 0.8] as any),
    ['cam', d.camDesk.x, d.camDesk.y, 1.7], ['lights', d.fix.lights.x, d.fix.lights.y, 1.6], ['radio', d.fix.radio.x, d.fix.radio.y, 1.6],
    ...d.fix.hold.map((v, i) => ['hold' + i, v.x, v.y, 1] as any), ...d.fix.purge.map((v, i) => ['purge' + i, v.x, v.y, 1] as any),
  ];
  const sx = d.button.x, sy = d.button.y + 2.2;
  for (const t of d.gear ? [0, 30] : [0]) for (const [n, x, y, tol] of pts) {
    if (!w.inside(x, y)) err(`${n} outside map`);
    const p = w.path(sx, sy, x, y, t);
    if (!p) { err(`${n} unreachable t=${t}`); continue; }
    const e = p[p.length - 1]; if (dist(e[0], e[1], x, y) > tol) err(`${n} nearest free spot ${dist(e[0], e[1], x, y).toFixed(2)} away`);
    if (pathLen(sx, sy, p) > 90) err(`${n} far ${pathLen(sx, sy, p).toFixed(0)}`);
  }
  for (const r of d.rooms) if (!w.path(sx, sy, ...w.center(r.id), 0)) err('room ' + r.id + ' unreachable');
  const ids = new Set(d.stations.map((s) => s.id));
  for (const t of d.tasks) for (const s of t.steps) if (!ids.has(s)) err(`task ${t.id} missing ${s}`);
  for (const v of d.vents) for (const l of v.links) if (!d.vents[l].links.includes(v.id)) err('vent link ' + v.id);
  const all = [...d.props.map((p) => ({ n: p.k, k: p.k, x: p.x, y: p.y, s: p.s || 1 })), ...d.stations.map((s) => ({ n: s.id, k: s.prop, x: s.x, y: s.y, s: 1 })), { n: 'button', k: 'musicbox', ...d.button, s: 1 }, { n: 'camdesk', k: 'camdesk', ...d.camDesk, s: 1 }, { n: 'fuse', k: 'fuse', ...d.fix.lights, s: 1 }, { n: 'radio', k: 'radio', ...d.fix.radio, s: 1 }, ...d.vents.map((v) => ({ n: 'vent' + v.id, k: 'plate', x: v.x, y: v.y, s: 1.4 })), ...d.fix.hold.map((v, i) => ({ n: 'hold' + i, k: 'plate', x: v.x, y: v.y, s: 1 })), ...d.fix.purge.map((v, i) => ({ n: 'purge' + i, k: 'valve', x: v.x, y: v.y, s: 1 }))];
  const rad = (o: any) => { const f = FOOT[o.k]; return (f.none ? (o.k === 'st_inspect' ? 1 : 0) : f.r || Math.min(f.w!, f.d!) / 2 + (Math.max(f.w!, f.d!) - Math.min(f.w!, f.d!)) * 0.2) * o.s; };
  for (let i = 0; i < all.length; i++) { if (!w.inside(all[i].x, all[i].y)) err(all[i].n + ' prop outside'); for (let j = i + 1; j < all.length; j++) { const o = rad(all[i]) + rad(all[j]) - dist(all[i].x, all[i].y, all[j].x, all[j].y); if (rad(all[i]) && rad(all[j]) && o > 0.1) err(`${all[i].n}@${all[i].x},${all[i].y} overlaps ${all[j].n} by ${o.toFixed(2)}`); } }
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${w.minX} ${w.minY} ${w.maxX - w.minX} ${w.maxY - w.minY}" width="1400"><rect x="${w.minX}" y="${w.minY}" width="200" height="200" fill="#1b1733"/>`;
  d.rooms.forEach((r, i) => (s += `<polygon points="${w.polys[i].map((p) => p.join()).join(' ')}" fill="${r.tint}"/>`));
  for (const q of w.walls) s += `<line x1="${q.ax}" y1="${q.ay}" x2="${q.bx}" y2="${q.by}" stroke="#fff" stroke-width=".25"/>`;
  for (const k in w.doorSegs) for (const q of w.doorSegs[k]) s += `<line x1="${q.ax}" y1="${q.ay}" x2="${q.bx}" y2="${q.by}" stroke="#f44" stroke-width=".3"/>`;
  for (const b of w.boxes) s += `<rect x="${-b.hw}" y="${-b.hd}" width="${b.hw * 2}" height="${b.hd * 2}" fill="#0006" stroke="#000" stroke-width=".08" transform="translate(${b.x} ${b.y}) rotate(${(-Math.atan2(b.s, b.c) * 180) / Math.PI})"/>`;
  for (const c of w.circs) s += `<circle cx="${c.x}" cy="${c.y}" r="${c.r}" fill="#0006" stroke="#000" stroke-width=".08"/>`;
  for (const [n, x, y] of pts) s += `<circle cx="${x}" cy="${y}" r=".3" fill="${n.startsWith('vent') ? '#0f0' : '#ff0'}"/><text x="${x + 0.3}" y="${y}" font-size=".9" fill="#fff">${n}</text>`;
  if (d.train) for (let k = 0; k < 200; k++) { const p = w.trackAt((k / 200) * w.trackLen); s += `<circle cx="${p.x}" cy="${p.y}" r=".1" fill="#f0f"/>`; }
  d.rooms.forEach((r) => { if (!r.hall) { const c = w.center(r.id); s += `<text x="${c[0]}" y="${c[1]}" font-size="1.2" text-anchor="middle" fill="#ff8">${r.name}</text>`; } });
  writeFileSync(`shots/map_${id}.svg`, s + '</svg>');
}
import {fieldsCheck} from './fieldcheck';
fieldsCheck(err);
if(bad)process.exitCode=1;
console.log(bad ? bad + ' problems' : 'maps ok');
