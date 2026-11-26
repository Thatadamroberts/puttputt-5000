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


// ------------------------------------------------------------------ back nine

const octagon = (cx: number, cy: number, r: number): [number, number][] =>
  Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    return [Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)] as [number, number];
  });

const persian: HoleDef = {
  name: 'Persian Paradise Garden',
  theme: 'persian',
  par: 3,
  tip: 'A chahar bagh: four gardens split by water. Cross the tiled bridges, mind the fountain and the flying carpet!',
  tee: [105, 635],
  cup: [292, 138],
  outer: [[70, 700], [330, 700], [360, 670], [360, 80], [330, 50], [70, 50], [40, 80], [40, 670]],
  islands: [{ pts: octagon(200, 375, 36), style: 'fountain' }],
  zones: [
    { type: 'water', shape: { rect: [40, 356, 320, 40] } },
    { type: 'water', shape: { rect: [181, 50, 38, 650] } },
    { type: 'bridge', shape: { rect: [86, 352, 54, 48] } },
    { type: 'bridge', shape: { rect: [264, 352, 54, 48] } },
    { type: 'bridge', shape: { rect: [177, 178, 46, 50] } },
    { type: 'bridge', shape: { rect: [177, 520, 46, 50] } },
  ],
  bumpers: [
    { p: [300, 610], r: 13, style: 'rose', color: '#e0245e', kick: 90 },
    { p: [100, 470], r: 13, style: 'pomegranate', color: '#c81d3a' },
    { p: [100, 140], r: 13, style: 'rose', color: '#ff6f91', kick: 90 },
    { p: [295, 290], r: 12, style: 'pot', color: '#1fa6a6' },
  ],
  obstacles: [{ type: 'mover', size: [74, 32], from: [96, 270], to: [304, 270], period: 4.6, style: 'carpet' }],
  decor: [
    { k: 'iwan', x: 200, y: 26 }, { k: 'cypress', x: 18, y: 150 }, { k: 'cypress', x: 18, y: 330 },
    { k: 'cypress', x: 18, y: 520 }, { k: 'cypress', x: 382, y: 150 }, { k: 'cypress', x: 382, y: 330 },
    { k: 'cypress', x: 382, y: 520 }, { k: 'pomtree', x: 20, y: 680, s: 0.9 }, { k: 'pomtree', x: 380, y: 690, s: 0.9 },
    { k: 'lantern', x: 70, y: 28 }, { k: 'lantern', x: 330, y: 28 }, { k: 'fountainspray', x: 200, y: 375 },
    { k: 'roses', x: 30, y: 420 }, { k: 'roses', x: 372, y: 250 },
  ],
};

const desert: HoleDef = {
  name: 'Pyramid Panic',
  theme: 'desert',
  par: 3,
  tip: 'The pyramid door is a secret shortcut… if the scarabs let you through. Quicksand is VERY sticky.',
  tee: [200, 645],
  cup: [110, 130],
  outer: [[40, 700], [360, 700], [360, 50], [40, 50]],
  islands: [{ pts: [[200, 245], [325, 420], [75, 420]], style: 'sandstone' }],
  zones: [
    { type: 'mud', shape: { circle: [300, 565, 34] } },
    { type: 'mud', shape: { circle: [115, 260, 28] } },
    { type: 'sand', shape: { circle: [290, 200, 34] } },
  ],
  bumpers: [
    { p: [90, 560], r: 12, style: 'pot', color: '#c86b3c' },
    { p: [250, 110], r: 12, style: 'pot', color: '#3b8cff' },
  ],
  obstacles: [
    { type: 'portal', a: [200, 444], b: [305, 112], color: '#ffd23f' },
    { type: 'mover', size: [30, 24], from: [80, 500], to: [320, 500], period: 3.2, style: 'scarab' },
    { type: 'mover', size: [30, 24], from: [330, 190], to: [180, 190], period: 3.8, phase: 0.5, style: 'scarab' },
    { type: 'boulder', r: 13, from: [62, 290], to: [62, 440], period: 3.4, style: 'stone' },
  ],
  decor: [
    { k: 'palm', x: 20, y: 120 }, { k: 'palm', x: 382, y: 640, s: 1.1 }, { k: 'obelisk', x: 380, y: 300 },
    { k: 'obelisk', x: 20, y: 470 }, { k: 'camel', x: 360, y: 30, s: 0.8 }, { k: 'cactus', x: 22, y: 640 },
    { k: 'skull', x: 382, y: 450 }, { k: 'sun', x: 30, y: 26 }, { k: 'pyramidface', x: 200, y: 370 },
  ],
};

