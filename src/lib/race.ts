/** Shape of the track drawing, in SVG units. The proportions agree with a standard 400-meter track. */
export const TRACK = { left: 158, right: 361, middle: 160, inner: 88, lane: 13, lanes: 5 };

const STRAIGHT = TRACK.right - TRACK.left;
/** Radius of the center of a lane. */
export const laneRadius = (lane: number) => TRACK.inner + TRACK.lane * (lane - 0.5);
export const HALF_TURN = Math.PI * laneRadius(1);
/** Length of one lap in lane 1. The race ends here. */
export const FINISH = 2 * STRAIGHT + 2 * HALF_TURN;
/**
 * Angle between the finish line and the start line of a lane. The outer lanes start farther along the curve.
 * The angle is smaller than on a real track so that the start lines stay on the first curve of the drawing.
 */
export const startAngle = (lane: number) => (0.62 * Math.PI * (lane - 1) * TRACK.lane) / laneRadius(lane);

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
const SPRINT_TIME = 13;
const SPEED_UP = 0.8;
const LINE_UP_AT = 24;
const LINE_UP_TIME = 4;
export const CYCLE = LINE_UP_AT + LINE_UP_TIME;

/** Slot 0 is at the front, in the outer lane. The feet are immediately behind the start line. */
const slotLane = (slot: number) => RUNNERS - slot;
const slotDistance = (slot: number) => (startAngle(slotLane(slot)) / Math.PI) * HALF_TURN - 4;
const PACE = (FINISH - slotDistance(0)) / (SPRINT_TIME - SPEED_UP / 2);

/** An injury occurs at the start of the last straight. After it, the runner limps to the finish line. */
const INJURY_TIME = 9.9;
const SLOW_DOWN = 0.5;
const LIMP_PACE = 42;

const LIMP_LANE = 3;

/** The runners pass each other at these times, before one runner breaks away. */
const PASS_TIMES = [3, 4.35, 5.7];
const PASS_TIME = 1.25;
/** Start and end of the break. The early one is complete before an injury, so that the runner loses a race that looks won. */
const BREAK = { early: [7, 9.7], normal: [8, 12] } as const;
/** End of the last changes in the order. */
const KICK_END = 12.3;

/** Where a runner stops. The distance is from the finish line. A lane below 1 is on the grass. */
type Stop = { distance: number; lane: number };

/** A random stop for each place. The stops are apart so that the figures do not overlap. */
function randomStops(random: () => number, injury: boolean): Stop[] {
  const stops: Stop[] = [];
  const between = (from: number, to: number) => from + random() * (to - from);
  const room = (stop: Stop) => {
    const p = pointOnTrack(stop.distance, stop.lane);
    return Math.min(...stops.map((other) => {
      const q = pointOnTrack(other.distance, other.lane);
      return Math.hypot((p.x - q.x) / 46, (p.y - q.y) / 40);
    }));
  };
  for (let place = 0; place < RUNNERS; place++) {
    const limps = injury && place === RUNNERS - 1;
    const tries = Array.from({ length: 400 }, (): Stop => {
      const distance = limps ? between(12, 45) : between(30, place === 0 ? 190 : 150);
      // A runner who stops soon does not go far to the side.
      const side = distance / TRACK.lane;
      const from = limps ? LIMP_LANE : 1;
      return { distance, lane: between(Math.max(-3.5, from - side), Math.min(4.8, from + side)) };
    });
    stops.push(tries.find((stop) => room(stop) >= 1) ?? tries.reduce((best, stop) => (room(stop) > room(best) ? stop : best)));
  }
  return stops;
}

/** One runner moves forward in the line, from one position to a better one. */
type Pass = { from: number; to: number };

export type Race = {
  /** The runners from front to back at the start. */
  order: number[];
  passes: Pass[];
  /** Slot of the runner who leaves the line and takes the lead. A slot is a position at the start. */
  breakSlot: number;
  /** Slot of the runner who gets an injury. This runner is last. It can be the runner in the lead. */
  injuredSlot: number | null;
  /** The runner behind this place passes at the end of a race with no injury. The first place does not change. */
  kick: number | null;
  /** Where each place stops after the finish line. */
  stops: Stop[];
};

const move = (line: number[], { from, to }: Pass) => {
  const result = [...line];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
};
/** Slots from front to back after the passes. */
const lineAfter = (passes: Pass[]) => passes.reduce(move, Array.from({ length: RUNNERS }, (_, i) => i));

