import type { BumperDef, DecorDef, HoleDef, IslandDef, Pt, Shape, WallDef, ZoneDef } from './types';
import { WORLD_H, WORLD_W } from './types';
import { BALL_R, CUP_R, WALL_HW, World, alongPath, pathLengths, type ObstacleState } from './world';
import { THEMES, mulberry, type Theme } from './themes';
import { OL, X0, X1, Y0, Y1, circle, drawDecor, ellipse, gear, isAnimatedDecor, poly, rrect } from './decor';
import type { Fx } from './fx';
import { collectLights, lampSpots, type Light } from './lighting';

type Ctx = CanvasRenderingContext2D;

export interface View {
  s: number;
  ox: number;
  oy: number;
  w: number;
  h: number;
  dpr: number;
}

export interface Aim {
  ball: number;
  dx: number;
  dy: number;
  power: number;
}

export interface BallLook {
  color: string;
  name: string;
}

export interface FrameState {
  world: World;
  fx: Fx;
  t: number;
  looks: BallLook[];
  current: number; // ball id whose turn it is (-1 none)
  aim: Aim | null;
  showTurnRing: boolean;
  /** Finger drag marker in CSS pixels (anchor sx,sy -> finger x,y). */
  touch: TouchMark | null;
  /** 0 = day, 1 = full night (fades in between). */
  night?: number;
  /** 0..1 lightning flash brightness. */
  lightning?: number;
}

export interface TouchMark {
  sx: number;
  sy: number;
  x: number;
  y: number;
  power: number;
  alpha: number;
  color: string;
}

const FONT = '"Lilita One", "Arial Rounded MT Bold", system-ui, sans-serif';

function shapePath(ctx: Ctx, s: Shape) {
  ctx.beginPath();
  if ('rect' in s) {
    const [x, y, w, h] = s.rect;
    ctx.rect(x, y, w, h);
  } else if ('circle' in s) {
    ctx.arc(s.circle[0], s.circle[1], s.circle[2], 0, Math.PI * 2);
  } else {
    polyPath(ctx, s.poly, false);
  }
}

