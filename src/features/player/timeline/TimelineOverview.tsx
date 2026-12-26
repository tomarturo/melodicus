import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { Box, Flex, Icon, IconButton } from '@chakra-ui/react';
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from '@phosphor-icons/react';
import type { EditSession } from '../loopSession';
import type { TimelineLoop } from './LoopTimeline';
import { MAX_VISIBLE_DEPTH, MAX_ZOOM_LEVEL, nestDepths, nestingFocus, outermostLoopAt, timeToX, xToTime } from './timelineGeometry';
import { overviewMarkStyle } from './loopStyles';
import { onScrollFrame } from './onScrollFrame';
import type { TimelineView } from './useTimelineView';

interface TimelineOverviewProps {
  view: TimelineView;
  loops: TimelineLoop[];
  selectedId: string | null;
  edit: EditSession | null;
  /** A tap on a loop's mark while zoomed all the way out: show and play that loop. */
  onPickLoop: (loop: TimelineLoop) => void;
}

/** How near a mark, in pixels, a tap still lands on it. */
const TAP_SLOP_PX = 8;


/**
 * A mark's height by how deeply it's drawn, as the timeline insets its
 * blocks: a solo stands out above and below its parts. Six pixels is the
 * least that still reads as a shape; deeper loops aren't drawn here, as on
 * the timeline (MAX_VISIBLE_DEPTH).
 */
const MARK_HEIGHTS = [16, 10, 6];

/**
 * The whole song in miniature, which doubles as the timeline's scroll bar:
 * the loops as marks in their families' hues, shorter the more deeply they're nested
 * (the selected one at full strength, the edited one in ink, with a ring), and a
 * window over the part the timeline shows. Drag the window, or press
 * anywhere on the bar, to scroll there. Zoom out and in sit at either end.
 * Zoomed all the way out the timeline shows everything, so there's no window:
 * a tap there zooms in instead, onto the outermost loop tapped (its parts
 * are then a tap away on the timeline), or onto that point.
 */
const TimelineOverview = ({ view, loops, selectedId, edit, onPickLoop }: TimelineOverviewProps) => {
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

  /** Zoomed all the way out: a tap picks the loop there, or zooms in on that point of the song. */
  const zoomInAt = (clientX: number) => {
    const bar = barRef.current?.getBoundingClientRect();
    if (!bar || !scale || bar.width === 0) return;
    const time = Math.min(Math.max(((clientX - bar.left) / bar.width) * scale.duration, 0), scale.duration);
    const loop = edit ? null : outermostLoopAt(loops, time, (TAP_SLOP_PX / bar.width) * scale.duration);
    if (loop) onPickLoop(loop);
    else view.zoomBy(1, { anchorTime: time, anchorOffset: scale.viewWidth / 2 });
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (zoomedOut) {
      // A tap, on release, so a swipe across the bar doesn't count.
      grab.current = null;
      tapAt.current = { pointerId: event.pointerId, x: event.clientX };
      return;
    }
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
  const tapAt = useRef<{ pointerId: number; x: number } | null>(null);
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const tap = tapAt.current;
    tapAt.current = null;
    grab.current = null;
    if (tap && tap.pointerId === event.pointerId && Math.abs(event.clientX - tap.x) <= TAP_SLOP_PX) zoomInAt(event.clientX);
  };
  const onPointerEnd = () => {
    grab.current = null;
    tapAt.current = null;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!scroller || !scale || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    scroller.scrollLeft += (event.key === 'ArrowLeft' ? -1 : 1) * scale.viewWidth * 0.25;
    view.handsOn();
  };

  const others = useMemo(() => (edit ? loops.filter((loop) => loop.id !== edit.sectionId) : loops), [loops, edit]);
  const draft = edit ? { ...edit.draft, id: 'draft' } : null;
  const marks: (Pick<TimelineLoop, 'id' | 'start_time' | 'end_time'> & { family?: TimelineLoop['family'] })[] = draft ? [...others, draft] : others;
  const isMarked = (id: string) => (edit ? id === 'draft' : id === selectedId);
  // The loops inside the selected one, which stay in view over its mark.
  const insideSelected = useMemo(() => {
    const outer = edit ? undefined : loops.find((loop) => loop.id === selectedId);
    if (!outer) return new Set<string>();
    const length = outer.end_time - outer.start_time;
    return new Set(
      loops
        .filter((loop) => loop !== outer && loop.start_time >= outer.start_time && loop.end_time <= outer.end_time && loop.end_time - loop.start_time < length)
        .map((loop) => loop.id),
    );
  }, [loops, selectedId, edit]);
  // The same depths as the timeline, from the same focus: the other loops
  // keep theirs while a draft moves, and the draft takes the depth it would
  // have if saved, but is always drawn.
  const focus = useMemo(() => nestingFocus(loops, selectedId), [loops, selectedId]);
  const depths = useMemo(() => nestDepths(others, focus), [others, focus]);
  const depthOf = (id: string) =>
    draft && id === 'draft' ? Math.min(nestDepths([...others, draft], focus).get('draft') ?? 0, MAX_VISIBLE_DEPTH) : (depths.get(id) ?? 0);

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
        // The loop blocks' and the band's corners, and flat: a border, no shadow.
        borderRadius="m3.medium"
        border="1px solid"
        borderColor="hairline.strong"
        overflow="hidden"
        cursor={duration > 0 ? 'pointer' : 'default'}
        sx={{ touchAction: 'none', '&:focus-visible': { outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '2px' } }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {duration > 0 &&
          marks.map((loop) => {
            const marked = isMarked(loop.id);
            const depth = depthOf(loop.id);
            if (depth > MAX_VISIBLE_DEPTH) return null;
            const height = MARK_HEIGHTS[depth]!;
            return (
              <Box
                key={loop.id}
                data-overview-mark={loop.id}
                aria-hidden
                position="absolute"
                top="50%"
                minW="4px"
                borderRadius="m3.full"
                pointerEvents="none"
                style={{
                  left: `${(loop.start_time / duration) * 100}%`,
                  width: `${((loop.end_time - loop.start_time) / duration) * 100}%`,
                  height: `${height}px`,
                  marginTop: `${-height / 2}px`,
                  // Selection is colour, an edge and a ring in the panel's colour, not
                  // height: height says how deeply a loop is nested. The draft has
                  // no family yet: it's drawn in ink, as selected.
                  ...(loop.family
                    ? overviewMarkStyle(loop.family, {
                        selected: marked,
                        hasParts: marked && insideSelected.size > 0,
                        insideSelected: insideSelected.has(loop.id),
                      })
                    : { backgroundColor: 'var(--chakra-colors-m3-onSurface)', boxShadow: '0 0 0 1.5px var(--chakra-colors-m3-surface)' }),
                  // Parts in front of the loops they're in; the draft on top.
                  zIndex: loop.id === 'draft' ? 10 : depth,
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
          // Inside the bar's 1px border, so 1px tighter than its corners.
          borderRadius="calc(var(--chakra-radii-m3-medium) - 1px)"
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
