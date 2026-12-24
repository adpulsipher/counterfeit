export const SERIES = ['Ninja', 'Western', 'Pirate', 'Space'] as const;
export type Series = (typeof SERIES)[number];

function toy(series:Series, name:string, colors:[string,string,string], step:number, roll:number, bounce:number, arm:number, lean:number, twist:number, pace:number) {
  return {series,name,colors,gait:{step,roll,bounce,arm,lean,twist,pace}};
}

export const featured = {
  shade: toy('Ninja', 'Shadow Panther', ['#28233f','#8156e9','#43ffe3'], 0.74, 0.05, 0.063, 0.45, 0.25, 0.16, 1.21),
  sakura: toy('Ninja', 'Sakura Crane', ['#fff1da','#fb5888','#852774'], 0.66, 0.1, 0.095, 0.71, 0.14, 0.1, 1.12),
  kappa: toy('Ninja', 'Jade Kappa', ['#70c977','#105a62','#ffce47'], 0.54, 0.15, 0.048, 0.58, 0.16, 0.15, 0.97),
  kitsune: toy('Ninja', 'Ember Kitsune', ['#ff6b25','#b52333','#ffe063'], 0.72, 0.08, 0.11, 0.65, 0.21, 0.09, 1.14),
  oni: toy('Ninja', 'Mist Oni', ['#658bf5','#281e50','#72faff'], 0.66, 0.07, 0.044, 0.8, 0.13, 0.2, 0.92),
  tanuki: toy('Ninja', 'Gale Tanuki', ['#b26843','#274755','#98fdb2'], 0.58, 0.16, 0.081, 0.7, 0.11, 0.13, 1.05),
  bison: toy('Western', 'Sheriff Bison', ['#93431f','#ec4836','#ffce46'], 0.62, 0.12, 0.042, 0.67, 0.06, 0.2, 0.91),
  bandit: toy('Western', 'Bandit Raccoon', ['#87849d','#bd2544','#ffb341'], 0.71, 0.085, 0.065, 0.62, 0.15, 0.09, 1.15),
  belle: toy('Western', 'Prairie Belle', ['#fff0cc','#db3973','#5edccc'], 0.61, 0.1, 0.127, 0.73, 0.06, 0.15, 1.11),
  digger: toy('Western', 'Goldrush Mole', ['#605065','#eda029','#74e6f5'], 0.5, 0.135, 0.052, 0.72, 0.13, 0.17, 1.03),
  boiler: toy('Western', 'Iron Express', ['#20486a','#e64629','#ffd259'], 0.58, 0.053, 0.038, 0.61, 0.05, 0.1, 0.96),
  phantom: toy('Western', 'Ghost Stallion', ['#352747','#724ab7','#48ffdf'], 0.79, 0.067, 0.093, 0.55, 0.14, 0.12, 1.06),
  macaw: toy('Pirate', 'Broadside Macaw', ['#ed3851','#164591','#ffbc25'], 0.7, 0.08, 0.098, 0.64, 0.14, 0.14, 1.12),
  cannon: toy('Pirate', 'Cannonjaw', ['#4a83b5','#19283d','#ff6d2b'], 0.65, 0.139, 0.053, 0.4, 0.17, 0.18, 0.94),
  loot: toy('Pirate', 'Mimic Doubloon', ['#ac4628','#532033','#ffcf36'], 0.52, 0.085, 0.109, 0.55, 0.04, 0.1, 1.14),
  specter: toy('Pirate', 'Dread Captain', ['#dbfce2','#142b3d','#30ffbe'], 0.58, 0.047, 0.083, 0.5, 0.08, 0.2, 0.91),
  pincer: toy('Pirate', 'Claw Corsair', ['#ff583b','#881a3f','#ffbc38'], 0.52, 0.166, 0.044, 0.32, 0.12, 0.149, 1.24),
  tusk: toy('Pirate', 'Admiral Tusk', ['#985641','#142958','#ffc655'], 0.6, 0.12, 0.041, 0.73, 0.031, 0.21, 0.9),
  pulsar: toy('Space', 'Pulsar Panda', ['#eef5ff','#242443','#ff448b'], 0.69, 0.06, 0.115, 0.59, 0.17, 0.12, 1.12),
  orbit: toy('Space', 'Saturn Surfer', ['#ff9743','#a73e76','#fff28a'], 0.64, 0.1, 0.106, 0.65, 0.126, 0.14, 1.05),
  cosmo: toy('Space', 'UFO Scout', ['#a6f254','#392579','#4ffff0'], 0.72, 0.12, 0.134, 0.65, 0.133, 0.117, 1.16),
  eclipse: toy('Space', 'Eclipse Warden', ['#211736','#7846fa','#ffb646'], 0.73, 0.04, 0.052, 0.46, 0.17, 0.186, 0.95),
  rocket: toy('Space', 'Rocket Ranger', ['#edeee3','#ed332b','#49dffb'], 0.61, 0.06, 0.055, 0.49, 0.216, 0.116, 1.23),
  nebula: toy('Space', 'Nebula Jelly', ['#b171ff','#4730ac','#65ffff'], 0.54, 0.115, 0.125, 0.44, 0.05, 0.144, 1.06),
};
export type FeaturedId = keyof typeof featured;
