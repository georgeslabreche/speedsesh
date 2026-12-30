import { getCollection, getEntry } from 'astro:content';
import { assembleTracks, requireNear } from './assemble';

export async function loadCity(id: string) {
  const [city, groups, facilities, corrections, tracks] = await Promise.all([
    getEntry('cities', id), getEntry('groups', id), getEntry('facilities', id), getEntry('corrections', id), getEntry('tracks', id),
  ]);
  if (!city || !groups || !tracks) throw new Error(`The data for ${id} is not complete`);
  const all = assembleTracks(
    tracks.data.tracks, facilities?.data.facilities ?? [], corrections?.data.corrections ?? {}, groups.data.groups,
  );
  requireNear(city.data.center, city.data.radiusKm * 1.5, [...city.data.areas, ...all]);
  return { id, city: city.data, groups: groups.data.groups, tracks: all };
}

export async function loadCities() {
  const cities = await getCollection('cities');
  const loaded = await Promise.all(cities.map((c) => loadCity(c.id)));
  return loaded.sort((a, b) => a.city.name.localeCompare(b.city.name));
}
