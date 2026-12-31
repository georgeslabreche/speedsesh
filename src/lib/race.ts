import { randomFinales, type FinaleName } from './finales';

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

/** Keeps the result for each object, because each frame uses it. */
function once<K extends object, V>(calculate: (key: K) => V): (key: K) => V {
  const results = new WeakMap<K, V>();
  return (key) => {
    if (!results.has(key)) results.set(key, calculate(key));
    return results.get(key)!;
  };
}

const GAP = 21;
export const RUNNERS = 5;
/** Gap that the runner in the lead makes before the finish line, and before an injury. */
const LEAD = 150;
const LEAD_BEFORE_INJURY = 120;

/** Times in one cycle, in seconds. The runners crouch, run, react to the result and then line up again. */
export const READY = 2.4;
/** The runners go down on their marks, lift their hips, push off, and rise during the first strides. */
const MARKS = [0.1, 0.8] as const;
const SET = [1.5, 1.8] as const;
const PUSH_TIME = 0.4;
const RISE_TIME = 1.7;
const SPRINT_TIME = 13;
/** The runners get most of the first speed in about twice this time. */
const SPEED_UP = 0.5;
/** Each runner has a different start, from fast to slow. The differences go away between these times. */
const STARTS = [0.28, 0.39, 0.5, 0.61, 0.72];
const EVEN = [0.8, 4] as const;
/** The group starts at this part of its final speed and becomes faster until this time. */
const FIRST_SPEED = 0.8;
const FULL_SPEED_AT = 11;
const LINE_UP_TIME = 4;
/** Time to go from the stop to the final pose. */
const POSE_TIME = 0.6;
/** Time that the runners stay in place after the last runner is in the final pose. */
const HOLD = 5;

/** Slot 0 is at the front, in the outer lane. The feet are immediately behind the start line. */
const slotLane = (slot: number) => RUNNERS - slot;
const slotDistance = (slot: number) => (startAngle(slotLane(slot)) / Math.PI) * HALF_TURN - 4;
/** Distance of the group after a time, when the final speed is 1. The speed increases quickly at first and never decreases. */
function build(t: number, speedUp = SPEED_UP): number {
  const start = FIRST_SPEED * (t - speedUp * (1 - Math.exp(-t / speedUp)));
  const u = Math.min(t, FULL_SPEED_AT);
  return start + (1 - FIRST_SPEED) * ((u * u) / (2 * FULL_SPEED_AT) + t - u);
}
/** Final speed of the group. */
const PACE = (FINISH - slotDistance(0)) / build(SPRINT_TIME);

/** An injury to the runner in the lead occurs before the finish line. After it, the runner limps and crosses the finish line at a fixed time. */
const INJURY_TIME = 10.1;
const INJURY_CHANCE = 0.33;
const SLOW_DOWN = 0.6;
const LIMP_FINISH = 16;
const LIMP_LANE = 3;

/** The runners pass each other at these times, before one runner breaks away. */
const PASS_TIMES = [2.4, 3.5, 4.6];
const PASS_TIME = 2.6;
/** Start of the break. It is earlier before an injury, so that the runner loses a race that looks won. */
const BREAK_TIME = 7.4;
const BREAK_TIME_BEFORE_INJURY = 6.2;
/** Start and end of the last changes in the order. */
const KICK = [9.8, 12.3] as const;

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
      const distance = limps ? between(12, 45) : place === 0 ? between(90, 200) : between(30, 150);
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
  /** Time that the runner in each slot takes to gain speed. */
  starts: number[];
  /** Slot of the runner who leaves the line and takes the lead. A slot is a position at the start. */
  breakSlot: number;
  /** Slot of the runner who gets an injury. It is always the runner in the lead, who then finishes last. */
  injuredSlot: number | null;
  /** The runner behind this place passes at the end of a race with no injury. The first place does not change. */
  kick: number | null;
  /** Where each place stops after the finish line. */
  stops: Stop[];
  /** Reaction of each place to the result. */
  finales: FinaleName[];
};

const move = (line: number[], { from, to }: Pass) => {
  const result = [...line];
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
};
/** Slots from front to back after the passes. */
const lineAfter = once((passes: Pass[]) => passes.reduce(move, Array.from({ length: RUNNERS }, (_, i) => i)));

