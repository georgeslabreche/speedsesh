import { distanceMeters, type Point } from './geo';

export type Bounds = { minlat: number; minlon: number; maxlat: number; maxlon: number };
export type OsmElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  bounds?: Bounds;
  tags: Record<string, string>;
};
export type OfficialTrack = {
  Prop_ID: string;
  Name: string;
  Size: string | null;
  RunningTracks_Type: string | null;
  Location: string;
  lat: string | null;
  lon: string | null;
};
export type Track = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  size: 'full' | 'small' | 'unknown';
  setting: 'outdoor' | 'indoor' | 'unknown';
  access: 'public' | 'private' | 'unknown';
  length?: string;
  surface?: string;
  lanes?: number;
  lit?: boolean;
  address?: string;
  website?: string;
  accessNote?: string;
  /** True for a track of a school, college or university. */
  school?: boolean;
  source: string;
  /** Diagonal of the bounding box in meters. The import removes it before it writes the file. */
  diagonal?: number;
};

/** Diagonal of the bounding box, in meters, at or above which an oval is a full-size track. */
const FULL_SIZE_DIAGONAL = 160;
/** Shapes with a smaller diagonal are map noise. */
const MINIMUM_DIAGONAL = 15;
/** Shapes with a larger diagonal are running paths, not tracks. */
const MAXIMUM_DIAGONAL = 350;
/** Diagonal, in meters, of the smallest outdoor track that the site shows. It agrees with a 200 m loop. */
const MINIMUM_OUTDOOR_DIAGONAL = 90;
const MINIMUM_OUTDOOR_MILES = 0.12;
/** Diagonal, in meters, of the largest place that can name a track. The bounds of a larger park include other streets. */
const MAXIMUM_PLACE_DIAGONAL = 1200;
/** Maximum distance, in meters, between an official track and its OpenStreetMap shape. */
const OFFICIAL_MATCH_DISTANCE = 200;
/** Maximum distance, in meters, between a city facility and its OpenStreetMap shape. */
const FACILITY_MATCH_DISTANCE = 60;
/** Minimum length, in miles, of a full-size track. The standard is 400 m outdoors and 200 m indoors. */
const FULL_SIZE_MILES = { outdoor: 0.2, indoor: 0.12 };

const center = (b: Bounds): Point => ({ lat: (b.minlat + b.maxlat) / 2, lon: (b.minlon + b.maxlon) / 2 });
const diagonal = (b: Bounds) =>
  distanceMeters({ lat: b.minlat, lon: b.minlon }, { lat: b.maxlat, lon: b.maxlon });
const contains = (b: Bounds, p: Point) =>
  p.lat >= b.minlat && p.lat <= b.maxlat && p.lon >= b.minlon && p.lon <= b.maxlon;
const round = (n: number) => Number(n.toFixed(5));

/** True for a running track. False for an event area, or for a track of another sport such as cycling. */
export function isRunningTrack(e: OsmElement): boolean {
  if (e.tags.leisure !== 'track' || !e.bounds) return false;
  if (diagonal(e.bounds) < MINIMUM_DIAGONAL || diagonal(e.bounds) > MAXIMUM_DIAGONAL) return false;
  if (e.tags.sport && !/running|athletics/.test(e.tags.sport)) return false;
  return !e.tags.athletics || e.tags.athletics === 'running';
}

/** False for a cycling track, a playground loop or another short outdoor loop. Indoor and private tracks have no minimum. */
export function isLongEnough(t: Track): boolean {
  if (/vel[oó]drom|競輪/i.test(t.name)) return false;
  if (t.setting === 'indoor' || t.access === 'private') return true;
  if (t.size !== 'full' && /playground/i.test(t.name)) return false;
  if (t.length) return parseFloat(t.length) >= MINIMUM_OUTDOOR_MILES;
  return t.diagonal === undefined || t.diagonal >= MINIMUM_OUTDOOR_DIAGONAL;
}

/** Removes each shape whose center is inside the bounds of a larger shape. */
export function removeNested(elements: OsmElement[]): OsmElement[] {
  const bySize = [...elements].sort((a, b) => diagonal(b.bounds!) - diagonal(a.bounds!));
  const kept: OsmElement[] = [];
  for (const e of bySize) {
    if (!kept.some((k) => contains(k.bounds!, center(e.bounds!)))) kept.push(e);
  }
  return kept;
}

