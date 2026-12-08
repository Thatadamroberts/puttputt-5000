// Deterministic mini-golf simulation. No DOM access: the same code runs in the
// game, in unit tests and in the hole-solver bot.
import type { HoleDef, ObstacleDef, Pt, Shape, V, ZoneDef, ZoneType } from './types';

export const BALL_R = 7;
export const CUP_R = 11.5;
export const WALL_HW = 5; // half thickness of every wall segment
export const MAX_SHOT_SPEED = 860;
export const SUBSTEP = 1 / 240;

const SINK_SPEED = 250; // max speed at which a ball over the cup drops in
const CUP_PULL = 2600;
const REST_SPEED = 4;
const WALL_E = 0.7;
const BALL_E = 0.92;
const HAZARD_TIME = 0.75;
const SINK_TIME = 0.4;
const MAX_ROLL_TIME = 25;

export const FRICTION: Record<string, number> = {
  grass: 270,
  bridge: 270,
  sand: 950,
  mud: 1700,
  ice: 45,
};

export type HazardKind = 'water' | 'lava' | 'blackhole' | 'void';

export type WorldEvent =
  | { type: 'wall'; ball: number; x: number; y: number; power: number }
  | { type: 'bumper'; ball: number; x: number; y: number; power: number }
  | { type: 'mover'; ball: number; x: number; y: number; power: number }
  | { type: 'ballhit'; ball: number; other: number; x: number; y: number; power: number }
  | { type: 'hazard'; ball: number; x: number; y: number; kind: HazardKind }
  | { type: 'respawn'; ball: number; x: number; y: number }
  | { type: 'oob'; ball: number; x: number; y: number }
  | { type: 'sink'; ball: number; x: number; y: number; speed: number }
  | { type: 'lip'; ball: number; x: number; y: number }
  | { type: 'teleport'; ball: number; x: number; y: number; tx: number; ty: number }
  | { type: 'boost'; ball: number; x: number; y: number }
  | { type: 'surface'; ball: number; x: number; y: number; surface: ZoneType | 'grass' };

export type BallState = 'off' | 'live' | 'sinking' | 'sunk' | 'hazard';

export interface Ball {
  id: number;
  pos: V;
  vel: V;
  state: BallState;
  timer: number;
  lastRest: V;
  resting: boolean;
  inCup: boolean;
  portalLock: number; // index of exit portal we're sitting on, -1 if none
  surface: ZoneType | 'grass';
  boosting: boolean;
  spin: number; // purely visual roll angle
}

export interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  // velocity of endpoints (kinematic only)
  vax: number;
  vay: number;
  vbx: number;
  vby: number;
  hw: number;
  e: number;
  kind: 'wall' | 'mover';
}

export interface Circ {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  e: number;
  kick: number;
  kind: 'bumper' | 'mover';
  index: number;
}

interface CompiledZone {
  def: ZoneDef;
  type: ZoneType;
  contains: (x: number, y: number) => boolean;
  dx: number;
  dy: number;
  strength: number;
}

/** Runtime state of an animated obstacle, exposed for rendering. */
export interface ObstacleState {
  def: ObstacleDef;
  /** generic animation params */
  x: number;
  y: number;
  angle: number;
  k: number; // closedness for jaws / solid flag for windmill
  segs: Seg[];
  circs: Circ[];
  /** Train car poses for rendering. */
  cars?: { x: number; y: number; a: number }[];
  /** Current water rect (tide). */
  rect?: [number, number, number, number];
  /** Velocity of a moving point (beam). */
  vx?: number;
  vy?: number;
}

/** Fraction of a tide's rect under water at time t. */
export function tideLevel(t: number, period: number, min: number, max: number, phase = 0): number {
  return min + (max - min) * pingPong(t, period, phase);
}

/** Tractor beam pose: on (grabbing) for the first 60% of the cycle while it travels, off on the way back. */
export function beamPose(t: number, from: Pt, to: Pt, period: number, phase = 0): { x: number; y: number; on: boolean } {
  let u = (t / period + phase) % 1;
  if (u < 0) u += 1;
  const ON = 0.6;
  let k: number;
  let on: boolean;
  if (u < ON) {
    const v = u / ON;
    k = v * v * (3 - 2 * v);
    on = true;
  } else {
    k = 1 - (u - ON) / (1 - ON);
    on = false;
  }
  return { x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k, on };
}

/** Is a laser fence on at time t? */
export function laserOn(t: number, period: number, duty = 0.5, phase = 0): boolean {
  let u = (t / period + phase) % 1;
  if (u < 0) u += 1;
  return u < duty;
}