export function newRace(random: () => number = Math.random): Race {
  const pick = (count: number) => Math.floor(random() * count);
  const shuffle = (list: number[]) => {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const order = shuffle(Array.from({ length: RUNNERS }, (_, i) => i));
  const chance = random();
  const draw = (): Race => {
    const passes = PASS_TIMES.map(() => {
      const from = 1 + pick(RUNNERS - 1);
      return { from, to: Math.max(0, from - 1 - pick(2)) };
    });
    // The runner who takes the lead is in one of the last three positions, so there is always a long pass.
    const breakSlot = lineAfter(passes)[RUNNERS - 3 + pick(3)];
    const injuredSlot = chance < INJURY_CHANCE ? breakSlot : null;
    const kick = injuredSlot === null && random() < 0.7 ? 1 + pick(RUNNERS - 2) : null;
    return { order, passes, starts: shuffle(STARTS), breakSlot, injuredSlot, kick, stops: [], finales: [] };
  };
  // Two passes can overlap in time. Draw again when one runner would go through a different runner.
  let race = draw();
  for (let tries = 0; tries < 100 && !isClear(race); tries++) race = draw();
  const injury = race.injuredSlot !== null;
  return { ...race, stops: randomStops(random, injury), finales: randomFinales(random, RUNNERS, injury) };
}

/** Smallest distance between two runners during the race, in SVG units. */
const CLEARANCE = 8;
/** True when no runner goes through a different runner, from the first line to the last straight. */
function isClear(race: Race): boolean {
  const end = race.injuredSlot === null ? SPRINT_TIME - 2 : INJURY_TIME;
  for (let t = 1; t < end; t += 0.05) {
    const at = race.order.map((_, slot) => racing(race, slot, t)).map((r) => pointOnTrack(r.distance, r.lane));
    if (at.some((p, i) => at.slice(i + 1).some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= CLEARANCE))) return false;
  }
  return true;
}

/** Slots in their order after the break and before an injury. */
const breakOrder = once(({ breakSlot, passes }: Race) => [breakSlot, ...lineAfter(passes).filter((slot) => slot !== breakSlot)]);
/** Slots in their order at the finish line. */
const finishOrder = once((race: Race) => {
  const slots = breakOrder(race);
  if (race.injuredSlot !== null) return [...slots.filter((slot) => slot !== race.injuredSlot), race.injuredSlot];
  return race.kick === null ? slots : move(slots, { from: race.kick + 1, to: race.kick });
});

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
  /** Seconds after the runner stops. It is negative before that. */
  sinceStop: number;
  celebrates: boolean;
  /** How much the runner is in the crouch for the start, from 0 to 1. */
  crouch: number;
  /** 0 is on the marks, with a knee on the ground. 1 is the set position, with the hips up. */
  set: number;
  /** How much the runner leans forward after the push from the crouch, from 0 to 1. */
  drive: number;
  injured: boolean;
  finale: FinaleName;
  /** How much the runner limps, from 0 to 1. */
  limp: number;
  /** How much the runner is in the break, from 0 to 1. */
  blast: number;
  /** Seconds after the injury. It is negative before the injury. */
  sinceInjury: number;
};

/** The break of the runner in the lead. The speed increases until the end of the break. */
function breakOf(race: Race) {
  const fails = race.injuredSlot === race.breakSlot;
  const lead = fails ? LEAD_BEFORE_INJURY : LEAD;
  return {
    from: fails ? BREAK_TIME_BEFORE_INJURY : BREAK_TIME,
    to: fails ? INJURY_TIME : SPRINT_TIME - LEAD / PACE,
    gain: lineAfter(race.passes).indexOf(race.breakSlot) * GAP + lead,
  };
}

/** Distance and lane during the race, for a runner without an injury. */
function racing(race: Race, slot: number, t: number) {
  const start = slotDistance(slot);
  const inLine = slotDistance(0) - slot * GAP;
  const position = lineAfter(race.passes).indexOf(slot);
  // After the start, the runners move to lane 1 and make one line.
  const merge = smooth(0.8, 2.9, t);
  const ahead = (build(t, race.starts[slot]) - build(t)) * (1 - smooth(...EVEN, t));
  let distance = start + PACE * (build(t) + ahead) + (inLine - start) * merge;
  let out = 0;

  // A runner who passes uses an outer lane and then goes back to lane 1.
  let line = lineAfter([]);
  race.passes.forEach((pass, i) => {
    const [begin, end] = [PASS_TIMES[i], PASS_TIMES[i] + PASS_TIME];
    const before = line.indexOf(slot);
    line = move(line, pass);
    const after = line.indexOf(slot);
    distance += (before - after) * GAP * smooth(begin, end, t);
    if (after < before) out += (1 + (i % 2)) * (smooth(begin - 0.2, begin + 0.7, t) - smooth(end - 0.6, end + 0.3, t));
  });

  const { from, to, gain } = breakOf(race);
  if (slot === race.breakSlot) {
    const u = Math.max(0, (t - from) / (to - from));
    distance += gain * u ** 1.7;
    out += 2 * smooth(from - 0.3, from + 0.7, t) - (race.injuredSlot === slot ? 1 : 2) * smooth(to - 1.3, to, t);
  } else {
    // The others close the gap in the line. Then the order can change one more time.
    const closed = breakOrder(race).indexOf(slot) - 1;
    const last = finishOrder(race).indexOf(slot) - (race.injuredSlot === race.breakSlot ? 0 : 1);
    distance += (position - closed) * GAP * smooth(from + 0.8, to, t) + (closed - last) * GAP * smooth(...KICK, t);
    if (race.kick !== null && last < closed) out += smooth(KICK[0] - 0.2, KICK[0] + 0.5, t) - smooth(KICK[1] - 0.5, KICK[1], t);
  }
  return { distance, lane: 1 + (slotLane(slot) - 1) * (1 - merge) + Math.min(2, out) };
}

