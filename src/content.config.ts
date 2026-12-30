import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { citySchema, correctionsSchema, facilitiesSchema, groupsSchema, tracksSchema } from './lib/schema';

const load = (file: string) =>
  glob({ base: './data', pattern: `*/${file}`, generateId: ({ entry }) => entry.split('/')[0] });

export const collections = {
  cities: defineCollection({ loader: load('city.yml'), schema: citySchema }),
  groups: defineCollection({ loader: load('groups.yml'), schema: groupsSchema }),
  facilities: defineCollection({ loader: load('facilities.yml'), schema: facilitiesSchema }),
  corrections: defineCollection({ loader: load('corrections.yml'), schema: correctionsSchema }),
  tracks: defineCollection({ loader: load('tracks.json'), schema: tracksSchema }),
};
