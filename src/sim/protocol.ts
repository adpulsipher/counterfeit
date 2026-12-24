import type { Cosmetics } from '../data/items';
import type { MapId } from '../maps/types';

export type Phase = 'lobby' | 'intro' | 'play' | 'meeting' | 'eject' | 'end';
export type Role = 'toy' | 'fake';
import { MAP_IDS } from '../maps';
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
}
export const DEFAULTS: Settings = {
  map: 'playroom', mode: 'classic', camera: 'choice', part: 'any', fakes: 1, bots: 6, botSkill: 1,
  speed: 1, toyVision: 1, fakeVision: 1.4, killCd: 30, killRange: 1.9,
  meetings: 1, meetingCd: 15, discuss: 15, vote: 60, anonVotes: false, confirmEject: true,
  taskBar: 'always', visualTasks: true, common: 1, short: 3, long: 1, roundTime: 180, hideTime: 12, voice: 'near',
};
export const RANGES: Partial<Record<keyof Settings, [number, number, number]>> = {
  fakes: [1, 3, 1], bots: [0, 9, 1], botSkill: [0, 2, 1], speed: [0.75, 1.75, 0.25], toyVision: [0.5, 2, 0.25], fakeVision: [0.5, 2.5, 0.25],
  killCd: [10, 60, 5], killRange: [1.4, 2.8, 0.1], meetings: [0, 5, 1], meetingCd: [0, 60, 5], discuss: [0, 60, 5], vote: [15, 180, 15],
  common: [0, 2, 1], short: [0, 6, 1], long: [0, 3, 1], roundTime: [90, 360, 30], hideTime: [5, 30, 1],
};
export function cleanSettings(s: any): Settings {
  const o: any = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const v = s?.[k]; if (v === undefined || typeof v !== typeof DEFAULTS[k]) continue;
    const r = RANGES[k]; o[k] = r ? Math.min(r[1], Math.max(r[0], Number.isFinite(v) ? v : (DEFAULTS[k] as number))) : v;
  }
  if (!MAP_IDS.includes(o.map)) o.map = 'playroom';
  if (!Object.hasOwn(MODES, o.mode)) o.mode = 'classic';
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
  | { a: 'where'; who?: string } | { a: 'loc'; room: string; with?: string } | { a: 'last'; who: string; room: string; with?: string }
  | { a: 'vouch'; who: string; why?: 'inspect' | 'with' | 'task' } | { a: 'sus'; who: string } | { a: 'why'; who?: string }
  /** Somebody in a pile of toys did it, and nobody could tell who. */
  | { a: 'pile'; them: string[]; room?: string }
  | { a: 'skip' } | { a: 'vote'; who: string } | { a: 'deny' } | { a: 'agree' } | { a: 'doubt'; who: string; room?: string } | { a: 'hi' } | { a: 'own' };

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
  | { k: 'vent'; id: number } | { k: 'unvent' } | { k: 'poke'; i: number } | { k: 'alt' } | { k: 'br'; m: BrAct } | { k: 'task'; id: string; st: string } | { k: 'inspect'; on: boolean }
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
  | { k: 'killed'; by: string; x: number; y: number } | { k: 'fx'; e: 'kill' | 'vent' | 'door' | 'turn' | 'convert' | 'pad' | 'poke' | 'goal'; x: number; y: number; id?: string; f?: string; n?: number }
  | { k: 'mytasks'; tasks: MyTask[] } | { k: 'meet'; m: Meeting } | { k: 'eject'; out: string | null; fake: boolean; tie: boolean; left: number; votes: Record<string, string[]>; until: number }
  | { k: 'chat'; id: string; text: string; ghost: boolean; t: number } | { k: 'typing'; id: string } | { k: 'claim'; id: string; act: Act } | { k: 'emote'; id: string; e: number; at?: number } | { k: 'sig'; from: string; d: any }
  | { k: 'over'; replay?:Replay; win: Role; why: string; roles: Record<string, Role>; reward: Reward; stats: Record<string, { tasks: number; kills: number; place?: number }> } | { k: 'pong'; n: number; t: number } | { k: 'note'; text: string };
export const EMOTES = ['👋', '👍', '👎', '❗', '❓', '😂', '😱', '💤'];
