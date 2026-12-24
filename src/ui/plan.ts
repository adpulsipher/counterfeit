import type { MapDef } from '../maps/types';
import { LOOK } from '../maps/look';
import type { World } from '../core/world';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const mid = (p: [number, number][]) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [(x0 + x1) / 2, (y0 + y1) / 2]; };
/** Floor plan of a map as SVG text, used on the map screen and on the lobby's map cards. */
export function plan(d: MapDef, names: boolean, inner = '', w?: World): string {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const r of d.rooms) for (const [x, y] of r.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const P = (p: [number, number][]) => p.map((q) => q.map((v) => v.toFixed(1)).join()).join(' '), order = [...d.rooms].sort((a, b) => +!!b.hall - +!!a.hall);
  let s = `<svg ${names ? '' : 'class="plan" '}viewBox="${x0 - 2} ${y0 - 2} ${x1 - x0 + 4} ${y1 - y0 + 4}" role="img" aria-label="Map of ${esc(d.name)}">`;
  for (const r of order) s += `<polygon points="${P(r.poly)}" fill="none" stroke="#8a74b8" stroke-width="1.2" stroke-linejoin="round"/>`; for (const r of order) s += `<polygon points="${P(r.poly)}" fill="${r.hall ? '#4a3a70' : LOOK[r.id]?.c || r.tint}" ${r.hall ? '' : 'fill-opacity=".5"'}/>`;
  for(const q of d.solids??[])s+='<polygon points="'+P(q.poly)+'" fill="'+(q.tall?'#1c1432':q.look==='stream'?'#57b9ec':'#c59b6e')+'" stroke="#e2caaa" stroke-width=".15"/>';
  if (d.train && w) { const pts = Array.from({ length: 80 }, (_, i) => { const q = w.trackAt((i / 80) * w.trackLen); return `${q.x.toFixed(1)},${q.y.toFixed(1)}`; }).join(' '); s += `<polygon points="${pts}" fill="none" stroke="#d8d2ea" stroke-width=".5" stroke-dasharray="1 .7"/>`; }
  if (names) for (const r of d.rooms) if (!r.hall) { const [x, y] = mid(r.poly as any), t = r.name.split(' '), two = r.name.length > 11 && t.length > 1, k = Math.ceil(t.length / 2), L = LOOK[r.id]; if (L) s += `<path transform="translate(${x - 1.7} ${y - (two ? 5.1 : 4.4)}) scale(.142)" d="${L.p}" fill="#fff4e2" fill-rule="evenodd" stroke="#140e26" stroke-width="1.6" paint-order="stroke"/>`; s += two ? `<text x="${x}" y="${y - 0.95}">${esc(t.slice(0, k).join(' '))}</text><text x="${x}" y="${y + 0.95}">${esc(t.slice(k).join(' '))}</text>` : `<text x="${x}" y="${y}">${esc(r.name)}</text>`; }
  return s + inner + '</svg>';
}
