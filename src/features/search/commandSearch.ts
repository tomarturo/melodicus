import { readSongInput, type SongInputError } from './songInput';
import type { SavedSong } from '../sections/types';

export type CommandAction =
  | { kind: 'open-video'; videoId: string }
  | { kind: 'open-song'; song: SavedSong }
  | { kind: 'search-youtube'; query: string }
  // A link that can't open: said, and never searched for.
  | { kind: 'bad-link'; error: SongInputError };

const normalize = (text: string) => text.toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * What the search dialog offers for the text typed so far: a pasted YouTube
 * link opens that video; otherwise a YouTube search first, so typing a title
 * and pressing Enter searches, then saved songs whose titles match. Only the
 * YouTube search uses API quota, and only when chosen.
 */
export function commandActions(input: string, songs: SavedSong[], maxSongs = 6): CommandAction[] {
  const query = input.trim();
  const reading = readSongInput(query);
  if (reading.kind === 'video') return [{ kind: 'open-video', videoId: reading.videoId }];
  if (reading.kind === 'badLink') return [{ kind: 'bad-link', error: reading.reason }];

  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = songs.filter((song) => {
    const title = normalize(song.title || '');
    return terms.every((term) => title.includes(term));
  });
  const songActions: CommandAction[] = matches.slice(0, maxSongs).map((song) => ({ kind: 'open-song', song }));
  return query ? [{ kind: 'search-youtube', query }, ...songActions] : songActions;
}

/** Where an action leads, or null for one that goes nowhere. */
export function actionPath(action: CommandAction): string | null {
  switch (action.kind) {
    case 'open-video':
      return `/video/${action.videoId}`;
    case 'open-song':
      return `/video/${action.song.videoId}`;
    case 'search-youtube':
      return `/search/${encodeURIComponent(action.query)}`;
    case 'bad-link':
      return null;
  }
}
