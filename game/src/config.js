// Tideglass Tactics — data: terrain, unit classes, abilities and the three campaign maps.
// Every name, class and map here is original to this game.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 60;
export const BOARD_X = 200;
export const BOARD_Y = 112;

// Terrain keyed by the single letters used in the map strings below.
// move = movement points to enter, cover = hit-chance penalty for a defender standing there,
// rangeBonus/dmgBonus apply to a ranged attacker standing there, blocksSight stops line of sight.
export const TERRAIN = {
  '.': { name: 'Glassgrass', move: 1, cover: 0, color: '#3f7d4e', color2: '#356b42' },
  ',': { name: 'Pale Meadow', move: 1, cover: 0, color: '#7fa653', color2: '#6f9447' },
  'f': { name: 'Lanternwood', move: 2, cover: 25, color: '#2c5d3a', color2: '#244e30' },
  'h': { name: 'Tideglass Hill', move: 2, cover: 10, rangeBonus: 1, dmgBonus: 2, color: '#9a7b4f', color2: '#876a42' },
  'w': { name: 'Mirrorwater', move: 99, cover: 0, color: '#2e6f8e', color2: '#265f7a' },
  '#': { name: 'Sunken Ruin', move: 99, cover: 0, blocksSight: true, color: '#5b5f6e', color2: '#4a4e5c' },
  's': { name: 'Shrine of Tides', move: 1, cover: 10, heal: 4, color: '#c9b458', color2: '#b39f47' },
  'b': { name: 'Plank Bridge', move: 1, cover: 0, color: '#8a6844', color2: '#775736' },
};

// Abilities: kind attack/heal/aoe/line/push; range is [min,max] in Manhattan tiles.
export const ABILITIES = {
  slash:    { name: 'Tideglass Slash', icon: '⚔', kind: 'attack', range: [1, 1], power: 9,  hit: 95, desc: 'A reliable cut. 9 damage.' },
  shieldbash:{ name: 'Shield Bash',    icon: '⛨', kind: 'push',   range: [1, 1], power: 5,  hit: 90, desc: '5 damage and shoves the foe 1 tile. Shove into a wall or water for +4.' },
  guard:    { name: 'Bulwark Stance', icon: '⬢', kind: 'guard',  range: [0, 0], power: 0,  hit: 100, desc: 'Take half damage until your next turn.' },
  longbow:  { name: 'Longbow Shot',   icon: '➶', kind: 'attack', range: [2, 4], power: 8,  hit: 90, desc: 'Range 2–4. Hills add +1 range and +2 damage.' },
  volley:   { name: 'Pinning Volley', icon: '✦', kind: 'attack', range: [2, 4], power: 5,  hit: 85, status: 'pinned', desc: '5 damage and Pins: the foe loses 2 movement next turn.' },
  fireball: { name: 'Cinder Bloom',   icon: '✺', kind: 'aoe',    range: [2, 4], power: 7,  hit: 100, radius: 1, desc: 'Explodes in a plus shape. 7 damage to everyone caught — friend or foe.' },
  spark:    { name: 'Ember Dart',     icon: '◆', kind: 'attack', range: [1, 3], power: 6,  hit: 95, desc: 'A quick dart of cinders. 6 damage, range 1–3.' },
  mend:     { name: 'Tide Mend',      icon: '✚', kind: 'heal',   range: [1, 3], power: 11, hit: 100, desc: 'Restore 11 HP to an ally at range 1–3.' },
  surge:    { name: 'Surge Blessing', icon: '≈', kind: 'buff',   range: [1, 3], power: 0,  hit: 100, status: 'surged', desc: 'An ally gains +3 movement and +3 damage next turn.' },
  lance:    { name: 'Sky Lance',      icon: '†', kind: 'line',   range: [1, 3], power: 8,  hit: 90, desc: 'Pierces in a straight line up to 3 tiles, hitting every foe in it.' },
  dive:     { name: 'Gale Dive',      icon: '≋', kind: 'attack', range: [1, 2], power: 7,  hit: 95, desc: 'Strike from above at range 1–2. Ignores forest cover.' },
  claw:     { name: 'Rust Claw',      icon: '☠', kind: 'attack', range: [1, 1], power: 7,  hit: 90, desc: 'A corroded claw.' },
  spit:     { name: 'Bilge Spit',     icon: '☣', kind: 'attack', range: [2, 3], power: 6,  hit: 85, status: 'poison', desc: 'Poisons: 3 damage at the start of the victim’s turns.' },
  slam:     { name: 'Forge Slam',     icon: '⬣', kind: 'aoe',    range: [1, 1], power: 8,  hit: 100, radius: 1, desc: 'Slams the ground: 8 damage in a plus around the target tile.' },
  rend:     { name: 'Wraith Rend',    icon: '☾', kind: 'attack', range: [1, 1], power: 9,  hit: 92, desc: 'A cold, tearing strike.' },
  bellows:  { name: 'Bellows Blast',  icon: '♨', kind: 'aoe',    range: [2, 4], power: 9,  hit: 100, radius: 1, desc: 'A furnace breath that blooms in a plus shape.' },
};

