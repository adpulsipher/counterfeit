import type { Cosmetics } from '../data/items';
import type { MapId } from '../maps/types';

export type Phase = 'lobby' | 'intro' | 'play' | 'meeting' | 'eject' | 'end';
export type Role = 'toy' | 'fake';
import { MAPS, mapsFor } from '../maps';
import { MODES, type Mode, type Replay, type ArenaState } from './modes';
import type { BrAct, BrEvent } from './guns';
export type { Mode };
/** What the host plays as when everyone else is a bot. */
export type Part = 'any' | Role;
export type CameraRule = 'choice' | 'top' | 'first';
export type SabKind = 'lights' | 'radio' | 'hold' | 'purge';

export interface Settings {
  map: MapId; mode: Mode; camera: CameraRule; part: Part; fakes: number; bots: number; botSkill: number;
  speed: number; toyVision: number; fakeVision: number; killCd: number; killRange: number;
  meetings: number; meetingCd: number; discuss: number; vote: number; anonVotes: boolean; confirmEject: boolean;
  taskBar: 'always' | 'meetings' | 'never'; visualTasks: boolean; common: number; short: number; long: number;
  roundTime: number; hideTime: number; voice: 'off' | 'near' | 'all';
  /** Seconds a hunter, crew or giant rests after breaking a toy, in every mode but Classic. */ catchCd: number;
  /** Hunters with few toys to catch rest longer and hunters with many rest less, so any group size gets a close game. */ even: boolean;
  /** Hide and seek: trips through mouse holes. */ holes: number;
  /** Infection: seconds close by before the curse jumps, and how close. */ curse: number; spread: number;
  /** Prop Hunt: shape changes each toy gets. The highest value means no limit. */ morphs: number;
  /** Prop Hunt: smoke grenades each toy gets, how long hunters are blind, and how long the thrower then stays frozen. */ smokes: number; blind: number; stuck: number;
  /** Midnight: seconds in a full battery, and how many spares lie about compared with normal. */ battery: number; cells: number;
  /** Boss Battle: giants, how much work it takes to stop them, and their speed. */ bosses: number; bossHp: number; bossSpeed: number;
  /** Double Trouble. */ crews: number;
  /** Hot Potato: the longest fuse, and the pause before it can be passed on. */ fuse: number; passCd: number;
  /** Toy Royale: health, loot and storm compared with normal, starting blocks, and the second chance. */ hp: number; loot: number; storm: number; blocks: number; second: boolean;
}
export const DEFAULTS: Settings = {
  map: 'playroom', mode: 'classic', camera: 'choice', part: 'any', fakes: 1, bots: 6, botSkill: 1,
  speed: 1, toyVision: 1, fakeVision: 1.4, killCd: 30, killRange: 1.9,
  meetings: 1, meetingCd: 15, discuss: 15, vote: 60, anonVotes: false, confirmEject: true,
  taskBar: 'always', visualTasks: true, common: 1, short: 3, long: 1, roundTime: 180, hideTime: 12, voice: 'near',
  catchCd: 9, even: true, holes: 2, curse: 2.4, spread: 2.2, morphs: 10, smokes: 2, blind: 2, stuck: 10, battery: 55, cells: 1, bosses: 1, bossHp: 1, bossSpeed: 1, crews: 2, fuse: 15, passCd: 1.5, hp: 100, loot: 1, storm: 1, blocks: 2, second: true,
};
/** These belong to the lobby. Everything else belongs to the mode, and changes with it. */
export const SHARED = ['map', 'mode', 'camera', 'part', 'bots', 'botSkill', 'voice'] as const;
const PRESET: Record<Mode, Partial<Settings>> = {
  classic: {}, awake:{catchCd:13,roundTime:180}, hide: { catchCd: 17 }, recall: { catchCd: 17, roundTime: 90 }, infection: { roundTime: 60 }, prop: { catchCd: 6 }, royale: { roundTime: 210 }, potato: {}, double: { catchCd: 7 }, midnight: { catchCd: 6 }, boss: { catchCd: 6 },
};
/** The part of the settings that belongs to a mode. */
export function modeOnly(s: Partial<Settings>): Partial<Settings> { const o: any = { ...s }; for (const k of SHARED) delete o[k]; return o; }
/** How a mode is meant to be played. */
export const forMode = (m: Mode, map?: Settings['map']): Partial<Settings> => { const big = m === 'royale' && map && Object.hasOwn(MAPS, map) ? MAPS[map].royale : undefined; return { ...modeOnly(DEFAULTS), ...(Object.hasOwn(PRESET, m) ? PRESET[m] : {}), ...(big ? { roundTime: big.round } : {}) }; };
/** With "Even teams" on, how much longer hunters rest and rounds last for this many toys per hunter. The numbers in the settings are for five. */
export function evenly(s: Settings, prey: number): { rest: number; round: number; work: number } {
  if (!s.even || ['royale', 'double', 'potato'].includes(s.mode)) return { rest: 1, round: 1, work: 1 };
  // How strongly each mode leans on the size of the group: [shortest rest, rest, round length].
  const [least, a, b] = ({ classic: [0.42, 3, 0], awake: [0.35, 1.2, 0.35], hide: [0.35, 1.2, 0.35], boss: [0.35, 1.6, 0.6], prop: [0.35, 1.6, 0.35], recall: [1, 0, 0.25], infection: [1, 2.5, 0.9] } as Partial<Record<Mode, number[]>>)[s.mode] || [0.35, 1, 0.35], q = Math.max(0.2, prey / 5);
  return { rest: Math.max(least, Math.min(3, q ** -a)), round: Math.max(0.7, Math.min(s.mode === 'infection' ? 1 : 1.45, q ** b)), work: Math.max(0.75, Math.min(1.35, q ** 0.5)) };
}
/** How long a round really lasts, in whole quarter minutes. */
export const roundLength = (s: Settings, prey: number) => { const k = evenly(s, prey).round; return k === 1 ? s.roundTime : Math.round((s.roundTime * k) / 15) * 15; };
/** How many hunters, counterfeits or giants really play. A few toys always have to be left to catch. */
/** One counterfeit against eight or more nearly always loses, so the group size switch sends a second. */
export function badGuys(s: Settings, n: number, bots = n): number { if (s.mode === 'classic' && s.even && s.fakes === 1 && n >= 9) return 2; return s.mode === 'boss' ? Math.max(1, Math.min(s.bosses, bots, n - 1)) : Math.max(1, Math.min(s.fakes, Math.floor(s.mode === 'classic' ? (n - 1) / 2 : n / 3))); }
export const RANGES: Partial<Record<keyof Settings, [number, number, number]>> = {
  fakes: [1, 3, 1], bots: [0, 9, 1], botSkill: [0, 2, 1], speed: [0.75, 1.75, 0.25], toyVision: [0.5, 2, 0.25], fakeVision: [0.5, 2.5, 0.25],
  killCd: [10, 60, 5], killRange: [1.4, 2.8, 0.1], meetings: [0, 5, 1], meetingCd: [0, 60, 5], discuss: [0, 60, 5], vote: [15, 180, 15],
  common: [0, 2, 1], short: [0, 6, 1], long: [0, 3, 1], roundTime: [60, 600, 15], hideTime: [5, 45, 1],
  catchCd: [2, 30, 1], holes: [0, 6, 1], curse: [1, 5, 0.2], spread: [1.6, 3.6, 0.2], morphs: [0, 10, 1], smokes: [0, 5, 1], blind: [1, 5, 0.5], stuck: [0, 20, 1], battery: [20, 120, 5], cells: [0, 2, 0.25], bosses: [1, 3, 1], bossHp: [0.4, 1.6, 0.1], bossSpeed: [0.8, 1.4, 0.1],
  crews: [2, 4, 1], fuse: [6, 30, 1], passCd: [0.5, 5, 0.5], hp: [50, 200, 25], loot: [0.5, 2, 0.25], storm: [0.5, 3, 0.25], blocks: [0, 6, 1],
};
export function cleanSettings(s: any): Settings {
  const o: any = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const v = s?.[k]; if (v === undefined || typeof v !== typeof DEFAULTS[k]) continue;
    const r = RANGES[k]; o[k] = r ? Math.min(r[1], Math.max(r[0], Number.isFinite(v) ? v : (DEFAULTS[k] as number))) : v;
  }
  if (!Object.hasOwn(MODES, o.mode)) o.mode = 'classic';
  if (!mapsFor(o.mode).includes(o.map)) o.map = 'playroom';
  if (!['choice', 'top', 'first'].includes(o.camera)) o.camera = 'choice';
  if (!['any', 'toy', 'fake'].includes(o.part)) o.part = 'any';
  if (!['off', 'near', 'all'].includes(o.voice)) o.voice = 'near';
  if (!['always', 'meetings', 'never'].includes(o.taskBar)) o.taskBar = 'always';
  if (o.common + o.short + o.long === 0) o.short = 1;
  return o;
}

