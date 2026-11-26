import type { HoleDef } from './types';

// All holes live in a 400 x 720 portrait world. Tee near the bottom, cup up top.

const meadow: HoleDef = {
  name: 'Sunny Meadow',
  theme: 'meadow',
  par: 2,
  tip: 'Drag back anywhere, aim, and let go to putt!',
  tee: [150, 630],
  cup: [262, 140],
  outer: [
    [80, 690], [220, 690], [220, 430], [330, 320], [330, 70], [170, 70], [170, 320], [80, 410],
  ],
  bumpers: [
    { p: [215, 230], r: 13, style: 'flower', color: '#ff6fb5', kick: 120 },
    { p: [290, 270], r: 13, style: 'flower', color: '#ffd23f', kick: 120 },
  ],
  zones: [{ type: 'slope', shape: { rect: [80, 470, 140, 80] }, dir: [0, 1], strength: 140 }],
  decor: [
    { k: 'tree', x: 40, y: 120, s: 1.3 }, { k: 'tree', x: 110, y: 230, s: 1 }, { k: 'tree', x: 370, y: 450, s: 1.2 },
    { k: 'tree', x: 300, y: 600, s: 1.4 }, { k: 'bush', x: 40, y: 470 }, { k: 'bush', x: 260, y: 520 },
    { k: 'flowers', x: 50, y: 600 }, { k: 'flowers', x: 360, y: 200 }, { k: 'flowers', x: 120, y: 30 },
    { k: 'flowers', x: 290, y: 400 }, { k: 'bench', x: 340, y: 690 }, { k: 'butterfly', x: 120, y: 380 },
    { k: 'butterfly', x: 360, y: 100 }, { k: 'sun', x: 370, y: 30 }, { k: 'mushroom', x: 250, y: 650 },
    { k: 'rock', x: 30, y: 300 },
  ],
};

const windmill: HoleDef = {
  name: 'Windmill Wonderland',
  theme: 'windmill',
  par: 3,
  tip: 'Time your shot through the windmill… or sneak around the sides!',
  tee: [200, 650],
  cup: [200, 120],
  outer: [[50, 700], [350, 700], [350, 50], [50, 50]],
  islands: [
    { pts: [[120, 300], [180, 300], [180, 390], [120, 390]], style: 'hidden' },
    { pts: [[220, 300], [280, 300], [280, 390], [220, 390]], style: 'hidden' },
  ],
  bumpers: [
    { p: [85, 340], r: 12, style: 'mushroom', color: '#e94f37', kick: 80 },
    { p: [315, 340], r: 12, style: 'mushroom', color: '#e94f37', kick: 80 },
  ],
  zones: [
    { type: 'sand', shape: { circle: [85, 220, 38] } },
    { type: 'sand', shape: { circle: [315, 220, 38] } },
    { type: 'slope', shape: { rect: [50, 420, 300, 40] }, dir: [0, -1], strength: 60 },
  ],
  obstacles: [
    { type: 'windmill', hub: [200, 318], door: [[180, 390], [220, 390]], body: [116, 270, 168, 124], speed: 1.5, bladeLen: 120 },
  ],
  decor: [
    { k: 'tulips', x: 25, y: 200 }, { k: 'tulips', x: 375, y: 260 }, { k: 'tulips', x: 25, y: 520 },
    { k: 'tulips', x: 375, y: 600 }, { k: 'fence', x: 200, y: 712 }, { k: 'cloud', x: 80, y: 18 },
    { k: 'cloud', x: 310, y: 26 }, { k: 'haybale', x: 375, y: 430 }, { k: 'haybale', x: 25, y: 380 },
    { k: 'cow', x: 360, y: 690, s: 0.8 },
  ],
};

