import { describe, expect, it } from 'vitest';
import { addToName } from './NameLoopSheet';

describe('addToName', () => {
  it('starts a name capitalized and adds later words in lowercase', () => {
    expect(addToName(addToName('', 'Verse'), 'Riff')).toBe('Verse riff');
  });

  it('keeps numbers and section letters as they are', () => {
    expect(['A', '2'].reduce(addToName, 'Solo')).toBe('Solo A 2');
  });

  it('adds to a typed name with a single space', () => {
    expect(addToName('Last ', 'Chorus')).toBe('Last chorus');
  });
});