const arctic: HoleDef = {
  name: 'Igloo Ice Cap',
  theme: 'arctic',
  par: 3,
  tip: 'The whole thing is ice! Snow patches stop you. Slip through the igloo or sneak round the icy side.',
  tee: [200, 650],
  cup: [200, 110],
  friction: 110,
  outer: [[70, 700], [330, 700], [360, 670], [360, 80], [330, 50], [70, 50], [40, 80], [40, 670]],
  islands: [
    { pts: [[40, 285], [170, 285], [170, 340], [40, 340]], style: 'ice' },
    { pts: [[230, 285], [318, 285], [318, 340], [230, 340]], style: 'ice' },
  ],
  zones: [
    { type: 'sand', shape: { circle: [200, 110, 44] } },
    { type: 'sand', shape: { circle: [290, 600, 36] } },
    { type: 'sand', shape: { circle: [95, 540, 30] } },
    { type: 'sand', shape: { circle: [340, 230, 24] } },
  ],
  bumpers: [
    { p: [110, 420], r: 14, style: 'snowman', color: '#ffffff' },
    { p: [295, 440], r: 14, style: 'snowman', color: '#ffffff' },
    { p: [100, 160], r: 13, style: 'snowman', color: '#ffffff' },
  ],
  obstacles: [
    { type: 'jaws', a: [170, 332], b: [230, 332], period: 2.6, style: 'ice' },
    { type: 'mover', size: [26, 30], from: [80, 500], to: [320, 500], period: 3.0, style: 'penguin' },
    { type: 'mover', size: [26, 30], from: [300, 205], to: [90, 205], period: 3.6, style: 'penguin' },
  ],
  decor: [
    { k: 'igloo', x: 200, y: 312 }, { k: 'pine', x: 20, y: 140 }, { k: 'pine', x: 380, y: 420, s: 1.1 },
    { k: 'pine', x: 20, y: 600, s: 1.2 }, { k: 'polarbear', x: 372, y: 640, s: 0.8 }, { k: 'iceblock', x: 25, y: 400 },
    { k: 'iceblock', x: 380, y: 120 }, { k: 'snowflakes', x: 0, y: 0 },
  ],
};

