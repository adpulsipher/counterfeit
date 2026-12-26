import { featured, type Series } from './series';
export type Slot = 'toy' | 'hat' | 'face' | 'finish' | 'key' | 'pal' | 'trail' | 'brk' | 'aura' | 'finisher';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export interface Item { id: string; slot: Slot; name: string; rarity: Rarity; free?: boolean; series?: Series; season?: number; mastery?: boolean; /** Only the toy factory makes it. */ works?: boolean }
export const PRICE: Record<Rarity, number> = { common: 50, uncommon: 110, rare: 220, epic: 400, legendary: 750 };
export const RARITY_COLOR: Record<Rarity, string> = { common: '#b9b3d6', uncommon: '#6fcf97', rare: '#5aa9ff', epic: '#d07bff', legendary: '#ffbf3f' };
export const SLOTS: { id: Slot; name: string; about: string }[] = [
  { id: 'toy', name: 'Toys', about: 'Which toy you are. Five free toys and 38 legendaries to unlock.' },
  { id: 'hat', name: 'Hats', about: 'Sits on top. Easy to spot from above.' },
  { id: 'face', name: 'Faces', about: 'Fits over any toy.' },
  { id: 'finish', name: 'Finishes', about: 'Remakes the coloured parts of your toy.' },
  { id: 'key', name: 'Wind-up keys', about: 'Turns on your back as you walk.' },
  { id: 'pal', name: 'Pals', about: 'A small friend that follows you.' },
  { id: 'trail', name: 'Trails', about: 'What you leave behind you.' },
  { id: 'aura', name: 'Auras', about: 'Animated effects that travel with your toy.' },
  { id: 'finisher', name: 'Finishers', about: 'The scene your opponent sees when you break them.' },
  { id: 'brk', name: 'Break effects', about: 'What spills out when you break.' },
];
const mk = (slot: Slot, rows: string): Item[] => rows.trim().split('\n').map((l) => {
  const [id, name, r, x = ''] = l.split('|').map((s) => s.trim());
  return { id, slot, name, rarity: (r === 'free' ? 'common' : r) as Rarity, free: r === 'free', season: x[0] === 's' ? +x[1] : undefined, mastery: x === 'm' || undefined, works: x === 'w' || undefined };
});
export const ITEMS: Item[] = [
  ...mk('toy', `
captain|Rag-doll captain|free
diver|Deep-sea diver|free
robot|Tin robot|free
fox|Plush fox|free
dragon|Vinyl dragon|free
sol|Solflare Phoenix|legendary
luna|Moonbeam Bunny|legendary
abyss|Abyss Chomper|legendary
ronin|Thunder Ronin|legendary
coral|Reef Axolotl|legendary
pixel|Arcade Ace|legendary
frost|Frost Emperor|legendary
scarab|Sun Scarab|legendary
sprout|Toadstool Scout|legendary
kraken|Captain Kraken|legendary
lucky|Fortune Cat|legendary
volt|Storm Ram|legendary
buzz|Honey Pilot|legendary
cactus|Cactus Kid|legendary`),
  ...Object.entries(featured).map(([id, {name,series}]): Item => ({id, name, series, slot:'toy', rarity:'legendary'})),
  ...mk('hat', `
none|No hat|free
party|Party cone|common
beanie|Bobble hat|common
paper|Paper boat hat|common
bow|Ribbon bow|common
thimble|Thimble|common
flower|Felt daisy|common
propeller|Propeller cap|uncommon
cowboy|Sheriff hat|uncommon
chef|Chef hat|uncommon
acorn|Acorn cap|uncommon
teacup|Upside-down teacup|uncommon
tophat|Top hat|rare
phones|Headphones|rare
viking|Viking helmet|rare
mushroom|Toadstool|rare
horn|Unicorn horn|epic
candle|Birthday cake|epic
fishbowl|Fishbowl|epic
crown|Jewelled crown|legendary
castle|Tiny castle|legendary
antlers|Twinkle antlers|epic|s0
bloom|Blossom crown|epic|s1
sunhat|Straw sunhat|epic|s2
pumpkin|Pumpkin cap|epic|s3
hardhat|Hard hat|uncommon|w
chimney|Smokestack hat|epic|w
goldhat|Golden hard hat|legendary|w`),
  ...mk('face', `
classic|As it came|free
sleepy|Sleepy|common
wink|Wink|common
grin|Joke-shop teeth|common
freckles|Freckles|common
grump|Grump|common
tache|Moustache|uncommon
stitch|Button eye|uncommon
cat|Cat whiskers|uncommon
robot|LED visor|rare
cyclops|One eye|rare
clown|Clown paint|epic
hollow|Hollow|legendary`),
  ...mk('finish', `
plastic|As it came|free
clay|Matte clay|common
dots|Polka dots|common
stripes|Candy stripes|uncommon
wood|Painted wood|uncommon
patch|Patchwork|uncommon
tin|Brushed tin|rare
glitter|Glitter|rare
glow|Glow in the dark|epic
porcelain|Blue porcelain|epic
gold|Solid gold|legendary
galaxy|Galaxy resin|legendary
foil|Collector's foil|epic|m
prism|Master's prism|legendary|m
blueprint|Blueprint|rare|w
copper|Boiler copper|legendary|w`),
  ...mk('key', `
brass|Brass key|free
heart|Heart key|common
star|Star key|common
ring|Ring pull|common
butterfly|Butterfly key|uncommon
gear|Cog key|uncommon
clover|Clover key|rare
bone|Bone key|rare
wings|Wing key|epic
bolt|Lightning key|legendary
flake|Snowflake key|rare|s0
fan|Paper fan key|rare|s1
sun|Sunshine key|rare|s2
leaf|Maple key|rare|s3
wrench|Spanner key|uncommon|w
valve|Valve wheel key|rare|w`),
  ...mk('pal', `
none|No pal|free
marble|Lucky marble|common
snail|Snail|common
duckling|Duckling|uncommon
mouse|Clockwork mouse|uncommon
puppy|Balloon puppy|rare
wisp|Sheet ghost|rare
ufo|Pocket saucer|epic
dragon|Origami dragon|epic
engine|Tiny engine|legendary
snowman|Snowman|legendary|s0
koi|Koi kite|legendary|s1
crab|Beach crab|legendary|s2
hedgehog|Hedgehog|legendary|s3
hopper|Dropper bot|epic|w
forklift|Tiny forklift|legendary|w`),
  ...mk('trail', `
none|No trail|free
dust|Dust puffs|common
prints|Paint prints|common
stars|Paper stars|common
hearts|Hearts|uncommon
notes|Music notes|uncommon
bubbles|Soap bubbles|rare
sparks|Sparks|rare
rainbow|Rainbow|epic
embers|Embers|legendary`),
  ...mk('aura', `
none|No aura|free
swords|Blade ballet|epic
lightning|Thunderstorm|epic
galaxy|Milky Way|legendary
blossoms|Petal tornado|rare
treasure|Sunken gold|epic
glitch|Signal glitch|rare
dragon|Jade spirit|legendary
snow|Snow globe|epic|s0
lanterns|Lantern parade|epic|s1
fireflies|Fireflies|epic|s2
leaves|Autumn swirl|epic|s3
parcels|Conveyor loop|legendary|w`),
  ...mk('finisher', `
none|Key pull|free
magnet|Magnet mayhem|rare
hole|Black hole|legendary
gift|Gift wrapped|epic
hammer|Whack-a-toy|rare
unravel|Unraveled|epic
pixel|Pixelated|epic
magic|Magic trick|legendary`),
  ...mk('brk', `
springs|Springs|free
buttons|Buttons|common
confetti|Confetti|common
feathers|Stuffing|uncommon
marbles|Marbles|uncommon
popcorn|Popcorn|rare
fireworks|Fireworks|epic
butterflies|Butterflies|legendary`),
];
/** Four seasons a year, each with its own toys in the shop. */
export const SEASONS = ['Snow globe season', 'Cherry festival', 'Golden summer', 'Woodland rally'];
export function seasonId(ms = Date.now()) { const d = new Date(ms), m = d.getUTCMonth(); return (d.getUTCFullYear() + +(m === 11)) * 4 + Math.floor(((m + 1) % 12) / 3); }
export const seasonEnd = () => { const d = new Date(), m = d.getUTCMonth(); return Date.UTC(d.getUTCFullYear(), m + 3 - ((m + 1) % 3), 1); };
export const inSeason = (i: Item) => i.season === undefined || i.season === seasonId() % 4;
/** Seasonal items leave the shop with their season. Mastery finishes and factory items are never sold. */
export const forSale = (i: Item) => !i.mastery && !i.works && inSeason(i);
export const itemKey = (slot: Slot, id: string) => slot + ':' + id;
export const ITEM: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [itemKey(i.slot, i.id), i]));