export const F = { MOVE: 1, VENT: 2, GHOST: 4, INSPECT: 8, AWAY: 16, FAKE: 32, DOWN: 64, AIR: 128 };

/** A statement in a meeting, understood by bots whether it came from quick chat, typed text or another bot. */
export type Act =
  | { a: 'found'; who?: string; room?: string }
  | { a: 'saw'; who: string; what: 'kill' | 'vent' | 'near' | 'fake' | 'follow'; room?: string }
  | { a: 'where'; who?: string } | { a: 'loc'; room: string; with?: string; /** putting right something I said wrong */ sorry?: boolean } | { a: 'last'; who: string; room: string; with?: string; /** seconds before the meeting */ ago?: number; sorry?: boolean; /** not certain of it */ hazy?: boolean }
  | { a: 'vouch'; who: string; why?: 'inspect' | 'with' | 'task'; /** seconds spent together, right up to the meeting */ t?: number }
  /** I was with somebody, but I did not say who. */
  | { a: 'with' } | { a: 'sus'; who: string } | { a: 'why'; who?: string }
  /** Somebody in a pile of toys did it, and nobody could tell who. */
  | { a: 'pile'; them: string[]; room?: string }
  | { a: 'skip' } | { a: 'vote'; who: string; /** the kind of evidence behind it */ for?: string } | { a: 'deny' } | { a: 'agree' } | { a: 'doubt'; who: string; room?: string } | { a: 'hi' } | { a: 'own' };