const reef: HoleDef = {
  name: 'Coral Reef',
  theme: 'reef',
  par: 4,
  tip: 'Ride the ocean currents, dodge the octopus and don\'t get snapped by the giant clam!',
  tee: [90, 645],
  cup: [290, 125],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 478], [258, 478], [258, 514], [40, 514]], style: 'coral' },
    { pts: [[142, 268], [360, 268], [360, 304], [142, 304]], style: 'coral' },
  ],
  zones: [
    { type: 'conveyor', shape: { rect: [120, 560, 240, 56] }, dir: [1, 0], strength: 120 },
    { type: 'conveyor', shape: { rect: [270, 330, 90, 140] }, dir: [-1, -0.2], strength: 90 },
    { type: 'conveyor', shape: { rect: [150, 70, 60, 180] }, dir: [0, 1], strength: 80 },
  ],
  bumpers: [
    { p: [90, 400], r: 13, style: 'bubble', color: '#bff3ff', kick: 160 },
    { p: [300, 200], r: 13, style: 'bubble', color: '#bff3ff', kick: 160 },
    { p: [85, 150], r: 14, style: 'coral', color: '#ff6fb5' },
  ],
  obstacles: [
    { type: 'spinner', c: [200, 392], len: 56, arms: 4, speed: 1.2, style: 'octopus' },
    { type: 'jaws', a: [40, 286], b: [142, 286], period: 2.8, style: 'clam' },
  ],
  decor: [
    { k: 'seaweed', x: 22, y: 120 }, { k: 'seaweed', x: 378, y: 360 }, { k: 'seaweed', x: 22, y: 560 },
    { k: 'seaweed', x: 380, y: 620 }, { k: 'fish', x: 200, y: 20, c: '#ffd23f' }, { k: 'fish', x: 330, y: 710, c: '#ff8c42' },
    { k: 'starfish', x: 380, y: 200 }, { k: 'shell', x: 20, y: 300 }, { k: 'chest', x: 378, y: 500 },
    { k: 'bubbles', x: 0, y: 0 },
  ],
};

const western: HoleDef = {
  name: 'Wild West Gulch',
  theme: 'western',
  par: 3,
  tip: 'Dodge the runaway mine cart and the tumbleweed, then mosey through them swingin\' saloon doors.',
  tee: [200, 652],
  cup: [200, 128],
  outer: [[40, 700], [360, 700], [360, 50], [40, 50]],
  islands: [
    { pts: [[40, 250], [172, 250], [172, 302], [40, 302]], style: 'log' },
    { pts: [[228, 250], [360, 250], [360, 302], [228, 302]], style: 'log' },
  ],
  zones: [
    { type: 'sand', shape: { circle: [305, 620, 30] } },
    { type: 'sand', shape: { circle: [95, 200, 30] } },
  ],
  bumpers: [
    { p: [92, 380], r: 13, style: 'cactus', color: '#3c9a4a', kick: 40 },
    { p: [308, 360], r: 13, style: 'cactus', color: '#3c9a4a', kick: 40 },
    { p: [300, 170], r: 13, style: 'cactus', color: '#3c9a4a', kick: 40 },
    { p: [110, 120], r: 12, style: 'barrel', color: '#9c6b3c' },
  ],
  obstacles: [
    { type: 'jaws', a: [172, 296], b: [228, 296], period: 2.4, style: 'saloon' },
    { type: 'mover', size: [56, 36], from: [90, 470], to: [310, 470], period: 3.4, style: 'cart' },
    { type: 'boulder', r: 13, from: [62, 585], to: [338, 585], period: 4.2, style: 'tumbleweed' },
  ],
  decor: [
    { k: 'tracks', x: 200, y: 470 }, { k: 'saloon', x: 200, y: 276 }, { k: 'cactus', x: 20, y: 120 },
    { k: 'cactus', x: 382, y: 540, s: 1.2 }, { k: 'cowskull', x: 20, y: 420 }, { k: 'wheel', x: 380, y: 140 },
    { k: 'wanted', x: 380, y: 360 }, { k: 'cactus', x: 22, y: 660, s: 0.8 }, { k: 'sun', x: 370, y: 24 },
  ],
};

