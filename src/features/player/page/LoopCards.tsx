import { useEffect, useRef, useState } from 'react';
import { Box, Button, Flex, Icon, IconButton, chakra, useStyleConfig, type ButtonProps } from '@chakra-ui/react';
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
  /** The selected loop's card tapped again: back to the whole song, the timeline left where it is. */
  onDeselect: () => void;
  onEdit: (section: Section) => void;
  onNew: () => void;
  /**
   * How the cards are laid out: a row that scrolls sideways (phones), or a
   * grid that shows every card and scrolls down if they don't all fit
   * (tablets and desktop). The grid has no + tile: there, New loop sits in
   * the playback bar, always in view however many loops there are.
   */
  layout: 'row' | 'grid';
}

const FULL_TRACK = 'full-track';
const clock = (time: number) => formatClock(time, { tenths: Math.round(time * 10) % 10 !== 0 });

/**
 * The cards: Full track, then each loop. The selected card shows a pencil
 * that opens it for editing; tapped again, it lets go of its loop, for the
 * whole song (toggle buttons: aria-pressed).
 *   - As a row (phones): a carousel of short cards that snaps to cards, with
 *     the + tile pinned at its end. A fade at the right edge shows while more
 *     cards are hidden. The loops are named on the timeline too, so the row
 *     is an index, and leaves the timeline the height.
 *   - As a grid: every card; New loop is in the playback bar. It takes the
 *     height its cards need, up to three rows (the timeline above gets the
 *     rest), and scrolls past that, with a fade at the top or bottom while
 *     more are hidden that way.
 */
const LoopCards = ({ loops, selectedId, duration, onSelect, onDeselect, onEdit, onNew, layout }: LoopCardsProps) => {
  const isGrid = layout === 'grid';
  const scrollerRef = useRef<HTMLDivElement>(null);
  // Whether more cards are hidden before (above, in a grid) or after.
  const [more, setMore] = useState({ before: false, after: false });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;
    const update = () =>
      setMore(
        isGrid
          ? { before: scroller.scrollTop > 4, after: scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 4 }
          : { before: false, after: scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4 },
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    const stop = onScrollFrame(scroller, update);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [loops.length, isGrid]);

  // The selected card comes into view, from a tap on the timeline too.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const card = scroller?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(selectedId ?? FULL_TRACK)}"]`);
    if (!scroller || !card) return;
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (isGrid) {
      const view = scroller.getBoundingClientRect();
      const box = card.getBoundingClientRect();
      if (box.top < view.top) scroller.scrollBy({ top: box.top - view.top - 4, behavior });
      else if (box.bottom > view.bottom) scroller.scrollBy({ top: box.bottom - view.bottom + 4, behavior });
    } else {
      const outside = card.offsetLeft < scroller.scrollLeft || card.offsetLeft + card.offsetWidth > scroller.scrollLeft + scroller.clientWidth;
      if (outside) scroller.scrollTo({ left: card.offsetLeft - 16, behavior });
    }
  }, [selectedId, isGrid]);

  const hasLoops = loops.length > 0;
  // A mask that fades out the edges where more cards are hidden.
  const fade = (direction: string) => {
    if (!more.before && !more.after) return {};
    const image = `linear-gradient(${direction}, ${more.before ? 'transparent, #000 28px' : '#000'}, ${more.after ? '#000 calc(100% - 28px), transparent' : '#000'})`;
    return { maskImage: image, WebkitMaskImage: image };
  };

  const compact = !isGrid;
  const cards = (
    <>
      <LoopCard
        id={FULL_TRACK}
        compact={compact}
        // Full track has no family: it's drawn in the ink colour.
        color="var(--chakra-colors-m3-onSurface)"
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
          compact={compact}
          color={loop.color}
          name={loop.name || 'Unnamed'}
          range={[clock(loop.start_time), clock(loop.end_time)]}
          isSelected={loop.id === selectedId}
          onSelect={() => (loop.id === selectedId ? onDeselect() : onSelect(loop))}
          onEdit={() => onEdit(loop)}
        />
      ))}
    </>
  );

  if (isGrid) {
    return (
      // The scroller wraps the grid, so the grid's rows always get their
      // cards' full height.
      <Box
        ref={scrollerRef}
        // As tall as its cards, under the timeline; it scrolls once the cards
        // need more height than is left.
        flex="0 1 auto"
        minH="84px"
        overflowY="auto"
        px="4"
        py="1"
        sx={{
          scrollbarWidth: 'thin',
          ...fade('180deg'),
        }}
      >
        <Box
          as="ul"
          aria-label="Loops"
          listStyleType="none"
          display="grid"
          gridTemplateColumns="repeat(auto-fill, minmax(184px, 1fr))"
          // Every row a card's height, the + tile's too when it's alone in the last row.
          gridAutoRows="1fr"
          gap="2"
        >
          {cards}
        </Box>
      </Box>
    );
  }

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
        // Room for the cards' shadows, which the scroller would clip. It
        // overlaps the gaps around the row, so the cards sit as far from the
        // overview bar above (the timeline's 12px bottom padding and the
        // column's gap) as from the play buttons below (the main area's 8px
        // bottom padding and the playback bar's top padding): 28px, 24px on a
        // short screen.
        py="2.5"
        mt="-8px"
        pl="4"
        pr="2"
        sx={{
          scrollSnapType: 'x mandatory',
          scrollPaddingInline: '16px',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...fade('90deg'),
        }}
      >
        {cards}
      </Flex>
      <NewLoopTile labelled={!hasLoops} onNew={onNew} flexShrink={0} h={`${COMPACT_CARD_PX}px`} minW="56px" />
    </Flex>
  );
};

