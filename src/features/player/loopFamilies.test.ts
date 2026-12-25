import { describe, expect, it } from 'vitest';
import { FAMILY_HUES } from '../../theme/loopColors';
import { loopFamilies } from './loopFamilies';

const loop = (id: string, start_time: number, end_time: number) => ({ id, start_time, end_time });
const [BLUE, ROSE, GREEN] = FAMILY_HUES;

describe('loopFamilies', () => {
  it('gives a loop inside another its hue, and the roots hues in start order', () => {
    const families = loopFamilies([
      loop('chorus', 60, 75),
      loop('solo', 120, 160),
      loop('solo1', 120, 130),
      loop('intro', 0, 10),
    ]);
    expect(families.get('intro')).toEqual({ hue: BLUE, role: 'standalone', alt: false, rootId: 'intro' });
    expect(families.get('chorus')).toEqual({ hue: ROSE, role: 'standalone', alt: false, rootId: 'chorus' });
    expect(families.get('solo')).toEqual({ hue: GREEN, role: 'parent', alt: false, rootId: 'solo' });
    expect(families.get('solo1')).toEqual({ hue: GREEN, role: 'child', alt: false, rootId: 'solo' });
  });

  it('roots a loop at the outermost loop around it', () => {
    const families = loopFamilies([loop('verse', 0, 100), loop('half', 0, 50), loop('lick', 10, 20)]);
    expect(families.get('lick')).toMatchObject({ rootId: 'verse', role: 'child' });
    expect(families.get('half')).toMatchObject({ rootId: 'verse', role: 'child' });
    expect(families.get('verse')).toMatchObject({ role: 'parent' });
  });

  it('makes every second child, by start, alt', () => {
    const families = loopFamilies([
      loop('solo', 0, 40),
      loop('p3', 20, 30),
      loop('p1', 0, 10),
      loop('p4', 30, 40),
      loop('p2', 10, 20),
    ]);
    expect(['p1', 'p2', 'p3', 'p4'].map((id) => families.get(id)!.alt)).toEqual([false, true, false, true]);
  });

  it('leaves a loop that only partly overlaps another as its own root', () => {
    const families = loopFamilies([loop('a', 0, 20), loop('b', 10, 30)]);
    expect(families.get('a')).toMatchObject({ role: 'standalone', hue: BLUE });
    expect(families.get('b')).toMatchObject({ role: 'standalone', hue: ROSE });
  });

  it('leaves two loops with the same range each their own root', () => {
    const families = loopFamilies([loop('a', 0, 20), loop('b', 0, 20)]);
    expect(families.get('a')!.role).toBe('standalone');
    expect(families.get('b')!.role).toBe('standalone');
    expect(families.get('a')!.hue).not.toBe(families.get('b')!.hue);
  });

  it('goes round the hues again after six roots', () => {
    const families = loopFamilies(Array.from({ length: 8 }, (_, i) => loop(`l${i}`, i * 10, i * 10 + 5)));
    expect(families.get('l6')!.hue).toBe(BLUE);
    expect(families.get('l7')!.hue).toBe(ROSE);
  });

  it('has no loops, no families', () => {
    expect(loopFamilies([]).size).toBe(0);
  });

  it('alternates between loops under the same parent, at every level', () => {
    const families = loopFamilies([
      { id: 'solo', start_time: 120, end_time: 180 },
      { id: 'pt1', start_time: 120, end_time: 140 },
      { id: 'pt2', start_time: 140, end_time: 164 },
      { id: 'run', start_time: 143, end_time: 151 },
      { id: 'lick', start_time: 153, end_time: 161 },
    ]);
    const alt = (id: string) => families.get(id)!.alt;
    // pt2 is the second part of the solo; inside it, the lick is the second.
    expect([alt('pt1'), alt('pt2'), alt('run'), alt('lick')]).toEqual([false, true, false, true]);
  });
});