function polyPath(ctx: Ctx, pts: Pt[], begin = true) {
  if (begin) ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function shapeBounds(s: Shape): [number, number, number, number] {
  if ('rect' in s) return s.rect;
  if ('circle' in s) return [s.circle[0] - s.circle[2], s.circle[1] - s.circle[2], s.circle[2] * 2, s.circle[2] * 2];
  const xs = s.poly.map((p) => p[0]);
  const ys = s.poly.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
}

export class Renderer {
  canvas: HTMLCanvasElement;
  ctx: Ctx;
  view: View = { s: 1, ox: 0, oy: 0, w: 1, h: 1, dpr: 1 };
  private staticLayer: HTMLCanvasElement;
  private staticKey = '';
  private trails = new Map<number, { x: number; y: number }[]>();
  private lightCanvas: HTMLCanvasElement | null = null;
  /** Milliseconds the last lighting pass took (for perf checks). */
  lastLightMs = 0;
  private bumperHit: number[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.staticLayer = document.createElement('canvas');
  }

  resize(cssW: number, cssH: number, dpr: number, padTop: number, padBottom: number) {
    const availH = cssH - padTop - padBottom;
    const s = Math.min(cssW / (WORLD_W + 8), availH / (WORLD_H + 8));
    const ox = (cssW - WORLD_W * s) / 2;
    const oy = padTop + (availH - WORLD_H * s) / 2;
    this.view = { s, ox, oy, w: cssW, h: cssH, dpr };
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
    this.staticKey = '';
  }

  toWorld(px: number, py: number): [number, number] {
    const v = this.view;
    return [(px - v.ox) / v.s, (py - v.oy) / v.s];
  }

  resetTrails() {
    this.trails.clear();
    this.bumperHit = [];
  }

  hitBumperNear(world: World, x: number, y: number, t: number) {
    world.bumpers.forEach((b, i) => {
      if (Math.hypot(b.x - x, b.y - y) < b.r + 4) this.bumperHit[i] = t;
    });
  }

  private worldTransform(ctx: Ctx, sx = 0, sy = 0) {
    const v = this.view;
    ctx.setTransform(v.dpr * v.s, 0, 0, v.dpr * v.s, v.dpr * (v.ox + sx), v.dpr * (v.oy + sy));
  }

  // ---------------------------------------------------------------- static layer

  private buildStatic(hole: HoleDef, theme: Theme) {
    const c = this.staticLayer;
    c.width = this.canvas.width;
    c.height = this.canvas.height;
    const ctx = c.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    this.worldTransform(ctx);
    drawBackdrop(ctx, theme);
    for (const d of hole.decor ?? []) if (!isAnimatedDecor(d.k) && !d.over && !isCourseDecor(d.k)) drawDecor(ctx, d, 0, theme);
    drawCourse(ctx, hole, theme);
    for (const d of hole.decor ?? []) if (!isAnimatedDecor(d.k) && !d.over && isCourseDecor(d.k)) drawDecor(ctx, d, 0, theme);
  }

  // ---------------------------------------------------------------- frame

  render(f: FrameState) {
    const { world, fx, t } = f;
    const hole = world.hole;
    const theme = THEMES[hole.theme];
    const key = `${hole.name}|${this.canvas.width}x${this.canvas.height}`;
    if (key !== this.staticKey) {
      this.buildStatic(hole, theme);
      this.staticKey = key;
    }
    const ctx = this.ctx;
    const [sx, sy] = fx.shakeOffset();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.staticLayer, sx * this.view.dpr, sy * this.view.dpr);
    this.worldTransform(ctx, sx, sy);

    // animated scenery
    for (const d of hole.decor ?? []) if (isAnimatedDecor(d.k) && !d.over) drawDecor(ctx, d, t, theme);
    drawZonesAnimated(ctx, world, t);
    for (const o of world.obstacles) drawObstacleUnder(ctx, o, t, theme);
    drawBumpers(ctx, hole.bumpers ?? [], t, this.bumperHit);

    // aim guide sits under the balls
    if (f.aim) this.drawAim(ctx, world, f.aim, f.looks[f.aim.ball]?.color ?? '#fff');

    // trails
    for (const b of world.balls) {
      let tr = this.trails.get(b.id);
      if (!tr) this.trails.set(b.id, (tr = []));
      const moving = b.state === 'live' && !b.resting && Math.hypot(b.vel.x, b.vel.y) > 60;
      if (moving) tr.push({ x: b.pos.x, y: b.pos.y });
      if (!moving || tr.length > 14) tr.shift();
      if (b.state !== 'live') tr.length = 0;
      if (tr.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < tr.length; i++) {
          ctx.strokeStyle = hexA(f.looks[b.id]?.color ?? '#fff', (i / tr.length) * 0.45);
          ctx.lineWidth = BALL_R * 1.6 * (i / tr.length);
          ctx.beginPath();
          ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
          ctx.lineTo(tr[i].x, tr[i].y);
          ctx.stroke();
        }
      }
    }

    // turn indicator ring
    const cur = world.balls[f.current];
    if (f.showTurnRing && cur && cur.state === 'live' && cur.resting) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.strokeStyle = hexA(f.looks[cur.id].color, 0.5 + 0.4 * pulse);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cur.pos.x, cur.pos.y, BALL_R + 6 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      // bouncing chevron
      const by = cur.pos.y - 24 - Math.abs(Math.sin(t * 4)) * 6;
      ctx.fillStyle = f.looks[cur.id].color;
      ctx.strokeStyle = OL;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cur.pos.x - 7, by - 6);
      ctx.lineTo(cur.pos.x + 7, by - 6);
      ctx.lineTo(cur.pos.x, by + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (const b of world.balls) {
      if (b.state === 'live' || b.state === 'sinking') drawBall(ctx, b.pos.x, b.pos.y, f.looks[b.id]?.color ?? '#fff', b.spin, b.state === 'sinking' ? Math.max(0.2, b.timer / 0.4) : 1);
    }

    for (const o of world.obstacles) drawObstacleOver(ctx, o, t, world);
    for (const d of hole.decor ?? []) if (d.over) drawDecor(ctx, d, t, theme);

    // flag
    const near = world.balls.some((b) => b.state === 'live' && Math.hypot(b.pos.x - world.cup.x, b.pos.y - world.cup.y) < 70);
    drawFlag(ctx, world.cup.x, world.cup.y, theme.flag, t, near ? 0.35 : 1);

    drawFx(ctx, fx, 'parts');

    // lighting: darkness with pools of light at night, soft glows by day
    const night = f.night ?? 0;
    const t0 = performance.now();
    const lights = collectLights(world, { looks: f.looks, t, bumperHit: this.bumperHit, parts: fx.parts });
    if (night > 0.01) this.drawLamps(ctx, hole, night, t);
    this.drawLighting(ctx, lights, night, f.lightning ?? 0, sx, sy);
    this.lastLightMs = performance.now() - t0;

    this.worldTransform(ctx, sx, sy);
    drawFx(ctx, fx, 'popups');

    if (f.touch) this.drawTouch(ctx, f.touch);

    if (fx.flash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(255,255,255,${fx.flash * 0.5})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  /** Little lamp posts glowing on the course's outer corners. */
  private drawLamps(ctx: Ctx, hole: HoleDef, night: number, t: number) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, night * 1.2);
    lampSpots(hole).forEach(([x, y], n) => {
      circle(ctx, x, y, 5.5, '#3a3226', OL, 1.5);
      const b = 0.85 + 0.15 * Math.sin(t * 9 + n * 2.1) * Math.sin(t * 5.7 + n);
      circle(ctx, x, y, 3.6, `rgba(255,${210 + Math.floor(30 * b)},150,1)`, null);
    });
    ctx.restore();
  }

  /** Composite darkness + light pools (night) and additive coloured glow (always, gently by day). */
  private drawLighting(ctx: Ctx, lights: Light[], night: number, lightning: number, sx: number, sy: number) {
    const v = this.view;
    if (night > 0.01) {
      const scale = 0.5;
      const W = Math.max(1, Math.ceil(this.canvas.width * scale));
      const H = Math.max(1, Math.ceil(this.canvas.height * scale));
      if (!this.lightCanvas) this.lightCanvas = document.createElement('canvas');
      const lc = this.lightCanvas;
      if (lc.width !== W || lc.height !== H) {
        lc.width = W;
        lc.height = H;
      }
      const l = lc.getContext('2d')!;
      l.globalCompositeOperation = 'source-over';
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.clearRect(0, 0, W, H);
      const dark = 0.84 * night * (1 - lightning * 0.85);
      l.fillStyle = `rgba(6,8,34,${dark.toFixed(3)})`;
      l.fillRect(0, 0, W, H);
      l.globalCompositeOperation = 'destination-out';
      const k = v.dpr * scale;
      l.setTransform(k * v.s, 0, 0, k * v.s, k * (v.ox + sx), k * (v.oy + sy));
      for (const L of lights) {
        const a = Math.min(1, L.i);
        if (a <= 0.02 || L.r <= 1) continue;
        const g = l.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        g.addColorStop(0, `rgba(0,0,0,${a.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(0,0,0,${(a * 0.6).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        l.fillStyle = g;
        l.beginPath();
        l.arc(L.x, L.y, L.r, 0, Math.PI * 2);
        l.fill();
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(lc, 0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }
    // coloured glow (additive)
    const strength = 0.22 + 0.78 * night;
    ctx.save();
    this.worldTransform(ctx, sx, sy);
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const a = L.i * (L.nightOnly ? night : strength) * 0.36;
      if (a < 0.012 || L.r <= 1) continue;
      const r = L.r * 0.85;
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, r);
      g.addColorStop(0, hexA(L.color, Math.min(0.85, a)));
      g.addColorStop(1, hexA(L.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(L.x, L.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (L.dot && night > 0.05) {
        ctx.fillStyle = `rgba(255,255,230,${Math.min(1, L.i * night).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(L.x, L.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Screen-space slingshot marker: where the finger went down, where it is now. */
  private drawTouch(ctx: Ctx, m: TouchMark) {
    const dpr = this.view.dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = m.alpha;
    const col = `hsl(${120 - 120 * m.power}, 95%, 55%)`;
    const dx = m.x - m.sx;
    const dy = m.y - m.sy;
    const len = Math.hypot(dx, dy);
    // elastic band
    if (len > 4) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(43,29,58,0.55)';
      ctx.lineWidth = 9 - m.power * 4;
      ctx.beginPath();
      ctx.moveTo(m.sx, m.sy);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 5 - m.power * 2.5;
      ctx.stroke();
    }
    // anchor: where you first touched
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(43,29,58,0.8)';
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(m.sx, m.sy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.sx, m.sy, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(m.sx - 6, m.sy);
    ctx.lineTo(m.sx + 6, m.sy);
    ctx.moveTo(m.sx, m.sy - 6);
    ctx.lineTo(m.sx, m.sy + 6);
    ctx.stroke();
    // finger dot + power label
    if (len > 4) {
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(43,29,58,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = `15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      const label = `${Math.round(m.power * 100)}%`;
      const ly = m.y - 26;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(43,29,58,0.95)';
      ctx.strokeText(label, m.x, ly);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, m.x, ly);
    }
    ctx.restore();
  }

  private drawAim(ctx: Ctx, world: World, aim: Aim, color: string) {
    const b = world.balls[aim.ball];
    if (!b) return;
    const p = aim.power;
    // power ring
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, BALL_R + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `hsl(${120 - 120 * p}, 95%, 55%)`;
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, BALL_R + 9, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();

    // pull-back rubber band
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(b.pos.x, b.pos.y);
    ctx.lineTo(b.pos.x - aim.dx * (20 + p * 50), b.pos.y - aim.dy * (20 + p * 50));
    ctx.stroke();
    ctx.setLineDash([]);

    // trajectory dots with a single wall bounce preview
    const total = 30 + p * 230;
    let x = b.pos.x;
    let y = b.pos.y;
    let dx = aim.dx;
    let dy = aim.dy;
    let travelled = 0;
    let bounced = 0;
    const step = 3;
    let nextDot = 14;
    while (travelled < total && bounced < 2) {
      x += dx * step;
      y += dy * step;
      travelled += step;
      const hit = wallHit(world, x, y);
      if (hit) {
        const vn = dx * hit[0] + dy * hit[1];
        if (vn < 0) {
          dx -= 2 * vn * hit[0];
          dy -= 2 * vn * hit[1];
          bounced++;
        }
      }
      if (travelled >= nextDot) {
        nextDot += 12;
        const k = 1 - travelled / total;
        circle(ctx, x, y, 1.5 + 2.2 * k, hexA(bounced ? '#ffffff' : color, (bounced ? 0.45 : 0.95) * (0.3 + 0.7 * k)), 'rgba(0,0,0,0.25)', 1);
      }
    }
  }
}

function wallHit(world: World, x: number, y: number): [number, number] | null {
  const minD = BALL_R + WALL_HW;
  for (const s of world.walls) {
    const ex = s.bx - s.ax;
    const ey = s.by - s.ay;
    const l2 = ex * ex + ey * ey;
    let u = ((x - s.ax) * ex + (y - s.ay) * ey) / l2;
    u = Math.max(0, Math.min(1, u));
    const dx = x - (s.ax + ex * u);
    const dy = y - (s.ay + ey * u);
    const d = Math.hypot(dx, dy);
    if (d < minD && d > 0) return [dx / d, dy / d];
  }
  for (const c of world.bumpers) {
    const dx = x - c.x;
    const dy = y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < BALL_R + c.r && d > 0) return [dx / d, dy / d];
  }
  return null;
}

export function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
}

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

/**
 * Paint a hole's static art (backdrop, props, turf, zones, walls) into an offscreen canvas
 * covering world rect (x0, y0, w, h). Used as the floor texture for 3D replays.
 */
export function renderCourseTexture(
  hole: HoleDef, x0: number, y0: number, w: number, h: number, scale: number, skip?: Set<DecorDef>,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const ctx = c.getContext('2d')!;
  const theme = THEMES[hole.theme];
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
  drawBackdrop(ctx, theme);
  for (const d of hole.decor ?? []) if (!d.over && !isCourseDecor(d.k) && !skip?.has(d)) drawDecor(ctx, d, 0, theme);
  drawCourse(ctx, hole, theme);
  for (const d of hole.decor ?? []) if (!d.over && isCourseDecor(d.k) && !skip?.has(d)) drawDecor(ctx, d, 0, theme);
  return c;
}

/**
 * Paint one prop on its own transparent canvas (trimmed to its pixels) so the 3D replay can
 * stand it up as a cut-out. Returns the canvas plus its size and anchor in world units.
 */
export function paintDecorCanvas(d: DecorDef, theme: Theme, scale: number): { canvas: HTMLCanvasElement; w: number; h: number; ax: number; ay: number } | null {
  const R = 90; // world units painted around the prop's origin
  const size = Math.round(R * 2 * scale);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(scale, 0, 0, scale, R * scale, R * scale);
  drawDecor(ctx, { ...d, x: 0, y: 0 }, 0, theme);
  const px = ctx.getImageData(0, 0, size, size).data;
  let x0 = size;
  let y0 = size;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (px[(y * size + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const pad = 2;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(size - 1, x1 + pad);
  y1 = Math.min(size - 1, y1 + pad);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  // anchor = where the prop's origin sits inside the trimmed image, in world units
  return { canvas: out, w: out.width / scale, h: out.height / scale, ax: (R * scale - x0) / scale, ay: (R * scale - y0) / scale };
}

/** Paint a single bumper's top-down art centred in a square canvas (3D bumper caps). */
export function paintBumperCanvas(b: BumperDef, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d')!;
  const k = px / (b.r * 2.3);
  ctx.setTransform(k, 0, 0, k, px / 2 - b.p[0] * k, px / 2 - b.p[1] * k);
  // draw without the drop shadow: temporarily paint just this bumper
  drawBumpers(ctx, [b], 9, []);
  return c;
}

const COURSE_DECOR = new Set(['clownface', 'dinohead', 'footprint', 'igloo', 'tracks', 'saloon', 'castlegate', 'pyramidface', 'chimney', 'fireplace', 'road', 'manhole', 'hut', 'checkline', 'ladder', 'snake', 'clockface']);
const isCourseDecor = (k: string) => COURSE_DECOR.has(k);

// ------------------------------------------------------------------ backdrops

function drawBackdrop(ctx: Ctx, th: Theme) {
  const r = mulberry(th.id.length * 97 + th.id.charCodeAt(0));
  const W = X1 - X0;
  const H = Y1 - Y0;
  ctx.fillStyle = th.bg;
  ctx.fillRect(X0, Y0, W, H);
  switch (th.id) {
    case 'meadow':
    case 'windmill': {
      if (th.id === 'windmill') {
        // tulip-field rows
        const rows = ['#ff6fb5', '#ffd23f', '#ff3e6c', '#ffffff', '#c77dff'];
        for (let i = 0, y = Y0; y < Y1; y += 26, i++) {
          ctx.fillStyle = i % 2 ? th.bg2 : th.bg;
          ctx.fillRect(X0, y, W, 26);
          if (i % 2 === 0) {
            ctx.fillStyle = hexA(rows[(i / 2) % rows.length], 0.55);
            for (let x = X0; x < X1; x += 9) ctx.fillRect(x, y + 9 + Math.sin(x) * 2, 5, 6);
          }
        }
      } else {
        for (let i = 0; i < 500; i++) {
          ctx.strokeStyle = r() > 0.5 ? th.bg2 : shade(th.bg, 0.06);
          ctx.lineWidth = 1.5;
          const x = X0 + r() * W;
          const y = Y0 + r() * H;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 2, y - 6);
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + 4, y - 5);
          ctx.stroke();
        }
      }
      break;
    }
    case 'pirate': {
      for (let i = 0; i < 160; i++) {
        const x = X0 + r() * W;
        const y = Y0 + r() * H;
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 8 + r() * 8, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    }
    case 'candy': {
      for (let i = 0; i < 90; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 6 + r() * 14, hexA('#ffffff', 0.25), null);
      break;
    }
    case 'haunted': {
      const g = ctx.createLinearGradient(0, Y0, 0, Y1);
      g.addColorStop(0, '#140d26');
      g.addColorStop(1, th.bg2);
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      for (let i = 0; i < 30; i++) ellipse(ctx, X0 + r() * W, Y0 + r() * H, 40 + r() * 60, 12 + r() * 14, 'rgba(200,190,255,0.05)', null);
      break;
    }
    case 'volcano': {
      ctx.lineCap = 'round';
      for (let i = 0; i < 30; i++) {
        let x = X0 + r() * W;
        let y = Y0 + r() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += (r() - 0.5) * 50;
          y += (r() - 0.5) * 50;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(255,90,20,0.25)';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,160,40,0.7)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      break;
    }
    case 'space': {
      const g = ctx.createRadialGradient(200, 360, 50, 200, 360, 700);
      g.addColorStop(0, '#1d1a5a');
      g.addColorStop(1, '#05061a');
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      for (let i = 0; i < 8; i++) {
        const nx = X0 + r() * W;
        const ny = Y0 + r() * H;
        const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, 120);
        ng.addColorStop(0, r() > 0.5 ? 'rgba(199,125,255,0.18)' : 'rgba(94,255,225,0.12)');
        ng.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ng;
        ctx.fillRect(nx - 120, ny - 120, 240, 240);
      }
      break;
    }
    case 'jungle': {
      for (let i = 0; i < 140; i++) {
        ctx.save();
        ctx.translate(X0 + r() * W, Y0 + r() * H);
        ctx.rotate(r() * 6.3);
        ellipse(ctx, 0, 0, 18 + r() * 14, 6 + r() * 4, r() > 0.5 ? '#1a5c2c' : '#2a8040', null);
        ctx.restore();
      }
      break;
    }
    case 'carnival': {
      ctx.save();
      ctx.translate(200, 360);
      for (let i = 0; i < 32; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 1400, (i / 32) * Math.PI * 2, ((i + 1) / 32) * Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#e8323f' : '#fff3e0';
        ctx.fill();
      }
      ctx.restore();
      break;
    }
    case 'persian': {
      // a Persian carpet: lattice of medallions on deep crimson
      for (let row = 0, y = Y0; y < Y1; y += 64, row++) {
        for (let x = X0 + (row % 2) * 40; x < X1; x += 80) {
          ctx.save();
          ctx.translate(x, y);
          poly(ctx, [0, -30, 34, 0, 0, 30, -34, 0], '#1b2a6b', '#d4a017', 2);
          poly(ctx, [0, -18, 20, 0, 0, 18, -20, 0], '#a3243b', null);
          ctx.fillStyle = '#f2c14e';
          for (let k = 0; k < 8; k++) {
            ctx.rotate(Math.PI / 4);
            ctx.fillRect(-1.2, -9, 2.4, 9);
          }
          circle(ctx, 0, 0, 3, '#fff6dc', null);
          ctx.restore();
          circle(ctx, x + 40, y, 2.2, '#f2c14e', null);
        }
      }
      break;
    }
    case 'desert': {
      ctx.strokeStyle = th.bg2;
      ctx.lineWidth = 6;
      for (let y = Y0; y < Y1; y += 34) {
        ctx.beginPath();
        for (let x = X0; x <= X1; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.02 + y) * 8);
        ctx.stroke();
      }
      for (let i = 0; i < 120; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 1.5 + r() * 2, 'rgba(120,80,30,0.35)', null);
      break;
    }
    case 'arctic': {
      for (let i = 0; i < 40; i++) ellipse(ctx, X0 + r() * W, Y0 + r() * H, 40 + r() * 50, 12 + r() * 12, 'rgba(140,190,225,0.22)', null);
      for (let i = 0; i < 200; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 1 + r(), 'rgba(255,255,255,0.9)', null);
      break;
    }
    case 'reef': {
      const g = ctx.createLinearGradient(0, Y0, 0, Y1);
      g.addColorStop(0, '#0e6fa0');
      g.addColorStop(1, '#063a5c');
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 9; i++) {
        const x = X0 + r() * W;
        ctx.beginPath();
        ctx.moveTo(x, Y0);
        ctx.lineTo(x + 60, Y0);
        ctx.lineTo(x - 140, Y1);
        ctx.lineTo(x - 220, Y1);
        ctx.closePath();
        ctx.fill();
      }
      for (let i = 0; i < 80; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 1 + r() * 2, 'rgba(255,255,255,0.15)', null);
      break;
    }
    case 'western': {
      ctx.strokeStyle = 'rgba(120,60,20,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 60; i++) {
        let x = X0 + r() * W;
        let y = Y0 + r() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          x += (r() - 0.5) * 30;
          y += (r() - 0.5) * 30;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 70; i++) ellipse(ctx, X0 + r() * W, Y0 + r() * H, 3 + r() * 4, 2 + r() * 2, 'rgba(150,80,30,0.4)', null);
      break;
    }
    case 'factory': {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let x = X0; x < X1; x += 16) for (let y = Y0; y < Y1; y += 16) {
        ctx.save();
        ctx.translate(x + ((y / 16) % 2) * 8, y);
        ctx.rotate(0.6);
        ctx.fillRect(-4, -1.2, 8, 2.4);
        ctx.restore();
      }
      break;
    }
    case 'castle': {
      for (let i = 0; i < 300; i++) {
        ctx.strokeStyle = r() > 0.5 ? th.bg2 : '#78a058';
        ctx.lineWidth = 1.5;
        const x = X0 + r() * W;
        const y = Y0 + r() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y - 6);
        ctx.stroke();
      }
      for (let i = 0; i < 40; i++) ellipse(ctx, X0 + r() * W, Y0 + r() * H, 8 + r() * 8, 5 + r() * 4, '#9a9a8a', 'rgba(60,60,50,0.4)', 1);
      break;
    }
    case 'sky': {
      const g = ctx.createLinearGradient(0, Y0, 0, Y1);
      g.addColorStop(0, '#4aa8ff');
      g.addColorStop(1, '#d6efff');
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      for (let i = 0; i < 26; i++) {
        const x = X0 + r() * W;
        const y = Y0 + r() * H;
        const s = 0.6 + r();
        circle(ctx, x - 16 * s, y, 12 * s, 'rgba(255,255,255,0.8)', null);
        circle(ctx, x, y - 6 * s, 16 * s, 'rgba(255,255,255,0.8)', null);
        circle(ctx, x + 16 * s, y, 12 * s, 'rgba(255,255,255,0.8)', null);
      }
      break;
    }
    case 'xmas': {
      for (let i = 0; i < 160; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 2 + r() * 3, 'rgba(255,255,255,0.35)', null);
      ctx.strokeStyle = 'rgba(255,215,63,0.35)';
      ctx.lineWidth = 2;
      for (let y = Y0; y < Y1; y += 90) {
        ctx.beginPath();
        for (let x = X0; x <= X1; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.03) * 10);
        ctx.stroke();
      }
      break;
    }
    case 'street': {
      // pavement slabs
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1.5;
      for (let x = X0; x < X1; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, Y0);
        ctx.lineTo(x, Y1);
        ctx.stroke();
      }
      for (let y = Y0; y < Y1; y += 36) {
        ctx.beginPath();
        ctx.moveTo(X0, y);
        ctx.lineTo(X1, y);
        ctx.stroke();
      }
      break;
    }
    case 'zen': {
      // raked gravel ripples
      ctx.strokeStyle = 'rgba(160,120,100,0.25)';
      ctx.lineWidth = 1.5;
      for (let y = Y0; y < Y1; y += 10) {
        ctx.beginPath();
        for (let x = X0; x <= X1; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.02 + y * 0.05) * 3);
        ctx.stroke();
      }
      break;
    }
    case 'kitchen': {
      for (let y = Y0, row = 0; y < Y1; y += 30, row++) for (let x = X0 + (row % 2) * 30; x < X1; x += 60) {
        ctx.fillStyle = th.bg2;
        ctx.fillRect(x, y, 30, 30);
      }
      break;
    }
    case 'hive': {
      ctx.strokeStyle = 'rgba(150,90,0,0.35)';
      ctx.lineWidth = 2;
      const R = 18;
      const hw = R * Math.sqrt(3);
      for (let row = 0, y = Y0; y < Y1; y += R * 1.5, row++) {
        for (let x = X0 + (row % 2) * (hw / 2); x < X1; x += hw) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = -Math.PI / 2 + (k * Math.PI) / 3;
            ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }
    case 'lab': {
      for (let i = 0; i < 6; i++) {
        const x = X0 + r() * W;
        const y = Y0 + r() * H;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 140);
        g.addColorStop(0, 'rgba(125,255,90,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 140, y - 140, 280, 280);
      }
      ctx.strokeStyle = 'rgba(125,255,90,0.12)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 25; i++) {
        let x = X0 + r() * W;
        let y = Y0 + r() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          if (k % 2) x += (r() - 0.5) * 80;
          else y += (r() - 0.5) * 80;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'tornado': {
      const g = ctx.createLinearGradient(0, Y0, 0, Y1);
      g.addColorStop(0, '#6b7a4a');
      g.addColorStop(1, th.bg);
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      for (let y = Y0; y < Y1; y += 22) {
        ctx.fillStyle = (y / 22) % 2 ? 'rgba(255,230,120,0.12)' : 'rgba(0,0,0,0.06)';
        ctx.fillRect(X0, y, W, 11);
      }
      break;
    }
    case 'rock': {
      for (let i = 0; i < 8; i++) {
        const x = X0 + r() * W;
        const y = Y0 + r() * H;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 160);
        g.addColorStop(0, i % 2 ? 'rgba(233,69,96,0.18)' : 'rgba(94,255,225,0.12)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 160, y - 160, 320, 320);
      }
      break;
    }
    case 'toy': {
      // playroom rug with stripes and polka dots
      for (let y = Y0; y < Y1; y += 40) {
        ctx.fillStyle = (y / 40) % 2 ? th.bg2 : th.bg;
        ctx.fillRect(X0, y, W, 40);
      }
      for (let i = 0; i < 120; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 3 + r() * 4, ['rgba(255,62,108,0.3)', 'rgba(59,140,255,0.3)', 'rgba(47,221,111,0.3)'][i % 3], null);
      break;
    }
    case 'tiki': {
      // ocean with surf lines
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      for (let y = Y0; y < Y1; y += 22) {
        ctx.beginPath();
        for (let x = X0; x <= X1; x += 14) ctx.lineTo(x, y + Math.sin(x * 0.05 + y) * 4);
        ctx.stroke();
      }
      break;
    }
    case 'alien': {
      // corn field rows
      for (let x = X0; x < X1; x += 14) {
        ctx.fillStyle = (x / 14) % 2 ? th.bg2 : '#4a7a33';
        ctx.fillRect(x, Y0, 7, H);
      }
      break;
    }
    case 'raceway': {
      for (let y = Y0; y < Y1; y += 40) {
        ctx.fillStyle = (y / 40) % 2 ? th.bg2 : th.bg;
        ctx.fillRect(X0, y, W, 40);
      }
      break;
    }
    case 'board': {
      // wooden table
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let y = Y0; y < Y1; y += 30) {
        ctx.beginPath();
        ctx.moveTo(X0, y + Math.sin(y) * 3);
        ctx.lineTo(X1, y + Math.cos(y) * 3);
        ctx.stroke();
      }
      break;
    }
    case 'maze': {
      // sandy stone path with paving
      ctx.strokeStyle = 'rgba(150,130,90,0.35)';
      ctx.lineWidth = 1.5;
      for (let y = Y0, row = 0; y < Y1; y += 24, row++) for (let x = X0 + (row % 2) * 18; x < X1; x += 36) ctx.strokeRect(x, y, 36, 24);
      break;
    }
    case 'fairy': {
      for (let i = 0; i < 120; i++) {
        ctx.save();
        ctx.translate(X0 + r() * W, Y0 + r() * H);
        ctx.rotate(r() * 6.3);
        ellipse(ctx, 0, 0, 14 + r() * 10, 5 + r() * 3, r() > 0.5 ? '#244231' : '#2f5a3e', null);
        ctx.restore();
      }
      for (let i = 0; i < 80; i++) circle(ctx, X0 + r() * W, Y0 + r() * H, 1 + r() * 1.5, 'rgba(255,220,250,0.5)', null);
      break;
    }
    case 'planets': {
      const g = ctx.createRadialGradient(200, 360, 40, 200, 360, 800);
      g.addColorStop(0, '#3a1f7a');
      g.addColorStop(1, '#0a0520');
      ctx.fillStyle = g;
      ctx.fillRect(X0, Y0, W, H);
      break;
    }
    case 'piano': {
      // giant keyboard frame
      for (let x = X0; x < X1; x += 30) {
        ctx.fillStyle = '#f8f9fa';
        ctx.fillRect(x, Y0, 28, H);
      }
      for (let x = X0 + 20; x < X1; x += 30) {
        if (((x - X0) / 30) % 7 === 2 || ((x - X0) / 30) % 7 === 6) continue;
        ctx.fillStyle = '#1b1b1f';
        ctx.fillRect(x, Y0, 16, H);
      }
      ctx.fillStyle = 'rgba(20,20,25,0.55)';
      ctx.fillRect(X0, Y0, W, H);
      break;
    }
    case 'clock': {
      ctx.strokeStyle = 'rgba(184,134,11,0.25)';
      for (let i = 0; i < 14; i++) {
        const cx = X0 + r() * W;
        const cy = Y0 + r() * H;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 20 + r() * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'neon': {
      ctx.strokeStyle = 'rgba(160,60,255,0.25)';
      ctx.lineWidth = 1;
      for (let x = X0; x < X1; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, Y0);
        ctx.lineTo(x, Y1);
        ctx.stroke();
      }
      for (let y = Y0; y < Y1; y += 24) {
        ctx.beginPath();
        ctx.moveTo(X0, y);
        ctx.lineTo(X1, y);
        ctx.stroke();
      }
      break;
    }
  }
}

// ------------------------------------------------------------------ course

function areas(hole: HoleDef): Pt[][] {
  return [hole.outer, ...(hole.extraAreas ?? []).map((a) => a.outer)];
}

function drawCourse(ctx: Ctx, hole: HoleDef, th: Theme) {
  const all = areas(hole);
  // drop shadow
  ctx.save();
  ctx.translate(3, 9);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (const a of all) {
    polyPath(ctx, a);
    ctx.fill();
  }
  ctx.restore();

  if (th.id === 'pirate') {
    // sandy beach around the island course
    ctx.lineJoin = 'round';
    for (const a of all) {
      polyPath(ctx, a);
      ctx.strokeStyle = '#f2d08a';
      ctx.lineWidth = 46;
      ctx.stroke();
    }
  }

  // turf
  ctx.save();
  ctx.beginPath();
  for (const a of all) polyPath(ctx, a, false);
  ctx.clip();
  ctx.fillStyle = th.turf;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = th.turf2;
  if (th.id === 'space') {
    // metal floor plates
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < WORLD_W; x += 40) for (let y = 0; y < WORLD_H; y += 40) {
      ctx.fillStyle = (x / 40 + y / 40) % 2 ? th.turf : th.turf2;
      ctx.fillRect(x, y, 40, 40);
      ctx.strokeRect(x + 1, y + 1, 38, 38);
      circle(ctx, x + 5, y + 5, 1.2, 'rgba(255,255,255,0.35)', null);
      circle(ctx, x + 35, y + 35, 1.2, 'rgba(255,255,255,0.35)', null);
    }
  } else if (th.id === 'candy') {
    for (let y = -WORLD_W; y < WORLD_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y + WORLD_W);
      ctx.lineTo(WORLD_W, y + WORLD_W + 20);
      ctx.lineTo(0, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  } else if (th.id === 'arctic') {
    // glassy ice with cracks and sheen
    const r = mulberry(8);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 22; i++) {
      let x = r() * WORLD_W;
      let y = r() * WORLD_H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (r() - 0.5) * 50;
        y += (r() - 0.5) * 50;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = -WORLD_W; y < WORLD_H; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y + WORLD_W * 0.6);
      ctx.lineTo(WORLD_W, y + WORLD_W * 0.6 + 14);
      ctx.lineTo(0, y + 14);
      ctx.closePath();
      ctx.fill();
    }
  } else if (th.id === 'neon') {
    ctx.strokeStyle = 'rgba(0,240,255,0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < WORLD_W; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD_H; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
  } else if (th.id === 'board') {
    for (let x = 0; x < WORLD_W; x += 40) for (let y = 0; y < WORLD_H; y += 40) {
      ctx.fillStyle = (x / 40 + y / 40) % 2 ? th.turf2 : th.turf;
      ctx.fillRect(x, y, 40, 40);
    }
  } else if (th.id === 'raceway' || th.id === 'tiki') {
    const r = mulberry(21);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = th.id === 'tiki' ? (r() > 0.5 ? 'rgba(200,160,80,0.35)' : 'rgba(255,250,220,0.5)') : r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(r() * WORLD_W, r() * WORLD_H, 1.5, 1.5);
    }
  } else if (th.id === 'alien') {
    for (let x = 0; x < WORLD_W; x += 12) {
      ctx.fillStyle = (x / 12) % 2 ? th.turf2 : th.turf;
      ctx.fillRect(x, 0, 12, WORLD_H);
    }
  } else if (th.id === 'planets') {
    ctx.strokeStyle = 'rgba(155,140,255,0.15)';
    ctx.lineWidth = 1;
    for (let x = 0; x < WORLD_W; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD_H; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
  } else if (th.id === 'lab') {
    ctx.strokeStyle = 'rgba(40,60,80,0.25)';
    ctx.lineWidth = 1.2;
    for (let x = 0; x < WORLD_W; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD_H; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
  } else if (th.id === 'factory') {
    for (let y = 0; y < WORLD_H; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < WORLD_W; x += 14) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 14) % 2 ? 0.7 : -0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(-3.5, -1, 7, 2);
      ctx.restore();
    }
  } else {
    // classic mowing stripes
    for (let y = 0; y < WORLD_H; y += 56) ctx.fillRect(0, y, WORLD_W, 28);
    if (th.id === 'persian') {
      // faint garden lattice
      ctx.strokeStyle = 'rgba(255,240,200,0.07)';
      ctx.lineWidth = 1;
      for (let k = -WORLD_H; k < WORLD_W + WORLD_H; k += 28) {
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k - WORLD_H, WORLD_H);
        ctx.moveTo(k - WORLD_H, 0);
        ctx.lineTo(k, WORLD_H);
        ctx.stroke();
      }
    }
    const r = mulberry(5);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 400; i++) ctx.fillRect(r() * WORLD_W, r() * WORLD_H, 1.2, 3);
  }
  for (const z of hole.zones ?? []) drawZoneStatic(ctx, z, th);
  // ambient occlusion along the walls
  ctx.lineJoin = 'round';
  for (const a of all) {
    polyPath(ctx, a);
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.lineWidth = 14;
    ctx.stroke();
  }
  // island shadows onto turf
  for (const isl of hole.islands ?? []) {
    ctx.save();
    ctx.translate(3, 6);
    polyPath(ctx, isl.pts);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // cup hole (flag is drawn later on top of balls)
  const [cx, cy] = hole.cup;
  circle(ctx, cx, cy + 1, CUP_R + 3, 'rgba(255,255,255,0.85)', null);
  const g = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, CUP_R);
  g.addColorStop(0, '#000');
  g.addColorStop(1, '#2a2a2a');
  circle(ctx, cx, cy, CUP_R, '#111', null);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, CUP_R, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, cx, cy + 3, CUP_R - 3, CUP_R - 5, 'rgba(255,255,255,0.08)', null);

  // tee pad
  const [tx, ty] = hole.tee;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rrect(ctx, tx - 18, ty - 12, 36, 24, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // islands
  for (const isl of hole.islands ?? []) drawIsland(ctx, isl, th);

  // perimeter walls
  for (const a of all) drawWallPath(ctx, a, true, th.wall, th.wallHi, th.wallLo, th.id);
  for (const isl of hole.islands ?? []) {
    if (isl.style !== 'hidden') drawWallPath(ctx, isl.pts, true, th.wall, th.wallHi, th.wallLo, th.id);
  }
  for (const w of hole.walls ?? []) drawFreeWall(ctx, w, th);
}

function drawWallPath(ctx: Ctx, pts: Pt[], closed: boolean, base: string, hi: string, lo: string, theme: string) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (closed) ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(0, 3);
  path();
  ctx.strokeStyle = lo;
  ctx.lineWidth = WALL_HW * 2 + 2;
  ctx.stroke();
  ctx.restore();
  path();
  ctx.strokeStyle = OL;
  ctx.lineWidth = WALL_HW * 2 + 2;
  ctx.stroke();
  path();
  ctx.strokeStyle = base;
  ctx.lineWidth = WALL_HW * 2 - 1;
  ctx.stroke();
  if (theme === 'carnival' || theme === 'xmas' || theme === 'raceway') {
    path();
    ctx.setLineDash([10, 10]);
    ctx.strokeStyle = '#e8323f';
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (theme === 'persian') {
    // gold-studded turquoise tilework
    path();
    ctx.setLineDash([3, 9]);
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([1, 11]);
    ctx.lineDashOffset = -6;
    ctx.strokeStyle = '#12205e';
    ctx.lineWidth = 3;
    path();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  } else if (theme === 'factory') {
    path();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = '#26282d';
    ctx.lineWidth = WALL_HW * 2 - 3;
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (theme === 'neon' || theme === 'rock' || theme === 'planets' || theme === 'fairy') {
    ctx.save();
    ctx.shadowColor = base;
    ctx.shadowBlur = 16;
    path();
    ctx.strokeStyle = base;
    ctx.lineWidth = WALL_HW * 2 - 3;
    ctx.stroke();
    ctx.restore();
  } else if (theme === 'castle') {
    path();
    ctx.setLineDash([9, 3]);
    ctx.strokeStyle = 'rgba(70,70,70,0.45)';
    ctx.lineWidth = WALL_HW * 2 - 3;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(0, -1.5);
  path();
  ctx.strokeStyle = hi;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  ctx.restore();
}

function drawFreeWall(ctx: Ctx, w: WallDef, th: Theme) {
  const pts: Pt[] = [w.a, w.b];
  if (w.style === 'licorice') {
    drawWallPath(ctx, pts, false, '#d6223a', '#ff7b8a', '#7a0f1e', 'candy');
    ctx.save();
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    ctx.moveTo(w.a[0], w.a[1]);
    ctx.lineTo(w.b[0], w.b[1]);
    ctx.strokeStyle = '#8f1023';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  } else if (w.style === 'bamboo') {
    drawWallPath(ctx, pts, false, '#7fb04a', '#c3e88d', '#3f6b1f', 'zen');
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    for (let k = 14; k < len; k += 20) {
      const x = w.a[0] + ((w.b[0] - w.a[0]) * k) / len;
      const y = w.a[1] + ((w.b[1] - w.a[1]) * k) / len;
      circle(ctx, x, y, 3.2, '#3f6b1f', null);
    }
  } else if (w.style === 'hedge') {
    drawWallPath(ctx, pts, false, '#2f7a35', '#58a85c', '#174d1d', 'maze');
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const r = mulberry(Math.floor(w.a[0] * 7 + w.a[1]));
    for (let k = 4; k < len; k += 7) {
      const x = w.a[0] + ((w.b[0] - w.a[0]) * k) / len + (r() - 0.5) * 4;
      const y = w.a[1] + ((w.b[1] - w.a[1]) * k) / len + (r() - 0.5) * 4;
      circle(ctx, x, y, 2.5 + r() * 1.5, r() > 0.5 ? '#3c9a44' : '#26662b', null);
    }
  } else if (w.style === 'plank' || w.style === 'fence') {
    drawWallPath(ctx, pts, false, w.style === 'fence' ? '#fff8e6' : '#b07a45', w.style === 'fence' ? '#ffffff' : '#d9a066', '#5a3a1e', th.id);
  } else {
    drawWallPath(ctx, pts, false, th.wall, th.wallHi, th.wallLo, th.id);
  }
}

function drawIsland(ctx: Ctx, isl: IslandDef, th: Theme) {
  if (isl.style === 'hidden') return;
  polyPath(ctx, isl.pts);
  let fill = th.island;
  switch (isl.style) {
    case 'rock':
      fill = '#5a4740';
      break;
    case 'hedge':
      fill = '#2f7a35';
      break;
    case 'metal':
      fill = '#8995ad';
      break;
    case 'stripe':
      fill = '#ff4757';
      break;
    case 'tile':
      fill = '#1f6fb2';
      break;
    case 'ice':
      fill = '#e6f6ff';
      break;
    case 'sandstone':
      fill = '#d9a75a';
      break;
    case 'castle':
      fill = '#9e9e9e';
      break;
    case 'neon':
      fill = '#2b1d6b';
      break;
    case 'fountain':
      fill = '#f1e4c3';
      break;
    case 'coral':
      fill = '#ff9a8b';
      break;
    case 'log':
    case 'crate':
      fill = '#8a5a32';
      break;
    case 'hex':
      fill = '#f5b81c';
      break;
    case 'lab':
      fill = '#546170';
      break;
    case 'key':
      fill = [1, 3, 6, 8, 10].includes(((isl.note ?? 0) % 12 + 12) % 12) ? '#1b1b1f' : '#fbfbfb';
      break;
    case 'block': {
      const pal = ['#ff3e6c', '#3b8cff', '#2fdd6f', '#ffd23f', '#b45cff'];
      fill = pal[Math.floor(isl.pts[0][0] + isl.pts[0][1]) % pal.length];
      break;
    }
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  polyPath(ctx, isl.pts);
  ctx.clip();
  const xs = isl.pts.map((p) => p[0]);
  const ys = isl.pts.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const r = mulberry(Math.floor(minX * 13 + minY));
  if (isl.style === 'hedge') {
    for (let i = 0; i < ((maxX - minX) * (maxY - minY)) / 60; i++) circle(ctx, minX + r() * (maxX - minX), minY + r() * (maxY - minY), 5 + r() * 4, r() > 0.5 ? '#37b24d' : '#2b8a3e', null);
  } else if (isl.style === 'rock') {
    for (let i = 0; i < 20; i++) ellipse(ctx, minX + r() * (maxX - minX), minY + r() * (maxY - minY), 6 + r() * 8, 4 + r() * 4, r() > 0.5 ? '#6b554c' : '#47362f', null);
    ctx.strokeStyle = 'rgba(255,120,40,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let x = minX;
    ctx.moveTo(x, (minY + maxY) / 2);
    while (x < maxX) {
      x += 12;
      ctx.lineTo(x, (minY + maxY) / 2 + (r() - 0.5) * (maxY - minY) * 0.6);
    }
    ctx.stroke();
  } else if (isl.style === 'metal') {
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    for (let x = minX - 20; x < maxX; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, maxY);
      ctx.lineTo(x + 8, maxY);
      ctx.lineTo(x + 8 + (maxY - minY), minY);
      ctx.lineTo(x + (maxY - minY), minY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (isl.style === 'stripe') {
    ctx.fillStyle = '#fff3e0';
    for (let x = minX; x < maxX; x += 24) ctx.fillRect(x, minY, 12, maxY - minY);
  } else if (isl.style === 'fountain') {
    // octagonal basin: tiled rim around turquoise water
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const inner = isl.pts.map(([x, y]) => [cx + (x - cx) * 0.72, cy + (y - cy) * 0.72] as Pt);
    polyPath(ctx, inner);
    ctx.fillStyle = '#2bb3c0';
    ctx.fill();
    ctx.strokeStyle = '#1f6fb2';
    ctx.lineWidth = 3;
    ctx.stroke();
    isl.pts.forEach(([x, y]) => circle(ctx, cx + (x - cx) * 0.86, cy + (y - cy) * 0.86, 2.2, '#1fa6a6', null));
    circle(ctx, cx, cy, 7, '#f1e4c3', OL, 1.5);
  } else if (isl.style === 'sandstone') {
    // pyramid: bricks plus a lit and a shaded face
    const g = ctx.createLinearGradient(minX, 0, maxX, 0);
    g.addColorStop(0, 'rgba(255,240,200,0.35)');
    g.addColorStop(0.5, 'rgba(255,240,200,0.05)');
    g.addColorStop(0.5, 'rgba(90,50,10,0.18)');
    g.addColorStop(1, 'rgba(90,50,10,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
    ctx.strokeStyle = 'rgba(120,75,25,0.5)';
    ctx.lineWidth = 1;
    for (let y = minY + 10, row = 0; y < maxY; y += 10, row++) {
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
      for (let x = minX + (row % 2) * 8; x < maxX; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
  } else if (isl.style === 'ice' || isl.style === 'castle') {
    const ice = isl.style === 'ice';
    ctx.strokeStyle = ice ? 'rgba(134,175,201,0.8)' : 'rgba(60,60,60,0.55)';
    ctx.lineWidth = 1.3;
    for (let y = minY, row = 0; y < maxY; y += 12, row++) {
      for (let x = minX + (row % 2) * 10; x < maxX; x += 20) {
        if (!ice) {
          ctx.fillStyle = r() > 0.5 ? '#a8a8a8' : '#8a8a8a';
          ctx.fillRect(x, y, 20, 12);
        }
        ctx.strokeRect(x, y, 20, 12);
      }
    }
  } else if (isl.style === 'coral') {
    for (let i = 0; i < ((maxX - minX) * (maxY - minY)) / 90; i++) {
      const c = ['#ff6fb5', '#ffb13a', '#b88cff', '#ff8c6e', '#7ee0c0'][Math.floor(r() * 5)];
      circle(ctx, minX + r() * (maxX - minX), minY + r() * (maxY - minY), 3 + r() * 5, c, 'rgba(80,20,30,0.4)', 1);
    }
  } else if (isl.style === 'log' || isl.style === 'crate') {
    ctx.strokeStyle = 'rgba(60,35,15,0.6)';
    ctx.lineWidth = 1.5;
    for (let x = minX; x < maxX; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
      ctx.stroke();
    }
    for (let i = 0; i < (maxX - minX) / 30; i++) ellipse(ctx, minX + r() * (maxX - minX), minY + r() * (maxY - minY), 2.5, 1.5, 'rgba(60,35,15,0.6)', null);
  } else if (isl.style === 'neon') {
    polyPath(ctx, isl.pts);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (isl.style === 'hex') {
    // honeycomb cell full of honey
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    polyPath(ctx, isl.pts.map(([x, y]) => [cx + (x - cx) * 0.62, cy + (y - cy) * 0.62] as Pt));
    ctx.fillStyle = '#e88f00';
    ctx.fill();
    ellipse(ctx, cx - 4, cy - 5, 5, 3, 'rgba(255,255,255,0.55)', null);
  } else if (isl.style === 'lab') {
    ctx.fillStyle = 'rgba(125,255,90,0.85)';
    for (let x = minX - 20; x < maxX; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, maxY);
      ctx.lineTo(x + 8, maxY);
      ctx.lineTo(x + 8 + (maxY - minY), minY);
      ctx.lineTo(x + (maxY - minY), minY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (isl.style === 'key') {
    // glossy key with a shadow at the bottom
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(minX + 3, minY + 3, (maxX - minX) * 0.35, maxY - minY - 10);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(minX, maxY - 8, maxX - minX, 8);
  } else if (isl.style === 'block') {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const sz = Math.min(maxX - minX, maxY - minY);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeRect(minX + 6, minY + 6, maxX - minX - 12, maxY - minY - 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${Math.round(sz * 0.55)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ABCDE'[Math.floor(minX + minY) % 5], cx, cy + 2);
  }
  ctx.restore();
}

function drawZoneStatic(ctx: Ctx, z: ZoneDef, th: Theme) {
  const [bx, by, bw, bh] = shapeBounds(z.shape);
  const r = mulberry(Math.floor(bx * 31 + by * 7));
  ctx.save();
  shapePath(ctx, z.shape);
  ctx.clip();
  const fillShape = (c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  };
  switch (z.type) {
    case 'sand':
      if (th.id === 'zen') {
        // raked sand
        fillShape('#ecdcc0');
        ctx.strokeStyle = 'rgba(170,140,100,0.55)';
        ctx.lineWidth = 1.2;
        const cxz = bx + bw / 2;
        const cyz = by + bh / 2;
        for (let rr = 6; rr < Math.max(bw, bh); rr += 6) {
          ctx.beginPath();
          ctx.arc(cxz, cyz, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      if (th.id === 'arctic' || th.id === 'xmas') {
        // sticky snow
        fillShape('#ffffff');
        for (let i = 0; i < (bw * bh) / 40; i++) circle(ctx, bx + r() * bw, by + r() * bh, 1 + r(), r() > 0.5 ? '#dbeefa' : '#f4fbff', null);
        break;
      }
      fillShape('#f2d08a');
      for (let i = 0; i < (bw * bh) / 18; i++) circle(ctx, bx + r() * bw, by + r() * bh, 0.9, r() > 0.5 ? '#d9b46a' : '#fff0c2', null);
      break;
    case 'mud':
      if (th.id === 'kitchen' || th.id === 'hive' || th.id === 'lab') {
        const c = th.id === 'kitchen' ? '#a8581a' : th.id === 'hive' ? '#f0a500' : '#5fd35f';
        fillShape(c);
        for (let i = 0; i < (bw * bh) / 160; i++) circle(ctx, bx + r() * bw, by + r() * bh, 1.5 + r() * 3, shade(c, r() > 0.5 ? 0.12 : -0.1), null);
        ellipse(ctx, bx + bw * 0.35, by + bh * 0.3, bw * 0.18, bh * 0.08, 'rgba(255,255,255,0.45)', null);
        break;
      }
      fillShape('#7a5230');
      for (let i = 0; i < (bw * bh) / 120; i++) circle(ctx, bx + r() * bw, by + r() * bh, 1.5 + r() * 3, r() > 0.5 ? '#5e3d22' : '#8d6340', null);
      break;
    case 'ice':
      if (th.id === 'kitchen') {
        // butter slick
        fillShape('#fff1a0');
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < (bw * bh) / 500; i++) ellipse(ctx, bx + r() * bw, by + r() * bh, 8 + r() * 10, 2.5, 'rgba(255,255,255,0.55)', null);
        break;
      }
      if (th.id === 'fairy') {
        // pixie dust: slippery and sparkly
        fillShape('#f3dcff');
        for (let i = 0; i < (bw * bh) / 60; i++) {
          const x = bx + r() * bw;
          const y = by + r() * bh;
          const c = ['#ffffff', '#ff9ef5', '#9ef5ff', '#fff59a'][i % 4];
          ctx.fillStyle = c;
          ctx.fillRect(x - 0.6, y - 2.2, 1.2, 4.4);
          ctx.fillRect(x - 2.2, y - 0.6, 4.4, 1.2);
        }
        break;
      }
      fillShape(th.id === 'candy' ? '#fff4fb' : '#d8f3ff');
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      for (let i = 0; i < (bw * bh) / 900; i++) {
        const x = bx + r() * bw;
        const y = by + r() * bh;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 14, y - 8);
        ctx.stroke();
      }
      if (th.id === 'candy') {
        for (let i = 0; i < (bw * bh) / 140; i++) {
          ctx.fillStyle = ['#ff4f9a', '#5ad1ff', '#ffd23f', '#7ee081'][i % 4];
          ctx.save();
          ctx.translate(bx + r() * bw, by + r() * bh);
          ctx.rotate(r() * 3);
          ctx.fillRect(-2.5, -0.8, 5, 1.6);
          ctx.restore();
        }
      }
      break;
    case 'water':
      fillShape(th.id === 'persian' ? '#2bb3c0' : th.id === 'castle' ? '#3a6fc4' : th.id === 'zen' ? '#3f9c9b' : '#2f8fe0');
      if (th.id === 'zen') {
        for (let i = 0; i < 6; i++) {
          const x = bx + r() * bw;
          const y = by + r() * bh;
          circle(ctx, x, y, 7, '#5fae4a', 'rgba(30,80,30,0.6)', 1);
          ctx.fillStyle = '#3f9c9b';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.arc(x, y, 8, -0.3, 0.3);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    case 'conveyor':
      if (th.id === 'factory' || th.id === 'xmas') {
        fillShape('#33363d');
        ctx.fillStyle = '#5c6068';
        if (Math.abs(z.dir?.[0] ?? 1) >= Math.abs(z.dir?.[1] ?? 0)) {
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillRect(bx, by + bh - 4, bw, 4);
        } else {
          ctx.fillRect(bx, by, 4, bh);
          ctx.fillRect(bx + bw - 4, by, 4, bh);
        }
      } else if (th.id === 'reef') {
        fillShape('rgba(170,240,255,0.28)');
      } else if (th.id === 'rock') {
        fillShape('#241a33');
      } else {
        fillShape('#3aa6d8');
      }
      break;
    case 'void': {
      // open sky: you can see the clouds below the floating islands
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      g.addColorStop(0, '#5fb4ff');
      g.addColorStop(1, '#bfe4ff');
      ctx.fillStyle = g;
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      for (let i = 0; i < Math.max(2, bw / 60); i++) {
        const x = bx + r() * bw;
        const y = by + bh * (0.5 + r() * 0.4);
        circle(ctx, x - 10, y, 8, 'rgba(255,255,255,0.85)', null);
        circle(ctx, x, y - 4, 11, 'rgba(255,255,255,0.85)', null);
        circle(ctx, x + 10, y, 8, 'rgba(255,255,255,0.85)', null);
      }
      // rocky underside of the island above
      if ('rect' in z.shape) {
        ctx.fillStyle = '#8a6440';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (let x = bx; x <= bx + bw; x += 12) ctx.lineTo(x, by + 6 + r() * 14);
        ctx.lineTo(bx + bw, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6b4a2c';
        ctx.fillRect(bx, by, bw, 4);
      }
      break;
    }
    case 'lava': {
      if (th.id === 'kitchen') {
        // stove burner: dark plate with glowing coil rings
        fillShape('#2b2b2b');
        const cxk = bx + bw / 2;
        const cyk = by + bh / 2;
        for (let rr = bw / 2 - 4; rr > 3; rr -= 6) circle(ctx, cxk, cyk, rr, 'rgba(0,0,0,0)', '#ff4a1a', 3);
        break;
      }
      fillShape('#ff5a1f');
      for (let i = 0; i < (bw * bh) / 300; i++) ellipse(ctx, bx + r() * bw, by + r() * bh, 6 + r() * 10, 4 + r() * 5, 'rgba(90,30,10,0.55)', null);
      break;
    }
    case 'bridge': {
      if (th.id === 'zen') {
        // stepping stone
        fillShape('#a8a89a');
        ellipse(ctx, bx + bw * 0.4, by + bh * 0.38, bw * 0.22, bh * 0.14, 'rgba(255,255,255,0.35)', null);
        ctx.restore();
        shapePath(ctx, z.shape);
        ctx.strokeStyle = 'rgba(60,60,50,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        return;
      }
      if (th.id === 'rock') {
        // the stage
        fillShape('#3b2a20');
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 1;
        for (let x = bx; x < bx + bw; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x, by);
          ctx.lineTo(x, by + bh);
          ctx.stroke();
        }
        for (let x = bx + 10; x < bx + bw; x += 26) circle(ctx, x, by + bh - 6, 3, '#ffd23f', null);
        break;
      }
      if (th.id === 'persian') {
        // glazed tile bridge
        fillShape('#f1e4c3');
        for (let y = by; y < by + bh; y += 10) for (let x = bx; x < bx + bw; x += 10) {
          ctx.save();
          ctx.translate(x + 5, y + 5);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = ((x + y) / 10) % 2 ? '#1fa6a6' : '#1f6fb2';
          ctx.fillRect(-3, -3, 6, 6);
          ctx.restore();
        }
        ctx.fillStyle = '#d4a017';
        ctx.fillRect(bx, by, bw, 3);
        ctx.fillRect(bx, by + bh - 3, bw, 3);
        break;
      }
      fillShape('#b07a45');
      ctx.strokeStyle = '#6e4423';
      ctx.lineWidth = 1.5;
      for (let y = by; y < by + bh; y += 9) {
        ctx.beginPath();
        ctx.moveTo(bx, y);
        ctx.lineTo(bx + bw, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#6e4423';
      ctx.fillRect(bx, by, 3, bh);
      ctx.fillRect(bx + bw - 3, by, 3, bh);
      break;
    }
    case 'boost':
      fillShape('#2b2140');
      break;
    case 'slope': {
      const d = z.dir ?? [0, 1];
      const g = ctx.createLinearGradient(bx + bw / 2 - d[0] * bw / 2, by + bh / 2 - d[1] * bh / 2, bx + bw / 2 + d[0] * bw / 2, by + bh / 2 + d[1] * bh / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0.14)');
      ctx.fillStyle = g;
      ctx.fillRect(bx, by, bw, bh);
      break;
    }
  }
  ctx.restore();
  // soft rim
  if (z.type === 'water' || z.type === 'lava' || z.type === 'sand' || z.type === 'mud' || z.type === 'void') {
    shapePath(ctx, z.shape);
    ctx.strokeStyle = z.type === 'water'
      ? th.id === 'persian' ? '#d4a017' : 'rgba(255,255,255,0.55)'
      : z.type === 'lava' ? 'rgba(60,20,10,0.8)' : z.type === 'void' ? 'rgba(70,45,20,0.9)' : 'rgba(0,0,0,0.12)';
    ctx.lineWidth = z.type === 'water' ? 3 : 2;
    ctx.stroke();
  }
}

function drawZonesAnimated(ctx: Ctx, world: World, t: number) {
  world.zones.forEach((z, zi) => {
    const def = z.def;
    const [bx, by, bw, bh] = shapeBounds(def.shape);
    const windy = def.type === 'slope' && z.strength > world.baseFriction;
    if (!['water', 'lava', 'boost', 'conveyor', 'void'].includes(def.type) && !windy) return;
    const theme = world.hole.theme;
    ctx.save();
    shapePath(ctx, def.shape);
    ctx.clip();
    // don't animate underneath zones layered on top (e.g. bridges over water)
    for (let k = zi + 1; k < world.zones.length; k++) {
      ctx.beginPath();
      ctx.rect(X0, Y0, X1 - X0, Y1 - Y0);
      const s = world.zones[k].def.shape;
      if ('rect' in s) {
        const [x, y, w, h] = s.rect;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w, y);
        ctx.closePath();
      } else if ('circle' in s) {
        ctx.moveTo(s.circle[0] + s.circle[2], s.circle[1]);
        ctx.arc(s.circle[0], s.circle[1], s.circle[2], 0, Math.PI * 2, true);
      } else {
        polyPath(ctx, [...s.poly].reverse(), false);
      }
      ctx.clip('evenodd');
    }
    if (def.type === 'water') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let y = by + 8; y < by + bh; y += 14) {
        ctx.beginPath();
        for (let x = bx; x <= bx + bw; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.08 + t * 2.5 + y) * 2.5);
        ctx.stroke();
      }
    } else if (def.type === 'lava') {
      const r = mulberry(Math.floor(bx + by));
      for (let i = 0; i < Math.max(3, (bw * bh) / 500); i++) {
        const x = bx + r() * bw;
        const y = by + r() * bh;
        const ph = (t * (0.6 + r()) + r()) % 1;
        circle(ctx, x, y, 2 + ph * 5, `rgba(255,220,90,${0.8 * (1 - ph)})`, null);
      }
      const glow = 0.15 + 0.1 * Math.sin(t * 3);
      ctx.fillStyle = `rgba(255,230,120,${glow})`;
      ctx.fillRect(bx, by, bw, bh);
    } else if (def.type === 'boost') {
      const ang = Math.atan2(z.dy, z.dx);
      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      const len = Math.abs(z.dx) * bw + Math.abs(z.dy) * bh;
      const wid = Math.abs(z.dy) * bw + Math.abs(z.dx) * bh;
      for (let i = -2; i < 4; i++) {
        const x = ((i * 14 + t * 60) % (len + 28)) - len / 2 - 14;
        const a = 0.5 + 0.5 * Math.sin(t * 8 - i);
        ctx.strokeStyle = `rgba(255,${200 + Math.floor(a * 55)},60,${0.55 + 0.45 * a})`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x - 6, -wid / 3);
        ctx.lineTo(x + 2, 0);
        ctx.lineTo(x - 6, wid / 3);
        ctx.stroke();
      }
    } else if (windy) {
      // gusts strong enough to push a resting ball
      const rr = mulberry(Math.floor(bx * 7 + by));
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const span = bw + 60;
        const p = (rr() * span + t * 140) % span;
        const x = bx - 30 + (z.dx >= 0 ? p : span - p);
        const y = by + 6 + rr() * (bh - 12) + Math.sin(t * 3 + i) * 3;
        const a = 0.25 + 0.35 * rr();
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - z.dx * 12, y - 4, x - z.dx * 24, y);
        ctx.stroke();
      }
    } else if (def.type === 'void') {
      const rr = mulberry(Math.floor(bx * 3 + by));
      for (let i = 0; i < 3; i++) {
        const x = bx + ((rr() * bw + t * (8 + rr() * 10)) % (bw + 60)) - 30;
        const y = by + bh * (0.35 + rr() * 0.5);
        circle(ctx, x - 9, y, 7, 'rgba(255,255,255,0.6)', null);
        circle(ctx, x + 2, y - 3, 9, 'rgba(255,255,255,0.6)', null);
        circle(ctx, x + 12, y, 6, 'rgba(255,255,255,0.6)', null);
      }
    } else if (def.type === 'conveyor' && theme === 'rock') {
      // crowd surfing: a sea of heads and hands carried along
      const rr = mulberry(Math.floor(bx + by));
      for (let i = 0; i < 26; i++) {
        const span = bw + 30;
        const x = bx - 15 + ((rr() * span + t * z.strength * z.dx) % span + span) % span;
        const y = by + 8 + rr() * (bh - 16);
        const bob = Math.sin(t * 6 + i) * 2;
        circle(ctx, x, y + bob, 6, ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'][i % 4], 'rgba(0,0,0,0.5)', 1);
        if (i % 3 === 0) {
          ctx.strokeStyle = '#f1c27d';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x + 3, y + bob - 2);
          ctx.lineTo(x + 6, y + bob - 10 - Math.sin(t * 9 + i) * 2);
          ctx.stroke();
        }
      }
    } else if (def.type === 'conveyor' && (theme === 'factory' || theme === 'xmas')) {
      // moving belt slats + arrows
      const ang = Math.atan2(z.dy, z.dx);
      ctx.translate(bx + bw / 2, by + bh / 2);
      ctx.rotate(ang);
      const len = Math.abs(z.dx) * bw + Math.abs(z.dy) * bh;
      const wid = Math.abs(z.dy) * bw + Math.abs(z.dx) * bh;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      const off = (t * z.strength) % 12;
      for (let x = -len / 2 - 12 + off; x < len / 2 + 12; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, -wid / 2 + 5);
        ctx.lineTo(x, wid / 2 - 5);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,210,63,0.85)';
      ctx.lineWidth = 3;
      const off2 = (t * z.strength) % 60;
      for (let x = -len / 2 - 60 + off2; x < len / 2 + 60; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x - 6, -8);
        ctx.lineTo(x + 2, 0);
        ctx.lineTo(x - 6, 8);
        ctx.stroke();
      }
    } else if (def.type === 'conveyor' && theme === 'reef') {
      const rr = mulberry(Math.floor(bx + by));
      for (let i = 0; i < 14; i++) {
        const span = Math.max(bw, bh) + 40;
        const p = (rr() * span + t * z.strength) % span;
        const x = bx + bw / 2 + z.dx * (p - span / 2) + (rr() - 0.5) * (Math.abs(z.dy) * bw + Math.abs(z.dx) * 4);
        const y = by + bh / 2 + z.dy * (p - span / 2) + (rr() - 0.5) * (Math.abs(z.dx) * bh + Math.abs(z.dy) * 4);
        circle(ctx, x, y, 1.5 + rr() * 2.5, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.6)', 1);
      }
    } else if (def.type === 'conveyor') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      const r = mulberry(3);
      for (let i = 0; i < 18; i++) {
        const y = by + 6 + r() * (bh - 12);
        const span = bw + 40;
        const x = bx - 20 + ((r() * span + t * z.strength * (z.dx || 1)) % span);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 14 + r() * 10, y);
        ctx.stroke();
      }
      // floating log
      const lx = bx + ((t * z.strength * 0.5) % (bw + 60)) - 30;
      if (theme !== 'jungle') {
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.translate(lx, by + bh * 0.3);
      ctx.fillStyle = '#7a4a26';
      rrect(ctx, -16, -4, 32, 8, 4);
      ctx.fill();
      ellipse(ctx, 16, 0, 3, 4, '#c49a6c', OL, 1);
      ctx.restore();
    }
    ctx.restore();
  });
}

// ------------------------------------------------------------------ bumpers

function drawBumpers(ctx: Ctx, bumpers: BumperDef[], t: number, hits: number[]) {
  bumpers.forEach((b, i) => {
    const since = hits[i] !== undefined ? t - hits[i] : 9;
    const squash = since < 0.3 ? 1 + Math.sin(since * 30) * 0.18 * (1 - since / 0.3) : 1;
    const [x, y] = b.p;
    const r = b.r * squash;
    const c = b.color ?? '#ff4f9a';
    ellipse(ctx, x + 2, y + 5, b.r, b.r * 0.6, 'rgba(0,0,0,0.25)', null);
    switch (b.style) {
      case 'flower':
        for (let p = 0; p < 6; p++) {
          const a = (p / 6) * Math.PI * 2 + t * 0.4;
          circle(ctx, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.5, c);
        }
        circle(ctx, x, y, r * 0.5, '#ffb300');
        break;
      case 'gumdrop': {
        circle(ctx, x, y, r, c);
        circle(ctx, x - r * 0.3, y - r * 0.35, r * 0.35, 'rgba(255,255,255,0.45)', null);
        const rr = mulberry(i + 1);
        for (let k = 0; k < 7; k++) circle(ctx, x + (rr() - 0.5) * r * 1.3, y + (rr() - 0.5) * r * 1.3, 1.1, 'rgba(255,255,255,0.8)', null);
        break;
      }
      case 'mushroom':
        circle(ctx, x, y, r, c);
        circle(ctx, x - r * 0.35, y - r * 0.3, r * 0.25, '#fff', null);
        circle(ctx, x + r * 0.4, y + r * 0.1, r * 0.2, '#fff', null);
        circle(ctx, x - r * 0.1, y + r * 0.45, r * 0.18, '#fff', null);
        break;
      case 'asteroid':
        circle(ctx, x, y, r, c);
        circle(ctx, x - r * 0.3, y - r * 0.2, r * 0.25, 'rgba(0,0,0,0.25)', null);
        circle(ctx, x + r * 0.35, y + r * 0.3, r * 0.18, 'rgba(0,0,0,0.25)', null);
        break;
      case 'tomb':
        ctx.fillStyle = c;
        rrect(ctx, x - r, y - r * 0.8, r * 2, r * 1.6, r * 0.6);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(x - 1.2, y - r * 0.5, 2.4, r);
        ctx.fillRect(x - r * 0.4, y - r * 0.2, r * 0.8, 2.4);
        break;
      case 'pumpkin':
        ellipse(ctx, x - r * 0.35, y, r * 0.6, r * 0.85, c);
        ellipse(ctx, x + r * 0.35, y, r * 0.6, r * 0.85, c);
        ellipse(ctx, x, y, r * 0.5, r * 0.9, '#ffa94d');
        circle(ctx, x, y - r * 0.85, 2.2, '#2b8a3e', null);
        break;
      case 'ball': {
        circle(ctx, x, y, r, '#fff');
        circle(ctx, x, y, r * 0.72, c, null);
        circle(ctx, x, y, r * 0.35, '#fff', null);
        const glow = since < 0.3 ? 1 - since / 0.3 : 0;
        if (glow) circle(ctx, x, y, r + 6 * glow, `rgba(255,255,200,${glow * 0.6})`, null);
        break;
      }
      case 'barrel':
        circle(ctx, x, y, r, c);
        circle(ctx, x, y, r * 0.7, 'rgba(0,0,0,0)', '#5a3a1e', 2);
        circle(ctx, x, y, r * 0.35, '#7a4f2a', '#5a3a1e', 1.5);
        break;
      case 'egg':
        ellipse(ctx, x, y, r * 0.85, r, c);
        circle(ctx, x - 3, y - 4, 2, '#9bc27a', null);
        circle(ctx, x + 4, y + 2, 2.5, '#9bc27a', null);
        break;
      case 'rose':
        circle(ctx, x, y, r, '#2b7a3a');
        for (let k = 0; k < 3; k++) {
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2 + k * 0.6;
            const rr = r * (0.7 - k * 0.2);
            circle(ctx, x + Math.cos(a) * rr * 0.5, y + Math.sin(a) * rr * 0.5, rr * 0.55, k % 2 ? shade(c, 0.12) : c, 'rgba(80,0,20,0.6)', 1);
          }
        }
        circle(ctx, x, y, r * 0.18, shade(c, -0.25), null);
        break;
      case 'pomegranate':
        circle(ctx, x, y, r, c);
        poly(ctx, [x - 4, y - r + 1, x - 2, y - r - 5, x, y - r + 1, x + 2, y - r - 5, x + 4, y - r + 1], '#ffd23f', OL, 1);
        circle(ctx, x - r * 0.35, y - r * 0.3, r * 0.25, 'rgba(255,255,255,0.4)', null);
        break;
      case 'pot':
        circle(ctx, x, y, r, c);
        circle(ctx, x, y, r * 0.62, '#3d2412', OL, 1.5);
        ctx.strokeStyle = '#f2c14e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'snowman':
        circle(ctx, x, y + 2, r, '#ffffff');
        circle(ctx, x, y - r * 0.55, r * 0.6, '#ffffff');
        circle(ctx, x - 2, y - r * 0.65, 1.3, OL, null);
        circle(ctx, x + 2, y - r * 0.65, 1.3, OL, null);
        poly(ctx, [x, y - r * 0.5, x + 6, y - r * 0.45, x, y - r * 0.35], '#ff8c1a', null);
        ctx.fillStyle = '#e03131';
        ctx.fillRect(x - r * 0.55, y - r * 0.18, r * 1.1, 3);
        break;
      case 'cactus': {
        circle(ctx, x, y, r, c);
        ctx.strokeStyle = shade(c, -0.2);
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
          ctx.stroke();
        }
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          ctx.strokeStyle = '#fff3d6';
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
          ctx.lineTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
          ctx.stroke();
        }
        circle(ctx, x, y, 2.5, '#ff6fb5', null);
        break;
      }
      case 'bubble':
        circle(ctx, x, y, r, hexA(c, 0.35), 'rgba(255,255,255,0.9)', 2);
        circle(ctx, x - r * 0.35, y - r * 0.35, r * 0.25, 'rgba(255,255,255,0.85)', null);
        break;
      case 'neon': {
        ctx.save();
        ctx.shadowColor = c;
        ctx.shadowBlur = since < 0.3 ? 26 : 12;
        circle(ctx, x, y, r, '#120530', c, 3);
        ctx.restore();
        circle(ctx, x, y, r * 0.5, since < 0.3 ? '#ffffff' : hexA(c, 0.8), null);
        break;
      }
      case 'coral':
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          circle(ctx, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, k % 2 ? c : shade(c, 0.15), 'rgba(80,20,40,0.6)', 1);
        }
        circle(ctx, x, y, r * 0.4, '#ffd23f', null);
        break;
      case 'present': {
        ctx.fillStyle = c;
        rrect(ctx, x - r, y - r, r * 2, r * 2, 3);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = c === '#ffd23f' ? '#e03131' : '#ffd23f';
        ctx.fillRect(x - 2, y - r, 4, r * 2);
        ctx.fillRect(x - r, y - 2, r * 2, 4);
        circle(ctx, x - 3, y - 3, 3, ctx.fillStyle as string, null);
        circle(ctx, x + 3, y - 3, 3, ctx.fillStyle as string, null);
        break;
      }
      case 'hydrant':
        circle(ctx, x, y, r, c);
        circle(ctx, x, y, r * 0.55, shade(c, -0.15), OL, 1.5);
        circle(ctx, x - r, y, 3, '#adb5bd', null);
        circle(ctx, x + r, y, 3, '#adb5bd', null);
        break;
      case 'lantern':
        ctx.fillStyle = c;
        rrect(ctx, x - r, y - r, r * 2, r * 2, 3);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,220,120,0.9)';
        ctx.fillRect(x - r * 0.4, y - r * 0.4, r * 0.8, r * 0.8);
        circle(ctx, x, y, r * 1.4, 'rgba(255,220,120,0.12)', null);
        break;
      case 'tomato':
        circle(ctx, x, y, r, c);
        poly(ctx, [x - 5, y - r + 2, x, y - r - 4, x + 5, y - r + 2, x, y - r + 5], '#2f9e44', null);
        circle(ctx, x - r * 0.35, y - r * 0.2, r * 0.25, 'rgba(255,255,255,0.45)', null);
        break;
      case 'testtube': {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.5);
        ctx.fillStyle = 'rgba(220,240,255,0.85)';
        rrect(ctx, -r * 0.5, -r, r, r * 2, r * 0.5);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = c;
        rrect(ctx, -r * 0.5 + 2, 0, r - 4, r - 2, r * 0.4);
        ctx.fill();
        ctx.restore();
        circle(ctx, x, y, r, 'rgba(0,0,0,0)', hexA(c, since < 0.3 ? 0.9 : 0.35), 2);
        break;
      }
      case 'haybale':
        ctx.fillStyle = c;
        rrect(ctx, x - r, y - r * 0.8, r * 2, r * 1.6, 4);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#c99a2e';
        ctx.beginPath();
        ctx.moveTo(x - r * 0.4, y - r * 0.8);
        ctx.lineTo(x - r * 0.4, y + r * 0.8);
        ctx.moveTo(x + r * 0.4, y - r * 0.8);
        ctx.lineTo(x + r * 0.4, y + r * 0.8);
        ctx.stroke();
        break;
      case 'speaker': {
        // pulses to the music tempo
        const beat = 1 - ((t * 150) / 60) % 1;
        const pulse = 1 + beat * beat * 0.12;
        ctx.fillStyle = '#1b1b1b';
        rrect(ctx, x - r, y - r, r * 2, r * 2, 4);
        ctx.fill();
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.stroke();
        circle(ctx, x, y, r * 0.7 * pulse, '#333', '#777', 2);
        circle(ctx, x, y, r * 0.3 * pulse, '#111', null);
        if (beat > 0.7) circle(ctx, x, y, r * 1.5, 'rgba(0,0,0,0)', `rgba(233,69,96,${(beat - 0.7) * 2})`, 2);
        break;
      }
      case 'duck':
        ellipse(ctx, x, y + 2, r, r * 0.8, c);
        circle(ctx, x + r * 0.45, y - r * 0.45, r * 0.55, c);
        poly(ctx, [x + r * 0.9, y - r * 0.5, x + r * 1.5, y - r * 0.35, x + r * 0.9, y - r * 0.2], '#ff8c1a', OL, 1);
        circle(ctx, x + r * 0.55, y - r * 0.6, 1.6, OL, null);
        break;
      case 'tiki':
        ctx.fillStyle = c;
        rrect(ctx, x - r * 0.8, y - r, r * 1.6, r * 2, 4);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        circle(ctx, x - r * 0.35, y - r * 0.35, r * 0.22, '#ffd23f', null);
        circle(ctx, x + r * 0.35, y - r * 0.35, r * 0.22, '#ffd23f', null);
        ctx.fillStyle = '#3d1f08';
        ctx.fillRect(x - r * 0.45, y + r * 0.2, r * 0.9, r * 0.35);
        ctx.fillStyle = '#ffffff';
        for (let k = -2; k <= 2; k++) ctx.fillRect(x + k * r * 0.18 - 1, y + r * 0.2, 2, r * 0.15);
        break;
      case 'cow':
        ellipse(ctx, x, y, r, r * 0.75, '#ffffff');
        ellipse(ctx, x - r * 0.3, y - r * 0.1, r * 0.35, r * 0.28, '#333', null);
        ellipse(ctx, x + r * 0.4, y + r * 0.25, r * 0.22, r * 0.18, '#333', null);
        circle(ctx, x + r * 0.95, y - r * 0.2, r * 0.38, '#ffb3c6', OL, 1.5);
        break;
      case 'tires':
        for (let k = 2; k >= 0; k--) circle(ctx, x, y - k * 2.5, r - k * 0.5, '#222', '#555', 2);
        circle(ctx, x, y - 5, r * 0.45, '#3a3a3a', null);
        break;
      case 'chess':
        circle(ctx, x, y, r, c);
        circle(ctx, x, y, r * 0.62, c === '#2b2b2b' ? '#444' : '#ddd5c0', OL, 1.5);
        circle(ctx, x, y, r * 0.3, c, OL, 1.5);
        break;
      case 'column':
        circle(ctx, x, y, r, c);
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          circle(ctx, x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72, 1.4, 'rgba(120,110,90,0.6)', null);
        }
        circle(ctx, x, y, r * 0.4, '#e2d9c0', null);
        break;
      case 'planet': {
        const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.3, c);
        g.addColorStop(1, shade(c, -0.35));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ellipse(ctx, x, y, r * 1.6, r * 0.35, 'rgba(0,0,0,0)', hexA('#ffffff', 0.6), 2, -0.3);
        break;
      }
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(x - r, y - r * 0.8);
        ctx.lineTo(x + r, y - r * 0.8);
        ctx.lineTo(x + r, y);
        ctx.quadraticCurveTo(x + r, y + r * 0.8, x, y + r * 1.1);
        ctx.quadraticCurveTo(x - r, y + r * 0.8, x - r, y);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x - 1.5, y - r * 0.7, 3, r * 1.6);
        ctx.fillRect(x - r * 0.7, y - 2, r * 1.4, 3);
        break;
      default:
        circle(ctx, x, y, r, c);
    }
  });
}

// ------------------------------------------------------------------ obstacles

function drawObstacleUnder(ctx: Ctx, o: ObstacleState, t: number, th: Theme) {
  const d = o.def;
  switch (d.type) {
    case 'portal': {
      const col = d.color ?? '#7dffb2';
      const r = d.r ?? 16;
      for (const [x, y, k] of [[d.a[0], d.a[1], 1], [d.b[0], d.b[1], 0.55]] as const) {
        const g = ctx.createRadialGradient(x, y, 1, x, y, r + 6);
        g.addColorStop(0, '#0b0016');
        g.addColorStop(0.65, hexA(col, 0.8 * k));
        g.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * (k === 1 ? 3 : -2));
        ctx.strokeStyle = hexA('#ffffff', 0.7 * k);
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.65, 0, 1.4);
          ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }
    case 'blackhole': {
      const [x, y] = d.c;
      const g = ctx.createRadialGradient(x, y, d.core * 0.5, x, y, d.R);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.15, 'rgba(60,0,90,0.8)');
      g.addColorStop(0.5, 'rgba(120,60,200,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, d.R, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 5; i++) {
        ctx.rotate(t * 0.8 + i);
        ctx.strokeStyle = `rgba(${200 + i * 10},${120 + i * 20},255,0.5)`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.core + 8 + i * 6, (d.core + 8 + i * 6) * 0.45, 0, 0, Math.PI * 1.3);
        ctx.stroke();
      }
      ctx.restore();
      circle(ctx, x, y, d.core, '#000', 'rgba(255,200,255,0.9)', 2);
      break;
    }
    case 'jaws': {
      const [s1, s2] = o.segs;
      const dino = d.style === 'dino';
      const jstyle = d.style;
      for (const s of [s1, s2]) {
        if (!s) continue;
        const ang = Math.atan2(s.by - s.ay, s.bx - s.ax);
        const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
        ctx.save();
        ctx.translate(s.ax, s.ay);
        ctx.rotate(ang);
        if (jstyle === 'clam') {
          ctx.fillStyle = '#ffb3c6';
          rrect(ctx, -4, -9, len + 6, 18, 9);
          ctx.fill();
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(160,60,90,0.6)';
          ctx.lineWidth = 1.2;
          for (let x = 2; x < len; x += 6) {
            ctx.beginPath();
            ctx.moveTo(x, -8);
            ctx.lineTo(x + 2, 8);
            ctx.stroke();
          }
          if (o.k < 0.4) circle(ctx, len + 1, 0, 3.5, '#ffffff', 'rgba(150,150,170,0.9)', 1);
        } else if (jstyle === 'saloon') {
          ctx.fillStyle = '#b67c48';
          rrect(ctx, -2, -8, len + 2, 16, 3);
          ctx.fill();
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = '#6b4423';
          ctx.lineWidth = 1.5;
          for (let x = 4; x < len; x += 5) {
            ctx.beginPath();
            ctx.moveTo(x, -5);
            ctx.lineTo(x, 5);
            ctx.stroke();
          }
        } else if (jstyle === 'drawbridge') {
          ctx.fillStyle = '#4a4a4a';
          ctx.fillRect(-2, -6, len + 2, 12);
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
          ctx.strokeRect(-2, -6, len + 2, 12);
          ctx.fillStyle = '#9a9a9a';
          for (let x = 2; x < len; x += 6) ctx.fillRect(x, -6, 2, 12);
          ctx.fillRect(-2, -1, len + 2, 2);
        } else if (jstyle === 'ice') {
          ctx.fillStyle = 'rgba(200,240,255,0.95)';
          rrect(ctx, -2, -7, len + 2, 14, 3);
          ctx.fill();
          ctx.strokeStyle = '#5a8fb0';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.moveTo(4, -3);
          ctx.lineTo(len * 0.5, -3);
          ctx.stroke();
        } else if (dino) {
          ctx.fillStyle = '#5fae4a';
          rrect(ctx, -4, -7, len + 4, 14, 5);
          ctx.fill();
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fffbea';
          for (let x = 2; x < len - 2; x += 7) {
            ctx.beginPath();
            ctx.moveTo(x, -7);
            ctx.lineTo(x + 3.5, -13);
            ctx.lineTo(x + 7, -7);
            ctx.moveTo(x, 7);
            ctx.lineTo(x + 3.5, 13);
            ctx.lineTo(x + 7, 7);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#c5cfe3';
          rrect(ctx, -2, -7, len + 2, 14, 2);
          ctx.fill();
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.save();
          rrect(ctx, -2, -4, len + 2, 8, 1);
          ctx.clip();
          ctx.fillStyle = '#ffd23f';
          ctx.fillRect(-2, -4, len + 2, 8);
          ctx.fillStyle = '#222';
          for (let x = -10; x < len; x += 10) {
            ctx.beginPath();
            ctx.moveTo(x, 4);
            ctx.lineTo(x + 5, 4);
            ctx.lineTo(x + 13, -4);
            ctx.lineTo(x + 8, -4);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }
      if (jstyle === 'airlock') {
        const on = o.k > 0.5;
        circle(ctx, d.a[0] - 8, d.a[1] - 14, 3, on ? '#ff3b3b' : '#3bff7a', null);
        circle(ctx, d.b[0] + 8, d.b[1] - 14, 3, on ? '#ff3b3b' : '#3bff7a', null);
      }
      break;
    }
    case 'spinner': {
      ctx.save();
      ctx.translate(o.x, o.y);
      for (let i = 0; i < d.arms; i++) {
        ctx.save();
        ctx.rotate(o.angle + (i * Math.PI * 2) / d.arms);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        rrect(ctx, 0, -2, d.len + 2, 12, 5);
        ctx.fill();
        const armCol = d.style === 'hula' ? '#c99a4a' : d.style === 'hand' ? '#2b2118' : d.style === 'clown' || d.style === 'candycane' ? '#ffffff' : d.style === 'octopus' ? '#b14fd1' : d.style === 'gear' || d.style === 'blender' ? '#c5ced8' : d.style === 'neon' ? '#120530' : d.style === 'guitar' ? '#6b4423' : d.style === 'top' ? '#ff3e6c' : '#c98b52';
        ctx.fillStyle = armCol;
        rrect(ctx, 0, -6, d.len + 2, 12, 5);
        ctx.fill();
        ctx.save();
        if (d.style === 'neon') {
          ctx.shadowColor = '#00f0ff';
          ctx.shadowBlur = 14;
          ctx.strokeStyle = '#00f0ff';
          ctx.lineWidth = 3;
        } else {
          ctx.strokeStyle = OL;
          ctx.lineWidth = 2;
        }
        ctx.stroke();
        ctx.restore();
        if (d.style === 'octopus') {
          for (let x = 10; x < d.len; x += 9) circle(ctx, x, 0, 2.4, '#f3c4ff', null);
        } else if (d.style === 'gear') {
          ctx.fillStyle = '#ffd23f';
          for (let x = 6; x < d.len; x += 14) ctx.fillRect(x, -6, 6, 12);
        } else if (d.style === 'guitar') {
          ctx.fillStyle = '#d9d9d9';
          for (let k = -3; k <= 3; k += 2) ctx.fillRect(4, k, d.len - 6, 0.8);
          ctx.fillStyle = '#222';
          ctx.fillRect(d.len - 8, -7, 10, 14);
        } else if (d.style === 'top') {
          ctx.fillStyle = '#ffd23f';
          for (let x = 8; x < d.len; x += 12) ctx.fillRect(x, -6, 5, 12);
        } else if (d.style === 'blender') {
          poly(ctx, [6, -6, d.len, -10, d.len + 2, 0, 6, 6], '#e9ecef', OL, 1.5);
        } else if (d.style === 'hula') {
          ctx.strokeStyle = '#7a9a3a';
          ctx.lineWidth = 1.5;
          for (let x = 8; x < d.len; x += 4) {
            ctx.beginPath();
            ctx.moveTo(x, -6);
            ctx.lineTo(x + Math.sin(t * 12 + x) * 2, 6);
            ctx.stroke();
          }
          circle(ctx, d.len - 2, 0, 4, '#ff5e7e', null);
        } else if (d.style === 'hand') {
          poly(ctx, [d.len - 2, -7, d.len + 12, 0, d.len - 2, 7], '#2b2118', OL, 1.5);
        }
        if (d.style === 'clown' || d.style === 'candycane') {
          ctx.save();
          rrect(ctx, 0, -6, d.len + 2, 12, 5);
          ctx.clip();
          ctx.fillStyle = '#e8323f';
          for (let x = 0; x < d.len + 4; x += 14) ctx.fillRect(x, -6, 7, 12);
          ctx.restore();
        }
        ctx.restore();
      }
      ctx.restore();
      if (d.style === 'octopus') {
        circle(ctx, o.x, o.y, 15, '#c45ee6');
        circle(ctx, o.x - 5, o.y - 3, 4, '#fff', null);
        circle(ctx, o.x + 5, o.y - 3, 4, '#fff', null);
        circle(ctx, o.x - 4, o.y - 2, 2, '#222', null);
        circle(ctx, o.x + 6, o.y - 2, 2, '#222', null);
        ctx.strokeStyle = OL;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(o.x, o.y + 3, 4, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else if (d.style === 'gear') {
        gear(ctx, o.x, o.y, 15, 9, o.angle, '#7d8a99');
        circle(ctx, o.x, o.y, 5, '#3a3f4a', null);
      } else if (d.style === 'guitar') {
        ellipse(ctx, o.x, o.y, 16, 13, '#e94560');
        circle(ctx, o.x, o.y, 5, '#1b1b1b', null);
      } else if (d.style === 'top') {
        circle(ctx, o.x, o.y, 15, '#3b8cff');
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(o.angle * 2);
        for (let k = 0; k < 6; k++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillStyle = k % 2 ? '#ffd23f' : '#2fdd6f';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 13, 0, Math.PI / 3);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        circle(ctx, o.x, o.y, 3.5, '#ffffff', OL, 1);
      } else if (d.style === 'blender') {
        circle(ctx, o.x, o.y, 16, 'rgba(220,240,255,0.55)', OL, 2);
        circle(ctx, o.x, o.y, 6, '#5c6670', null);
      } else if (d.style === 'hand') {
        circle(ctx, o.x, o.y, 11, '#b8860b');
        circle(ctx, o.x, o.y, 4, '#2b2118', null);
      } else if (d.style === 'hula') {
        circle(ctx, o.x, o.y, 12, '#ff5e7e');
        for (let k = 0; k < 6; k++) circle(ctx, o.x + Math.cos(k + t) * 8, o.y + Math.sin(k + t) * 8, 2.5, k % 2 ? '#ffd23f' : '#ffffff', null);
      } else {
        circle(ctx, o.x, o.y, 12, th.accent);
        circle(ctx, o.x, o.y, 5, '#fff', null);
      }
      break;
    }
    case 'mover': {
      const [w, h] = d.size;
      const x = o.x - w / 2;
      const y = o.y - h / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      rrect(ctx, x + 2, y + 5, w, h, 8);
      ctx.fill();
      if (d.style === 'ship') {
        // hull
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x + w - 14, y);
        ctx.quadraticCurveTo(x + w + 8, y + h / 2, x + w - 14, y + h);
        ctx.lineTo(x, y + h - 6);
        ctx.closePath();
        ctx.fillStyle = '#7a4a26';
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#5a3418';
        ctx.lineWidth = 1.5;
        for (let k = 1; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(x + 4, y + (h / 4) * k);
          ctx.lineTo(x + w - 12, y + (h / 4) * k);
          ctx.stroke();
        }
        // sail
        const billow = Math.sin(t * 3) * 3;
        ctx.beginPath();
        ctx.moveTo(o.x - 4, y - 18);
        ctx.quadraticCurveTo(o.x + 18 + billow, o.y, o.x - 4, y + h + 14);
        ctx.closePath();
        ctx.fillStyle = '#fff8e6';
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.stroke();
        circle(ctx, o.x + 4, o.y, 4.5, '#222', null);
        ctx.fillStyle = '#5a3418';
        ctx.fillRect(o.x - 6, y - 20, 4, h + 38);
        poly2(ctx, [o.x - 4, y - 20, o.x - 18, y - 24, o.x - 4, y - 28], '#e03131');
      } else if (d.style === 'tomb') {
        ctx.fillStyle = '#9a9ab0';
        rrect(ctx, x, y, w, h, 8);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#5c5c70';
        ctx.font = `14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('R.I.P', o.x, o.y + 1);
        // spooky eyes
        if (Math.sin(t * 2) > 0.6) {
          circle(ctx, o.x - 8, y - 4, 2, '#7dffb2', null);
          circle(ctx, o.x + 8, y - 4, 2, '#7dffb2', null);
        }
      } else if (d.style === 'carpet') {
        // flying Persian carpet with tassels, gently rippling
        ctx.save();
        ctx.translate(0, Math.sin(t * 3) * 1.5);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        rrect(ctx, x + 4, y + 10, w, h, 3);
        ctx.fill();
        ctx.beginPath();
        const wave = (k: number) => Math.sin(t * 4 + k * 0.12) * 2;
        ctx.moveTo(x, y + wave(0));
        for (let k = 0; k <= w; k += 6) ctx.lineTo(x + k, y + wave(k));
        for (let k = w; k >= 0; k -= 6) ctx.lineTo(x + k, y + h + wave(k));
        ctx.closePath();
        ctx.fillStyle = '#a3243b';
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#d4a017';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
        poly(ctx, [o.x, y + 7, o.x + 14, o.y, o.x, y + h - 7, o.x - 14, o.y], '#1b2a6b', '#d4a017', 1.5);
        circle(ctx, o.x, o.y, 3, '#f2c14e', null);
        for (const sx of [x + 10, x + w - 10]) poly(ctx, [sx, o.y - 5, sx + 5, o.y, sx, o.y + 5, sx - 5, o.y], '#1fa6a6', null);
        ctx.strokeStyle = '#f2c14e';
        ctx.lineWidth = 1.5;
        for (let k = y + 3; k < y + h - 2; k += 4) {
          ctx.beginPath();
          ctx.moveTo(x, k);
          ctx.lineTo(x - 5, k + Math.sin(t * 6 + k) * 1.5);
          ctx.moveTo(x + w, k);
          ctx.lineTo(x + w + 5, k + Math.sin(t * 6 + k) * 1.5);
          ctx.stroke();
        }
        ctx.restore();
      } else if (d.style === 'scarab') {
        const leg = Math.sin(t * 14) * 3;
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        for (const sy of [-1, 1]) for (const lx of [-7, 0, 7]) {
          ctx.beginPath();
          ctx.moveTo(o.x + lx, o.y + sy * 6);
          ctx.lineTo(o.x + lx + (lx === 0 ? leg : -leg), o.y + sy * 14);
          ctx.stroke();
        }
        ellipse(ctx, o.x, o.y, w / 2, h / 2 - 2, '#1f6f6b');
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.moveTo(o.x - w / 2 + 8, o.y);
        ctx.lineTo(o.x + w / 2 - 2, o.y);
        ctx.stroke();
        ellipse(ctx, o.x + w / 2 - 3, o.y, 5, 6, '#134a47');
        ellipse(ctx, o.x - 4, o.y - 4, 5, 2.5, 'rgba(160,255,230,0.5)', null);
      } else if (d.style === 'penguin') {
        const wob = Math.sin(t * 10) * 0.12;
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.rotate(wob);
        ellipse(ctx, 0, 2, w / 2, h / 2, '#22252b');
        ellipse(ctx, 0, 5, w / 2 - 5, h / 2 - 6, '#ffffff', null);
        circle(ctx, -4, -6, 2.2, '#fff', null);
        circle(ctx, 4, -6, 2.2, '#fff', null);
        circle(ctx, -4, -6, 1, '#000', null);
        circle(ctx, 4, -6, 1, '#000', null);
        poly(ctx, [-3, -3, 3, -3, 0, 2], '#ff9f1c', null);
        ellipse(ctx, -6, h / 2, 4, 2.5, '#ff9f1c', null);
        ellipse(ctx, 6, h / 2, 4, 2.5, '#ff9f1c', null);
        ctx.restore();
      } else if (d.style === 'cart') {
        ctx.fillStyle = '#5c6670';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w - 6, y + h);
        ctx.lineTo(x + 6, y + h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#8d939a';
        ctx.fillRect(x + 3, y + 4, w - 6, 3);
        ctx.fillRect(x + 3, y + h - 9, w - 6, 3);
        for (let k = 0; k < 5; k++) circle(ctx, x + 10 + k * 9, y + h / 2 - 2 + (k % 2) * 3, 5, k % 2 ? '#ffd23f' : '#6b5a4a', 'rgba(0,0,0,0.4)', 1);
      } else if (d.style === 'piston') {
        // rod back to the nearest wall + hazard striped head
        ctx.fillStyle = '#9aa5b1';
        if (w > h) ctx.fillRect(40, o.y - 4, Math.max(0, x - 40), 8);
        else ctx.fillRect(o.x - 4, 40, 8, Math.max(0, y - 40));
        ctx.fillStyle = '#c5ced8';
        rrect(ctx, x, y, w, h, 3);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.save();
        rrect(ctx, x + 3, y + 3, w - 6, h - 6, 2);
        ctx.clip();
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#222';
        for (let k = -h; k < w + h; k += 10) {
          ctx.beginPath();
          ctx.moveTo(x + k, y);
          ctx.lineTo(x + k + 5, y);
          ctx.lineTo(x + k + 5 - h, y + h);
          ctx.lineTo(x + k - h, y + h);
          ctx.fill();
        }
        ctx.restore();
      } else if (d.style === 'gift') {
        const bounce = Math.abs(Math.sin(t * 5)) * 2;
        ctx.save();
        ctx.translate(0, -bounce);
        ctx.fillStyle = '#b45cff';
        rrect(ctx, x, y, w, h, 3);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(o.x - 2.5, y, 5, h);
        ctx.fillRect(x, o.y - 2.5, w, 5);
        ellipse(ctx, o.x - 5, y - 1, 5, 3, '#ffd23f', OL, 1, -0.4);
        ellipse(ctx, o.x + 5, y - 1, 5, 3, '#ffd23f', OL, 1, 0.4);
        ctx.restore();
      } else if (d.style === 'car' || d.style === 'truck') {
        const dir = (d.to[0] - d.from[0]) * (Math.sin(2 * Math.PI * (t / d.period + (d.phase ?? 0))) >= 0 ? 1 : -1) >= 0 ? 1 : -1;
        const body = d.style === 'truck' ? '#ff8c1a' : ['#e03131', '#3b8cff', '#ffd23f', '#2fdd6f'][Math.floor(d.from[1]) % 4];
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.scale(dir, 1);
        ctx.fillStyle = '#222';
        for (const wx of [-w / 2 + 9, w / 2 - 9]) {
          ctx.fillRect(wx - 5, -h / 2 - 2, 10, 4);
          ctx.fillRect(wx - 5, h / 2 - 2, 10, 4);
        }
        ctx.fillStyle = body;
        rrect(ctx, -w / 2, -h / 2, w, h, d.style === 'truck' ? 3 : 8);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (d.style === 'truck') {
          ctx.fillStyle = '#e9ecef';
          ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w * 0.62, h - 6);
          ctx.fillStyle = '#9cc4ff';
          ctx.fillRect(w / 2 - 12, -h / 2 + 4, 8, h - 8);
        } else {
          ctx.fillStyle = '#9cc4ff';
          rrect(ctx, -w / 2 + 10, -h / 2 + 4, w - 22, h - 8, 4);
          ctx.fill();
          ctx.fillStyle = body;
          ctx.fillRect(-4, -h / 2 + 4, 6, h - 8);
        }
        circle(ctx, w / 2 - 2, -h / 2 + 5, 2.5, '#fff59a', null);
        circle(ctx, w / 2 - 2, h / 2 - 5, 2.5, '#fff59a', null);
        ctx.restore();
      } else if (d.style === 'bee') {
        const flap = Math.abs(Math.sin(t * 35)) * 3;
        ellipse(ctx, o.x - 3, o.y - 7, 6, 3 + flap, 'rgba(255,255,255,0.85)', 'rgba(0,0,0,0.35)', 1);
        ellipse(ctx, o.x + 3, o.y - 7, 6, 3 + flap, 'rgba(255,255,255,0.85)', 'rgba(0,0,0,0.35)', 1);
        ellipse(ctx, o.x, o.y, w / 2, h / 2 - 2, '#ffd23f');
        ctx.fillStyle = '#222';
        ctx.fillRect(o.x - 5, o.y - h / 2 + 3, 3, h - 6);
        ctx.fillRect(o.x + 2, o.y - h / 2 + 3, 3, h - 6);
        circle(ctx, o.x + w / 2 - 2, o.y, 4, '#222', null);
        poly(ctx, [o.x - w / 2, o.y - 2, o.x - w / 2 - 5, o.y, o.x - w / 2, o.y + 2], '#222', null);
      } else if (d.style === 'dice') {
        ctx.fillStyle = '#ffffff';
        rrect(ctx, x, y, w, h, 7);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        // the face changes as it tumbles along
        const face = 1 + (Math.floor(o.k * 11) % 6);
        const P: Record<number, number[][]> = {
          1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
          5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
        };
        for (const [px, py] of P[face]) circle(ctx, o.x + px * w * 0.26, o.y + py * h * 0.26, 3, face === 1 ? '#e03131' : '#222', null);
      } else if (d.style === 'minotaur') {
        const stomp = Math.abs(Math.sin(t * 8)) * 1.5;
        ellipse(ctx, o.x, o.y + stomp, w / 2, h / 2, '#7a4a26');
        ctx.strokeStyle = '#f1ead8';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(o.x - w / 2 + 3, o.y - 4);
        ctx.quadraticCurveTo(o.x - w / 2 - 6, o.y - h / 2 - 6, o.x - w / 2 + 2, o.y - h / 2 - 10);
        ctx.moveTo(o.x + w / 2 - 3, o.y - 4);
        ctx.quadraticCurveTo(o.x + w / 2 + 6, o.y - h / 2 - 6, o.x + w / 2 - 2, o.y - h / 2 - 10);
        ctx.stroke();
        circle(ctx, o.x - 5, o.y - 3, 2.2, '#ff3b3b', null);
        circle(ctx, o.x + 5, o.y - 3, 2.2, '#ff3b3b', null);
        ellipse(ctx, o.x, o.y + 6, 7, 4.5, '#c98b52', OL, 1.5);
        circle(ctx, o.x, o.y + 10, 3, 'rgba(0,0,0,0)', '#d4a017', 1.5);
      } else if (d.style === 'knight') {
        circle(ctx, o.x, o.y, w / 2, '#b8c0c8');
        ctx.fillStyle = '#2b2b2b';
        ctx.fillRect(o.x - w / 2 + 4, o.y - 2, w - 8, 3);
        ctx.fillRect(o.x - 1, o.y - w / 2 + 3, 2, w - 6);
        const plume = Math.sin(t * 6) * 2;
        ellipse(ctx, o.x + plume, o.y - w / 2 - 2, 4, 6, '#e03131', OL, 1.5);
      } else if (d.style === 'tongue') {
        ctx.fillStyle = '#ff7aa2';
        rrect(ctx, x, y, w, h, 8);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#d6336c';
        ctx.beginPath();
        ctx.moveTo(o.x, y + 3);
        ctx.lineTo(o.x, y + h - 3);
        ctx.stroke();
      } else {
        ctx.fillStyle = th.island;
        rrect(ctx, x, y, w, h, 6);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      break;
    }
    case 'boulder':
    case 'orbiter': {
      const r = d.r;
      ellipse(ctx, o.x + 3, o.y + 6, r, r * 0.6, 'rgba(0,0,0,0.3)', null);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.angle);
      const bstyle = d.type === 'boulder' ? d.style ?? 'rock' : 'orbiter';
      if (bstyle === 'tumbleweed') {
        ctx.strokeStyle = '#a0763c';
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 7; k++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, r, r * (0.3 + k * 0.1), k * 0.9, 0, Math.PI * 2);
          ctx.stroke();
        }
        circle(ctx, 0, 0, r, 'rgba(0,0,0,0)', '#6b4a22', 2);
        ctx.restore();
        break;
      }
      if (bstyle === 'coconut') {
        circle(ctx, 0, 0, r, '#6b4423');
        ctx.strokeStyle = 'rgba(40,25,10,0.6)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 8; k++) {
          ctx.beginPath();
          ctx.moveTo(Math.cos(k) * r * 0.2, Math.sin(k) * r * 0.2);
          ctx.lineTo(Math.cos(k) * r * 0.9, Math.sin(k) * r * 0.9);
          ctx.stroke();
        }
        circle(ctx, -r * 0.3, -r * 0.3, 1.8, '#2e1a0c', null);
        circle(ctx, r * 0.15, -r * 0.4, 1.8, '#2e1a0c', null);
        circle(ctx, -r * 0.05, -r * 0.05, 1.8, '#2e1a0c', null);
        ctx.restore();
        break;
      }
      if (bstyle === 'meatball') {
        circle(ctx, 0, 0, r, '#7a3e1d');
        for (let k = 0; k < 6; k++) circle(ctx, Math.cos(k) * r * 0.5, Math.sin(k * 1.7) * r * 0.5, 2.2, '#5a2a10', null);
        ellipse(ctx, -r * 0.2, -r * 0.3, r * 0.6, r * 0.35, 'rgba(200,40,20,0.75)', null);
        circle(ctx, r * 0.3, -r * 0.4, 1.8, '#2f9e44', null);
        ctx.restore();
        break;
      }
      circle(ctx, 0, 0, r, bstyle === 'orbiter' ? '#9a8c7a' : bstyle === 'stone' ? '#9a9a9a' : bstyle === 'snowball' ? '#ffffff' : '#7a645a');
      circle(ctx, -r * 0.35, -r * 0.2, r * 0.25, 'rgba(0,0,0,0.25)', null);
      circle(ctx, r * 0.3, r * 0.35, r * 0.2, 'rgba(0,0,0,0.25)', null);
      if (bstyle === 'rock') {
        ctx.strokeStyle = 'rgba(255,120,40,0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.6, r * 0.1);
        ctx.lineTo(0, -r * 0.1);
        ctx.lineTo(r * 0.5, -r * 0.5);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'laser': {
      const col = d.color ?? '#ff2b2b';
      const on = o.k > 0;
      const duty = d.duty ?? 0.5;
      const warn = !on && o.angle > 1 - 0.16;
      // emitters
      for (const [ex, ey] of [d.a, d.b]) {
        ctx.fillStyle = '#3a4450';
        rrect(ctx, ex - 7, ey - 7, 14, 14, 3);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        circle(ctx, ex, ey, 3.5, on || (warn && Math.sin(t * 40) > 0) ? col : '#2a2f36', null);
      }
      if (on) {
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = hexA(col, 0.9);
        ctx.lineWidth = 5 + Math.sin(t * 50) * 1;
        ctx.beginPath();
        ctx.moveTo(d.a[0], d.a[1]);
        ctx.lineTo(d.b[0], d.b[1]);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(d.a[0], d.a[1]);
        ctx.lineTo(d.b[0], d.b[1]);
        ctx.stroke();
      } else {
        ctx.setLineDash([3, 6]);
        ctx.strokeStyle = hexA(col, warn ? 0.6 : 0.2);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(d.a[0], d.a[1]);
        ctx.lineTo(d.b[0], d.b[1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      void duty;
      break;
    }
    case 'vortex': {
      const [cx, cy] = d.c;
      if (d.style === 'crop') {
        // flattened-wheat crop circle
        for (let rr = d.R; rr > 6; rr -= 9) circle(ctx, cx, cy, rr, 'rgba(0,0,0,0)', (Math.round(rr / 9) % 2 ? 'rgba(150,120,40,0.55)' : 'rgba(255,240,170,0.6)'), 4);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.2);
        for (let k = 0; k < 3; k++) {
          ctx.rotate((Math.PI * 2) / 3);
          circle(ctx, d.R * 0.55, 0, 7, 'rgba(255,240,170,0.6)', 'rgba(150,120,40,0.6)', 1.5);
        }
        ctx.restore();
        break;
      }
      if (d.style === 'planet') {
        // gravity ripples pulsing inward
        for (let k = 0; k < 4; k++) {
          const p = 1 - ((t * 0.5 + k / 4) % 1);
          circle(ctx, cx, cy, 20 + p * (d.R - 20), 'rgba(0,0,0,0)', `rgba(180,170,255,${0.35 * (1 - p)})`, 2);
        }
        break;
      }
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, d.R);
      g.addColorStop(0, 'rgba(60,70,80,0.55)');
      g.addColorStop(0.6, 'rgba(120,130,140,0.2)');
      g.addColorStop(1, 'rgba(120,130,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, d.R, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      const dir = Math.sign(d.spin) || 1;
      for (let k = 0; k < 4; k++) {
        ctx.rotate(dir * (t * 2.2) + (k * Math.PI) / 2);
        ctx.strokeStyle = `rgba(230,235,240,${0.55 - k * 0.08})`;
        ctx.lineWidth = 3 - k * 0.4;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3; a += 0.15) {
          const rr = 10 + (a / (Math.PI * 3)) * (d.R - 14);
          ctx.lineTo(Math.cos(dir * a) * rr, Math.sin(dir * a) * rr * 0.8);
        }
        ctx.stroke();
      }
      ctx.restore();
      circle(ctx, cx, cy, (d.eye ?? 14), 'rgba(40,45,55,0.7)', 'rgba(255,255,255,0.7)', 2);
      break;
    }
    case 'train': {
      if (d.style === 'race') {
        const c = o.cars?.[0];
        if (!c) break;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.a);
        const R = d.r;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        rrect(ctx, -R * 1.4 + 2, -R * 0.8 + 4, R * 2.8, R * 1.6, 5);
        ctx.fill();
        ctx.fillStyle = '#222';
        for (const wx of [-R, R * 0.7]) for (const wy of [-R * 0.9, R * 0.9]) rrect(ctx, wx - 4, wy - 2.5, 8, 5, 2), ctx.fill();
        ctx.fillStyle = '#e03131';
        rrect(ctx, -R * 1.4, -R * 0.7, R * 2.8, R * 1.4, 6);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-R * 1.4, -2, R * 2.8, 4);
        circle(ctx, 0, 0, R * 0.38, '#222', '#ffd23f', 1.5);
        ctx.fillStyle = '#222';
        ctx.fillRect(-R * 1.6, -R * 0.8, 4, R * 1.6);
        ctx.restore();
        break;
      }
      // track
      const { lens, total } = pathLengths(d.path);
      ctx.strokeStyle = '#8a5a32';
      ctx.lineWidth = 3;
      for (let sd = 0; sd < total; sd += 12) {
        const p = alongPath(d.path, lens, total, sd);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.beginPath();
        ctx.moveTo(0, -d.r - 3);
        ctx.lineTo(0, d.r + 3);
        ctx.stroke();
        ctx.restore();
      }
      for (const off of [-d.r + 2, d.r - 2]) {
        ctx.strokeStyle = '#9aa5b1';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        d.path.forEach(([px, py], i) => {
          const [qx, qy] = d.path[(i + 1) % d.path.length];
          const a = Math.atan2(qy - py, qx - px);
          const nx = -Math.sin(a) * off;
          const ny = Math.cos(a) * off;
          ctx.moveTo(px + nx, py + ny);
          ctx.lineTo(qx + nx, qy + ny);
        });
        ctx.stroke();
      }
      // cars, last to first so the engine sits on top
      const cars = o.cars ?? [];
      const palette = ['#e03131', '#3b8cff', '#ffd23f', '#2fdd6f', '#b45cff'];
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.a);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        rrect(ctx, -d.r + 2, -d.r + 4, d.r * 2, d.r * 2, 4);
        ctx.fill();
        ctx.fillStyle = palette[i % palette.length];
        rrect(ctx, -d.r, -d.r, d.r * 2, d.r * 2, 4);
        ctx.fill();
        ctx.strokeStyle = OL;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (i === 0) {
          circle(ctx, d.r * 0.35, 0, d.r * 0.45, '#222', null);
          circle(ctx, d.r * 0.35, 0, d.r * 0.2, '#ffd23f', null);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-d.r + 3, -d.r + 3, d.r * 0.8, d.r * 2 - 6);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.fillRect(-d.r + 4, -d.r + 4, d.r * 2 - 8, d.r * 2 - 8);
          circle(ctx, 0, 0, d.r * 0.35, palette[(i + 2) % palette.length], null);
        }
        ctx.restore();
      }
      if (cars[0]) {
        const p = (t * 1.5) % 1;
        circle(ctx, cars[0].x - Math.cos(cars[0].a) * 4, cars[0].y - 6 - p * 18, 3 + p * 5, `rgba(255,255,255,${0.7 * (1 - p)})`, null);
      }
      break;
    }
    case 'tide': {
      const r = o.rect;
      if (!r || r[2] <= 0 || r[3] <= 0) break;
      ctx.save();
      ctx.beginPath();
      ctx.rect(r[0], r[1], r[2], r[3]);
      ctx.clip();
      ctx.fillStyle = 'rgba(31,163,201,0.88)';
      ctx.fillRect(r[0], r[1], r[2], r[3]);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let y = r[1] + 10; y < r[1] + r[3]; y += 16) {
        ctx.beginPath();
        for (let x = r[0]; x <= r[0] + r[2]; x += 6) ctx.lineTo(x, y + Math.sin(x * 0.09 + t * 2.4 + y) * 2.5);
        ctx.stroke();
      }
      ctx.restore();
      // foamy surf along the moving edge
      const edgeX = d.from === 'right' ? r[0] : d.from === 'left' ? r[0] + r[2] : null;
      const edgeY = d.from === 'bottom' ? r[1] : d.from === 'top' ? r[1] + r[3] : null;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      if (edgeX !== null) {
        for (let y = r[1]; y < r[1] + r[3]; y += 7) circle(ctx, edgeX + Math.sin(y * 0.2 + t * 3) * 3, y, 3.5 + Math.sin(y + t * 4), 'rgba(255,255,255,0.8)', null);
      } else if (edgeY !== null) {
        for (let x = r[0]; x < r[0] + r[2]; x += 7) circle(ctx, x, edgeY + Math.sin(x * 0.2 + t * 3) * 3, 3.5 + Math.sin(x + t * 4), 'rgba(255,255,255,0.8)', null);
      }
      break;
    }
    case 'beam': {
      const on = o.k > 0;
      // the beam pool on the ground
      const g = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, d.r + 6);
      g.addColorStop(0, `rgba(125,255,90,${on ? 0.55 : 0.08})`);
      g.addColorStop(1, 'rgba(125,255,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, d.r + 6, 0, Math.PI * 2);
      ctx.fill();
      if (on) {
        ctx.strokeStyle = 'rgba(200,255,180,0.7)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 3; k++) {
          const p = (t * 1.6 + k / 3) % 1;
          ctx.beginPath();
          ctx.ellipse(o.x, o.y, d.r * (1 - p), d.r * (1 - p) * 0.6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      break;
    }
    case 'pendulum': {
      ctx.strokeStyle = '#5c4305';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(d.pivot[0], d.pivot[1]);
      ctx.lineTo(o.x, o.y);
      ctx.stroke();
      circle(ctx, d.pivot[0], d.pivot[1], 5, '#b8860b');
      ellipse(ctx, o.x + 3, o.y + 6, d.r, d.r * 0.6, 'rgba(0,0,0,0.3)', null);
      const g = ctx.createRadialGradient(o.x - d.r * 0.4, o.y - d.r * 0.4, 1, o.x, o.y, d.r);
      g.addColorStop(0, '#fff3bf');
      g.addColorStop(0.4, '#d4a017');
      g.addColorStop(1, '#6b5108');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(o.x, o.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }
    default:
      break;
  }
}

function poly2(ctx: Ctx, pts: number[], fill: string) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawObstacleOver(ctx: Ctx, o: ObstacleState, t: number, world: World) {
  const d = o.def;
  if (d.type === 'beam') {
    const on = o.k > 0;
    const ux = o.x;
    const uy = o.y - 46 + Math.sin(t * 2) * 3;
    if (on) {
      ctx.fillStyle = 'rgba(125,255,90,0.22)';
      ctx.beginPath();
      ctx.moveTo(ux - 9, uy + 6);
      ctx.lineTo(ux + 9, uy + 6);
      ctx.lineTo(o.x + d.r, o.y);
      ctx.lineTo(o.x - d.r, o.y);
      ctx.closePath();
      ctx.fill();
    }
    ellipse(ctx, ux + 4, uy + 40, 16, 5, 'rgba(0,0,0,0.15)', null);
    ellipse(ctx, ux, uy - 4, 9, 8, 'rgba(170,240,255,0.9)');
    ellipse(ctx, ux, uy + 2, 22, 7, '#adb5bd');
    for (let i = -2; i <= 2; i++) circle(ctx, ux + i * 8, uy + 3, 1.8, Math.sin(t * 8 + i) > 0 ? '#7dff5a' : '#ff5ec4', null);
    return;
  }
  if (d.type !== 'windmill') return;
  void t;
  const [bx, by, bw, bh] = d.body;
  const covered = world.balls.some((b) => (b.state === 'live' || b.state === 'sinking') && b.pos.x > bx && b.pos.x < bx + bw && b.pos.y > by && b.pos.y < by + bh);
  ctx.save();
  ctx.globalAlpha = covered ? 0.45 : 1;
  // building
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(bx + 4, by + 8, bw, bh);
  ctx.beginPath();
  ctx.moveTo(bx + 14, by);
  ctx.lineTo(bx + bw - 14, by);
  ctx.lineTo(bx + bw, by + bh);
  ctx.lineTo(bx, by + bh);
  ctx.closePath();
  ctx.fillStyle = '#e94f37';
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // bricks
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,20,10,0.4)';
  ctx.lineWidth = 1;
  for (let y = by + 10, row = 0; y < by + bh; y += 10, row++) {
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + bw, y);
    ctx.stroke();
    for (let x = bx + (row % 2) * 10; x < bx + bw; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ctx.restore();
  // roof
  ctx.beginPath();
  ctx.moveTo(bx + 4, by + 4);
  ctx.lineTo(bx + bw / 2, by - 40);
  ctx.lineTo(bx + bw - 4, by + 4);
  ctx.closePath();
  ctx.fillStyle = '#5a3a6b';
  ctx.fill();
  ctx.stroke();
  // window
  ctx.fillStyle = '#ffe066';
  rrect(ctx, bx + bw / 2 - 30, by + 18, 14, 16, 3);
  ctx.fill();
  ctx.stroke();
  rrect(ctx, bx + bw / 2 + 16, by + 18, 14, 16, 3);
  ctx.fill();
  ctx.stroke();
  // door arch
  const [da, db] = d.door;
  const dw = db[0] - da[0];
  ctx.beginPath();
  ctx.moveTo(da[0], da[1] + 4);
  ctx.lineTo(da[0], da[1] - 30);
  ctx.arc(da[0] + dw / 2, da[1] - 30, dw / 2, Math.PI, 0);
  ctx.lineTo(db[0], db[1] + 4);
  ctx.closePath();
  ctx.fillStyle = '#2a1426';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // blades (always opaque-ish so timing is readable)
  ctx.save();
  ctx.translate(o.x, o.y);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(o.angle + (i * Math.PI) / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(10, 2, d.bladeLen - 6, 18);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(8, -9, d.bladeLen - 8, 18);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, -9, d.bladeLen - 8, 18);
    ctx.strokeStyle = '#8a5a32';
    ctx.lineWidth = 1.2;
    for (let x = 20; x < d.bladeLen; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, -9);
      ctx.lineTo(x, 9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(d.bladeLen, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  circle(ctx, o.x, o.y, 9, '#8a5a32');
  circle(ctx, o.x, o.y, 3.5, '#ffd23f', null);
  if (o.k > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(da[0], da[1] - 6, dw, 12);
  }
}

// ------------------------------------------------------------------ balls / flag / fx

export function drawBall(ctx: Ctx, x: number, y: number, color: string, spin: number, scale = 1) {
  const r = BALL_R * scale;
  ellipse(ctx, x + 2, y + 3.5, r, r * 0.7, 'rgba(0,0,0,0.3)', null);
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(1, shade(color.startsWith('#') && color.length === 7 ? color : '#888888', -0.25));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // rolling stripe
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.6;
  const off = Math.sin(spin) * r;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.abs(Math.cos(spin)) * r + 0.5, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  void off;
  ctx.restore();
  circle(ctx, x - r * 0.35, y - r * 0.4, r * 0.22, 'rgba(255,255,255,0.9)', null);
}

function drawFlag(ctx: Ctx, x: number, y: number, color: string, t: number, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const top = y - 56;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 2, y);
  ctx.lineTo(x + 18, y - 14);
  ctx.stroke();
  ctx.strokeStyle = '#f8f9fa';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, top);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, top);
  for (let i = 0; i <= 6; i++) ctx.lineTo(x + i * 5, top + Math.sin(t * 5 - i * 0.7) * 2.5 * (i / 6));
  for (let i = 6; i >= 0; i--) ctx.lineTo(x + i * 5, top + 18 + Math.sin(t * 5 - i * 0.7) * 2.5 * (i / 6));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  circle(ctx, x, top - 2, 2.5, '#ffd23f', OL, 1);
  ctx.restore();
}

function drawStar(ctx: Ctx, x: number, y: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFx(ctx: Ctx, fx: Fx, which: 'parts' | 'popups') {
  for (const p of which === 'parts' ? fx.parts : []) {
    const k = p.life / p.max;
    switch (p.kind) {
      case 'ring':
        ctx.strokeStyle = hexA(p.color.startsWith('#') ? p.color : '#ffffff', k);
        ctx.lineWidth = 2.5 * k + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k) + 4, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'confetti':
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 1.7));
        ctx.globalAlpha = Math.min(1, k * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
        ctx.restore();
        break;
      case 'spark':
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = k;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      case 'star':
        ctx.fillStyle = p.color;
        ctx.globalAlpha = k;
        drawStar(ctx, p.x, p.y, p.size * (0.5 + k * 0.5), p.rot);
        ctx.globalAlpha = 1;
        break;
      default:
        ctx.globalAlpha = Math.min(1, k * 1.5);
        circle(ctx, p.x, p.y, p.size * (0.4 + 0.6 * k), p.color, null);
        ctx.globalAlpha = 1;
    }
  }
  for (const p of which === 'popups' ? fx.popups : []) {
    const age = p.max - p.life;
    const pop = age < 0.25 ? 0.4 + (age / 0.25) * 0.8 - Math.sin((age / 0.25) * Math.PI) * -0.2 : 1.2 - Math.min(0.2, (age - 0.25) * 0.8);
    const a = Math.min(1, p.life * 2.5);
    ctx.save();
    ctx.translate(Math.max(80, Math.min(WORLD_W - 80, p.x)), Math.max(40, p.y));
    ctx.scale(pop, pop);
    ctx.rotate(Math.sin(age * 6) * 0.04);
    ctx.globalAlpha = a;
    ctx.font = `${p.size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OL;
    ctx.lineWidth = 7;
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
}