const pirate: HoleDef = {
  name: 'Pirate Cove',
  theme: 'pirate',
  par: 3,
  tip: 'Cross the bridge, dodge the ship. Splash = +1 stroke, matey!',
  tee: [200, 640],
  cup: [285, 120],
  outer: [[50, 690], [350, 690], [350, 60], [50, 60]],
  zones: [
    { type: 'water', shape: { rect: [50, 380, 300, 80] } },
    { type: 'bridge', shape: { rect: [178, 376, 44, 88] } },
    { type: 'bridge', shape: { rect: [56, 376, 54, 88] } },
    { type: 'sand', shape: { circle: [140, 150, 52] } },
    { type: 'sand', shape: { circle: [300, 560, 40] } },
    { type: 'water', shape: { circle: [330, 210, 34] } },
  ],
  obstacles: [
    { type: 'mover', size: [100, 40], from: [110, 270], to: [290, 270], period: 4.2, style: 'ship' },
  ],
  bumpers: [{ p: [90, 560], r: 14, style: 'barrel', color: '#9c6b3c' }],
  decor: [
    { k: 'palm', x: 30, y: 120, s: 1.2 }, { k: 'palm', x: 375, y: 330 }, { k: 'palm', x: 25, y: 560, s: 1.1 },
    { k: 'chest', x: 370, y: 640 }, { k: 'skullflag', x: 375, y: 80 }, { k: 'rock', x: 25, y: 400 },
    { k: 'rock', x: 380, y: 470 }, { k: 'parrot', x: 30, y: 300 }, { k: 'anchor', x: 200, y: 705 },
  ],
};

const candy: HoleDef = {
  name: 'Candy Kingdom',
  theme: 'candy',
  par: 3,
  tip: 'Gumdrops are SUPER bouncy. The frosting is slippery!',
  tee: [100, 650],
  cup: [300, 115],
  outer: [[50, 700], [350, 700], [350, 60], [50, 60]],
  walls: [
    { a: [50, 520], b: [250, 520], style: 'licorice' },
    { a: [150, 320], b: [350, 320], style: 'licorice' },
  ],
  bumpers: [
    { p: [300, 600], r: 15, style: 'gumdrop', color: '#ff4f9a', kick: 260 },
    { p: [210, 430], r: 15, style: 'gumdrop', color: '#5ad1ff', kick: 260 },
    { p: [110, 410], r: 15, style: 'gumdrop', color: '#ffd23f', kick: 260 },
    { p: [300, 420], r: 13, style: 'gumdrop', color: '#7ee081', kick: 260 },
    { p: [200, 200], r: 15, style: 'gumdrop', color: '#b88cff', kick: 260 },
    { p: [110, 150], r: 13, style: 'gumdrop', color: '#ff8c42', kick: 260 },
  ],
  zones: [
    { type: 'ice', shape: { rect: [60, 340, 280, 160] } },
    { type: 'ice', shape: { circle: [300, 115, 46] } },
  ],
  decor: [
    { k: 'lollipop', x: 25, y: 120, c: '#ff4f9a' }, { k: 'lollipop', x: 375, y: 500, c: '#5ad1ff' },
    { k: 'candycane', x: 25, y: 440 }, { k: 'candycane', x: 378, y: 230 }, { k: 'cupcake', x: 375, y: 660 },
    { k: 'cupcake', x: 25, y: 620 }, { k: 'donut', x: 200, y: 28 }, { k: 'lollipop', x: 375, y: 40, c: '#ffd23f' },
    { k: 'sprinkles', x: 0, y: 0 },
  ],
};

const haunted: HoleDef = {
  name: 'Haunted Graveyard',
  theme: 'haunted',
  par: 3,
  tip: 'No path to the cup… only ghost portals. Choose wisely. Boo!',
  tee: [200, 640],
  cup: [200, 130],
  outer: [[50, 690], [350, 690], [350, 410], [50, 410]],
  zones: [{ type: 'mud', shape: { circle: [200, 470, 30] } }],
  obstacles: [
    { type: 'portal', a: [105, 460], b: [300, 300], color: '#7dffb2' },
    { type: 'portal', a: [295, 460], b: [85, 90], color: '#c77dff' },
    { type: 'mover', size: [56, 30], from: [90, 545], to: [310, 545], period: 3.4, style: 'tomb' },
  ],
  decor: [
    { k: 'moon', x: 350, y: 380 }, { k: 'deadtree', x: 25, y: 520, s: 1.2 }, { k: 'deadtree', x: 375, y: 600 },
    { k: 'tombstone', x: 25, y: 660 }, { k: 'tombstone', x: 375, y: 700 }, { k: 'pumpkin', x: 30, y: 400 },
    { k: 'pumpkin', x: 370, y: 455 }, { k: 'ghost', x: 200, y: 370 }, { k: 'bat', x: 120, y: 30 },
    { k: 'bat', x: 280, y: 44 }, { k: 'fence', x: 200, y: 712 },
  ],
};
// Upper chamber of the graveyard: a second enclosed area reachable only by portal.
haunted.extraAreas = [
  {
    outer: [[50, 340], [350, 340], [350, 60], [50, 60]],
  },
];
haunted.bumpers = [
  { p: [120, 230], r: 14, style: 'tomb', color: '#8f8fa3' },
  { p: [295, 185], r: 14, style: 'tomb', color: '#8f8fa3' },
  { p: [200, 270], r: 12, style: 'pumpkin', color: '#ff8c1a', kick: 90 },
];

