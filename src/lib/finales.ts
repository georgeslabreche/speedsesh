/** Joints of a stick figure that looks to the right. The ground is at y = 0 and up is negative. */
export const JOINTS = ['head', 'neck', 'hip', 'kneeA', 'footA', 'kneeB', 'footB', 'elbowA', 'handA', 'elbowB', 'handB'] as const;
export type Point = [number, number];
export type Pose = Record<(typeof JOINTS)[number], Point>;

/** Small shapes around a figure. */
export type Effect = 'tear' | 'breath' | 'vomit';
type Finale = { pose: (t: number) => Pose; effect?: Effect };

const each = (pose: Pose, change: (p: Point) => Point) => Object.fromEntries(JOINTS.map((j) => [j, change(pose[j])])) as Pose;
const lift = (pose: Pose, up: number) => each(pose, ([x, y]) => [x, y - up]);
const turn = (pose: Pose, angle: number, [cx, cy]: Point) =>
  each(pose, ([x, y]) => [
    cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle),
    cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle),
  ]);
const limit = (v: number) => Math.min(1, Math.max(0, v));
const between = (a: Pose, b: Pose, amount: number) =>
  Object.fromEntries(JOINTS.map((j) => [j, [0, 1].map((k) => a[j][k] + (b[j][k] - a[j][k]) * amount)])) as Pose;
/** Goes from 0 to 1, stays there, and goes back. */
const pulse = (t: number, seconds: number) => limit(1.4 * Math.sin((t * 2 * Math.PI) / seconds) + 0.5);

/** How hard the runner throws up, from 0 to 1. There is a pause between two times. */
export const retch = (t: number) => limit(Math.sin(t * 2.6) * 3 - 0.6);

const STAND: Pose = {
  head: [1, -29.5], neck: [0, -25], hip: [0, -13],
  kneeA: [-2, -6.5], footA: [-3, 0], kneeB: [2, -6.5], footB: [3, 0],
  elbowA: [-3.5, -19.5], handA: [-3, -13.5], elbowB: [3.5, -19.5], handB: [4.5, -13.5],
};
const KNEEL: Pose = {
  ...STAND, head: [-1, -21], neck: [-1, -17], hip: [-3, -6],
  kneeA: [4, -0.5], footA: [-6, -0.5], kneeB: [5, -0.5], footB: [-5, -0.5],
};
const SIT: Pose = {
  head: [-5, -16.5], neck: [-5, -12.5], hip: [-1, -1.5],
  kneeA: [5, -5], footA: [11, 0], kneeB: [6, -1.5], footB: [13, -0.5],
  elbowA: [-8.5, -7.5], handA: [-10, -0.5], elbowB: [-7.5, -7.5], handB: [-8, -0.5],
};
const FACE_DOWN: Pose = {
  head: [13, -3], neck: [9, -2.5], hip: [-3, -2],
  kneeA: [-9, -1.5], footA: [-15, -1], kneeB: [-9, -1], footB: [-15, 0.5],
  elbowA: [12, -6.5], handA: [16, -3], elbowB: [13, 1], handB: [17, 0],
};

