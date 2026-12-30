/** Shape of the track drawing, in SVG units. The proportions agree with a standard 400-meter track. */
export const TRACK = { left: 158, right: 361, middle: 160, inner: 88, lane: 13, lanes: 5 };

const STRAIGHT = TRACK.right - TRACK.left;
/** Radius of the center of a lane. */
export const laneRadius = (lane: number) => TRACK.inner + TRACK.lane * (lane - 0.5);
const HALF_TURN = Math.PI * laneRadius(1);
/** Length of one lap in lane 1. The race ends here. */
export const FINISH = 2 * STRAIGHT + 2 * HALF_TURN;
export const RUN_TIME = 12;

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

export type Runner = { distance: number; lane: number; speed: number; celebrates: boolean };

const GAP = 19;
const OTHERS = 4;
/** Time at which the group reaches the finish line. After it, the runners slow down. */
const RACE_TIME = 10;

function groupDistance(t: number): number {
  const start = 4 * GAP + 6;
  const pace = (FINISH - start) / RACE_TIME;
  if (t <= RACE_TIME) return start + pace * t;
  const slow = Math.min(t, RUN_TIME) - RACE_TIME;
  const span = RUN_TIME - RACE_TIME;
  return FINISH + pace * (slow - (slow * slow) / (2 * span));
}

/** State of each runner. Runner 0 starts last, passes the group on the last curve and wins. */
export function runnersAt(t: number): Runner[] {
  const group = groupDistance(t);
  const speed = t <= RACE_TIME ? 1 : Math.max(0, 1 - (t - RACE_TIME) / (RUN_TIME - RACE_TIME));
  const distance = group - OTHERS * GAP + smooth(5.8, 9.4, t) * (OTHERS * GAP + 32);
  const lane = 1 + smooth(5.6, 6.4, t) - smooth(8.9, 9.7, t);
  return [
    { distance, lane, speed, celebrates: distance >= FINISH },
    ...Array.from({ length: OTHERS }, (_, i) => ({ distance: group - i * GAP, lane: 1, speed, celebrates: false })),
  ];
}
