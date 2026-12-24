import { describe, expect, it } from 'vitest';
import { TUNED, buildTokens } from '../../scripts/m3-tokens/scheme.mjs';
import { M3_SOURCES, m3Dark, m3Light } from './m3Tokens';
import { FAMILY_HUES, LOOP_INK_LIGHTNESS } from './loopColors';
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

/** hsl(h s% l%) as hex, for the contrast check. */
const hslHex = (h: number, s: number, l: number) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
};

describe('loop family colours', () => {
  it('as solid marks, stand out from the page in either colour mode', () => {
    // WCAG's 3:1 for shapes: a card's square, the edited loop's handles.
    for (const hue of FAMILY_HUES) {
      const light = hslHex(hue, 70, LOOP_INK_LIGHTNESS.light);
      const dark = hslHex(hue, 70, LOOP_INK_LIGHTNESS.dark);
      expect(contrast(light, m3Light.surface), `hue ${hue}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(light, m3Light.surfaceContainer), `hue ${hue}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, m3Dark.surface), `hue ${hue}, dark`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, m3Dark.surfaceContainer), `hue ${hue}, dark`).toBeGreaterThanOrEqual(3);
    }
  });
});
