/** A YouTube title like "Artist - Song" splits into the song's name and its artist. */
export const splitTitle = (title: string) => {
  const at = title.indexOf(' - ');
  return at > 0 ? { song: title.slice(at + 3), artist: title.slice(0, at) } : { song: title, artist: null };
};
