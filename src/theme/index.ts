import { extendTheme, type ThemeConfig } from '@chakra-ui/react';
import { m3Dark, m3Light, type M3Role } from './m3Tokens';
import { LOOP_COLORS } from './loopColors';

const config: ThemeConfig = {
  // Light only for now; dark values arrive with the color-mode toggle.
  initialColorMode: 'light',
  useSystemColorMode: false,
};

/**
 * Named colors, so each has one place to get a dark value later. Panel tokens
 * cover the light content areas; chrome tokens cover the dark frame around
 * them (page background, sidebar).
 */
// The app's black: the near-black of the page frame and sidebar. Used for
// strong fills and text in place of pure black.
const INK = '#161719';

/**
 * Material 3 colour roles, generated from the brand colour (see
 * scripts/m3-tokens), as m3.primary, m3.surfaceContainer and so on. Each has
 * its dark value ready for when the colour-mode toggle arrives.
 */
const m3Colors = Object.fromEntries(
  (Object.keys(m3Light) as M3Role[]).map((role) => [`m3.${role}`, { default: m3Light[role], _dark: m3Dark[role] }]),
);

/** The loop colours as loop.0 to loop.5; loopColorToken picks one by position. */
const loopColors = Object.fromEntries(
  LOOP_COLORS.map((color, index) => [`loop.${index}`, { default: color.light, _dark: color.dark }]),
);

const semanticTokens = {
  colors: {
    ...m3Colors,
    ...loopColors,
    ink: { default: INK },
    'ink.hover': { default: '#2B2C30' },
    'ink.active': { default: '#3A3B40' },
    // The content panels' colours point at the Material 3 roles (m3.*), each
    // the role nearest the value it replaced. Material has two text tones where
    // this had three, so default and strong text are both onSurface.
    // Surfaces
    'bg.panel': { default: 'm3.surface' },
    'bg.surface': { default: 'm3.surfaceContainerLowest' },
    'bg.subtle': { default: 'm3.surfaceContainer' },
    'bg.muted': { default: 'm3.surfaceContainerHigh' },
    'bg.mutedHover': { default: 'm3.surfaceContainerHighest' },
    // Dark fills for emphasis: primary buttons, icon buttons on hover.
    'bg.inverse': { default: 'm3.inverseSurface' },
    'bg.inverseHover': { default: 'ink' },
    'bg.inverseStrong': { default: 'ink' },

    // Text and icons
    'fg.default': { default: 'm3.onSurface' },
    'fg.strong': { default: 'm3.onSurface' },
    'fg.muted': { default: 'm3.onSurfaceVariant' },
    'fg.placeholder': { default: 'm3.outline' },
    'fg.max': { default: 'm3.onSurface' },
    // On the dark inverse fills.
    'fg.inverse': { default: 'm3.inverseOnSurface' },
    'fg.onInverse': { default: 'm3.inverseOnSurface' },

    // Borders. Material's outlines are darker than the hairlines here, so the
    // two lightest borders use the surface tones that match them.
    'border.subtle': { default: 'm3.surfaceContainerHigh' },
    'border.default': { default: 'm3.surfaceContainerHighest' },
    'border.strong': { default: 'm3.outlineVariant' },
    // No Material role between outlineVariant and outline.
    'border.strongHover': { default: 'blackAlpha.400' },
    'border.emphasis': { default: 'm3.outline' },
    'border.focus': { default: 'm3.onSurface' },
    'border.inverse': { default: 'ink' },

    // The dark frame keeps its own colours: Material has no role for it.
    // The dark frame around the panels: page background and sidebar.
    'chrome.bg': { default: INK },
    'chrome.raised': { default: '#1F2023' },
    'chrome.fg': { default: 'whiteAlpha.900' },
    'chrome.fgMuted': { default: 'whiteAlpha.600' },
    'chrome.hover': { default: 'whiteAlpha.100' },
    'chrome.active': { default: 'whiteAlpha.200' },
    'chrome.border': { default: 'whiteAlpha.200' },
  },
};

