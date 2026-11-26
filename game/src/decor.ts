// Procedural cartoon props. Everything is drawn with canvas paths: no image assets.
import type { DecorDef } from './types';
import { mulberry, type Theme } from './themes';

export const OL = 'rgba(38,22,48,0.9)';
export const X0 = -260;
export const X1 = 660;
export const Y0 = -360;
export const Y1 = 1080;

type Ctx = CanvasRenderingContext2D;

const ANIMATED = new Set([
  'butterfly', 'cloud', 'ghost', 'bat', 'embers', 'stars', 'satellite', 'ufo', 'waterfall', 'balloon', 'lights', 'parrot', 'skullflag',
  'lantern', 'fountainspray', 'snowflakes', 'seaweed', 'fish', 'bubbles', 'robot', 'gearbig', 'steam', 'banner', 'dragon', 'torch',
  'hotair', 'bird', 'kite', 'neonsign', 'neonarrow',
]);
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

export function poly(ctx: Ctx, pts: number[], fill: string, stroke: string | null = OL, lw = 2) {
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

export function gear(ctx: Ctx, x: number, y: number, r: number, teeth: number, rot: number, fill: string) {
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = rot + (i / (teeth * 2)) * Math.PI * 2;
    const a1 = rot + ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 ? r * 0.78 : r;
    ctx.lineTo(x + Math.cos(a0) * rr, y + Math.sin(a0) * rr);
    ctx.lineTo(x + Math.cos(a1) * rr, y + Math.sin(a1) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = OL;
  ctx.lineWidth = 2;
  ctx.stroke();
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
  // ---------------------------------------------------------------- persian
  cypress(ctx) {
    shadow(ctx, 3, 30, 10);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-2, 22, 4, 8);
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.bezierCurveTo(12, -20, 11, 10, 0, 24);
    ctx.bezierCurveTo(-11, 10, -12, -20, 0, -40);
    ctx.fillStyle = '#1f6b3a';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.quadraticCurveTo(-6, -5, -3, 15);
    ctx.stroke();
  },
  pomtree(ctx) {
    shadow(ctx, 3, 22, 20);
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-3, 6, 6, 16);
    circle(ctx, -9, -2, 12, '#3a8f3e');
    circle(ctx, 9, -2, 12, '#3a8f3e');
    circle(ctx, 0, -12, 14, '#48a84c');
    for (const [x, y] of [[-10, -4], [6, -14], [10, 2], [-2, -2]]) {
      circle(ctx, x, y, 3.6, '#c81d3a', OL, 1);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(x - 0.8, y - 4.5, 1.6, 1.8);
    }
  },
  roses(ctx, d) {
    const r = mulberry(d.x + d.y * 5);
    circle(ctx, 0, 0, 14, '#2b7a3a', OL, 1.5);
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * 18;
      const y = (r() - 0.5) * 18;
      circle(ctx, x, y, 3.6, i % 2 ? '#e0245e' : '#ff6f91', 'rgba(60,0,20,0.7)', 1);
      circle(ctx, x, y, 1.4, 'rgba(120,0,30,0.8)', null);
    }
  },
  iwan(ctx) {
    // tiled arched gateway (iwan) with a pointed arch
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-58, -18, 120, 36);
    ctx.fillStyle = '#1f6fb2';
    rrect(ctx, -60, -24, 120, 46, 4);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    // girih-ish star band
    ctx.save();
    rrect(ctx, -60, -24, 120, 46, 4);
    ctx.clip();
    for (let x = -56; x < 60; x += 14) {
      ctx.save();
      ctx.translate(x, -16);
      ctx.fillStyle = '#f2c14e';
      for (let k = 0; k < 8; k++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-0.8, -4.5, 1.6, 4.5);
      }
      ctx.restore();
    }
    ctx.restore();
    // pointed arch
    ctx.beginPath();
    ctx.moveTo(-20, 22);
    ctx.lineTo(-20, 2);
    ctx.quadraticCurveTo(-20, -14, 0, -22);
    ctx.quadraticCurveTo(20, -14, 20, 2);
    ctx.lineTo(20, 22);
    ctx.closePath();
    ctx.fillStyle = '#12205e';
    ctx.fill();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    ctx.stroke();
    // muqarnas hint
    ctx.fillStyle = '#5ad1ff';
    for (let i = -2; i <= 2; i++) circle(ctx, i * 6, -10 + Math.abs(i) * 3, 2, '#5ad1ff', null);
    // side minarets
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#e8d9b0';
      rrect(ctx, sx * 66 - 5, -30, 10, 52, 3);
      ctx.fill();
      ctx.strokeStyle = OL;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx * 66, -30, 6, Math.PI, 0);
      ctx.fillStyle = '#1fa6a6';
      ctx.fill();
      ctx.stroke();
      circle(ctx, sx * 66, -38, 1.8, '#f2c14e', null);
    }
  },
  lantern(ctx, d, t) {
    const flick = 0.75 + 0.25 * Math.sin(t * 9 + d.x) * Math.sin(t * 5.3);
    circle(ctx, 0, 6, 16, `rgba(255,200,80,${0.22 * flick})`, null);
    ctx.strokeStyle = '#8a6a12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(6, -4);
    ctx.lineTo(8, 10);
    ctx.lineTo(0, 16);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,${190 + Math.floor(40 * flick)},90,1)`;
    ctx.fill();
    ctx.strokeStyle = '#8a6a12';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(138,106,18,0.8)';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 16);
    ctx.moveTo(-7, 4);
    ctx.lineTo(7, 4);
    ctx.stroke();
  },
  fountainspray(ctx, _d, t) {
    // animated jets arcing out of the central fountain
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      ctx.strokeStyle = 'rgba(220,250,255,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.quadraticCurveTo(Math.cos(a) * 14, Math.sin(a) * 14 - 16, Math.cos(a) * 22, Math.sin(a) * 22);
      ctx.stroke();
      const ph = (t * 1.6 + i / 8) % 1;
      circle(ctx, Math.cos(a) * (6 + 16 * ph), Math.sin(a) * (6 + 16 * ph) - Math.sin(ph * Math.PI) * 10, 1.5, 'rgba(255,255,255,0.9)', null);
    }
    circle(ctx, 0, 0, 6, '#bff3ff', 'rgba(255,255,255,0.8)', 1.5);
    const p = (t * 1.2) % 1;
    circle(ctx, 0, 0, 8 + p * 18, 'rgba(0,0,0,0)', `rgba(255,255,255,${0.6 * (1 - p)})`, 1.5);
  },
  // ---------------------------------------------------------------- desert
  obelisk(ctx) {
    shadow(ctx, 4, 26, 12);
    poly(ctx, [-7, 26, -5, -26, 0, -34, 5, -26, 7, 26], '#d9a75a');
    ctx.fillStyle = 'rgba(120,70,20,0.6)';
    for (let y = -18; y < 20; y += 8) ctx.fillRect(-2, y, 4, 3);
  },
  camel(ctx) {
    shadow(ctx, 0, 16, 24);
    ctx.fillStyle = '#b07a3a';
    ctx.fillRect(-14, 4, 3, 12);
    ctx.fillRect(10, 4, 3, 12);
    ellipse(ctx, 0, 0, 18, 9, '#c98b52');
    ellipse(ctx, -5, -8, 7, 7, '#c98b52');
    ellipse(ctx, 6, -7, 6, 6, '#c98b52');
    ctx.strokeStyle = OL;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, -2);
    ctx.lineTo(24, -14);
    ctx.stroke();
    ctx.strokeStyle = '#c98b52';
    ctx.lineWidth = 3;
    ctx.stroke();
    ellipse(ctx, 27, -15, 6, 4, '#c98b52');
    circle(ctx, 28, -16, 1.2, OL, null);
  },
  cactus(ctx) {
    shadow(ctx, 2, 22, 12);
    ctx.lineCap = 'round';
    const arm = (w: number, col: string) => {
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(0, -20);
      ctx.moveTo(0, 2);
      ctx.lineTo(-10, 2);
      ctx.lineTo(-10, -10);
      ctx.moveTo(0, -4);
      ctx.lineTo(9, -4);
      ctx.lineTo(9, -14);
      ctx.stroke();
    };
    arm(12, OL);
    arm(8, '#3c9a4a');
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-1.5, 18);
    ctx.lineTo(-1.5, -18);
    ctx.stroke();
    circle(ctx, 0, -22, 3, '#ff6fb5', null);
  },
  pyramidface(ctx) {
    // doorway at the base of the pyramid island + eye of mystery
    ctx.fillStyle = '#3d2a14';
    ctx.beginPath();
    ctx.moveTo(-14, 50);
    ctx.lineTo(-14, 34);
    ctx.lineTo(0, 24);
    ctx.lineTo(14, 34);
    ctx.lineTo(14, 50);
    ctx.closePath();
    ctx.fill();
    ellipse(ctx, 0, -20, 12, 6, '#fff3d6', OL, 1.5);
    circle(ctx, 0, -20, 4, '#1f6fb2', null);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-6, -6);
    ctx.stroke();
  },
  // ---------------------------------------------------------------- arctic
  pine(ctx) {
    shadow(ctx, 3, 24, 16);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-3, 14, 6, 10);
    poly(ctx, [-18, 16, 0, -6, 18, 16], '#2f7a4a');
    poly(ctx, [-14, 2, 0, -20, 14, 2], '#358a52');
    poly(ctx, [-10, -12, 0, -32, 10, -12], '#3c9a5a');
    poly(ctx, [-8, -14, 0, -32, 8, -14, 3, -12, 0, -16, -3, -12], '#ffffff', null);
    poly(ctx, [-12, 2, -4, -4, 0, 0, 5, -4, 12, 2], 'rgba(255,255,255,0.9)', null);
  },
  polarbear(ctx) {
    shadow(ctx, 0, 14, 22);
    ellipse(ctx, 0, 0, 20, 12, '#fbfdff');
    ellipse(ctx, 20, -6, 9, 8, '#fbfdff');
    circle(ctx, 16, -13, 3, '#fbfdff');
    circle(ctx, 22, -5, 1.4, OL, null);
    circle(ctx, 28, -4, 1.8, OL, null);
    for (const x of [-12, -4, 6, 12]) {
      ctx.fillStyle = '#eef4fa';
      ctx.fillRect(x - 2, 8, 5, 6);
    }
  },
  iceblock(ctx) {
    shadow(ctx, 2, 12, 16);
    ctx.fillStyle = 'rgba(190,235,255,0.95)';
    rrect(ctx, -14, -12, 28, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#86afc9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(-9, -6);
    ctx.lineTo(-2, -9);
    ctx.stroke();
  },
  igloo(ctx) {
    // dome over the tunnel wall
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 6, 92, 44, 0, Math.PI, 0);
    ctx.lineTo(92, 30);
    ctx.lineTo(-92, 30);
    ctx.closePath();
    ctx.fillStyle = '#f4fbff';
    ctx.fill();
    ctx.strokeStyle = '#86afc9';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(134,175,201,0.7)';
    ctx.lineWidth = 1.5;
    for (let y = -36, row = 0; y < 30; y += 12, row++) {
      ctx.beginPath();
      ctx.moveTo(-92, y);
      ctx.lineTo(92, y);
      ctx.stroke();
      for (let x = -92 + (row % 2) * 12; x < 92; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
    }
    ctx.restore();
    // tunnel mouth
    ctx.beginPath();
    ctx.moveTo(-26, 30);
    ctx.lineTo(-26, 8);
    ctx.arc(0, 8, 26, Math.PI, 0);
    ctx.lineTo(26, 30);
    ctx.closePath();
    ctx.fillStyle = '#1d3b55';
    ctx.fill();
    ctx.strokeStyle = '#86afc9';
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  snowflakes(ctx, _d, t) {
    const r = mulberry(17);
    for (let i = 0; i < 70; i++) {
      const x0 = X0 + r() * (X1 - X0);
      const sp = 14 + r() * 22;
      const y = Y0 + ((t * sp + r() * (Y1 - Y0)) % (Y1 - Y0));
      const x = x0 + Math.sin(t * 0.8 + i) * 10;
      circle(ctx, x, y, 1.2 + r() * 1.8, 'rgba(255,255,255,0.85)', null);
    }
  },
  // ---------------------------------------------------------------- reef
  seaweed(ctx, d, t) {
    for (let k = -1; k <= 1; k++) {
      ctx.strokeStyle = k ? '#2b8a3e' : '#37b24d';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(k * 7, 28);
      for (let i = 1; i <= 6; i++) ctx.lineTo(k * 7 + Math.sin(t * 1.5 + i * 0.7 + k + d.y) * (i * 1.4), 28 - i * 10);
      ctx.stroke();
    }
  },
  fish(ctx, d, t) {
    const span = 120;
    const x = Math.sin(t * 0.5 + d.y) * span;
    const dir = Math.cos(t * 0.5 + d.y) >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(x, Math.sin(t * 2 + d.x) * 4);
    ctx.scale(dir, 1);
    poly(ctx, [-10, 0, -18, -7, -18, 7], d.c ?? '#ffd23f', OL, 1.5);
    ellipse(ctx, 0, 0, 12, 7, d.c ?? '#ffd23f', OL, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(-3, -6, 2.5, 12);
    circle(ctx, 6, -2, 1.6, OL, null);
    ctx.restore();
  },
  starfish(ctx) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? 6 : 14;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#ff8c42';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    circle(ctx, 0, -6, 1.2, '#fff3bf', null);
    circle(ctx, 4, 2, 1.2, '#fff3bf', null);
  },
  shell(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-14, -2);
    ctx.quadraticCurveTo(0, -18, 14, -2);
    ctx.closePath();
    ctx.fillStyle = '#ffd6e0';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,100,130,0.6)';
    ctx.lineWidth = 1;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.lineTo(k * 5, -9 + Math.abs(k));
      ctx.stroke();
    }
  },
  bubbles(ctx, _d, t) {
    const r = mulberry(23);
    for (let i = 0; i < 45; i++) {
      const x0 = X0 + r() * (X1 - X0);
      const sp = 20 + r() * 30;
      const y = Y1 - ((t * sp + r() * (Y1 - Y0)) % (Y1 - Y0));
      circle(ctx, x0 + Math.sin(t * 2 + i) * 4, y, 1.5 + r() * 3, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.45)', 1);
    }
  },
  // ---------------------------------------------------------------- western
  tracks(ctx) {
    ctx.fillStyle = '#6b4423';
    for (let x = -160; x <= 160; x += 14) ctx.fillRect(x - 3, -20, 7, 40);
    ctx.fillStyle = '#8d939a';
    ctx.fillRect(-165, -13, 330, 4);
    ctx.fillRect(-165, 9, 330, 4);
  },
  saloon(ctx) {
    // false-front saloon facade painted across the wall
    ctx.fillStyle = '#b67c48';
    rrect(ctx, -150, -26, 300, 52, 3);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(80,45,20,0.5)';
    ctx.lineWidth = 1;
    for (let y = -20; y < 26; y += 7) {
      ctx.beginPath();
      ctx.moveTo(-150, y);
      ctx.lineTo(150, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3d6';
    rrect(ctx, -110, -20, 70, 18, 3);
    ctx.fill();
    rrect(ctx, 40, -20, 70, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#8a1c1c';
    ctx.font = 'bold 13px "Lilita One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SALOON', -75, -10);
    ctx.fillText('SALOON', 75, -10);
    ctx.fillStyle = '#3d2412';
    ctx.fillRect(-28, -24, 56, 50);
  },
  cowskull(ctx) {
    ctx.strokeStyle = '#f1ead8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(-16, -8, -18, -18);
    ctx.moveTo(6, -4);
    ctx.quadraticCurveTo(16, -8, 18, -18);
    ctx.stroke();
    ellipse(ctx, 0, 2, 8, 11, '#f1ead8');
    circle(ctx, -3.5, -1, 2.2, '#2a1f1a', null);
    circle(ctx, 3.5, -1, 2.2, '#2a1f1a', null);
  },
  wheel(ctx) {
    circle(ctx, 0, 0, 16, 'rgba(0,0,0,0)', '#6b4423', 4);
    circle(ctx, 0, 0, 4, '#6b4423', null);
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.stroke();
    }
  },
  wanted(ctx) {
    ctx.fillStyle = '#f3e1b6';
    ctx.save();
    ctx.rotate(0.08);
    rrect(ctx, -14, -18, 28, 36, 2);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#5a3a1e';
    ctx.font = '7px "Lilita One", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WANTED', 0, -10);
    circle(ctx, 0, 2, 7, '#ffffff', OL, 1.5);
    ctx.restore();
  },
  // ---------------------------------------------------------------- factory
  robot(ctx, _d, t) {
    shadow(ctx, 0, 22, 14);
    ctx.fillStyle = '#9aa5b1';
    ctx.fillRect(-8, 12, 5, 10);
    ctx.fillRect(3, 12, 5, 10);
    ctx.fillStyle = '#c5ced8';
    rrect(ctx, -12, -6, 24, 20, 4);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    rrect(ctx, -9, -22, 18, 14, 4);
    ctx.fill();
    ctx.stroke();
    const blink = Math.sin(t * 3) > 0.9 ? '#ff5e1a' : '#5effe1';
    circle(ctx, -4, -15, 2.2, blink, null);
    circle(ctx, 4, -15, 2.2, blink, null);
    ctx.strokeStyle = OL;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(0, -28);
    ctx.stroke();
    circle(ctx, 0, -29, 2, '#ff3e6c', null);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-5, 0, 10, 4);
  },
  gearbig(ctx, _d, t) {
    gear(ctx, 0, 0, 18, 10, t * 0.8, '#8d99a6');
    circle(ctx, 0, 0, 5, '#5c6670', null);
  },
  pipe(ctx) {
    ctx.fillStyle = '#7d8a99';
    ctx.fillRect(-8, -60, 16, 120);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.strokeRect(-8, -60, 16, 120);
    for (const y of [-40, 0, 40]) {
      ctx.fillStyle = '#5c6670';
      ctx.fillRect(-10, y - 3, 20, 6);
    }
  },
  warning(ctx) {
    poly(ctx, [0, -16, 16, 12, -16, 12], '#ffd23f');
    ctx.fillStyle = OL;
    ctx.fillRect(-1.5, -6, 3, 10);
    ctx.fillRect(-1.5, 6, 3, 3);
  },
  steam(ctx, d, t) {
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.5 + i / 4 + d.y * 0.01) % 1;
      circle(ctx, Math.sin(p * 6 + i) * 5, -10 - p * 40, 4 + p * 8, `rgba(230,236,245,${0.45 * (1 - p)})`, null);
    }
  },
  // ---------------------------------------------------------------- castle
  tower(ctx) {
    shadow(ctx, 3, 30, 22);
    ctx.fillStyle = '#9e9e9e';
    ctx.fillRect(-18, -20, 36, 50);
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.strokeRect(-18, -20, 36, 50);
    for (let x = -18; x < 18; x += 12) {
      ctx.fillStyle = '#b5b5b5';
      ctx.fillRect(x, -28, 7, 9);
      ctx.strokeRect(x, -28, 7, 9);
    }
    ctx.fillStyle = '#2b2b2b';
    rrect(ctx, -4, -6, 8, 14, 4);
    ctx.fill();
  },
  banner(ctx, d, t) {
    ctx.strokeStyle = '#5a3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(0, -30);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -28);
    for (let i = 0; i <= 5; i++) ctx.lineTo(i * 4 + Math.sin(t * 4 + i) * 1.5, -28 + Math.sin(t * 3 + i * 0.6) * 1.5);
    ctx.lineTo(20, 4);
    ctx.lineTo(10, -2);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fillStyle = d.c ?? '#3b5bdb';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    circle(ctx, 10, -14, 4, '#ffd23f', null);
  },
  dragon(ctx, _d, t) {
    const breathe = (t % 3) / 3;
    ctx.save();
    ctx.scale(-1, 1);
    shadow(ctx, 0, 26, 30);
    // wings
    const flap = Math.sin(t * 3) * 6;
    poly(ctx, [-4, -6, -30, -30 - flap, -22, -6, -34, -12 - flap, -10, 6], '#7b2ff7');
    // body + neck + head
    ellipse(ctx, 0, 6, 22, 14, '#9b5cff');
    ctx.strokeStyle = OL;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.quadraticCurveTo(26, -10, 28, -22);
    ctx.stroke();
    ctx.strokeStyle = '#9b5cff';
    ctx.lineWidth = 7;
    ctx.stroke();
    ellipse(ctx, 32, -26, 10, 7, '#9b5cff');
    circle(ctx, 34, -29, 1.8, '#ffd23f', null);
    poly(ctx, [26, -32, 24, -40, 30, -33], '#ffd23f', OL, 1);
    for (let i = -2; i <= 1; i++) poly(ctx, [i * 8 - 3, -6, i * 8, -13, i * 8 + 3, -6], '#ffd23f', OL, 1);
    // fire!
    if (breathe < 0.35) {
      const k = breathe / 0.35;
      for (let i = 0; i < 6; i++) {
        const fx = 42 + i * 8 * k * 1.6;
        circle(ctx, fx, -24 + Math.sin(t * 20 + i) * 2, 3 + i * 1.3 * k, i % 2 ? '#ffb13a' : '#ff5e1a', null);
      }
    }
    ctx.restore();
  },
  torch(ctx, d, t) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-2, -2, 4, 16);
    const f = 0.8 + 0.2 * Math.sin(t * 12 + d.y);
    circle(ctx, 0, -6, 12 * f, 'rgba(255,170,60,0.22)', null);
    ellipse(ctx, 0, -6, 4 * f, 7 * f, '#ff7a1a', null);
    ellipse(ctx, 0, -5, 2 * f, 4 * f, '#ffe066', null);
  },
  catapult(ctx) {
    shadow(ctx, 0, 14, 20);
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(-16, 4, 32, 6);
    ctx.strokeStyle = '#5a3418';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(10, -16);
    ctx.stroke();
    circle(ctx, 11, -18, 5, '#7a645a');
    circle(ctx, -12, 12, 4, '#3d2412', null);
    circle(ctx, 12, 12, 4, '#3d2412', null);
  },
  castlegate(ctx) {
    // stone gatehouse across the wall with crenellations
    ctx.fillStyle = '#b0b0b0';
    rrect(ctx, -44, -34, 88, 58, 3);
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let x = -44; x < 44; x += 14) {
      ctx.fillStyle = '#c4c4c4';
      ctx.fillRect(x, -44, 9, 11);
      ctx.strokeRect(x, -44, 9, 11);
    }
    ctx.beginPath();
    ctx.moveTo(-25, 24);
    ctx.lineTo(-25, -6);
    ctx.arc(0, -6, 25, Math.PI, 0);
    ctx.lineTo(25, 24);
    ctx.closePath();
    ctx.fillStyle = '#2b2b2b';
    ctx.fill();
    ctx.stroke();
  },
  // ---------------------------------------------------------------- sky
  hotair(ctx, d, t) {
    const y = Math.sin(t * 0.8 + d.x) * 8;
    ctx.save();
    ctx.translate(0, y);
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(-5, 22);
    ctx.moveTo(8, 10);
    ctx.lineTo(5, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.bezierCurveTo(-22, 0, -16, -26, 0, -26);
    ctx.bezierCurveTo(16, -26, 22, 0, 8, 12);
    ctx.closePath();
    ctx.fillStyle = d.c ?? '#ff3e6c';
    ctx.fill();
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(-3, -25, 6, 36);
    ctx.fillStyle = '#9c6b3c';
    ctx.fillRect(-6, 22, 12, 8);
    ctx.strokeRect(-6, 22, 12, 8);
    ctx.restore();
  },
  bird(ctx, d, t) {
    const x = ((t * 30 + d.x * 3) % 500) - 250;
    const f = Math.sin(t * 10 + d.y) * 4;
    ctx.strokeStyle = OL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, -f);
    ctx.quadraticCurveTo(x - 4, -4, x, 0);
    ctx.quadraticCurveTo(x + 4, -4, x + 8, -f);
    ctx.stroke();
  },
  kite(ctx, d, t) {
    const sway = Math.sin(t * 1.4 + d.y) * 0.25;
    ctx.save();
    ctx.rotate(sway);
    poly(ctx, [0, -22, 12, 0, 0, 18, -12, 0], '#ff6fb5');
    poly(ctx, [0, -22, 12, 0, 0, 0], '#ffd23f', OL, 1);
    ctx.strokeStyle = 'rgba(60,40,20,0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    for (let i = 1; i < 6; i++) ctx.lineTo(Math.sin(t * 3 + i) * 4, 18 + i * 7);
    ctx.stroke();
    ctx.restore();
  },
  // ---------------------------------------------------------------- neon
  neonsign(ctx, _d, t) {
    const on = Math.sin(t * 7) > -0.85;
    ctx.font = '22px "Lilita One", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#ff2bd6';
    ctx.shadowBlur = on ? 14 : 0;
    ctx.fillStyle = on ? '#ffc2f5' : '#5a2a55';
    ctx.fillText('PINBALL PALACE', 0, 0);
    ctx.shadowBlur = 0;
  },
  neonarrow(ctx, _d, t) {
    for (let i = 0; i < 3; i++) {
      const on = Math.floor(t * 5) % 3 === 2 - i;
      ctx.strokeStyle = on ? '#ffe600' : 'rgba(255,230,0,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-7, 20 - i * 12 + 6);
      ctx.lineTo(0, 20 - i * 12);
      ctx.lineTo(7, 20 - i * 12 + 6);
      ctx.stroke();
    }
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
