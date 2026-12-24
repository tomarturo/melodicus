/**
 * Loops are coloured by family (features/player/loopFamilies.ts): every loop
 * in a family shares one hue; fill, edge and opacity say how it's nested and
 * whether it's selected. The hues, for the families' roots in start-time
 * order: blue, rose, green, amber, purple, teal.
 */
export const FAMILY_HUES = [228, 345, 150, 35, 280, 190] as const;

/**
 * A loop's translucent fill on the timeline, at `alpha`. Translucent on
 * purpose, so the ticks show through, and the same in light and dark.
 */
export const loopFill = (hue: number, alpha: number) => `hsl(${hue} 70% 55% / ${alpha})`;

/** A loop's edge on the timeline, at rest. */
export const loopEdge = (hue: number) => `hsl(${hue} 55% 55% / 0.45)`;

/** A loop's edge under the pointer. */
export const loopEdgeHover = (hue: number) => `hsl(${hue} 60% 50% / 0.9)`;

/** The selected loop's edge, the only one at full saturation. */
export const loopEdgeSelected = (hue: number) => `hsl(${hue} 70% 50%)`;

/**
 * The family's colour as a solid mark: a card's square, the edited loop's
 * handles, the minimap. Its lightness, --loop-ink-l, is set per colour mode
 * (35% light, 65% dark), so every hue keeps WCAG's 3:1 for shapes on the
 * page in either.
 */
export const loopInk = (hue: number) => `hsl(${hue} 70% var(--loop-ink-l))`;

/** The lightness of loopInk in each colour mode. */
export const LOOP_INK_LIGHTNESS = { light: 35, dark: 65 } as const;
