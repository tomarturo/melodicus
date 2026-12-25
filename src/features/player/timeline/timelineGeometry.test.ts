import { describe, expect, it } from 'vitest';
import {
  loopPath,
  loopsWithHiddenParts,
  nestDepths,
  nestInsetPx,
  nestingFocus,
  MAX_ZOOM_LEVEL,
  NEST_INSET_PX,
  contentWidth,
  dragHandle,
  dragLoop,
  fitPxPerSec,
  hitLoop,
  loopDepths,
  newLoopRange,
  outermostLoopAt,
  pxPerSec,
  snapEdges,
  snapTime,
  tickSpacing,
  tilesInView,
  timeToX,
  xToTime,
  zoomAnchor,
  zoomScroll,
  zoomToFit,
  type LoopSpan,
} from './timelineGeometry';

const loop = (id: string, start_time: number, end_time: number): LoopSpan => ({ id, start_time, end_time });

// A 3:42 song on a phone: a 343px view with 34px either side of the track.
const scale = { viewWidth: 343, duration: 222, pad: 34 };

// A guitar solo split into three parts that meet end to end, and an intro.
const intro = loop('intro', 8, 16);
const solo = loop('solo', 128, 164);
const part1 = loop('p1', 128, 140);
const part2 = loop('p2', 140, 152);
const part3 = loop('p3', 152, 164);
const loops = [intro, solo, part1, part2, part3];

describe('scale', () => {
  it('fits the whole song at level 0 and doubles with each level', () => {
    expect(fitPxPerSec(scale)).toBeCloseTo(275 / 222);
    expect(pxPerSec(scale, 3)).toBeCloseTo((275 / 222) * 8);
    expect(contentWidth(scale, 0)).toBeCloseTo(343);
  });

  it('converts between time and position both ways', () => {
    expect(timeToX(0, scale, 2)).toBe(34);
    expect(xToTime(timeToX(97.25, scale, 4), scale, 4)).toBeCloseTo(97.25);
  });

  it('keeps a very long song at a usable minimum density', () => {
    expect(fitPxPerSec({ viewWidth: 343, duration: 3 * 3600, pad: 34 })).toBe(0.3);
  });
});

describe('zoomToFit', () => {
  it('zooms a loop to about half the view, centred', () => {
    const { level, scrollLeft } = zoomToFit(part2, scale);
    const width = 12 * pxPerSec(scale, level);
    expect(width).toBeGreaterThan(343 * 0.25);
    expect(width).toBeLessThanOrEqual(343 * 0.5);
    const middle = timeToX(146, scale, level) - scrollLeft;
    expect(middle).toBeCloseTo(343 / 2);
  });

  it('shows the whole song for no loop', () => {
    expect(zoomToFit(null, scale)).toEqual({ level: 0, scrollLeft: 0 });
  });

  it('stays within the zoom range and the track', () => {
    expect(zoomToFit(loop('tiny', 220, 220.3), scale).level).toBe(MAX_ZOOM_LEVEL);
    expect(zoomToFit(loop('all', 0, 222), scale)).toEqual({ level: 0, scrollLeft: 0 });
    const { level, scrollLeft } = zoomToFit(loop('end', 214, 222), scale);
    expect(scrollLeft).toBeCloseTo(contentWidth(scale, level) - 343);
  });
});

describe('zooming in place', () => {
  it('holds the playhead still when it is in view', () => {
    const anchor = zoomAnchor({ playhead: 100, scrollLeft: 0 }, scale, 0);
    expect(anchor.anchorTime).toBe(100);
    const scrollLeft = zoomScroll(anchor, scale, 2);
    expect(timeToX(100, scale, 2) - scrollLeft).toBeCloseTo(anchor.anchorOffset);
  });

  it('holds the middle of the view still when the playhead is off screen', () => {
    const scrollLeft = 600;
    const anchor = zoomAnchor({ playhead: 5, scrollLeft }, scale, 3);
    expect(anchor.anchorOffset).toBe(343 / 2);
    expect(anchor.anchorTime).toBeCloseTo(xToTime(scrollLeft + 343 / 2, scale, 3));
  });
});

