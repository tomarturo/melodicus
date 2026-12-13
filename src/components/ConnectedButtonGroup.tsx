import { Flex, type FlexProps } from '@chakra-ui/react';
import { SPRING_DURATION, SPRING_EASING } from '../theme/motion';

interface ConnectedButtonGroupProps extends FlexProps {
  /** Every button's height, in px. The group sets it, so its corners can be half of it. */
  height?: number;
}

// The corners where two buttons meet.
const INNER_RADIUS = 8;
// The space between the buttons.
const GAP = '2px';
// A pressed button widens by this much, pushing its neighbours aside.
const PRESS_GROW = 10;

/**
 * Material 3 Expressive's connected button group: buttons 2px apart, round on
 * the group's outer ends and tighter where they meet. A pressed button
 * springs fully round and a little wider. Use it with Buttons or IconButtons
 * of any variant; it sets their height and corners.
 */
const ConnectedButtonGroup = ({ height = 40, children, ...rest }: ConnectedButtonGroupProps) => {
  const outer = `${height / 2}px`;
  const inner = `${INNER_RADIUS}px`;
  return (
    <Flex
      role="group"
      gap={GAP}
      align="center"
      {...rest}
      sx={{
        '& > button': {
          h: `${height}px`,
          minW: `${height}px`,
          borderRadius: inner,
          transitionProperty: 'border-radius, min-width, background-color, color',
          transitionDuration: `${SPRING_DURATION}, ${SPRING_DURATION}, 150ms, 150ms`,
          transitionTimingFunction: `${SPRING_EASING}, ${SPRING_EASING}, ease, ease`,
        },
        '& > button:first-of-type': { borderLeftRadius: outer },
        '& > button:last-of-type': { borderRightRadius: outer },
        '& > button:not(:disabled):active': { borderRadius: outer, minW: `${height + PRESS_GROW}px` },
        ...rest.sx,
      }}
    >
      {children}
    </Flex>
  );
};

export default ConnectedButtonGroup;
