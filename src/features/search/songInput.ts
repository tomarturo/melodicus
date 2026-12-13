import { videoIdFromUrl } from '../../lib/youtubeUrl';

/** What someone typed in the song search bar: a song to search for, or a YouTube link to open. */
export type SongInput =
  | { kind: 'empty' }
  | { kind: 'search'; query: string }
  | { kind: 'video'; videoId: string }
  | { kind: 'badLink' };

// Anything that starts like a web address, or names YouTube's hosts, is
// meant as a link, not a search.
const LOOKS_LIKE_LINK = /^(https?:\/\/|www\.)|(^|[./])(youtube\.com|youtu\.be)\//i;

export function readSongInput(text: string): SongInput {
  const trimmed = text.trim();
  if (!trimmed) return { kind: 'empty' };
  if (!LOOKS_LIKE_LINK.test(trimmed)) return { kind: 'search', query: trimmed };
  // A link without its scheme (youtu.be/…) still opens.
  const videoId = videoIdFromUrl(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  return videoId ? { kind: 'video', videoId } : { kind: 'badLink' };
}
