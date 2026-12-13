import { forwardRef, type ReactNode } from 'react';
import { Box, chakra, type HTMLChakraProps } from '@chakra-ui/react';
import { MORPH_SHAPES, type MorphShape } from '../theme/shape';
import { EFFECTS_DURATION, EFFECTS_EASING, SPRING_EASING } from '../theme/motion';

export const MORPH_BUTTON_SIZES = { lg: 80, md: 68 } as const;

interface MorphButtonProps extends Omit<HTMLChakraProps<'button'>, 'children'> {
  /** The shape it takes now; changing it morphs from the last one with a spring. */
  shape: MorphShape;
  size?: keyof typeof MORPH_BUTTON_SIZES;
  /** Turn the shape slowly while true, as a sign that something is going on. Stopping holds the angle, and a later start carries on from it. */
  spin?: boolean;
  children: ReactNode;
}

/** How long one full turn takes while spinning. */
const SPIN_DURATION = '12s';

/**
 * Material 3 Expressive's shape-morphing button: a tonal fill clipped to one
 * of MORPH_SHAPES, springing from shape to shape, and scaling down a little
 * while pressed. The fill takes Material's state layers on hover and press.
 * With spin, the shape turns slowly; reduced motion keeps it still.
 */
const MorphButton = forwardRef<HTMLButtonElement, MorphButtonProps>(({ shape, size = 'lg', spin = false, children, ...rest }, ref) => {
  const px = MORPH_BUTTON_SIZES[size];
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
      color="m3.onPrimaryContainer"
      cursor="pointer"
      transition={`transform 0.3s ${SPRING_EASING}`}
      sx={{
        '--fill': 'var(--chakra-colors-m3-primaryContainer)',
        '--on': 'var(--chakra-colors-m3-onPrimaryContainer)',
        '&:hover > [data-fill]': { bg: 'color-mix(in srgb, var(--on) 8%, var(--fill))' },
        '&:active': { transform: 'scale(0.9)' },
        '&:active > [data-fill]': { bg: 'color-mix(in srgb, var(--on) 10%, var(--fill))' },
        '&:focus-visible': { outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '2px', borderRadius: 'm3.full' },
        '@keyframes morph-button-spin': { to: { transform: 'rotate(1turn)' } },
        '@media (prefers-reduced-motion: reduce)': { '&, & > [data-fill]': { transition: 'none', animation: 'none' } },
      }}
      {...rest}
    >
      <Box
        data-fill
        aria-hidden
        position="absolute"
        inset="0"
        bg="var(--fill)"
        transition={`clip-path 0.6s ${SPRING_EASING}, background-color ${EFFECTS_DURATION} ${EFFECTS_EASING}`}
        animation={`morph-button-spin ${SPIN_DURATION} linear infinite`}
        style={{ clipPath: MORPH_SHAPES[shape], animationPlayState: spin ? 'running' : 'paused' }}
      />
      <Box position="relative" display="grid" placeItems="center">
        {children}
      </Box>
    </chakra.button>
  );
});
MorphButton.displayName = 'MorphButton';

export default MorphButton;
