// A brute-force "robot golfer" used to prove every hole is playable.
import { World, MAX_SHOT_SPEED } from '../src/world';
import type { HoleDef } from '../src/types';

const CELL = 5;

export function distanceField(hole: HoleDef) {
  const w = new World(hole, 1);
  const cols = Math.ceil(400 / CELL);
  const rows = Math.ceil(720 / CELL);
  const dist = new Float64Array(cols * rows).fill(Infinity);
  const open = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * CELL + CELL / 2;
      const y = r * CELL + CELL / 2;
      open[r * cols + c] = w.inCourse(x, y) && !w.isHazard(x, y) ? 1 : 0;
    }
  }
  const idx = (x: number, y: number) => Math.floor(y / CELL) * cols + Math.floor(x / CELL);
  // simple Dijkstra with a binary-heap-free bucket approach (grid is small)
  const queue: [number, number][] = [];
  const push = (i: number, d: number) => {
    if (d < dist[i]) {
      dist[i] = d;
      queue.push([d, i]);
    }
  };
  push(idx(hole.cup[0], hole.cup[1]), 0);
  const portals = w.portals;
  while (queue.length) {
    let bi = 0;
    for (let k = 1; k < queue.length; k++) if (queue[k][0] < queue[bi][0]) bi = k;
    const [d, i] = queue[bi];
    queue[bi] = queue[queue.length - 1];
    queue.pop();
    if (d > dist[i]) continue;
    const c = i % cols;
    const r = (i - c) / cols;
    const x = c * CELL + CELL / 2;
    const y = r * CELL + CELL / 2;
    for (const p of portals) {
      if (Math.hypot(x - p.bx, y - p.by) < p.r) push(idx(p.ax, p.ay), d + 1);
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (!open[ni]) continue;
        push(ni, d + Math.hypot(dr, dc) * CELL);
      }
    }
  }
  return (x: number, y: number) => {
    const i = idx(x, y);
    return i >= 0 && i < dist.length ? dist[i] : Infinity;
  };
}

export interface ShotResult {
  sunk: boolean;
  hazard: boolean;
  x: number;
  y: number;
  t: number;
}

export function simulateShot(hole: HoleDef, x: number, y: number, t: number, angle: number, power: number): ShotResult {
  const w = new World(hole, 1);
  w.setTime(t);
  w.placeBall(0, x, y);
  w.shoot(0, Math.cos(angle) * power * MAX_SHOT_SPEED, Math.sin(angle) * power * MAX_SHOT_SPEED);
  let hazard = false;
  for (let i = 0; i < 30 * 30; i++) {
    w.step(1 / 30);
    for (const e of w.drainEvents()) if (e.type === 'hazard') hazard = true;
    const b = w.balls[0];
    if (b.state === 'sunk' || b.state === 'sinking') return { sunk: true, hazard, x: b.pos.x, y: b.pos.y, t: w.t };
    if (w.allAtRest()) break;
  }
  const b = w.balls[0];
  return { sunk: false, hazard, x: b.pos.x, y: b.pos.y, t: w.t };
}

export function solveHole(hole: HoleDef, maxStrokes = 6, log = false) {
  const field = distanceField(hole);
  let x = hole.tee[0];
  let y = hole.tee[1];
  let t = 0;
  let strokes = 0;
  const delays = [0, 0.45, 0.9, 1.35];
  const shots: string[] = [];
  while (strokes < maxStrokes) {
    let best: { score: number; res: ShotResult; a: number; p: number; d: number } | null = null;
    for (const d of delays) {
      for (let ai = 0; ai < 72; ai++) {
        const a = (ai / 72) * Math.PI * 2;
        for (const p of [0.12, 0.2, 0.28, 0.36, 0.45, 0.55, 0.65, 0.78, 0.9, 1]) {
          const res = simulateShot(hole, x, y, t + d, a, p);
          let score: number;
          if (res.sunk) score = -1000 + res.t;
          else if (res.hazard) score = 1e6;
          else score = field(res.x, res.y);
          if (!best || score < best.score) best = { score, res, a, p, d };
        }
      }
      if ((best as { res: ShotResult } | null)?.res.sunk) break;
    }
    strokes += best!.res.hazard ? 2 : 1;
    shots.push(`(${x.toFixed(0)},${y.toFixed(0)}) a=${((best!.a * 180) / Math.PI).toFixed(0)} p=${best!.p} d=${best!.d} -> ${best!.res.sunk ? 'SUNK' : `${best!.res.x.toFixed(0)},${best!.res.y.toFixed(0)} dist=${best!.score.toFixed(0)}`}`);
    if (best!.res.sunk) {
      if (log) console.log(hole.name, shots.join('\n  '));
      return { sunk: true, strokes, shots };
    }
    if (!best!.res.hazard) {
      x = best!.res.x;
      y = best!.res.y;
    }
    t = best!.res.t;
  }
  if (log) console.log(hole.name, 'FAILED', shots.join('\n  '));
  return { sunk: false, strokes, shots };
}
