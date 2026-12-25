import type { LoopTimes, Section } from '../../sections/types';
import { MIN_LOOP } from '../loopLogic';

/**
 * The geometry of the loop timeline: where a second is on screen at each zoom,
 * how loops nest, which loop a tap lands on, how a dragged edge snaps, and
 * where a new loop starts. Pure functions, with no DOM, so the timeline's
 * behaviour is tested here and its component only draws.
 */

/** The loop bounds these functions need. */
export type LoopSpan = Pick<Section, 'id' | 'start_time' | 'end_time'>;

/** Zoom levels run from 0 (the whole song fits) to this; each level doubles. */
export const MAX_ZOOM_LEVEL = 6;
/** How far a loop is inset, top and bottom, for each level it's nested, at most (see nestInsetPx). */
export const NEST_INSET_PX = 18;
/** Nesting deeper than this is drawn at this depth. */
export const MAX_NEST_DEPTH = 3;
/** Levels shown below the focus (see nestDepths): its children, and theirs. Deeper loops wait for a tap. */
export const MAX_VISIBLE_DEPTH = 2;
/** A nesting step's share of the loops' band, so the levels fit a short timeline. */
const NEST_INSET_SHARE = 0.12;
/** How near, on screen, a tap or a dragged edge has to be to count as on an edge or a loop. */
export const NEAR_PX = 10;
/** A new loop's length: the seconds just played. */
export const NEW_LOOP_SECONDS = 8;
/** Zooming to a loop makes it about this share of the view's width. */
const FIT_SHARE = 0.5;
/** The slowest the track ever gets, in px per second, so a very long song still has room for its ticks. */
const MIN_PX_PER_SEC = 0.3;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
/** Times are stored to the millisecond. */
const toMs = (seconds: number) => Math.round(seconds * 1000) / 1000;
const length = (loop: LoopSpan) => loop.end_time - loop.start_time;

// ─── Scale ────────────────────────────────────────────────────────────────

/** The track's horizontal layout: `pad` px of space before 0:00 and after the end. */
export interface Scale {
  viewWidth: number;
  duration: number;
  pad: number;
}

/** Pixels per second at zoom level 0, where the whole song fits the view. */
export const fitPxPerSec = ({ viewWidth, duration, pad }: Scale): number =>
  Math.max(MIN_PX_PER_SEC, (viewWidth - 2 * pad) / duration);

/** Pixels per second at a zoom level. */
export const pxPerSec = (scale: Scale, level: number): number => fitPxPerSec(scale) * 2 ** level;

/** The track's full width at a zoom level. */
export const contentWidth = (scale: Scale, level: number): number => 2 * scale.pad + scale.duration * pxPerSec(scale, level);

/** Where a time is on the track, in px from its left end. */
export const timeToX = (time: number, scale: Scale, level: number): number => scale.pad + time * pxPerSec(scale, level);

/** The time at a position on the track, in px from its left end. Not clamped to the song. */
export const xToTime = (x: number, scale: Scale, level: number): number => (x - scale.pad) / pxPerSec(scale, level);

const clampScroll = (scrollLeft: number, scale: Scale, level: number) =>
  clamp(scrollLeft, 0, Math.max(0, contentWidth(scale, level) - scale.viewWidth));

/**
 * The zoom that shows a loop at about half the view's width, centred, or the
 * whole song (level 0) for no loop. Used when a loop is selected or opened for
 * editing.
 */
export function zoomToFit(loop: Pick<LoopSpan, 'start_time' | 'end_time'> | null, scale: Scale): { level: number; scrollLeft: number } {
  if (!loop) return { level: 0, scrollLeft: 0 };
  const span = Math.max(loop.end_time - loop.start_time, MIN_LOOP);
  const level = clamp(Math.floor(Math.log2((scale.viewWidth * FIT_SHARE) / span / fitPxPerSec(scale))), 0, MAX_ZOOM_LEVEL);
  const middle = timeToX((loop.start_time + loop.end_time) / 2, scale, level);
  return { level, scrollLeft: clampScroll(middle - scale.viewWidth / 2, scale, level) };
}

/**
 * Zooming by the buttons or a pinch: the scroll position for the new level
 * that keeps `anchorTime` at the same place on screen. The anchor is the
 * playhead when it's in view, otherwise the middle of the view (see zoomAnchor).
 */
export function zoomScroll(
  { anchorTime, anchorOffset }: { anchorTime: number; anchorOffset: number },
  scale: Scale,
  level: number,
): number {
  return clampScroll(timeToX(anchorTime, scale, level) - anchorOffset, scale, level);
}

