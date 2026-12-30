import type { Runner } from './race';

/** Joints of a stick figure that looks to the right. The ground is at y = 0 and up is negative. */
const JOINTS = ['head', 'neck', 'hip', 'kneeA', 'footA', 'kneeB', 'footB', 'elbowA', 'handA', 'elbowB', 'handB'] as const;
type Point = [number, number];
export type Pose = Record<(typeof JOINTS)[number], Point>;

const mix = (a: Pose, b: Pose, amount: number) =>
  Object.fromEntries(JOINTS.map((j) => [j, [0, 1].map((k) => a[j][k] + (b[j][k] - a[j][k]) * amount)])) as Pose;

const along = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin(angle) * length, y + Math.cos(angle) * length];

function running(r: Runner, id: number): Pose {
  const swing = Math.sin(r.distance / 5.5 + id * 1.3) * r.speed;
  const hip: Point = [-1, -13];
  const neck: Point = [1.5, -25];
  const leg = (s: number): [Point, Point] => {
    const knee = along(hip, s * 0.9 + 0.12 * r.speed, 6.8);
    return [knee, along(knee, s * 0.9 - (0.45 + Math.max(0, -s) * 0.7) * r.speed, 6.8)];
  };
  const arm = (s: number): [Point, Point] => {
    const elbow = along([1, -23], s * 0.9, 5);
    return [elbow, along(elbow, s * 0.9 + 0.2 + 1.1 * r.speed, 5)];
  };
  const [kneeA, footA] = leg(swing);
  const [kneeB, footB] = leg(-swing);
  const [elbowA, handA] = arm(-swing);
  const [elbowB, handB] = arm(swing);
  return { head: [2, -29.5], neck, hip, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB };
}

/** The reactions, in the order of the places. */
const REACTIONS: ((t: number) => Pose)[] = [
  // The winner jumps with the arms up.
  (t) => {
    const up = Math.abs(Math.sin(t * 5)) * 8;
    const wave = Math.sin(t * 10) * 2;
    const bend = up < 2 ? 1.5 : 0;
    return {
      head: [1, -30 - up + bend], neck: [0, -26 - up + bend], hip: [0, -13 - up + bend],
      kneeA: [-3.5, -7 - up], footA: [-4.5 - up / 4, -up], kneeB: [3.5, -7 - up], footB: [4.5 + up / 4, -up],
      elbowA: [-5, -29 - up], handA: [-7 + wave, -36 - up], elbowB: [5, -29 - up], handB: [7 + wave, -36 - up],
    };
  },
  // The second runner is on the knees and sobs into the hands. Sometimes the head goes back to wail.
  (t) => {
    const sob = Math.sin(t * 13) * 0.9;
    const wail = Math.max(0, Math.min(1, Math.sin(t * 1.3) * 4 - 1.5));
    const at = (down: Point, up: Point): Point => [down[0] + (up[0] - down[0]) * wail, down[1] + (up[1] - down[1]) * wail + sob];
    return {
      head: at([7, -15], [-1, -23]), neck: at([3, -15], [0, -18]), hip: [-4, -5],
      kneeA: [4, -0.5], footA: [-6, -0.5], kneeB: [5, -0.5], footB: [-5, -0.5],
      elbowA: at([7, -7], [5, -14]), handA: at([10, -13], [9, -9]), elbowB: at([8, -8], [-5, -14]), handB: at([9.5, -15], [-8, -9]),
    };
  },
  // The third runner bends over with the hands on the knees and gasps.
  (t) => {
    const heave = Math.sin(t * 7) * 1.5;
    return {
      head: [11, -19 + heave * 1.4], neck: [6.5, -20 + heave], hip: [-5, -14],
      kneeA: [0, -7.5], footA: [-3, 0], kneeB: [2, -7.5], footB: [2, 0],
      elbowA: [6, -13 + heave / 2], handA: [1, -8], elbowB: [8, -13 + heave / 2], handB: [3, -8],
    };
  },
  // The fourth runner claps for the winner.
  (t) => {
    const clap = Math.abs(Math.sin(t * 8)) * 3.5;
    const nod = Math.sin(t * 4) * 0.6;
    return {
      head: [2, -29.5 + nod], neck: [1, -25], hip: [0, -13],
      kneeA: [-2, -6.5], footA: [-3, 0], kneeB: [2, -6.5], footB: [3, 0],
      elbowA: [5, -19], handA: [9.5, -23 - clap], elbowB: [5, -18], handB: [9.5, -22 + clap],
    };
  },
  // The last runner is flat on the back, with one hand on the belly.
  (t) => {
    const breath = Math.sin(t * 6) * 1.2;
    return {
      head: [-14, -3], neck: [-10, -2.5], hip: [2, -2],
      kneeA: [7, -8], footA: [10, 0], kneeB: [9, -1.5], footB: [16, -1],
      elbowA: [-7, -6 + breath / 2], handA: [-2, -5 + breath], elbowB: [-12, 2], handB: [-17, 3],
    };
  },
];

export function poseOf(r: Runner, id: number, time: number): Pose {
  const run = running(r, id);
  if (r.celebrates) Object.assign(run, { elbowA: [-4, -29], handA: [-6, -36], elbowB: [6, -29], handB: [8, -36] });
  return r.reaction > 0 ? mix(run, REACTIONS[r.place](time), r.reaction) : run;
}

const n = (v: number) => v.toFixed(1);
const line = (...points: Point[]) => 'M' + points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
export const bodyPath = (p: Pose) =>
  line(p.neck, p.hip) + line(p.hip, p.kneeA, p.footA) + line(p.hip, p.kneeB, p.footB) + line(p.neck, p.elbowA, p.handA) + line(p.neck, p.elbowB, p.handB);

/** Tears of the second runner and breath of the runners who gasp. */
export type Drop = { kind: 'tear' | 'breath'; x: number; y: number; r: number; opacity: number };
export const DROPS = 4;
export function dropsOf(r: Runner, pose: Pose, time: number): Drop[] {
  if (r.reaction < 1 || ![1, 2, 4].includes(r.place)) return [];
  const [x, y] = pose.head;
  return Array.from({ length: DROPS }, (_, i) => {
    const age = (time * (r.place === 1 ? 1.4 : 1.1) + i / DROPS) % 1;
    if (r.place === 1) {
      const side = i % 2 ? 1 : -1;
      return { kind: 'tear', x: x + side * (3 + age * 9), y: y - 1 - age * 9 + age * age * (9 - y), r: 1.5, opacity: 1 };
    }
    const [dx, dy] = r.place === 2 ? [6 + age * 12, 2 - age * 2] : [age * 3, -5 - age * 12];
    return { kind: 'breath', x: x + dx, y: y + dy, r: 1 + age * 2.4, opacity: 0.9 * (1 - age) };
  });
}
