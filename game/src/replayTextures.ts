// Procedural PBR-style textures for the 3D replays: every surface gets a colour map, a normal
// map (derived from a painted height map) and a roughness map. Nothing is downloaded.
import type { ThemeId } from './types';
import { mulberry } from './themes';

export type MatFamily =
  | 'wood' | 'brick' | 'stone' | 'metal' | 'candy' | 'hedge' | 'ice' | 'neon' | 'bamboo' | 'gold' | 'tile' | 'plastic';

/** Which material family a theme's walls are made of. */
export function familyForTheme(id: ThemeId): MatFamily {
  const map: Partial<Record<ThemeId, MatFamily>> = {
    meadow: 'wood', windmill: 'wood', pirate: 'wood', candy: 'candy', haunted: 'stone', volcano: 'stone', space: 'metal',
    jungle: 'wood', carnival: 'candy', persian: 'tile', desert: 'stone', arctic: 'ice', reef: 'plastic', western: 'wood',
    factory: 'metal', castle: 'stone', sky: 'plastic', neon: 'neon', xmas: 'candy', street: 'stone', zen: 'wood',
    kitchen: 'metal', hive: 'plastic', lab: 'metal', tornado: 'wood', rock: 'neon', toy: 'plastic', tiki: 'bamboo',
    alien: 'wood', raceway: 'candy', board: 'wood', maze: 'hedge', fairy: 'plastic', planets: 'neon', piano: 'gold', clock: 'gold',
  };
  return map[id] ?? 'plastic';
}

/** Surface response per family (applied on the material). */
export const FAMILY_PBR: Record<MatFamily, { roughness: number; metalness: number; normal: number; clearcoat?: number }> = {
  wood: { roughness: 0.75, metalness: 0, normal: 1.0 },
  brick: { roughness: 0.9, metalness: 0, normal: 1.2 },
  stone: { roughness: 0.85, metalness: 0, normal: 1.3 },
  metal: { roughness: 0.35, metalness: 0.85, normal: 0.6 },
  candy: { roughness: 0.25, metalness: 0, normal: 0.4, clearcoat: 0.8 },
  hedge: { roughness: 0.95, metalness: 0, normal: 1.6 },
  ice: { roughness: 0.12, metalness: 0, normal: 0.5, clearcoat: 1 },
  neon: { roughness: 0.3, metalness: 0.2, normal: 0.3 },
  bamboo: { roughness: 0.55, metalness: 0, normal: 0.9, clearcoat: 0.3 },
  gold: { roughness: 0.28, metalness: 1, normal: 0.7 },
  tile: { roughness: 0.2, metalness: 0, normal: 0.8, clearcoat: 0.9 },
  plastic: { roughness: 0.32, metalness: 0, normal: 0.35, clearcoat: 0.6 },
};

/**
 * Convert a height field (0..1, row-major) into an RGBA tangent-space normal map.
 * Pure function so it can be unit tested.
 */
