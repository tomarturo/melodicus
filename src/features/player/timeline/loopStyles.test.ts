import { describe, expect, it } from 'vitest';
import { loopBlockStyle, overviewMarkStyle } from './loopStyles';

describe('loopBlockStyle', () => {
  it('draws a parent as a faint frame, a standalone loop and a child filled, an alt child stronger', () => {
    expect(loopBlockStyle({ hue: 228, role: 'parent', alt: false }).backgroundColor).toBe('hsl(228 70% 55% / 0.07)');
    expect(loopBlockStyle({ hue: 228, role: 'standalone', alt: false }).backgroundColor).toBe('hsl(228 70% 55% / 0.14)');
    expect(loopBlockStyle({ hue: 228, role: 'child', alt: false }).backgroundColor).toBe('hsl(228 70% 55% / 0.14)');
    expect(loopBlockStyle({ hue: 228, role: 'child', alt: true }).backgroundColor).toBe('hsl(228 70% 55% / 0.24)');
    expect(loopBlockStyle({ hue: 228, role: 'child', alt: true })).toMatchObject({ borderColor: 'hsl(228 55% 55% / 0.45)', borderWidth: '1px' });
  });

  it('darkens only the edge under the pointer', () => {
    expect(loopBlockStyle({ hue: 150, role: 'child', alt: true }, { hovered: true })).toEqual({
      backgroundColor: 'hsl(150 70% 55% / 0.24)',
      borderColor: 'hsl(150 60% 50% / 0.9)',
      borderWidth: '1px',
    });
  });

  it('selected wins over alt, role and hover', () => {
    const selected = { backgroundColor: 'hsl(35 70% 55% / 0.32)', borderColor: 'hsl(35 70% 50%)', borderWidth: '1.5px' };
    expect(loopBlockStyle({ hue: 35, role: 'child', alt: true }, { selected: true, hovered: true })).toEqual(selected);
    expect(loopBlockStyle({ hue: 35, role: 'parent', alt: false }, { selected: true })).toEqual(selected);
  });
});

describe('overviewMarkStyle', () => {
  it('fills a selected loop with nothing inside it in full', () => {
    expect(overviewMarkStyle({ hue: 35, alt: false }, { selected: true }).backgroundColor).toBe('hsl(35 70% 55% / 1)');
  });

  it('draws a selected loop with parts inside as a frame, so the parts still show', () => {
    const frame = overviewMarkStyle({ hue: 35, alt: false }, { selected: true, hasParts: true });
    expect(frame.backgroundColor).toBe('hsl(35 70% 55% / 0.38)');
    expect(frame.boxShadow).toContain('inset 0 0 0 1.5px hsl(35 70% 50%)');
  });

  it('makes the parts inside the selected loop stronger, every second one more so', () => {
    expect(overviewMarkStyle({ hue: 35, alt: false }, { insideSelected: true }).backgroundColor).toBe('hsl(35 70% 55% / 0.55)');
    expect(overviewMarkStyle({ hue: 35, alt: true }, { insideSelected: true }).backgroundColor).toBe('hsl(35 70% 55% / 0.75)');
    expect(overviewMarkStyle({ hue: 35, alt: true }).backgroundColor).toBe('hsl(35 70% 55% / 0.55)');
    expect(overviewMarkStyle({ hue: 35, alt: false }).backgroundColor).toBe('hsl(35 70% 55% / 0.38)');
  });
});
