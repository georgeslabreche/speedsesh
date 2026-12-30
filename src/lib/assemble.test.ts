import { describe, expect, it } from 'vitest';
import { assembleTracks, requireNear } from './assemble';
import type { Group, SiteTrack } from './schema';

const track = (id: string): SiteTrack => ({
  id, name: 'Old name', lat: 40, lon: -73, size: 'full', setting: 'outdoor', access: 'unknown', source: 'https://example.com',
});
const group = (trackId: string): Group => ({
  id: 'club', name: 'Club', website: 'https://example.com', visitors: 'unknown', source: 'https://example.com',
  lastChecked: '2026-12-30', sessions: [{ day: 'monday', time: '19:00', tracks: [trackId], workout: 'Intervals' }],
});

describe('assembleTracks', () => {
  it('applies a correction and keeps the other values', () => {
    const [t] = assembleTracks([track('a')], [], { a: { name: 'New name' } }, [group('a')]);
    expect(t).toMatchObject({ name: 'New name', access: 'unknown' });
  });
  it('fails on a duplicate track', () => {
    expect(() => assembleTracks([track('a')], [track('a')], {}, [])).toThrow('Duplicate track id: a');
  });
  it('fails when a group uses an unknown track', () => {
    expect(() => assembleTracks([track('a')], [], {}, [group('b')])).toThrow('unknown track: b');
  });
  it('fails when a correction has no track', () => {
    expect(() => assembleTracks([track('a')], [], { b: {} }, [])).toThrow('unknown track: b');
  });
});

describe('requireNear', () => {
  const center = { lat: 40, lon: -73 };
  it('accepts a point in the city and rejects a wrong coordinate', () => {
    expect(() => requireNear(center, 20, [{ id: 'a', lat: 40.1, lon: -73 }])).not.toThrow();
    expect(() => requireNear(center, 20, [{ id: 'a', lat: 40, lon: 73 }])).toThrow('a is too far');
  });
});
