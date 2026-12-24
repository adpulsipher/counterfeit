import { destinations, expansion } from './expansion';
import { playroom } from './playroom';
import { workshop } from './workshop';
import { attic } from './attic';
import type { MapDef, MapId } from './types';
export const MAPS: Record<MapId, MapDef> = { playroom, workshop, attic, ...Object.fromEntries(destinations.map(id=>[id,expansion(id)])) } as Record<MapId,MapDef>;
export const MAP_IDS: MapId[] = ['playroom', 'workshop', 'attic', ...destinations];