export function heightToNormal(height: Float32Array, w: number, h: number, strength = 2, wrap = true): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const at = (x: number, y: number) => {
    if (wrap) {
      x = (x + w) % w;
      y = (y + h) % h;
    } else {
      x = Math.max(0, Math.min(w - 1, x));
      y = Math.max(0, Math.min(h - 1, y));
    }
    return height[y * w + x];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Sobel gradient
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * strength;
      let ny = dy * strength; // canvas y is down; tangent space y is up
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const i = (y * w + x) * 4;
      out[i] = Math.round((nx * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

export interface TexSet {
  map: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  rough: HTMLCanvasElement;
}

type C2D = CanvasRenderingContext2D;

function canvas(w: number, h = w): [HTMLCanvasElement, C2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tint(hex: string, k: number): string {
  const [r, g, b] = hexRgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/** Height canvas (grey) → normal-map canvas. */
function normalFrom(hc: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = hc.width;
  const h = hc.height;
  const src = hc.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) height[i] = src[i * 4] / 255;
  const [c, ctx] = canvas(w, h);
  const img = ctx.createImageData(w, h);
  img.data.set(heightToNormal(height, w, h, strength));
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Themed texture set (tileable, 256px). `base` is the main colour, `accent` a secondary one.
 * The pattern runs along U, so walls can repeat it down their length.
 */
export function makeTexSet(family: MatFamily, base: string, accent: string, seed = 1): TexSet {
  const S = 256;
  const r = mulberry(seed * 977 + family.length * 31);
  const [map, m] = canvas(S);
  const [hgt, hc] = canvas(S);
  const [rough, rc] = canvas(S);
  const pbr = FAMILY_PBR[family];
  m.fillStyle = base;
  m.fillRect(0, 0, S, S);
  hc.fillStyle = '#808080';
  hc.fillRect(0, 0, S, S);
  const rv = Math.round(pbr.roughness * 255);
  rc.fillStyle = `rgb(${rv},${rv},${rv})`;
  rc.fillRect(0, 0, S, S);
  const noise = (ctx: C2D, n: number, a: number, light = true) => {
    for (let i = 0; i < n; i++) {
      const v = light ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${a * r()})`;
      ctx.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
    }
  };

  switch (family) {
    case 'wood': {
      const rows = 4;
      for (let k = 0; k < rows; k++) {
        const y0 = (k * S) / rows;
        m.fillStyle = tint(base, (r() - 0.5) * 0.18);
        m.fillRect(0, y0, S, S / rows);
        // grain
        for (let g = 0; g < 26; g++) {
          const yy = y0 + r() * (S / rows);
          const amp = 1 + r() * 3;
          m.strokeStyle = `rgba(60,30,10,${0.08 + r() * 0.12})`;
          hc.strokeStyle = `rgba(60,60,60,${0.25 + r() * 0.2})`;
          m.lineWidth = hc.lineWidth = 0.6 + r() * 1.2;
          m.beginPath();
          hc.beginPath();
          const ph = r() * 6;
          for (let x = 0; x <= S; x += 8) {
            const y = yy + Math.sin(x * 0.02 + ph) * amp;
            if (x === 0) {
              m.moveTo(x, y);
              hc.moveTo(x, y);
            } else {
              m.lineTo(x, y);
              hc.lineTo(x, y);
            }
          }
          m.stroke();
          hc.stroke();
        }
        // knots
        if (r() > 0.4) {
          const kx = r() * S;
          const ky = y0 + (S / rows) * (0.3 + r() * 0.4);
          m.fillStyle = 'rgba(70,35,10,0.35)';
          m.beginPath();
          m.ellipse(kx, ky, 6 + r() * 6, 3 + r() * 2, 0, 0, Math.PI * 2);
          m.fill();
        }
        // plank seam + nail heads
        m.fillStyle = 'rgba(40,20,5,0.55)';
        m.fillRect(0, y0, S, 2);
        hc.fillStyle = '#202020';
        hc.fillRect(0, y0, S, 3);
        for (const nx of [S * 0.25, S * 0.75]) {
          m.fillStyle = 'rgba(60,60,60,0.8)';
          m.beginPath();
          m.arc(nx + (k % 2) * 30, y0 + S / rows / 2, 2.2, 0, Math.PI * 2);
          m.fill();
          hc.fillStyle = '#c0c0c0';
          hc.beginPath();
          hc.arc(nx + (k % 2) * 30, y0 + S / rows / 2, 2.4, 0, Math.PI * 2);
          hc.fill();
        }
      }
      break;
    }
    case 'brick':
    case 'stone': {
      const bh = family === 'brick' ? 32 : 48;
      for (let y = 0, row = 0; y < S; y += bh, row++) {
        const bw = family === 'brick' ? 64 : 56 + Math.floor(r() * 3) * 16;
        for (let x = -(row % 2) * (bw / 2); x < S; x += bw) {
          const w = family === 'brick' ? bw : bw - r() * 10;
          m.fillStyle = tint(base, (r() - 0.5) * 0.25);
          m.fillRect(x + 2, y + 2, w - 4, bh - 4);
          // chiselled height: raised block, rounded edge
          const g = hc.createLinearGradient(0, y, 0, y + bh);
          g.addColorStop(0, '#9a9a9a');
          g.addColorStop(0.5, '#b0b0b0');
          g.addColorStop(1, '#8a8a8a');
          hc.fillStyle = g;
          hc.fillRect(x + 3, y + 3, w - 6, bh - 6);
          if (family === 'stone') {
            for (let k = 0; k < 6; k++) {
              m.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`;
              m.beginPath();
              m.arc(x + r() * w, y + r() * bh, 2 + r() * 6, 0, Math.PI * 2);
              m.fill();
            }
            // crack
            if (r() > 0.6) {
              hc.strokeStyle = '#303030';
              m.strokeStyle = 'rgba(0,0,0,0.35)';
              hc.lineWidth = m.lineWidth = 1.2;
              let cx = x + r() * w;
              let cy = y + 4;
              hc.beginPath();
              m.beginPath();
              hc.moveTo(cx, cy);
              m.moveTo(cx, cy);
              while (cy < y + bh - 4) {
                cx += (r() - 0.5) * 8;
                cy += 4 + r() * 4;
                hc.lineTo(cx, cy);
                m.lineTo(cx, cy);
              }
              hc.stroke();
              m.stroke();
            }
          }
        }
      }
      // mortar colour
      m.globalCompositeOperation = 'destination-over';
      m.fillStyle = family === 'brick' ? '#d9d2c3' : tint(base, -0.45);
      m.fillRect(0, 0, S, S);
      m.globalCompositeOperation = 'source-over';
      noise(m, 1500, 0.12, false);
      break;
    }
    case 'metal': {
      for (let y = 0; y < S; y++) {
        m.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`;
        m.fillRect(0, y, S, 1);
        hc.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.05)`;
        hc.fillRect(0, y, S, 1);
      }
      // panel seams and rivets
      for (const x of [0, S / 2]) {
        m.fillStyle = 'rgba(0,0,0,0.45)';
        m.fillRect(x, 0, 2, S);
        hc.fillStyle = '#303030';
        hc.fillRect(x, 0, 3, S);
        for (let y = 16; y < S; y += 48) {
          for (const dx of [10, -10]) {
            const rx = (x + dx + S) % S;
            const g = m.createRadialGradient(rx - 1, y - 1, 0, rx, y, 4);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(1, tint(base, -0.4));
            m.fillStyle = g;
            m.beginPath();
            m.arc(rx, y, 3.5, 0, Math.PI * 2);
            m.fill();
            hc.fillStyle = '#e0e0e0';
            hc.beginPath();
            hc.arc(rx, y, 3.8, 0, Math.PI * 2);
            hc.fill();
          }
        }
      }
      rc.fillStyle = 'rgba(255,255,255,0.15)';
      for (let i = 0; i < 40; i++) rc.fillRect(r() * S, r() * S, 20 + r() * 40, 2 + r() * 6);
      break;
    }
    case 'candy': {
      const sw = 32;
      for (let x = -S; x < S * 2; x += sw * 2) {
        m.fillStyle = accent;
        m.beginPath();
        m.moveTo(x, 0);
        m.lineTo(x + sw, 0);
        m.lineTo(x + sw + S, S);
        m.lineTo(x + S, S);
        m.closePath();
        m.fill();
        hc.fillStyle = '#909090';
        hc.beginPath();
        hc.moveTo(x, 0);
        hc.lineTo(x + sw, 0);
        hc.lineTo(x + sw + S, S);
        hc.lineTo(x + S, S);
        hc.closePath();
        hc.fill();
      }
      // glossy highlight band
      const g = m.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0.15, 'rgba(255,255,255,0)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
      g.addColorStop(0.45, 'rgba(255,255,255,0)');
      m.fillStyle = g;
      m.fillRect(0, 0, S, S);
      break;
    }
    case 'hedge': {
      for (let i = 0; i < 900; i++) {
        const x = r() * S;
        const y = r() * S;
        const a = r() * Math.PI;
        const len = 6 + r() * 7;
        m.save();
        m.translate(x, y);
        m.rotate(a);
        m.fillStyle = tint(base, (r() - 0.45) * 0.5);
        m.beginPath();
        m.ellipse(0, 0, len, len * 0.42, 0, 0, Math.PI * 2);
        m.fill();
        m.restore();
        hc.save();
        hc.translate(x, y);
        hc.rotate(a);
        const v = 90 + Math.floor(r() * 140);
        hc.fillStyle = `rgb(${v},${v},${v})`;
        hc.beginPath();
        hc.ellipse(0, 0, len, len * 0.42, 0, 0, Math.PI * 2);
        hc.fill();
        hc.restore();
      }
      break;
    }
    case 'ice': {
      const g = m.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, tint(base, 0.2));
      g.addColorStop(1, tint(base, -0.08));
      m.fillStyle = g;
      m.fillRect(0, 0, S, S);
      m.strokeStyle = 'rgba(255,255,255,0.7)';
      hc.strokeStyle = '#404040';
      for (let i = 0; i < 18; i++) {
        let x = r() * S;
        let y = r() * S;
        m.lineWidth = hc.lineWidth = 0.6 + r();
        m.beginPath();
        hc.beginPath();
        m.moveTo(x, y);
        hc.moveTo(x, y);
        for (let k = 0; k < 5; k++) {
          x += (r() - 0.5) * 40;
          y += (r() - 0.5) * 40;
          m.lineTo(x, y);
          hc.lineTo(x, y);
        }
        m.stroke();
        hc.stroke();
      }
      // block seams
      for (let y = 0; y < S; y += 64) {
        m.fillStyle = 'rgba(120,170,200,0.4)';
        m.fillRect(0, y, S, 2);
        hc.fillStyle = '#404040';
        hc.fillRect(0, y, S, 3);
      }
      break;
    }
    case 'neon': {
      m.fillStyle = '#120530';
      m.fillRect(0, 0, S, S);
      // glowing tube along the length
      const g = m.createLinearGradient(0, S * 0.3, 0, S * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, base);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g;
      m.fillRect(0, S * 0.3, S, S * 0.4);
      m.fillStyle = 'rgba(255,255,255,0.85)';
      m.fillRect(0, S * 0.48, S, S * 0.04);
      hc.fillStyle = '#c0c0c0';
      hc.fillRect(0, S * 0.38, S, S * 0.24);
      break;
    }
    case 'bamboo': {
      const sw = S / 4;
      for (let k = 0; k < 4; k++) {
        const y0 = k * sw;
        const g = m.createLinearGradient(0, y0, 0, y0 + sw);
        g.addColorStop(0, tint(base, -0.25));
        g.addColorStop(0.4, tint(base, 0.2));
        g.addColorStop(1, tint(base, -0.3));
        m.fillStyle = g;
        m.fillRect(0, y0, S, sw);
        const hg = hc.createLinearGradient(0, y0, 0, y0 + sw);
        hg.addColorStop(0, '#606060');
        hg.addColorStop(0.5, '#c0c0c0');
        hg.addColorStop(1, '#606060');
        hc.fillStyle = hg;
        hc.fillRect(0, y0, S, sw);
        // nodes
        for (let x = (k * 37) % 80; x < S; x += 80) {
          m.fillStyle = tint(base, -0.35);
          m.fillRect(x, y0, 4, sw);
          hc.fillStyle = '#e8e8e8';
          hc.fillRect(x, y0, 4, sw);
        }
      }
      break;
    }
    case 'gold': {
      const g = m.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, tint(base, 0.35));
      g.addColorStop(0.5, base);
      g.addColorStop(1, tint(base, -0.3));
      m.fillStyle = g;
      m.fillRect(0, 0, S, S);
      // engraved filigree scrolls
      hc.strokeStyle = '#505050';
      m.strokeStyle = 'rgba(80,50,0,0.45)';
      hc.lineWidth = m.lineWidth = 2;
      for (let x = 0; x < S; x += 64) {
        for (const [ctx] of [[hc], [m]] as const) {
          ctx.beginPath();
          ctx.arc(x + 32, S / 2, 18, Math.PI * 0.2, Math.PI * 1.8);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x + 32, S / 2, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      for (const y of [S * 0.12, S * 0.88]) {
        hc.fillStyle = '#d0d0d0';
        hc.fillRect(0, y - 3, S, 6);
        m.fillStyle = 'rgba(255,240,180,0.6)';
        m.fillRect(0, y - 1.5, S, 3);
      }
      break;
    }
    case 'tile': {
      const t = 32;
      for (let y = 0; y < S; y += t) {
        for (let x = 0; x < S; x += t) {
          m.fillStyle = (x / t + y / t) % 2 ? base : accent;
          m.fillRect(x + 1.5, y + 1.5, t - 3, t - 3);
          // 8-point star in the middle of each tile
          m.fillStyle = 'rgba(242,193,78,0.9)';
          m.save();
          m.translate(x + t / 2, y + t / 2);
          for (let k = 0; k < 8; k++) {
            m.rotate(Math.PI / 4);
            m.fillRect(-1, -7, 2, 7);
          }
          m.restore();
          const g = hc.createRadialGradient(x + t / 2, y + t / 2, 2, x + t / 2, y + t / 2, t * 0.7);
          g.addColorStop(0, '#b8b8b8');
          g.addColorStop(1, '#909090');
          hc.fillStyle = g;
          hc.fillRect(x + 2, y + 2, t - 4, t - 4);
        }
      }
      m.globalCompositeOperation = 'destination-over';
      m.fillStyle = '#e8d9b0';
      m.fillRect(0, 0, S, S);
      m.globalCompositeOperation = 'source-over';
      break;
    }
    case 'plastic':
    default: {
      const g = m.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, tint(base, 0.18));
      g.addColorStop(1, tint(base, -0.12));
      m.fillStyle = g;
      m.fillRect(0, 0, S, S);
      noise(m, 600, 0.08);
      noise(hc, 2500, 0.1);
      // moulding seam
      m.fillStyle = 'rgba(0,0,0,0.12)';
      m.fillRect(0, S / 2 - 1, S, 2);
      hc.fillStyle = '#707070';
      hc.fillRect(0, S / 2 - 1, S, 2);
      break;
    }
  }
  return { map, normal: normalFrom(hgt, pbr.normal * 3), rough };
}

