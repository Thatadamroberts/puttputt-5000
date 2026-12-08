// Lights for night mode and the glow effects. Pure data: no DOM, so it's unit-testable.
import type { DecorDef, HoleDef, Pt } from './types';
import { THEMES, mulberry } from './themes';
import { BALL_R, World } from './world';
import type { Particle } from './fx';

export interface Light {
  x: number;
  y: number;
  /** Radius of the light pool, in world units. */
  r: number;
  color: string;
  /** Brightness, roughly 0..1.5. */
  i: number;
  /** Only shines at night (no soft daytime glow). */
  nightOnly?: boolean;
  /** Draw a tiny bright core (fireflies). */
  dot?: boolean;
}

export type NightMode = 'off' | 'on' | 'auto';

/** Auto mode follows the phone's clock: night from 7pm until 7am. */
export function isNightNow(mode: NightMode, now: Date = new Date()): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  const h = now.getHours();
  return h >= 19 || h < 7;
}

const TAU = Math.PI * 2;
const NEON = ['#ff2bd6', '#00f0ff', '#7dff5a', '#ffe600', '#ff8c1a', '#b88cff', '#ff5e7e', '#5effe1'];

/** Props that naturally give off light. */
const GLOW_DECOR: Record<string, { color?: string; r: number; i?: number; flicker?: number; dy?: number }> = {
  lantern: { color: '#ffc35a', r: 62, flicker: 0.25, dy: 4 },
  torch: { color: '#ff9a3a', r: 70, flicker: 0.35, dy: -6 },
  tesla: { color: '#a0f0ff', r: 64, flicker: 0.45, dy: -16 },
  pumpkin: { color: '#ff8c1a', r: 46, flicker: 0.3 },
  neonsign: { color: '#ff2bd6', r: 95 },
  neonarrow: { color: '#ffe600', r: 40 },
  moon: { color: '#fff7c2', r: 90, i: 0.9 },
  crystal: { r: 42 },
  ufo: { color: '#5effe1', r: 75, dy: 20 },
  xmastree: { color: '#ffd23f', r: 58, flicker: 0.3 },
  fireplace: { color: '#ff7a1a', r: 72, flicker: 0.3, dy: 8 },
  beaker: { r: 42 },
  brainjar: { color: '#7dff5a', r: 36 },
  monitor: { color: '#3bff7a', r: 36 },
  volcano: { color: '#ff5e1a', r: 85, flicker: 0.2, dy: -24 },
  fountainspray: { color: '#bff3ff', r: 60 },
  building: { color: '#fff3bf', r: 48, i: 0.7 },
  waterfall: { color: '#bfe9ff', r: 42, i: 0.6 },
  iwan: { color: '#5ad1ff', r: 55, i: 0.7 },
  amp: { color: '#e94560', r: 38 },
  spotlight: { r: 100 },
  robot: { color: '#5effe1', r: 32, dy: -15 },
  igloo: { color: '#ffd27a', r: 55, i: 0.8, dy: 18 },
  saloon: { color: '#ffd27a', r: 50, i: 0.8 },
  dragon: { color: '#ff7a1a', r: 55, flicker: 0.4, dy: -24 },
  castlegate: { color: '#ffb347', r: 45, i: 0.6 },
  chimney: { color: '#ff7a1a', r: 30, i: 0.5 },
  beehive: { color: '#ffb300', r: 36, i: 0.6 },
  honeypot: { color: '#ffb300', r: 30, i: 0.6 },
  koi: { color: '#ff9a3a', r: 40, i: 0.5 },
  tikitorch: { color: '#ff9a3a', r: 66, flicker: 0.35, dy: -18 },
  clockface: { color: '#fff3c4', r: 120, i: 0.35 },
  toadstool: { color: '#c77dff', r: 36, i: 0.7 },
  hut: { color: '#ffc35a', r: 50, i: 0.6, dy: 12 },
  grandstand: { color: '#fff59a', r: 60, i: 0.5 },
  trophy: { color: '#ffd23f', r: 34 },
  comet: { color: '#5effe1', r: 30, i: 0.4 },
};

