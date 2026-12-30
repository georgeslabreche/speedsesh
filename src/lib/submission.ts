export const REPOSITORY = 'https://github.com/georgeslabreche/track-finder';

/** Address of a new GitHub issue that contains the form values. Empty values are left out. */
export function issueUrl(title: string, fields: [label: string, value: string][]): string {
  const body = fields
    .filter(([, value]) => value.trim())
    .map(([label, value]) => `**${label}**\n${value.trim()}`)
    .join('\n\n');
  return `${REPOSITORY}/issues/new?${new URLSearchParams({ title, body })}`;
}
