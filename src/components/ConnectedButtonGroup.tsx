import { ButtonGroup, Flex, type ButtonGroupProps } from '@chakra-ui/react';
import { SPRING_DURATION, SPRING_EASING } from '../theme/motion';
import { BUTTON_SHAPES, type ButtonSize } from '../theme/shape';

// The space between the buttons.
const GAP_PX = 2;
const GAP = `${GAP_PX}px`;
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
 *
 * Beside text that mustn't reflow, give `holdWidth`, the number of icon
 * buttons: the group then takes their resting width, whatever is pressed.
 */
const ConnectedButtonGroup = ({ children, sx, holdWidth, ...rest }: ButtonGroupProps & { holdWidth?: number }) => {
  const group = (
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
  if (!holdWidth) return group;
  // The group's resting width, held: a pressed button grows into the space
  // before the group instead of pushing on what sits beside it, such as a
  // title that would wrap.
  const height = BUTTON_SHAPES[(rest.size as ButtonSize | undefined) ?? 'md'].height;
  return (
    <Flex flexShrink={0} justify="flex-end" w={`${holdWidth * height + (holdWidth - 1) * GAP_PX}px`}>
      {group}
    </Flex>
  );
};

export default ConnectedButtonGroup;
