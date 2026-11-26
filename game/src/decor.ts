// Procedural cartoon props. Everything is drawn with canvas paths: no image assets.
import type { DecorDef } from './types';
import { mulberry, type Theme } from './themes';

export const OL = 'rgba(38,22,48,0.9)';
export const X0 = -260;
export const X1 = 660;
export const Y0 = -360;
export const Y1 = 1080;

type Ctx = CanvasRenderingContext2D;

const ANIMATED = new Set(['butterfly', 'cloud', 'ghost', 'bat', 'embers', 'stars', 'satellite', 'ufo', 'waterfall', 'balloon', 'lights', 'parrot', 'skullflag']);
export const isAnimatedDecor = (k: string) => ANIMATED.has(k);

export function circle(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke: string | null = OL, lw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke: string | null = OL, lw = 2, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function poly(ctx: Ctx, pts: number[], fill: string, stroke: string | null = OL, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shadow(ctx: Ctx, x: number, y: number, rx: number, ry = rx * 0.4) {
  ellipse(ctx, x, y, rx, ry, 'rgba(0,0,0,0.22)', null);
}

const DRAW: Record<string, (ctx: Ctx, d: DecorDef, t: number, th: Theme) => void> = {
  tree(ctx) {
    shadow(ctx, 4, 22, 22);
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-4, 6, 8, 16);
    circle(ctx, -10, 0, 14, '#2f9e44');
    circle(ctx, 10, -2, 14, '#2f9e44');
    circle(ctx, 0, -12, 16, '#37b24d');
    circle(ctx, -5, -16, 5, 'rgba(255,255,255,0.25)', null);
  },
  bush(ctx) {
    shadow(ctx, 2, 8, 18);
    circle(ctx, -9, 0, 9, '#2b8a3e');
    circle(ctx, 9, 0, 9, '#2b8a3e');
    circle(ctx, 0, -5, 11, '#37b24d');
    circle(ctx, -4, -7, 2.5, '#ff6b6b', null);
    circle(ctx, 6, -2, 2.5, '#ff6b6b', null);
  },
  flowers(ctx, d) {
    const r = mulberry(d.x * 7 + d.y);
    const cols = ['#ff6fb5', '#ffd23f', '#ffffff', '#b88cff', '#ff8c42'];
    for (let i = 0; i < 6; i++) {
      const x = (r() - 0.5) * 40;
      const y = (r() - 0.5) * 26;
      const c = cols[Math.floor(r() * cols.length)];
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        circle(ctx, x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 2.6, c, null);
      }
      circle(ctx, x, y, 1.8, '#ffb300', null);
    }
  },
  tulips(ctx, d) {
    const r = mulberry(d.x * 3 + d.y);
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * 30;
      const y = (r() - 0.5) * 40;
      ctx.strokeStyle = '#2b8a3e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.lineTo(x, y);
      ctx.stroke();
      const c = ['#ff3e6c', '#ffd23f', '#ff9f1c', '#c77dff'][i % 4];
      poly(ctx, [x - 4, y, x - 4, y - 6, x - 2, y - 4, x, y - 7, x + 2, y - 4, x + 4, y - 6, x + 4, y], c, OL, 1.2);
    }
  },
  bench(ctx) {
    shadow(ctx, 0, 8, 22, 5);
    ctx.fillStyle = '#8a5a32';
    ctx.fillRect(-20, -6, 40, 5);
    ctx.fillRect(-20, 0, 40, 5);
    ctx.fillStyle = '#333';
    ctx.fillRect(-17, 5, 3, 6);
    ctx.fillRect(14, 5, 3, 6);
  },
  butterfly(ctx, d, t) {
    const x = Math.sin(t * 0.7 + d.x) * 26;
    const y = Math.cos(t * 0.9 + d.y) * 16;
    const f = Math.abs(Math.sin(t * 12 + d.x));
    ctx.save();
    ctx.translate(x, y);
    ellipse(ctx, -4, 0, 4 * f + 1, 5, '#ff9fdc', OL, 1);
    ellipse(ctx, 4, 0, 4 * f + 1, 5, '#ff9fdc', OL, 1);
    ellipse(ctx, 0, 0, 1, 4, '#333', null);
    ctx.restore();
  },
  sun(ctx, _d, t) {
    ctx.save();
    ctx.rotate(t * 0.2);
    for (let i = 0; i < 10; i++) {
      ctx.rotate(Math.PI / 5);
      poly(ctx, [-4, -22, 4, -22, 0, -32], '#ffd23f', null);
    }
    ctx.restore();
    circle(ctx, 0, 0, 18, '#ffe066', '#f59f00', 2);
    circle(ctx, -6, -3, 2, OL, null);
    circle(ctx, 6, -3, 2, OL, null);
    ctx.beginPath();
    ctx.arc(0, 3, 7, 0.2, Math.PI - 0.2);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  mushroom(ctx) {
    shadow(ctx, 0, 8, 12);
    ctx.fillStyle = '#fff3e0';
    rrect(ctx, -4, -2, 8, 10, 3);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#e03131';
    ctx.fill();
    ctx.stroke();
    circle(ctx, -5, -7, 2.5, '#fff', null);
    circle(ctx, 4, -9, 2, '#fff', null);
  },
  rock(ctx) {
    shadow(ctx, 2, 8, 16);
    poly(ctx, [-14, 8, -12, -4, -2, -10, 10, -6, 15, 6], '#8d8d99');
    poly(ctx, [-10, -2, -2, -8, 4, -6, -4, -1], 'rgba(255,255,255,0.25)', null);
  },
  rocks(ctx) {
    ctx.save();
    DRAW.rock(ctx, {} as DecorDef, 0, {} as Theme);
    ctx.translate(14, 14);
    ctx.scale(0.6, 0.6);
    DRAW.rock(ctx, {} as DecorDef, 0, {} as Theme);
    ctx.restore();
  },
  fence(ctx) {
    for (let x = -200; x <= 200; x += 16) {
      poly(ctx, [x - 5, 8, x - 5, -10, x, -15, x + 5, -10, x + 5, 8], '#fff8e6', OL, 1.5);
    }
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(-205, -4, 410, 4);
  },
  cloud(ctx, d, t) {
    const x = ((t * 6 + d.x) % 520) - d.x - 40;
    ctx.save();
    ctx.translate(x, 0);
    ctx.globalAlpha = 0.9;
    circle(ctx, -14, 2, 10, '#fff', null);
    circle(ctx, 0, -4, 14, '#fff', null);
    circle(ctx, 14, 2, 10, '#fff', null);
    ctx.restore();
  },
  haybale(ctx) {
    shadow(ctx, 0, 10, 16);
    ctx.fillStyle = '#f2c14e';
    rrect(ctx, -14, -10, 28, 20, 5);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#c99a2e';
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(-6, 10);
    ctx.moveTo(6, -10);
    ctx.lineTo(6, 10);
    ctx.stroke();
  },
  cow(ctx) {
    shadow(ctx, 0, 14, 22);
    ctx.fillStyle = '#333';
    ctx.fillRect(-14, 6, 4, 8);
    ctx.fillRect(10, 6, 4, 8);
    ellipse(ctx, 0, 0, 20, 12, '#fff');
    ellipse(ctx, -6, -2, 6, 5, '#333', null);
    ellipse(ctx, 8, 3, 4, 3, '#333', null);
    ellipse(ctx, 22, -6, 8, 7, '#fff');
    ellipse(ctx, 26, -3, 4, 3, '#ffb3c6', OL, 1);
    circle(ctx, 21, -9, 1.5, OL, null);
  },
  palm(ctx, d) {
    shadow(ctx, 8, 24, 20);
    ctx.strokeStyle = '#9c6b3c';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(-6, 0, 2, -18);
    ctx.stroke();
    const r = mulberry(d.x + d.y);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r();
      ctx.save();
      ctx.translate(2, -18);
      ctx.rotate(a);
      ellipse(ctx, 14, 0, 15, 5, i % 2 ? '#2f9e44' : '#40c057', OL, 1.5);
      ctx.restore();
    }
    circle(ctx, 0, -14, 3.5, '#6b4423', null);
    circle(ctx, 5, -15, 3.5, '#6b4423', null);
  },
  chest(ctx) {
    shadow(ctx, 0, 10, 18);
    ctx.fillStyle = '#9c6b3c';
    rrect(ctx, -16, -6, 32, 16, 3);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-16, -6);
    ctx.quadraticCurveTo(0, -20, 16, -6);
    ctx.fillStyle = '#b67c48';
    ctx.fill();
    ctx.stroke();
    circle(ctx, -6, -10, 3, '#ffd23f', null);
    circle(ctx, 3, -12, 3, '#ffd23f', null);
    circle(ctx, 9, -9, 2.5, '#ffd23f', null);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-3, -4, 6, 7);
  },
  skullflag(ctx, _d, t) {
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, 30);
    ctx.lineTo(-14, -20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14, -20);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-14 + i * 4, -20 + Math.sin(t * 4 + i * 0.8) * 2);
    for (let i = 8; i >= 0; i--) ctx.lineTo(-14 + i * 4, 0 + Math.sin(t * 4 + i * 0.8) * 2);
    ctx.closePath();
    ctx.fillStyle = '#111';
    ctx.fill();
    circle(ctx, 2, -11, 5, '#fff', null);
    circle(ctx, 0, -12, 1.4, '#111', null);
    circle(ctx, 4, -12, 1.4, '#111', null);
  },
  parrot(ctx, _d, t) {
    const bob = Math.sin(t * 3) * 2;
    ctx.save();
    ctx.translate(0, bob);
    ellipse(ctx, 0, 0, 8, 12, '#e03131');
    ellipse(ctx, 4, 2, 4, 8, '#1c7ed6', OL, 1.5, -0.3);
    circle(ctx, -1, -12, 6, '#e03131');
    poly(ctx, [-7, -12, -12, -9, -7, -8], '#ffd23f', OL, 1);
    circle(ctx, -2, -13, 1.6, '#111', null);
    poly(ctx, [-2, 11, 2, 22, 5, 11], '#2f9e44', OL, 1);
    ctx.restore();
  },
  anchor(ctx) {
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -10, 4, 0, Math.PI * 2);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 10);
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(-12, 6);
    ctx.quadraticCurveTo(0, 18, 12, 6);
    ctx.stroke();
  },
  lollipop(ctx, d, t) {
    shadow(ctx, 0, 30, 10);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-2, 0, 4, 30);
    circle(ctx, 0, -6, 16, d.c ?? '#ff4f9a');
    ctx.save();
    ctx.translate(0, -6);
    ctx.rotate(t * 0.3);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let a = 0; a < 14; a += 0.3) ctx.lineTo(Math.cos(a) * a, Math.sin(a) * a);
    ctx.stroke();
    ctx.restore();
  },
  candycane(ctx) {
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = OL;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(0, -10);
      ctx.arc(-9, -10, 9, 0, Math.PI, true);
    };
    path();
    ctx.lineWidth = 9;
    ctx.stroke();
    path();
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    path();
    ctx.strokeStyle = '#e03131';
    ctx.stroke();
    ctx.setLineDash([]);
  },
  cupcake(ctx) {
    shadow(ctx, 0, 14, 16);
    poly(ctx, [-12, 0, 12, 0, 8, 14, -8, 14], '#5ad1ff');
    circle(ctx, -6, -3, 7, '#fff0f6');
    circle(ctx, 6, -3, 7, '#fff0f6');
    circle(ctx, 0, -9, 8, '#fff0f6');
    circle(ctx, 0, -18, 4, '#e03131');
  },
  donut(ctx) {
    circle(ctx, 0, 0, 16, '#e8a35a');
    circle(ctx, 0, 0, 13, '#ff6db6', null);
    circle(ctx, 0, 0, 5, '#ffc4e1', OL, 2);
    const r = mulberry(9);
    for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI * 2;
      const rr = 7 + r() * 5;
      ctx.fillStyle = ['#fff', '#ffd23f', '#5ad1ff', '#7ee081'][i % 4];
      ctx.save();
      ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
      ctx.rotate(r() * 3);
      ctx.fillRect(-2, -0.7, 4, 1.4);
      ctx.restore();
    }
  },
  sprinkles(ctx) {
    const r = mulberry(42);
    for (let i = 0; i < 380; i++) {
      ctx.fillStyle = ['#ffffff', '#ffd23f', '#5ad1ff', '#7ee081', '#b88cff', '#ff4f9a'][i % 6];
      ctx.save();
      ctx.translate(X0 + r() * (X1 - X0), Y0 + r() * (Y1 - Y0));
      ctx.rotate(r() * 3);
      ctx.fillRect(-3, -1, 6, 2);
      ctx.restore();
    }
  },
  moon(ctx) {
    circle(ctx, 0, 0, 26, 'rgba(255,250,210,0.12)', null);
    circle(ctx, 0, 0, 18, '#fff7c2', null);
    circle(ctx, -5, -4, 3, '#e8dfa0', null);
    circle(ctx, 6, 5, 4, '#e8dfa0', null);
  },
  deadtree(ctx) {
    shadow(ctx, 0, 24, 16);
    ctx.strokeStyle = '#2a1f2e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 24);
    ctx.lineTo(0, -10);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(-12, -16);
    ctx.lineTo(-16, -14);
    ctx.moveTo(0, -10);
    ctx.lineTo(10, -24);
    ctx.moveTo(5, -17);
    ctx.lineTo(14, -16);
    ctx.moveTo(0, 6);
    ctx.lineTo(10, -2);
    ctx.stroke();
  },
  tombstone(ctx) {
    shadow(ctx, 0, 12, 14);
    ctx.beginPath();
    ctx.moveTo(-11, 12);
    ctx.lineTo(-11, -4);
    ctx.arc(0, -4, 11, Math.PI, 0);
    ctx.lineTo(11, 12);
    ctx.closePath();
    ctx.fillStyle = '#8f8fa3';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5c5c70';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RIP', 0, 2);
  },
  pumpkin(ctx) {
    shadow(ctx, 0, 10, 14);
    ellipse(ctx, -6, 0, 8, 10, '#ff8c1a');
    ellipse(ctx, 6, 0, 8, 10, '#ff8c1a');
    ellipse(ctx, 0, 0, 7, 11, '#ffa94d');
    ctx.fillStyle = '#2b8a3e';
    ctx.fillRect(-1.5, -15, 3, 6);
    poly(ctx, [-6, -3, -2, -3, -4, -7], '#3d1f00', null);
    poly(ctx, [2, -3, 6, -3, 4, -7], '#3d1f00', null);
    poly(ctx, [-6, 3, 6, 3, 3, 7, 0, 4, -3, 7], '#3d1f00', null);
  },
  ghost(ctx, d, t) {
    const y = Math.sin(t * 2 + d.x) * 6;
    const x = Math.sin(t * 0.6) * 60;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-12, 10);
    ctx.lineTo(-12, -4);
    ctx.arc(0, -4, 12, Math.PI, 0);
    ctx.lineTo(12, 10);
    for (let i = 0; i < 4; i++) ctx.lineTo(12 - (i + 0.5) * 6, 10 + (i % 2 ? 4 : -2) + Math.sin(t * 6 + i));
    ctx.closePath();
    ctx.fillStyle = '#f1f3ff';
    ctx.fill();
    circle(ctx, -4, -5, 2.4, '#222', null);
    circle(ctx, 4, -5, 2.4, '#222', null);
    ellipse(ctx, 0, 2, 2.5, 3.5, '#222', null);
    ctx.restore();
  },
  bat(ctx, d, t) {
    const x = Math.sin(t * 1.1 + d.x) * 40;
    const y = Math.cos(t * 1.7 + d.x) * 10;
    const f = Math.sin(t * 14 + d.x) * 6;
    ctx.save();
    ctx.translate(x, y);
    poly(ctx, [0, 0, -8, -4 - f, -16, 2 - f, -10, 2, -6, 6, 0, 3, 6, 6, 10, 2, 16, 2 - f, 8, -4 - f], '#1a1325', null);
    circle(ctx, -2, -1, 0.9, '#ff3b3b', null);
    circle(ctx, 2, -1, 0.9, '#ff3b3b', null);
    ctx.restore();
  },
  volcano(ctx) {
    poly(ctx, [-50, 40, -14, -26, 14, -26, 50, 40], '#5a3a2e');
    poly(ctx, [-14, -26, -6, -14, 0, -22, 6, -12, 14, -26], '#ff5e1a', null);
    ellipse(ctx, 0, -27, 14, 4, '#ffb13a', OL, 1.5);
    poly(ctx, [-6, -14, -10, 10, -3, 2, 0, 20, 4, -2, 6, -12], '#ff7a1a', null);
  },
  embers(ctx, _d, t) {
    const r = mulberry(7);
    for (let i = 0; i < 40; i++) {
      const x = X0 + r() * (X1 - X0) + Math.sin(t + i) * 6;
      const sp = 20 + r() * 30;
      const y = Y1 - ((t * sp + r() * (Y1 - Y0)) % (Y1 - Y0));
      const a = 0.4 + 0.4 * Math.sin(t * 3 + i);
      circle(ctx, x, y, 1.6 + r() * 1.5, `rgba(255,${120 + Math.floor(r() * 80)},40,${a})`, null);
    }
  },
  skull(ctx) {
    circle(ctx, 0, 0, 9, '#f1ead8');
    ctx.fillStyle = '#f1ead8';
    ctx.fillRect(-5, 5, 10, 6);
    circle(ctx, -3.5, -1, 2.5, '#2a1f1a', null);
    circle(ctx, 3.5, -1, 2.5, '#2a1f1a', null);
  },
  crystal(ctx, d) {
    const c = d.c ?? '#5ad1ff';
    poly(ctx, [-6, 10, -9, -6, -3, -16, 3, -6, 2, 10], c);
    poly(ctx, [2, 10, 4, -2, 9, -10, 12, 0, 9, 10], c);
    poly(ctx, [-5, -6, -3, -14, 0, -6], 'rgba(255,255,255,0.5)', null);
  },
  bones(ctx) {
    const bone = (x: number, y: number, r: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      ctx.fillStyle = '#f1ead8';
      ctx.fillRect(-9, -2, 18, 4);
      circle(ctx, -9, -2, 2.5, '#f1ead8', null);
      circle(ctx, -9, 2, 2.5, '#f1ead8', null);
      circle(ctx, 9, -2, 2.5, '#f1ead8', null);
      circle(ctx, 9, 2, 2.5, '#f1ead8', null);
      ctx.restore();
    };
    bone(-10, 0, 0.4);
    bone(10, 2, -0.6);
  },
  stars(ctx, _d, t) {
    const r = mulberry(3);
    for (let i = 0; i < 220; i++) {
      const x = X0 + r() * (X1 - X0);
      const y = Y0 + r() * (Y1 - Y0);
      const s = r() * 1.6 + 0.4;
      const a = 0.4 + 0.6 * Math.abs(Math.sin(t * (0.5 + r() * 2) + i));
      circle(ctx, x, y, s, `rgba(255,255,255,${a})`, null);
    }
  },
  planet(ctx, d) {
    const c = d.c ?? '#ff8c42';
    circle(ctx, 0, 0, 22, c);
    circle(ctx, -7, -7, 6, 'rgba(255,255,255,0.25)', null);
    ellipse(ctx, 0, 0, 36, 8, 'rgba(0,0,0,0)', 'rgba(255,255,255,0.7)', 3, -0.3);
  },
  rocket(ctx) {
    ctx.save();
    ctx.rotate(-0.5);
    poly(ctx, [0, -26, 8, -10, 8, 12, -8, 12, -8, -10], '#f1f3f5');
    poly(ctx, [-8, 4, -14, 16, -8, 12], '#e03131');
    poly(ctx, [8, 4, 14, 16, 8, 12], '#e03131');
    circle(ctx, 0, -6, 4, '#5ad1ff');
    poly(ctx, [-5, 12, 0, 24, 5, 12], '#ffb13a', null);
    ctx.restore();
  },
  satellite(ctx, _d, t) {
    ctx.save();
    ctx.rotate(Math.sin(t * 0.5) * 0.4);
    ctx.fillStyle = '#4dabf7';
    ctx.fillRect(-26, -6, 16, 12);
    ctx.fillRect(10, -6, 16, 12);
    ctx.strokeStyle = OL;
    ctx.strokeRect(-26, -6, 16, 12);
    ctx.strokeRect(10, -6, 16, 12);
    circle(ctx, 0, 0, 9, '#ced4da');
    ctx.restore();
  },
  ufo(ctx, _d, t) {
    const y = Math.sin(t * 1.5) * 8;
    ctx.save();
    ctx.translate(0, y);
    ctx.fillStyle = 'rgba(94,255,225,0.15)';
    poly(ctx, [-8, 6, 8, 6, 18, 50, -18, 50], 'rgba(94,255,225,0.14)', null);
    ellipse(ctx, 0, -5, 9, 8, 'rgba(170,240,255,0.9)');
    ellipse(ctx, 0, 2, 20, 6, '#adb5bd');
    for (let i = -2; i <= 2; i++) circle(ctx, i * 7, 3, 1.6, Math.sin(t * 8 + i) > 0 ? '#ffd23f' : '#ff4f9a', null);
    ctx.restore();
  },
  dinohead(ctx) {
    // the friendly dino face painted on the wall around the chomping gate
    ellipse(ctx, 0, 0, 86, 30, '#5fae4a');
    ellipse(ctx, 0, 4, 66, 18, '#6fc25a', null);
    for (let i = -2; i <= 2; i++) poly(ctx, [i * 16 - 7, -27, i * 16, -40 + Math.abs(i) * 3, i * 16 + 7, -27], '#ff7a1a');
    circle(ctx, -54, -6, 11, '#fff');
    circle(ctx, 54, -6, 11, '#fff');
    circle(ctx, -51, -5, 5, '#222', null);
    circle(ctx, 57, -5, 5, '#222', null);
    circle(ctx, -49, -8, 1.6, '#fff', null);
    circle(ctx, 59, -8, 1.6, '#fff', null);
    circle(ctx, -70, 14, 5, 'rgba(255,120,120,0.5)', null);
    circle(ctx, 70, 14, 5, 'rgba(255,120,120,0.5)', null);
    // mouth cavity
    ctx.fillStyle = '#5a0b16';
    rrect(ctx, -26, -6, 52, 30, 8);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  fern(ctx, d) {
    const r = mulberry(d.x + d.y * 3);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2 + r());
      ellipse(ctx, 0, -16, 6, 18, i % 2 ? '#2b8a3e' : '#37b24d', OL, 1.5);
      ctx.restore();
    }
  },
  waterfall(ctx, _d, t) {
    ctx.fillStyle = '#4dabf7';
    ctx.fillRect(-12, -32, 40, 64);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = ((t * 80 + i * 14) % 64) - 32;
      ctx.beginPath();
      ctx.moveTo(-8 + i * 6, y);
      ctx.lineTo(-8 + i * 6, y + 10);
      ctx.stroke();
    }
  },
  footprint(ctx) {
    ctx.fillStyle = 'rgba(60,40,20,0.25)';
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(i * 22, -i * 30);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.ellipse(k * 6, -12, 2.5, 4, k * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  },
  canopy(ctx) {
    const r = mulberry(11);
    const leaf = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r() * 6.28);
      ellipse(ctx, 0, 0, 22, 9, r() > 0.5 ? 'rgba(35,110,50,0.92)' : 'rgba(47,158,68,0.92)', 'rgba(20,60,20,0.6)', 1.5);
      ctx.restore();
    };
    for (let i = 0; i < 26; i++) leaf(-10 + r() * 50, -20 + r() * 760);
    for (let i = 0; i < 26; i++) leaf(410 - r() * 50, -20 + r() * 760);
  },
  clownface(ctx, _d, t) {
    // big clown face painted across the wall; the mouth is the tunnel
    ellipse(ctx, 0, 0, 150, 46, '#fff5e6');
    circle(ctx, -146, -4, 22, '#ff7b1a');
    circle(ctx, 146, -4, 22, '#ff7b1a');
    circle(ctx, -128, -26, 16, '#ff7b1a');
    circle(ctx, 128, -26, 16, '#ff7b1a');
    const blink = Math.sin(t * 1.3) > 0.97 ? 0.15 : 1;
    for (const sx of [-1, 1]) {
      ellipse(ctx, sx * 74, -10, 13, 16 * blink, '#fff');
      circle(ctx, sx * 74 + 2, -8, 5.5 * blink, '#3b5bdb', null);
      poly(ctx, [sx * 74 - 4, -30, sx * 74, -38, sx * 74 + 4, -30], '#3b5bdb', null);
      poly(ctx, [sx * 74 - 4, 10, sx * 74, 20, sx * 74 + 4, 10], '#3b5bdb', null);
      circle(ctx, sx * 46, 20, 9, 'rgba(255,90,110,0.45)', null);
    }
    // the mouth tunnel with big red lips
    ctx.fillStyle = '#ff3b5c';
    rrect(ctx, -40, -40, 80, 86, 30);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#3d0710';
    rrect(ctx, -24, -46, 48, 96, 10);
    ctx.fill();
    // nose sits on the forehead above the tunnel
    circle(ctx, 0, -40, 12, '#ff2d3d');
    circle(ctx, -4, -44, 3.5, 'rgba(255,255,255,0.6)', null);
  },
  tent(ctx) {
    poly(ctx, [-26, 24, 0, -24, 26, 24], '#fff');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-26, 24);
    ctx.lineTo(0, -24);
    ctx.lineTo(26, 24);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#e8323f';
    for (let i = -3; i < 3; i += 2) {
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(i * 9, 24);
      ctx.lineTo((i + 1) * 9, 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    poly(ctx, [0, -24, 0, -36, 10, -32], '#ffd23f', OL, 1.5);
  },
  balloon(ctx, d, t) {
    const y = Math.sin(t * 1.4 + d.x) * 5;
    ctx.save();
    ctx.translate(Math.sin(t + d.y) * 3, y);
    ctx.strokeStyle = 'rgba(40,20,50,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.quadraticCurveTo(5, 25, 0, 38);
    ctx.stroke();
    ellipse(ctx, 0, 0, 11, 13, d.c ?? '#ff3b3b');
    ellipse(ctx, -4, -5, 3, 4, 'rgba(255,255,255,0.5)', null);
    ctx.restore();
  },
  popcorn(ctx) {
    poly(ctx, [-11, -6, 11, -6, 8, 16, -8, 16], '#fff');
    ctx.fillStyle = '#e8323f';
    ctx.fillRect(-5, -6, 4, 22);
    ctx.fillRect(4, -6, 3, 22);
    for (let i = 0; i < 7; i++) circle(ctx, -9 + i * 3, -8 - (i % 2) * 4, 4, '#fff3bf', 'rgba(40,20,50,0.4)', 1);
  },
  lights(ctx, d, t) {
    // chasing carnival bulbs around the course border; uses d.x as unused placeholder
    void d;
    const pts: [number, number][] = [];
    for (let x = 30; x <= 370; x += 20) pts.push([x, 28]);
    for (let y = 48; y <= 700; y += 20) pts.push([370, y]);
    for (let x = 350; x >= 30; x -= 20) pts.push([x, 712]);
    for (let y = 692; y >= 48; y -= 20) pts.push([30, y]);
    pts.forEach(([x, y], i) => {
      const on = Math.floor(t * 6 + i) % 3 === 0;
      circle(ctx, x, y, 3.2, on ? '#fff59a' : '#b88a00', null);
      if (on) circle(ctx, x, y, 7, 'rgba(255,240,120,0.25)', null);
    });
  },
};

export function drawDecor(ctx: Ctx, d: DecorDef, t: number, th: Theme) {
  const f = DRAW[d.k];
  if (!f) return;
  ctx.save();
  ctx.translate(d.x, d.y);
  if (d.r) ctx.rotate(d.r);
  if (d.s) ctx.scale(d.s, d.s);
  f(ctx, d, t, th);
  ctx.restore();
}