const volcano: HoleDef = {
  name: 'Volcano Rush',
  theme: 'volcano',
  par: 4,
  tip: 'Ride the boost pads, avoid the lava, and watch for boulders!',
  tee: [95, 640],
  cup: [290, 120],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 470], [250, 470], [250, 510], [40, 510]], style: 'rock' },
    { pts: [[150, 250], [360, 250], [360, 290], [150, 290]], style: 'rock' },
  ],
  zones: [
    { type: 'lava', shape: { rect: [40, 660, 320, 40] } },
    { type: 'boost', shape: { rect: [160, 585, 60, 36] }, dir: [1, 0], strength: 1800 },
    { type: 'lava', shape: { circle: [205, 380, 42] } },
    { type: 'boost', shape: { rect: [250, 300, 36, 60] }, dir: [-1, 0.0], strength: 1400 },
    { type: 'lava', shape: { rect: [40, 40, 320, 28] } },
    { type: 'boost', shape: { rect: [60, 130, 44, 50] }, dir: [1, -0.15], strength: 1200 },
    { type: 'sand', shape: { circle: [200, 160, 30] } },
  ],
  obstacles: [{ type: 'boulder', r: 18, from: [200, 95], to: [200, 225], period: 3.0 }],
  decor: [
    { k: 'volcano', x: 380, y: 400, s: 1.1 }, { k: 'rocks', x: 20, y: 340 }, { k: 'rocks', x: 380, y: 610 },
    { k: 'embers', x: 0, y: 0 }, { k: 'skull', x: 20, y: 170 }, { k: 'crystal', x: 20, y: 580, c: '#ff5e3a' },
    { k: 'crystal', x: 385, y: 150, c: '#ffb13a' }, { k: 'bones', x: 200, y: 712 },
  ],
};

const space: HoleDef = {
  name: 'Space Station',
  theme: 'space',
  par: 3,
  tip: 'Low friction! Slingshot around the black hole and slip through the airlock.',
  tee: [200, 650],
  cup: [200, 100],
  friction: 150,
  outer: [
    [130, 700], [270, 700], [350, 620], [350, 140], [280, 50], [120, 50], [50, 140], [50, 620],
  ],
  islands: [
    { pts: [[50, 210], [168, 210], [168, 232], [50, 232]], style: 'metal' },
    { pts: [[232, 210], [350, 210], [350, 232], [232, 232]], style: 'metal' },
  ],
  bumpers: [
    { p: [95, 470], r: 15, style: 'asteroid', color: '#9a8c7a', kick: 60 },
    { p: [310, 330], r: 13, style: 'asteroid', color: '#9a8c7a', kick: 60 },
  ],
  zones: [{ type: 'ice', shape: { rect: [60, 560, 280, 30] } }],
  obstacles: [
    { type: 'blackhole', c: [200, 400], R: 120, core: 15, strength: 520 },
    { type: 'jaws', a: [168, 221], b: [232, 221], period: 2.8, style: 'airlock' },
    { type: 'orbiter', c: [200, 400], orbit: 72, r: 9, speed: 1.4 },
  ],
  decor: [
    { k: 'stars', x: 0, y: 0 }, { k: 'planet', x: 30, y: 60, s: 1.1, c: '#ff8c42' }, { k: 'planet', x: 375, y: 520, c: '#5ad1ff' },
    { k: 'rocket', x: 25, y: 690 }, { k: 'satellite', x: 375, y: 60 }, { k: 'ufo', x: 30, y: 380 },
  ],
};