const factory: HoleDef = {
  name: 'Robo Factory',
  theme: 'factory',
  par: 4,
  tip: 'Conveyor belts, grinding gears and stompy pistons. Keep out of the molten metal!',
  tee: [90, 645],
  cup: [300, 118],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 470], [250, 470], [250, 500], [40, 500]], style: 'metal' },
    { pts: [[150, 250], [360, 250], [360, 280], [150, 280]], style: 'metal' },
  ],
  zones: [
    { type: 'conveyor', shape: { rect: [40, 525, 320, 40] }, dir: [1, 0], strength: 140 },
    { type: 'conveyor', shape: { rect: [60, 312, 300, 38] }, dir: [-1, 0], strength: 140 },
    { type: 'lava', shape: { circle: [175, 440, 22] } },
    { type: 'lava', shape: { rect: [330, 600, 30, 100] } },
  ],
  bumpers: [{ p: [300, 410], r: 12, style: 'neon', color: '#ffd23f', kick: 120 }],
  obstacles: [
    { type: 'spinner', c: [235, 405], len: 42, arms: 3, speed: 2.0, style: 'gear' },
    { type: 'spinner', c: [110, 150], len: 38, arms: 3, speed: -1.7, style: 'gear' },
    { type: 'mover', size: [30, 56], from: [210, 75], to: [210, 200], period: 1.9, style: 'piston' },
    { type: 'mover', size: [56, 26], from: [60, 400], to: [130, 400], period: 2.2, phase: 0.3, style: 'piston' },
  ],
  decor: [
    { k: 'robot', x: 380, y: 160 }, { k: 'robot', x: 20, y: 560, s: 0.9 }, { k: 'gearbig', x: 20, y: 140 },
    { k: 'gearbig', x: 385, y: 420, s: 0.8 }, { k: 'pipe', x: 382, y: 600 }, { k: 'warning', x: 20, y: 360 },
    { k: 'steam', x: 382, y: 600 }, { k: 'steam', x: 20, y: 40 },
  ],
};

const castle: HoleDef = {
  name: 'Castle Siege',
  theme: 'castle',
  par: 4,
  tip: 'Cross the moat, wait for the portcullis, then sneak past the knights. Watch out for catapult boulders!',
  tee: [200, 652],
  cup: [200, 100],
  outer: [[40, 700], [360, 700], [360, 40], [40, 40]],
  islands: [
    { pts: [[40, 290], [175, 290], [175, 340], [40, 340]], style: 'castle' },
    { pts: [[225, 290], [360, 290], [360, 340], [225, 340]], style: 'castle' },
  ],
  zones: [
    { type: 'water', shape: { rect: [40, 340, 320, 58] } },
    { type: 'bridge', shape: { rect: [172, 336, 56, 66] } },
  ],
  bumpers: [
    { p: [110, 235], r: 13, style: 'shield', color: '#3b5bdb' },
    { p: [290, 235], r: 13, style: 'shield', color: '#e03131' },
    { p: [300, 120], r: 12, style: 'shield', color: '#ffd23f' },
  ],
  obstacles: [
    { type: 'jaws', a: [175, 330], b: [225, 330], period: 2.6, style: 'drawbridge' },
    { type: 'boulder', r: 16, from: [70, 480], to: [330, 480], period: 3.6, style: 'stone' },
    { type: 'boulder', r: 12, from: [330, 580], to: [70, 580], period: 4.4, phase: 0.25, style: 'stone' },
    { type: 'mover', size: [26, 26], from: [80, 175], to: [320, 175], period: 3.2, style: 'knight' },
  ],
  decor: [
    { k: 'castlegate', x: 200, y: 315 }, { k: 'tower', x: 22, y: 60 }, { k: 'tower', x: 378, y: 60 },
    { k: 'banner', x: 22, y: 250, c: '#3b5bdb' }, { k: 'banner', x: 378, y: 250, c: '#e03131' },
    { k: 'dragon', x: 370, y: 560 }, { k: 'torch', x: 22, y: 420 }, { k: 'torch', x: 378, y: 420 },
    { k: 'catapult', x: 25, y: 600 },
  ],
};