/** Full-screen / structural decor that never gets a random glow. */
const NO_RANDOM_GLOW = new Set([
  'sprinkles', 'stars', 'embers', 'snowflakes', 'bubbles', 'petals', 'debris', 'crowd', 'canopy', 'lights', 'road', 'tracks',
  'fence', 'footprint', 'clownface', 'dinohead', 'pyramidface', 'manhole', 'cloud', 'bird', 'bat', 'butterfly', 'pigeon', 'sleigh',
  'checkline', 'ladder', 'snake', 'notes', 'fairies',
]);

export interface GlowPick {
  x: number;
  y: number;
  color: string;
  phase: number;
  r: number;
}

const pickCache = new Map<string, GlowPick[]>();

/** Seeded "glow-in-the-dark paint": the same random props glow every time on a given hole. */
export function glowPicks(hole: HoleDef): GlowPick[] {
  let hit = pickCache.get(hole.name);
  if (!hit) pickCache.set(hole.name, (hit = computeGlowPicks(hole)));
  return hit;
}

/** Uncached version of glowPicks (deterministic for a given hole). */
export function computeGlowPicks(hole: HoleDef): GlowPick[] {
  let seed = 0;
  for (const ch of hole.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = mulberry(seed);
  const picks: GlowPick[] = [];
  for (const d of hole.decor ?? []) {
    if (GLOW_DECOR[d.k] || NO_RANDOM_GLOW.has(d.k)) {
      rnd();
      continue;
    }
    if (rnd() < 0.4) picks.push({ x: d.x, y: d.y, color: NEON[Math.floor(rnd() * NEON.length)], phase: rnd() * TAU, r: 34 + rnd() * 16 });
  }
  // a few random inner wall corners get glowing posts too
  for (const isl of hole.islands ?? []) {
    for (const [x, y] of isl.pts) {
      if (rnd() < 0.3) picks.push({ x, y, color: NEON[Math.floor(rnd() * NEON.length)], phase: rnd() * TAU, r: 26 });
    }
  }
  return picks;
}

/** Warm garden lamps sit on every outer corner of the course. */
export function lampSpots(hole: HoleDef): Pt[] {
  return [hole.outer, ...(hole.extraAreas ?? []).map((a) => a.outer)].flat();
}

function flick(t: number, seed: number, amount: number) {
  return 1 - amount * 0.5 + amount * 0.5 * Math.sin(t * 11 + seed) * Math.sin(t * 7.3 + seed * 2);
}

export interface LightInputs {
  looks: { color: string }[];
  t: number;
  bumperHit?: number[];
  parts?: Particle[];
}

/** Every light shining on the course right now. */
export function collectLights(world: World, inp: LightInputs): Light[] {
  const { t } = inp;
  const hole = world.hole;
  const theme = THEMES[hole.theme];
  const L: Light[] = [];

  // balls carry their own light, in the player's colour
  for (const b of world.balls) {
    if (b.state !== 'live' && b.state !== 'sinking') continue;
    const k = b.state === 'sinking' ? Math.max(0.1, b.timer / 0.4) : 1;
    const color = inp.looks[b.id]?.color ?? '#ffffff';
    L.push({ x: b.pos.x, y: b.pos.y, r: 78 * k, color, i: 1, nightOnly: true });
    L.push({ x: b.pos.x, y: b.pos.y, r: BALL_R * 4 * k, color: '#ffffff', i: 0.8, nightOnly: true });
  }

  // cup beacon and tee
  L.push({ x: world.cup.x, y: world.cup.y, r: 62, color: theme.flag, i: 0.75 + 0.25 * Math.sin(t * 3), nightOnly: true });
  L.push({ x: hole.tee[0], y: hole.tee[1], r: 34, color: '#ffffff', i: 0.4, nightOnly: true });

  // corner lamps
  lampSpots(hole).forEach(([x, y], n) => L.push({ x, y, r: 58, color: '#ffd59a', i: 0.8 * flick(t, n, 0.12), nightOnly: true }));

  // bumpers glow in their colour and flare when hit
  (hole.bumpers ?? []).forEach((b, n) => {
    const since = inp.bumperHit?.[n] !== undefined ? t - inp.bumperHit[n] : 9;
    const flare = since < 0.4 ? (1 - since / 0.4) * 1.2 : 0;
    L.push({ x: b.p[0], y: b.p[1], r: b.r * 3.2 + flare * 30, color: b.color ?? theme.accent, i: (b.kick ? 0.6 : 0.4) + flare });
  });

  // glowing zones
  for (const z of world.zones) {
    const s = z.def.shape;
    const lava = z.type === 'lava';
    const boost = z.type === 'boost';
    const slime = z.type === 'mud' && (hole.theme === 'lab' || hole.theme === 'hive');
    if (!lava && !boost && !slime) continue;
    const color = lava ? (hole.theme === 'kitchen' ? '#ff3b1a' : '#ff6a1a') : boost ? '#ffd23f' : hole.theme === 'lab' ? '#5fd35f' : '#ffb300';
    const i = lava ? 0.85 * flick(t, z.strength + 3, 0.2) : boost ? 0.55 + 0.25 * Math.sin(t * 6) : 0.5;
    if ('circle' in s) {
      L.push({ x: s.circle[0], y: s.circle[1], r: s.circle[2] * 2.3, color, i });
    } else if ('rect' in s) {
      const [x, y, w, h] = s.rect;
      const n = Math.max(1, Math.round(Math.max(w, h) / 45));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        L.push({ x: w >= h ? x + w * u : x + w / 2, y: w >= h ? y + h / 2 : y + h * u, r: Math.min(w, h) * 0.9 + 30, color, i });
      }
    }
  }

  // obstacles: portals, black holes, lasers, headlights, train lamp, windmill window
  for (const o of world.obstacles) {
    const d = o.def;
    switch (d.type) {
      case 'portal':
        L.push({ x: d.a[0], y: d.a[1], r: 56, color: d.color ?? '#7dffb2', i: 0.85 });
        L.push({ x: d.b[0], y: d.b[1], r: 42, color: d.color ?? '#7dffb2', i: 0.5 });
        break;
      case 'blackhole':
        L.push({ x: d.c[0], y: d.c[1], r: 85, color: '#c77dff', i: 0.6 });
        break;
      case 'laser':
        if (o.k > 0) {
          const len = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
          const n = Math.max(2, Math.round(len / 26));
          for (let k = 0; k <= n; k++) {
            L.push({ x: d.a[0] + ((d.b[0] - d.a[0]) * k) / n, y: d.a[1] + ((d.b[1] - d.a[1]) * k) / n, r: 30, color: d.color ?? '#ff2b2b', i: 0.9 });
          }
        }
        break;
      case 'mover': {
        if (d.style === 'car' || d.style === 'truck') {
          // headlights point the way the car is driving
          const s = Math.sin(TAU * (t / d.period + (d.phase ?? 0)));
          const dirX = Math.sign((d.to[0] - d.from[0]) * s) || 1;
          const ahead = d.size[0] / 2 + 22;
          L.push({ x: o.x + dirX * ahead, y: o.y, r: 50, color: '#fff59a', i: 1, nightOnly: true });
          L.push({ x: o.x - dirX * (d.size[0] / 2), y: o.y, r: 18, color: '#ff2b2b', i: 0.7, nightOnly: true });
        } else if (d.style === 'ship') {
          L.push({ x: o.x, y: o.y, r: 40, color: '#ffc35a', i: 0.7 * flick(t, 2, 0.3), nightOnly: true });
        } else if (d.style === 'carpet') {
          L.push({ x: o.x, y: o.y, r: 40, color: '#f2c14e', i: 0.5 });
        }
        break;
      }
      case 'train': {
        const c = o.cars?.[0];
        if (c) L.push({ x: c.x + Math.cos(c.a) * 24, y: c.y + Math.sin(c.a) * 24, r: 55, color: '#fff3bf', i: 1, nightOnly: true });
        break;
      }
      case 'spinner':
        if (d.style === 'neon') L.push({ x: d.c[0], y: d.c[1], r: 70, color: '#00f0ff', i: 0.6 });
        break;
      case 'beam':
        L.push({ x: o.x, y: o.y, r: o.k > 0 ? 60 : 30, color: '#7dff5a', i: o.k > 0 ? 0.9 : 0.35 });
        break;
      case 'pendulum':
        L.push({ x: o.x, y: o.y, r: 34, color: '#ffd23f', i: 0.45 });
        break;
      case 'windmill':
        L.push({ x: d.body[0] + d.body[2] / 2, y: d.body[1] + 26, r: 50, color: '#ffe066', i: 0.6, nightOnly: true });
        break;
      default:
        break;
    }
  }

  // props that glow naturally
  for (const dd of hole.decor ?? []) decorLights(dd, t, L);

  // the hole's random glow-in-the-dark picks
  for (const p of glowPicks(hole)) L.push({ x: p.x, y: p.y, r: p.r, color: p.color, i: 0.45 + 0.3 * Math.sin(t * 2.2 + p.phase) });

  // sparks and stars from the effects light up for a moment
  for (const p of inp.parts ?? []) {
    if (p.kind !== 'spark' && p.kind !== 'star') continue;
    const k = p.life / p.max;
    L.push({ x: p.x, y: p.y, r: p.kind === 'star' ? 26 : 16, color: p.color, i: 0.7 * k, nightOnly: true });
  }

  // fireflies drifting about the course
  for (let n = 0; n < 14; n++) {
    const blink = Math.sin(t * (1.5 + (n % 4) * 0.4) + n * 1.9);
    if (blink < 0.1) continue;
    L.push({
      x: 200 + 150 * Math.sin(t * 0.13 * (1 + (n % 3)) + n * 1.7),
      y: 380 + 300 * Math.sin(t * 0.09 * (1 + (n % 4)) + n * 2.3),
      r: 16,
      color: n % 3 ? '#d4ff6a' : theme.accent,
      i: 0.9 * blink,
      nightOnly: true,
      dot: true,
    });
  }
  return L;
}