describe('loopDepths', () => {
  it('counts the longer loops each loop sits inside', () => {
    const depths = loopDepths(loops);
    expect(depths.get('solo')).toBe(0);
    expect(depths.get('p1')).toBe(1);
    expect(depths.get('p2')).toBe(1);
    expect(depths.get('intro')).toBe(0);
  });

  it('treats overlapping loops, and loops with the same bounds, as the same depth', () => {
    const depths = loopDepths([loop('a', 10, 20), loop('b', 15, 25), loop('c', 10, 20)]);
    expect([...depths.values()]).toEqual([0, 0, 0]);
  });

  it('stops at three levels', () => {
    const deep = [loop('a', 0, 100), loop('b', 10, 90), loop('c', 20, 80), loop('d', 30, 70), loop('e', 40, 60)];
    expect(loopDepths(deep).get('e')).toBe(3);
  });
});

describe('hitLoop', () => {
  const band = { loops, bandHeight: 200, selectedId: null, pxPerSecond: 10 };
  const middle = 100;

  it('picks a part over the solo it sits in', () => {
    expect(hitLoop({ time: 145, y: middle }, band)?.id).toBe('p2');
  });

  it('picks the solo from its band above or below the parts', () => {
    expect(hitLoop({ time: 145, y: NEST_INSET_PX - 4 }, band)?.id).toBe('solo');
    expect(hitLoop({ time: 145, y: 200 - 4 }, band)?.id).toBe('solo');
  });

  it('prefers the selected loop among loops of the same depth', () => {
    const overlapping = [loop('a', 10, 30), loop('b', 20, 40)];
    expect(hitLoop({ time: 25, y: middle }, { ...band, loops: overlapping, selectedId: 'b' })?.id).toBe('b');
    expect(hitLoop({ time: 25, y: middle }, { ...band, loops: overlapping, selectedId: null })?.id).toBe('a');
  });

  it('counts a tap just outside a thin loop, and nothing further away', () => {
    const zoomedOut = { ...band, pxPerSecond: 1.2 };
    expect(hitLoop({ time: 16 + 8 / 1.2, y: middle }, zoomedOut)?.id).toBe('intro');
    expect(hitLoop({ time: 16 + 12 / 1.2, y: middle }, zoomedOut)).toBeNull();
  });

  it('prefers a loop under the tap to a nearby one', () => {
    const touching = [loop('a', 10, 20), loop('b', 20.5, 30)];
    // 19.9 is inside a, and within reach of b's start.
    expect(hitLoop({ time: 19.9, y: middle }, { ...band, loops: touching })?.id).toBe('a');
  });

  it('finds nothing on empty track', () => {
    expect(hitLoop({ time: 90, y: middle }, band)).toBeNull();
  });
});

describe('snapping', () => {
  const edges = snapEdges(loops, 'p2', 222);

  it('collects every other loop’s edges, and the song’s ends', () => {
    expect(edges).toEqual([0, 222, 8, 16, 128, 164, 128, 140, 152, 164]);
  });

  it('snaps within 10px, to the nearest edge', () => {
    // At 10px per second, 10px is one second.
    expect(snapTime(140.8, edges, 10)).toBe(140);
    expect(snapTime(141.2, edges, 10)).toBeNull();
    expect(snapTime(1, [0, 1.3], 10)).toBe(1.3);
  });
});

describe('dragHandle', () => {
  const context = { duration: 222, edges: snapEdges(loops, 'new', 222), pxPerSecond: 20 };
  const draft = loop('new', 138.2, 150.6);

  it('snaps the end to the next part’s start', () => {
    expect(dragHandle('end', 151.7, draft, context)).toEqual({ start_time: 138.2, end_time: 152, snappedTo: 152 });
  });

  it('follows the finger again once it is out of reach', () => {
    expect(dragHandle('end', 151.3, draft, context)).toEqual({ start_time: 138.2, end_time: 151.3, snappedTo: null });
  });

  it('keeps the loop at least a quarter second long and inside the song', () => {
    expect(dragHandle('start', 200, draft, context).start_time).toBeCloseTo(150.35);
    expect(dragHandle('end', 300, draft, context).end_time).toBe(222);
    expect(dragHandle('start', -5, draft, context).start_time).toBe(0);
  });
});

