// Builds the app's Material 3 colour scheme from its existing colours. Shared by
// generate.mjs, which writes src/theme/m3Tokens.ts, and by the test that checks
// that file is up to date. Never imported by the app, so the colour library
// stays out of the bundle.
import {
  DynamicScheme,
  Hct,
  MaterialDynamicColors,
  SchemeVibrant,
  TonalPalette,
  argbFromHex,
  hexFromArgb,
} from '@material/material-color-utilities';

/**
 * The app's existing colours, which the scheme is built from:
 * - primary: purple.500, the loop colour. Its palette gives primary and its
 *   containers, close to Chakra's purple.600 and purple.700.
 * - neutral: the warm off-white of the content panels (bg.panel). Every
 *   surface, outline and text colour comes from its palette, so they stay warm
 *   rather than tinted purple. Its tone 98 is the off-white itself.
 * - ink: the near-black of the page frame and sidebar. Pinned as the text
 *   colour on light surfaces and as the dark theme's surface, where Material's
 *   nearest tones would be a shade off.
 */
export const SOURCES = { primary: '#805AD5', neutral: '#FAF9F6', ink: '#161719' };

/** The roles written out, in the order they appear in the generated file. */
export const ROLES = [
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer', 'inversePrimary',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'error', 'onError', 'errorContainer', 'onErrorContainer',
  'surface', 'surfaceDim', 'surfaceBright',
  'surfaceContainerLowest', 'surfaceContainerLow', 'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest',
  'onSurface', 'surfaceVariant', 'onSurfaceVariant',
  'outline', 'outlineVariant',
  'inverseSurface', 'inverseOnSurface',
  'scrim', 'shadow',
];

/**
 * Material's Vibrant scheme (the 2021 colour spec) from the purple, with two
 * changes: the primary palette keeps the purple's full chroma, as Material
 * Theme Builder's "colour match" does, and both neutral palettes come from the
 * off-white instead of from the purple. Every tone is Material's.
 */
function buildScheme(sources, isDark) {
  const primary = Hct.fromInt(argbFromHex(sources.primary));
  const neutral = Hct.fromInt(argbFromHex(sources.neutral));
  const neutralPalette = TonalPalette.fromHueAndChroma(neutral.hue, neutral.chroma);
  const vibrant = new SchemeVibrant(primary, isDark, 0, '2021');
  return new DynamicScheme({
    sourceColorHct: primary,
    variant: vibrant.variant,
    contrastLevel: 0,
    isDark,
    specVersion: '2021',
    primaryPalette: TonalPalette.fromHueAndChroma(primary.hue, primary.chroma),
    secondaryPalette: vibrant.secondaryPalette,
    tertiaryPalette: vibrant.tertiaryPalette,
    neutralPalette,
    neutralVariantPalette: neutralPalette,
    errorPalette: vibrant.errorPalette,
  });
}

/** Roles set to one of the source colours exactly, after generation. */
const PINNED = {
  light: { onSurface: 'ink' },
  dark: { surface: 'ink' },
};

/** Every role's colour as an uppercase hex string, for light and dark. */
export function buildTokens(sources = SOURCES) {
  const colors = new MaterialDynamicColors();
  const resolve = (isDark) => {
    const scheme = buildScheme(sources, isDark);
    const pinned = PINNED[isDark ? 'dark' : 'light'];
    return Object.fromEntries(
      ROLES.map((role) => [
        role,
        pinned[role] ? sources[pinned[role]].toUpperCase() : hexFromArgb(colors[role]().getArgb(scheme)).toUpperCase(),
      ]),
    );
  };
  return { light: resolve(false), dark: resolve(true) };
}