export function newRace(random: () => number = Math.random): Race {
  const pick = (count: number) => Math.floor(random() * count);
  const order = Array.from({ length: RUNNERS }, (_, i) => i);
  for (let i = RUNNERS - 1; i > 0; i--) {
    const j = pick(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const injury = random();
  const passes = PASS_TIMES.map(() => {
    const from = 1 + pick(RUNNERS - 1);
    return { from, to: Math.max(0, from - 1 - pick(3)) };
  });
  // The runner who takes the lead is in one of the last three positions, so there is always a long pass.
  const breakSlot = lineAfter(passes)[RUNNERS - 3 + pick(3)];
  const injuredSlot = injury < 0.28 ? breakSlot : injury < 0.6 ? pick(RUNNERS) : null;
  const kick = injuredSlot === null && random() < 0.7 ? 1 + pick(RUNNERS - 2) : null;
  return { order, passes, breakSlot, injuredSlot, kick, stops: randomStops(random, injuredSlot !== null) };
}

/** Slots in their order after the break and before an injury. */
const breakOrder = ({ breakSlot, passes }: Race) => [breakSlot, ...lineAfter(passes).filter((slot) => slot !== breakSlot)];
/** Slots in their order at the finish line. */
const finishOrder = (race: Race) => {
  const slots = breakOrder(race);
  if (race.injuredSlot !== null) return [...slots.filter((slot) => slot !== race.injuredSlot), race.injuredSlot];
  return race.kick === null ? slots : move(slots, { from: race.kick + 1, to: race.kick });
};

/** The runners from first to last at the finish line. */
export const standings = (race: Race): number[] => finishOrder(race).map((slot) => race.order[slot]);

export type Runner = {
  distance: number;
  lane: number;
  /** 0 is not moving and 1 is race speed. */
  speed: number;
  /** -1 when the runner looks back to the start. */
  heading: 1 | -1;
  /** Place at the finish line. 0 is the winner. */
  place: number;
  /** How much the runner shows the reaction to the result, from 0 to 1. */
  reaction: number;
  celebrates: boolean;
  injured: boolean;
  /** How much the runner limps, from 0 to 1. */
  limp: number;
  /** Seconds after the injury. It is negative before the injury. */
  sinceInjury: number;
};

/** Position from the front of the group at a place in the order. The runner who took the lead is ahead of the group. */
const offsetAt = (position: number, brokeAway: boolean) => (brokeAway ? (position === 0 ? LEAD : (1 - position) * GAP) : -position * GAP);

/** Distance and lane during the race, for a runner without an injury. */
function racing(race: Race, slot: number, t: number) {
  const breaks = slot === race.breakSlot;
  const fails = race.injuredSlot === race.breakSlot;
  const start = slotDistance(slot);
  const inLine = slotDistance(0) - slot * GAP;
  const afterPasses = slotDistance(0) - lineAfter(race.passes).indexOf(slot) * GAP;
  const afterBreak = slotDistance(0) + offsetAt(breakOrder(race).indexOf(slot), true);
  const atFinish = slotDistance(0) + offsetAt(finishOrder(race).indexOf(slot), !fails);
  // After the start, the runners move to lane 1 and make one line.
  const merge = smooth(0.8, 2.9, t);
  const [from, to] = fails ? BREAK.early : BREAK.normal;
  const run = t < SPEED_UP ? (PACE * t * t) / (2 * SPEED_UP) : PACE * (t - SPEED_UP / 2);

  // A runner who passes uses lane 2 and then goes back to lane 1.
  let position = slot;
  let gained = 0;
  let out = 0;
  let line = lineAfter([]);
  const outside = (begin: number, end: number) => smooth(begin - 0.3, begin + 0.25, t) - smooth(end - 0.25, end + 0.15, t);
  race.passes.forEach((pass, i) => {
    const begin = PASS_TIMES[i];
    line = move(line, pass);
    const next = line.indexOf(slot);
    gained += (position - next) * GAP * smooth(begin, begin + PASS_TIME, t);
    if (next < position) out += outside(begin, begin + PASS_TIME);
    position = next;
  });
  if (race.kick !== null && finishOrder(race)[race.kick] === slot) out += outside(INJURY_TIME + 0.2, KICK_END);
  if (breaks) out += smooth(from - 0.3, from + 0.5, t) - (fails ? 0 : smooth(to - 0.8, to, t));

  return {
    distance: start + run + (inLine - start) * merge + gained + (afterBreak - afterPasses) * smooth(from, to, t) + (atFinish - afterBreak) * smooth(INJURY_TIME + 0.2, KICK_END, t),
    lane: 1 + (slotLane(slot) - 1) * (1 - merge) + Math.min(1, out),
  };
}

/** Time and lane at the finish line. */
function finishOf(race: Race, slot: number) {
  if (slot !== race.injuredSlot) {
    const offset = offsetAt(finishOrder(race).indexOf(slot), race.injuredSlot !== race.breakSlot);
    return { time: SPRINT_TIME - offset / PACE, pace: PACE, lane: 1 };
  }
  const slowed = racing(race, slot, INJURY_TIME).distance + (SLOW_DOWN * (PACE + LIMP_PACE)) / 2;
  return { time: INJURY_TIME + SLOW_DOWN + (FINISH - slowed) / LIMP_PACE, pace: LIMP_PACE, lane: LIMP_LANE };
}

/** The runner who claps looks at the injured runner, or at the winner. */
function facing({ stops, injuredSlot }: Race, place: number): 1 | -1 {
  if (place !== 3) return 1;
  const [me, other] = [stops[place], stops[injuredSlot === null ? 0 : RUNNERS - 1]].map((stop) => pointOnTrack(stop.distance, stop.lane));
  return (other.x > me.x ? 1 : -1) === me.forward ? 1 : -1;
}

/** State of each runner at a time in the cycle. The index is the runner. `next` is the race that they line up for. */
export function runnersAt(race: Race, next: Race, time: number): Runner[] {
  const places = standings(race);
  const t = Math.max(0, time - READY);
  return Array.from({ length: RUNNERS }, (_, id) => {
    const slot = race.order.indexOf(id);
    const place = places.indexOf(id);
    const injured = slot === race.injuredSlot;
    const sinceInjury = injured ? t - INJURY_TIME : -1;
    const finish = finishOf(race, slot);
    const state = { place, injured, sinceInjury, heading: 1 as 1 | -1, reaction: 0, celebrates: false, limp: 0 };

    if (t < finish.time) {
      if (sinceInjury <= 0) return { ...state, ...racing(race, slot, t), speed: Math.min(1, t / SPEED_UP) };
      const at = racing(race, slot, INJURY_TIME);
      const slow = Math.min(SLOW_DOWN, sinceInjury);
      return {
        ...state,
        distance: at.distance + PACE * slow - ((PACE - LIMP_PACE) * slow * slow) / (2 * SLOW_DOWN) + LIMP_PACE * (sinceInjury - slow),
        // The runner moves out so that the others can pass.
        lane: at.lane + (LIMP_LANE - at.lane) * smooth(0, 0.7, sinceInjury),
        speed: 1 - 0.4 * (slow / SLOW_DOWN),
        limp: smooth(0, SLOW_DOWN, sinceInjury),
      };
    }

    const stop = race.stops[place];
    const brake = (2 * stop.distance) / finish.pace;
    const after = Math.min(brake, t - finish.time);
    const walk = time - LINE_UP_AT;
    const back = smooth(0.7, LINE_UP_TIME, walk);
    const walks = back > 0 && back < 1;
    const from = FINISH + finish.pace * (after - (after * after) / (2 * brake));
    const nextSlot = next.order.indexOf(id);
    const to = FINISH + slotDistance(nextSlot);
    const stopLane = finish.lane + (stop.lane - finish.lane) * smooth(0, brake, after);
    
    return {
      ...state,
      distance: from + (to - from) * back,
      lane: stopLane + (slotLane(nextSlot) - stopLane) * back,
      speed: walk > 0 ? (walks ? 0.45 : 0) : (injured ? 0.6 : 1) * (1 - after / brake),
      heading: walks && to < from ? -1 : after === brake && walk < 0 ? facing(race, place) : 1,
      reaction: smooth(brake, brake + 0.6, t - finish.time) * (1 - smooth(0, 0.7, walk)),
      celebrates: place === 0 && walk < 0,
      limp: injured ? 1 - smooth(LINE_UP_TIME - 1, LINE_UP_TIME, walk) : 0,
    };
  });
}
