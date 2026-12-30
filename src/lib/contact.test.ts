import { expect, it } from 'vitest';
import { correctionLink } from './contact';

it('encodes the subject and body so that an email app can read them', () => {
  const link = correctionLink('Smith & Sons Club', ['Track id: osm-1']);
  expect(link).toContain('subject=Correction%3A%20Smith%20%26%20Sons%20Club');
  expect(link).toContain('body=Track%20id%3A%20osm-1%0A');
  expect(link).not.toContain('+');
});
