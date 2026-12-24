/** What you can find in Toy Royale, and the messages that describe it. Shared by the host, the bots and every screen. */
export type GunId = 'dart' | 'pop' | 'cork' | 'marble' | 'rocket';
export type AmmoId = 'darts' | 'corks' | 'marbles' | 'rockets';
export interface GunDef {
  name: string; ammo: AmmoId; /** Damage for each thing it fires. */ dmg: number; n: number; /** Seconds between shots. */ gap: number;
  mag: number; speed: number; range: number; spread: number; reload: number; /** Keeps firing while held. */ auto: boolean;
  /** How big the shot is, and how far it blows up. */ size: number; splash?: number; tip: string;
}
export const GUNS: Record<GunId, GunDef> = {
  dart: { name: 'Dart pistol', ammo: 'darts', dmg: 14, n: 1, gap: 0.27, mag: 10, speed: 27, range: 15, spread: 0.035, reload: 1.3, auto: false, size: 0.1, tip: 'Accurate and quick to reload' },
  pop: { name: 'Popper', ammo: 'darts', dmg: 6, n: 1, gap: 0.095, mag: 26, speed: 25, range: 12, spread: 0.11, reload: 1.9, auto: true, size: 0.08, tip: 'Hold to spray, best at mid range' },
  cork: { name: 'Cork blaster', ammo: 'corks', dmg: 9, n: 7, gap: 0.85, mag: 4, speed: 25, range: 7.5, spread: 0.25, reload: 2.1, auto: false, size: 0.08, tip: 'Huge damage up close' },
  marble: { name: 'Marble rifle', ammo: 'marbles', dmg: 46, n: 1, gap: 1.25, mag: 4, speed: 46, range: 26, spread: 0, reload: 2.4, auto: false, size: 0.1, tip: 'Sees and shoots further than anything else' },
  rocket: { name: 'Firework launcher', ammo: 'rockets', dmg: 64, n: 1, gap: 1.4, mag: 1, speed: 13.5, range: 20, spread: 0.01, reload: 2.2, auto: false, size: 0.2, splash: 2.7, tip: 'Blows up walls and anyone near them' },
};
export const GUN_IDS = Object.keys(GUNS) as GunId[];
export const AMMO: Record<AmmoId, { name: string; c: string; n: number; max: number }> = {
  darts: { name: 'Darts', c: '#4fb6ff', n: 28, max: 150 }, corks: { name: 'Corks', c: '#e0a05a', n: 8, max: 36 },
  marbles: { name: 'Marbles', c: '#7fe08a', n: 6, max: 24 }, rockets: { name: 'Fireworks', c: '#ff6a5a', n: 2, max: 8 },
};
export const RARE = [
  { name: 'Common', c: '#b9b3d6', k: 1 }, { name: 'Uncommon', c: '#6fd36a', k: 1.09 }, { name: 'Rare', c: '#4fa8ff', k: 1.18 }, { name: 'Epic', c: '#b56bff', k: 1.28 }, { name: 'Legendary', c: '#ffb13d', k: 1.4 },
];
export const gunDmg = (g: GunId, r: number) => Math.round(GUNS[g].dmg * RARE[r].k);
export const gunReload = (g: GunId, r: number) => GUNS[g].reload * (1 - r * 0.07);
export const MAX_HP = 100, MAX_ARMOUR = 100, MAX_KITS = 3, MAX_BLOCKS = 9, SLOTS = 3;
/** Seconds: gliding in, patching yourself up, and how long a block wall stands. */
export const GLIDE = 9, REGLIDE = 7, HEAL = 2.6, WALL_LIFE = 28;
export const WALL_LEN = 2.5, WALL_HP = 100, BREAK_CD = 4, REACH = 1.9;
export const CHEST_R = 0.5;
/** Seconds until an ammo crate is full again. */
export const CRATE_BACK = 30;