/**
 * The + tile: Material's square shape at the xl size, with the size's
 * padding. Labelled New loop, or (once the row has loops) a plus, a little
 * wider than it is tall. The playback bar's copy is always labelled.
 */
export const NewLoopTile = ({ labelled, onNew, ...rest }: { labelled: boolean; onNew: () => void } & ButtonProps) =>
  !labelled ? (
    <IconButton
      variant="loud"
      size="xl"
      data-shape="square"
      aria-label="New loop"
      minW="64px"
      icon={<Icon as={Plus} weight="bold" boxSize="30px" />}
      onClick={onNew}
      {...rest}
    />
  ) : (
    <Button
      variant="loud"
      size="xl"
      data-shape="square"
      fontSize="16px"
      leftIcon={<Icon as={Plus} weight="bold" boxSize="22px" />}
      onClick={onNew}
      {...rest}
    >
      New loop
    </Button>
  );

/** A short card's height, the row's + tile's too. */
const COMPACT_CARD_PX = 56;

interface LoopCardProps {
  id: string;
  /** Short: smaller type and padding, for the phone's row. */
  compact?: boolean;
  color: string;
  name: string;
  /** Full track's card: a note icon in place of the colour dot. */
  icon?: boolean;
  range: [string, string];
  isSelected: boolean;
  onSelect: () => void;
  onEdit?: () => void;
}

export const LoopCard = ({ id, compact = false, color, name, icon = false, range, isSelected, onSelect, onEdit }: LoopCardProps) => {
  const styles = useStyleConfig('LoopCard');
  return (
    <Box
      as="li"
      data-card-id={id}
      data-selected={isSelected || undefined}
      __css={styles}
      display="flex"
      alignItems="center"
      flex={compact ? '0 0 156px' : '0 0 184px'}
      h={compact ? `${COMPACT_CARD_PX}px` : undefined}
      sx={{ scrollSnapAlign: 'start', '--card-color': color }}
    >
      <chakra.button
        type="button"
        aria-pressed={isSelected}
        flex="1"
        minW="0"
        alignSelf="stretch"
        display="grid"
        gap={compact ? '2px' : '1'}
        alignContent="center"
        textAlign="left"
        border="0"
        bg="none"
        borderRadius="inherit"
        py={compact ? '0' : '3'}
        pl={compact ? '3' : '3.5'}
        pr="1.5"
        cursor="pointer"
        _focusVisible={{ outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '-3px' }}
        onClick={onSelect}
      >
        <Box
          as="b"
          fontSize={compact ? '14px' : '16px'}
          lineHeight={compact ? '18px' : undefined}
          fontWeight="600"
          letterSpacing="-0.01em"
          whiteSpace="nowrap"
          overflow="hidden"
          textOverflow="ellipsis"
        >
          {icon && <Icon as={MusicNotesSimple} boxSize={compact ? '15px' : '18px'} verticalAlign={compact ? '-2px' : '-3px'} mr="1" />}
          {name}
        </Box>
        <Flex
          as="span"
          align="center"
          gap="3px"
          fontSize={compact ? '12px' : '14px'}
          lineHeight={compact ? '16px' : undefined}
          color="m3.onSurfaceVariant"
          whiteSpace="nowrap"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {range[0]}
          <Icon as={ArrowRight} boxSize={compact ? '12px' : '14px'} aria-label="to" />
          {range[1]}
        </Flex>
      </chakra.button>
      {isSelected && onEdit && (
        <IconButton
          aria-label={`Edit ${name}`}
          icon={<Icon as={PencilSimple} boxSize={compact ? '18px' : '20px'} />}
          size={compact ? 'sm' : 'md'}
          mr={compact ? '1' : '1.5'}
          bg="color-mix(in srgb, var(--card-color) 14%, transparent)"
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
