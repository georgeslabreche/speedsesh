import { describe, expect, it } from 'vitest';
import { distanceMeters } from './geo';
import { fromOsm, isLongEnough, isRunningTrack, mergeFacilities, mergeOfficial, nameFor, removeNested, type OsmElement } from './tracks';

const shape = (id: number, lat: number, lon: number, half: number, tags = {}): OsmElement => ({
  type: 'way',
  id,
  bounds: { minlat: lat - half, minlon: lon - half, maxlat: lat + half, maxlon: lon + half },
  tags: { leisure: 'track', ...tags },
});
const place = (name: string, lat: number, lon: number, half: number): OsmElement => ({
  ...shape(900, lat, lon, half),
  tags: { name },
});
const official = (over = {}) => ({
  Prop_ID: 'B1', Name: 'McCarren Park', Size: '0.25 miles', RunningTracks_Type: 'Rubber',
  Location: 'Lorimer Street', lat: '40.72', lon: '-73.95', ...over,
});

describe('distanceMeters', () => {
  it('measures one degree of latitude', () => {
    expect(distanceMeters({ lat: 40, lon: -73 }, { lat: 41, lon: -73 })).toBeCloseTo(111195, -1);
  });
});

describe('isRunningTrack', () => {
  it('keeps small tracks but drops event areas and map noise', () => {
    expect(isRunningTrack(shape(1, 40, -73, 0.0002))).toBe(true);
    expect(isRunningTrack(shape(2, 40, -73, 0.0002, { athletics: 'long_jump' }))).toBe(false);
    expect(isRunningTrack(shape(3, 40, -73, 0.00001))).toBe(false);
  });
});

describe('isRunningTrack by sport', () => {
  it('keeps a track with no sport tag and drops tracks for other sports', () => {
    expect(isRunningTrack(shape(1, 40, -73, 0.001))).toBe(true);
    expect(isRunningTrack(shape(2, 40, -73, 0.001, { sport: 'cycling' }))).toBe(false);
    expect(isRunningTrack(shape(3, 40, -73, 0.001, { sport: 'soccer;running' }))).toBe(true);
  });
});

describe('isRunningTrack by length', () => {
  it('drops a long path that is tagged as a track', () => {
    expect(isRunningTrack(shape(1, 40, -73, 0.005))).toBe(false);
  });
});

describe('isLongEnough', () => {
  const track = (half: number, over = {}) => ({ ...fromOsm(shape(1, 40, -73, half), []), ...over });
  it('drops a playground loop and keeps a 200-meter track', () => {
    expect(isLongEnough(track(0.0002))).toBe(false);
    expect(isLongEnough(track(0.0005))).toBe(true);
  });
  it('uses the stated length when there is one', () => {
    expect(isLongEnough(track(0.0005, { length: '0.09 miles' }))).toBe(false);
    expect(isLongEnough(track(0.0002, { length: '0.125 miles' }))).toBe(true);
  });
  it('drops a small track in a playground but keeps a full-size one', () => {
    expect(isLongEnough(track(0.0005, { name: 'Bill Brown Playground' }))).toBe(false);
    expect(isLongEnough(track(0.001, { name: 'Williamsbridge Playground' }))).toBe(true);
  });
  it('keeps a small track at a private facility', () => {
    expect(isLongEnough(track(0.0002, { access: 'private' }))).toBe(true);
  });
  it('keeps a small indoor track', () => {
    expect(isLongEnough(track(0.0002, { setting: 'indoor', length: '0.03 miles' }))).toBe(true);
  });
});

describe('removeNested', () => {
  it('keeps the outer shape and separate shapes', () => {
    const kept = removeNested([shape(1, 40, -73, 0.0002), shape(2, 40, -73, 0.001), shape(3, 41, -73, 0.0002)]);
    expect(kept.map((e) => e.id).sort()).toEqual([2, 3]);
  });
});