/** Point and heading at distance s along a closed polyline. */
export function alongPath(path: Pt[], lens: number[], total: number, s: number): { x: number; y: number; a: number } {
  let d = ((s % total) + total) % total;
  for (let i = 0; i < path.length; i++) {
    const L = lens[i];
    if (d <= L || i === path.length - 1) {
      const [ax, ay] = path[i];
      const [bx, by] = path[(i + 1) % path.length];
      const k = L > 0 ? Math.min(1, d / L) : 0;
      return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, a: Math.atan2(by - ay, bx - ax) };
    }
    d -= L;
  }
  return { x: path[0][0], y: path[0][1], a: 0 };
}

export function pathLengths(path: Pt[]): { lens: number[]; total: number } {
  const lens = path.map((p, i) => {
    const q = path[(i + 1) % path.length];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  return { lens, total: lens.reduce((a, b) => a + b, 0) };
}

export function shapeContains(shape: Shape): (x: number, y: number) => boolean {
  if ('rect' in shape) {
    const [rx, ry, rw, rh] = shape.rect;
    return (x, y) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
  }
  if ('circle' in shape) {
    const [cx, cy, r] = shape.circle;
    const r2 = r * r;
    return (x, y) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2;
  }
  const pts = shape.poly;
  return (x, y) => pointInPoly(pts, x, y);
}

export function pointInPoly(pts: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function seg(a: Pt, b: Pt, kind: Seg['kind'] = 'wall', e = WALL_E, hw = WALL_HW): Seg {
  return { ax: a[0], ay: a[1], bx: b[0], by: b[1], vax: 0, vay: 0, vbx: 0, vby: 0, hw, e, kind };
}

function polySegs(pts: Pt[]): Seg[] {
  const out: Seg[] = [];
  for (let i = 0; i < pts.length; i++) out.push(seg(pts[i], pts[(i + 1) % pts.length]));
  return out;
}

const TAU = Math.PI * 2;

/** Smooth ping-pong 0..1..0 over `period`. */
export function pingPong(t: number, period: number, phase = 0): number {
  return (1 - Math.cos(TAU * (t / period + phase))) / 2;
}

/** Closedness of chomping jaws in 0..1. */
export function jawsK(t: number, period: number, phase = 0): number {
  const s = Math.sin(TAU * (t / period + phase));
  return Math.max(0, Math.min(1, (s + 0.15) * 1.5));
}

export function windmillAngle(t: number, speed: number): number {
  return t * speed;
}

/** Whether a windmill blade is currently sweeping through the doorway. */
export function windmillBlocked(angle: number): boolean {
  for (let i = 0; i < 4; i++) {
    let a = (angle + (i * Math.PI) / 2) % TAU;
    if (a < 0) a += TAU;
    if (Math.abs(a - Math.PI / 2) < 0.32) return true;
  }
  return false;
}

const TIDE_ZONE: CompiledZone = {
  def: { type: 'water', shape: { rect: [0, 0, 0, 0] } },
  type: 'water', contains: () => true, dx: 0, dy: 0, strength: 0,
};

export class World {
  hole: HoleDef;
  t = 0;
  balls: Ball[] = [];
  walls: Seg[] = [];
  bumpers: Circ[] = [];
  zones: CompiledZone[] = [];
  obstacles: ObstacleState[] = [];
  portals: { ax: number; ay: number; bx: number; by: number; r: number }[] = [];
  blackholes: { x: number; y: number; R: number; core: number; strength: number }[] = [];
  vortices: { x: number; y: number; R: number; spin: number; pull: number; eye: number }[] = [];
  events: WorldEvent[] = [];
  cup: V;
  rollTime = 0;
  baseFriction: number;
  /** Unsimulated time carried between step() calls (fixed timestep). */
  private acc = 0;

  constructor(hole: HoleDef, numBalls = 2) {
    this.hole = hole;
    this.cup = { x: hole.cup[0], y: hole.cup[1] };
    this.baseFriction = hole.friction ?? FRICTION.grass;

    this.walls.push(...polySegs(hole.outer));
    for (const a of hole.extraAreas ?? []) this.walls.push(...polySegs(a.outer));
    for (const isl of hole.islands ?? []) this.walls.push(...polySegs(isl.pts));
    for (const w of hole.walls ?? []) this.walls.push(seg(w.a, w.b));
    (hole.bumpers ?? []).forEach((b, i) => {
      this.bumpers.push({
        x: b.p[0], y: b.p[1], vx: 0, vy: 0, r: b.r,
        e: b.kick ? 0.95 : 0.8, kick: b.kick ?? 0, kind: 'bumper', index: i,
      });
    });
    for (const z of hole.zones ?? []) {
      const d = z.dir ?? [0, 0];
      const len = Math.hypot(d[0], d[1]) || 1;
      this.zones.push({
        def: z, type: z.type, contains: shapeContains(z.shape),
        dx: d[0] / len, dy: d[1] / len, strength: z.strength ?? 0,
      });
    }
    for (const o of hole.obstacles ?? []) {
      if (o.type === 'portal') {
        this.portals.push({ ax: o.a[0], ay: o.a[1], bx: o.b[0], by: o.b[1], r: o.r ?? 16 });
      } else if (o.type === 'blackhole') {
        this.blackholes.push({ x: o.c[0], y: o.c[1], R: o.R, core: o.core, strength: o.strength });
      } else if (o.type === 'vortex') {
        this.vortices.push({ x: o.c[0], y: o.c[1], R: o.R, spin: o.spin, pull: o.pull, eye: o.eye ?? 14 });
      }
      this.obstacles.push({ def: o, x: 0, y: 0, angle: 0, k: 0, segs: [], circs: [] });
    }
    for (let i = 0; i < numBalls; i++) {
      this.balls.push({
        id: i, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, state: 'off', timer: 0,
        lastRest: { x: 0, y: 0 }, resting: true, inCup: false, portalLock: -1,
        surface: 'grass', boosting: false, spin: 0,
      });
    }
    this.updateObstacles(0, 0);
  }

  /** Jump the clock (obstacle animation) to absolute time t. */
  setTime(t: number) {
    this.t = t;
    this.acc = 0;
    this.updateObstacles(t, 0);
  }

  /** Is (x,y) on playable turf (inside outer wall, outside islands)? */
  inCourse(x: number, y: number): boolean {
    if (!pointInPoly(this.hole.outer, x, y) && !(this.hole.extraAreas ?? []).some((a) => pointInPoly(a.outer, x, y))) {
      return false;
    }
    for (const isl of this.hole.islands ?? []) if (pointInPoly(isl.pts, x, y)) return false;
    return true;
  }

  zoneAt(x: number, y: number): CompiledZone | null {
    // the tide sits on top of everything else
    for (const o of this.obstacles) {
      const r = o.rect;
      if (o.def.type === 'tide' && r && x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) return TIDE_ZONE;
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      if (this.zones[i].contains(x, y)) return this.zones[i];
    }
    return null;
  }

  isHazard(x: number, y: number): boolean {
    const z = this.zoneAt(x, y);
    if (z && (z.type === 'water' || z.type === 'lava' || z.type === 'void')) return true;
    for (const bh of this.blackholes) if (Math.hypot(x - bh.x, y - bh.y) < bh.core) return true;
    return false;
  }

  /** Put a ball on the course (teeing up). Avoids overlapping other balls. */
  placeBall(id: number, x: number, y: number) {
    const b = this.balls[id];
    const offsets: Pt[] = [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18], [18, 18], [-18, 18]];
    let px = x;
    let py = y;
    for (const [ox, oy] of offsets) {
      px = x + ox;
      py = y + oy;
      const clash = this.balls.some(
        (o) => o.id !== id && o.state === 'live' && Math.hypot(o.pos.x - px, o.pos.y - py) < BALL_R * 2.4,
      );
      if (!clash) break;
    }
    b.pos = { x: px, y: py };
    b.vel = { x: 0, y: 0 };
    b.lastRest = { x: px, y: py };
    b.state = 'live';
    b.resting = true;
    b.inCup = false;
    b.portalLock = -1;
  }

  shoot(id: number, vx: number, vy: number) {
    for (const b of this.balls) {
      if (b.state === 'live') b.lastRest = { x: b.pos.x, y: b.pos.y };
    }
    const b = this.balls[id];
    const sp = Math.hypot(vx, vy);
    const k = sp > MAX_SHOT_SPEED ? MAX_SHOT_SPEED / sp : 1;
    b.vel = { x: vx * k, y: vy * k };
    b.resting = false;
    this.rollTime = 0;
  }

  allAtRest(): boolean {
    return this.balls.every((b) => b.state === 'off' || b.state === 'sunk' || (b.state === 'live' && b.resting));
  }

  /**
   * Advance the simulation by dt seconds using fixed SUBSTEP ticks, so results are
   * identical whatever the frame rate (leftover time carries to the next call).
   */
  step(dt: number) {
    this.acc += dt;
    while (this.acc >= SUBSTEP - 1e-9) {
      this.substep(SUBSTEP);
      this.acc -= SUBSTEP;
    }
  }

  private updateObstacles(t: number, h: number) {
    for (const o of this.obstacles) {
      const d = o.def;
      const prevSegs = o.segs.map((s) => [s.ax, s.ay, s.bx, s.by]);
      const prevCircs = o.circs.map((c) => [c.x, c.y]);
      o.segs = [];
      o.circs = [];
      switch (d.type) {
        case 'windmill': {
          o.angle = windmillAngle(t, d.speed);
          const blocked = windmillBlocked(o.angle);
          o.k = blocked ? 1 : 0;
          if (blocked) {
            const s = seg(d.door[0], d.door[1], 'mover', 0.6, 6);
            // the blade sweeps sideways across the door
            const sweep = d.speed * d.bladeLen;
            s.vax = s.vbx = sweep;
            o.segs.push(s);
          }
          o.x = d.hub[0];
          o.y = d.hub[1];
          break;
        }
        case 'spinner': {
          o.angle = t * d.speed;
          o.x = d.c[0];
          o.y = d.c[1];
          for (let i = 0; i < d.arms; i++) {
            const a = o.angle + (i * TAU) / d.arms;
            o.segs.push(seg(d.c, [d.c[0] + Math.cos(a) * d.len, d.c[1] + Math.sin(a) * d.len], 'mover', 0.75, 5));
          }
          o.circs.push({ x: d.c[0], y: d.c[1], vx: 0, vy: 0, r: 11, e: 0.7, kick: 0, kind: 'mover', index: -1 });
          break;
        }
        case 'mover': {
          const k = pingPong(t, d.period, d.phase ?? 0);
          o.k = k;
          o.x = d.from[0] + (d.to[0] - d.from[0]) * k;
          o.y = d.from[1] + (d.to[1] - d.from[1]) * k;
          const hw = d.size[0] / 2 - WALL_HW;
          const hh = d.size[1] / 2 - WALL_HW;
          const c: Pt[] = [
            [o.x - hw, o.y - hh], [o.x + hw, o.y - hh], [o.x + hw, o.y + hh], [o.x - hw, o.y + hh],
          ];
          for (let i = 0; i < 4; i++) {
            const s = seg(c[i], c[(i + 1) % 4], 'mover', 0.7);
            o.segs.push(s);
          }
          break;
        }
        case 'boulder': {
          const k = pingPong(t, d.period, d.phase ?? 0);
          o.x = d.from[0] + (d.to[0] - d.from[0]) * k;
          o.y = d.from[1] + (d.to[1] - d.from[1]) * k;
          const dist = Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]);
          o.angle = (k * dist) / d.r;
          o.circs.push({ x: o.x, y: o.y, vx: 0, vy: 0, r: d.r, e: 0.6, kick: 0, kind: 'mover', index: -1 });
          break;
        }
        case 'orbiter': {
          o.angle = t * d.speed + (d.phase ?? 0) * TAU;
          o.x = d.c[0] + Math.cos(o.angle) * d.orbit;
          o.y = d.c[1] + Math.sin(o.angle) * d.orbit;
          o.circs.push({ x: o.x, y: o.y, vx: 0, vy: 0, r: d.r, e: 0.8, kick: 60, kind: 'mover', index: -1 });
          break;
        }
        case 'jaws': {
          const k = jawsK(t, d.period, d.phase ?? 0);
          o.k = k;
          const mx = (d.a[0] + d.b[0]) / 2;
          const my = (d.a[1] + d.b[1]) / 2;
          const reach = k * 1.0;
          o.segs.push(seg(d.a, [d.a[0] + (mx - d.a[0]) * reach, d.a[1] + (my - d.a[1]) * reach], 'mover', 0.5, 6));
          o.segs.push(seg(d.b, [d.b[0] + (mx - d.b[0]) * reach, d.b[1] + (my - d.b[1]) * reach], 'mover', 0.5, 6));
          break;
        }
        case 'laser': {
          const on = laserOn(t, d.period, d.duty ?? 0.5, d.phase ?? 0);
          o.k = on ? 1 : 0;
          o.angle = ((((t / d.period + (d.phase ?? 0)) % 1) + 1) % 1); // cycle position, for the warning flicker
          if (on) o.segs.push(seg(d.a, d.b, 'mover', 0.85, 4));
          break;
        }
        case 'train': {
          const { lens, total } = pathLengths(d.path);
          const gap = d.gap ?? d.r * 2.5;
          const head = t * d.speed + (d.phase ?? 0) * total;
          o.cars = [];
          for (let i = 0; i < d.cars; i++) {
            const p = alongPath(d.path, lens, total, head - i * gap);
            o.cars.push(p);
            o.circs.push({ x: p.x, y: p.y, vx: 0, vy: 0, r: d.r, e: 0.6, kick: 30, kind: 'mover', index: -1 });
          }
          break;
        }
        case 'tide': {
          const f = tideLevel(t, d.period, d.min, d.max, d.phase ?? 0);
          o.k = f;
          const [rx, ry, rw, rh] = d.rect;
          o.rect = d.from === 'right' ? [rx + rw * (1 - f), ry, rw * f, rh]
            : d.from === 'left' ? [rx, ry, rw * f, rh]
            : d.from === 'top' ? [rx, ry, rw, rh * f]
            : [rx, ry + rh * (1 - f), rw, rh * f];
          break;
        }
        case 'beam': {
          const p = beamPose(t, d.from, d.to, d.period, d.phase ?? 0);
          const px = o.x;
          const py = o.y;
          o.x = p.x;
          o.y = p.y;
          o.k = p.on ? 1 : 0;
          o.vx = h > 0 ? (p.x - px) / h : 0;
          o.vy = h > 0 ? (p.y - py) / h : 0;
          break;
        }
        case 'pendulum': {
          o.angle = d.amp * Math.sin(TAU * (t / d.period + (d.phase ?? 0)));
          o.x = d.pivot[0] + Math.sin(o.angle) * d.len;
          o.y = d.pivot[1] + Math.cos(o.angle) * d.len;
          o.circs.push({ x: o.x, y: o.y, vx: 0, vy: 0, r: d.r, e: 0.75, kick: 40, kind: 'mover', index: -1 });
          break;
        }
        default:
          break;
      }
      // kinematic velocities from finite differences
      if (h > 0) {
        o.segs.forEach((s, i) => {
          const p = prevSegs[i];
          if (!p || d.type === 'windmill') return;
          s.vax = (s.ax - p[0]) / h;
          s.vay = (s.ay - p[1]) / h;
          s.vbx = (s.bx - p[2]) / h;
          s.vby = (s.by - p[3]) / h;
        });
        o.circs.forEach((c, i) => {
          const p = prevCircs[i];
          if (!p) return;
          c.vx = (c.x - p[0]) / h;
          c.vy = (c.y - p[1]) / h;
        });
      }
    }
  }

  private substep(h: number) {
    this.t += h;
    this.updateObstacles(this.t, h);
    let anyMoving = false;

    for (const b of this.balls) {
      if (b.state === 'sinking') {
        b.timer -= h;
        b.pos.x += (this.cup.x - b.pos.x) * Math.min(1, h * 18);
        b.pos.y += (this.cup.y - b.pos.y) * Math.min(1, h * 18);
        if (b.timer <= 0) b.state = 'sunk';
        anyMoving = true;
        continue;
      }
      if (b.state === 'hazard') {
        b.timer -= h;
        if (b.timer <= 0) {
          this.respawn(b);
        }
        anyMoving = true;
        continue;
      }
      if (b.state !== 'live') continue;
      this.integrate(b, h);
      if (!b.resting) anyMoving = true;
    }

    // ball-ball collisions
    const live = this.balls.filter((b) => b.state === 'live');
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) this.collideBalls(live[i], live[j]);
    }

    if (anyMoving) {
      this.rollTime += h;
      if (this.rollTime > MAX_ROLL_TIME) {
        for (const b of this.balls) {
          if (b.state === 'live') {
            b.vel.x = b.vel.y = 0;
            b.resting = true;
          }
        }
      }
    }
  }

  private respawn(b: Ball) {
    b.state = 'live';
    if (this.isHazard(b.lastRest.x, b.lastRest.y)) b.lastRest = { x: this.hole.tee[0], y: this.hole.tee[1] };
    b.pos = { x: b.lastRest.x, y: b.lastRest.y };
    b.vel = { x: 0, y: 0 };
    b.resting = true;
    b.inCup = false;
    b.portalLock = -1;
    // nudge off any ball sitting on our spot
    for (const o of this.balls) {
      if (o !== b && o.state === 'live' && Math.hypot(o.pos.x - b.pos.x, o.pos.y - b.pos.y) < BALL_R * 2) {
        b.pos.x += BALL_R * 2.2;
        if (!this.inCourse(b.pos.x, b.pos.y)) b.pos.x -= BALL_R * 4.4;
      }
    }
    this.events.push({ type: 'respawn', ball: b.id, x: b.pos.x, y: b.pos.y });
  }

  private integrate(b: Ball, h: number) {
    const zone = this.zoneAt(b.pos.x, b.pos.y);
    const ztype: ZoneType | 'grass' = zone ? zone.type : 'grass';
    if (ztype !== b.surface) {
      b.surface = ztype;
      if (!b.resting) this.events.push({ type: 'surface', ball: b.id, x: b.pos.x, y: b.pos.y, surface: ztype });
    }

    // hazards
    if (ztype === 'water' || ztype === 'lava' || ztype === 'void') {
      this.hazard(b, ztype);
      return;
    }

    let ax = 0;
    let ay = 0;
    let friction = this.baseFriction;
    b.boosting = false;
    if (zone) {
      switch (zone.type) {
        case 'sand':
        case 'mud':
        case 'ice':
          friction = FRICTION[zone.type];
          break;
        case 'boost': {
          const along = b.vel.x * zone.dx + b.vel.y * zone.dy;
          if (along < 700) {
            ax += zone.dx * zone.strength;
            ay += zone.dy * zone.strength;
          }
          friction = 40;
          if (!b.boosting) this.events.push({ type: 'boost', ball: b.id, x: b.pos.x, y: b.pos.y });
          b.boosting = true;
          break;
        }
        case 'slope':
          ax += zone.dx * zone.strength;
          ay += zone.dy * zone.strength;
          break;
        case 'conveyor': {
          const k = Math.min(1, 2.5 * h);
          b.vel.x += (zone.dx * zone.strength - b.vel.x) * k;
          b.vel.y += (zone.dy * zone.strength - b.vel.y) * k;
          friction = 0;
          break;
        }
        default:
          break;
      }
    }
    let windX = 0;
    let windY = 0;
    for (const v of this.vortices) {
      const dx = b.pos.x - v.x;
      const dy = b.pos.y - v.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d < v.R) {
        if (d < v.eye) {
          // the eye of the storm flings you out
          const sp = Math.max(320, Math.hypot(b.vel.x, b.vel.y));
          const a = Math.atan2(dy, dx) + v.spin * 0.002;
          b.vel.x = Math.cos(a) * sp;
          b.vel.y = Math.sin(a) * sp;
          b.resting = false;
          b.pos.x = v.x + Math.cos(a) * (v.eye + 1);
          b.pos.y = v.y + Math.sin(a) * (v.eye + 1);
          this.events.push({ type: 'bumper', ball: b.id, x: b.pos.x, y: b.pos.y, power: sp });
        } else {
          // only grabs moving balls (scaled by speed), so a slowed ball can still settle
          const f = (1 - d / v.R) * Math.min(1, Math.hypot(b.vel.x, b.vel.y) / 140);
          windX += (-dy / d) * v.spin * f - (dx / d) * v.pull * f;
          windY += (dx / d) * v.spin * f - (dy / d) * v.pull * f;
        }
      }
    }
    for (const bh of this.blackholes) {
      const dx = bh.x - b.pos.x;
      const dy = bh.y - b.pos.y;
      const d = Math.hypot(dx, dy);
      if (d < bh.core) {
        this.hazard(b, 'blackhole');
        return;
      }
      if (d < bh.R) {
        const f = bh.strength * (1 - d / bh.R) * (1 + 40 / (d + 10));
        ax += (dx / d) * f;
        ay += (dy / d) * f;
      }
    }

    let beamed = false;
    for (const o of this.obstacles) {
      if (o.def.type !== 'beam' || o.k < 1) continue;
      const dx = o.x - b.pos.x;
      const dy = o.y - b.pos.y;
      if (dx * dx + dy * dy > o.def.r * o.def.r) continue;
      // abducted: pulled to the centre and carried along with the beam
      const k = Math.min(1, 7 * h);
      b.vel.x += ((o.vx ?? 0) + dx * 6 - b.vel.x) * k;
      b.vel.y += ((o.vy ?? 0) + dy * 6 - b.vel.y) * k;
      beamed = true;
    }
    if (beamed) friction = 0;
    const extMag = Math.hypot(ax, ay);
    const onConveyor = zone?.type === 'conveyor' || beamed;
    if (b.resting) {
      if (extMag <= friction && !onConveyor) {
        // resting balls can still be shoved by moving obstacles
        for (const o of this.obstacles) {
          for (const s of o.segs) this.collideSeg(b, s);
          for (const c of o.circs) this.collideCirc(b, c);
        }
        if (b.resting) return;
      }
      b.resting = false;
    }

    b.vel.x += (ax + windX) * h;
    b.vel.y += (ay + windY) * h;
    const sp = Math.hypot(b.vel.x, b.vel.y);
    const dec = friction * h;
    if (sp <= dec) {
      b.vel.x = b.vel.y = 0;
    } else {
      const k = (sp - dec) / sp;
      b.vel.x *= k;
      b.vel.y *= k;
    }
    // a hair of air drag so super-bouncy setups settle
    b.vel.x *= 1 - 0.12 * h;
    b.vel.y *= 1 - 0.12 * h;

    b.pos.x += b.vel.x * h;
    b.pos.y += b.vel.y * h;
    b.spin += (Math.hypot(b.vel.x, b.vel.y) * h) / BALL_R;

    this.collideStatic(b);
    this.handlePortals(b);
    if (this.handleCup(b, h)) return;

    if (!this.inCourse(b.pos.x, b.pos.y)) {
      this.events.push({ type: 'oob', ball: b.id, x: b.pos.x, y: b.pos.y });
      b.lastRest = this.inCourse(b.lastRest.x, b.lastRest.y) ? b.lastRest : { x: this.hole.tee[0], y: this.hole.tee[1] };
      this.respawn(b);
      return;
    }

    const sp2 = Math.hypot(b.vel.x, b.vel.y);
    if (sp2 < REST_SPEED && extMag <= friction && !onConveyor) {
      b.vel.x = b.vel.y = 0;
      b.resting = true;
    }
  }

  private hazard(b: Ball, kind: HazardKind) {
    this.events.push({ type: 'hazard', ball: b.id, x: b.pos.x, y: b.pos.y, kind });
    b.state = 'hazard';
    b.timer = HAZARD_TIME;
    b.vel.x = b.vel.y = 0;
    b.resting = false;
  }

  private collideStatic(b: Ball) {
    for (const s of this.walls) this.collideSeg(b, s);
    for (const c of this.bumpers) this.collideCirc(b, c);
    for (const o of this.obstacles) {
      for (const s of o.segs) this.collideSeg(b, s);
      for (const c of o.circs) this.collideCirc(b, c);
    }
  }

  private collideSeg(b: Ball, s: Seg) {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const len2 = ex * ex + ey * ey;
    let u = len2 > 0 ? ((b.pos.x - s.ax) * ex + (b.pos.y - s.ay) * ey) / len2 : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const qx = s.ax + ex * u;
    const qy = s.ay + ey * u;
    let dx = b.pos.x - qx;
    let dy = b.pos.y - qy;
    const minD = BALL_R + s.hw;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return;
    let d = Math.sqrt(d2);
    if (d < 1e-6) {
      // exactly on the line: use the segment normal facing our velocity's opposite
      const l = Math.sqrt(len2) || 1;
      dx = -ey / l;
      dy = ex / l;
      if (dx * b.vel.x + dy * b.vel.y > 0) {
        dx = -dx;
        dy = -dy;
      }
      d = 1e-6;
    } else {
      dx /= d;
      dy /= d;
    }
    b.pos.x += dx * (minD - d);
    b.pos.y += dy * (minD - d);
    const svx = s.vax + (s.vbx - s.vax) * u;
    const svy = s.vay + (s.vby - s.vay) * u;
    const rvx = b.vel.x - svx;
    const rvy = b.vel.y - svy;
    const vn = rvx * dx + rvy * dy;
    if (vn < 0) {
      const tx = rvx - vn * dx;
      const ty = rvy - vn * dy;
      const nx = -vn * s.e;
      b.vel.x = svx + tx * 0.96 + dx * nx;
      b.vel.y = svy + ty * 0.96 + dy * nx;
      b.resting = false;
      if (-vn > 25) {
        this.events.push({
          type: s.kind === 'mover' ? 'mover' : 'wall', ball: b.id, x: qx, y: qy, power: -vn,
        });
      }
    } else if (s.kind === 'mover') {
      b.resting = false;
    }
  }

  private collideCirc(b: Ball, c: Circ) {
    let dx = b.pos.x - c.x;
    let dy = b.pos.y - c.y;
    const minD = BALL_R + c.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return;
    const d = Math.sqrt(d2) || 1e-6;
    dx /= d;
    dy /= d;
    b.pos.x = c.x + dx * minD;
    b.pos.y = c.y + dy * minD;
    const rvx = b.vel.x - c.vx;
    const rvy = b.vel.y - c.vy;
    const vn = rvx * dx + rvy * dy;
    if (vn < 0) {
      const out = -vn * c.e + c.kick;
      b.vel.x = c.vx + (rvx - vn * dx) + dx * out;
      b.vel.y = c.vy + (rvy - vn * dy) + dy * out;
      b.resting = false;
      if (-vn > 15 || c.kick) {
        this.events.push({
          type: c.kind === 'bumper' && c.kick ? 'bumper' : c.kind === 'mover' ? 'mover' : 'wall',
          ball: b.id, x: c.x + dx * c.r, y: c.y + dy * c.r, power: -vn + c.kick,
        });
      }
    } else if (c.kind === 'mover') {
      b.resting = false;
    }
  }

  private collideBalls(a: Ball, b: Ball) {
    let dx = b.pos.x - a.pos.x;
    let dy = b.pos.y - a.pos.y;
    const minD = BALL_R * 2;
    const d2 = dx * dx + dy * dy;
    if (d2 >= minD * minD) return;
    const d = Math.sqrt(d2) || 1e-6;
    dx /= d;
    dy /= d;
    const push = (minD - d) / 2;
    a.pos.x -= dx * push;
    a.pos.y -= dy * push;
    b.pos.x += dx * push;
    b.pos.y += dy * push;
    const rv = (b.vel.x - a.vel.x) * dx + (b.vel.y - a.vel.y) * dy;
    if (rv < 0) {
      const j = (-(1 + BALL_E) * rv) / 2;
      a.vel.x -= j * dx;
      a.vel.y -= j * dy;
      b.vel.x += j * dx;
      b.vel.y += j * dy;
      a.resting = false;
      b.resting = false;
      this.events.push({ type: 'ballhit', ball: a.id, other: b.id, x: a.pos.x + dx * BALL_R, y: a.pos.y + dy * BALL_R, power: -rv });
    }
  }

  private handlePortals(b: Ball) {
    if (b.portalLock >= 0) {
      const p = this.portals[b.portalLock];
      if (Math.hypot(b.pos.x - p.bx, b.pos.y - p.by) > p.r + BALL_R + 2) b.portalLock = -1;
      return;
    }
    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      if (Math.hypot(b.pos.x - p.ax, b.pos.y - p.ay) < p.r * 0.8) {
        this.events.push({ type: 'teleport', ball: b.id, x: p.ax, y: p.ay, tx: p.bx, ty: p.by });
        b.pos.x = p.bx;
        b.pos.y = p.by;
        b.portalLock = i;
        // a little exit oomph so the ball doesn't stall on the pad
        const sp = Math.hypot(b.vel.x, b.vel.y);
        if (sp < 120 && sp > 0) {
          b.vel.x *= 120 / sp;
          b.vel.y *= 120 / sp;
        }
        return;
      }
    }
  }

  private handleCup(b: Ball, h: number): boolean {
    const dx = this.cup.x - b.pos.x;
    const dy = this.cup.y - b.pos.y;
    const d = Math.hypot(dx, dy);
    if (d < CUP_R) {
      if (!b.inCup) {
        b.inCup = true;
        // the lip steals a bit of energy
        b.vel.x *= 0.88;
        b.vel.y *= 0.88;
      }
      if (d > 0.01) {
        b.vel.x += (dx / d) * CUP_PULL * h;
        b.vel.y += (dy / d) * CUP_PULL * h;
      }
      const sp = Math.hypot(b.vel.x, b.vel.y);
      if (sp < SINK_SPEED || d < CUP_R - BALL_R * 0.9) {
        if (sp < SINK_SPEED * 1.3) {
          this.events.push({ type: 'sink', ball: b.id, x: this.cup.x, y: this.cup.y, speed: sp });
          b.state = 'sinking';
          b.timer = SINK_TIME;
          b.vel.x = b.vel.y = 0;
          return true;
        }
      }
    } else if (b.inCup) {
      b.inCup = false;
      this.events.push({ type: 'lip', ball: b.id, x: b.pos.x, y: b.pos.y });
    }
    return false;
  }

  drainEvents(): WorldEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Musical note of the key (island) a wall hit at (x, y) belongs to, or null. */
export function keyNoteAt(hole: HoleDef, x: number, y: number): number | null {
  let best: number | null = null;
  let bestD = WALL_HW + 3;
  for (const isl of hole.islands ?? []) {
    if (isl.note === undefined) continue;
    const pts = isl.pts;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      const ex = bx - ax;
      const ey = by - ay;
      const l2 = ex * ex + ey * ey || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2));
      const d = Math.hypot(x - (ax + ex * u), y - (ay + ey * u));
      if (d < bestD) {
        bestD = d;
        best = isl.note;
      }
    }
  }
  return best;
}
