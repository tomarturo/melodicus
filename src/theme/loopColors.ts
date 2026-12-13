/**
 * The six loop colours, from the loop player prototype, chosen to stay
 * distinct from each other, and from the purple primary, on the tonal band in
 * light and dark.
 * A loop's colour comes from its place in start-time order, so loops don't
 * store one.
 */
export const LOOP_COLORS = [
  { light: '#3B5BDB', dark: '#91A7FF' }, // blue
  { light: '#C2255C', dark: '#FAA2C1' }, // pink
  { light: '#0B7285', dark: '#66D9E8' }, // teal
  { light: '#D9480F', dark: '#FFA94D' }, // orange
  // Green, at the same tones as the others: the prototype's violet here was
  // nearly the purple primary, so a violet loop looked like the + tile.
  { light: '#257729', dark: '#8BD283' }, // green
  { light: '#8F5D00', dark: '#FFD43B' }, // amber
] as const;

/** The theme token for the loop at this position in start-time order (loop.0 to loop.5, then round again). */
export const loopColorToken = (index: number): string =>
  `loop.${((index % LOOP_COLORS.length) + LOOP_COLORS.length) % LOOP_COLORS.length}`;

/** The CSS colour for the loop at this position, for styles Chakra doesn't resolve itself (color-mix, inline styles). */
export const loopColorVar = (index: number): string => `var(--chakra-colors-${loopColorToken(index).replace('.', '-')})`;
