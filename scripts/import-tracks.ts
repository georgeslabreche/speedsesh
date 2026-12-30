// Writes data/new-york/tracks.json from OpenStreetMap, the NYC Parks directory and the city facility data.
// Usage: npm run import:tracks
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { fromOsm, isLongEnough, isRunningTrack, mergeFacilities, mergeOfficial, removeNested, type OsmElement } from '../src/lib/tracks';

const DIRECTORY = 'data/new-york';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const PARKS = 'https://www.nycgovparks.org/bigapps/DPR_RunningTracks_001.json';
const PARKS_PAGE = 'https://data.cityofnewyork.us/d/9ned-hmak';
const OPEN_DATA = 'https://data.cityofnewyork.us/resource';
const FACILITIES = `${OPEN_DATA}/qnem-b8re.json?$where=primary_sport=%27TRK%27&$order=system&$limit=5000`;
const FACILITIES_PAGE = 'https://data.cityofnewyork.us/d/qnem-b8re';
const PARK_NAMES = `${OPEN_DATA}/enfh-gkve.json?$select=gispropnum,signname&$limit=5000`;
// These facilities are listed as tracks, but they are for other sports.
const NOT_FOR_RUNNING = ['Q024']; // Kissena Velodrome
const QUERY = `[out:json][timeout:180];
area["wikidata"="Q60"]["boundary"="administrative"]->.city;
(
  way["leisure"="track"](area.city);
  relation["leisure"="track"](area.city);
)->.tracks;
.tracks out tags bb;
nwr(around.tracks:120)["name"]["amenity"~"^(school|college|university)$"];
out tags bb;
nwr(around.tracks:120)["name"]["leisure"~"^(park|stadium|sports_centre|recreation_ground)$"];
out tags bb;`;

const run = promisify(execFile);

// Node.js cannot verify the certificate chain of data.cityofnewyork.us, but curl can.
async function getJson(url: string, ...options: string[]) {
  const args = ['-sS', '--fail', '--globoff', '--max-time', '90', '-A', 'track-finder-import', ...options, url];
  const { stdout } = await run('curl', args, { maxBuffer: 200_000_000 });
  return JSON.parse(stdout);
}

const [osm, official, facilities, parks, points] = await Promise.all([
  getJson(OVERPASS, '--data-urlencode', `data=${QUERY}`),
  getJson(PARKS),
  getJson(FACILITIES),
  getJson(PARK_NAMES),
  readFile(`${DIRECTORY}/official-points.yml`, 'utf8').then(parse),
]);
const elements: OsmElement[] = osm.elements;
const places = elements.filter((e) => e.tags.leisure !== 'track');
const shapes = removeNested(elements.filter(isRunningTrack));
const parkNames = Object.fromEntries(
  parks.filter((p: { signname?: string }) => p.signname).map((p: { gispropnum: string; signname: string }) => [p.gispropnum, p.signname]),
);
const running = facilities.filter((f: { gispropnum?: string }) => !NOT_FOR_RUNNING.includes(f.gispropnum ?? ''));
const listed = mergeOfficial(shapes.map((e) => fromOsm(e, places)), official, points, PARKS_PAGE);
const tracks = mergeFacilities(listed, running, parkNames, FACILITIES_PAGE)
  .filter(isLongEnough)
  .map(({ diagonal, ...track }) => track)
  .sort((a, b) => a.id.localeCompare(b.id));
await writeFile(`${DIRECTORY}/tracks.json`, JSON.stringify({ tracks }, null, 1) + '\n');

const count = (key: 'access' | 'setting' | 'size') =>
  Object.entries(Object.groupBy(tracks, (t) => t[key])).map(([k, v]) => `${k} ${v!.length}`).join(', ');
console.log(`${tracks.length} tracks. Access: ${count('access')}. Setting: ${count('setting')}. Size: ${count('size')}.`);