export interface LobbyPlayer { id: string; name: string; cos: Cosmetics; bot: boolean; host: boolean; away?: boolean; wins?: number }
export interface MyTask { id: string; step: number; done: boolean }
export interface Sab { kind: SabKind; end: number; sw?: boolean[]; held?: boolean[]; done?: boolean[]; freq?: number }
export interface Body { id: number; pid: string; x: number; y: number; a: number; cos: Cosmetics }
export interface Meeting { by: string; victim: string | null; room: string; start: number; voteAt: number; end: number; voted: string[]; dead: string[]; newDead: string[]; result?: { votes: Record<string, string[]>; out: string | null; tie: boolean } }
export interface Reward { base: number; win: number; tasks: number; kills: number; extra: number; total: number }

export type ToHost =
  | { k: 'hello'; name: string; cos: Cosmetics; uid: string } | { k: 'cos'; name: string; cos: Cosmetics }
  | { k: 'settings'; s: Partial<Settings> } | { k: 'start' } | { k: 'lobby' } | { k: 'kick'; id: string }
  | { k: 'mv'; x: number; y: number; a: number; m: number } | { k: 'kill'; id: string } | { k: 'report'; id: number } | { k: 'button' }
  | { k: 'vent'; id: number } | { k: 'unvent' } | { k: 'poke'; i: number } | { k: 'alt' } | { k: 'smoke' } | { k: 'br'; m: BrAct } | { k: 'task'; id: string; st: string } | { k: 'inspect'; on: boolean }
  | { k: 'sab'; kind: SabKind } | { k: 'door'; room: string } | { k: 'fix'; i: number; on?: boolean } | { k: 'cams'; on: boolean } | { k: 'ride'; seat: number }
  | { k: 'vote'; who: string } | { k: 'chat'; text?: string; act?: Act } | { k: 'emote'; e: number } | { k: 'sig'; to: string; d: any } | { k: 'ping'; n: number } | { k: 'bye' };

export type Snap = { k: 's'; t: number; p: [string, number, number, number, number, number][]; kc: number; b?: [number, number] };
export type FromHost =
  | { k: 'welcome'; id: string; t: number } | { k: 'no'; why: string }
  | { k: 'lobby'; players: LobbyPlayer[]; settings: Settings; phase: Phase }
  | { k: 'begin'; t: number; settings: Settings; role: Role; fakes: string[]; tasks: MyTask[]; x: number; y: number; playAt: number; players: LobbyPlayer[]; ghost?: boolean }
  | Snap | { k: 'br'; ev: BrEvent }
  | { k: 'state'; arena?: ArenaState; phase: Phase; bar: number | null; sab: Sab | null; sabCd: number; doorCd: Record<string, number>; doors: string[]; bodies: Body[]; cams: number; seats: Record<number, string>; end: number; meetings: number; meetAt: number }
  | { k: 'tp'; x: number; y: number } | { k: 'role'; role: Role; fakes: string[] }
  | { k: 'killed'; by: string; x: number; y: number } | { k: 'fx'; e: 'kill' | 'vent' | 'door' | 'turn' | 'convert' | 'pad' | 'poke' | 'goal' | 'smoke'; x: number; y: number; id?: string; f?: string; n?: number }
  | { k: 'mytasks'; tasks: MyTask[] } | { k: 'meet'; m: Meeting } | { k: 'eject'; out: string | null; fake: boolean; tie: boolean; left: number; votes: Record<string, string[]>; until: number }
  | { k: 'chat'; id: string; text: string; ghost: boolean; t: number } | { k: 'typing'; id: string } | { k: 'claim'; id: string; act: Act } | { k: 'emote'; id: string; e: number; at?: number } | { k: 'sig'; from: string; d: any }
  | { k: 'over'; replay?:Replay; win: Role; why: string; roles: Record<string, Role>; reward: Reward; stats: Record<string, { tasks: number; kills: number; hits?:number; broken?:number; storms?:number; place?: number }> } | { k: 'pong'; n: number; t: number } | { k: 'note'; text: string };
export const EMOTES = ['👋', '👍', '👎', '❗', '❓', '😂', '😱', '💤'];
