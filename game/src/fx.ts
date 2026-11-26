// Particles, pop-up text and screen shake.
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'confetti' | 'ring' | 'spark' | 'star';
  rot: number;
  vr: number;
  g: number;
}

export interface Popup {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

const CONFETTI = ['#ff3e6c', '#ffd23f', '#3bd4ff', '#7ee081', '#b88cff', '#ff8c42', '#ffffff'];

export class Fx {
  parts: Particle[] = [];
  popups: Popup[] = [];
  shakeT = 0;
  shakeMag = 0;
  flash = 0;

  private add(p: Partial<Particle> & { x: number; y: number }) {
    this.parts.push({
      vx: 0, vy: 0, life: 0.6, max: 0.6, size: 2, color: '#fff', kind: 'dot', rot: 0, vr: 0, g: 0, ...p,
    } as Particle);
  }

  burst(x: number, y: number, n: number, color: string, speed = 120, size = 2.2, life = 0.45) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.8);
      const l = life * (0.6 + Math.random() * 0.6);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size: size * (0.6 + Math.random() * 0.8), color });
    }
  }

  sparks(x: number, y: number, n: number, color = '#fff6c2') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 90 + Math.random() * 160;
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.25, max: 0.25, size: 1.6, color, kind: 'spark' });
    }
  }

  ring(x: number, y: number, color: string, size = 30, life = 0.5) {
    this.add({ x, y, life, max: life, size, color, kind: 'ring' });
  }

  confetti(x: number, y: number, n = 60, spread = 260) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const s = spread * (0.4 + Math.random() * 0.9);
      const l = 1.4 + Math.random();
      this.add({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size: 3 + Math.random() * 3,
        color: CONFETTI[i % CONFETTI.length], kind: 'confetti', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, g: 380,
      });
    }
  }

  stars(x: number, y: number, n: number, color = '#ffe066') {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = 120 + Math.random() * 40;
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.7, max: 0.7, size: 5, color, kind: 'star', vr: 6 });
    }
  }

  splash(x: number, y: number, color = '#bfe9ff') {
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.8;
      const s = 80 + Math.random() * 170;
      const l = 0.5 + Math.random() * 0.4;
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size: 2 + Math.random() * 2.5, color, g: 520 });
    }
    this.ring(x, y, color, 26, 0.6);
    this.ring(x, y, color, 40, 0.9);
  }

  popup(text: string, x: number, y: number, color = '#fff', size = 30, life = 1.4) {
    this.popups.push({ text, x, y, life, max: life, color, size });
  }

  shake(mag: number, time = 0.25) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, time);
  }

  update(dt: number) {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind !== 'confetti') {
        p.vx *= 1 - 3 * dt;
        p.vy *= p.g ? 1 : 1 - 3 * dt;
      } else {
        p.vx *= 1 - 1.5 * dt;
      }
    }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const p of this.popups) {
      p.life -= dt;
      p.y -= 26 * dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.shakeT === 0) this.shakeMag = 0;
    this.flash = Math.max(0, this.flash - dt * 2.5);
  }

  shakeOffset(): [number, number] {
    if (this.shakeT <= 0) return [0, 0];
    const m = this.shakeMag * Math.min(1, this.shakeT * 4);
    return [(Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m];
  }
}
