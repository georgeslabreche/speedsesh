import { describe, expect, it } from 'vitest';
import { CYCLE, FINISH, RUNNERS, newRace, pointOnTrack, runnersAt, standings, type Race } from './race';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const races = Array.from({ length: 40 }, (_, i) => newRace(seeded(i * 7919 + 1)));
const times = (step: number) => Array.from({ length: Math.floor(CYCLE / step) + 1 }, (_, i) => i * step);

describe('race', () => {
  it('lets each runner win', () => {
    expect(new Set(races.map((race) => standings(race)[0])).size).toBe(RUNNERS);
  });
  it('has the runners cross the finish line in the order of the standings', () => {
    for (const race of races) {
      const crossed: number[] = [];
      for (const t of times(0.02)) {
        const states = runnersAt(race, races[0], t);
        for (const id of standings(race)) if (states[id].distance >= FINISH && !crossed.includes(id)) crossed.push(id);
      }
      expect(crossed).toEqual(standings(race));
    }
  });
  it('moves only the winner out of lane 1 before the finish line', () => {
    for (const race of races) {
      const winner = standings(race)[0];
      const before = times(0.05).flatMap((t) => runnersAt(race, races[0], t).map((r, id) => ({ ...r, id }))).filter((r) => r.distance < FINISH);
      expect(Math.max(...before.filter((r) => r.id !== winner).map((r) => r.lane))).toBe(1);
      expect(Math.max(...before.filter((r) => r.id === winner).map((r) => r.lane))).toBeCloseTo(2, 1);
    }
  });
  it('lets only the winner celebrate, and only after the finish line', () => {
    for (const t of times(0.05)) {
      for (const r of runnersAt(races[1], races[2], t)) if (r.celebrates) expect([r.place, r.distance >= FINISH]).toEqual([0, true]);
    }
  });
  it('does not make a runner jump, also from one race to the next', () => {
    const place = (race: Race, next: Race, t: number, id: number) => {
      const r = runnersAt(race, next, t)[id];
      return pointOnTrack(r.distance, r.lane);
    };
    for (let i = 0; i < races.length - 2; i++) {
      for (let id = 0; id < RUNNERS; id++) {
        const path = [...times(0.02).map((t) => place(races[i], races[i + 1], t, id)), place(races[i + 1], races[i + 2], 0, id)];
        const steps = path.slice(1).map((p, n) => Math.hypot(p.x - path[n].x, p.y - path[n].y));
        expect(Math.max(...steps)).toBeLessThan(5);
      }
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