/** Equirectangular golf-ball textures: player colour with a stripe, plus a dimple normal map. */
export function golfBallMaps(color: string): { map: HTMLCanvasElement; normal: HTMLCanvasElement } {
  const W = 512;
  const H = 256;
  const [map, m] = canvas(W, H);
  m.fillStyle = color;
  m.fillRect(0, 0, W, H);
  m.fillStyle = 'rgba(255,255,255,0.92)';
  m.fillRect(0, H * 0.46, W, H * 0.08);
  m.fillStyle = 'rgba(255,255,255,0.85)';
  m.font = 'bold 30px "Lilita One", sans-serif';
  m.textAlign = 'center';
  m.textBaseline = 'middle';
  m.fillText('5000', W * 0.25, H * 0.32);
  m.fillText('5000', W * 0.75, H * 0.68);
  // dimples: Fibonacci sphere points painted as round pits on the height map
  const [hgt, hc] = canvas(W, H);
  hc.fillStyle = '#c8c8c8';
  hc.fillRect(0, 0, W, H);
  const N = 420;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = golden * i;
    const lat = Math.asin(y);
    const lon = Math.atan2(Math.sin(th) * rad, Math.cos(th) * rad);
    const u = ((lon / (Math.PI * 2)) + 0.5) * W;
    const v = (0.5 - lat / Math.PI) * H;
    const rr = 5.2;
    const sx = rr / Math.max(0.2, Math.cos(lat));
    for (const off of [-W, 0, W]) {
      const g = hc.createRadialGradient(u + off, v, 0, u + off, v, rr);
      g.addColorStop(0, '#404040');
      g.addColorStop(0.75, '#9a9a9a');
      g.addColorStop(1, 'rgba(200,200,200,0)');
      hc.save();
      hc.translate(u + off, v);
      hc.scale(sx / rr, 1);
      hc.translate(-(u + off), -v);
      hc.fillStyle = g;
      hc.beginPath();
      hc.arc(u + off, v, rr, 0, Math.PI * 2);
      hc.fill();
      hc.restore();
    }
  }
  return { map, normal: normalFrom(hgt, 2.4) };
}