describe('nameFor', () => {
  it('prefers the smallest place around the track', () => {
    const places = [place('Big Park', 40, -73, 0.01), place('School', 40, -73, 0.002)];
    expect(nameFor(shape(1, 40, -73, 0.0005), places)).toBe('School');
  });
  it('does not use a very large park, because its bounds include the streets around it', () => {
    expect(nameFor(shape(1, 40.01, -73, 0.0005), [place('Central Park', 40, -73, 0.02)])).toBe('Unnamed track');
  });
  it('says when the place is only near', () => {
    expect(nameFor(shape(1, 40, -73, 0.0002), [place('School', 40.001, -73, 0.0003)])).toBe('Track near School');
  });
});

describe('fromOsm', () => {
  it('does not claim public access without a tag', () => {
    expect(fromOsm(shape(1, 40, -73, 0.001), []).access).toBe('unknown');
    expect(fromOsm(shape(1, 40, -73, 0.001, { access: 'private' }), []).access).toBe('private');
  });
});

describe('mergeOfficial', () => {
  it('puts official facts on the matching shape', () => {
    const osm = fromOsm(shape(7, 40.72, -73.95, 0.001), []);
    const merged = mergeOfficial([osm], [official()], {}, 'parks');
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: 'osm-way-7', name: 'McCarren Park', access: 'public', length: '0.25 miles' });
  });
  it('adds an indoor track as a separate track', () => {
    const osm = fromOsm(shape(7, 40.72, -73.95, 0.001), []);
    const merged = mergeOfficial([osm], [official({ RunningTracks_Type: 'Indoor', Size: '0.03 miles' })], {}, 'parks');
    expect(merged[1]).toMatchObject({ id: 'parks-mccarren-park', setting: 'indoor', size: 'small' });
    expect(merged[0].access).toBe('unknown');
  });
  it('treats an indoor track of 200 meters as full size', () => {
    const [t] = mergeOfficial([], [official({ RunningTracks_Type: 'Indoor', Size: '.12 miles' })], {}, 'parks');
    expect(t.size).toBe('full');
  });
  it('prefers a corrected point to the directory point', () => {
    const [t] = mergeOfficial([], [official()], { B1: { lat: 41, lon: -74 } }, 'parks');
    expect(t).toMatchObject({ lat: 41, lon: -74 });
  });
  it('fails when an official track has no coordinates', () => {
    expect(() => mergeOfficial([], [official({ lat: null, lon: null })], {}, 'parks')).toThrow('B1');
  });
});

describe('mergeFacilities', () => {
  const square = (lat: number, lon: number, half: number) => ({
    type: 'MultiPolygon' as const,
    coordinates: [[[[lon - half, lat - half], [lon + half, lat - half], [lon + half, lat + half], [lon - half, lat - half]]]],
  });
  const facility = (over = {}) => ({
    gispropnum: 'X1', featurestatus: 'Active', surface_type: 'Asphalt', dimensions: 'Track', multipolygon: square(40, -73, 0.001), ...over,
  });
  const names = { X1: 'Crotona Park' };

  it('confirms public access and uses the park name', () => {
    const osm = fromOsm(shape(7, 40, -73, 0.001), []);
    const merged = mergeFacilities([osm], [facility()], names, 'city');
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ id: 'osm-way-7', name: 'Crotona Park', access: 'public', source: 'city' });
  });
  it('keeps the facts of a track that the directory already confirmed', () => {
    const known = { ...fromOsm(shape(7, 40, -73, 0.001), []), name: 'Icahn Stadium', access: 'public' as const, length: '0.25 miles' };
    expect(mergeFacilities([known], [facility()], names, 'city')).toEqual([known]);
  });
  it('adds each missing track, with separate ids in one park', () => {
    const merged = mergeFacilities([], [facility(), facility({ multipolygon: square(41, -73, 0.0002) })], names, 'city');
    expect(merged.map((t) => [t.id, t.size])).toEqual([['city-x1', 'full'], ['city-x1-2', 'small']]);
  });
  it('ignores a track that is not active', () => {
    expect(mergeFacilities([], [facility({ featurestatus: 'Inactive' })], names, 'city')).toEqual([]);
  });
});
