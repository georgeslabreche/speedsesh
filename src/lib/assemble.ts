import { distanceMeters, type Point } from './geo';
import type { Group, SiteTrack } from './schema';

function requireUnique(kind: string, ids: string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`Duplicate ${kind} id: ${id}`);
    seen.add(id);
  }
}

/** Combines the data files of one city. Fails when an id is duplicated or points to nothing. */
export function assembleTracks(
  imported: SiteTrack[],
  facilities: SiteTrack[],
  corrections: Record<string, Partial<SiteTrack>>,
  groups: Group[],
): SiteTrack[] {
  const tracks = [...imported, ...facilities];
  requireUnique('track', tracks.map((t) => t.id));
  requireUnique('group', groups.map((g) => g.id));
  const known = new Set(tracks.map((t) => t.id));
  for (const id of Object.keys(corrections)) {
    if (!known.has(id)) throw new Error(`Correction for an unknown track: ${id}`);
  }
  for (const g of groups) {
    for (const id of g.sessions.flatMap((s) => s.tracks)) {
      if (!known.has(id)) throw new Error(`${g.id} uses an unknown track: ${id}`);
    }
  }
  return tracks.map((t) => ({ ...t, ...corrections[t.id] }));
}

/** Fails when a point is far from the city, which usually means that a coordinate is wrong. */
export function requireNear(center: Point, radiusKm: number, points: (Point & { id: string })[]) {
  for (const p of points) {
    if (distanceMeters(center, p) > radiusKm * 1000) throw new Error(`${p.id} is too far from the city`);
  }
}
