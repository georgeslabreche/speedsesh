import { expect, it } from 'vitest';
import { contactLink } from './contact';

it('keeps special characters in the fields of the contact link', () => {
  const link = contactLink('/site', 'correction', { city: 'paris', name: 'Smith & Sons Club', id: 'osm-1' });
  const { pathname, searchParams } = new URL(link, 'https://example.org');
  expect(pathname).toBe('/site/contact/');
  expect(Object.fromEntries(searchParams)).toEqual({ request: 'correction', city: 'paris', name: 'Smith & Sons Club', id: 'osm-1' });
});