function decorLights(d: DecorDef, t: number, out: Light[]) {
  if (d.k === 'trafficlight') {
    const phase = Math.floor(t / 2) % 3;
    out.push({ x: d.x, y: d.y - 9, r: 44, color: ['#ff3b3b', '#ffd23f', '#3bff7a'][phase], i: 0.9 });
    return;
  }
  if (d.k === 'lights') {
    // every few carnival bulbs throws a pool of light
    for (let x = 30; x <= 370; x += 80) out.push({ x, y: 28, r: 34, color: '#fff59a', i: 0.6, nightOnly: true });
    for (let x = 30; x <= 370; x += 80) out.push({ x, y: 712, r: 34, color: '#fff59a', i: 0.6, nightOnly: true });
    for (let y = 108; y <= 650; y += 90) {
      out.push({ x: 30, y, r: 34, color: '#fff59a', i: 0.6, nightOnly: true });
      out.push({ x: 370, y, r: 34, color: '#fff59a', i: 0.6, nightOnly: true });
    }
    return;
  }
  const g = GLOW_DECOR[d.k];
  if (!g) return;
  const s = d.s ?? 1;
  out.push({
    x: d.x,
    y: d.y + (g.dy ?? 0) * s,
    r: g.r * s,
    color: g.color ?? d.c ?? '#ffffff',
    i: (g.i ?? 0.85) * (g.flicker ? flick(t, d.x + d.y, g.flicker) : 1),
  });
}
