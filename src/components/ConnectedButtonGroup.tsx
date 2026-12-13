import { ButtonGroup, type ButtonGroupProps } from '@chakra-ui/react';
import { SPRING_DURATION, SPRING_EASING } from '../theme/motion';

// The space between the buttons.
const GAP = '2px';
// A pressed button widens by this much, pushing its neighbours aside.
const PRESS_GROW = '10px';

/**
 * Material 3 Expressive's connected button group: buttons 2px apart, round on
 * the group's outer ends and tighter where they meet. A pressed button
 * springs fully round and a little wider. Give it a `size` and `variant` (it
 * passes them to its buttons, like Chakra's ButtonGroup); the corners come
 * from the size's shapes (theme/shape.ts), never from here.
 *
 * A button wider than it is tall at rest sets that width as --rest-width
 * (with its minW), so pressing it widens it rather than shrinking it to the
 * size's height.
 */
const ConnectedButtonGroup = ({ children, sx, ...rest }: ButtonGroupProps) => (
  <ButtonGroup
    spacing={GAP}
    alignItems="center"
    {...rest}
    sx={{
      '& > button': {
        borderRadius: 'var(--shape-inner)',
        transitionProperty: 'border-radius, min-width, background-color, color',
        transitionDuration: `${SPRING_DURATION}, ${SPRING_DURATION}, 150ms, 150ms`,
        transitionTimingFunction: `${SPRING_EASING}, ${SPRING_EASING}, ease, ease`,
      },
      '& > button:first-of-type': { borderLeftRadius: 'var(--shape-round)' },
      '& > button:last-of-type': { borderRightRadius: 'var(--shape-round)' },
      '& > button:not(:disabled):active': {
        borderRadius: 'var(--shape-round)',
        minW: `calc(var(--rest-width, var(--button-height)) + ${PRESS_GROW})`,
      },
      ...sx,
    }}
  >
    {children}
  </ButtonGroup>
);

export default ConnectedButtonGroup;
