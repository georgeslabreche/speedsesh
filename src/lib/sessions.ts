import { DAYS, type Group } from './schema';

export type Occurrence = { date: string; group: Group; session: Group['sessions'][number] };

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

export type Moment = { date: string; time: string };

/** Current date and 24-hour time in the city, so that a visitor abroad sees the correct day. */
export function nowIn(timezone: string, now = new Date()): Moment {
  return {
    date: new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now),
    time: new Intl.DateTimeFormat('en-GB', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now),
  };
}

function isOn({ season, starts, weeks }: Group['sessions'][number], date: string): boolean {
  if (starts && date < starts) return false;
  if (weeks && !weeks.includes(Math.ceil(Number(date.slice(8)) / 7))) return false;
  if (!season) return true;
  const day = date.slice(5);
  return season.from <= season.to ? day >= season.from && day <= season.to : day >= season.from || day <= season.to;
}

/** Each session between two dates, both included, in time order. The range is limited to 31 days. A session before `now` is left out. */
export function occurrences(groups: Group[], from: string, to: string, now?: Moment): Occurrence[] {
  const result: Occurrence[] = [];
  for (let date = from, n = 0; date <= to && n < 31; date = addDays(date, 1), n++) {
    const day = DAYS[toDate(date).getUTCDay()];
    for (const group of groups) {
      for (const session of group.sessions) if (session.day === day && isOn(session, date)) result.push({ date, group, session });
    }
  }
  return result
    .filter((o) => !now || o.date + o.session.time >= now.date + now.time)
    .sort((a, b) => (a.date + a.session.time).localeCompare(b.date + b.session.time));
}

/** Days from today to the same day next week. A session that is over today is then in the list again. */
export const WEEK = 7;

/** The next session of each club that has no session between two dates, in time order. */
export function laterSessions(groups: Group[], from: string, to: string, now?: Moment): Occurrence[] {
  return groups
    .filter((group) => !occurrences([group], from, to, now).length)
    .flatMap((group) => {
      for (let n = 1; n <= 366; n += 31) {
        const [next] = occurrences([group], addDays(to, n), addDays(to, n + 30), now);
        if (next) return [next];
      }
      return [];
    })
    .sort((a, b) => (a.date + a.session.time).localeCompare(b.date + b.session.time));
}

/** Time with AM or PM. The data files use 24-hour times. */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Months and days of a season, for example "May 1 to September 30". */
export function formatSeason({ from, to }: { from: string; to: string }): string {
  const day = (monthDay: string) => toDate(`2024-${monthDay}`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  return `${day(from)} to ${day(to)}`;
}

export function formatDate(iso: string): string {
  return toDate(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
