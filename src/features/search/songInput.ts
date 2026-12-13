import { linksIn, readLink, type BadLinkReason } from '../../lib/youtubeUrl';

/** What someone typed in a song search: a song to search for, a YouTube video to open, or a link we can't open. */
export type SongInput =
  | { kind: 'empty' }
  | { kind: 'search'; query: string }
  | { kind: 'video'; videoId: string }
  | { kind: 'badLink'; reason: BadLinkReason };

/**
 * Text with a link in it is never a search, so a mistyped or wrong link
 * doesn't spend YouTube search quota. A YouTube video anywhere in it, as in
 * pasted share text, opens; otherwise the first link says what's wrong.
 */
export function readSongInput(text: string): SongInput {
  const trimmed = text.trim();
  if (!trimmed) return { kind: 'empty' };
  const links = linksIn(trimmed);
  if (links.length === 0) return { kind: 'search', query: trimmed };
  const readings = links.map(readLink);
  const video = readings.find((reading) => reading.kind === 'video');
  if (video) return video;
  const first = readings[0]!;
  return { kind: 'badLink', reason: first.kind === 'bad' ? first.reason : 'notYouTube' };
}

/** What to say about each input that can't go anywhere. */
export const SONG_INPUT_ERRORS = {
  empty: 'Enter a song title & artist, or paste a YouTube link.',
  notYouTube: 'Only YouTube links work here.',
  noVideo: 'That YouTube link isn’t to a video. Open the video, then copy its link.',
  cutOff: 'That link looks cut off. Copy it again from YouTube.',
} as const;

export type SongInputError = keyof typeof SONG_INPUT_ERRORS;

/** The error for an input, or null when it can go somewhere. */
export function songInputError(input: SongInput): SongInputError | null {
  if (input.kind === 'empty') return 'empty';
  if (input.kind === 'badLink') return input.reason;
  return null;
}