const LATIN = /\p{Script=Latin}/u;
const OTHER_SCRIPT = /(?!\p{Script=Latin})\p{L}/u;

/** Name that a visitor can read. A local name in a different script stays in parentheses, because signs use it. */
function readableName(tags: Record<string, string>): string {
  const { name } = tags;
  const latin = [tags['name:en'], tags['name:fr']].find((n) => n && LATIN.test(n) && !OTHER_SCRIPT.test(n));
  if (!latin || !OTHER_SCRIPT.test(name)) return name;
  return LATIN.test(name) ? latin : `${latin} (${name})`;
}

const SCHOOL_NAME = /\b(schools?|elementary|polytechnic|educativ\w+|escolar|hoërskool|college|academy|universi\w+|institut\w*|escuela|colegio|colégio|escola|liceo|lycée|lycee|collège|école|\w*schule|\w*gymnasium|scuola|istituto|ies|ceip)(?![\p{L}])|高校|高等学校|中学|小学校|中等教育|学園|大学|학교/iu;
/** True for the name of a school, college or university. */
export const isSchoolName = (name: string) => SCHOOL_NAME.test(name);

/** The smallest place around a track, then the nearest place. */
function placeOf(track: OsmElement, places: OsmElement[]): { place: OsmElement; around: boolean } | undefined {
  const c = center(track.bounds!);
  const around = places
    .filter((p) => p.bounds && diagonal(p.bounds) <= MAXIMUM_PLACE_DIAGONAL && contains(p.bounds, c))
    .sort((a, b) => diagonal(a.bounds!) - diagonal(b.bounds!));
  if (around.length) return { place: around[0], around: true };
  const near = places
    .map((p) => ({ p, d: distanceMeters(c, p.bounds ? center(p.bounds) : { lat: p.lat!, lon: p.lon! }) }))
    .filter(({ d }) => d <= 200)
    .sort((a, b) => a.d - b.d);
  return near.length ? { place: near[0].p, around: false } : undefined;
}

/** Names a track from its own tag, or from a place. */
export function nameFor(track: OsmElement, places: OsmElement[]): string {
  if (track.tags.name) return readableName(track.tags);
  const found = placeOf(track, places);
  if (!found) return 'Unnamed track';
  return found.around ? readableName(found.place.tags) : `Track near ${readableName(found.place.tags)}`;
}

/** True when the track has the name of a school, or when the place that identifies it is a school. */
function isSchoolTrack(track: OsmElement, places: OsmElement[]): boolean {
  if (isSchoolName(track.tags.name ?? '')) return true;
  const found = placeOf(track, places);
  return Boolean(found?.place.tags.amenity && (found.around || !track.tags.name));
}

export function fromOsm(e: OsmElement, places: OsmElement[]): Track {
  const c = center(e.bounds!);
  const { access, surface, lanes, lit, indoor, foot } = e.tags;
  const track: Track = {
    id: `osm-${e.type}-${e.id}`,
    name: nameFor(e, places),
    lat: round(c.lat),
    lon: round(c.lon),
    size: diagonal(e.bounds!) >= FULL_SIZE_DIAGONAL ? 'full' : 'small',
    setting: indoor === 'yes' ? 'indoor' : 'outdoor',
    access:
      access === 'private' ? 'private' : access === 'yes' || foot === 'yes' ? 'public' : 'unknown',
    source: `https://www.openstreetmap.org/${e.type}/${e.id}`,
    diagonal: diagonal(e.bounds!),
  };
  if (isSchoolTrack(e, places)) track.school = true;
  if (surface) track.surface = surface;
  if (Number(lanes) > 0) track.lanes = Number(lanes);
  if (lit === 'yes' || lit === 'no') track.lit = lit === 'yes';
  return track;
}

