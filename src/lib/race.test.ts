import { describe, expect, it } from 'vitest';
import { INJURED, VICTORY } from './finales';
import { landed } from './poses';
import { FINISH, HALF_TURN, READY, RUNNERS, cycleOf, newRace, pointOnTrack, runnersAt, standings, startAngle, type Race } from './race';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const races = Array.from({ length: 40 }, (_, i) => newRace(seeded(i * 7919 + 1)));
const times = (step: number, race = races[0]) => Array.from({ length: Math.floor(cycleOf(race) / step) + 1 }, (_, i) => i * step);

describe('race', () => {
  it('lets each runner win', () => {
    expect(new Set(races.map((race) => standings(race)[0])).size).toBe(RUNNERS);
  });
  it('has the runners cross the finish line in the order of the standings', () => {
    for (const race of races) {
      const crossed: number[] = [];
      for (const t of times(0.05, race)) {
        const states = runnersAt(race, races[0], t);
        for (const id of standings(race)) if (states[id].distance >= FINISH && !crossed.includes(id)) crossed.push(id);
      }
      expect(crossed).toEqual(standings(race));
    }
  });
  it('starts each runner behind the start line of a different lane', () => {
    for (const race of races) {
      const states = runnersAt(race, races[0], 0);
      expect(states.map((r) => r.lane).sort()).toEqual([1, 2, 3, 4, 5]);
      for (const r of states) {
        const line = pointOnTrack((startAngle(r.lane) / Math.PI) * HALF_TURN, r.lane);
        const feet = pointOnTrack(r.distance, r.lane);
        expect(Math.hypot(line.x - feet.x, line.y - feet.y)).toBeLessThan(7);
      }
    }
  });
  it('has races with and without an injury, and only the runner in the lead gets one', () => {
    const injured = races.filter((race) => race.injuredSlot !== null);
    const chance = Array.from({ length: 300 }, (_, i) => newRace(seeded(i * 104729 + 1))).filter((race) => race.injuredSlot !== null).length / 300;
    expect(chance).toBeGreaterThan(0.27);
    expect(chance).toBeLessThan(0.39);
    for (const race of injured) {
      const id = race.order[race.injuredSlot!];
      const states = runnersAt(race, races[0], 11);
      expect(Math.max(...states.map((r) => r.distance))).toBe(states[id].distance);
      expect(standings(race).at(-1)).toBe(id);
    }
  });
  it('gives the runner in the break a wide gap and more and more speed', () => {
    for (const race of races) {
      const id = race.order[race.breakSlot];
      const end = READY + (race.injuredSlot === race.breakSlot ? 10 : 11);
      const at = (t: number) => runnersAt(race, races[0], t);
      const gap = at(end)[id].distance - Math.max(...at(end).filter((_, i) => i !== id).map((r) => r.distance));
      expect(gap).toBeGreaterThan(90);
      const speeds = [end - 3, end - 2, end - 1, end].map((t) => at(t)[id].distance - at(t - 0.1)[id].distance);
      expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    }
  });
  it('gives each runner a different start', () => {
    for (const race of races) {
      const gains = race.order.map((id) => runnersAt(race, races[0], READY + 0.5)[id].distance - runnersAt(race, races[0], READY)[id].distance).sort((a, b) => a - b);
      gains.slice(1).forEach((gain, i) => expect(gain - gains[i]).toBeGreaterThan(1));
    }
  });
  it('has the runners gain speed after the start and keep it', () => {
    for (const race of races) {
      const front = race.order[0];
      const at = (t: number) => runnersAt(race, races[0], READY + t)[front].distance;
      const speeds = [0.1, 0.3, 0.6, 1, 1.5, 2].map((t) => at(t + 0.02) - at(t - 0.02));
      speeds.slice(1).forEach((speed, i) => expect(speed).toBeGreaterThan(0.93 * speeds[i]));
    }
  });
  it('changes the order of the runners before one of them breaks away', () => {
    const line = (race: Race, t: number) => {
      const states = runnersAt(race, races[0], t);
      return [...race.order].sort((a, b) => states[b].distance - states[a].distance).join();
    };
    const changed = races.filter((race) => new Set([2.6, 4, 5.2, 7].map((t) => line(race, READY + t))).size >= 3);
    expect(changed.length).toBeGreaterThan(races.length / 2);
  });
  it('does not let a runner go through a different runner', () => {
    for (const race of races) {
      const end = READY + (race.injuredSlot === null ? 11 : 10);
      for (const t of times(0.1).filter((t) => t > READY + 3 && t < end)) {
        const at = runnersAt(race, races[0], t).map((r) => pointOnTrack(r.distance, r.lane));
        at.forEach((p, i) => at.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(8)));
      }
    }
  });
  it('lets only the winner celebrate, and only after the finish line', () => {
    for (const t of times(0.05, races[1])) {
      for (const r of runnersAt(races[1], races[2], t)) if (r.celebrates) expect([r.place, r.distance >= FINISH]).toEqual([0, true]);
    }
  });
  it('gives each runner a different reaction that agrees with the result', () => {
    for (const race of races) {
      expect(VICTORY).toContain(race.finales[0]);
      expect(INJURED.includes(race.finales.at(-1)!)).toBe(race.injuredSlot !== null);
      expect(new Set(race.finales).size).toBe(RUNNERS);
    }
    expect(new Set(races.map((race) => race.finales[0])).size).toBeGreaterThan(4);
  });
  it('makes the splat larger and never smaller while a runner throws up', () => {
    const race = races.find((r) => r.finales.includes('throwUp'))!;
    const place = race.finales.indexOf('throwUp');
    const sizes = times(0.1, race).map((t) => ({ t, r: runnersAt(race, races[0], t)[standings(race)[place]] }))
      .filter(({ r }) => r.reaction === 1).map(({ t, r }) => landed(r, t));
    expect(sizes[0]).toBeLessThan(8);
    expect(sizes.at(-1)!).toBeGreaterThan(sizes[0] + 10);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });
  it('uses different places for the reactions, and the figures do not overlap', () => {
    const spots = races.map((race) => race.stops.map((stop) => pointOnTrack(stop.distance, stop.lane)));
    expect(new Set(spots.map(([winner]) => Math.round(winner.x / 10))).size).toBeGreaterThan(3);
    for (const spot of spots) {
      spot.forEach((p, i) => spot.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(28)));
    }
  });
  it('keeps all runners in their final pose for five seconds before they line up', () => {
    for (const race of races) {
      const held = times(0.05, race).filter((t) => runnersAt(race, races[0], t).every((r) => r.reaction > 0.999));
      expect(held.length * 0.05).toBeGreaterThan(4.9);
      expect(held.length * 0.05).toBeLessThan(5.3);
    }
  });
  it('does not make a runner jump, also from one race to the next', () => {
    const spots = (race: Race, next: Race, t: number) => runnersAt(race, next, t).map((r) => pointOnTrack(r.distance, r.lane));
    for (let i = 0; i < races.length - 2; i++) {
      const path = [...times(0.05, races[i]).map((t) => spots(races[i], races[i + 1], t)), spots(races[i + 1], races[i + 2], 0)];
      const steps = path.slice(1).flatMap((at, n) => at.map((p, id) => Math.hypot(p.x - path[n][id].x, p.y - path[n][id].y)));
      expect(Math.max(...steps)).toBeLessThan(13);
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