/** What a zoom should hold still: the playhead if it's in view, else the middle of the view. */
export function zoomAnchor(
  { playhead, scrollLeft }: { playhead: number; scrollLeft: number },
  scale: Scale,
  level: number,
): { anchorTime: number; anchorOffset: number } {
  const x = timeToX(playhead, scale, level);
  if (x >= scrollLeft && x <= scrollLeft + scale.viewWidth) return { anchorTime: playhead, anchorOffset: x - scrollLeft };
  const middle = scrollLeft + scale.viewWidth / 2;
  return { anchorTime: xToTime(middle, scale, level), anchorOffset: scale.viewWidth / 2 };
}

// ─── Nesting and taps ─────────────────────────────────────────────────────

/**
 * The loop a tap on the overview at `time` lands on: the outermost loop
 * there, so a parent rather than one of its parts, which are then a tap
 * away on the timeline. A tap just beside a mark, within `slop` seconds,
 * still counts, as marks can be only a few pixels wide.
 */
export function outermostLoopAt<T extends LoopTimes>(loops: readonly T[], time: number, slop: number): T | null {
  const length = (loop: T) => loop.end_time - loop.start_time;
  const inside = loops.filter((loop) => loop.start_time <= time && time <= loop.end_time);
  const near = inside.length > 0 ? inside : loops.filter((loop) => loop.start_time - slop <= time && time <= loop.end_time + slop);
  return near.reduce<T | null>((best, loop) => (best && length(best) >= length(loop) ? best : loop), null);
}

/**
 * For each loop, how many longer loops fully contain it, up to MAX_NEST_DEPTH.
 * A solo's parts are depth 1 inside it, and are drawn inset so the solo shows
 * above and below them. Loops that only overlap aren't nested; two loops with
 * the same bounds are the same depth.
 */
export function loopDepths(loops: LoopSpan[]): Map<string, number> {
  const depths = new Map<string, number>();
  for (const loop of loops) {
    let depth = 0;
    for (const other of loops) {
      if (
        other !== loop &&
        other.start_time <= loop.start_time &&
        other.end_time >= loop.end_time &&
        length(other) > length(loop)
      ) {
        depth += 1;
      }
    }
    depths.set(loop.id, Math.min(depth, MAX_NEST_DEPTH));
  }
  return depths;
}

/** The inset per nesting level for a band this tall: NEST_INSET_PX, less on a short band. */
export const nestInsetPx = (bandHeight: number) => Math.min(NEST_INSET_PX, Math.round(bandHeight * NEST_INSET_SHARE));

const contains = (outer: LoopTimes, inner: LoopTimes) =>
  outer.start_time <= inner.start_time && outer.end_time >= inner.end_time && outer.end_time - outer.start_time > inner.end_time - inner.start_time;

/**
 * The loop the timeline's nesting is drawn from (see nestDepths): the selected loop when there
 * are loops inside it, else the loop it sits in (its parent), else none.
 */
export function nestingFocus<T extends LoopSpan>(loops: readonly T[], selectedId: string | null): T | null {
  const selected = loops.find((loop) => loop.id === selectedId);
  if (!selected) return null;
  if (loops.some((loop) => contains(selected, loop))) return selected;
  return loops.reduce<T | null>((best, loop) => (contains(loop, selected) && (!best || length(loop) < length(best)) ? loop : best), null);
}

/**
 * How deeply each loop is drawn, relative to the focus (nestingFocus): inset
 * this many steps. The
 * focus and the loops around it are drawn full height, as frames; the loops
 * inside it are inset a step for each level below it. Loops elsewhere keep
 * their own nesting. Only levels up to MAX_VISIBLE_DEPTH are drawn: deeper
 * ones show once a tap moves the focus down.
 *
 * So with Guitar solo › Solo pt 2 › Bend lick › The bend and Solo pt 2 in
 * focus, the solo and Solo pt 2 are at depth 0, Bend lick at 1, The bend at 2.
 */
export function nestDepths(loops: readonly LoopSpan[], focus: LoopTimes | null): Map<string, number> {
  const aboveFocus = focus ? loops.filter((loop) => contains(loop, focus)) : [];
  return new Map(loops.map((loop) => [loop.id, loops.filter((other) => contains(other, loop) && !aboveFocus.includes(other)).length]));
}

/**
 * The way down to the selected loop: each loop it sits inside, outermost
 * first, then the loop itself; empty for Full track. `nested` says whether
 * any loop sits inside another, which is when the path is worth showing.
 */