describe('dragLoop', () => {
  const context = { duration: 222, edges: snapEdges(loops, 'new', 222), pxPerSecond: 20 };
  // Ten seconds long, so its ends don't both line up with the 12-second parts.
  const draft = loop('new', 100, 110);

  it('moves the loop with the finger, keeping its length', () => {
    expect(dragLoop(106.5, 4, draft, context)).toEqual({ start_time: 102.5, end_time: 112.5, snappedTo: null });
  });

  it('snaps whichever end is nearer an edge', () => {
    // The start would land at 140.3, near p2's start; the end, at 150.3, is near nothing.
    expect(dragLoop(144.3, 4, draft, context)).toEqual({ start_time: 140, end_time: 150, snappedTo: 140 });
    // The end would land at 163.8, near the solo's end.
    expect(dragLoop(157.8, 4, draft, context)).toEqual({ start_time: 154, end_time: 164, snappedTo: 164 });
    // The start would land at 141.8, near nothing; the end at 151.8, near p3's start.
    expect(dragLoop(145.8, 4, draft, context)).toEqual({ start_time: 142, end_time: 152, snappedTo: 152 });
  });

  it('stays inside the song', () => {
    expect(dragLoop(5, 10, draft, context)).toMatchObject({ start_time: 0, end_time: 10 });
    expect(dragLoop(230, 4, draft, context)).toEqual({ start_time: 212, end_time: 222, snappedTo: null });
  });
});

describe('newLoopRange', () => {
  it('takes the eight seconds that ended at the playhead', () => {
    expect(newLoopRange(74.04, 222)).toEqual({ start_time: 66, end_time: 74 });
  });

  it('takes the opening seconds near the start, and the whole of a very short song', () => {
    expect(newLoopRange(3, 222)).toEqual({ start_time: 0, end_time: 8 });
    expect(newLoopRange(2, 5)).toEqual({ start_time: 0, end_time: 5 });
  });

  it('ends at the song’s end at most', () => {
    expect(newLoopRange(240, 222)).toEqual({ start_time: 214, end_time: 222 });
  });
});

describe('tickSpacing', () => {
  it('keeps ticks at least 12px apart and labels on tall ticks', () => {
    for (const pps of [0.3, 0.5, 1, 2.4, 7, 20, 64, 150]) {
      const { tick, label } = tickSpacing(pps);
      expect(tick * pps, `tick at ${pps}`).toBeGreaterThanOrEqual(12);
      expect(label * pps, `label at ${pps}`).toBeGreaterThanOrEqual(56);
      expect(label % (2 * tick), `label on a tall tick at ${pps}`).toBe(0);
    }
  });

  it('picks the closest spacing', () => {
    expect(tickSpacing(20)).toEqual({ tick: 1, label: 4 });
    expect(tickSpacing(1)).toEqual({ tick: 15, label: 60 });
  });
});

describe('tilesInView', () => {
  it('covers the view and a view either side', () => {
    expect(tilesInView({ scrollLeft: 2000, viewWidth: 400, contentWidth: 10000, tileWidth: 512 })).toEqual({ first: 3, last: 5 });
  });

  it('stays inside the track', () => {
    expect(tilesInView({ scrollLeft: 0, viewWidth: 400, contentWidth: 10000, tileWidth: 512 })).toEqual({ first: 0, last: 1 });
    expect(tilesInView({ scrollLeft: 9600, viewWidth: 400, contentWidth: 10000, tileWidth: 512 })).toEqual({ first: 17, last: 19 });
    expect(tilesInView({ scrollLeft: 0, viewWidth: 400, contentWidth: 300, tileWidth: 512 })).toEqual({ first: 0, last: 0 });
  });
});

