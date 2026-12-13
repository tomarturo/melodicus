// Builds the app's Material 3 colour scheme from one brand colour. Shared by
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

/** The brand colour everything is generated from: the prototype's blue. */
export const SEED = '#3B5BDB';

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
 * Material's Vibrant scheme (the 2021 colour spec, whose surfaces stay close to
 * neutral), with one change: the primary palette keeps the brand colour's full
 * chroma, as Material Theme Builder's "colour match" does. Without it, primary
 * comes out a more electric blue than the brand. Every other role, and every
 * tone, is Material's.
 */
function buildScheme(seed, isDark) {
  const source = Hct.fromInt(argbFromHex(seed));
  const vibrant = new SchemeVibrant(source, isDark, 0, '2021');
  return new DynamicScheme({
    sourceColorHct: source,
    variant: vibrant.variant,
    contrastLevel: 0,
    isDark,
    specVersion: '2021',
    primaryPalette: TonalPalette.fromHueAndChroma(source.hue, source.chroma),
    secondaryPalette: vibrant.secondaryPalette,
    tertiaryPalette: vibrant.tertiaryPalette,
    neutralPalette: vibrant.neutralPalette,
    neutralVariantPalette: vibrant.neutralVariantPalette,
    errorPalette: vibrant.errorPalette,
  });
}

/** Every role's colour as an uppercase hex string, for light and dark. */
export function buildTokens(seed = SEED) {
  const colors = new MaterialDynamicColors();
  const resolve = (isDark) => {
    const scheme = buildScheme(seed, isDark);
    return Object.fromEntries(ROLES.map((role) => [role, hexFromArgb(colors[role]().getArgb(scheme)).toUpperCase()]));
  };
  return { light: resolve(false), dark: resolve(true) };
}
