import { forwardRef, useEffect, useRef, type ReactNode } from 'react';
import { Box, chakra, type HTMLChakraProps } from '@chakra-ui/react';
import { MORPH_SHAPES, type MorphShape } from '../theme/shape';
import { EFFECTS_DURATION, EFFECTS_EASING, SPRING_EASING } from '../theme/motion';

export const MORPH_BUTTON_SIZES = { lg: 80, md: 68 } as const;

interface MorphButtonProps extends Omit<HTMLChakraProps<'button'>, 'children'> {
  /** The shape it takes now; changing it morphs from the last one with a spring. */
  shape: MorphShape;
  size?: keyof typeof MORPH_BUTTON_SIZES;
  /**
   * How fast the shape turns, as a multiple of its usual pace (one turn in
   * SPIN_MS); 0 holds it still. A change of pace, a stop or a start carries
   * on from the angle it's at.
   */
  spin?: number;
  /**
   * brand: Material's tonal purple. neutral: the warm grey of the other
   * standing controls, with their light stroke and gentle shadow following
   * the shape.
   */
  tone?: 'brand' | 'neutral';
  children: ReactNode;
}

const TONES = {
  brand: {
    '--fill': 'var(--chakra-colors-m3-primaryContainer)',
    '--on': 'var(--chakra-colors-m3-onPrimaryContainer)',
    '--stroke': 'transparent',
    '--drop': 'none',
  },
  neutral: {
    // Opaque, where the pill buttons' wash is see-through: the stroke layer sits beneath it.
    '--fill': 'var(--chakra-colors-wash-solid)',
    '--on': 'var(--chakra-colors-m3-onSurface)',
    '--stroke': 'var(--chakra-colors-hairline-strong)',
    '--drop': 'var(--chakra-shadows-drop)',
  },
} as const;

/** How long one full turn takes at a spin of 1. */
const SPIN_MS = 12_000;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Material 3 Expressive's shape-morphing button: a tonal fill clipped to one
 * of MORPH_SHAPES, springing from shape to shape, and scaling down a little
 * while pressed. The fill takes Material's state layers on hover (with a
 * pointer that hovers) and press.
 * With spin, the shape turns; reduced motion keeps it still.
 */
const MorphButton = forwardRef<HTMLButtonElement, MorphButtonProps>(({ shape, size = 'lg', spin = 0, tone = 'brand', children, ...rest }, ref) => {
  const px = MORPH_BUTTON_SIZES[size];
  const fillRef = useRef<HTMLDivElement>(null);
  const turnRef = useRef<Animation | null>(null);

  // The Web Animations API, not a CSS animation: changing a CSS animation's
  // duration jumps the angle, where updatePlaybackRate carries on smoothly.
  useEffect(() => {
    const fill = fillRef.current;
    if (!fill || typeof fill.animate !== 'function' || reducedMotion()) return;
    if (spin > 0) {
      turnRef.current ??= fill.animate([{ transform: 'rotate(0turn)' }, { transform: 'rotate(1turn)' }], {
        duration: SPIN_MS,
        iterations: Infinity,
      });
      turnRef.current.updatePlaybackRate(spin);
      turnRef.current.play();
    } else {
      turnRef.current?.pause();
    }
  }, [spin]);
  useEffect(
    () => () => {
      turnRef.current?.cancel();
      turnRef.current = null;
    },
    [],
  );

  return (
    <chakra.button
      ref={ref}
      type="button"
      position="relative"
      display="grid"
      placeItems="center"
      flexShrink={0}
      w={`${px}px`}
      h={`${px}px`}
      p="0"
      border="0"
      bg="none"
      color="var(--on)"
      cursor="pointer"
      transition={`transform 0.3s ${SPRING_EASING}`}
      sx={{
        ...TONES[tone],
        // Material's state layers: hover only where there's a pointer that
        // hovers, so a tap doesn't leave the button tinted.
        '@media (hover: hover)': { '&:hover [data-fill]': { bg: 'color-mix(in srgb, var(--on) 8%, var(--fill))' } },
        '&:active': { transform: 'scale(0.9)' },
        '&:active [data-fill]': { bg: 'color-mix(in srgb, var(--on) 10%, var(--fill))' },
        // Windows High Contrast drops background colours, and with them the
        // shape: a plain round border keeps the button's edge.
        '@media (forced-colors: active)': { border: '1px solid ButtonText', borderRadius: 'm3.full' },
        '&:focus-visible': { outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '2px', borderRadius: 'm3.full' },
        '@media (prefers-reduced-motion: reduce)': { '&, & [data-fill], & [data-stroke]': { transition: 'none' } },
      }}
      {...rest}
    >
      {/* The shadow sits on a layer that doesn't turn, so it always falls downward. */}
      <Box aria-hidden position="absolute" inset="0" sx={{ filter: 'var(--drop)' }}>
        <Box ref={fillRef} position="absolute" inset="0">
          {/* The stroke: the shape in the stroke colour, with the fill 1px inside it. */}
          <Box
            data-stroke
            position="absolute"
            inset="0"
            bg="var(--stroke)"
            transition={`clip-path 0.6s ${SPRING_EASING}`}
            style={{ clipPath: MORPH_SHAPES[shape] }}
          />
          <Box
            data-fill
            position="absolute"
            inset={tone === 'neutral' ? '1px' : '0'}
            bg="var(--fill)"
            transition={`clip-path 0.6s ${SPRING_EASING}, background-color ${EFFECTS_DURATION} ${EFFECTS_EASING}`}
            style={{ clipPath: MORPH_SHAPES[shape] }}
          />
        </Box>
      </Box>
      <Box position="relative" display="grid" placeItems="center">
        {children}
      </Box>
    </chakra.button>
  );
});
MorphButton.displayName = 'MorphButton';

export default MorphButton;
