/**
 * Material 3 Expressive's shapes, as the theme's single source for corners.
 *
 * CORNER is Material's corner scale, registered as the radii m3.none to
 * m3.extraExtraLarge (and m3.full), for surfaces: cards, sheets, the band.
 *
 * BUTTON_SHAPES gives every button size its height, padding and shapes, which the Button theme
 * turns into CSS variables on the button itself:
 *   --shape-round    at rest: half the height, a full pill. (Larger looks the
 *                    same, but would spend most of a transition out of sight.)
 *   --shape-pressed  while pressed: the corners tighten, with a spring.
 *   --shape-square   the square shape: data-shape="square" buttons rest in it,
 *                    and a selected toggle (aria-pressed) swaps round for square.
 *   --shape-inner    the corners where buttons meet in a connected group.
 * Components read these variables instead of setting radii themselves, so a
 * button's shape always follows its size.
 */

/** Material's corner scale, in px. */
export const CORNER = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  largeIncreased: 20,
  extraLarge: 28,
  extraLargeIncreased: 32,
  extraExtraLarge: 48,
} as const;

export interface ButtonShape {
  /** The button's height, in px. */
  height: number;
  /** Space either side of the label (and its icon), in px. */
  padding: number;
  pressed: number;
  square: number;
  /** Inner corners in a connected button group. */
  inner: number;
}

/**
 * The button sizes, by Material 3 Expressive's scale. sm, md, xl and 2xl are
 * its XS (32), S (40), M (56) and L (96). xs (24) and lg (52) are the app's
 * own, older sizes, between the steps of the scale; they take the shapes of
 * the step nearest them.
 */
export const BUTTON_SHAPES = {
  xs: { height: 24, padding: 8, pressed: 6, square: CORNER.small, inner: CORNER.extraSmall },
  sm: { height: 32, padding: 12, pressed: CORNER.small, square: CORNER.medium, inner: CORNER.extraSmall },
  md: { height: 40, padding: 16, pressed: CORNER.small, square: CORNER.medium, inner: CORNER.small },
  lg: { height: 52, padding: 32, pressed: CORNER.medium, square: CORNER.large, inner: CORNER.small },
  xl: { height: 56, padding: 24, pressed: CORNER.medium, square: CORNER.large, inner: CORNER.small },
  '2xl': { height: 96, padding: 48, pressed: CORNER.large, square: CORNER.extraLarge, inner: CORNER.large },
} as const satisfies Record<string, ButtonShape>;

export type ButtonSize = keyof typeof BUTTON_SHAPES;

/** The CSS variables a button of this shape carries (see above). */
export const shapeVars = ({ height, pressed, square, inner }: ButtonShape) => ({
  '--button-height': `${height}px`,
  '--shape-round': `${height / 2}px`,
  '--shape-pressed': `${pressed}px`,
  '--shape-square': `${square}px`,
  '--shape-inner': `${inner}px`,
});

/** The theme's radii: m3.<corner> for each step of the scale, and m3.full. */
export const m3Radii = {
  m3: {
    ...Object.fromEntries(Object.entries(CORNER).map(([name, px]) => [name, `${px}px`])),
    full: '9999px',
  },
};

// ─── Morphing shapes ──────────────────────────────────────────────────────

/** Points in every morphing shape's outline. They all share the count, so CSS can animate one into another. */
const MORPH_POINTS = 72;

/** A closed outline as a CSS polygon: `radius(angle)` is the distance from the centre, 1 at the edge of the box. */
const outline = (radius: (angle: number) => number) =>
  `polygon(${Array.from({ length: MORPH_POINTS }, (_, i) => {
    const angle = (i / MORPH_POINTS) * Math.PI * 2;
    const r = 50 * radius(angle);
    return `${(50 + r * Math.cos(angle)).toFixed(2)}% ${(50 + r * Math.sin(angle)).toFixed(2)}%`;
  }).join(', ')})`;

/**
 * Material 3 Expressive shapes for clip-path, which morph into each other
 * with a spring when one replaces another: the circle, and the 9-sided
 * cookie. Play rests as a circle and becomes the cookie while playing.
 */
export const MORPH_SHAPES = {
  circle: outline(() => 1),
  cookie9: outline((angle) => 0.9 + 0.1 * Math.cos(9 * angle)),
} as const;

export type MorphShape = keyof typeof MORPH_SHAPES;
