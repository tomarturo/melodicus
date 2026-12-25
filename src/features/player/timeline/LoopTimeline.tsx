import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Box } from '@chakra-ui/react';
import { loopEdgeSelected, loopInk } from '../../../theme/loopColors';
import { SPRING_DURATION, SPRING_EASING } from '../../../theme/motion';
import { formatClock } from '../../../utils/formatTime';
import type { Section } from '../../sections/types';
import type { LoopFamily } from '../loopFamilies';
import type { EditSession, LoopSession } from '../loopSession';
import type { PlayerController } from '../playerController';
import {
  MAX_VISIBLE_DEPTH,
  dragHandle,
  dragLoop,
  hitLoop,
  loopsAround,
  loopsWithHiddenParts,
  nestDepths,
  nestInsetPx,
  nestingFocus,
  pxPerSec,
  snapEdges,
  tickSpacing,
  tilesInView,
  timeToX,
  xToTime,
  type DragResult,
} from './timelineGeometry';
import { loopBlockStyle } from './loopStyles';
import { onScrollFrame } from './onScrollFrame';
import type { TimelineView } from './useTimelineView';

/** A saved loop with the CSS colour it's drawn in. */
/** A saved loop, with its family (loopFamilies) and that family's solid colour, for marks such as a card's square. */
export type TimelineLoop = Section & { color: string; family: LoopFamily };

interface LoopTimelineProps {
  view: TimelineView;
  controller: PlayerController;
  session: LoopSession;
  /** The saved loops in start-time order, coloured. */
  loops: TimelineLoop[];
  selectedId: string | null;
  edit: EditSession | null;
  /** The family hue of the loop being edited. */
  draftHue: number;
}

// Room above the loops for the time bubbles, and below them for the ruler's labels.
const TOP_PX = 34;
/** The fades at either edge of the view, while there's more track that way. */
const EDGE_FADE_PX = 44;
const BOTTOM_PX = 28;
// The ruler is drawn in tiles this wide; see tilesInView.
const TILE_PX = 512;
// A press that moves further than this is a swipe, not a tap.
const TAP_SLOP_PX = 8;
// Dragging within this far of the view's edge scrolls it, up to the speed below (px a frame).
const EDGE_ZONE_PX = 36;
const EDGE_SPEED_PX = 14;
// The keyboard moves a handle this far, or a second with Shift.
const NUDGE_SECONDS = 0.1;

export const TICK_COLOR = 'var(--chakra-colors-tick)';
/** A loop's colour, mixed with transparency: how blocks are filled. */
export const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

type Drag = { pointerId: number; handle: 'start' | 'end' | 'body' | 'playhead'; grabOffset: number; snappedTo: number | null; clientX: number };
type Press = { pointerId: number; x: number; y: number; scrollLeft: number };

/**
 * The song's timeline: a ruler, the saved loops as coloured blocks (loops
 * inside a longer one inset, so the outer one shows above and below), and the
 * playhead. It scrolls sideways natively, so swipes keep their momentum.
 *
 * Taps follow LoopSession.tapTimeline. The playhead's time can be grabbed and
 * dragged to scrub, inside the selected or edited loop (LoopSession.scrubRange).
 * While a loop is edited, its handles and body can be dragged, snapping to the
 * other loops' edges and the song's ends; the other loops fade back.
 */
