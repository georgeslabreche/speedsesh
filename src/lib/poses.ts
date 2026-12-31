import { JOINTS, finaleOf, retch, type Effect, type Point, type Pose } from './finales';
import type { Runner } from './race';

const mix = (a: Pose, b: Pose, amount: number) =>
  Object.fromEntries(JOINTS.map((j) => [j, [0, 1].map((k) => a[j][k] + (b[j][k] - a[j][k]) * amount)])) as Pose;

const along = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin(angle) * length, y + Math.cos(angle) * length];

function running(r: Runner, id: number): Pose {
  // A longer stride and a lean show the higher speed.
  const swing = Math.sin(r.distance / (5.5 + 3 * r.blast) + id * 1.3) * r.speed * (1 + 0.35 * Math.max(r.blast, r.drive));
  const hip: Point = [-1, -13];
  const neck: Point = [1.5, -25];
  const leg = (s: number): [Point, Point] => {
    const knee = along(hip, s * 0.9 + 0.12 * r.speed, 6.8);
    return [knee, along(knee, s * 0.9 - (0.45 + Math.max(0, -s) * 0.7) * r.speed, 6.8)];
  };
  const arm = (s: number): [Point, Point] => {
    const elbow = along([1 + 2.5 * r.blast + 7 * r.drive, -23 + 4 * r.drive], s * 0.9, 5);
    return [elbow, along(elbow, s * 0.9 + 0.2 + 1.1 * r.speed, 5)];
  };
  const [kneeA, footA] = leg(swing);
  const [kneeB, footB] = leg(-swing);
  const [elbowA, handA] = arm(-swing);
  const [elbowB, handB] = arm(swing);
  // After the push the body is low and far forward, and then it rises.
  neck[0] += 3 * r.blast + 7.5 * r.drive;
  neck[1] += 4 * r.drive;
  return { head: [2 + 4 * r.blast + 10.5 * r.drive, -29.5 + r.blast + 6 * r.drive], neck, hip, kneeA, footA, kneeB, footB, elbowA, handA, elbowB, handB };
}

/** The injured runner hops on one leg and holds the back of the other thigh. */
function limping(r: Runner): Pose {
  const step = r.distance / 5;
  const hop = Math.abs(Math.sin(step)) * 3 * Math.min(1, r.speed * 2);
  const lean = Math.sin(step) * 2.5;
  const reach = Math.cos(step) * 4 * r.speed;
  return {
    head: [5 + lean, -27 - hop], neck: [3.5 + lean, -23 - hop], hip: [-1, -12.5 - hop],
    kneeA: [1.5 + reach / 2, -6.5 - hop / 2], footA: [reach, -hop * 0.6], kneeB: [2, -7 - hop], footB: [-3.5, -2.5 - hop],
    elbowA: [-3 + lean, -17 - hop], handA: [-1, -10 - hop], elbowB: [8 + lean, -25 - hop], handB: [12 + lean, -29 - hop + lean],
  };
}

const ON_YOUR_MARKS: Pose = {
  head: [7, -11], neck: [3, -10.5], hip: [-7.5, -7.5], kneeA: [-1.5, -4.5], footA: [-7, -1], kneeB: [-7, -1], footB: [-12, -1.5],
  elbowA: [2.5, -5.5], handA: [3, 0], elbowB: [4, -5.5], handB: [4.5, 0],
};
const SET: Pose = {
  head: [8.3, -9.5], neck: [4.2, -11], hip: [-6, -14], kneeA: [-2, -8], footA: [-7, -1], kneeB: [-9, -7.5], footB: [-12, -1.5],
  elbowA: [3.2, -5.5], handA: [3, 0], elbowB: [4.5, -5.5], handB: [4.5, 0],
};

export function poseOf(r: Runner, id: number, time: number): Pose {
  let pose = running(r, id);
  if (r.celebrates) Object.assign(pose, { elbowA: [-4, -29], handA: [-6, -36], elbowB: [6, -29], handB: [8, -36] });
  if (r.limp > 0) pose = mix(pose, limping(r), r.limp);
  if (r.crouch > 0) pose = mix(pose, mix(ON_YOUR_MARKS, SET, r.set), r.crouch);
  return r.reaction > 0 ? mix(pose, finaleOf(r.finale).pose(time), r.reaction) : pose;
}

const n = (v: number) => v.toFixed(1);
const line = (...points: Point[]) => 'M' + points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
export const bodyPath = (p: Pose) =>
  line(p.neck, p.hip) + line(p.hip, p.kneeA, p.footA) + line(p.hip, p.kneeB, p.footB) + line(p.neck, p.elbowA, p.handA) + line(p.neck, p.elbowB, p.handB);

