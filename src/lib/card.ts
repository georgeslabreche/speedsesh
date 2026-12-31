import { LOOKS, SIZE, bodyPath, poseOf } from './poses';
import { READY, TRACK, newRace, pointOnTrack, runnersAt } from './race';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Repeatable random numbers, so that each build draws the same race. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** The race when one runner is far in front, on the last straight. */
function raceDrawing(): string {
  const random = seeded(11);
  let race = newRace(random);
  while (race.injuredSlot !== null) race = newRace(random);
  const { left, right, middle, inner, lane, lanes } = TRACK;
  const oval = (r: number, style: string) => `<rect x="${left - r}" y="${middle - r}" width="${right - left + 2 * r}" height="${2 * r}" rx="${r}" ${style}/>`;
  const lines = Array.from({ length: lanes + 1 }, (_, i) => oval(inner + lane * i, `fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="${i % lanes ? 1 : 2}"`)).join('');
  const TIME = READY + 11.6;
  const runners = runnersAt(race, race, TIME)
    .map((r, id) => ({ r, id, p: pointOnTrack(r.distance, r.lane) }))
    .sort((a, b) => a.p.y - b.p.y)
    .map(({ r, id, p }) => {
      const pose = poseOf(r, id, TIME);
      const { color, hair } = LOOKS[id];
      const d = bodyPath(pose);
      return `<g class="figure" transform="translate(${p.x} ${p.y}) scale(${p.forward * SIZE} ${SIZE})">
        <path d="${d}" stroke="#18211e" stroke-width="4.6"/><path d="${d}" stroke="${color}" stroke-width="2.6"/>
        <g transform="translate(${pose.head.join(' ')})"><circle r="3.6" fill="${color}" stroke="#18211e"/>${hair}</g></g>`;
    })
    .join('');
  return `${oval(inner + lane * lanes, 'fill="#b93f26"')}${oval(inner, 'fill="#2f6b4a"')}${lines}
    <path d="M${right} ${middle + inner}v${lane * lanes}" stroke="#fff" stroke-width="2.5"/>${runners}`;
}

/** Preview image for a shared link, 1200 by 630. */
export function cardSvg(title: string[], facts: string): string {
  // The title stays between the site name and the facts, and to the left of the track.
  const size = Math.min(124, 380 / title.length, 1000 / Math.max(...title.map((line) => line.length)));
  const top = 318 - (title.length * size) / 2 + size * 0.8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="Barlow Condensed" font-weight="700" fill="#fff">
    <style>.figure path { fill: none; stroke-linecap: round; stroke-linejoin: round; } .figure .hair { stroke: #18211e; stroke-width: 1.7; } .figure .bun { fill: #18211e; }</style>
    <rect width="1200" height="630" fill="#8f2d19"/>
    <text x="64" y="104" font-size="46" fill="#ffd23f">Speed Sesh</text>
    ${title.map((line, i) => `<text x="64" y="${top + i * size}" font-size="${size}">${escape(line)}</text>`).join('')}
    <text x="64" y="560" font-size="46">${escape(facts)}</text>
    <g transform="translate(548 128) scale(1.17)">${raceDrawing()}</g>
  </svg>`;
}
