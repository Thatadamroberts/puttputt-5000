import { describe, expect, it } from 'vitest';
import { collectLights, computeGlowPicks, glowPicks, isNightNow, lampSpots } from '../src/lighting';
import { World } from '../src/world';
import { HOLES } from '../src/holes';

const hole = (name: string) => HOLES.find((h) => h.name === name)!;

describe('night mode lighting', () => {
  it('auto mode follows the clock: night from 7pm to 7am', () => {
    const at = (h: number) => new Date(2026, 11, 8, h, 30);
    expect(isNightNow('auto', at(20))).toBe(true);
    expect(isNightNow('auto', at(3))).toBe(true);
    expect(isNightNow('auto', at(7))).toBe(false);
    expect(isNightNow('auto', at(14))).toBe(false);
    expect(isNightNow('on', at(12))).toBe(true);
    expect(isNightNow('off', at(23))).toBe(false);
  });

  it('puts a lamp on every outer corner of the course', () => {
    for (const h of HOLES) expect(lampSpots(h).length).toBe(h.outer.length + (h.extraAreas ?? []).reduce((n, a) => n + a.outer.length, 0));
    const w = new World(hole('Sunny Meadow'), 1);
    const lights = collectLights(w, { looks: [{ color: '#ff3e6c' }], t: 0 });
    for (const [x, y] of hole('Sunny Meadow').outer) expect(lights.some((l) => l.x === x && l.y === y && l.color === '#ffd59a')).toBe(true);
  });

  it('balls carry their own light wherever they go', () => {
    const w = new World(hole('Sunny Meadow'), 2);
    w.placeBall(0, 150, 600);
    w.placeBall(1, 180, 300);
    const lights = collectLights(w, { looks: [{ color: '#ff3e6c' }, { color: '#3b8cff' }], t: 0 });
    expect(lights.some((l) => l.x === 150 && l.y === 600 && l.color === '#ff3e6c')).toBe(true);
    expect(lights.some((l) => l.x === 180 && l.y === 300 && l.color === '#3b8cff')).toBe(true);
  });

  it('laser fences only light up while they are on', () => {
    const lab = hole('Mad Science Lab');
    const laser = lab.obstacles!.find((o) => o.type === 'laser')!;
    if (laser.type !== 'laser') throw new Error('expected laser');
    const red = (t: number) => {
      const w = new World(lab, 1);
      w.setTime(t);
      return collectLights(w, { looks: [{ color: '#fff' }], t }).filter((l) => l.color === laser.color).length;
    };
    const onT = 0.1 * laser.period - (laser.phase ?? 0) * laser.period + laser.period; // inside the "on" part of the cycle
    const offT = onT + 0.75 * laser.period;
    expect(red(onT)).toBeGreaterThan(2);
    expect(red(offT)).toBe(0);
  });

  it('cars shine headlights the way they are driving', () => {
    const w = new World(hole('Crazy Crossing'), 1);
    w.setTime(0.3);
    const lights = collectLights(w, { looks: [{ color: '#fff' }], t: 0.3 });
    expect(lights.filter((l) => l.color === '#fff59a').length).toBeGreaterThanOrEqual(4);
  });

  it('picks the same random glowing props every time on a hole', () => {
    for (const h of HOLES) expect(computeGlowPicks(h)).toEqual(computeGlowPicks(h));
    expect(computeGlowPicks(HOLES[0])).not.toEqual(computeGlowPicks(HOLES[5]));
    const total = HOLES.reduce((n, h) => n + glowPicks(h).length, 0);
    expect(total).toBeGreaterThan(40);
  });
});
