import type { V2 } from '../core/geom';

export type FloorStyle = 'rug' | 'wood' | 'track' | 'tile' | 'felt' | 'paper' | 'stone' | 'plank' | 'metal' | 'checker' | 'dust' | 'velvet' | 'cork'
  | 'splat' | 'lava' | 'stripe' | 'hazard' | 'vinyl' | 'grass' | 'chart';
export type WallStyle = 'blocks' | 'books' | 'crayons' | 'planks' | 'pegboard' | 'bricks' | 'boxes' | 'suitcases';

export interface RoomDef {
  id: string; name: string; poly: V2[]; floor: FloorStyle; tint: string; tint2?: string; wall?: WallStyle;
  loot?:'rich'|'poor'; /** The building inside a place, where most of its loot is. */ home?:V2[]; hall?: boolean; noDoors?: boolean; /** Other things people call it, for the bots. */ nick?: string;
}
export interface PropDef { k: string; x: number; y: number; r?: number; s?: number; c?: string }
export interface Station { id: string; game: GameId; x: number; y: number; prop: string; r?: number }
export type GameId =
  | 'marble' | 'wind' | 'music' | 'sew' | 'shadow' | 'paint' | 'sticker' | 'domino' | 'magnet' | 'kaleido'
  | 'eye' | 'gears' | 'stuff' | 'slot' | 'mobile' | 'inspect' | 'pickup' | 'deliver';
export interface TaskDef { id: string; name: string; kind: 'common' | 'short' | 'long'; steps: string[] }
/** A mouse hole. A `box` leads nowhere, but any toy may hide in it for a moment. */
export interface VentDef { id: number; x: number; y: number; links: number[]; box?: boolean }
export interface CamDef { name: string; x: number; y: number; h: number; tx: number; ty: number }
export interface LampDef { x: number; y: number; r: number; c: string; i?: number }
export interface FixPoint { x: number; y: number; r?: number }
export interface Solid {poly:V2[]; height:number; look:'hedge'|'carton'|'plank'|'brick'|'tape'|'stream'; tall:boolean; /** Paint along the top. */ c?:string}
export interface MapDef {
  solids?:Solid[];
  /** Slim beams over doors and windows, only for looks: two ends, a height and a colour. */ beams?:[number,number,number,number,number,string][];
  /** Stretches the wait between breaks on maps where toys are often alone. */ pace?: number;
  zone?: {id:import('./expansion').Destination; centers:V2[]; pads:{x:number;y:number;dest:FixPoint}[]; shine:string; half:number[][]; roofs:[number,number,number,number][]};
  /** Only for Toy Royale: the round length it suggests in seconds, and how far toys can see. */ royale?: { round: number; sight: number; exposed?:V2[] };
  id: MapId; name: string; blurb: string; featureName: string; feature: string;
  rooms: RoomDef[]; props: PropDef[]; stations: Station[]; tasks: TaskDef[]; vents: VentDef[]; cams: CamDef[]; lamps: LampDef[];
  button: { x: number; y: number }; spawnR: number;
  camDesk: FixPoint;
  fix: { lights: FixPoint; radio: FixPoint; hold: [FixPoint, FixPoint]; purge: [FixPoint, FixPoint] };
  sabNames: { lights: string; radio: string; hold: string; purge: string };
  ambient: string; outside: string; key: string;
  train?: { path: V2[]; speed: number; stops: number[]; dwell: number; cars: number; out: V2 };
  belts?: { x: number; y: number; w: number; h: number; vx: number; vy: number }[];
  beltPeriod?: number;
  gear?: { x: number; y: number; r: number; period: number; turn: number };
  moon?: { cx: number; cy: number; ax: number; ay: number; px: number; py: number; ph: number; r: number }[];
}
export type MapId = 'backyard'|'cardboard'|'snowglobe' | 'playroom' | 'workshop' | 'attic' | import('./expansion').Destination;

export const rect = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const oct = (x0: number, y0: number, x1: number, y1: number, c = 2): V2[] => [
  [x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]];
export const circ = (x: number, y: number, r: number, n = 20): V2[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r] as V2);
export const way = (x0: number, y0: number, x1: number, y1: number, w: number): V2[] => {
  const L = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / L) * (w / 2), ny = ((x1 - x0) / L) * (w / 2);
  return [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]];
};