export const CLASSES = {
  vanguard: { name: 'Vanguard', title: 'Mira the Bulwark', side: 'player', hp: 34, move: 4, speed: 6, armor: 2,
    color: '#3f8fe0', dark: '#2563a8', shape: 'shield', abilities: ['slash', 'shieldbash', 'guard'],
    blurb: 'Front line. Shoves foes into rivers and ruins.' },
  ranger: { name: 'Ranger', title: 'Fen the Far-Eyed', side: 'player', hp: 24, move: 5, speed: 9, armor: 0,
    color: '#58b368', dark: '#3a7d47', shape: 'bow', abilities: ['longbow', 'volley'],
    blurb: 'Longbow from the hills. Pins chargers in place.' },
  sage: { name: 'Pyre Sage', title: 'Odile Cinderhand', side: 'player', hp: 22, move: 4, speed: 7, armor: 0,
    color: '#e07b39', dark: '#a8541f', shape: 'hood', abilities: ['fireball', 'spark'],
    blurb: 'Cinder Bloom melts clustered rust — mind your friends.' },
  medic: { name: 'Tide Medic', title: 'Sable of the Shrine', side: 'player', hp: 25, move: 5, speed: 8, armor: 1,
    color: '#e8e3d5', dark: '#b8b09a', shape: 'cross', abilities: ['mend', 'surge', 'spark'],
    blurb: 'Mends wounds and lends the tide’s speed.' },
  lancer: { name: 'Sky Lancer', title: 'Ivo Gale-Rider', side: 'player', hp: 27, move: 6, speed: 10, armor: 1,
    color: '#9b6fe0', dark: '#6d46ad', shape: 'lance', abilities: ['lance', 'dive'],
    blurb: 'Fastest on the field. Pierces whole ranks.' },
  husk: { name: 'Rust Husk', title: 'Rust Husk', side: 'enemy', hp: 20, move: 4, speed: 5, armor: 1,
    color: '#b0503c', dark: '#7e3527', shape: 'husk', abilities: ['claw'],
    blurb: 'A drowned suit of armour that still walks.' },
  spitter: { name: 'Bilge Spitter', title: 'Bilge Spitter', side: 'enemy', hp: 17, move: 4, speed: 7, armor: 0,
    color: '#7d9b3a', dark: '#576d27', shape: 'spitter', abilities: ['spit', 'claw'],
    blurb: 'Lobs poison over the front line.' },
  brute: { name: 'Forge Brute', title: 'Forge Brute', side: 'enemy', hp: 36, move: 3, speed: 3, armor: 3,
    color: '#8a4a2b', dark: '#5f3018', shape: 'brute', abilities: ['slam', 'claw'],
    blurb: 'Slow, armoured, and the ground shakes when it swings.' },
  wraith: { name: 'Salt Wraith', title: 'Salt Wraith', side: 'enemy', hp: 19, move: 6, speed: 11, armor: 0,
    color: '#cfd8dc', dark: '#8fa3ab', shape: 'wraith', abilities: ['rend'],
    blurb: 'First to move, and it hunts your softest unit.' },
  forgeheart: { name: 'The Forgeheart', title: 'The Forgeheart', side: 'enemy', hp: 52, move: 3, speed: 4, armor: 2, boss: true,
    color: '#d84315', dark: '#8f2a0c', shape: 'boss', abilities: ['bellows', 'slam'],
    blurb: 'The furnace that drowned the valley. End it.' },
};

// Three hand-made maps. Each ends: rout every enemy to win the map; lose every hero and the tide wins.
export const MAPS = [
  {
    name: 'Mission 1 — The Drowned Ford',
    objective: 'Rout the rust patrol. Hold the bridge and the hill.',
    rows: [
      '....ff....h.',
      '..f....ww...',
      '.....f.ww.h.',
      '.h....bb....',
      '...f..bb..f.',
      '..s...ww....',
      '....f.ww..h.',
      '.f.....ww...',
      '....h..ff...',
    ],
    player: [ ['vanguard', 1, 4], ['ranger', 0, 2], ['sage', 0, 6], ['medic', 1, 7], ['lancer', 2, 4] ],
    enemy: [ ['husk', 9, 3], ['husk', 10, 5], ['spitter', 11, 2], ['husk', 9, 6], ['wraith', 11, 7] ],
  },
  {
    name: 'Mission 2 — Lanternwood Ruins',
    objective: 'The ruins block sight. Ambush from the trees; beware the Brute.',
    rows: [
      '.ff...##..f.',
      '.f..h.##....',
      '...ff....hh.',
      '..##..ff....',
      '..##.s..f.#.',
      '....ff....#.',
      '.h....##.ff.',
      '...f..##....',
      '.ff....h..f.',
    ],
    player: [ ['vanguard', 2, 4], ['ranger', 0, 1], ['sage', 1, 7], ['medic', 0, 5], ['lancer', 3, 6] ],
    enemy: [ ['husk', 8, 2], ['spitter', 10, 1], ['brute', 9, 5], ['husk', 7, 7], ['wraith', 11, 4], ['spitter', 9, 8] ],
  },
  {
    name: 'Mission 3 — Heart of the Forge',
    objective: 'Destroy The Forgeheart and its court. The shrine is your lifeline.',
    rows: [
      '..h..ww...h.',
      '.ff..ww..ff.',
      '....#bb#....',
      '.f..#..#..f.',
      '....s..s....',
      '.f..#..#..f.',
      '....#bb#....',
      '.ff..ww..ff.',
      '..h..ww...h.',
    ],
    player: [ ['vanguard', 1, 4], ['ranger', 0, 2], ['sage', 0, 6], ['medic', 2, 7], ['lancer', 2, 1] ],
    enemy: [ ['forgeheart', 10, 4], ['brute', 9, 2], ['spitter', 11, 1], ['spitter', 11, 7], ['wraith', 8, 6], ['husk', 8, 3], ['husk', 9, 6] ],
  },
];