export const FINALES = {
  // The winner.
  jump: {
    pose: (t) => {
      const up = Math.abs(Math.sin(t * 5)) * 8;
      const wave = Math.sin(t * 10) * 2;
      const bend = up < 2 ? 1.5 : 0;
      return {
        head: [1, -30 - up + bend], neck: [0, -26 - up + bend], hip: [0, -13 - up + bend],
        kneeA: [-3.5, -7 - up], footA: [-4.5 - up / 4, -up], kneeB: [3.5, -7 - up], footB: [4.5 + up / 4, -up],
        elbowA: [-5, -29 - up], handA: [-7 + wave, -36 - up], elbowB: [5, -29 - up], handB: [7 + wave, -36 - up],
      };
    },
  },
  backflip: {
    pose: (t) => {
      const phase = (t / 1.9) % 1;
      const air = limit((phase - 0.4) / 0.35);
      const crouch = Math.max(0, 1 - Math.abs(phase - 0.32) / 0.1, 1 - Math.abs(phase - 0.8) / 0.08);
      const ready: Pose = { ...STAND, elbowA: [-5, -28], handA: [-6, -35], elbowB: [5, -28], handB: [6, -35] };
      const low: Pose = { ...STAND, head: [4, -22], neck: [2, -18], hip: [-4, -8], kneeA: [2, -6], kneeB: [4, -6], elbowA: [-3, -14], handA: [-8, -11], elbowB: [-2, -14], handB: [-7, -10] };
      const tuck: Pose = { ...STAND, head: [4, -26], neck: [1, -23], hip: [-2, -13], kneeA: [5, -17], footA: [3, -10], kneeB: [6, -16], footB: [4, -9], elbowA: [4, -19], handA: [6, -13], elbowB: [5, -18], handB: [7, -12] };
      if (air > 0 && air < 1) return lift(turn(between(ready, tuck, Math.sin(air * Math.PI)), -2 * Math.PI * air, [1, -18]), Math.sin(air * Math.PI) * 16);
      return between(ready, low, crouch);
    },
  },
  archer: {
    pose: (t) => {
      const pull = Math.sin(t * 3) * 0.8;
      return {
        ...STAND, head: [-3, -28.5], neck: [-2, -24.5], hip: [1, -13],
        kneeA: [-4, -7], footA: [-6, 0], kneeB: [5, -7.5], footB: [6, 0],
        elbowA: [4, -28 - pull], handA: [10, -33 - pull], elbowB: [-8, -25], handB: [-3 - pull, -26 - pull / 2],
      };
    },
  },
  flex: {
    pose: (t) => {
      const pump = Math.abs(Math.sin(t * 4)) * 2;
      return { ...STAND, footA: [-4.5, 0], footB: [4.5, 0], elbowA: [-7, -25.5 - pump / 2], handA: [-5, -31 - pump], elbowB: [7, -25.5 - pump / 2], handB: [5, -31 - pump] };
    },
  },
  airplane: {
    pose: (t) => {
      const tilt = Math.sin(t * 2.6) * 4;
      const step = Math.sin(t * 9) * 2;
      return {
        ...STAND, head: [2 + tilt / 2, -29], neck: [1 + tilt / 3, -25], footA: [-3, Math.min(0, -step)], footB: [3, Math.min(0, step)],
        elbowA: [-6, -25 - tilt / 2], handA: [-12, -25 - tilt], elbowB: [8, -25 + tilt / 2], handB: [14, -25 + tilt],
      };
    },
  },
  dance: {
    pose: (t) => {
      const s = Math.sin(t * 6);
      const up = Math.abs(Math.cos(t * 6)) * 1.5;
      return {
        head: [1 - s, -29 - up], neck: [-s, -25 - up], hip: [s * 2.5, -13 - up / 2],
        kneeA: [-2.5 + s * 2, -7], footA: [-4, Math.min(0, -s * 2)], kneeB: [2.5 + s * 2, -7], footB: [4, Math.min(0, s * 2)],
        elbowA: [-6, -24 - s * 3], handA: [-7, -27 - s * 7], elbowB: [6, -24 + s * 3], handB: [7, -27 + s * 7],
      };
    },
  },
  bow: {
    pose: (t) => between(
      { ...STAND, elbowA: [-6, -27], handA: [-10, -33], elbowB: [6, -27], handB: [10, -33] },
      { ...STAND, head: [12, -16], neck: [9, -18.5], hip: [-3, -14], elbowA: [2, -17], handA: [-5, -19], elbowB: [8, -13], handB: [4, -10] },
      pulse(t, 2.8),
    ),
  },
  toTheSky: {
    pose: (t) => {
      const shake = Math.sin(t * 12) * 0.9;
      return { ...KNEEL, head: [-5, -20], neck: [-3, -17], elbowA: [-8, -20], handA: [-11 + shake, -26], elbowB: [2, -21], handB: [5 + shake, -27] };
    },
  },
  fistPump: {
    pose: (t) => {
      const pump = Math.abs(Math.sin(t * 6)) * 7;
      return { ...STAND, head: [2, -29], kneeB: [4, -7.5], footB: [5, 0], elbowB: [6, -24 - pump / 3], handB: [6, -28 - pump], elbowA: [-5, -20], handA: [0, -16] };
    },
  },

  // The second runner was near the victory.
  sob: {
    effect: 'tear',
    pose: (t) => {
      const sob = Math.sin(t * 13) * 0.9;
      const wail = limit(Math.sin(t * 1.3) * 4 - 1.5);
      const at = (down: Point, up: Point): Point => [down[0] + (up[0] - down[0]) * wail, down[1] + (up[1] - down[1]) * wail + sob];
      return {
        ...KNEEL, head: at([7, -15], [-1, -23]), neck: at([3, -15], [0, -18]), hip: [-4, -5],
        elbowA: at([7, -7], [5, -14]), handA: at([10, -13], [9, -9]), elbowB: at([8, -8], [-5, -14]), handB: at([9.5, -15], [-8, -9]),
      };
    },
  },
  poundGround: {
    effect: 'tear',
    pose: (t) => {
      const hit = Math.abs(Math.sin(t * 5)) * 9;
      return { ...KNEEL, head: [10, -10], neck: [6, -11], hip: [-5, -7], elbowA: [7, -5.5], handA: [8, 0], elbowB: [10, -7 - hit / 2], handB: [13, -hit] };
    },
  },
  handsOnHead: {
    pose: (t) => {
      const shake = Math.sin(t * 5) * 1.2;
      return { ...STAND, head: [1 + shake, -28.5], elbowA: [-7, -28], handA: [-2 + shake, -32], elbowB: [8, -28], handB: [4 + shake, -32] };
    },
  },
  squat: {
    effect: 'tear',
    pose: (t) => {
      const sob = Math.sin(t * 11) * 0.7;
      return {
        head: [5, -13.5 + sob], neck: [1, -15 + sob], hip: [-5, -5.5], kneeA: [3, -9], footA: [-1, 0], kneeB: [5, -9], footB: [1, 0],
        elbowA: [5, -8], handA: [7, -15 + sob], elbowB: [6, -8], handB: [3, -17 + sob],
      };
    },
  },
  kickGround: {
    pose: (t) => {
      const kick = Math.max(0, Math.sin(t * 4)) ** 2;
      return { ...STAND, head: [3, -28], neck: [1, -24.5], kneeB: [2 + kick * 4, -7 - kick * 2], footB: [1 + kick * 11, -kick * 4], elbowA: [-5, -20], handA: [-1, -14], elbowB: [6, -20], handB: [2, -14] };
    },
  },

  // The runners behind them recover, or react to the others.
  gasp: {
    effect: 'breath',
    pose: (t) => {
      const heave = Math.sin(t * 7) * 1.5;
      return {
        head: [11, -19 + heave * 1.4], neck: [6.5, -20 + heave], hip: [-5, -14],
        kneeA: [0, -7.5], footA: [-3, 0], kneeB: [2, -7.5], footB: [2, 0],
        elbowA: [6, -13 + heave / 2], handA: [1, -8], elbowB: [8, -13 + heave / 2], handB: [3, -8],
      };
    },
  },
  throwUp: {
    effect: 'vomit',
    pose: (t) => {
      const heave = retch(t);
      const shake = Math.sin(t * 16) * 0.5 * heave;
      return {
        head: [11 + heave * 2, -19 + heave * 3 + shake], neck: [7 + heave, -20.5 + heave * 1.5], hip: [-5, -14 - heave],
        kneeA: [0, -7.5], footA: [-4, 0], kneeB: [2.5, -7.5], footB: [2, 0],
        elbowA: [5, -13.5], handA: [0.5, -8.5], elbowB: [2, -16 + heave], handB: [3, -12 + heave],
      };
    },
  },
  clap: {
    pose: (t) => {
      const clap = Math.abs(Math.sin(t * 8)) * 3.5;
      return { ...STAND, head: [2, -29.5 + Math.sin(t * 4) * 0.6], neck: [1, -25], elbowA: [5, -19], handA: [9.5, -23 - clap], elbowB: [5, -18], handB: [9.5, -22 + clap] };
    },
  },
  flatOnBack: {
    effect: 'breath',
    pose: (t) => {
      const breath = Math.sin(t * 6) * 1.2;
      return {
        head: [-14, -3], neck: [-10, -2.5], hip: [2, -2],
        kneeA: [7, -8], footA: [10, 0], kneeB: [9, -1.5], footB: [16, -1],
        elbowA: [-7, -6 + breath / 2], handA: [-2, -5 + breath], elbowB: [-12, 2], handB: [-17, 3],
      };
    },
  },
  handsOnHips: {
    effect: 'breath',
    pose: (t) => {
      const heave = Math.sin(t * 6) * 0.9;
      return { ...STAND, head: [0, -29.5 + heave], neck: [0, -25 + heave / 2], elbowA: [-7, -18], handA: [-1.5, -14], elbowB: [7, -18], handB: [1.5, -14] };
    },
  },
  stretch: {
    pose: (t) => {
      const sway = Math.sin(t * 2.5);
      return { ...STAND, head: [2 + sway / 2, -29.5], kneeA: [0, -6.5], footA: [0, 0], kneeB: [1.5, -6.5], footB: [-5.5, -9], elbowA: [-5, -19], handA: [-6, -10], elbowB: [6, -24], handB: [12, -25 + sway * 1.5] };
    },
  },
  sit: {
    effect: 'breath',
    pose: (t) => {
      const heave = Math.sin(t * 6) * 0.9;
      return { ...SIT, head: [-6, -16.5 + heave], neck: [-5, -12.5 + heave / 2] };
    },
  },
  wave: {
    pose: (t) => ({ ...STAND, elbowB: [6, -27], handB: [8 + Math.sin(t * 8) * 3.5, -34] }),
  },
  shrug: {
    pose: (t) => {
      const up = pulse(t, 2.2) * 2;
      return { ...STAND, head: [1 + up / 2, -29], neck: [0, -24.5 - up / 3], elbowA: [-5, -19 - up], handA: [-10, -20 - up * 1.5], elbowB: [5, -19 - up], handB: [10, -20 - up * 1.5] };
    },
  },
  dizzy: {
    pose: (t) => {
      const s = Math.sin(t * 2.4) * 4;
      const c = Math.cos(t * 2.4) * 2;
      return { ...STAND, head: [1 + s * 1.4, -28 + c / 2], neck: [s, -24.5], hip: [s / 3, -13], footA: [-5, 0], footB: [5, 0], elbowA: [-6 + s, -21 + c], handA: [-10 + s, -17 + c * 2], elbowB: [6 + s, -21 - c], handB: [10 + s, -17 - c * 2] };
    },
  },
  faceDown: {
    pose: (t) => {
      const breath = Math.max(0, Math.sin(t * 5)) * 0.8;
      return { ...FACE_DOWN, neck: [9, -2.5 - breath], hip: [-3, -2 - breath] };
    },
  },

  // The injured runner.
  holdLeg: {
    effect: 'tear',
    pose: (t) => {
      const roll = Math.sin(t * 5) * 1.6;
      return {
        head: [-12, -4 - roll / 2], neck: [-8, -3.5 - roll / 3], hip: [1, -2],
        kneeA: [3 - roll, -10], footA: [9 - roll, -8 + roll], kneeB: [8, -3], footB: [13, 0],
        elbowA: [-5, -8], handA: [1 - roll, -9], elbowB: [-3, -6], handB: [2 - roll, -6],
      };
    },
  },
  sitAndCry: {
    effect: 'tear',
    pose: (t) => {
      const sob = Math.sin(t * 12) * 0.8;
      return { ...SIT, head: [-1, -14.5 + sob], neck: [-3.5, -12 + sob / 2], elbowA: [1, -7], handA: [4, -3.5], elbowB: [2, -10], handB: [1.5, -14 + sob] };
    },
  },
  cryFaceDown: {
    effect: 'tear',
    pose: (t) => {
      const hit = Math.abs(Math.sin(t * 5)) * 7;
      const kick = Math.max(0, Math.sin(t * 5)) * 6;
      return { ...FACE_DOWN, footA: [-14, -1 - kick], elbowA: [13, -4 - hit / 2], handA: [17, -hit] };
    },
  },
  wail: {
    effect: 'tear',
    pose: (t) => {
      const shake = Math.sin(t * 11);
      return { ...KNEEL, head: [-4, -20.5 + shake / 2], neck: [-2, -17], elbowA: [-7, -15], handA: [-12, -18 + shake], elbowB: [4, -15], handB: [9, -18 + shake] };
    },
  },
  curlUp: {
    effect: 'tear',
    pose: (t) => {
      const rock = Math.sin(t * 4) * 0.12;
      return turn({
        head: [-7, -6.5], neck: [-8, -3], hip: [3, -2.5], kneeA: [-1, -8], footA: [6, -6], kneeB: [0, -7], footB: [7, -3.5],
        elbowA: [-3, -5], handA: [2, -9], elbowB: [-4, -4], handB: [1, -8],
      }, rock, [0, 0]);
    },
  },
} satisfies Record<string, Finale>;

