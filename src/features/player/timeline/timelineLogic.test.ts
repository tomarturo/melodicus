import { describe, expect, it } from 'vitest';
import { drawableSections, tickIntervals, tickPath, orderedLoops, outerFirst, followScrollLeft, isHorizontalWheel, pixelsPerSecond } from './timelineLogic';

const section = (id: string, start_time: number, end_time: number) => ({ id, name: null, start_time, end_time });

describe('pixelsPerSecond', () => {
  it('fits the video at 1x and multiplies for each zoom level', () => {
    expect(pixelsPerSecond(1000, 200, 0)).toBe(5);
    expect(pixelsPerSecond(1000, 200, 2)).toBe(20);
  });

  it('returns null before the view or video has a size', () => {
    expect(pixelsPerSecond(0, 200, 0)).toBeNull();
    expect(pixelsPerSecond(1000, 0, 0)).toBeNull();
  });
});

describe('drawableSections', () => {
  it('keeps only sections with usable bounds', () => {
    const bad = { ...section('c', 5, 5) };
    const blank = { ...section('d', 0, 1), start_time: '' as unknown as number };
    expect(drawableSections([section('a', 1, 2), bad, blank]).map((s) => s.id)).toEqual(['a']);
  });
});

describe('orderedLoops', () => {
  it('orders by start, then end, and drops unusable loops', () => {
    const loops = [section('late', 50, 60), section('bad', 5, 5), section('early-long', 1, 9), section('early', 1, 2)];
    expect(orderedLoops(loops).map((s) => s.id)).toEqual(['early', 'early-long', 'late']);
  });
});

describe('followScrollLeft', () => {
  const view = { viewWidth: 1000, contentWidth: 4000 };

  it('stays put while the playhead is comfortably in view', () => {
    expect(followScrollLeft({ ...view, playheadPx: 1500, scrollLeft: 1000 })).toBeNull();
  });

  it('turns the page when the playhead reaches the right edge', () => {
    expect(followScrollLeft({ ...view, playheadPx: 1990, scrollLeft: 1000 })).toBe(1740);
  });

  it('jumps back when the loop wraps to a start that is out of view', () => {
    expect(followScrollLeft({ ...view, playheadPx: 300, scrollLeft: 2000 })).toBe(50);
  });

  it('clamps to the ends of the track', () => {
    expect(followScrollLeft({ ...view, playheadPx: 3990, scrollLeft: 1000 })).toBe(3000);
    expect(followScrollLeft({ ...view, playheadPx: 10, scrollLeft: 2000 })).toBe(0);
  });

  it('does nothing when the whole track fits', () => {
    expect(followScrollLeft({ viewWidth: 1000, contentWidth: 1000, playheadPx: 990, scrollLeft: 0 })).toBeNull();
  });
});

describe('isHorizontalWheel', () => {
  it('recognises sideways trackpad swipes and shift-scrolling', () => {
    expect(isHorizontalWheel({ deltaX: 30, deltaY: 2, shiftKey: false })).toBe(true);
    expect(isHorizontalWheel({ deltaX: 0, deltaY: 40, shiftKey: true })).toBe(true);
    expect(isHorizontalWheel({ deltaX: 0, deltaY: 40, shiftKey: false })).toBe(false);
  });
});


describe('tickIntervals', () => {
  it('matches the ruler: 5s ticks and 30s labels fitted, 1s and 10s zoomed in', () => {
    expect(tickIntervals(5.5)).toEqual({ tick: 5, secondary: 10, primary: 30 });
    expect(tickIntervals(44)).toEqual({ tick: 1, secondary: 5, primary: 10 });
  });
});

describe('tickPath', () => {
  it('draws the midline and a line per tick, taller on the labelled times', () => {
    // 100px for 20s is 5px a second: a tick every 5s, labels every 10s and 30s.
    expect(tickPath({ widthPx: 100, heightPx: 40, from: 0, to: 20 })).toBe('M0 20.5H100M25.5 16V24M50.5 12V28M75.5 16V24');
  });

  it('places ticks on whole times when the stretch starts mid-song', () => {
    // 2:10 to 2:30 at the same scale: the ticks land on 2:15, 2:20 and 2:25.
    expect(tickPath({ widthPx: 100, heightPx: 40, from: 130, to: 150 })).toBe('M0 20.5H100M25.5 16V24M50.5 12V28M75.5 16V24');
  });
});

describe('outerFirst', () => {
  it('orders by start, a loop before the shorter ones that start with it', () => {
    const loop = (id: string, start_time: number, end_time: number) => ({ id, name: id, start_time, end_time });
    const sorted = outerFirst([loop('p2', 140, 152), loop('p1', 128, 140), loop('solo', 128, 164), loop('intro', 8, 16), loop('bad', 5, 5)]);
    expect(sorted.map((section) => section.id)).toEqual(['intro', 'solo', 'p1', 'p2']);
  });
});