const speedAt = (race: Race, slot: number, t: number) => (racing(race, slot, t).distance - racing(race, slot, t - 0.01).distance) / 0.01;

/** Time, speed and lane at the finish line. */
function finishOf(race: Race, slot: number) {
  if (slot === race.injuredSlot) {
    const speed = speedAt(race, slot, INJURY_TIME);
    const limping = LIMP_FINISH - INJURY_TIME - SLOW_DOWN;
    // The runner loses speed for a short time and then limps at a constant speed.
    const pace = (FINISH - racing(race, slot, INJURY_TIME).distance - (speed * SLOW_DOWN) / 2) / (limping + SLOW_DOWN / 2);
    return { time: LIMP_FINISH, pace, lane: LIMP_LANE };
  }
  if (slot === race.breakSlot) {
    const { to } = breakOf(race);
    return { time: to, pace: speedAt(race, slot, to), lane: 1 };
  }
  const place = finishOrder(race).indexOf(slot) - (race.injuredSlot === race.breakSlot ? 0 : 1);
  return { time: SPRINT_TIME + (place * GAP) / PACE, pace: PACE, lane: 1 };
}

/** Time that a runner takes to stop after the finish line. */
const brakeTime = (race: Race, slot: number) =>
  (2 * race.stops[finishOrder(race).indexOf(slot)].distance) / finishOf(race, slot).pace;
/** Time when the last runner is in the final pose. */
export const settledAt = once((race: Race) =>
  READY + POSE_TIME + Math.max(...race.order.map((_, slot) => finishOf(race, slot).time + brakeTime(race, slot))));
/** Length of one race, from the start to the next start. */
export const cycleOf = (race: Race) => settledAt(race) + HOLD + LINE_UP_TIME;

/** The runner who claps looks at the injured runner, or at the winner. */
function facing({ stops, injuredSlot, finales }: Race, place: number): 1 | -1 {
  if (finales[place] !== 'clap') return 1;
  const [me, other] = [stops[place], stops[injuredSlot === null ? 0 : RUNNERS - 1]].map((stop) => pointOnTrack(stop.distance, stop.lane));
  return (other.x > me.x ? 1 : -1) === me.forward ? 1 : -1;
}

/** State of each runner at a time in the cycle. The index is the runner. `next` is the race that they line up for. */
export function runnersAt(race: Race, next: Race, time: number): Runner[] {
  const places = standings(race);
  const t = Math.max(0, time - READY);
  const lineUpAt = settledAt(race) + HOLD;
  return Array.from({ length: RUNNERS }, (_, id) => {
    const slot = race.order.indexOf(id);
    const place = places.indexOf(id);
    const injured = slot === race.injuredSlot;
    const sinceInjury = injured ? t - INJURY_TIME : -1;
    const finish = finishOf(race, slot);
    const state = { place, injured, finale: race.finales[place], sinceInjury, heading: 1 as 1 | -1, reaction: 0, sinceStop: -1, celebrates: false, limp: 0, blast: 0, crouch: 0, set: 0, drive: 0 };

    if (t < finish.time) {
      if (sinceInjury <= 0) {
        const { from } = breakOf(race);
        return { ...state, ...racing(race, slot, t), speed: 1 - Math.exp((-2 * t) / race.starts[slot]), blast: slot === race.breakSlot ? smooth(from + 0.3, from + 1.5, t) : 0, crouch: smooth(...MARKS, time) * (1 - smooth(0, (PUSH_TIME * race.starts[slot]) / SPEED_UP, t)), set: smooth(...SET, time), drive: smooth(0, 0.2, t) * (1 - smooth(0.3, RISE_TIME, t)) };
      }
      const at = racing(race, slot, INJURY_TIME);
      const speed = speedAt(race, slot, INJURY_TIME);
      const slow = Math.min(SLOW_DOWN, sinceInjury);
      return {
        ...state,
        distance: at.distance + speed * slow - ((speed - finish.pace) * slow * slow) / (2 * SLOW_DOWN) + finish.pace * (sinceInjury - slow),
        // The runner moves out so that the others can pass.
        lane: at.lane + (LIMP_LANE - at.lane) * smooth(0, 0.7, sinceInjury),
        speed: 1 - 0.4 * (slow / SLOW_DOWN),
        limp: smooth(0, SLOW_DOWN, sinceInjury),
      };
    }

    const stop = race.stops[place];
    const brake = brakeTime(race, slot);
    const after = Math.min(brake, t - finish.time);
    const walk = time - lineUpAt;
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
      reaction: smooth(brake, brake + POSE_TIME, t - finish.time) * (1 - smooth(0, 0.7, walk)),
      sinceStop: t - finish.time - brake,
      celebrates: place === 0 && walk < 0,
      limp: injured ? 1 - smooth(LINE_UP_TIME - 1, LINE_UP_TIME, walk) : 0,
    };
  });
}