/*
 * Three button styles, all rounded. Each works at any Chakra size: sm in the
 * row under the timeline, md in dialogs.
 *   loud:  black fill. The action answering what the person just did (Save
 *          loop, Update), and the Share button over the video.
 *   loudInverse: loud for dark surfaces, an off-white fill with ink text.
 *          The demo card's button on the homepage.
 *   pill:  soft fill. Standing controls and dialog actions.
 *   quiet: hairline outline. Secondary choices beside a louder one (Cancel).
 *   danger: red fill. The action that destroys something for good (Delete
 *          account), only ever behind a confirmation.
 * Hover thickens the outline with a 1px shadow rather than a wider border, so
 * nothing shifts.
 *
 * Sizes are Chakra's, except lg: the homepage's big calls to action (Open the
 * demo, Find your song), 52px tall.
 */
// The hover edge is the darkest text color, border and ring alike, so it
// reads as one 2px line. Chakra has no boxShadowColor prop, so the color is
// written into the shadow itself.
export const HOVER_EDGE = 'fg.strong';
export const HOVER_RING = '0 0 0 1px var(--chakra-colors-fg-strong)';
const components = {
  // Every dialog: the content panel's off-white and its rounded corners.
  Modal: {
    baseStyle: {
      dialog: { bg: 'bg.panel', borderRadius: 'xl' },
    },
  },
  Button: {
    sizes: {
      lg: { h: '52px', minW: '52px', px: 8, fontSize: 'md' },
    },
    variants: {
      loud: {
        rounded: 'full',
        bg: 'ink',
        border: '1px',
        borderColor: 'ink',
        color: 'fg.inverse',
        _hover: {
          bg: 'ink.hover',
          borderColor: 'ink.hover',
          _disabled: { bg: 'ink', borderColor: 'ink' },
        },
        _active: { bg: 'ink.active', borderColor: 'ink.active' },
      },
      loudInverse: {
        rounded: 'full',
        bg: 'bg.panel',
        border: '1px',
        borderColor: 'bg.panel',
        color: 'ink',
        _hover: {
          bg: 'white',
          borderColor: 'white',
          _disabled: { bg: 'bg.panel', borderColor: 'bg.panel' },
        },
        _active: { bg: 'whiteAlpha.800', borderColor: 'whiteAlpha.800' },
      },
      danger: {
        rounded: 'full',
        bg: 'red.700',
        border: '1px',
        borderColor: 'red.700',
        color: 'white',
        _hover: {
          bg: 'red.800',
          borderColor: 'red.800',
          _disabled: { bg: 'red.700', borderColor: 'red.700' },
        },
        _active: { bg: 'red.900', borderColor: 'red.900' },
      },
      pill: {
        rounded: 'full',
        bg: 'bg.muted',
        border: '1px',
        borderColor: 'border.default',
        color: 'fg.default',
        _hover: {
          boxShadow: HOVER_RING,
          bg: 'bg.mutedHover',
          borderColor: HOVER_EDGE,
          color: 'fg.strong',
          _disabled: { bg: 'bg.muted', boxShadow: 'none', borderColor: 'border.default', color: 'fg.default' },
        },
      },
      quiet: {
        rounded: 'full',
        bg: 'transparent',
        border: '1px',
        borderColor: 'border.strong',
        color: 'fg.default',
        _hover: {
          boxShadow: HOVER_RING,
          bg: 'bg.mutedHover',
          borderColor: HOVER_EDGE,
          color: 'fg.strong',
          _disabled: { bg: 'transparent', boxShadow: 'none', borderColor: 'border.strong', color: 'fg.default' },
        },
        _active: { bg: 'bg.muted' },
      },
    },
  },
};

const styles = {
  global: {
    // Toasts at the bottom sit 32px higher than Chakra's default, so a strip of
    // the content panel shows beneath them: the dark ones otherwise run into
    // the dark frame around it.
    '[id^="chakra-toast-manager-bottom"]': { marginBottom: '32px !important' },
  },
};

export const theme = extendTheme({ config, semanticTokens, components, styles });
