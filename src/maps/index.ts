import { fields,field } from './fields';
import { destinations, expansion } from './expansion';
import { playroom } from './playroom';
import { workshop } from './workshop';
import { attic } from './attic';
import type { MapDef, MapId } from './types';
export const MAPS: Record<MapId, MapDef> = { playroom, workshop, attic, ...Object.fromEntries(fields.map(id=>[id,field(id)])), ...Object.fromEntries(destinations.map(id=>[id,expansion(id)])) } as Record<MapId,MapDef>;
/** The maps every mode can use. */
export const MAP_IDS: MapId[] = ['playroom', 'workshop', 'attic', ...destinations];
/** The big open maps that only Toy Royale can use. Each one needs `royale` in its definition. */
export const ROYALE_IDS: MapId[] = [...fields];
/** What the host can pick for a mode. */
export const mapsFor = (mode: string): MapId[] => (mode === 'royale' ? [...ROYALE_IDS, ...MAP_IDS] : MAP_IDS);
