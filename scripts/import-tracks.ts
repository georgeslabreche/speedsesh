// Writes data/<city>/tracks.json from OpenStreetMap. New York also uses two city datasets.
// Usage: npm run import:tracks -- <city> [<city> ...]
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { fromOsm, isLongEnough, isRunningTrack, mergeFacilities, mergeOfficial, removeNested, type OsmElement, type Track } from '../src/lib/tracks';
import type { City } from '../src/lib/schema';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const PARKS = 'https://www.nycgovparks.org/bigapps/DPR_RunningTracks_001.json';
const PARKS_PAGE = 'https://data.cityofnewyork.us/d/9ned-hmak';
const OPEN_DATA = 'https://data.cityofnewyork.us/resource';
const FACILITIES = `${OPEN_DATA}/qnem-b8re.json?$where=primary_sport=%27TRK%27&$order=system&$limit=5000`;
const FACILITIES_PAGE = 'https://data.cityofnewyork.us/d/qnem-b8re';
const PARK_NAMES = `${OPEN_DATA}/enfh-gkve.json?$select=gispropnum,signname&$limit=5000`;
// These facilities are listed as tracks, but they are for other sports.
const NOT_FOR_RUNNING = ['Q024']; // Kissena Velodrome
const query = ({ center, radiusKm }: City) => `[out:json][timeout:120];
(
  way["leisure"="track"](around:${radiusKm * 1000},${center.lat},${center.lon});
  relation["leisure"="track"](around:${radiusKm * 1000},${center.lat},${center.lon});
)->.tracks;
.tracks out tags bb;
nwr(around.tracks:120)["name"]["amenity"~"^(school|college|university)$"];
out tags bb;
nwr(around.tracks:120)["name"]["leisure"~"^(park|stadium|sports_centre|recreation_ground)$"];
out tags bb;`;
// The New York circle also covers New Jersey, so New York uses the city limits.
const NEW_YORK_QUERY = query({ center: { lat: 0, lon: 0 }, radiusKm: 1 } as City)
  .replace('(\n', 'area["wikidata"="Q60"]["boundary"="administrative"]->.city;\n(\n')
  .replaceAll('(around:1000,0,0)', '(area.city)');

const run = promisify(execFile);

// Node.js cannot verify the certificate chain of data.cityofnewyork.us, but curl can.
async function getJson(url: string, ...options: string[]) {
  const args = ['-sS', '--fail', '--globoff', '--max-time', '90', '--retry', '5', '--retry-delay', '20', '-A', 'track-finder-import', ...options, url];
  const { stdout } = await run('curl', args, { maxBuffer: 200_000_000 });
  return JSON.parse(stdout);
}

async function addNewYorkData(tracks: Track[]) {
  const [official, facilities, parks, points] = await Promise.all([
    getJson(PARKS),
    getJson(FACILITIES),
    getJson(PARK_NAMES),
    readFile('data/new-york/official-points.yml', 'utf8').then(parse),
  ]);
  const parkNames = Object.fromEntries(
    parks.filter((p: { signname?: string }) => p.signname).map((p: { gispropnum: string; signname: string }) => [p.gispropnum, p.signname]),
  );
  const running = facilities.filter((f: { gispropnum?: string }) => !NOT_FOR_RUNNING.includes(f.gispropnum ?? ''));
  return mergeFacilities(mergeOfficial(tracks, official, points, PARKS_PAGE), running, parkNames, FACILITIES_PAGE);
}

async function importCity(id: string) {
  const city: City = parse(await readFile(`data/${id}/city.yml`, 'utf8'));
  const isNewYork = id === 'new-york';
  const osm = await getJson(OVERPASS, '--data-urlencode', `data=${isNewYork ? NEW_YORK_QUERY : query(city)}`);
  if (osm.remark) throw new Error(`OpenStreetMap: ${osm.remark}`);
  const elements: OsmElement[] = osm.elements;
  const places = elements.filter((e) => e.tags.leisure !== 'track');
  const mapped = removeNested(elements.filter(isRunningTrack)).map((e) => fromOsm(e, places));
  const tracks = (isNewYork ? await addNewYorkData(mapped) : mapped)
    .filter(isLongEnough)
    .map(({ diagonal, ...track }) => track)
    .sort((a, b) => a.id.localeCompare(b.id));
  await writeFile(`data/${id}/tracks.json`, JSON.stringify({ tracks }, null, 1) + '\n');
  const full = tracks.filter((t) => t.size === 'full').length;
  const unnamed = tracks.filter((t) => t.name === 'Unnamed track').length;
  console.log(`${id}: ${tracks.length} tracks, ${full} full size, ${unnamed} without a name`);
}

const cities = process.argv.slice(2);
if (!cities.length) throw new Error('Give the id of one or more cities');
for (const id of cities) await importCity(id);
