import { describe, expect, it } from 'vitest';
import type { Group } from './schema';
import { addDays, formatTime, occurrences, todayIn } from './sessions';

const group = (id: string, ...sessions: [Group['sessions'][number]['day'], string][]): Group => ({
  id, name: id, website: 'https://example.com', visitors: 'unknown', source: 'https://example.com', lastChecked: '2026-12-30',
  sessions: sessions.map(([day, time]) => ({ day, time, tracks: ['t'], workout: 'Intervals' })),
});

describe('occurrences', () => {
  it('lists the sessions of the visit in time order', () => {
    const groups = [group('a', ['thursday', '19:30'], ['monday', '19:00']), group('b', ['thursday', '06:45'])];
    const found = occurrences(groups, '2026-12-30', '2027-01-01');
    expect(found.map((o) => [o.date, o.group.id])).toEqual([['2026-12-31', 'b'], ['2026-12-31', 'a']]);
  });
  it('repeats a weekly session and includes both end dates', () => {
    expect(occurrences([group('a', ['monday', '19:00'])], '2027-01-04', '2027-01-11')).toHaveLength(2);
  });
  it('returns nothing when the visit ends before it starts', () => {
    expect(occurrences([group('a', ['monday', '19:00'])], '2027-01-11', '2027-01-04')).toEqual([]);
  });
});

describe('dates', () => {
  it('uses the date in the city', () => {
    expect(todayIn('America/New_York', new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
  });
  it('crosses the end of a year', () => expect(addDays('2026-12-30', 6)).toBe('2027-01-05'));
  it('formats noon and midnight', () => {
    expect([formatTime('12:00'), formatTime('00:05')]).toEqual(['12:00 PM', '12:05 AM']);
  });
});