export type LootKind = 'gun' | 'ammo' | 'arm' | 'kit' | 'block';
export interface Loot { i: number; x: number; y: number; k: LootKind; g?: GunId; r?: number; m?: number; a?: AmmoId; n?: number }
export interface Chest { i: number; x: number; y: number; r: number; open: boolean; gold?: boolean; /** An ammo crate: fills up the guns you carry, then fills itself again. */ ammo?: boolean; /** When a delivery touches down. */ at?: number }
export interface Wall { i: number; x: number; y: number; a: number; hp: number; by: string }
/** The safe circle: it waits until t0, then slides and shrinks to the next one by t1. */
export interface Zone { x: number; y: number; r: number; nx: number; ny: number; nr: number; t0: number; t1: number; dps: number; n: number }
export const zoneAt = (z: Zone, t: number) => { const k = Math.max(0, Math.min(1, (t - z.t0) / Math.max(0.01, z.t1 - z.t0))); return { x: z.x + (z.nx - z.x) * k, y: z.y + (z.ny - z.y) * k, r: z.r + (z.nr - z.r) * k }; };
export interface GunSlot { g: GunId; r: number; m: number }
export interface Kit { hp: number; ar: number; guns: (GunSlot | null)[]; cur: number; ammo: Record<AmmoId, number>; kits: number; blocks: number; air: boolean; /** When the glide ends by itself, and whether there is still a second chance. */ land: number; spare: boolean; /** Reloading or healing: from, until. */ rl: [number, number] | null; heal: [number, number] | null }
export type How = GunId | 'break' | 'storm';
export type BrEvent =
  | { e: 'all'; loot: Loot[]; chests: Chest[]; walls: Wall[]; zone: Zone; land: number; hold: Record<string, GunId | ''>; left: number }
  | { e: 'add'; loot: Loot[] } | { e: 'del'; i: number; id: string } | { e: 'chest'; i: number; id: string } | { e: 'crate'; c: Chest } | { e: 'refill'; i: number }
  | { e: 'wall'; w: Wall } | { e: 'wallhp'; i: number; hp: number }
  | { e: 'shot'; i: number; id: string; g: GunId; r: number; x: number; y: number; a: number[]; d: number[]; s: number }
  | { e: 'pop'; i: number; x: number; y: number; h: 0 | 1 } | { e: 'boom'; x: number; y: number; r: number }
  | { e: 'hold'; id: string; g: GunId | '' } | { e: 'zone'; z: Zone } | { e: 'out'; id: string; by: string; how: How; left: number; back?: boolean }
  | { e: 'hurt'; n: number; x: number; y: number; how: How; ar: boolean } | { e: 'hit'; id: string; x: number; y: number; n: number; ar: boolean; ko: boolean }
  | { e: 'crack'; id: string; x: number; y: number } | { e: 'kit'; kit: Kit };
export type BrAct =
  | { a: 'fire'; d: number; s: number; t: number } | { a: 'reload' } | { a: 'swap'; i: number } | { a: 'heal' } | { a: 'wall'; d: number } | { a: 'take'; i: number } | { a: 'open'; i: number } | { a: 'land' };

/** Every screen works out the same spread from the same seed, so your own shots can be drawn at once. */
export function spreadOf(g: GunId, d: number, seed: number): number[] {
  const G = GUNS[g], o: number[] = []; let s = (seed * 9301 + 49297) % 233280;
  for (let i = 0; i < G.n; i++) { s = (s * 9301 + 49297) % 233280; const u = s / 233280 - 0.5; o.push(d + (G.n > 1 ? ((i + 0.5) / G.n - 0.5 + u * 0.3 / G.n) * 2 : u * 2) * G.spread); }
  return o;
}
export const wallEnds = (w: { x: number; y: number; a: number }): [number, number, number, number] => { const c = -Math.sin(w.a) * WALL_LEN / 2, s = Math.cos(w.a) * WALL_LEN / 2; return [w.x - c, w.y - s, w.x + c, w.y + s]; };
/** Keeps a toy out of block walls and closed chests. */
export function pushOut(x: number, y: number, walls: Iterable<Wall>, chests: Iterable<Chest>, t: number, r = 0.36): [number, number] {
  for (const w of walls) {
    if (Math.abs(w.x - x) + Math.abs(w.y - y) > 4) continue;
    const [ax, ay, bx, by] = wallEnds(w), dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), cx = ax + dx * k, cy = ay + dy * k, d = Math.hypot(x - cx, y - cy), R = r + 0.24;
    if (d < R && d > 1e-5) { x = cx + ((x - cx) / d) * R; y = cy + ((y - cy) / d) * R; }
  }
  for (const c of chests) { const R = r + CHEST_R; if ((c.at ?? 0) > t) continue; const d = Math.hypot(x - c.x, y - c.y); if (d < R && d > 1e-5) { x = c.x + ((x - c.x) / d) * R; y = c.y + ((y - c.y) / d) * R; } }
  return [x, y];
}
/** How far along a→b two lines cross, from 0 to 1, or -1. */
export function cross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, d = rx * sy - ry * sx; if (Math.abs(d) < 1e-9) return -1;
  const u = ((cx - ax) * sy - (cy - ay) * sx) / d, v = ((cx - ax) * ry - (cy - ay) * rx) / d; return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? u : -1;
}
