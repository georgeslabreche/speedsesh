import { describe, expect, it } from 'vitest';
import { WEEK, addDays, laterSessions, occurrences } from './sessions';
import type { Group } from './schema';

const group = (session: object) => [{ id: 'a', name: 'A', sessions: [{ day: 'tuesday', time: '18:00', tracks: ['t'], workout: 'w', ...session }] }] as unknown as Group[];
const dates = (session: object, from: string, to: string) => occurrences(group(session), from, to).map((o) => o.date);

describe('occurrences with a season', () => {
  it('leaves out a session that is not in season', () => {
    expect(dates({ season: { from: '05-01', to: '09-30' } }, '2027-01-01', '2027-01-31')).toEqual([]);
    expect(dates({ season: { from: '05-01', to: '09-30' } }, '2027-04-26', '2027-05-05')).toEqual(['2027-05-04']);
  });
  it('accepts a season that continues into the next year', () => {
    const season = { from: '11-01', to: '04-15' };
    expect(dates({ season }, '2027-01-01', '2027-01-08')).toEqual(['2027-01-05']);
    expect(dates({ season }, '2027-07-01', '2027-07-30')).toEqual([]);
  });
  it('leaves out a session before its start date', () => {
    expect(dates({ starts: '2027-01-12' }, '2027-01-01', '2027-01-15')).toEqual(['2027-01-12']);
  });
});

describe('each club is in the list at least once', () => {
  const now = { date: '2027-01-05', time: '19:00' };
  const later = (session: object) => laterSessions(group(session), now.date, addDays(now.date, WEEK), now).map((o) => o.date);

  it('shows a session of next week when the session of today is over', () => {
    expect(occurrences(group({}), now.date, addDays(now.date, WEEK), now).map((o) => o.date)).toEqual(['2027-01-12']);
    expect(later({})).toEqual([]);
  });
  it('gives the next session of a club that is not in season or did not start', () => {
    expect(later({ season: { from: '05-01', to: '09-30' } })).toEqual(['2027-05-04']);
    expect(later({ starts: '2027-02-01' })).toEqual(['2027-02-02']);
  });
});
