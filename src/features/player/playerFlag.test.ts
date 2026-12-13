import { describe, expect, it } from 'vitest';
import { choosePlayer } from './playerFlag';

const memory = () => {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

describe('choosePlayer', () => {
  it('shows the old player by default', () => {
    expect(choosePlayer('', memory())).toBe('old');
  });

  it('turns the new player on with ?player=next, and remembers it', () => {
    const storage = memory();
    expect(choosePlayer('?player=next', storage)).toBe('next');
    expect(choosePlayer('', storage)).toBe('next');
  });

  it('turns it back off with ?player=old', () => {
    const storage = memory();
    choosePlayer('?player=next', storage);
    expect(choosePlayer('?player=old', storage)).toBe('old');
    expect(choosePlayer('', storage)).toBe('old');
  });

  it('still works for the visit when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(choosePlayer('?player=next', blocked)).toBe('next');
    expect(choosePlayer('', null)).toBe('old');
  });
});
