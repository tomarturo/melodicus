import { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, Icon, IconButton, chakra, useStyleConfig } from '@chakra-ui/react';
import { ArrowRight, MusicNotesSimple, PencilSimple, Plus } from '@phosphor-icons/react';
import { formatClock } from '../../../utils/formatTime';
import type { Section } from '../../sections/types';
import type { TimelineLoop } from '../timeline/LoopTimeline';
import { onScrollFrame } from '../timeline/onScrollFrame';
import { prefersReducedMotion } from '../timeline/useTimelineView';

interface LoopCardsProps {
  loops: TimelineLoop[];
  selectedId: string | null;
  duration: number;
  onSelect: (section: Section | null) => void;
  onEdit: (section: Section) => void;
  onNew: () => void;
}

const FULL_TRACK = 'full-track';
const clock = (time: number) => formatClock(time, { tenths: Math.round(time * 10) % 10 !== 0 });

/**
 * The card row: Full track, then each loop, in a carousel that snaps to
 * cards, with the + tile pinned at its end. The selected card shows a pencil
 * that opens it for editing. A fade at the right edge shows while more cards
 * are hidden that way.
 */
const LoopCards = ({ loops, selectedId, duration, onSelect, onEdit, onNew }: LoopCardsProps) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;
    const update = () => setMore(scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    const stop = onScrollFrame(scroller, update);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [loops.length]);

  // The selected card comes into view, from a tap on the timeline too.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const card = scroller?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(selectedId ?? FULL_TRACK)}"]`);
    if (!scroller || !card) return;
    const outside = card.offsetLeft < scroller.scrollLeft || card.offsetLeft + card.offsetWidth > scroller.scrollLeft + scroller.clientWidth;
    if (outside) scroller.scrollTo({ left: card.offsetLeft - 16, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [selectedId]);

  const hasLoops = loops.length > 0;

  return (
    <Flex flex="none" align="center" pr="4">
      <Flex
        ref={scrollerRef}
        as="ul"
        aria-label="Loops"
        listStyleType="none"
        flex="1"
        minW="0"
        gap="2"
        overflowX="auto"
        py="1"
        pl="4"
        pr="2"
        sx={{
          scrollSnapType: 'x mandatory',
          scrollPaddingInline: '16px',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...(more && {
            maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)',
            WebkitMaskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)',
          }),
        }}
      >
        <LoopCard
          id={FULL_TRACK}
          color="var(--chakra-colors-m3-onSurfaceVariant)"
          name="Full track"
          icon
          range={['0:00', clock(duration)]}
          isSelected={selectedId === null}
          onSelect={() => onSelect(null)}
        />
        {loops.map((loop) => (
          <LoopCard
            key={loop.id}
            id={loop.id}
            color={loop.color}
            name={loop.name || 'Unnamed'}
            range={[clock(loop.start_time), clock(loop.end_time)]}
            isSelected={loop.id === selectedId}
            onSelect={() => onSelect(loop)}
            onEdit={() => onEdit(loop)}
          />
        ))}
      </Flex>
      {/* The + tile: Material's square shape at the xl size, with the
          size's padding. With its label until there's a first loop, then a
          plus, a little wider than it is tall. */}
      {hasLoops ? (
        <IconButton
          variant="loud"
          size="xl"
          data-shape="square"
          aria-label="New loop"
          flexShrink={0}
          minW="64px"
          icon={<Icon as={Plus} weight="bold" boxSize="30px" />}
          onClick={onNew}
        />
      ) : (
        <Button
          variant="loud"
          size="xl"
          data-shape="square"
          flexShrink={0}
          fontSize="16px"
          leftIcon={<Icon as={Plus} weight="bold" boxSize="22px" />}
          onClick={onNew}
        >
          New loop
        </Button>
      )}
    </Flex>
  );
};

interface LoopCardProps {
  id: string;
  color: string;
  name: string;
  /** Full track's card: a note icon in place of the colour dot. */
  icon?: boolean;
  range: [string, string];
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
}

const LoopCard = ({ id, color, name, icon = false, range, isSelected, onSelect, onEdit }: LoopCardProps) => {
  const styles = useStyleConfig('LoopCard');
  return (
    <Box
      as="li"
      data-card-id={id}
      data-selected={isSelected || undefined}
      __css={styles}
      display="flex"
      alignItems="center"
      flex="0 0 184px"
      sx={{ scrollSnapAlign: 'start', '--card-color': color }}
    >
      <chakra.button
        type="button"
        aria-current={isSelected ? 'true' : undefined}
        flex="1"
        minW="0"
        alignSelf="stretch"
        display="grid"
        gap="1"
        alignContent="center"
        textAlign="left"
        border="0"
        bg="none"
        borderRadius="inherit"
        py="3"
        pl="3.5"
        pr="1.5"
        cursor="pointer"
        _focusVisible={{ outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '-3px' }}
        onClick={onSelect}
      >
        <Box as="b" fontSize="16px" fontWeight="650" whiteSpace="nowrap" overflow="hidden" textOverflow="ellipsis">
          {icon ? (
            <Icon as={MusicNotesSimple} boxSize="18px" verticalAlign="-3px" mr="1" />
          ) : (
            <Box as="span" display="inline-block" boxSize="10px" borderRadius="m3.extraSmall" mr="7px" verticalAlign="1px" bg="var(--card-color)" />
          )}
          {name}
        </Box>
        <Flex as="span" align="center" gap="3px" fontSize="14px" color="m3.onSurfaceVariant" whiteSpace="nowrap" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {range[0]}
          <Icon as={ArrowRight} boxSize="14px" aria-label="to" />
          {range[1]}
        </Flex>
      </chakra.button>
      {isSelected && onEdit && (
        <IconButton
          aria-label={`Edit ${name}`}
          icon={<Icon as={PencilSimple} boxSize="20px" />}
          size="md"
          mr="1.5"
          bg="color-mix(in srgb, var(--card-color) 22%, transparent)"
          color="m3.onSurface"
          _hover={{ bg: 'color-mix(in srgb, var(--card-color) 30%, transparent)' }}
          _active={{ bg: 'color-mix(in srgb, var(--card-color) 34%, transparent)' }}
          onClick={onEdit}
        />
      )}
    </Box>
  );
};

export default LoopCards;