/** Tiling close-up detail for the floor: grass blades or sand grains. */
export function detailNormal(kind: 'grass' | 'sand' | 'smooth'): HTMLCanvasElement {
  const S = 256;
  const r = mulberry(kind.length * 13 + 7);
  const [hgt, hc] = canvas(S);
  hc.fillStyle = '#808080';
  hc.fillRect(0, 0, S, S);
  if (kind === 'grass') {
    hc.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const x = r() * S;
      const y = r() * S;
      const v = 60 + Math.floor(r() * 180);
      hc.strokeStyle = `rgb(${v},${v},${v})`;
      hc.lineWidth = 1 + r() * 1.5;
      hc.beginPath();
      hc.moveTo(x, y);
      hc.lineTo(x + (r() - 0.5) * 4, y - 3 - r() * 5);
      hc.stroke();
    }
  } else if (kind === 'sand') {
    for (let i = 0; i < 9000; i++) {
      const v = Math.floor(r() * 255);
      hc.fillStyle = `rgb(${v},${v},${v})`;
      hc.fillRect(r() * S, r() * S, 1.5, 1.5);
    }
  } else {
    for (let i = 0; i < 1500; i++) {
      const v = 110 + Math.floor(r() * 40);
      hc.fillStyle = `rgb(${v},${v},${v})`;
      hc.fillRect(r() * S, r() * S, 3, 3);
    }
  }
  return normalFrom(hgt, kind === 'grass' ? 2.2 : 1.6);
}

/** Which floor detail suits a theme's turf. */
export function floorDetailFor(id: ThemeId): 'grass' | 'sand' | 'smooth' {
  if (['tiki', 'desert'].includes(id)) return 'sand';
  if (['space', 'neon', 'factory', 'lab', 'arctic', 'planets', 'board', 'raceway', 'rock', 'piano', 'candy'].includes(id)) return 'smooth';
  return 'grass';
}
