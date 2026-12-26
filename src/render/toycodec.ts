// Toy models, packed small. Triangles are stored by the edge they share with a recent one, and every vertex as the difference
// from where its neighbours say it should be, so the numbers are tiny and the web server's own compression does the rest.
// tools/bake/squeeze.ts writes this format; what comes out is exactly what went in.
export interface Mesh { n: number; pos: Int16Array; nor: Int8Array; col: Uint8Array; mat: Uint8Array; skin: Uint8Array; idx: Uint16Array }
export const FIFO = 32;
/** Bytes per vertex in each stream: position low and high, normal, colour, material, bones. */
const [NOR, COL, MAT, SKN] = [3, 3, 4, 3];
/** The shape itself says which way each vertex faces, near enough that only a small correction is stored. */
export function facing(n: number, pos: Int16Array, idx: Uint16Array): Int8Array {
  const s = new Float64Array(n * 3), out = new Int8Array(n * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) { s[q] += x; s[q + 1] += y; s[q + 2] += z; }
  }
  for (let i = 0; i < n * 3; i += 3) { const l = Math.sqrt(s[i] * s[i] + s[i + 1] * s[i + 1] + s[i + 2] * s[i + 2]) || 1; for (let j = 0; j < 3; j++) out[i + j] = Math.round((s[i + j] / l) * 127); }
  return out;
}
/** Layout: triangle codes, then vertex numbers (low, high), then one plane per vertex byte. */
export function unpackMesh(src: Uint8Array, n: number, tris: number, refs: number): Mesh {
  const idx = new Uint16Array(tris * 3), pos = new Int16Array(n * 3), col = new Uint8Array(n * COL), mat = new Uint8Array(n * MAT), skin = new Uint8Array(n * SKN);
  const lo = tris, hi = lo + refs, P = hi + refs, N = P + n * 6, C = N + n * NOR, M = C + n * COL, S = M + n * MAT, ea = new Int32Array(FIFO), eb = new Int32Array(FIFO), ec = new Int32Array(FIFO);
  let head = 0, next = 0, r = 0;
  const push = (a: number, b: number, c: number) => { ea[head] = a; eb[head] = b; ec[head] = c; head = (head + 1) % FIFO; };
  /** A vertex seen for the first time, guessed from the edge a-b with c on its far side. */
  const born = (a: number, b: number, c: number) => {
    const v = next++; for (let j = 0; j < 3; j++) { const g = a < 0 ? 0 : b < 0 ? pos[a * 3 + j] : c < 0 ? (pos[a * 3 + j] + pos[b * 3 + j]) >> 1 : pos[a * 3 + j] + pos[b * 3 + j] - pos[c * 3 + j], z = src[P + j * 2 * n + v] | (src[P + (j * 2 + 1) * n + v] << 8); pos[v * 3 + j] = g + ((z >> 1) ^ -(z & 1)); }
    for (let j = 0; j < COL; j++) col[v * COL + j] = src[C + j * n + v] + (a < 0 ? 0 : b < 0 ? col[a * COL + j] : (col[a * COL + j] + col[b * COL + j]) >> 1);
    for (let j = 0; j < MAT; j++) mat[v * MAT + j] = src[M + j * n + v] + (a < 0 ? 0 : mat[a * MAT + j]);
    for (let j = 0; j < SKN; j++) skin[v * SKN + j] = src[S + j * n + v] + (a < 0 ? 0 : skin[a * SKN + j]); return v;
  };
  const ref = (a: number, b: number, c: number) => { const k = src[lo + r] | (src[hi + r] << 8); r++; return k ? next - k : born(a, b, c); };
  for (let t = 0; t < tris; t++) {
    const k = src[t]; let a: number, b: number, c: number;
    if (k < FIFO) { const e = (head - 1 - k + FIFO * 2) % FIFO; a = ea[e]; b = eb[e]; c = ref(a, b, ec[e]); } else { a = ref(next - 1, -1, -1); b = ref(a, -1, -1); c = ref(a, b, -1); push(b, a, c); }
    push(a, c, b); push(c, b, a); idx[t * 3] = a; idx[t * 3 + 1] = b; idx[t * 3 + 2] = c;
  }
  const nor = facing(n, pos, idx); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) nor[i * 3 + j] += src[N + j * n + i];
  return { n, pos, nor, col, mat, skin, idx };
}
