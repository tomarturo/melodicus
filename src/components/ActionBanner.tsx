import type { ReactNode } from 'react';
import { Flex, Text, type FlexProps } from '@chakra-ui/react';
import { BUTTON_SHAPES, shapeVars, type ButtonSize } from '../theme/shape';

// The space between the message and its button, as in a connected button group.
const GAP = '2px';

interface ActionBannerProps extends Omit<FlexProps, 'children'> {
  /** What the banner says. One line; a long message is cut short. */
  message: ReactNode;
  /** Its one action: a Button of the banner's size. */
  action: ReactNode;
  size: ButtonSize;
}

/**
 * A message and its one action, joined like a connected button group: the
 * message is the left segment, the button the right one at the banner's full
 * height, round on the outer ends and tighter where they meet. The corners
 * are the size's shapes (theme/shape.ts). The message stays flat (the wash,
 * no stroke or shadow) so only the button reads as something to press.
 */
const ActionBanner = ({ message, action, size, sx, ...rest }: ActionBannerProps) => {
  const shape = BUTTON_SHAPES[size];
  return (
    <Flex
      flex="none"
      align="stretch"
      gap={GAP}
      h={`${shape.height}px`}
      {...rest}
      sx={{
        ...shapeVars(shape),
        '& > button': { borderLeftRadius: 'var(--shape-inner)', borderRightRadius: 'var(--shape-round)', h: 'auto' },
        ...sx,
      }}
    >
      <Flex
        flex="1"
        minW="0"
        align="center"
        // The panel's own inset, so the message lines up with the text above it.
        px="4"
        bg="wash"
        borderLeftRadius="var(--shape-round)"
        borderRightRadius="var(--shape-inner)"
      >
        <Text fontSize="15px" noOfLines={1}>
          {message}
        </Text>
      </Flex>
      {action}
    </Flex>
  );
};

export default ActionBanner;
