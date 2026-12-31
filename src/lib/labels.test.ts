import { describe, expect, it } from 'vitest';
import { initials } from './labels';

describe('initials', () => {
  it('ignores the text in parentheses', () => {
    expect(initials('Atomi Club (アトミクラブ)')).toBe('AC');
  });
  it('ignores punctuation at the start of a word', () => {
    expect(initials("Runner's Edge & “Fast” Friends")).toBe('REFF');
  });
});
