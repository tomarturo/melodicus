/**
 * Reading YouTube links: which video a link is to, or why it isn't one. Shared
 * by every place that takes a pasted link, so a link never goes to YouTube's
 * search (which spends API quota) by mistake.
 */

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);
// The paths that carry a video ID: /shorts/ID, /embed/ID, /live/ID, /v/ID.
const ID_PATHS = new Set(['shorts', 'embed', 'live', 'v']);

/** Why a link isn't one we can open. */
export type BadLinkReason = 'notYouTube' | 'noVideo' | 'cutOff';

export type LinkReading = { kind: 'video'; videoId: string } | { kind: 'bad'; reason: BadLinkReason };

/**
 * Whether one word someone typed is meant as a link: it has a scheme, starts
 * with www., is a domain with a path (vimeo.com/123), or is a YouTube host on
 * its own. "AC/DC", "Mr." or "st.vincent" aren't.
 */
export function looksLikeLink(word: string): boolean {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(word) || /^www\./i.test(word)) return true;
  const host = /^((?:[a-z0-9-]+\.)+[a-z]{2,})(?=\/|$)/i.exec(word)?.[1]?.toLowerCase();
  if (!host) return false;
  return word.length > host.length || YOUTUBE_HOSTS.has(host);
}

/** What a link is to. Give it something looksLikeLink accepts. */
export function readLink(link: string): LinkReading {
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(link) ? link : `https://${link}`);
  } catch {
    return { kind: 'bad', reason: 'notYouTube' };
  }
  const host = url.hostname.toLowerCase();
  if (!/^https?:$/.test(url.protocol) || !YOUTUBE_HOSTS.has(host)) return { kind: 'bad', reason: 'notYouTube' };

  const segments = url.pathname.split('/').filter(Boolean);
  let candidate: string | undefined;
  if (host === 'youtu.be') candidate = segments[0];
  else if (url.searchParams.has('v')) candidate = url.searchParams.get('v') ?? '';
  else if (segments.length >= 2 && ID_PATHS.has(segments[0]!)) candidate = segments[1];

  if (candidate === undefined || candidate === '') return { kind: 'bad', reason: 'noVideo' };
  return VIDEO_ID.test(candidate) ? { kind: 'video', videoId: candidate } : { kind: 'bad', reason: 'cutOff' };
}

/** The words of some typed text that are meant as links, without the punctuation around them. */
export function linksIn(text: string): string[] {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/^[<("'“‘[]+|[>)"'”’\],.!?;:]+$/g, ''))
    .filter((word) => word && looksLikeLink(word));
}

/** The video ID from a YouTube link, or null if the text isn't one. */
export function videoIdFromUrl(text: string): string | null {
  const reading = readLink(text.trim());
  return reading.kind === 'video' ? reading.videoId : null;
}