export const COLORS: { name: string; hex: string; alt?: string[] }[] = [
  { name: 'Red', hex: '#e0453a' }, { name: 'Blue', hex: '#3d6fe0' }, { name: 'Green', hex: '#2f9e57' }, { name: 'Yellow', hex: '#f5c93a' },
  { name: 'Pink', hex: '#f284b6' }, { name: 'Orange', hex: '#f08332' }, { name: 'Purple', hex: '#8450cf' }, { name: 'Cyan', hex: '#45cfe0' },
  { name: 'White', hex: '#efeaf5' }, { name: 'Coal', hex: '#3b3a4a', alt: ['black', 'gray', 'grey'] }, { name: 'Brown', hex: '#8a5a3a' }, { name: 'Lime', hex: '#9ddb3c' },
  { name: 'Mint', hex: '#8fe3c0' }, { name: 'Plum', hex: '#7a2d5a', alt: ['maroon'] },
];
import { unpack } from '../factory/design';
import {scars,type Scars} from './scars';
export interface Cosmetics { scars?:Scars; build?:string; color: number; toy: string; hat: string; face: string; finish: string; key: string; pal: string; trail: string; brk: string; aura: string; finisher: string }
export const DEFAULT_COS: Cosmetics = { color: 0, toy: 'captain', hat: 'none', face: 'classic', finish: 'plastic', key: 'brass', pal: 'none', trail: 'none', brk: 'springs', aura: 'none', finisher: 'none' };
export function cleanCos(c: any): Cosmetics {
  const o: any = { ...DEFAULT_COS };
  o.color = Number.isInteger(c?.color) && c.color >= 0 && c.color < COLORS.length ? c.color : 0;
  for (const s of SLOTS) if (typeof c?.[s.id] === 'string' && ITEM[itemKey(s.id, c[s.id])]) o[s.id] = c[s.id];
  o.scars=scars(c?.scars);
  if(o.toy==='robot'&&unpack(c?.build))o.build=c.build;
  return o;
}

