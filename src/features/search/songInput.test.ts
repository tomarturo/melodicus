import { describe, expect, it } from 'vitest';
import { readSongInput } from './songInput';

describe('readSongInput', () => {
  it('is empty when there is nothing but spaces', () => {
    expect(readSongInput('   ')).toEqual({ kind: 'empty' });
  });

  it('searches for anything that is not a link', () => {
    expect(readSongInput('  Little Wing hendrix ')).toEqual({ kind: 'search', query: 'Little Wing hendrix' });
    expect(readSongInput('AC/DC #1')).toEqual({ kind: 'search', query: 'AC/DC #1' });
  });

  it('opens a YouTube link, with or without its https://', () => {
    expect(readSongInput('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toEqual({ kind: 'video', videoId: 'dQw4w9WgXcQ' });
    expect(readSongInput('https://youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'video', videoId: 'dQw4w9WgXcQ' });
    expect(readSongInput('youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'video', videoId: 'dQw4w9WgXcQ' });
    expect(readSongInput('www.youtube.com/shorts/dQw4w9WgXcQ')).toEqual({ kind: 'video', videoId: 'dQw4w9WgXcQ' });
  });

  it('says a link it cannot open is a bad link, not a search', () => {
    expect(readSongInput('https://www.youtube.com/@steelydan')).toEqual({ kind: 'badLink' });
    expect(readSongInput('https://vimeo.com/123')).toEqual({ kind: 'badLink' });
  });
});
