import { describe, expect, it } from 'vitest';
import { readSongInput } from './songInput';

const video = { kind: 'video', videoId: 'dQw4w9WgXcQ' };

describe('readSongInput', () => {
  it('is empty when there is nothing but spaces', () => {
    expect(readSongInput('   ')).toEqual({ kind: 'empty' });
  });

  it('searches for anything without a link in it', () => {
    for (const text of ['Little Wing hendrix', 'AC/DC #1', 'Mr. Brightside', 'St. Vincent', 'st.vincent', 'R.E.M. losing my religion', 'Vol.2 intro']) {
      expect(readSongInput(` ${text} `), text).toEqual({ kind: 'search', query: text });
    }
  });

  it('opens every kind of YouTube video link, with or without https://', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42',
      'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'youtu.be/dQw4w9WgXcQ',
      'www.youtube.com/shorts/dQw4w9WgXcQ',
      'youtube.com/live/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ',
    ]) {
      expect(readSongInput(link), link).toEqual(video);
    }
  });

  it('finds the video in pasted share text', () => {
    expect(readSongInput('Check this out! https://youtu.be/dQw4w9WgXcQ.')).toEqual(video);
    expect(readSongInput('(https://www.youtube.com/watch?v=dQw4w9WgXcQ)')).toEqual(video);
  });

  it('never searches for a link that isn’t YouTube, even without https://', () => {
    for (const link of ['https://vimeo.com/123', 'vimeo.com/123', 'www.spotify.com', 'spotify.com/track/abc', 'ftp://youtube.com/watch?v=dQw4w9WgXcQ', 'see open.spotify.com/track/1']) {
      expect(readSongInput(link), link).toEqual({ kind: 'badLink', reason: 'notYouTube' });
    }
  });

  it('says when a YouTube link isn’t to a video', () => {
    for (const link of ['youtube.com', 'https://www.youtube.com/', 'https://www.youtube.com/@steelydan', 'https://www.youtube.com/playlist?list=PL1', 'https://www.youtube.com/watch', 'https://youtu.be/']) {
      expect(readSongInput(link), link).toEqual({ kind: 'badLink', reason: 'noVideo' });
    }
  });

  it('says when a link looks cut off', () => {
    for (const link of ['https://youtu.be/dQw4w9', 'https://www.youtube.com/watch?v=dQw4w9WgXc', 'youtube.com/watch?v=', 'https://www.youtube.com/shorts/abc']) {
      const reading = readSongInput(link);
      expect(reading.kind, link).toBe('badLink');
    }
    expect(readSongInput('https://youtu.be/dQw4w9')).toEqual({ kind: 'badLink', reason: 'cutOff' });
    expect(readSongInput('https://www.youtube.com/watch?v=dQw4w9WgXc')).toEqual({ kind: 'badLink', reason: 'cutOff' });
  });
});