/** Tears, breath, vomit, dust, and the burst at the moment of the injury. */
export type Drop = { kind: Effect | 'splat' | 'burst' | 'dust'; x: number; y: number; r: number; /** Height divided by width. */ flat?: number; opacity: number };
export const DROPS = 10;
const VOMIT = { drops: 7, speed: 1.8 };
/** Number of drops of vomit that are on the ground. */
export function landed(r: Runner, time: number): number {
  const { drops, speed } = VOMIT;
  const every = 1 / (speed * drops);
  let count = 0;
  for (let left = Math.ceil((time - r.sinceStop) / every) * every; left + 1 / speed <= time; left += every) if (retch(left) > 0.3) count++;
  return count;
}
export function dropsOf(r: Runner, pose: Pose, time: number): Drop[] {
  const burst = r.sinceInjury / 0.7;
  if (burst > 0 && burst < 1) {
    return Array.from({ length: DROPS }, (_, i) => {
      const angle = -0.4 - i * 0.8;
      const reach = 5 + burst * 14;
      return { kind: 'burst', x: Math.cos(angle) * reach, y: -10 + Math.sin(angle) * reach, r: 2.6 * (1 - burst / 2), opacity: 1 };
    });
  }
  const effort = Math.max(r.blast, 0.5 * r.drive);
  if (effort > 0 && r.sinceInjury < 0) {
    return Array.from({ length: DROPS }, (_, i) => {
      const age = (time * 3 + i / DROPS) % 1;
      return { kind: 'dust', x: -6 - age * 24, y: -1 - age * 7 * ((i % 2) + 0.4), r: 1.5 + age * 3, opacity: 0.85 * effort * (1 - age) };
    });
  }
  const { effect } = finaleOf(r.finale);
  const [x, y] = pose.head;
  if (effect === 'vomit') {
    // The splat grows with each drop that lands, and fades when the runner goes back to the start.
    const size = Math.sqrt(landed(r, time));
    const splat = [[0, 0.8, 1.3], [-1.35, 1.4, 0.6], [1.3, 0.2, 0.7]].map(([side, y, width]): Drop => (
      { kind: 'splat', x: 22 + side * size, y, r: size * width, flat: 0.34, opacity: r.reaction }
    ));
    const drops = Array.from({ length: VOMIT.drops }, (_, i): Drop => {
      const age = (time * VOMIT.speed + i / VOMIT.drops) % 1;
      const left = time - age / VOMIT.speed;
      // A drop that left the mouth during the pause is not visible.
      const visible = r.reaction === 1 && left >= time - r.sinceStop && retch(left) > 0.3;
      return { kind: effect, x: x + 4 + age * (7 + (i % 3)), y: y + 2 - age * 3 + age * age * (2 - y), r: 1.5 + age * 0.9, opacity: visible ? 1 : 0 };
    });
    return [...splat, ...drops];
  }
  if (r.reaction < 1 || !effect) return [];
  // A runner with the head up breathes up. A runner who bends over breathes forward.
  const bent = r.finale === 'gasp';
  return Array.from({ length: DROPS }, (_, i) => {
    const age = (time * (effect === 'tear' ? 1.4 : 1.1) + i / DROPS) % 1;
    if (effect === 'tear') {
      const side = i % 2 ? 1 : -1;
      return { kind: effect, x: x + side * (3 + age * 9), y: y - 1 - age * 9 + age * age * (9 - y), r: 1.5, opacity: 1 };
    }
    const [dx, dy] = bent ? [6 + age * 12, 2 - age * 2] : [age * 3, -5 - age * 12];
    return { kind: effect, x: x + dx, y: y + dy, r: 1 + age * 2.4, opacity: 0.9 * (1 - age) };
  });
}

/** Scale of the figures in the track drawing. */
export const SIZE = 1.2;
/** Hair or hat of each runner, around the center of the head. */
export const LOOKS = [
  { color: '#ffd23f', hair: '<path class="hair" d="M-3.4 -1.2L3.4 -1.2"/>' },
  { color: '#5cc8ff', hair: '<path class="hair" d="M-3 -1.5Q-8 -2 -8 3"/>' },
  { color: '#ff9bdc', hair: '<circle class="bun" r="2" cx="-2.5" cy="-4.2"/>' },
  { color: '#a6e34d', hair: '<path class="hair" d="M-3 -2L6.5 -2"/>' },
  { color: '#fff', hair: '<path class="hair" d="M-2.6 -3L-3 -6M0 -3.8L0 -7M2.6 -3L3 -6"/>' },
];
