/** Collision footprints, shared by the simulation and the renderer. r = circle, w/d = box. `tall` blocks sight. */
export interface Foot { r?: number; w?: number; d?: number; tall?: boolean; none?: boolean }
export const FOOT: Record<string, Foot> = {
  ...Object.fromEntries('tent sandfort ducky bloom basket carrot kennel pots pinwheel lantern icefort chalet engine frosty bell village sled starfir cablecar beacon boxfort taperoll crayons giantbot mail milk boat tumble fries paper plane joystick'.split(' ').map(k=>['br_'+k,{r:2,tall:true}])),
  br_pine:{r:1,tall:true}, br_shrub:{r:1,tall:true}, br_stacked:{r:1,tall:true},
  br_drift:{r:1},br_pebble:{r:1},br_parcel:{r:1},
  // play things
  bear: { r: 1.0 }, ball: { r: 0.8 }, drum: { r: 0.9 }, tower: { r: 1.15, tall: true }, rocket: { r: 0.8 },
  xylophone: { w: 2.4, d: 1.1 }, top: { r: 0.6 }, jack: { w: 1.1, d: 1.1 }, blockstack: { w: 1.5, d: 1.5 },
  crayon: { w: 2.2, d: 0.4 }, book: { w: 1.6, d: 1.2 }, bookpile: { w: 1.5, d: 1.2 }, spool: { r: 0.6 }, scissors: { none: true },
  paintpot: { r: 0.55 }, glue: { r: 0.5 }, marblejar: { r: 0.7 }, duck: { r: 0.7 }, robot: { w: 1.1, d: 0.9 },
  nightlight: { r: 0.8 }, flashlight: { w: 2.0, d: 0.7 }, battery: { r: 0.45 }, crate: { w: 1.4, d: 1.4 }, sock: { w: 1.6, d: 0.8 },
  bed: { w: 1.7, d: 2.8 }, table: { r: 1.1 }, sofa: { w: 2.6, d: 1.1 }, dresser: { w: 1.9, d: 0.9, tall: true }, bath: { w: 2.2, d: 1.2 },
  musicbox: { r: 1.25 }, signal: { r: 0.3 }, boat: { w: 2.2, d: 1.0 }, horse: { w: 2.0, d: 0.9 }, puzzle: { none: true }, dominoes: { none: true },
  // workshop
  bench: { w: 3.0, d: 1.2 }, toolbox: { w: 1.6, d: 0.8 }, gearpile: { r: 1.0 }, clock: { w: 1.3, d: 0.9, tall: true }, kiln: { r: 1.9, tall: true },
  shelf: { w: 2.8, d: 0.8, tall: true }, planks: { w: 2.6, d: 1.0 }, spring: { r: 0.6 }, headrack: { w: 2.6, d: 0.8 }, press: { w: 1.6, d: 1.4, tall: true },
  parcel: { w: 1.2, d: 1.0 }, saw: { w: 2.0, d: 1.2 }, desk: { w: 2.2, d: 1.1 }, stool: { r: 0.4 }, barrel: { r: 0.7 },
  // attic
  trunk: { w: 2.0, d: 1.2 }, trunktall: { w: 2.2, d: 1.3, tall: true }, mirror: { w: 1.7, d: 0.5, tall: true }, arcade: { w: 1.4, d: 1.3, tall: true },
  gramophone: { r: 0.75 }, birdcage: { r: 0.9 }, suitcase: { w: 1.5, d: 0.6 }, candle: { r: 0.35 }, king: { r: 0.6 }, knight: { r: 0.6 },
  globe: { r: 0.75 }, hatbox: { r: 0.65 }, wardrobe: { w: 2.6, d: 1.2, tall: true }, chair: { w: 1.1, d: 1.1 }, tv: { w: 1.7, d: 1.1 },
  chimney: { r: 1.8, tall: true }, dressform: { r: 0.6 }, telescope: { r: 0.6 }, umbrella: { none: true },
  // stations
  st_marble: { w: 1.7, d: 0.8 }, st_wind: { r: 0.6 }, st_music: { w: 1.4, d: 0.9 }, st_sew: { r: 0.75 }, st_shadow: { w: 1.6, d: 0.7 },
  st_paint: { w: 1.6, d: 0.9 }, st_sticker: { w: 1.4, d: 0.8 }, st_domino: { w: 1.6, d: 0.9 }, st_magnet: { w: 1.5, d: 1.3 }, st_kaleido: { r: 0.6 },
  st_eye: { r: 0.9 }, st_gears: { w: 1.6, d: 0.6 }, st_stuff: { r: 0.7 }, st_slot: { w: 2.0, d: 1.2 }, st_mobile: { r: 0.5 },
  st_inspect: { none: true }, st_pickup: { w: 1.2, d: 1.0 }, st_deliver: { w: 1.2, d: 0.9 },
  fuse: { w: 1.4, d: 0.5 }, radio: { w: 1.4, d: 0.7 }, plate: { r: 0.45 }, valve: { r: 0.5 }, camdesk: { w: 2.2, d: 1.0 },
  // set pieces of the later maps
  cannon: { w: 2.2, d: 1.3 }, treasure: { r: 1.0 }, helm: { w: 1.3, d: 0.7 }, anchor: { r: 0.7 }, stove: { w: 1.6, d: 1.0 }, cage: { w: 2.0, d: 0.6, tall: true },
  pod: { r: 0.72, tall: true }, planter: { w: 1.9, d: 0.8 }, dish: { r: 0.8 }, solar: { w: 2.0, d: 0.9 },
  nest: { r: 0.95 }, palm: { r: 0.32 }, fossil: { w: 2.4, d: 1.2 }, boulder: { r: 1.0, tall: true }, fern: { r: 0.55 },
  firetruck: { w: 2.1, d: 1.1, tall: true }, hydrant: { r: 0.32 }, tree: { r: 0.4 }, pump: { w: 0.8, d: 0.7 }, taxi: { w: 1.9, d: 1.0 },
  piano: { w: 2.0, d: 1.5 }, portrait: { w: 1.3, d: 0.5, tall: true }, cradle: { w: 1.2, d: 0.95 }, plant: { r: 0.5 },
  lolly: { r: 0.4 }, cake: { r: 0.98 }, oven: { w: 1.8, d: 1.2, tall: true }, sacks: { w: 1.7, d: 1.0 }, canes: { r: 0.5 }, icebox: { w: 1.5, d: 1.0, tall: true },
  lifechair: { w: 1.1, d: 1.0 }, lockers: { w: 2.0, d: 0.65, tall: true }, shower: { r: 0.45 }, coral: { r: 0.75 },
  pinball: { w: 1.1, d: 1.9 }, claw: { w: 1.3, d: 1.2, tall: true }, racer: { w: 1.0, d: 1.6 }, prizes: { w: 2.3, d: 0.9, tall: true }, cubes: { w: 2.0, d: 0.45 },
  freezer: { w: 2.1, d: 1.0 }, till: { w: 1.8, d: 0.8 }, fruit: { w: 1.95, d: 1.1, tall: true }, cereal: { w: 1.7, d: 0.6, tall: true }, bread: { w: 1.8, d: 0.9 }, hidebox: { none: true },
  cactus: { r: 0.45 }, hay: { w: 1.4, d: 0.9 }, safe: { w: 1.2, d: 1.0 }, wagon: { w: 1.8, d: 1.2, tall: true }, minecart: { w: 1.3, d: 1.0 }, mailbox: { r: 0.35 }, poster: { w: 1.3, d: 0.4 },
};
