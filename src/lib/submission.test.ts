import { expect, it } from 'vitest';
import { issueUrl } from './submission';

it('encodes the values and leaves out empty ones', () => {
  const url = new URL(issueUrl('Add: A & B', [['Club', 'A & B'], ['Day', ' ']]));
  expect(url.searchParams.get('title')).toBe('Add: A & B');
  expect(url.searchParams.get('body')).toBe('**Club**\nA & B');
});
