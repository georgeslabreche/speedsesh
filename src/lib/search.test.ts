import { describe, expect, it } from 'vitest';
import { searchCities } from './search';

const cities = [
  { id: 'new-york', name: 'New York City', areas: ['Brooklyn', 'Astoria'] },
  { id: 'new-orleans', name: 'New Orleans', areas: ['French Quarter'] },
  { id: 'montreal', name: 'Montréal', areas: ['Le Plateau'] },
  { id: 'boston', name: 'Boston', areas: ['Brookline'] },
  { id: 'london', name: 'London', areas: ['Borough'] },
];
const find = (text: string) => searchCities(cities, text);

describe('searchCities', () => {
  it('returns all cities when the text is empty', () => {
    expect(find('  ')).toEqual(cities.map((c) => c.id));
  });
  it('matches the start of any word in the name', () => {
    expect(find('new')).toEqual(['new-york', 'new-orleans']);
    expect(find('york')).toEqual(['new-york']);
    expect(find('new yo')).toEqual(['new-york']);
    expect(find('ork')).toEqual([]);
  });
  it('ignores accents, capitals and hyphens', () => {
    expect(find('MONTRE')).toEqual(['montreal']);
    expect(find('montré')).toEqual(['montreal']);
    expect(find('new-york')).toEqual(['new-york']);
  });
  it('finds a city by its initials', () => {
    expect(find('nyc')).toEqual(['new-york']);
  });
  it('uses neighborhoods only when no city name matches', () => {
    expect(find('brook')).toEqual(['new-york', 'boston']);
    expect(find('bo')).toEqual(['boston']);
  });
});
