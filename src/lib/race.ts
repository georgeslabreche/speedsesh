/** Shape of the track drawing, in SVG units. The proportions agree with a standard 400-meter track. */
export const TRACK = { left: 158, right: 361, middle: 160, inner: 88, lane: 13, lanes: 5 };

const STRAIGHT = TRACK.right - TRACK.left;
/** Radius of the center of a lane. */
export const laneRadius = (lane: number) => TRACK.inner + TRACK.lane * (lane - 0.5);
const HALF_TURN = Math.PI * laneRadius(1);
/** Length of one lap in lane 1. The race ends here. */
export const FINISH = 2 * STRAIGHT + 2 * HALF_TURN;
/** Point after a distance from the finish line, counterclockwise. The lane can be a fraction during a pass. */
export function pointOnTrack(distance: number, lane: number): { x: number; y: number; forward: 1 | -1 } {
  const r = laneRadius(lane);
  let d = ((distance % FINISH) + FINISH) % FINISH;
  if (d < HALF_TURN) {
    const a = (d / HALF_TURN) * Math.PI;
    return { x: TRACK.right + r * Math.sin(a), y: TRACK.middle + r * Math.cos(a), forward: a < Math.PI / 2 ? 1 : -1 };
  }
  d -= HALF_TURN;
  if (d < STRAIGHT) return { x: TRACK.right - d, y: TRACK.middle - r, forward: -1 };
  d -= STRAIGHT;
  if (d < HALF_TURN) {
    const a = (d / HALF_TURN) * Math.PI;
    return { x: TRACK.left - r * Math.sin(a), y: TRACK.middle - r * Math.cos(a), forward: a < Math.PI / 2 ? -1 : 1 };
  }
  return { x: TRACK.left + d - HALF_TURN, y: TRACK.middle + r, forward: 1 };
}

const smooth = (from: number, to: number, value: number) => {
  const x = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

const GAP = 21;
export const RUNNERS = 5;
/** Distance between the winner and the second runner at the finish line. */
const LEAD = 32;

/** Times in one cycle, in seconds. The runners wait, run, react to the result and then line up again. */
const READY = 1;
const SPRINT_TIME = 10;
const SPEED_UP = 0.8;
const LINE_UP_AT = 20;
const LINE_UP_TIME = 4;
export const CYCLE = LINE_UP_AT + LINE_UP_TIME;

const slotDistance = (slot: number) => (RUNNERS - 1 - slot) * GAP + 6;
const PACE = (FINISH - slotDistance(0)) / (SPRINT_TIME - SPEED_UP / 2);

/** Where each place stops after the finish line. The places are apart so that the figures do not overlap. */
const STOPS = [
  { distance: 135, lane: 1 },
  { distance: 36, lane: 1 },
  { distance: 50, lane: 4 },
  { distance: 88, lane: 2 },
  { distance: 104, lane: 5 },
];

/** The runners from front to back at the start, and the slot of the runner who wins. */
export type Race = { order: number[]; winnerSlot: number };

export function newRace(random: () => number = Math.random): Race {
  const order = Array.from({ length: RUNNERS }, (_, i) => i);
  for (let i = RUNNERS - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  // The winner starts in one of the last three slots, so there is always a pass.
  return { order, winnerSlot: RUNNERS - 3 + Math.floor(random() * 3) };
}

/** The runners from first to last at the finish line. */
export function standings({ order, winnerSlot }: Race): number[] {
  return [order[winnerSlot], ...order.filter((_, slot) => slot !== winnerSlot)];
}

export type Runner = {
  distance: number;
  lane: number;
  /** 0 is not moving and 1 is race speed. */
  speed: number;
  /** -1 when the runner walks back to the start. */
  heading: 1 | -1;
  /** Place at the finish line. 0 is the winner. */
  place: number;
  /** How much the runner shows the reaction to the result, from 0 to 1. */
  reaction: number;
  celebrates: boolean;
};

/** State of each runner at a time in the cycle. The index is the runner. `next` is the race that they line up for. */
export function runnersAt(race: Race, next: Race, time: number): Runner[] {
  const places = standings(race);
  return Array.from({ length: RUNNERS }, (_, id) => {
    const slot = race.order.indexOf(id);
    const place = places.indexOf(id);
    const wins = place === 0;
    const t = Math.max(0, time - READY);
    const stop = STOPS[place];
    const crossing = SPRINT_TIME + (wins ? -LEAD : (place - 1) * GAP) / PACE;

    if (t < crossing) {
      const run = t < SPEED_UP ? (PACE * t * t) / (2 * SPEED_UP) : PACE * (t - SPEED_UP / 2);
      const gain = wins ? slot * GAP + LEAD : (slot - (place - 1)) * GAP;
      return {
        distance: slotDistance(slot) + run + gain * smooth(5.8, 9.4, t),
        lane: wins ? 1 + smooth(5.6, 6.4, t) - smooth(8.6, 9.4, t) : 1,
        speed: Math.min(1, t / SPEED_UP), heading: 1, place, reaction: 0, celebrates: false,
      };
    }

    const brake = (2 * stop.distance) / PACE;
    const after = Math.min(brake, t - crossing);
    const walk = time - LINE_UP_AT;
    const back = smooth(0.7, LINE_UP_TIME, walk);
    const from = FINISH + PACE * (after - (after * after) / (2 * brake));
    const to = FINISH + slotDistance(next.order.indexOf(id));
    return {
      distance: from + (to - from) * back,
      lane: 1 + (stop.lane - 1) * smooth(0, brake, after) * (1 - back),
      speed: walk > 0 ? (back > 0 && back < 1 ? 0.45 : 0) : 1 - after / brake,
      heading: back > 0 && back < 1 && to < from ? -1 : 1,
      place,
      reaction: smooth(brake, brake + 0.6, t - crossing) * (1 - smooth(0, 0.7, walk)),
      celebrates: wins && walk < 0,
    };
  });
}
