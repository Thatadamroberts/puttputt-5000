import { describe, expect, it } from 'vitest';
import { World, BALL_R, WALL_HW } from '../src/world';
import type { HoleDef } from '../src/types';
import { HOLES } from '../src/holes';

const box = (extra: Partial<HoleDef> = {}): HoleDef => ({
  name: 'box', theme: 'meadow', par: 2, tip: '', tee: [200, 600], cup: [200, 100],
  outer: [[50, 700], [350, 700], [350, 50], [50, 50]], ...extra,
});

function run(w: World, secs = 20) {
  const events: string[] = [];
  for (let i = 0; i < secs * 60; i++) {
    w.step(1 / 60);
    for (const e of w.drainEvents()) events.push(e.type);
    if (w.allAtRest()) break;
  }
  return events;
}

describe('ball physics', () => {
  it('rolls to a stop under friction', () => {
    const w = new World(box({ cup: [100, 100] }), 1);
    w.placeBall(0, 200, 600);
    w.shoot(0, 0, -300);
    run(w);
    const b = w.balls[0];
    expect(b.resting).toBe(true);
    // v^2 / 2a with a = 270  ->  ~167 units
    expect(600 - b.pos.y).toBeGreaterThan(140);
    expect(600 - b.pos.y).toBeLessThan(180);
  });

  it('bounces off walls and never leaves the course', () => {
    const w = new World(box({ cup: [100, 100] }), 1);
    w.placeBall(0, 200, 600);
    for (let k = 0; k < 20; k++) {
      const a = k * 1.3;
      w.shoot(0, Math.cos(a) * 860, Math.sin(a) * 860);
      const ev = run(w);
      expect(ev).not.toContain('oob');
      const b = w.balls[0];
      expect(b.pos.x).toBeGreaterThanOrEqual(50 + WALL_HW + BALL_R - 0.5);
      expect(b.pos.x).toBeLessThanOrEqual(350 - WALL_HW - BALL_R + 0.5);
      expect(b.pos.y).toBeGreaterThanOrEqual(50 + WALL_HW + BALL_R - 0.5);
      expect(b.pos.y).toBeLessThanOrEqual(700 - WALL_HW - BALL_R + 0.5);
    }
  });

  it('drops a gentle putt into the cup', () => {
    const w = new World(box(), 1);
    w.placeBall(0, 200, 200);
    w.shoot(0, 0, -260);
    const ev = run(w);
    expect(ev).toContain('sink');
    expect(w.balls[0].state).toBe('sunk');
  });

  it('lips out when the ball is screaming over the cup', () => {
    const w = new World(box(), 1);
    w.placeBall(0, 200, 400);
    w.shoot(0, 0, -860);
    w.step(0.45);
    expect(w.balls[0].state).toBe('live');
  });

  it('water costs you: the ball returns to where it was hit', () => {
    const w = new World(box({ zones: [{ type: 'water', shape: { rect: [50, 300, 300, 60] } }] }), 1);
    w.placeBall(0, 200, 500);
    w.shoot(0, 0, -600);
    const ev = run(w);
    expect(ev).toContain('hazard');
    expect(ev).toContain('respawn');
    expect(w.balls[0].pos).toEqual({ x: 200, y: 500 });
  });

  it('falling into open sky resets the ball like any hazard', () => {
    const w = new World(box({ zones: [{ type: 'void', shape: { rect: [50, 300, 300, 60] } }] }), 1);
    w.placeBall(0, 200, 500);
    w.shoot(0, 0, -600);
    const ev: { type: string; kind?: string }[] = [];
    for (let i = 0; i < 1200 && !(w.allAtRest() && ev.length); i++) {
      w.step(1 / 60);
      ev.push(...w.drainEvents());
    }
    expect(ev.find((e) => e.type === 'hazard')?.kind).toBe('void');
    expect(w.balls[0].pos).toEqual({ x: 200, y: 500 });
  });

  it('a laser fence blocks only while it is on', () => {
    const laser = { type: 'laser' as const, a: [50, 400] as [number, number], b: [350, 400] as [number, number], period: 10, duty: 0.5 };
    // on for t in [0,5): the ball bounces back
    const on = new World(box({ cup: [80, 80], obstacles: [laser] }), 1);
    on.placeBall(0, 200, 500);
    on.shoot(0, 0, -400);
    run(on, 4);
    expect(on.balls[0].pos.y).toBeGreaterThan(400);
    // off for t in [5,10): the ball passes straight through
    const off = new World(box({ cup: [80, 80], obstacles: [laser] }), 1);
    off.setTime(5.1);
    off.placeBall(0, 200, 500);
    off.shoot(0, 0, -400);
    run(off, 3);
    expect(off.balls[0].pos.y).toBeLessThan(400);
  });

  it('a tornado bends a straight shot', () => {
    const w = new World(box({ cup: [80, 80], obstacles: [{ type: 'vortex', c: [200, 380], R: 118, spin: 1100, pull: 240 }] }), 1);
    w.placeBall(0, 230, 600);
    w.shoot(0, 0, -450);
    run(w, 25);
    expect(Math.abs(w.balls[0].pos.x - 230)).toBeGreaterThan(25);
    expect(w.balls[0].resting).toBe(true);
  });

  it('the toy train shoves a resting ball', () => {
    const w = new World(box({ cup: [80, 80], obstacles: [{ type: 'train', path: [[100, 300], [300, 300], [300, 500], [100, 500]], speed: 100, cars: 3, r: 11 }] }), 1);
    w.placeBall(0, 200, 300); // sitting on the track ahead of the engine
    let moved = false;
    for (let i = 0; i < 60 * 4; i++) {
      w.step(1 / 60);
      if (!w.balls[0].resting) moved = true;
    }
    expect(moved).toBe(true);
  });

  it('balls knock each other', () => {
    const w = new World(box({ cup: [80, 80] }), 2);
    w.placeBall(0, 200, 600);
    w.placeBall(1, 200, 500);
    w.shoot(0, 0, -500);
    const ev = run(w);
    expect(ev).toContain('ballhit');
    expect(w.balls[1].pos.y).toBeLessThan(480);
  });

  it('portals teleport the ball', () => {
    const w = new World(box({ cup: [80, 80], obstacles: [{ type: 'portal', a: [200, 400], b: [300, 150] }] }), 1);
    w.placeBall(0, 200, 600);
    w.shoot(0, 0, -500);
    const ev = run(w);
    expect(ev).toContain('teleport');
    expect(w.balls[0].pos.y).toBeLessThan(200);
  });

  it('every hole tee is on playable, non-hazard turf, and so is the cup', () => {
    for (const h of HOLES) {
      const w = new World(h, 1);
      expect(w.inCourse(h.tee[0], h.tee[1]), `${h.name} tee`).toBe(true);
      expect(w.isHazard(h.tee[0], h.tee[1]), `${h.name} tee hazard`).toBe(false);
      expect(w.inCourse(h.cup[0], h.cup[1]), `${h.name} cup`).toBe(true);
    }
  });
});
