/**
 * Material 3 Expressive motion. The spring overshoots a little and settles,
 * which is what makes a shape change feel physical rather than tweened.
 */

/** CSS easing for spatial changes: shape, size, position. */
export const SPRING_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
/** How long a spatial change takes with SPRING_EASING. */
export const SPRING_DURATION = '350ms';

/** CSS easing for effects that shouldn't bounce: colour and opacity. */
export const EFFECTS_EASING = 'cubic-bezier(0.2, 0, 0, 1)';
export const EFFECTS_DURATION = '150ms';

/** The same spring for Framer Motion. */
export const SPRING = { type: 'spring', stiffness: 500, damping: 30 } as const;
