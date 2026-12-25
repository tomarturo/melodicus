import { Fragment } from 'react';
import { Box, Flex, Icon, chakra } from '@chakra-ui/react';
import { CaretRight } from '@phosphor-icons/react';
import { loopPath } from './timelineGeometry';
import type { TimelineLoop } from './LoopTimeline';

interface LoopPathProps {
  loops: TimelineLoop[];
  selectedId: string | null;
  /** While a loop is edited, the path shows but can't be followed. */
  isDisabled: boolean;
  onSelect: (loop: TimelineLoop) => void;
  onFullTrack: () => void;
}

const Step = chakra('button', {
  baseStyle: {
    flex: '0 1 auto',
    minW: '0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    borderRadius: 'm3.extraSmall',
    color: 'm3.onSurfaceVariant',
    _hover: { color: 'm3.onSurface', textDecoration: 'underline', textUnderlineOffset: '3px' },
    _disabled: { cursor: 'default', _hover: { color: 'm3.onSurfaceVariant', textDecoration: 'none' } },
    _focusVisible: { outline: '2px solid', outlineColor: 'm3.primary', outlineOffset: '1px' },
  },
});

/**
 * Where the selected loop sits: Full track, then each loop it's inside, then
 * the loop itself, as in "Full track › Guitar solo › Solo pt 2". The
 * timeline draws at most a few levels at a time, so this says where you
 * are; a tap on a step goes back up to it. Shown only for songs with loops
 * inside loops, so the page doesn't move as loops are selected.
 */
const LoopPath = ({ loops, selectedId, isDisabled, onSelect, onFullTrack }: LoopPathProps) => {
  const { nested, steps } = loopPath(loops, selectedId);
  if (!nested) return null;
  const current = steps[steps.length - 1];
  return (
    <Box as="nav" aria-label="Loop path" px="4" flex="none">
      <Flex as="ol" listStyleType="none" align="center" gap="1" h="24px" fontSize="sm" lineHeight="1" minW="0">
        <Box as="li" display="contents">
          {current ? (
            <Step type="button" disabled={isDisabled} onClick={onFullTrack}>
              Full track
            </Step>
          ) : (
            <Box as="span" aria-current="location" fontWeight="650" color="m3.onSurface">
              Full track
            </Box>
          )}
        </Box>
        {steps.map((loop) => (
          <Fragment key={loop.id}>
            <Icon as={CaretRight} aria-hidden boxSize="12px" flex="none" color="m3.onSurfaceVariant" />
            <Box as="li" display="contents">
              {loop === current ? (
                <Box
                  as="span"
                  aria-current="location"
                  flex="0 0 auto"
                  maxW="60%"
                  overflow="hidden"
                  textOverflow="ellipsis"
                  whiteSpace="nowrap"
                  fontWeight="650"
                  color="m3.onSurface"
                >
                  {loop.name || 'Unnamed'}
                </Box>
              ) : (
                <Step type="button" disabled={isDisabled} onClick={() => onSelect(loop)}>
                  {loop.name || 'Unnamed'}
                </Step>
              )}
            </Box>
          </Fragment>
        ))}
      </Flex>
    </Box>
  );
};

export default LoopPath;
