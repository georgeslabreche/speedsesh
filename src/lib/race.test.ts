import { describe, expect, it } from 'vitest';
import { FINISH, RUN_TIME, runnersAt, pointOnTrack } from './race';

const order = (seconds: number) => runnersAt(seconds).map((r, i) => ({ i, s: r.distance })).sort((a, b) => b.s - a.s).map((r) => r.i);

describe('race', () => {
  it('starts with the winner at the back and ends with the winner in front', () => {
    expect(order(0).at(-1)).toBe(0);
    expect(order(RUN_TIME)[0]).toBe(0);
  });
  it('keeps the other runners in lane 1 and moves the winner out to pass', () => {
    const times = Array.from({ length: 100 }, (_, i) => (i / 100) * RUN_TIME);
    expect(Math.max(...times.flatMap((t) => runnersAt(t).slice(1).map((r) => r.lane)))).toBe(1);
    expect(Math.max(...times.map((t) => runnersAt(t)[0].lane))).toBeCloseTo(2, 1);
  });
  it('raises the arms only after the finish line', () => {
    for (let t = 0; t <= RUN_TIME; t += 0.05) {
      const [winner, ...others] = runnersAt(t);
      expect(winner.celebrates).toBe(winner.distance >= FINISH);
      expect(others.some((r) => r.celebrates)).toBe(false);
    }
  });
});

describe('pointOnTrack', () => {
  it('returns to the finish line after one lap', () => {
    const [a, b] = [pointOnTrack(0, 1), pointOnTrack(FINISH, 1)];
    expect(b.x).toBeCloseTo(a.x, 5);
    expect(b.y).toBeCloseTo(a.y, 5);
  });
  it('runs counterclockwise', () => {
    expect(pointOnTrack(100, 1).y).toBeLessThan(pointOnTrack(0, 1).y);
    expect(pointOnTrack(FINISH - 50, 1).x).toBeLessThan(pointOnTrack(FINISH, 1).x);
  });
});
