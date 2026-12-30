import { DAYS, type Group } from './schema';

export type Occurrence = { date: string; group: Group; session: Group['sessions'][number] };

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** Current date in the time zone of the city, so that a visitor abroad sees the correct day. */
export function todayIn(timezone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(now);
}

/** Each session between two dates, both included, in time order. The range is limited to 31 days. */
export function occurrences(groups: Group[], from: string, to: string): Occurrence[] {
  const result: Occurrence[] = [];
  for (let date = from, n = 0; date <= to && n < 31; date = addDays(date, 1), n++) {
    const day = DAYS[toDate(date).getUTCDay()];
    for (const group of groups) {
      for (const session of group.sessions) if (session.day === day) result.push({ date, group, session });
    }
  }
  return result.sort((a, b) => (a.date + a.session.time).localeCompare(b.date + b.session.time));
}

export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatDate(iso: string): string {
  return toDate(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}