const sky: HoleDef = {
  name: 'Sky Islands',
  theme: 'sky',
  par: 3,
  tip: 'Floating islands, wobbly planks and gusty wind. Fall off the edge and it\'s bye-bye birdie!',
  tee: [200, 665],
  cup: [300, 120],
  outer: [[40, 700], [360, 700], [360, 50], [40, 50]],
  zones: [
    { type: 'void', shape: { rect: [40, 470, 320, 90] } },
    { type: 'bridge', shape: { rect: [86, 466, 34, 98] } },
    { type: 'bridge', shape: { rect: [272, 466, 34, 98] } },
    { type: 'void', shape: { circle: [200, 610, 24] } },
    { type: 'slope', shape: { rect: [40, 330, 320, 70] }, dir: [1, 0], strength: 330 },
    { type: 'void', shape: { rect: [40, 220, 320, 80] } },
    { type: 'bridge', shape: { rect: [180, 216, 42, 88] } },
    { type: 'void', shape: { circle: [120, 120, 26] } },
  ],
  bumpers: [
    { p: [100, 420], r: 14, style: 'bubble', color: '#ffffff', kick: 140 },
    { p: [300, 430], r: 14, style: 'bubble', color: '#ffffff', kick: 140 },
    { p: [210, 150], r: 13, style: 'bubble', color: '#ffffff', kick: 140 },
  ],
  decor: [
    { k: 'hotair', x: 25, y: 140, c: '#ff3e6c' }, { k: 'hotair', x: 378, y: 360, c: '#ffd23f' },
    { k: 'bird', x: 200, y: 30 }, { k: 'bird', x: 60, y: 600 }, { k: 'cloud', x: 80, y: 16 }, { k: 'cloud', x: 300, y: 710 },
    { k: 'kite', x: 382, y: 560 },
  ],
};

const neon: HoleDef = {
  name: 'Neon Pinball Palace',
  theme: 'neon',
  par: 4,
  tip: 'THE GRAND FINALE! A full-tilt neon pinball table. Bumpers, boosters, spinners and warp holes. Go wild!',
  tee: [200, 655],
  cup: [200, 112],
  outer: [[60, 700], [340, 700], [360, 660], [360, 140], [300, 50], [100, 50], [40, 140], [40, 660]],
  walls: [
    { a: [70, 560], b: [140, 612], style: 'neon' },
    { a: [330, 560], b: [260, 612], style: 'neon' },
    { a: [158, 92], b: [158, 168], style: 'neon' },
    { a: [242, 92], b: [242, 168], style: 'neon' },
  ],
  bumpers: [
    { p: [150, 300], r: 15, style: 'neon', color: '#ff2bd6', kick: 230 },
    { p: [250, 300], r: 15, style: 'neon', color: '#00f0ff', kick: 230 },
    { p: [200, 232], r: 13, style: 'neon', color: '#ffe600', kick: 230 },
    { p: [95, 200], r: 11, style: 'neon', color: '#7dff5a', kick: 230 },
    { p: [305, 200], r: 11, style: 'neon', color: '#7dff5a', kick: 230 },
  ],
  zones: [
    { type: 'boost', shape: { rect: [52, 300, 32, 120] }, dir: [0, -1], strength: 1300 },
    { type: 'boost', shape: { rect: [316, 300, 32, 120] }, dir: [0, -1], strength: 1300 },
  ],
  obstacles: [
    { type: 'spinner', c: [200, 450], len: 62, arms: 2, speed: 2.2, style: 'neon' },
    { type: 'portal', a: [80, 615], b: [300, 110], color: '#ff2bd6' },
    { type: 'portal', a: [320, 615], b: [100, 110], color: '#00f0ff' },
  ],
  decor: [
    { k: 'lights', x: 0, y: 0 }, { k: 'neonsign', x: 200, y: 22 }, { k: 'stars', x: 0, y: 0 },
    { k: 'neonarrow', x: 68, y: 280 }, { k: 'neonarrow', x: 332, y: 280 },
  ],
};

export const FRONT9: HoleDef[] = [meadow, windmill, pirate, candy, haunted, volcano, space, jungle, carnival];
export const BACK9: HoleDef[] = [persian, desert, arctic, reef, western, factory, castle, sky, neon];
export const HOLES: HoleDef[] = [...FRONT9, ...BACK9];
