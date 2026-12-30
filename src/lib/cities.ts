import { getCollection, getEntry } from 'astro:content';
import { assembleTracks } from './assemble';

/** Cities that do not have data yet. */
export const PLANNED = [
  'Boston', 'Chicago', 'Washington DC', 'Philadelphia', 'Atlanta', 'Raleigh', 'Chattanooga', 'Austin', 'Houston',
  'Minneapolis', 'Denver', 'Boulder', 'Flagstaff', 'San Diego', 'Los Angeles', 'San Francisco', 'Portland', 'Eugene', 'Seattle',
];

export async function loadCity(id: string) {
  const [city, groups, facilities, corrections, tracks] = await Promise.all([
    getEntry('cities', id), getEntry('groups', id), getEntry('facilities', id), getEntry('corrections', id), getEntry('tracks', id),
  ]);
  if (!city || !groups || !tracks) throw new Error(`The data for ${id} is not complete`);
  return {
    id,
    city: city.data,
    groups: groups.data.groups,
    tracks: assembleTracks(
      tracks.data.tracks, facilities?.data.facilities ?? [], corrections?.data.corrections ?? {}, groups.data.groups,
    ),
  };
}

export async function loadCities() {
  const cities = await getCollection('cities');
  return Promise.all(cities.map((c) => loadCity(c.id)));
}
