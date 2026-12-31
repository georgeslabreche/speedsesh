import { describe, expect, it } from 'vitest';
import { breadcrumbs, cityDescription, clip, jsonLd } from './seo';

describe('jsonLd', () => {
  it('cannot close the script element', () => {
    const text = jsonLd({ name: '</script><b>' });
    expect(text).not.toContain('<');
    expect(JSON.parse(text)['@graph'][0].name).toBe('</script><b>');
  });
});

describe('breadcrumbs', () => {
  it('numbers the pages from the home page and gives full addresses', () => {
    const { itemListElement: items } = breadcrumbs('https://example.org/', [['Home', '/'], ['Paris', '/paris/']]);
    expect(items.map((i) => [i.position, i.name, i.item])).toEqual([[1, 'Home', 'https://example.org/'], [2, 'Paris', 'https://example.org/paris/']]);
  });
});

describe('clip', () => {
  it('keeps short text and cuts long text at a word', () => {
    expect(clip('one two', 20)).toBe('one two');
    expect(clip('one two three four', 12)).toBe('one two…');
  });
});

describe('cityDescription', () => {
  it('names the clubs, or says that visitors can run alone when there is no club', () => {
    expect(cityDescription('Paris', ['A', 'B'], 12)).toContain('A, B');
    expect(cityDescription('Cairo', [], 3)).toContain('3 running tracks');
    expect(cityDescription('Cairo', [], 3)).not.toContain('club');
  });
});
