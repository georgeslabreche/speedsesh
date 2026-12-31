export const VISITORS = { welcome: 'Visitors welcome', members: 'Members only', unknown: 'Ask if visitors can join' };
export const ACCESS = { public: 'Public', private: 'Private', unknown: 'Access not confirmed' };
export const SETTING = { outdoor: 'Outdoor', indoor: 'Indoor', unknown: 'Indoor or outdoor not confirmed' };
export const SIZE = { full: 'Full size', small: 'Small', unknown: 'Size not confirmed' };

export const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** Text for a club without a logo. */
export const initials = (name: string) => name.replace(/\(.*?\)/g, '').split(' ').map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? '').join('').slice(0, 4);
export const costText = (cost?: string) => (cost ? `Cost: ${cost}.`.replace('..', '.') : 'Cost: not stated by the club.');
export const directionsUrl = (p: { lat: number; lon: number }) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
export const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
