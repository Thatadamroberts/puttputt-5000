import { describe, expect, it } from 'vitest';
import { earnsReplay } from '../src/replay';
import { World } from '../src/world';
import { HOLES } from '../src/holes';

describe('instant replays', () => {
  it('trigger for holes-in-one and eagles (or better), not birdies', () => {
    expect(earnsReplay(1, 2)).toBe(true); // ace on a par 2
    expect(earnsReplay(1, 3)).toBe(true);
    expect(earnsReplay(2, 4)).toBe(true); // eagle
    expect(earnsReplay(2, 5)).toBe(true); // albatross
    expect(earnsReplay(2, 3)).toBe(false); // birdie
    expect(earnsReplay(3, 3)).toBe(false); // par
  });
});

describe('fixed-timestep physics', () => {
  it('lands the ball on exactly the same spot whatever the frame rate', () => {
    const hole = HOLES.find((h) => h.name === 'Sunny Meadow')!; // no moving parts
    const sim = (frames: number[]) => {
      const w = new World(hole, 1);
      w.setTime(0);
      w.placeBall(0, hole.tee[0], hole.tee[1]);
      w.shoot(0, 250, -820);
      for (let i = 0; i < 4000 && !(i > 10 && w.allAtRest()); i++) w.step(frames[i % frames.length]);
      return w.balls[0].pos;
    };
    const smooth = sim([1 / 60]);
    const janky = sim([1 / 37, 1 / 90, 1 / 24, 1 / 144]);
    expect(janky.x).toBe(smooth.x);
    expect(janky.y).toBe(smooth.y);
  });
});
