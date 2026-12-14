import { describe, expect, it } from 'vitest';
import { songFacts } from './SongDetails';

describe('songFacts', () => {
  const title = 'Steely Dan - Kid Charlemagne';

  it('lists the channel, the length and the loops', () => {
    expect(songFacts({ title, channel: 'Rhino', duration: 278, loopCount: 3 })).toBe('Rhino · 4:38 · 3 loops');
  });

  it('leaves out a channel that is just the artist, or their Topic channel', () => {
    expect(songFacts({ title, channel: 'Steely Dan', duration: 278, loopCount: 1 })).toBe('4:38 · 1 loop');
    expect(songFacts({ title, channel: 'Steely Dan - Topic', duration: 278, loopCount: 1 })).toBe('4:38 · 1 loop');
  });

  it('leaves out a length that is not known yet', () => {
    expect(songFacts({ title, channel: null, duration: 0, loopCount: 0 })).toBe('0 loops');
  });
});
