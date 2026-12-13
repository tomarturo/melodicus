import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Box, Flex, Icon, IconButton } from '@chakra-ui/react';
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from '@phosphor-icons/react';
import type { EditSession } from '../loopSession';
import { tint, type TimelineLoop } from './LoopTimeline';
import { MAX_ZOOM_LEVEL, timeToX, xToTime } from './timelineGeometry';
import { onScrollFrame } from './onScrollFrame';
import type { TimelineView } from './useTimelineView';

interface TimelineOverviewProps {
  view: TimelineView;
  loops: TimelineLoop[];
  selectedId: string | null;
  edit: EditSession | null;
  draftColor: string;
}

// Unmarked loops at 80% of their colour: the least that keeps every loop colour at 3:1 against the bar, light and dark.
const MARK_STRENGTH = 80;

/**
 * The whole song in miniature, which doubles as the timeline's scroll bar:
 * the loops as marks (only the selected or edited one in its colour), and a
 * window over the part the timeline shows. Drag the window, or press
 * anywhere on the bar, to scroll there. Zoom out and in sit at either end.
 * Zoomed all the way out the timeline shows everything, so there's no window.
 */
const TimelineOverview = ({ view, loops, selectedId, edit, draftColor }: TimelineOverviewProps) => {
  const { scale, level, scroller } = view;
  const barRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ pointerId: number; offset: number } | null>(null);
  const zoomedOut = level === 0;
  const duration = scale?.duration ?? 0;

  // The window follows the timeline's scroll position, outside React.
  useEffect(() => {
    if (!scroller || !scale) return undefined;
    const update = () => {
      const element = windowRef.current;
      if (!element) return;
      const from = Math.max(0, xToTime(scroller.scrollLeft, scale, level));
      const to = Math.min(scale.duration, xToTime(scroller.scrollLeft + scale.viewWidth, scale, level));
      element.style.left = `${(from / scale.duration) * 100}%`;
      element.style.width = `${(Math.max(0, to - from) / scale.duration) * 100}%`;
      barRef.current?.setAttribute('aria-valuenow', String(Math.round((from / scale.duration) * 100)));
    };
    update();
    return onScrollFrame(scroller, update);
  }, [scroller, scale, level]);

  /** Centres the timeline on the song's time at this point of the bar. */
  const scrollTo = (clientX: number, offset: number) => {
    const bar = barRef.current?.getBoundingClientRect();
    if (!bar || !scale || !scroller) return;
    const time = ((clientX - offset - bar.left) / bar.width) * scale.duration;
    scroller.scrollLeft = timeToX(time, scale, level) - scale.viewWidth / 2;
    view.handsOn();
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (zoomedOut) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const box = windowRef.current?.getBoundingClientRect();
    // Held by the window, it keeps its place under the finger; elsewhere, it jumps there.
    const offset = box && event.clientX >= box.left && event.clientX <= box.right ? event.clientX - (box.left + box.width / 2) : 0;
    grab.current = { pointerId: event.pointerId, offset };
    scrollTo(event.clientX, offset);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (grab.current?.pointerId === event.pointerId) scrollTo(event.clientX, grab.current.offset);
  };
  const onPointerEnd = () => {
    grab.current = null;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!scroller || !scale || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    scroller.scrollLeft += (event.key === 'ArrowLeft' ? -1 : 1) * scale.viewWidth * 0.25;
    view.handsOn();
  };

  const marks = edit ? [...loops.filter((loop) => loop.id !== edit.sectionId), { ...edit.draft, id: 'draft', color: draftColor }] : loops;
  const isMarked = (id: string) => (edit ? id === 'draft' : id === selectedId);

  return (
    <Flex align="center" gap="6px" px="4" flex="none">
      <IconButton
        variant="pill"
        aria-label="Zoom out"
        icon={<Icon as={MagnifyingGlassMinus} boxSize="20px" />}
        size="md"
        isDisabled={zoomedOut}
        onClick={() => view.zoomBy(-1)}
      />
      <Box
        ref={barRef}
        role="scrollbar"
        aria-label="Song overview"
        aria-controls="loop-timeline"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        tabIndex={zoomedOut ? -1 : 0}
        data-testid="timeline-overview"
        position="relative"
        flex="1"
        h="36px"
        borderRadius="m3.large"
        border="1px solid"
        borderColor="hairline.strong"
        boxShadow="raised"
        overflow="hidden"
        cursor={zoomedOut ? 'default' : 'pointer'}
        sx={{ touchAction: 'none', '&:focus-visible': { outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '2px' } }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {duration > 0 &&
          marks.map((loop) => {
            const marked = isMarked(loop.id);
            return (
              <Box
                key={loop.id}
                aria-hidden
                position="absolute"
                top="50%"
                h={marked ? '16px' : '10px'}
                mt={marked ? '-8px' : '-5px'}
                minW="4px"
                borderRadius="m3.full"
                pointerEvents="none"
                style={{
                  left: `${(loop.start_time / duration) * 100}%`,
                  width: `${((loop.end_time - loop.start_time) / duration) * 100}%`,
                  backgroundColor: marked ? loop.color : tint(loop.color, MARK_STRENGTH),
                  zIndex: marked ? 1 : 0,
                }}
              />
            );
          })}
        <Box
          ref={windowRef}
          data-testid="overview-window"
          position="absolute"
          top="0"
          bottom="0"
          minW="22px"
          borderRadius="m3.large"
          border="1.5px solid"
          borderColor="m3.onSurface"
          bg="color-mix(in srgb, var(--chakra-colors-m3-onSurface) 5%, transparent)"
          cursor="grab"
          zIndex={2}
          visibility={zoomedOut ? 'hidden' : 'visible'}
        />
      </Box>
      <IconButton
        variant="pill"
        aria-label="Zoom in"
        icon={<Icon as={MagnifyingGlassPlus} boxSize="20px" />}
        size="md"
        isDisabled={level === MAX_ZOOM_LEVEL || !scale}
        onClick={() => view.zoomBy(1)}
      />
    </Flex>
  );
};

export default TimelineOverview;
