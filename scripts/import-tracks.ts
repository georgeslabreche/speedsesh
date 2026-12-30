// Writes data/<city>/tracks.json from OpenStreetMap and the official city directory.
// Usage: npm run import:tracks
import { readFile, writeFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { fromOsm, isRunningTrack, mergeOfficial, removeNested, type OsmElement } from '../src/lib/tracks';

const DIRECTORY = 'data/new-york';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const PARKS = 'https://www.nycgovparks.org/bigapps/DPR_RunningTracks_001.json';
const PARKS_PAGE = 'https://data.cityofnewyork.us/d/9ned-hmak';
const HEADERS = { 'User-Agent': 'track-finder-import' };
const QUERY = `[out:json][timeout:180];
area["wikidata"="Q60"]["boundary"="administrative"]->.city;
(
  way["leisure"="track"]["sport"~"running|athletics"](area.city);
  relation["leisure"="track"]["sport"~"running|athletics"](area.city);
)->.tracks;
.tracks out tags bb;
nwr(around.tracks:120)["name"]["amenity"~"^(school|college|university)$"];
out tags bb;
nwr(around.tracks:120)["name"]["leisure"~"^(park|stadium|sports_centre|recreation_ground)$"];
out tags bb;`;

async function getJson(url: string, init: RequestInit = {}) {
  const response = await fetch(url, { headers: HEADERS, ...init });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json();
}

const [osm, official, points] = await Promise.all([
  getJson(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: QUERY }) }),
  getJson(PARKS),
  readFile(`${DIRECTORY}/official-points.yml`, 'utf8').then(parse),
]);
const elements: OsmElement[] = osm.elements;
const places = elements.filter((e) => e.tags.leisure !== 'track');
const shapes = removeNested(elements.filter(isRunningTrack));
const tracks = mergeOfficial(shapes.map((e) => fromOsm(e, places)), official, points, PARKS_PAGE).sort((a, b) =>
  a.id.localeCompare(b.id),
);
await writeFile(`${DIRECTORY}/tracks.json`, JSON.stringify({ tracks }, null, 1) + '\n');

const count = (key: 'access' | 'setting' | 'size') =>
  Object.entries(Object.groupBy(tracks, (t) => t[key])).map(([k, v]) => `${k} ${v!.length}`).join(', ');
console.log(`${tracks.length} tracks. Access: ${count('access')}. Setting: ${count('setting')}. Size: ${count('size')}.`);
