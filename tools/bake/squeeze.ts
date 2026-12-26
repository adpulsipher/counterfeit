// Turns the sculpted toys (the output of pack in rig.ts) into the small files the game downloads:
//   src/assets/toys/all.bin   what every toy is made of, and each one at the size it is drawn in a game. Loaded before the game opens.
//   src/assets/toys/<id>.bin  one toy up close, for the shop, the shelf and the wardrobe. Fetched when it is first needed.
// npx tsx tools/bake/squeeze.ts <packed toys.bin>, or let bake.ts call it. It checks that every number survives the trip.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { FIFO, facing, unpackMesh, type Mesh } from '../../src/render/toycodec';
/** Orders the triangles so that each shares an edge with a recent one, numbers the vertices as they turn up, and writes both as small steps. */
export function packMesh(m: Mesh, sec: number[]): { bytes: Buffer; n: number; tris: number; refs: number; map: Int32Array; order: number[] } {
  const T = m.idx.length / 3, edges = new Map<number, number[]>(), key = (a: number, b: number) => a * 65536 + b, part = new Uint8Array(T); let at = 0; sec.forEach((s, i) => { for (let t = 0; t < s / 3; t++) part[at++] = i; });
  for (let t = 0; t < T; t++) for (let j = 0; j < 3; j++) { const k = key(m.idx[t * 3 + j], m.idx[t * 3 + ((j + 1) % 3)]), l = edges.get(k); if (l) l.push(t); else edges.set(k, [t]); }
  const map = new Int32Array(m.n).fill(-1), from: number[] = [], codes: number[] = [], refs: number[] = [], done = new Uint8Array(T), order: number[] = [], fifo: [number, number, number][] = Array.from({ length: FIFO }, () => [-1, -1, -1]), guess: [number, number, number][] = []; let head = 0, scan = 0;
  const push = (a: number, b: number, c: number) => { fifo[head] = [a, b, c]; head = (head + 1) % FIFO; }, ref = (v: number, a: number, b: number, c: number) => { if (map[v] >= 0) refs.push(from.length - map[v]); else { map[v] = from.length; from.push(v); guess.push([a, b, c]); refs.push(0); } };
  for (let p = 0; p < sec.length; p++) for (let left = sec[p] / 3; left > 0; left--) {
    let t = -1, k = 0, c = -1; for (; k < FIFO && t < 0; k++) { const e = fifo[(head - 1 - k + FIFO * 2) % FIFO]; if (e[0] < 0) continue; for (const q of edges.get(key(e[0], e[1])) || []) if (!done[q] && part[q] === p) { t = q; for (let j = 0; j < 3; j++) if (m.idx[q * 3 + j] === e[0] && m.idx[q * 3 + ((j + 1) % 3)] === e[1]) c = m.idx[q * 3 + ((j + 2) % 3)]; break; } }
    let a: number, b: number; if (t >= 0) { k--; const e = fifo[(head - 1 - k + FIFO * 2) % FIFO]; codes.push(k); [a, b] = e; ref(c, a, b, e[2]); }
    else { while (done[scan] || part[scan] !== p) scan++; t = scan; [a, b, c] = [m.idx[t * 3], m.idx[t * 3 + 1], m.idx[t * 3 + 2]]; codes.push(FIFO); ref(a, from.length ? from[from.length - 1] : -1, -1, -1); ref(b, a, -1, -1); ref(c, a, b, -1); push(b, a, c); }
    push(a, c, b); push(c, b, a); done[t] = 1; order.push(a, b, c);
  }
  const n = from.length, pos = new Int16Array(n * 3), idx = Uint16Array.from(order, (v) => map[v]); from.forEach((v, i) => { for (let j = 0; j < 3; j++) pos[i * 3 + j] = m.pos[v * 3 + j]; });
  const face = facing(n, pos, idx), out = Buffer.alloc(T + refs.length * 2 + n * 19); let o = 0; for (const c of codes) out[o++] = c; for (const r of refs) out[o++] = r & 255; for (const r of refs) out[o++] = r >> 8;
  const plane = (f: (v: number, i: number, g: [number, number, number]) => number) => { from.forEach((v, i) => { out[o++] = f(v, i, guess[i]) & 255; }); };
  for (let j = 0; j < 3; j++) { const z = (v: number, g: [number, number, number]) => { const q = (x: number) => m.pos[x * 3 + j], [a, b, c] = g, w = a < 0 ? 0 : b < 0 ? q(a) : c < 0 ? (q(a) + q(b)) >> 1 : q(a) + q(b) - q(c), d = ((q(v) - w) << 16) >> 16; return ((d << 1) ^ (d >> 31)) & 0xffff; }; plane((v, _, g) => z(v, g)); plane((v, _, g) => z(v, g) >> 8); }
  for (let j = 0; j < 3; j++) plane((v, i) => m.nor[v * 3 + j] - face[i * 3 + j]);
  for (let j = 0; j < 3; j++) { const q = (x: number) => m.col[x * 3 + j]; plane((v, _, [a, b]) => q(v) - (a < 0 ? 0 : b < 0 ? q(a) : (q(a) + q(b)) >> 1)); }
  for (let j = 0; j < 4; j++) plane((v, _, [a]) => m.mat[v * 4 + j] - (a < 0 ? 0 : m.mat[a * 4 + j])); for (let j = 0; j < 3; j++) plane((v, _, [a]) => m.skin[v * 3 + j] - (a < 0 ? 0 : m.skin[a * 3 + j]));
  return { bytes: out, n, tris: T, refs: refs.length, map, order };
}
export function squeeze(b: Buffer, dir = 'src/assets/toys') {
  const n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n).toString()), bin = Uint8Array.from(b.subarray(4 + n)).buffer; let flat = 0; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const all: Buffer[] = [], out: any = {}; let at = 0;
  for (const id in head) out[id] = { ...head[id], lods: head[id].lods.map((L: any, l: number) => {
    const N = L.n, T = L.sec.reduce((x: number, y: number) => x + y, 0), m: Mesh = { n: N, pos: new Int16Array(bin, L.pos, N * 3), nor: new Int8Array(bin, L.nor, N * 3), col: new Uint8Array(bin, L.col, N * 3), mat: new Uint8Array(bin, L.mat, N * 4), skin: new Uint8Array(bin, L.skin, N * 3), idx: new Uint16Array(bin, L.idx, T) }, p = packMesh(m, L.sec), u = unpackMesh(p.bytes, p.n, p.tris, p.refs);
    for (let i = 0; i < T; i++) { const v = p.order[i], w = u.idx[i]; for (const [k, s] of [['pos', 3], ['nor', 3], ['col', 3], ['mat', 4], ['skin', 3]] as const) for (let j = 0; j < s; j++) if (u[k][w * s + j] !== m[k][v * s + j]) throw new Error(`${id} ${l}: ${k} changed`); }
    const count = (x: ArrayLike<number>, f: (v: number) => number) => { const c = new Map<string, number>(); for (let i = 0; i < T; i += 3) { const q = [f(x[i]), f(x[i + 1]), f(x[i + 2])], s = q.indexOf(Math.min(...q)), k = [q[s], q[(s + 1) % 3], q[(s + 2) % 3]].join(); c.set(k, (c.get(k) || 0) + 1); } return c; };
    if (l) { const A = count(m.idx, (v) => p.map[v]), B = count(u.idx, (v) => v); if (A.size !== B.size || [...A].some(([k, v]) => B.get(k) !== v)) throw new Error(`${id} ${l}: triangles changed`); }
    for (let i = 0; i < T; i += 3) for (let j = 0; j < 4; j++) if (m.mat[m.idx[i] * 4 + j] !== m.mat[m.idx[i + 2] * 4 + j] || m.mat[m.idx[i + 1] * 4 + j] !== m.mat[m.idx[i + 2] * 4 + j]) { flat++; break; }
    const r = { n: p.n, tris: p.tris, refs: p.refs, sec: L.sec, at: l ? at : 0 }; if (l) { all.push(p.bytes); at += p.bytes.length; } else writeFileSync(`${dir}/${id}.bin`, p.bytes); return r; }) };
  const j = Buffer.from(JSON.stringify(out)), size = Buffer.alloc(8); size.writeUInt32LE(j.length); size.writeUInt32LE(8 + j.length + at, 4); writeFileSync(`${dir}/all.bin`, Buffer.concat([size, j, ...all]));
  const gz = (f: string) => gzipSync(readFileSync(`${dir}/${f}`), { level: 9 }).length, ups = readdirSync(dir).filter((f) => f !== 'all.bin').map(gz); console.log(`${ups.length} toys, sent compressed: ${(gz('all.bin') / 1e6).toFixed(2)} MB to open the game, then ${(Math.max(...ups) / 1e3).toFixed(0)} KB at most for one up close (${(ups.reduce((x, y) => x + y, 0) / 1e6).toFixed(2)} MB for all). ${flat} triangles mix materials.`);
}
if (process.argv[1]?.endsWith('squeeze.ts')) squeeze(readFileSync(process.argv[2]));
