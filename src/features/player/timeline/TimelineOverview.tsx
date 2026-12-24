import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Box, Flex, Icon, IconButton } from '@chakra-ui/react';
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from '@phosphor-icons/react';
import { loopFill } from '../../../theme/loopColors';
import { loopFamilies, type LoopRole } from '../loopFamilies';
import type { EditSession } from '../loopSession';
import type { TimelineLoop } from './LoopTimeline';
import { MAX_ZOOM_LEVEL, timeToX, xToTime } from './timelineGeometry';
import { onScrollFrame } from './onScrollFrame';
import type { TimelineView } from './useTimelineView';

interface TimelineOverviewProps {
  view: TimelineView;
  loops: TimelineLoop[];
  selectedId: string | null;
  edit: EditSession | null;
}

/** A segment's shape: a standalone loop stands taller than a part of a longer one. */
const SEGMENT_SHAPE: Record<Exclude<LoopRole, 'parent'>, { height: number; radius: number }> = {
  standalone: { height: 14, radius: 5 },
  child: { height: 10, radius: 3 },
};

/**
 * A segment's colour: its family's hue, never more saturated than the
 * timeline. The selected one in full; every second part of a family a
 * little stronger than the rest.
 */
const segmentColor = (hue: number, { selected, alt }: { selected: boolean; alt: boolean }) =>
  loopFill(hue, selected ? 1 : alt ? 0.55 : 0.38);

/** The window's inset from the bar's edge, and so its radius: the bar's 12px less the inset. */
const WINDOW_INSET_PX = 3;

/**
 * The whole song in miniature, which doubles as the timeline's scroll bar:
 * the loops as segments in their families' hues (parents are left out, as
 * their parts cover them; a part is shorter than a loop on its own), the
 * selected one at full strength and the edited one in ink, and a window
 * over the part the timeline shows. Drag the window, or press
 * anywhere on the bar, to scroll there. Zoom out and in sit at either end.
 * Zoomed all the way out the timeline shows everything, so there's no window.
 */
const TimelineOverview = ({ view, loops, selectedId, edit }: TimelineOverviewProps) => {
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

  // Parents aren't drawn: their parts already cover them. While editing,
  // the edited loop is drawn as its draft, in the shape of the role it
  // would have where it is now.
  const others = useMemo(
    () => loops.filter((loop) => loop.family.role !== 'parent' && loop.id !== edit?.sectionId),
    [loops, edit?.sectionId],
  );
  const draftStart = edit?.draft.start_time;
  const draftEnd = edit?.draft.end_time;
  const draftRole = useMemo(() => {
    if (draftStart === undefined || draftEnd === undefined) return null;
    const rest = loops.filter((loop) => loop.id !== edit?.sectionId);
    return loopFamilies([...rest, { id: '\u0000draft', start_time: draftStart, end_time: draftEnd }]).get('\u0000draft')!.role === 'child'
      ? 'child'
      : 'standalone';
  }, [loops, edit?.sectionId, draftStart, draftEnd]);
  const segment = (key: string, start: number, end: number, shape: (typeof SEGMENT_SHAPE)[keyof typeof SEGMENT_SHAPE], color: string, zIndex: number) => (
    <Box
      key={key}
      data-overview-segment={key}
      aria-hidden
      position="absolute"
      top="50%"
      minW="4px"
      pointerEvents="none"
      transition="background-color 200ms"
      style={{
        left: `${(start / duration) * 100}%`,
        width: `${((end - start) / duration) * 100}%`,
        height: `${shape.height}px`,
        marginTop: `${-shape.height / 2}px`,
        borderRadius: `${shape.radius}px`,
        backgroundColor: color,
        zIndex,
      }}
    />
  );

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
        h="44px"
        borderRadius="12px"
        border="1px solid"
        borderColor="overview.edge"
        bg="overview.bg"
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
          others.map((loop) => {
            const { hue, role, alt } = loop.family;
            const selected = !edit && loop.id === selectedId;
            // Parts in front of the loops around them; the selected one in front of all.
            return segment(loop.id, loop.start_time, loop.end_time, SEGMENT_SHAPE[role === 'child' ? 'child' : 'standalone'], segmentColor(hue, { selected, alt }), selected ? 3 : role === 'child' ? 2 : 1);
          })}
        {duration > 0 && edit && draftRole &&
          // The loop being edited, as a selected segment, but in ink rather than a hue.
          segment('draft', edit.draft.start_time, edit.draft.end_time, SEGMENT_SHAPE[draftRole], 'var(--chakra-colors-m3-onSurface)', 4)}
        <Box
          ref={windowRef}
          data-testid="overview-window"
          position="absolute"
          top={`${WINDOW_INSET_PX}px`}
          bottom={`${WINDOW_INSET_PX}px`}
          minW="22px"
          borderRadius={`${12 - WINDOW_INSET_PX}px`}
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
