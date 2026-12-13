import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LoopTimes } from '../../sections/types';
import type { PlayerController } from '../playerController';
import { followScrollLeft } from './timelineLogic';
import {
  MAX_ZOOM_LEVEL,
  contentWidth,
  timeToX,
  xToTime,
  zoomAnchor,
  zoomScroll,
  zoomToFit,
  type Scale,
} from './timelineGeometry';

/** Space before 0:00 and after the song's end, so the handles and the time bubble there aren't cut off. */
export const TRACK_PAD = 34;
/** After a swipe, scroll or zoom by hand, the timeline waits this long before following the playhead again. */
const HANDS_OFF_MS = 2500;

/** Where to hold still while zooming: this time, this many px from the view's left edge. */
export interface ZoomAnchor {
  anchorTime: number;
  anchorOffset: number;
}

export interface TimelineView {
  /** Put on the scrolling element. */
  scrollRef: (element: HTMLDivElement | null) => void;
  scroller: HTMLDivElement | null;
  /** The track's layout, or null until its width and the song's length are known. */
  scale: Scale | null;
  level: number;
  /** The track's full width at the current zoom. */
  width: number;
  /** Zooms in (+1) or out (-1), holding the anchor still: by default the playhead if it's in view, else the middle. */
  zoomBy: (delta: number, anchor?: ZoomAnchor) => void;
  /** Zooms to fit a loop and centres it, or zooms all the way out for null. */
  focus: (target: LoopTimes | null) => void;
  /** Call when someone scrolls or drags by hand: following the playhead pauses for a moment. */
  handsOn: () => void;
  /** While a handle or loop is dragged, the view doesn't move under the finger. */
  setDragging: (dragging: boolean) => void;
}

/**
 * The timeline's zoom and scroll. The scroll position lives in the DOM, not in
 * React state, so swiping doesn't re-render; the overview and the ruler
 * listen to the element's scroll events. While playing, the view pages along
 * with the playhead (see followScrollLeft), except just after someone has
 * moved it by hand. Play, Restart and selecting a loop bring it back at once.
 */
export function useTimelineView(controller: PlayerController, duration: number): TimelineView {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [viewWidth, setViewWidth] = useState(0);
  const [level, setLevel] = useState(0);

  const scale = useMemo<Scale | null>(
    () => (viewWidth > 0 && duration > 0 ? { viewWidth, duration, pad: TRACK_PAD } : null),
    [viewWidth, duration],
  );
  const width = scale ? contentWidth(scale, level) : 0;

  // The latest values for callbacks that outlive a render.
  const current = useRef({ scale, level, scroller });
  current.current = { scale, level, scroller };
  const handsOffAt = useRef(0);
  const dragging = useRef(false);
  // A scroll position to apply once the track has been laid out at a new zoom.
  const pendingScroll = useRef<number | null>(null);
  // A focus asked for before the track could be measured.
  const pendingFocus = useRef<{ target: LoopTimes | null } | null>(null);
  const laidOut = useRef<{ scale: Scale; level: number } | null>(null);

  useEffect(() => {
    if (!scroller) return undefined;
    const observer = new ResizeObserver(() => setViewWidth(scroller.clientWidth));
    observer.observe(scroller);
    setViewWidth(scroller.clientWidth);
    return () => observer.disconnect();
  }, [scroller]);

  const follow = useCallback(
    (time: number) => {
      const { scale: s, level: l, scroller: element } = current.current;
      if (!s || !element || dragging.current || Date.now() < handsOffAt.current) return;
      const target = followScrollLeft({
        playheadPx: timeToX(time, s, l),
        scrollLeft: element.scrollLeft,
        viewWidth: s.viewWidth,
        contentWidth: contentWidth(s, l),
      });
      if (target !== null) element.scrollLeft = target;
    },
    [],
  );

  const focus = useCallback((target: LoopTimes | null) => {
    const { scale: s, level: l, scroller: element } = current.current;
    if (!s || !element) {
      pendingFocus.current = { target };
      return;
    }
    handsOffAt.current = 0;
    const fit = zoomToFit(target, s);
    if (fit.level === l) {
      element.scrollTo({ left: fit.scrollLeft, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      return;
    }
    pendingScroll.current = fit.scrollLeft;
    setLevel(fit.level);
  }, []);

  const zoomBy = useCallback(
    (delta: number, anchor?: ZoomAnchor) => {
      const { scale: s, level: l, scroller: element } = current.current;
      if (!s || !element) return;
      const next = Math.min(MAX_ZOOM_LEVEL, Math.max(0, l + delta));
      if (next === l) return;
      const hold = anchor ?? zoomAnchor({ playhead: controller.getTime(), scrollLeft: element.scrollLeft }, s, l);
      pendingScroll.current = zoomScroll(hold, s, next);
      handsOffAt.current = Date.now() + HANDS_OFF_MS;
      setLevel(next);
    },
    [controller],
  );

  // After a zoom, or a change of width (a phone turned sideways), put the
  // scroll position where it belongs before the browser paints.
  useLayoutEffect(() => {
    if (!scale || !scroller) return;
    if (pendingFocus.current) {
      const { target } = pendingFocus.current;
      pendingFocus.current = null;
      const fit = zoomToFit(target, scale);
      if (fit.level !== level) {
        pendingScroll.current = fit.scrollLeft;
        setLevel(fit.level);
        return;
      }
      scroller.scrollLeft = fit.scrollLeft;
    } else if (pendingScroll.current !== null) {
      scroller.scrollLeft = pendingScroll.current;
      pendingScroll.current = null;
    } else if (laidOut.current && laidOut.current.scale !== scale) {
      // Resized: keep the time at the middle of the view where it was.
      const before = laidOut.current;
      const middle = xToTime(scroller.scrollLeft + before.scale.viewWidth / 2, before.scale, before.level);
      scroller.scrollLeft = zoomScroll({ anchorTime: middle, anchorOffset: scale.viewWidth / 2 }, scale, level);
    }
    laidOut.current = { scale, level };
  }, [scale, level, scroller]);

  // Swipes, wheels and trackpads move the view by hand.
  const handsOn = useCallback(() => {
    handsOffAt.current = Date.now() + HANDS_OFF_MS;
  }, []);
  useEffect(() => {
    if (!scroller) return undefined;
    const events = ['touchstart', 'wheel'] as const;
    events.forEach((type) => scroller.addEventListener(type, handsOn, { passive: true }));
    return () => events.forEach((type) => scroller.removeEventListener(type, handsOn));
  }, [scroller, handsOn]);

  // The playhead, followed.
  useEffect(() => controller.subscribeTime(follow), [controller, follow]);

  // Play, Restart and jumping to a loop: follow again, now.
  useEffect(() => {
    let lastRequest = controller.getState().followRequest;
    return controller.subscribe(() => {
      const { followRequest } = controller.getState();
      if (followRequest === lastRequest) return;
      lastRequest = followRequest;
      handsOffAt.current = 0;
      follow(controller.getTime());
    });
  }, [controller, follow]);

  const setDragging = useCallback((value: boolean) => {
    dragging.current = value;
    if (!value) handsOffAt.current = Date.now() + HANDS_OFF_MS;
  }, []);

  return { scrollRef: setScroller, scroller, scale, level, width, zoomBy, focus, handsOn, setDragging };
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
