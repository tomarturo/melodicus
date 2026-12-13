import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { toCSSVar } from '@chakra-ui/react';
import { describe, expect, it } from 'vitest';
import { BUTTON_SHAPES, CORNER, MORPH_SHAPES } from './shape';
import { theme } from './index';

describe('button shapes', () => {
  const sizes = theme.components.Button.sizes as Record<string, Record<string, string>>;

  it.each(Object.entries(BUTTON_SHAPES))('%s: a pill at rest, tighter pressed, its square between', (size, shape) => {
    const style = sizes[size]!;
    expect(style.h).toBe(`${shape.height}px`);
    expect(style['--button-height']).toBe(`${shape.height}px`);
    expect(style['--shape-round']).toBe(`${shape.height / 2}px`);
    expect(style.px).toBe(`${shape.padding}px`);
    expect(shape.pressed).toBeLessThan(shape.height / 2);
    expect(shape.square).toBeGreaterThan(shape.pressed);
    expect(shape.square).toBeLessThan(shape.height / 2);
    expect(shape.inner).toBeLessThanOrEqual(shape.square);
  });

  it('follows Material 3 Expressive’s scale where the sizes match it', () => {
    expect(BUTTON_SHAPES.sm).toMatchObject({ height: 32, pressed: CORNER.small, square: CORNER.medium });
    expect(BUTTON_SHAPES.md).toMatchObject({ height: 40, pressed: CORNER.small, square: CORNER.medium });
    expect(BUTTON_SHAPES.xl).toMatchObject({ height: 56, pressed: CORNER.medium, square: CORNER.large });
    expect(BUTTON_SHAPES['2xl']).toMatchObject({ height: 96, pressed: CORNER.large, square: CORNER.extraLarge });
  });

  it('registers the corner scale as radii', () => {
    const cssMap = toCSSVar(theme).__cssMap as Record<string, { value: string }>;
    expect(cssMap['radii.m3.large']!.value).toBe('16px');
    expect(cssMap['radii.m3.extraLarge']!.value).toBe('28px');
    expect(cssMap['radii.m3.full']!.value).toBe('9999px');
  });
});

/** Every .tsx file under a folder. */
const tsxFiles = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : [];
  });

/** The opening tags of every Button and IconButton in a file: from `<Button` to the `>` that closes it. */
const buttonTags = (source: string): string[] => {
  const tags: string[] = [];
  for (const match of source.matchAll(/<(Button|IconButton)\b/g)) {
    let depth = 0;
    let end = match.index;
    for (; end < source.length; end += 1) {
      const char = source[end];
      if (char === '{') depth += 1;
      else if (char === '}') depth -= 1;
      else if (char === '>' && depth === 0 && source[end - 1] !== '=') break;
    }
    tags.push(source.slice(match.index, end + 1));
  }
  return tags;
};

describe('buttons take their shape from their size', () => {
  // A radius set on one button falls out of step with its size's pressed and
  // selected shapes. Shapes belong in theme/shape.ts.
  it('no Button or IconButton sets a radius of its own', () => {
    const offenders = tsxFiles(join(__dirname, '..')).flatMap((file) =>
      buttonTags(readFileSync(file, 'utf8'))
        .filter((tag) => /\b(borderRadius|rounded|isRound|border(Top|Bottom|Left|Right)\w*Radius)\b/.test(tag))
        .map((tag) => `${file}: ${tag.split('\n')[0]}`),
    );
    expect(offenders).toEqual([]);
  });
});

describe('morphing shapes', () => {
  it('share a point count, so one can animate into another', () => {
    const counts = Object.values(MORPH_SHAPES).map((shape) => shape.split(',').length);
    expect(new Set(counts).size).toBe(1);
  });
});

describe('spacing props', () => {
  // Chakra passes a value that isn't on its space scale straight through, so
  // pr="4.5" becomes 4.5px rather than 18px. Its half steps stop at 3.5.
  it('use steps on the space scale', () => {
    const SPACE_PROP = /\b(?:p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|spacing)=["'](\d+\.\d+)["']/g;
    const offenders = tsxFiles(join(__dirname, '..')).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(SPACE_PROP)]
        .filter(([, value]) => !['0.5', '1.5', '2.5', '3.5'].includes(value!))
        .map(([prop]) => `${file}: ${prop}`),
    );
    expect(offenders).toEqual([]);
  });
});
