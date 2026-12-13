import { describe, expect, it } from 'vitest';
import { followScrollLeft, outerFirst } from './timelineLogic';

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

describe('outerFirst', () => {
  it('orders by start, a loop before the shorter ones that start with it', () => {
    const loop = (id: string, start_time: number, end_time: number) => ({ id, name: id, start_time, end_time });
    const sorted = outerFirst([loop('p2', 140, 152), loop('p1', 128, 140), loop('solo', 128, 164), loop('intro', 8, 16), loop('bad', 5, 5)]);
    expect(sorted.map((section) => section.id)).toEqual(['intro', 'solo', 'p1', 'p2']);
  });
});
