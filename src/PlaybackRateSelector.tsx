import type { ChangeEvent } from 'react';
import { Box, Flex, IconButton, Select, type SystemStyleObject } from '@chakra-ui/react';
import { CaretDown, Plus, Minus } from '@phosphor-icons/react';
import { HOVER_EDGE, HOVER_RING } from './theme';
import { BUTTON_SHAPES } from './theme/shape';

/** The playback row's standard height: a md button's, like Restart beside it. */
export const CONTROL_HEIGHT = `${BUTTON_SHAPES.md.height}px`;

/** The speeds on offer, slowest first. */
export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const RATES = PLAYBACK_RATES;

interface PlaybackRateSelectorProps {
  /** The current speed, from the player controller. */
  rate: number;
  onRateChange: (rate: number) => void;
}

// Each part of the split button fills on hover; the outline belongs to the whole.
const segment: SystemStyleObject = {
  h: '100%',
  rounded: 'none',
  bg: 'transparent',
  color: 'fg.default',
  _hover: { bg: 'bg.mutedHover', color: 'fg.strong', _disabled: { bg: 'transparent', color: 'fg.default' } },
  _active: { bg: 'bg.mutedHover' },
  // Drawn inside, since the rounded outline clips anything outside.
  _focusVisible: { boxShadow: 'inset 0 0 0 2px var(--chakra-colors-border-focus)' },
};

// The speed menu: 12px of padding, the longest label (0.25x, 45px), a few
// pixels to spare, and the chevron's space (CHEVRON_SPACE).
const SELECT_WIDTH = '86px';
// The chevron (16px, 8px from the edge) and a 2px gap before it.
const CHEVRON_SPACE = '26px';

// Full height, meeting the outline top and bottom, in the outline's color.
const Divider = () => <Box w="1px" alignSelf="stretch" bg="border.default" flexShrink={0} aria-hidden />;

/** Speed as one split button: step down, pick from the list, step up. */
function PlaybackRateSelector({ rate, onRateChange }: PlaybackRateSelectorProps) {
  const index = RATES.indexOf(rate);

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => onRateChange(parseFloat(event.target.value));

  return (
    <Flex
      role="group"
      aria-label="Playback speed"
      align="center"
      h={CONTROL_HEIGHT}
      rounded="full"
      overflow="hidden"
      bg="bg.muted"
      border="1px"
      borderColor="border.default"
      flexShrink={0}
      // The same hover edge as the pill buttons beside it.
      _hover={{ boxShadow: HOVER_RING, borderColor: HOVER_EDGE }}
    >
      <IconButton
        sx={segment}
        w="40px"
        minW="40px"
        pl="1"
        isDisabled={index <= 0}
        onClick={() => onRateChange(RATES[index - 1]!)}
        icon={<Minus size={16} />}
        aria-label="Decrease playback rate"
      />
      <Divider />
      <Select
        variant="unstyled"
        size="md"
        h="100%"
        // Wide enough for the longest label ("0.25x") beside the chevron, so
        // no speed is clipped, and the control doesn't change width with it.
        w={SELECT_WIDTH}
        pl="12px"
        fontWeight="semibold"
        sx={{ ...segment, paddingInlineEnd: CHEVRON_SPACE }}
        // Phosphor's caret, like the − and + beside it, in a 16px box 8px from
        // the edge: Chakra's own is 20px in a 24px box, with room to spare.
        icon={<CaretDown weight="bold" />}
        iconSize="14px"
        rootProps={{ sx: { '.chakra-select__icon-wrapper': { width: '16px', insetEnd: '8px' } } }}
        aria-label="Playback rate"
        value={rate.toString()}
        onChange={handleChange}
      >
        {RATES.map((option) => (
          <option key={option} value={option}>
            {option}x
          </option>
        ))}
      </Select>
      <Divider />
      <IconButton
        sx={segment}
        w="40px"
        minW="40px"
        pr="1"
        icon={<Plus size={16} />}
        onClick={() => onRateChange(RATES[index + 1]!)}
        isDisabled={index === RATES.length - 1}
        aria-label="Increase playback rate"
      />
    </Flex>
  );
}

export default PlaybackRateSelector;
