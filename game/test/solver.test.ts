import { describe, expect, it } from 'vitest';
import { HOLES } from '../src/holes';
import { solveHole } from './solver';

describe('every hole is playable by a robot golfer', () => {
  for (const hole of HOLES) {
    it(`${hole.name} can be holed within 6 strokes`, () => {
      const r = solveHole(hole, 6, true);
      expect(r.sunk).toBe(true);
      expect(r.strokes).toBeLessThanOrEqual(6);
    });
  }
});
