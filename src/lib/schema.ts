import { z } from 'astro/zod';

export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

const url = z.string().regex(/^https?:\/\//, 'Use a full http or https address');
const place = { lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) };

export const trackSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  ...place,
  size: z.enum(['full', 'small', 'unknown']),
  setting: z.enum(['outdoor', 'indoor', 'unknown']),
  access: z.enum(['public', 'private', 'unknown']),
  length: z.string().optional(),
  surface: z.string().optional(),
  lanes: z.number().optional(),
  lit: z.boolean().optional(),
  address: z.string().optional(),
  website: url.optional(),
  accessNote: z.string().optional(),
  school: z.boolean().optional(),
  notice: z.string().optional(),
  source: url,
});

const monthDay = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Use a month and a day, for example "05-01"');

const sessionSchema = z.strictObject({
  day: z.enum(DAYS),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time, for example "18:30"'),
  tracks: z.array(z.string()).min(1),
  workout: z.string(),
  /** Months of the year with sessions. The season can continue into the next year. */
  season: z.strictObject({ from: monthDay, to: monthDay }).optional(),
  /** Weeks of the month with sessions, for example [2, 4] for the second and fourth Monday. */
  weeks: z.array(z.number().int().min(1).max(5)).min(1).optional(),
  /** First date after a break. */
  starts: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date in quotation marks, for example "2027-01-05"').optional(),
  note: z.string().optional(),
});

export const groupSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  website: url,
  logo: z.strictObject({ file: z.string(), source: url, background: z.string().optional() }).optional(),
  social: z.strictObject({
    instagram: z.string().regex(/^https:\/\/www\.instagram\.com\/[A-Za-z0-9_.]+\/$/).optional(),
    facebook: z.string().regex(/^https:\/\/www\.facebook\.com\/[A-Za-z0-9_.\/-]+$/).optional(),
    x: z.string().regex(/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}$/).optional(),
    strava: z.string().regex(/^https:\/\/www\.strava\.com\/clubs\/[A-Za-z0-9_-]+$/).optional(),
  }).optional(),
  visitors: z.enum(['welcome', 'members', 'unknown']),
  visitorNote: z.string().optional(),
  cost: z.string().optional(),
  source: url,
  lastChecked: z.coerce.date().transform((d) => d.toISOString().slice(0, 10)),
  sessions: z.array(sessionSchema).min(1),
});

export const REGIONS = ['United States', 'Canada and Mexico', 'Europe', 'South America', 'Africa', 'Asia', 'Oceania'] as const;

export const citySchema = z.strictObject({
  name: z.string(),
  region: z.enum(REGIONS),
  timezone: z.string(),
  center: z.strictObject(place),
  radiusKm: z.number().positive(),
  zoom: z.number(),
  /** The track list starts with the public tracks only. */
  publicFirst: z.boolean().optional(),
  /** The city has only the tracks that its clubs use. The import did not run yet. */
  partial: z.boolean().optional(),
  areas: z.array(z.strictObject({ id: z.string(), name: z.string(), ...place })),
});
export const groupsSchema = z.strictObject({ groups: z.array(groupSchema) });
export const facilitiesSchema = z.strictObject({ facilities: z.array(trackSchema) });
export const tracksSchema = z.strictObject({ tracks: z.array(trackSchema) });
export const correctionsSchema = z.strictObject({
  corrections: z.record(z.string(), trackSchema.omit({ id: true }).partial()),
});

export type SiteTrack = z.infer<typeof trackSchema>;
export type Group = z.infer<typeof groupSchema>;
export type City = z.infer<typeof citySchema>;