const decode = (s: string) => s.replace(/&rsquo;/g, '’').replace(/&amp;/g, '&');
const slug = (s: string) =>
  s.toLowerCase().replace(/[’'.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Adds the official public tracks. An official track replaces the facts of its map shape. */
export function mergeOfficial(
  tracks: Track[],
  official: OfficialTrack[],
  points: Record<string, Point>,
  source: string,
): Track[] {
  const result = tracks.map((t) => ({ ...t }));
  const used = new Set<string>();
  for (const o of official) {
    if (/cross country/i.test(o.RunningTracks_Type ?? '')) continue;
    const point = points[o.Prop_ID] ?? (o.lat && o.lon ? { lat: Number(o.lat), lon: Number(o.lon) } : undefined);
    if (!point) throw new Error(`Add coordinates for ${o.Prop_ID} (${o.Name}) to official-points.yml`);
    const miles = parseFloat(o.Size ?? '');
    const indoor = o.RunningTracks_Type === 'Indoor';
    const size = Number.isNaN(miles) ? 'unknown' : miles >= FULL_SIZE_MILES[indoor ? 'indoor' : 'outdoor'] ? 'full' : 'small';
    const facts: Partial<Track> = {
      name: decode(o.Name),
      access: 'public',
      setting: indoor ? 'indoor' : 'outdoor',
      size,
      address: decode(o.Location),
      source,
    };
    if (!Number.isNaN(miles)) facts.length = `${miles} miles`;
    if (indoor) facts.accessNote = 'Recreation center rules or membership can apply.';
    else if (o.RunningTracks_Type) facts.surface = o.RunningTracks_Type.toLowerCase();
    const match = indoor
      ? undefined
      : result
          .filter((t) => !used.has(t.id) && t.setting === 'outdoor')
          .map((t) => ({ t, d: distanceMeters(point, t) }))
          .filter(({ d }) => d <= OFFICIAL_MATCH_DISTANCE)
          .sort((a, b) => Number(b.t.size === size) - Number(a.t.size === size) || a.d - b.d)[0]?.t;
    if (match) {
      Object.assign(match, facts);
      delete match.school;
      used.add(match.id);
    } else {
      const id = `parks-${slug(decode(o.Name))}`;
      result.push({ id, lat: round(point.lat), lon: round(point.lon), ...facts } as Track);
      used.add(id);
    }
  }
  return result;
}

export type Facility = {
  gispropnum?: string;
  featurestatus: string;
  surface_type?: string;
  multipolygon?: { coordinates: number[][][][] };
};

function boundsOf(coordinates: number[][][][]): Bounds {
  const points = coordinates.flat(2);
  const [lons, lats] = [points.map((p) => p[0]), points.map((p) => p[1])];
  return { minlat: Math.min(...lats), minlon: Math.min(...lons), maxlat: Math.max(...lats), maxlon: Math.max(...lons) };
}

/** Adds the active tracks in city parks. A match confirms public access. A track with no match is added. */
export function mergeFacilities(
  tracks: Track[],
  facilities: Facility[],
  parkNames: Record<string, string>,
  source: string,
): Track[] {
  const result = tracks.map((t) => ({ ...t }));
  const ids = new Map<string, number>();
  for (const f of facilities) {
    if (f.featurestatus !== 'Active' || !f.multipolygon) continue;
    const bounds = boundsOf(f.multipolygon.coordinates);
    const c = center(bounds);
    const name = parkNames[f.gispropnum ?? ''];
    const surface = f.surface_type?.toLowerCase();
    const match = result
      .map((t) => ({ t, d: distanceMeters(c, t) }))
      .filter(({ d }) => d <= FACILITY_MATCH_DISTANCE)
      .sort((a, b) => a.d - b.d)[0]?.t;
    if (match) {
      if (match.access === 'public') continue;
      delete match.school;
      Object.assign(match, { access: 'public', source }, name && { name }, surface && !match.surface && { surface });
      continue;
    }
    const key = `city-${(f.gispropnum ?? 'unnamed').toLowerCase()}`;
    const n = (ids.get(key) ?? 0) + 1;
    ids.set(key, n);
    result.push({
      id: n === 1 ? key : `${key}-${n}`,
      name: name ?? 'Unnamed track',
      lat: round(c.lat),
      lon: round(c.lon),
      size: diagonal(bounds) >= FULL_SIZE_DIAGONAL ? 'full' : 'small',
      setting: 'outdoor',
      access: 'public',
      ...(surface && { surface }),
      source,
      diagonal: diagonal(bounds),
    });
  }
  return result;
}
