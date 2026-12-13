/**
 * The six loop colours, picked by hand in the loop player prototype so the
 * blocks stay distinct from each other on the tonal band, in light and dark.
 * A loop's colour comes from its place in start-time order, so loops don't
 * store one.
 */
export const LOOP_COLORS = [
  { light: '#3B5BDB', dark: '#91A7FF' }, // blue
  { light: '#C2255C', dark: '#FAA2C1' }, // pink
  { light: '#0B7285', dark: '#66D9E8' }, // teal
  { light: '#D9480F', dark: '#FFA94D' }, // orange
  { light: '#6741D9', dark: '#B197FC' }, // violet
  { light: '#8F5D00', dark: '#FFD43B' }, // amber
] as const;

/** The theme token for the loop at this position in start-time order (loop.0 to loop.5, then round again). */
export const loopColorToken = (index: number): string =>
  `loop.${((index % LOOP_COLORS.length) + LOOP_COLORS.length) % LOOP_COLORS.length}`;