const jungle: HoleDef = {
  name: 'Dino Jungle',
  theme: 'jungle',
  par: 4,
  tip: 'The river current drags you to the falls. Then feed the dino… carefully.',
  tee: [80, 650],
  cup: [200, 105],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 190], [172, 190], [172, 252], [40, 252]], style: 'hedge' },
    { pts: [[228, 190], [360, 190], [360, 252], [228, 252]], style: 'hedge' },
  ],
  zones: [
    { type: 'conveyor', shape: { rect: [40, 400, 270, 64] }, dir: [1, 0], strength: 170 },
    { type: 'water', shape: { rect: [310, 400, 50, 64] } },
    { type: 'mud', shape: { circle: [250, 580, 40] } },
    { type: 'mud', shape: { circle: [110, 320, 36] } },
    { type: 'mud', shape: { circle: [300, 120, 30] } },
  ],
  bumpers: [
    { p: [290, 310], r: 14, style: 'egg', color: '#f3e9c6', kick: 60 },
    { p: [160, 560], r: 12, style: 'rock', color: '#7d7a6a' },
  ],
  obstacles: [{ type: 'jaws', a: [172, 236], b: [228, 236], period: 2.2, style: 'dino' }],
  decor: [
    { k: 'dinohead', x: 200, y: 221 }, { k: 'fern', x: 20, y: 120, s: 1.2 }, { k: 'fern', x: 380, y: 160 },
    { k: 'fern', x: 20, y: 520 }, { k: 'fern', x: 380, y: 640, s: 1.2 }, { k: 'waterfall', x: 360, y: 432 },
    { k: 'bones', x: 300, y: 30 }, { k: 'palm', x: 380, y: 330 }, { k: 'volcano', x: 30, y: 30, s: 0.6 },
    { k: 'footprint', x: 300, y: 650 }, { k: 'canopy', x: 0, y: 0, over: true },
  ],
};

const carnival: HoleDef = {
  name: 'Clown Carnival',
  theme: 'carnival',
  par: 4,
  tip: 'The grand finale! Through the spinner, into the clown\'s mouth. Avoid his ears… heh heh.',
  tee: [200, 660],
  cup: [200, 110],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 196], [176, 196], [176, 290], [40, 290]], style: 'stripe' },
    { pts: [[224, 196], [360, 196], [360, 290], [224, 290]], style: 'stripe' },
  ],
  bumpers: [
    { p: [110, 400], r: 14, style: 'ball', color: '#ff3b3b', kick: 200 },
    { p: [290, 400], r: 14, style: 'ball', color: '#3b8cff', kick: 200 },
  ],
  zones: [
    { type: 'boost', shape: { rect: [182, 312, 36, 40] }, dir: [0, -1], strength: 900 },
      ],
  obstacles: [
    { type: 'spinner', c: [200, 520], len: 78, arms: 2, speed: 1.6, style: 'clown' },
    { type: 'mover', size: [24, 16], from: [186, 262], to: [214, 262], period: 1.8, style: 'tongue' },
    { type: 'portal', a: [72, 322], b: [320, 640], color: '#ff5ec4' },
    { type: 'portal', a: [328, 322], b: [80, 640], color: '#5effe1' },
  ],
  decor: [
    { k: 'clownface', x: 200, y: 243 }, { k: 'tent', x: 380, y: 520 }, { k: 'tent', x: 20, y: 470 },
    { k: 'balloon', x: 30, y: 120, c: '#ff3b3b' }, { k: 'balloon', x: 370, y: 90, c: '#3bd4ff' },
    { k: 'balloon', x: 375, y: 340, c: '#ffd23f' }, { k: 'popcorn', x: 25, y: 650 }, { k: 'popcorn', x: 378, y: 690 },
    { k: 'lights', x: 0, y: 0 },
  ],
};

export const HOLES: HoleDef[] = [meadow, windmill, pirate, candy, haunted, volcano, space, jungle, carnival];
