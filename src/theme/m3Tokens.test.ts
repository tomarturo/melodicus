import { describe, expect, it } from 'vitest';
import { toCSSVar } from '@chakra-ui/react';
import { TUNED, buildTokens } from '../../scripts/m3-tokens/scheme.mjs';
import { M3_SOURCES, m3Dark, m3Light } from './m3Tokens';
import { LOOP_COLORS, loopColorToken, loopColorVar } from './loopColors';
import { theme } from './index';

/** WCAG relative luminance of a hex colour. */
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two hex colours. */
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('Material 3 colour tokens', () => {
  it('match what the generator produces', () => {
    // Fails when scheme.mjs changed without running scripts/m3-tokens/generate.mjs.
    const { light, dark } = buildTokens();
    expect(m3Light).toEqual(light);
    expect(m3Dark).toEqual(dark);
  });

  it('keep the panel’s off-white, and take the hand-tuned roles', () => {
    expect(m3Light.surface).toBe(M3_SOURCES.neutral);
    for (const [role, hex] of Object.entries(TUNED.light)) expect(m3Light[role as keyof typeof m3Light]).toBe(hex);
    for (const [role, hex] of Object.entries(TUNED.dark)) expect(m3Dark[role as keyof typeof m3Dark]).toBe(hex);
  });

  it('lift the dark panel off the frame', () => {
    // The rounded panel has to read inside the near-black frame around it.
    const frame = (theme.semanticTokens.colors as Record<string, { _dark?: string }>)['chrome.bg']!._dark!;
    expect(luminance(m3Dark.surface)).toBeGreaterThan(luminance(frame));
    expect(contrast(m3Dark.surface, frame)).toBeGreaterThanOrEqual(1.05);
  });

  it('keep secondary text readable at small sizes on the panel', () => {
    expect(contrast(m3Light.onSurfaceVariant, m3Light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(m3Dark.onSurfaceVariant, m3Dark.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('keep the purple label readable on the purple buttons', () => {
    // Filled purple buttons are primaryContainer with a primary label.
    expect(contrast(m3Light.primary, m3Light.primaryContainer)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(m3Dark.primary, m3Dark.primaryContainer)).toBeGreaterThanOrEqual(4.5);
  });

  it('are registered in the theme with light and dark values', () => {
    const tokens = theme.semanticTokens.colors as Record<string, { default: string; _dark: string }>;
    expect(tokens['m3.primary']).toEqual({ default: m3Light.primary, _dark: m3Dark.primary });
    expect(tokens['m3.surfaceContainer']).toEqual({ default: m3Light.surfaceContainer, _dark: m3Dark.surfaceContainer });
    expect(tokens['loop.2']).toEqual({ default: LOOP_COLORS[2].light, _dark: LOOP_COLORS[2].dark });
  });

  it('keep text readable on its fills', () => {
    // WCAG's 4.5:1 for each "on" colour against its fill.
    for (const scheme of [m3Light, m3Dark]) {
      expect(contrast(scheme.onPrimary, scheme.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(scheme.onPrimaryContainer, scheme.primaryContainer)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(scheme.onSurface, scheme.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(scheme.onSurfaceVariant, scheme.surfaceContainerHighest)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(scheme.onErrorContainer, scheme.errorContainer)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('loop colours', () => {
  it('stand out from the page and the band', () => {
    // WCAG's 3:1 for shapes: a loop's edge and its card's dot.
    for (const color of LOOP_COLORS) {
      expect(contrast(color.light, m3Light.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(color.light, m3Light.surfaceContainer)).toBeGreaterThanOrEqual(3);
      expect(contrast(color.dark, m3Dark.surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(color.dark, m3Dark.surfaceContainer)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('loopColorToken', () => {
  it('picks by position and goes round again after six', () => {
    expect(loopColorToken(0)).toBe('loop.0');
    expect(loopColorToken(5)).toBe('loop.5');
    expect(loopColorToken(6)).toBe('loop.0');
    expect(loopColorToken(13)).toBe('loop.1');
  });
});

describe('loopColorVar', () => {
  it('names the CSS variable Chakra makes for the loop colour', () => {
    const cssMap = toCSSVar(theme).__cssMap as Record<string, { varRef: string }>;
    expect(loopColorVar(2)).toBe(cssMap['colors.loop.2']!.varRef);
    expect(loopColorVar(8)).toBe(cssMap['colors.loop.2']!.varRef);
  });
});