export type FinaleName = keyof typeof FINALES;
export const finaleOf = (name: FinaleName): Finale => FINALES[name];

/** The reactions that agree with each result. */
export const VICTORY: FinaleName[] = ['jump', 'backflip', 'archer', 'flex', 'airplane', 'dance', 'bow', 'toTheSky', 'fistPump'];
const SECOND: FinaleName[] = ['sob', 'poundGround', 'handsOnHead', 'squat', 'kickGround'];
const MIDDLE: FinaleName[] = ['gasp', 'throwUp', 'clap', 'flatOnBack', 'handsOnHips', 'stretch', 'sit', 'wave', 'dizzy'];
const LAST: FinaleName[] = ['flatOnBack', 'throwUp', 'shrug', 'faceDown', 'gasp', 'sit', 'dizzy'];
export const INJURED: FinaleName[] = ['holdLeg', 'sitAndCry', 'cryFaceDown', 'wail', 'curlUp'];

/** A random reaction for each place. No two runners have the same one. */
export function randomFinales(random: () => number, runners: number, injury: boolean): FinaleName[] {
  const chosen: FinaleName[] = [];
  for (let place = 0; place < runners; place++) {
    const pool = place === 0 ? VICTORY : place === 1 ? SECOND : place < runners - 1 ? MIDDLE : injury ? INJURED : LAST;
    const free = pool.filter((name) => !chosen.includes(name));
    chosen.push(free[Math.floor(random() * free.length)]);
  }
  return chosen;
}
