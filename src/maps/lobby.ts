import { circ, type MapDef } from './types';
const far = { x: 0, y: 0 }, rim = (k: string, deg: number, r = 7.4, s = 1, c?: string, turn = 0) => { const a = (deg * Math.PI) / 180; return { k, x: Math.cos(a) * r, y: Math.sin(a) * r, r: Math.PI * 1.5 - a + turn, s, c }; };
/** Where players wait: a rug ringed with toys. The host keeps everyone inside a radius of 6.4. */
export const LOBBY: MapDef = {
  id: 'lobby' as any, name: 'Lobby', blurb: '', featureName: '', feature: '', ambient: '#3b3560', outside: '#1b1636', key: '#fff0d8',
  rooms: [{ id: 'rug', name: 'Lobby', poly: circ(0, 0, 8.2, 28), floor: 'rug', tint: '#2fa39a', tint2: '#f0b73a', wall: 'blocks' }],
  props: [rim('bear', -90, 7, 1.1), rim('nightlight', -50, 7.2), rim('robot', -20, 7.4), rim('drum', 15, 7.3, 0.9), rim('rocket', 48, 7.4), rim('blockstack', 78, 7.5, 0.8), rim('duck', 104, 7.4), rim('marblejar', 135, 7.4), rim('jack', 168, 7.4), rim('horse', 200, 7.2, 0.9), rim('spool', 226, 7.5, 1, '#d9433b')],
  stations: [], tasks: [], vents: [], cams: [], lamps: [{ x: 0, y: 0, r: 11, c: '#ffc87a', i: 1.15 }, { x: 4.6, y: -5.5, r: 6, c: '#ffe0a0', i: 0.8 }],
  button: far, spawnR: 3, camDesk: far, fix: { lights: far, radio: far, hold: [far, far], purge: [far, far] }, sabNames: { lights: '', radio: '', hold: '', purge: '' },
};
