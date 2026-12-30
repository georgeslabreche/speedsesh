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
  source: string;
};

/** Diagonal of the bounding box, in meters, at or above which an oval is a full-size track. */
const FULL_SIZE_DIAGONAL = 160;
/** Shapes with a smaller diagonal are map noise. */
const MINIMUM_DIAGONAL = 15;
/** Maximum distance, in meters, between an official track and its OpenStreetMap shape. */
const OFFICIAL_MATCH_DISTANCE = 200;

const center = (b: Bounds): Point => ({ lat: (b.minlat + b.maxlat) / 2, lon: (b.minlon + b.maxlon) / 2 });
const diagonal = (b: Bounds) =>
  distanceMeters({ lat: b.minlat, lon: b.minlon }, { lat: b.maxlat, lon: b.maxlon });
const contains = (b: Bounds, p: Point) =>
  p.lat >= b.minlat && p.lat <= b.maxlat && p.lon >= b.minlon && p.lon <= b.maxlon;
const round = (n: number) => Number(n.toFixed(5));

/** True for a running track. False for a jump runway, a throwing area or another event area. */
export function isRunningTrack(e: OsmElement): boolean {
  if (e.tags.leisure !== 'track' || !e.bounds || diagonal(e.bounds) < MINIMUM_DIAGONAL) return false;
  return !e.tags.athletics || e.tags.athletics === 'running';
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

/** Names a track from its own tag, then the smallest place around it, then the nearest place. */
export function nameFor(track: OsmElement, places: OsmElement[]): string {
  if (track.tags.name) return track.tags.name;
  const c = center(track.bounds!);
  const around = places
    .filter((p) => p.bounds && contains(p.bounds, c))
    .sort((a, b) => diagonal(a.bounds!) - diagonal(b.bounds!));
  if (around.length) return around[0].tags.name;
  const near = places
    .map((p) => ({ p, d: distanceMeters(c, p.bounds ? center(p.bounds) : { lat: p.lat!, lon: p.lon! }) }))
    .filter(({ d }) => d <= 200)
    .sort((a, b) => a.d - b.d);
  return near.length ? `Track near ${near[0].p.tags.name}` : 'Unnamed track';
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
  };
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
    const point = o.lat && o.lon ? { lat: Number(o.lat), lon: Number(o.lon) } : points[o.Prop_ID];
    if (!point) throw new Error(`Add coordinates for ${o.Prop_ID} (${o.Name}) to official-points.yml`);
    const miles = parseFloat(o.Size ?? '');
    const indoor = o.RunningTracks_Type === 'Indoor';
    const size = Number.isNaN(miles) ? 'unknown' : miles >= 0.2 ? 'full' : 'small';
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
      used.add(match.id);
    } else {
      const id = `parks-${slug(decode(o.Name))}`;
      result.push({ id, lat: round(point.lat), lon: round(point.lon), ...facts } as Track);
      used.add(id);
    }
  }
  return result;
}