export function loopPath<T extends LoopSpan>(loops: readonly T[], selectedId: string | null): { nested: boolean; steps: T[] } {
  const nested = loops.some((loop) => loops.some((other) => contains(other, loop)));
  const selected = loops.find((loop) => loop.id === selectedId);
  if (!selected) return { nested, steps: [] };
  const around = loops.filter((loop) => contains(loop, selected)).sort((a, b) => length(b) - length(a));
  return { nested, steps: [...around, selected] };
}

/** The loops drawn at the deepest level with loops deeper still inside them, which a tap there shows. */
export function loopsWithHiddenParts(loops: readonly LoopSpan[], depths: Map<string, number>): Set<string> {
  const hidden = loops.filter((loop) => (depths.get(loop.id) ?? 0) > MAX_VISIBLE_DEPTH);
  return new Set(
    loops
      .filter((loop) => depths.get(loop.id) === MAX_VISIBLE_DEPTH && hidden.some((inner) => contains(loop, inner)))
      .map((loop) => loop.id),
  );
}

/** Where a tap landed: its time, and its height in px from the top of the loops' band. */
export interface TapPoint {
  time: number;
  y: number;
}

/**
 * The loop a tap selects, or null for none. Of the loops under the tap (its
 * time inside the loop, its height inside the loop's inset), the innermost
 * wins, then the one already selected, then the shortest. So a tap on a part
 * selects the part, and a tap on the solo's band above or below its parts
 * selects the solo. When no loop is under the tap, one within NEAR_PX still
 * counts, the nearest first, so a thin loop is easy to hit when zoomed out.
 * Loops nested deeper than MAX_VISIBLE_DEPTH aren't drawn, so can't be hit.
 */
export function hitLoop(
  { time, y }: TapPoint,
  {
    loops,
    bandHeight,
    selectedId,
    pxPerSecond,
    depths = loopDepths(loops),
    insetPx = NEST_INSET_PX,
  }: {
    loops: LoopSpan[];
    bandHeight: number;
    selectedId: string | null;
    pxPerSecond: number;
    depths?: Map<string, number>;
    /** The inset per level, as drawn (nestInsetPx). */
    insetPx?: number;
  },
): LoopSpan | null {
  const reach = NEAR_PX / pxPerSecond;
  let best: LoopSpan | null = null;
  let bestKey: number[] | null = null;
  for (const loop of loops) {
    const depth = depths.get(loop.id) ?? 0;
    if (depth > MAX_VISIBLE_DEPTH) continue;
    const inset = depth * insetPx;
    if (y < inset || y > bandHeight - inset) continue;
    const inside = time >= loop.start_time && time <= loop.end_time;
    const distance = inside ? 0 : Math.min(Math.abs(time - loop.start_time), Math.abs(time - loop.end_time));
    if (distance > reach) continue;
    const key = [inside ? 0 : 1, -depth, loop.id === selectedId ? 0 : 1, length(loop), distance];
    if (!bestKey || compareKeys(key, bestKey) < 0) {
      best = loop;
      bestKey = key;
    }
  }
  return best;
}

const compareKeys = (a: number[], b: number[]) => {
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
};

// ─── Editing: snapping and dragging ───────────────────────────────────────

/** Where an edge being dragged can snap: 0:00, the song's end, and every other loop's start and end. */
export function snapEdges(loops: LoopSpan[], editingId: string | null, duration: number): number[] {
  const edges = [0, duration];
  for (const loop of loops) if (loop.id !== editingId) edges.push(loop.start_time, loop.end_time);
  return edges;
}

/** The edge within NEAR_PX of `time`, the nearest if several, or null. */
export function snapTime(time: number, edges: number[], pxPerSecond: number): number | null {
  const reach = NEAR_PX / pxPerSecond;
  let best: number | null = null;
  for (const edge of edges) {
    if (Math.abs(edge - time) <= reach && (best === null || Math.abs(edge - time) < Math.abs(best - time))) best = edge;
  }
  return best;
}

/** A loop's bounds while it's dragged, and the edge it's snapped to, if any (for the guide line). */
export interface DragResult {
  start_time: number;
  end_time: number;
  snappedTo: number | null;
}

interface DragContext {
  duration: number;
  edges: number[];
  pxPerSecond: number;
}

/**
 * Dragging one handle to `time`, the finger's position. The handle snaps to a
 * nearby edge, stays inside the song, and keeps the loop at least MIN_LOOP
 * long. The result always comes from the finger's position, never from the
 * last result, so after a snap the handle goes back under the finger as soon
 * as it moves out of reach.
 */