const LoopTimeline = ({ view, controller, session, loops, selectedId, edit, draftHue }: LoopTimelineProps) => {
  const draftColor = loopInk(draftHue);
  const { scale, level, width, scroller } = view;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const press = useRef<Press | null>(null);
  const [activeHandle, setActiveHandle] = useState<Drag['handle'] | null>(null);
  const [snappedTo, setSnappedTo] = useState<number | null>(null);
  const [tiles, setTiles] = useState({ first: 0, last: 0 });
  // The loop under a mouse pointer, whose edge darkens.
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const pps = scale ? pxPerSec(scale, level) : 1;
  const scrub = session.scrubRange();
  const x = (time: number) => (scale ? timeToX(time, scale, level) : 0);
  const duration = scale?.duration ?? 0;

  // Nesting is drawn from a focus: the selected loop, or the loop it's in
  // (see nestDepths). In edit mode the other loops keep the depths they'd
  // have without the draft, so they don't jump about as it moves; the draft
  // is drawn on top.
  const others = useMemo(() => (edit ? loops.filter((loop) => loop.id !== edit.sectionId) : loops), [loops, edit]);
  const focus = useMemo(() => nestingFocus(loops, selectedId), [loops, selectedId]);
  const depths = useMemo(() => nestDepths(others, focus), [others, focus]);
  const withHiddenParts = useMemo(() => loopsWithHiddenParts(others, depths), [others, depths]);
  // The frames around the focus, drawn full height behind it, go unlabelled:
  // their names would sit on the focus's.
  const frames = useMemo(() => loopsAround(others, focus), [others, focus]);
  // Each level's inset, from the band's height, so the levels fit a short timeline.
  const [bandHeight, setBandHeight] = useState(0);
  useEffect(() => {
    const band = bandRef.current;
    if (!band) return undefined;
    const observer = new ResizeObserver(() => setBandHeight(band.getBoundingClientRect().height));
    observer.observe(band);
    return () => observer.disconnect();
  }, []);
  const insetPx = nestInsetPx(bandHeight);

  // Only the ruler's tiles near the view exist, and the edge fades show
  // when there's more track to either side.
  useEffect(() => {
    if (!scroller || !scale) return undefined;
    const update = () => {
      const next = tilesInView({ scrollLeft: scroller.scrollLeft, viewWidth: scale.viewWidth, contentWidth: width, tileWidth: TILE_PX });
      setTiles((before) => (before.first === next.first && before.last === next.last ? before : next));
      const wrapper = wrapperRef.current;
      if (wrapper) {
        wrapper.toggleAttribute('data-more-left', scroller.scrollLeft > 4);
        wrapper.toggleAttribute('data-more-right', scroller.scrollLeft + scale.viewWidth < width - 4);
      }
    };
    update();
    return onScrollFrame(scroller, update);
  }, [scroller, scale, width]);

  // The playhead moves with playback outside React.
  const place = useRef<(time: number) => void>(() => {});
  place.current = (time: number) => {
    if (!scale) return;
    if (playheadRef.current) playheadRef.current.style.transform = `translateX(${timeToX(time, scale, level)}px)`;
    const clock = clockRef.current;
    if (clock) {
      clock.textContent = formatClock(time, { tenths: true });
      clock.setAttribute('aria-valuenow', String(Math.round(time * 10) / 10));
      clock.setAttribute('aria-valuetext', formatClock(time));
    }
  };
  useLayoutEffect(() => place.current(controller.getTime()), [controller, scale, level]);
  useEffect(() => controller.subscribeTime((time) => place.current(time)), [controller]);

  // Pinch and ctrl+wheel (a trackpad pinch) zoom, holding the point between
  // the fingers, or under the pointer, still.
  useEffect(() => {
    if (!scroller) return undefined;
    let pinch: number | null = null;
    let wheel = 0;
    const anchorAt = (clientX: number) => {
      const offset = clientX - scroller.getBoundingClientRect().left;
      const s = view.scale;
      if (!s) return undefined;
      return { anchorTime: xToTime(scroller.scrollLeft + offset, s, view.level), anchorOffset: offset };
    };
    const spread = (touches: TouchList) =>
      Math.hypot(touches[0]!.clientX - touches[1]!.clientX, touches[0]!.clientY - touches[1]!.clientY);
    const onTouchStart = (event: TouchEvent) => {
      pinch = event.touches.length === 2 ? spread(event.touches) : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 2 || pinch === null) return;
      event.preventDefault();
      const distance = spread(event.touches);
      const step = distance / pinch > 1.35 ? 1 : distance / pinch < 0.74 ? -1 : 0;
      if (!step) return;
      view.zoomBy(step, anchorAt((event.touches[0]!.clientX + event.touches[1]!.clientX) / 2));
      pinch = distance;
    };
    const onTouchEnd = () => {
      pinch = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      wheel += event.deltaY;
      if (Math.abs(wheel) < 40) return;
      view.zoomBy(wheel < 0 ? 1 : -1, anchorAt(event.clientX));
      wheel = 0;
    };
    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('touchend', onTouchEnd, { passive: true });
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('touchend', onTouchEnd);
      scroller.removeEventListener('wheel', onWheel);
    };
  }, [scroller, view]);

  const timeAt = (clientX: number) => {
    const left = trackRef.current?.getBoundingClientRect().left ?? 0;
    return scale ? xToTime(clientX - left, scale, level) : 0;
  };

  const applyDrag = (result: DragResult, current: Drag) => {
    session.moveDraft(result);
    if (result.snappedTo !== null && result.snappedTo !== current.snappedTo) navigator.vibrate?.(8);
    current.snappedTo = result.snappedTo;
    setSnappedTo(result.snappedTo);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // The playhead's time, grabbed: it follows the finger from where it was
    // held, rather than jumping its middle to it.
    if (scale && target.closest('[data-playhead-grip]')) {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = {
        pointerId: event.pointerId,
        handle: 'playhead',
        grabOffset: timeAt(event.clientX) - controller.getTime(),
        snappedTo: null,
        clientX: event.clientX,
      };
      setActiveHandle('playhead');
      view.setDragging(true);
      scrollAtEdges();
      return;
    }
    const handle = target.closest<HTMLElement>('[data-handle]')?.dataset.handle as 'start' | 'end' | undefined;
    const onDraft = target.closest('[data-draft]') !== null;
    if (edit && (handle || onDraft)) {
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = {
        pointerId: event.pointerId,
        handle: handle ?? 'body',
        grabOffset: timeAt(event.clientX) - edit.draft.start_time,
        snappedTo: null,
        clientX: event.clientX,
      };
      setActiveHandle(handle ?? 'body');
      view.setDragging(true);
      scrollAtEdges();
      return;
    }
    press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, scrollLeft: scroller?.scrollLeft ?? 0 };
  };

  /** The drag, with the finger at clientX. */
  const dragTo = useRef<(clientX: number) => void>(() => {});
  dragTo.current = (clientX: number) => {
    const current = drag.current;
    if (!current || !scale) return;
    current.clientX = clientX;
    if (current.handle === 'playhead') {
      session.scrubTo(timeAt(clientX) - current.grabOffset);
      return;
    }
    if (!edit) return;
    const context = { duration, edges: snapEdges(loops, edit.sectionId, duration), pxPerSecond: pps };
    const time = timeAt(clientX);
    applyDrag(
      current.handle === 'body'
        ? dragLoop(time, current.grabOffset, edit.draft, context)
        : dragHandle(current.handle, time, edit.draft, context),
      current,
    );
  };

  /** While dragging, a finger held near either edge of the view scrolls it, so a loop can be stretched past what's in view. */
  const scrollAtEdges = () => {
    const step = () => {
      const current = drag.current;
      if (!current || !scroller) return;
      const { left, right } = scroller.getBoundingClientRect();
      const depth =
        current.clientX < left + EDGE_ZONE_PX
          ? -(left + EDGE_ZONE_PX - current.clientX)
          : current.clientX > right - EDGE_ZONE_PX
            ? current.clientX - (right - EDGE_ZONE_PX)
            : 0;
      if (depth !== 0) {
        const before = scroller.scrollLeft;
        scroller.scrollLeft += Math.sign(depth) * Math.min(EDGE_SPEED_PX, Math.ceil((Math.abs(depth) / EDGE_ZONE_PX) * EDGE_SPEED_PX));
        if (scroller.scrollLeft !== before) dragTo.current(current.clientX);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  /** The loop a tap at this point would pick, in view mode (see hitLoop). */
  const loopAt = (clientX: number, clientY: number) => {
    const band = bandRef.current?.getBoundingClientRect();
    if (edit || !band || !scale) return null;
    return hitLoop({ time: timeAt(clientX), y: clientY - band.top }, { loops, bandHeight: band.height, selectedId, pxPerSecond: pps, depths, insetPx });
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current && drag.current.pointerId === event.pointerId) {
      dragTo.current(event.clientX);
      return;
    }
    // A mouse over a loop darkens its edge: the loop a click there would pick.
    if (event.pointerType === 'mouse' && !press.current) {
      const id = loopAt(event.clientX, event.clientY)?.id ?? null;
      if (id !== hoveredId) setHoveredId(id);
    }
    const pressed = press.current;
    if (pressed && pressed.pointerId === event.pointerId) {
      if (Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > TAP_SLOP_PX) press.current = null;
    }
  };

  const endDrag = () => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    setActiveHandle(null);
    setSnappedTo(null);
    view.setDragging(false);
    if (current.handle === 'playhead') session.endScrub();
    else session.endMove();
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) {
      endDrag();
      return;
    }
    const pressed = press.current;
    press.current = null;
    if (!pressed || pressed.pointerId !== event.pointerId || !scale) return;
    // A swipe that scrolled the track isn't a tap, even if the finger came back.
    if (Math.abs((scroller?.scrollLeft ?? 0) - pressed.scrollLeft) > 2) return;
    const time = timeAt(event.clientX);
    const hit = loopAt(event.clientX, event.clientY);
    session.tapTimeline(time, hit ? (loops.find((loop) => loop.id === hit.id) ?? null) : null);
  };

  const onPointerCancel = () => {
    press.current = null;
    endDrag();
  };

  /** The playhead from the keyboard: a second a press, five with Shift. */
  const onPlayheadKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = (event.shiftKey ? 5 : 1) * (event.key === 'ArrowLeft' ? -1 : 1);
    session.scrubTo(controller.getTime() + step);
    session.endScrub();
  };

  const onHandleKey = (handle: 'start' | 'end') => (event: KeyboardEvent<HTMLDivElement>) => {
    if (!edit || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    const step = (event.shiftKey ? 1 : NUDGE_SECONDS) * (event.key === 'ArrowLeft' ? -1 : 1);
    const from = handle === 'start' ? edit.draft.start_time : edit.draft.end_time;
    // No snapping from the keyboard: each press moves exactly one step.
    session.moveDraft(dragHandle(handle, from + step, edit.draft, { duration, edges: [], pxPerSecond: pps }));
    session.endMove();
  };

  const block = (loop: Pick<Section, 'start_time' | 'end_time'>) => ({
    left: `${x(loop.start_time)}px`,
    width: `${Math.max(4, (loop.end_time - loop.start_time) * pps)}px`,
  });

  return (
    <Box
      ref={wrapperRef}
      position="relative"
      h="100%"
      sx={{
        // Fades at either edge while there's more track that way.
        '&::before, &::after': {
          content: '""',
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: `${EDGE_FADE_PX}px`,
          pointerEvents: 'none',
          opacity: 0,
          transition: 'opacity 0.25s',
          zIndex: 7,
        },
        '&::before': { left: 0, bgGradient: 'linear(to-r, m3.surface 20%, transparent)' },
        '&::after': { right: 0, bgGradient: 'linear(to-l, m3.surface 20%, transparent)' },
        '&[data-more-left]::before, &[data-more-right]::after': { opacity: 1 },
      }}
    >
      <Box
        ref={view.scrollRef}
        id="loop-timeline"
        role="group"
        aria-label="Song timeline"
        data-testid="loop-timeline"
        h="100%"
        overflowX="auto"
        overflowY="hidden"
        overscrollBehaviorX="contain"
        // Native sideways scrolling, so swipes keep their momentum; no vertical
        // scroll, text selection or callout. Pinch is handled here.
        sx={{
          touchAction: 'pan-x',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          WebkitTouchCallout: 'none',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        <Box
          ref={trackRef}
          position="relative"
          h="100%"
          minW="100%"
          w={`${width}px`}
          cursor="pointer"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onPointerLeave={() => setHoveredId(null)}
        >
          {scale && (
            <Ruler first={tiles.first} last={tiles.last} width={width} scale={scale} level={level} pps={pps} />
          )}
          <Box ref={bandRef} position="absolute" top={`${TOP_PX}px`} bottom={`${BOTTOM_PX}px`} left="0" right="0">
            {scale &&
              others.map((loop) => {
                const depth = depths.get(loop.id) ?? 0;
                // Deeper than this waits for a tap to move the focus down.
                if (depth > MAX_VISIBLE_DEPTH) return null;
                const colors = loopBlockStyle(loop.family, {
                  selected: !edit && loop.id === selectedId,
                  hovered: !edit && loop.id === hoveredId,
                });
                return (
                  <Box
                    key={loop.id}
                    data-loop-id={loop.id}
                    aria-hidden
                    position="absolute"
                    top={`${depth * insetPx}px`}
                    bottom={`${depth * insetPx}px`}
                    zIndex={depth}
                    borderRadius="m3.medium"
                    pointerEvents="none"
                    opacity={edit ? 0.4 : 1}
                    borderStyle="solid"
                    boxShadow="segment"
                    // Translucent, so the ticks show through.
                    transition="background-color 200ms, border-color 200ms, opacity 200ms"
                    style={{ ...block(loop), ...colors }}
                  >
                    {!frames.has(loop.id) && (loop.end_time - loop.start_time) * pps >= LABEL_MIN_PX && (
                      <LoopLabel name={loop.name || 'Unnamed'} color={loopInk(loop.family.hue)} isSelected={!edit && loop.id === selectedId} />
                    )}
                    {withHiddenParts.has(loop.id) && (loop.end_time - loop.start_time) * pps >= 24 && (
                      <MoreInside color={loopEdgeSelected(loop.family.hue)} />
                    )}
                  </Box>
                );
              })}
            {scale && edit && (
              <Box
                data-draft
                data-testid="loop-draft"
                position="absolute"
                top="0"
                bottom="0"
                zIndex={5}
                borderRadius="m3.medium"
                cursor={activeHandle === 'body' ? 'grabbing' : 'grab'}
                sx={{ touchAction: 'none' }}
                borderStyle="solid"
                // Drawn as the selected loop is, in the family it would join.
                style={{ ...block(edit.draft), ...loopBlockStyle({ hue: draftHue, role: 'child', alt: false }, { selected: true }) }}
              >
                {(['start', 'end'] as const).map((handle) => (
                  <Handle
                    key={handle}
                    handle={handle}
                    color={draftColor}
                    time={handle === 'start' ? edit.draft.start_time : edit.draft.end_time}
                    duration={duration}
                    isActive={activeHandle === handle}
                    onKeyDown={onHandleKey(handle)}
                  />
                ))}
              </Box>
            )}
            {scale && snappedTo !== null && (
              <Box
                data-testid="snap-guide"
                position="absolute"
                top="-8px"
                bottom="-8px"
                w="0"
                ml="-1px"
                borderLeft="2px dashed"
                borderColor="m3.onSurface"
                zIndex={6}
                pointerEvents="none"
                style={{ left: `${x(snappedTo)}px` }}
              />
            )}
          </Box>
          <Box
            ref={playheadRef}
            data-testid="playhead"
            position="absolute"
            top={`${TOP_PX - 4}px`}
            bottom={`${BOTTOM_PX}px`}
            left="0"
            w="2px"
            ml="-1px"
            bg="m3.onSurface"
            borderRadius="1px"
            zIndex={4}
            pointerEvents="none"
            visibility={scale ? 'visible' : 'hidden'}
          >
            {/* The time, which is also the grip: dragged, it scrubs. */}
            <Box
              ref={clockRef}
              as="b"
              data-playhead-grip
              role="slider"
              tabIndex={0}
              aria-label="Playhead"
              aria-valuemin={scrub.min}
              aria-valuemax={scrub.max}
              aria-orientation="horizontal"
              position="absolute"
              bottom="100%"
              left="1px"
              transform="translateX(-50%)"
              bg="m3.onSurface"
              color="m3.surface"
              fontSize="13px"
              fontWeight="600"
              lineHeight="1.4"
              px="9px"
              py="3px"
              borderRadius="m3.full"
              whiteSpace="nowrap"
              pointerEvents="auto"
              cursor={activeHandle === 'playhead' ? 'grabbing' : 'grab'}
              onKeyDown={onPlayheadKey}
              sx={{
                fontVariantNumeric: 'tabular-nums',
                touchAction: 'none',
                // Held, it grows a little, on the same spring as the buttons.
                scale: activeHandle === 'playhead' ? '1.12' : '1',
                transformOrigin: 'bottom center',
                transition: `scale ${SPRING_DURATION} ${SPRING_EASING}`,
                '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                // A finger-sized target around the small pill, short of the loops below it.
                '&::before': { content: '""', position: 'absolute', inset: '-10px -10px -4px' },
                _focusVisible: { outline: '2px solid', outlineColor: 'm3.primary', outlineOffset: '2px' },
              }}
            />
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

interface HandleProps {
  handle: 'start' | 'end';
  color: string;
  time: number;
  duration: number;
  isActive: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/** The grip's two lines and the gap between them, in whole px. */
const GRIP_LINE = 2;
const GRIP_WIDTH = GRIP_LINE * 2 + 4;

/**
 * One of the draft's edges: a thin line with a grip tab on its outside,
 * bigger while held, and a wide invisible hit area for fingers. A slider for
 * keyboards and screen readers (arrows move it a tenth of a second, Shift a
 * whole one).
 */
const Handle = ({ handle, color, time, duration, isActive, onKeyDown }: HandleProps) => {
  const isEnd = handle === 'end';
  const clock = formatClock(time, { tenths: true });
  return (
    <Box
      data-handle={handle}
      role="slider"
      tabIndex={0}
      aria-label={isEnd ? 'Loop end' : 'Loop start'}
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={time}
      aria-valuetext={clock}
      onKeyDown={onKeyDown}
      position="absolute"
      top="0"
      bottom="0"
      left={isEnd ? '100%' : '0'}
      w="3px"
      ml="-1.5px"
      borderRadius="2px"
      cursor="ew-resize"
      zIndex={2}
      sx={{
        touchAction: 'none',
        // A finger-sized hit area around the line.
        '&::after': { content: '""', position: 'absolute', top: '-4px', bottom: '-4px', left: '-20px', right: '-20px' },
        '&:focus-visible': { outline: '3px solid', outlineColor: 'm3.primary', outlineOffset: '4px' },
      }}
      style={{ backgroundColor: color }}
    >
      <GripTab isEnd={isEnd} isActive={isActive} color={color} />
      {isActive && (
        <Box
          as="span"
          position="absolute"
          bottom="calc(100% + 4px)"
          left="50%"
          transform="translateX(-50%)"
          color="white"
          px="8px"
          py="3px"
          borderRadius="m3.full"
          fontSize="13px"
          fontWeight="600"
          whiteSpace="nowrap"
          pointerEvents="none"
          sx={{ fontVariantNumeric: 'tabular-nums' }}
          style={{ backgroundColor: color }}
        >
          {clock}
        </Box>
      )}
    </Box>
  );
};

interface RulerProps {
  first: number;
  last: number;
  width: number;
  scale: NonNullable<TimelineView['scale']>;
  level: number;
  pps: number;
}

/** The ruler, tile by tile: ticks across the band (every other one taller) and time labels under it. */
const Ruler = ({ first, last, width, scale, level, pps }: RulerProps) => {
  const { tick, label } = tickSpacing(pps);
  const tiles = [];
  for (let index = first; index <= last; index += 1) {
    const left = index * TILE_PX;
    const right = Math.min(width, left + TILE_PX);
    const lines = [];
    const labels = [];
    // Ticks whose position falls in this tile; one on the boundary belongs to the tile after it.
    for (let k = Math.max(0, Math.ceil(xToTime(left, scale, level) / tick - 1e-9)); ; k += 1) {
      const time = k * tick;
      if (time > scale.duration + 1e-9) break;
      const at = timeToX(time, scale, level) - left;
      if (at >= right - left) break;
      if (at < 0) continue;
      const tall = k % 2 === 0;
      lines.push(<line key={k} x1={at} x2={at} y1={tall ? '32%' : '42%'} y2={tall ? '68%' : '58%'} />);
      if (Math.abs(time / label - Math.round(time / label)) < 1e-9) {
        labels.push(
          <Box
            key={k}
            as="span"
            position="absolute"
            top="calc(100% + 7px)"
            transform="translateX(-50%)"
            fontSize="13px"
            lineHeight="1"
            color="m3.onSurfaceVariant"
            whiteSpace="nowrap"
            sx={{ fontVariantNumeric: 'tabular-nums' }}
            style={{ left: `${at}px` }}
          >
            {formatClock(time)}
          </Box>,
        );
      }
    }
    tiles.push(
      <Box
        key={index}
        aria-hidden
        position="absolute"
        top={`${TOP_PX}px`}
        bottom={`${BOTTOM_PX}px`}
        pointerEvents="none"
        style={{ left: `${left}px`, width: `${right - left}px` }}
      >
        <svg width="100%" height="100%" style={{ display: 'block', overflow: 'visible' }}>
          <g stroke={TICK_COLOR} strokeWidth="1" strokeLinecap="round">
            {lines}
          </g>
        </svg>
        {labels}
      </Box>,
    );
  }
  return <>{tiles}</>;
};

/**
 * A handle's grip: a tab on the outside of the loop's edge, rounder away from
 * the loop, with two grip lines. Bigger while held. Also drawn by the home
 * page's pictures.
 */
export const GripTab = ({ isEnd, isActive = false, color }: { isEnd: boolean; isActive?: boolean; color: string }) => {
  const tabWidth = isActive ? 20 : 16;
  const gripLeft = (tabWidth - GRIP_WIDTH) / 2;
  return (
    <Box
      as="i"
      position="absolute"
      top="50%"
      transform="translateY(-50%)"
      w={`${tabWidth}px`}
      h={isActive ? '58px' : '48px'}
      // A tab on the outside of the line: rounder away from the loop.
      borderLeftRadius={isEnd ? 'm3.extraSmall' : 'm3.medium'}
      borderRightRadius={isEnd ? 'm3.medium' : 'm3.extraSmall'}
      boxShadow="0 1px 3px rgb(0 0 0 / 0.25)"
      transition="width 0.3s cubic-bezier(0.34, 1.56, 0.64, 1), height 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)"
      sx={{
        [isEnd ? 'left' : 'right']: '-1px',
        // Two grip lines, each its own solid box at a whole-px offset. A
        // box is snapped to whole device pixels, so both lines come out the
        // same width wherever the tab lands (a gradient stripe at a
        // fractional x does not).
        '&::before, &::after': {
          content: '""',
          position: 'absolute',
          top: '15px',
          bottom: '15px',
          width: `${GRIP_LINE}px`,
          borderRadius: 'm3.full',
          bg: 'white',
          opacity: 0.9,
        },
        '&::before': { left: `${gripLeft}px` },
        '&::after': { left: `${gripLeft + GRIP_WIDTH - GRIP_LINE}px` },
      }}
      style={{ backgroundColor: color }}
    />
  );
};

/** The narrowest block that gets its name. */
const LABEL_MIN_PX = 44;

/**
 * A loop's name, at its top left. It keeps to the view's left edge as the
 * timeline scrolls, until the loop's own end pushes it off, and is cut short
 * to fit the loop.
 */
const LoopLabel = ({ name, color, isSelected }: { name: string; color: string; isSelected: boolean }) => (
  <Box
    as="span"
    data-loop-label
    display="block"
    position="sticky"
    // Clear of the fade at the view's left edge (EDGE_FADE_PX).
    left={`${EDGE_FADE_PX - 4}px`}
    w="fit-content"
    maxW="calc(100% - 12px)"
    mt="2px"
    ml="6px"
    overflow="hidden"
    textOverflow="ellipsis"
    whiteSpace="nowrap"
    fontSize="11px"
    lineHeight="13px"
    fontWeight={isSelected ? 700 : 600}
    style={{ color }}
  >
    {name}
  </Box>
);

/**
 * Three dots along a loop's foot: there are loops inside it, nested deeper
 * than the timeline draws from here. A tap on it shows them.
 */
const MoreInside = ({ color }: { color: string }) => (
  <Box
    data-more-inside
    position="absolute"
    left="50%"
    bottom="4px"
    transform="translateX(-50%)"
    display="flex"
    gap="3px"
  >
    {[0, 1, 2].map((dot) => (
      <Box key={dot} boxSize="3px" borderRadius="full" style={{ backgroundColor: color }} />
    ))}
  </Box>
);

export default LoopTimeline;