describe('outermostLoopAt', () => {
  const solo = { id: 'solo', start_time: 128, end_time: 164 };
  const part = { id: 'part', start_time: 140, end_time: 152 };
  const intro = { id: 'intro', start_time: 8, end_time: 9 };
  const loops = [part, solo, intro];

  it('picks the outermost loop at that time, never a part inside it', () => {
    expect(outermostLoopAt(loops, 145, 1)).toBe(solo);
    expect(outermostLoopAt(loops, 130, 1)).toBe(solo);
  });

  it('counts a tap just beside a narrow loop, and nothing further off', () => {
    expect(outermostLoopAt(loops, 10, 1.5)).toBe(intro);
    expect(outermostLoopAt(loops, 50, 1.5)).toBeNull();
  });
});

describe('nesting more than two levels deep', () => {
  // Guitar solo › Solo pt 2 › Bend lick › The bend, with Solo pt 1 beside pt 2 and a riff on its own.
  const solo = { id: 'solo', start_time: 120, end_time: 180 };
  const pt1 = { id: 'pt1', start_time: 120, end_time: 140 };
  const pt2 = { id: 'pt2', start_time: 140, end_time: 164 };
  const lick = { id: 'lick', start_time: 153, end_time: 161 };
  const bend = { id: 'bend', start_time: 154, end_time: 156.5 };
  const riff = { id: 'riff', start_time: 8, end_time: 16 };
  const loops = [solo, pt1, pt2, lick, bend, riff];
  const depthsOf = (focus: typeof solo | null) => Object.fromEntries(nestDepths(loops, focus));

  it('focuses the selected loop when loops sit inside it, else the loop it sits in, else none', () => {
    expect(nestingFocus(loops, 'pt2')).toBe(pt2);
    expect(nestingFocus(loops, 'pt1')).toBe(solo);
    expect(nestingFocus(loops, 'bend')).toBe(lick);
    expect(nestingFocus(loops, 'riff')).toBeNull();
    expect(nestingFocus(loops, null)).toBeNull();
  });

  it('with no focus, draws each loop as deep as it is nested', () => {
    expect(depthsOf(null)).toEqual({ solo: 0, pt1: 1, pt2: 1, lick: 2, bend: 3, riff: 0 });
  });

  it('draws the focus and the loops around it full height, and counts down from there', () => {
    expect(depthsOf(pt2)).toEqual({ solo: 0, pt1: 0, pt2: 0, lick: 1, bend: 2, riff: 0 });
    expect(depthsOf(lick)).toEqual({ solo: 0, pt1: 0, pt2: 0, lick: 0, bend: 1, riff: 0 });
  });

  it('marks a loop at the deepest level drawn that has loops deeper still inside it', () => {
    expect([...loopsWithHiddenParts(loops, nestDepths(loops, null))]).toEqual(['lick']);
    expect(loopsWithHiddenParts(loops, nestDepths(loops, pt2)).size).toBe(0);
  });

  it('leaves a tap on a loop it doesn’t draw to the loop around it', () => {
    const depths = nestDepths(loops, null);
    const tap = { time: 155, y: 50 };
    expect(hitLoop(tap, { loops, bandHeight: 100, selectedId: null, pxPerSecond: 10, depths, insetPx: 10 })?.id).toBe('lick');
    expect(hitLoop(tap, { loops, bandHeight: 100, selectedId: 'lick', pxPerSecond: 10, depths: nestDepths(loops, lick), insetPx: 10 })?.id).toBe('bend');
  });

  it('insets each level by a share of a short band, never more than 18px', () => {
    expect(nestInsetPx(300)).toBe(18);
    expect(nestInsetPx(100)).toBe(12);
  });

  it('gives the way down to the selected loop, outermost first', () => {
    expect(loopPath(loops, 'bend').steps.map((loop) => loop.id)).toEqual(['solo', 'pt2', 'lick', 'bend']);
    expect(loopPath(loops, null)).toEqual({ nested: true, steps: [] });
    expect(loopPath([riff], 'riff').nested).toBe(false);
  });
});