export function dragHandle(
  handle: 'start' | 'end',
  time: number,
  loop: Pick<LoopSpan, 'start_time' | 'end_time'>,
  { duration, edges, pxPerSecond }: DragContext,
): DragResult {
  const snap = snapTime(time, edges, pxPerSecond);
  const target = snap ?? toMs(time);
  if (handle === 'start') {
    const start = clamp(target, 0, loop.end_time - MIN_LOOP);
    return { start_time: start, end_time: loop.end_time, snappedTo: snap !== null && start === snap ? snap : null };
  }
  const end = clamp(target, loop.start_time + MIN_LOOP, duration);
  return { start_time: loop.start_time, end_time: end, snappedTo: snap !== null && end === snap ? snap : null };
}

/**
 * Dragging the whole loop: `time` is the finger's position and `grabOffset`
 * how far into the loop the finger took hold. Its length doesn't change.
 * Whichever end comes nearer an edge snaps to it, and the loop stays inside
 * the song.
 */
export function dragLoop(
  time: number,
  grabOffset: number,
  loop: Pick<LoopSpan, 'start_time' | 'end_time'>,
  { duration, edges, pxPerSecond }: DragContext,
): DragResult {
  const span = loop.end_time - loop.start_time;
  const rawStart = time - grabOffset;
  const startSnap = snapTime(rawStart, edges, pxPerSecond);
  const endSnap = snapTime(rawStart + span, edges, pxPerSecond);
  let start = toMs(rawStart);
  let snappedTo: number | null = null;
  if (startSnap !== null && (endSnap === null || Math.abs(startSnap - rawStart) <= Math.abs(endSnap - rawStart - span))) {
    start = startSnap;
    snappedTo = startSnap;
  } else if (endSnap !== null) {
    start = endSnap - span;
    snappedTo = endSnap;
  }
  const clamped = toMs(clamp(start, 0, Math.max(0, duration - span)));
  // Pushed back inside the song: whatever it had snapped to is no longer where it is.
  if (clamped !== toMs(start)) snappedTo = null;
  return { start_time: clamped, end_time: toMs(clamped + span), snappedTo };
}

// ─── New loops ────────────────────────────────────────────────────────────

/**
 * A new loop: the NEW_LOOP_SECONDS just played, ending at the playhead (to the
 * tenth of a second). Near the start of the song it's the opening seconds
 * instead, and a song shorter than that gets the whole song.
 */
export function newLoopRange(playhead: number, duration: number): { start_time: number; end_time: number } {
  const span = Math.min(NEW_LOOP_SECONDS, duration);
  const end = clamp(Math.round(playhead * 10) / 10, span, duration);
  return { start_time: toMs(Math.max(0, end - span)), end_time: toMs(end) };
}

// ─── Ruler and tiles ──────────────────────────────────────────────────────

const TICK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const LABEL_STEPS = [2, 4, 10, 20, 30, 60, 120, 240, 300, 600, 1200, 1800, 3600];
/** Ticks are at least this far apart on screen. */
const MIN_TICK_GAP_PX = 12;
/** Labels are at least this far apart, room for "10:00" and some space. */
const MIN_LABEL_GAP_PX = 56;

/**
 * The ruler's spacing at a zoom, in seconds: a tick every `tick` (every other
 * one tall) and a time label every `label`, which always lands on a tall tick.
 */
export function tickSpacing(pxPerSecond: number): { tick: number; label: number } {
  const tick = TICK_STEPS.find((step) => step * pxPerSecond >= MIN_TICK_GAP_PX) ?? 1200;
  const label =
    LABEL_STEPS.find((step) => step * pxPerSecond >= MIN_LABEL_GAP_PX && step % (2 * tick) === 0) ??
    2 * tick * Math.ceil(MIN_LABEL_GAP_PX / pxPerSecond / (2 * tick));
  return { tick, label };
}

/**
 * The track is drawn in tiles of `tileWidth` px, and only those near the view
 * exist: the view itself and one view's width either side, so a fast swipe
 * doesn't outrun them. One long SVG for a long song at full zoom would be
 * tens of thousands of px wide, past what phones will paint.
 */
export function tilesInView({
  scrollLeft,
  viewWidth,
  contentWidth: width,
  tileWidth,
}: {
  scrollLeft: number;
  viewWidth: number;
  contentWidth: number;
  tileWidth: number;
}): { first: number; last: number } {
  const lastTile = Math.max(0, Math.ceil(width / tileWidth) - 1);
  const first = clamp(Math.floor((scrollLeft - viewWidth) / tileWidth), 0, lastTile);
  const last = clamp(Math.floor((scrollLeft + 2 * viewWidth) / tileWidth), first, lastTile);
  return { first, last };
}
