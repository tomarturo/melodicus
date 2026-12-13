import { extendTheme, type ThemeConfig } from '@chakra-ui/react';
import { m3Dark, m3Light, type M3Role } from './m3Tokens';
import { LOOP_COLORS } from './loopColors';
import { EFFECTS_DURATION, EFFECTS_EASING, SPRING_DURATION, SPRING_EASING } from './motion';
import { BUTTON_SHAPES, m3Radii, shapeVars, type ButtonSize } from './shape';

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
    // Edges and fills: hairline strokes and a faint wash, in place of tonal
    // grey fills, with a gentle shadow (see shadows) marking elevation.
    hairline: { default: 'rgba(31, 30, 28, 0.07)', _dark: 'rgba(255, 255, 255, 0.08)' },
    'hairline.strong': { default: 'rgba(31, 30, 28, 0.09)', _dark: 'rgba(255, 255, 255, 0.13)' },
    wash: { default: 'rgba(31, 30, 28, 0.035)', _dark: 'rgba(255, 255, 255, 0.035)' },
    // A see-through white for controls over the song's colour wash, which
    // tints them a little. In dark, a faint light, so it doesn't glow.
    glass: { default: 'rgba(255, 255, 255, 0.7)', _dark: 'rgba(255, 255, 255, 0.08)' },
    // Filled buttons' edges: a small step from their fill, like the neutral
    // buttons' stroke over theirs. Darker in light; lighter in dark, where
    // there's no shadow and a darker edge would vanish.
    'edge.tonal': {
      default: 'color-mix(in srgb, var(--chakra-colors-m3-primary) 25%, var(--chakra-colors-m3-primaryContainer))',
      _dark: 'color-mix(in srgb, var(--chakra-colors-m3-primary) 25%, var(--chakra-colors-m3-primaryContainer))',
    },
    'edge.danger': {
      default: 'color-mix(in srgb, #1F1E1C 15%, var(--chakra-colors-m3-error))',
      _dark: 'color-mix(in srgb, #FFFFFF 22%, var(--chakra-colors-m3-error))',
    },
    'edge.dangerTonal': {
      default: 'color-mix(in srgb, var(--chakra-colors-m3-error) 25%, var(--chakra-colors-m3-errorContainer))',
      _dark: 'color-mix(in srgb, var(--chakra-colors-m3-error) 25%, var(--chakra-colors-m3-errorContainer))',
    },
    'edge.inverse': { default: 'color-mix(in srgb, #1F1E1C 10%, var(--chakra-colors-bg-panel))' },
    // The wash over the panel, as a solid colour.
    'wash.solid': { default: '#F2F1EE', _dark: '#1B1B1E' },
    tick: { default: 'rgba(31, 30, 28, 0.18)', _dark: 'rgba(255, 255, 255, 0.14)' },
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
    'chrome.bg': { default: INK, _dark: '#060607' },
    'chrome.raised': { default: '#1F2023' },
    'chrome.fg': { default: 'whiteAlpha.900' },
    'chrome.fgMuted': { default: 'whiteAlpha.600' },
    'chrome.hover': { default: 'whiteAlpha.100' },
    'chrome.active': { default: 'whiteAlpha.200' },
    'chrome.border': { default: 'whiteAlpha.200' },
  },
  // A gentle lift under controls, cards and loop segments, with the light
  // stroke marking the edge. Light only: dark relies on its strokes, as a
  // shadow doesn't show against near-black.
  shadows: {
    raised: {
      default: '0 1px 2px rgba(31, 30, 28, 0.06), 0 2px 6px rgba(31, 30, 28, 0.05)',
      _dark: '0 0 #0000',
    },
    // The raised shadow as a filter, for shapes cut out with clip-path.
    drop: {
      default: 'drop-shadow(0 1px 1px rgba(31, 30, 28, 0.07)) drop-shadow(0 2px 4px rgba(31, 30, 28, 0.06))',
      _dark: 'none',
    },
    segment: {
      default: '0 1px 2px rgba(31, 30, 28, 0.07), 0 3px 8px rgba(31, 30, 28, 0.06)',
      _dark: '0 0 #0000',
    },
  },
};

/*
 * Button styles, Material 3 Expressive. Each works at any Chakra size: sm in
 * the row under the timeline, md in dialogs, lg for the homepage's big calls
 * to action (Open the demo, Find your song).
 *   loud:   light purple with a purple label and stroke. The main action: the one answering what
 *           the person just did (Save loop, Update), the Share button, and
 *           every dialog's confirming action (Save loop, Copy link, Log in),
 *           except a destructive one, which is danger.
 *   loudInverse: loud for dark surfaces, an off-white fill with ink text.
 *           The demo card's button on the homepage.
 *   tonal:  the light purple container. The one standing control that leads,
 *           Play.
 *   pill:   neutral fill. Standing controls, such as Restart.
 *   glass:  see-through white, with pill's stroke and shadow. Controls over
 *           the song's colour wash in the player's header (Details, Share).
 *   quiet:  outlined. Secondary choices beside a louder one (Cancel).
 *   danger: filled red. The action that destroys something for good (Delete
 *           account), only ever behind a confirmation.
 *   dangerTonal: the light red container. Delete beside Cancel and Save,
 *           where Undo follows.
 *
 * Shapes are Material 3 Expressive's, and belong to the size (see shape.ts):
 * every button is a pill at rest and its corners tighten when pressed, with a
 * spring. data-shape="square" gives the size's square shape instead, and a
 * selected toggle (aria-pressed) swaps round and square. Set a size, never a
 * height or a radius of a button's own, so the shapes stay right.
 *
 * Hover and press lay the label's colour over the fill, at 8% and 10%:
 * Material's state layers.
 */
// The hover edge is the darkest text color, border and ring alike, so it
// reads as one 2px line. Chakra has no boxShadowColor prop, so the color is
// written into the shadow itself. Used by controls that aren't Buttons, such
// as the speed selector.
export const HOVER_EDGE = 'fg.strong';
export const HOVER_RING = '0 0 0 1px var(--chakra-colors-fg-strong)';

/** A colour token as a CSS variable, for mixing in CSS. */
const cssColor = (token: string) => (token === 'transparent' ? 'transparent' : `var(--chakra-colors-${token.replace(/\./g, '-')})`);
/** Material's state layer: the `on` colour over `base` at `percent`. */
const stateLayer = (on: string, base: string, percent: number) =>
  `color-mix(in srgb, ${cssColor(on)} ${percent}%, ${cssColor(base)})`;

// Material's disabled button: a faint fill and a faded label, whatever the style.
const DISABLED_FILL = stateLayer('m3.onSurface', 'transparent', 10);
const DISABLED_LABEL = stateLayer('m3.onSurface', 'transparent', 38);
const disabledFilled = { bg: DISABLED_FILL, color: DISABLED_LABEL, borderColor: 'transparent' };

/**
 * A filled button: `base` fill, `on` label, state layers of the label colour,
 * and an `edge`: a 1px stroke a small step from the fill, so every button is
 * drawn the same way, stroke and shadow.
 */
const filled = (base: string, on: string, edge?: string) => ({
  bg: base,
  ...(edge && { border: '1px solid', borderColor: edge }),
  color: on,
  // Hover only where there's a pointer that hovers, so a tap doesn't leave it tinted.
  '@media (hover: hover)': { _hover: { bg: stateLayer(on, base, 8), _disabled: disabledFilled } },
  _active: { bg: stateLayer(on, base, 10) },
  _disabled: disabledFilled,
  // Every filled button sits at the same gentle elevation.
  boxShadow: 'raised',
});

/** A size: its height and padding, and its shapes as CSS variables that baseStyle reads. */
const buttonSize = (size: ButtonSize, rest: Record<string, unknown> = {}) => {
  const shape = BUTTON_SHAPES[size];
  return { h: `${shape.height}px`, minW: `${shape.height}px`, px: `${shape.padding}px`, ...rest, ...shapeVars(shape) };
};

/** The scrim behind dialogs and sheets: ink at 40%. */
const SCRIM = 'rgba(22, 23, 25, 0.4)';
/** Dialogs and sheets float well above the page. */
const OVERLAY_SHADOW = '0 2px 6px rgba(22, 23, 25, 0.08), 0 12px 32px rgba(22, 23, 25, 0.16)';
/** A dialog's or sheet's title: the player header's title type, left-aligned. */
const OVERLAY_HEADER = { px: '6', pt: '6', pb: '2', fontSize: '20px', lineHeight: '1.25', fontWeight: '600', letterSpacing: '-0.02em' };

const components = {
  // A loop in the loop player's card row: a selectable surface in its loop's
  // colour (--card-color). Selected (data-selected), it fills with the colour,
  // takes its edge, and its corners open from large-increased to extra-large:
  // Material 3 Expressive's selected shape.
  LoopCard: {
    baseStyle: {
      borderRadius: 'm3.large',
      border: '1px solid',
      borderColor: 'hairline.strong',
      bg: 'wash',
      boxShadow: 'raised',
      // Its own text colour, so it reads the same on any background.
      color: 'm3.onSurface',
      transitionProperty: 'border-radius, background-color, border-color, box-shadow',
      transitionDuration: `${SPRING_DURATION}, ${EFFECTS_DURATION}, ${EFFECTS_DURATION}, ${EFFECTS_DURATION}`,
      transitionTimingFunction: `${SPRING_EASING}, ${EFFECTS_EASING}, ${EFFECTS_EASING}, ${EFFECTS_EASING}`,
      _selected: {
        borderRadius: 'm3.largeIncreased',
        borderColor: 'var(--card-color)',
        boxShadow: 'inset 0 0 0 0.5px var(--card-color), var(--chakra-shadows-raised)',
        bg: 'color-mix(in srgb, var(--card-color) 9%, var(--chakra-colors-m3-surface))',
      },
    },
  },
  // Tabs as Material 3's own site draws them: one rounded track, the
  // selected tab a pill in the light purple that slides along it, between a
  // segmented control and a tab bar. The selected label goes bold. The pill
  // is the indicator part, with the TabIndicator inside the TabList; the
  // track has a fixed width, since the indicator is only measured when the
  // selection changes.
  Tabs: {
    variants: {
      segmented: {
        tablist: {
          position: 'relative',
          bg: 'm3.surfaceContainer',
          borderRadius: 'm3.full',
          // The pill's spring overshoots: the track keeps it inside.
          overflow: 'hidden',
        },
        tab: {
          position: 'relative',
          zIndex: 1,
          flex: '1',
          h: '12',
          px: '4',
          borderRadius: 'm3.full',
          fontSize: '15px',
          fontWeight: '500',
          color: 'm3.onSurfaceVariant',
          transition: `color ${EFFECTS_DURATION} ${EFFECTS_EASING}, background-color ${EFFECTS_DURATION} ${EFFECTS_EASING}`,
          '@media (hover: hover)': { '&:not([aria-selected=true]):hover': { bg: 'wash' } },
          _selected: { color: 'm3.onPrimaryContainer', fontWeight: '600' },
          // Inside the tab: the track clips anything outside it.
          _focusVisible: { outline: '2px solid', outlineColor: 'm3.primary', outlineOffset: '-2px' },
        },
        indicator: {
          top: '0',
          bottom: '0',
          borderRadius: 'm3.full',
          bg: 'm3.primaryContainer',
          // Chakra sets its own 200ms ease inline; the spring wins.
          transitionDuration: `${SPRING_DURATION} !important`,
          transitionTimingFunction: `${SPRING_EASING} !important`,
        },
        tabpanel: { px: '0' },
      },
    },
  },
  // The song search bar (components/SongSearchBar.tsx): a raised pill with
  // the thin edge and shadow of the buttons, 48px tall, with room at the end
  // for its loud submit button.
  Input: {
    variants: {
      bar: {
        field: {
          h: '12',
          px: '5',
          borderRadius: 'm3.full',
          bg: 'm3.surfaceContainerLowest',
          border: '1px solid',
          borderColor: 'hairline.strong',
          boxShadow: 'raised',
          color: 'm3.onSurface',
          // 16px, so iPhones don't zoom in on focus.
          fontSize: '16px',
          transition: `border-color ${EFFECTS_DURATION} ${EFFECTS_EASING}, box-shadow ${EFFECTS_DURATION} ${EFFECTS_EASING}`,
          _placeholder: { color: 'm3.onSurfaceVariant', opacity: 1 },
          // No browser-drawn clear button: the submit button sits there.
          '&::-webkit-search-cancel-button': { appearance: 'none' },
          '@media (hover: hover)': { _hover: { borderColor: 'm3.outlineVariant' } },
          _focusVisible: {
            borderColor: 'm3.primary',
            boxShadow: '0 0 0 1px var(--chakra-colors-m3-primary), var(--chakra-shadows-raised)',
          },
          _invalid: {
            borderColor: 'm3.error',
            boxShadow: '0 0 0 1px var(--chakra-colors-m3-error), var(--chakra-shadows-raised)',
          },
        },
      },
    },
  },
  // A loop named in a song list (My songs, the home page's recent songs): a
  // small LoopCard, with the same surface and the same colour square by
  // start-time order (--chip-color). Not interactive.
  LoopChip: {
    parts: ['chip', 'dot'],
    baseStyle: {
      chip: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '1.5',
        h: '7',
        px: '2.5',
        borderRadius: 'm3.full',
        border: '1px solid',
        borderColor: 'hairline.strong',
        bg: 'wash',
        color: 'm3.onSurface',
        fontSize: '13px',
        fontWeight: '500',
        whiteSpace: 'nowrap',
      },
      dot: { flex: 'none', boxSize: '8px', borderRadius: '2px', bg: 'var(--chip-color)' },
    },
  },
  // Every dialog: the content panel's off-white and its rounded corners.
  // Dialogs (docs/dialogs-and-sheets-plan.md): decisions the app needs, and,
  // from tablet width up, the sheets too. Material's extra-large corners,
  // and 16px clear of the screen's edges on a phone.
  Modal: {
    baseStyle: {
      overlay: { bg: SCRIM },
      dialogContainer: { px: '4' },
      dialog: { bg: 'bg.panel', borderRadius: 'm3.extraLarge', boxShadow: OVERLAY_SHADOW },
      header: OVERLAY_HEADER,
      closeButton: { top: '4', insetEnd: '4', borderRadius: 'm3.full' },
      body: { px: '6', py: '2' },
      footer: { px: '6', pt: '5', pb: '6', gap: '3' },
    },
  },
  // The scrim, for the phone's navigation drawer and the sheets alike.
  Drawer: {
    baseStyle: { overlay: { bg: SCRIM } },
  },
  // Sheets on a phone (components/Sheet.tsx): floating 16px clear of the
  // screen's edges, every corner rounded, with a handle to drag them away.
  Sheet: {
    parts: ['surface', 'handle', 'header', 'body', 'footer'],
    baseStyle: {
      surface: {
        bg: 'bg.panel',
        borderRadius: 'm3.extraLarge',
        boxShadow: OVERLAY_SHADOW,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        w: '100%',
        maxW: '560px',
        mx: 'auto',
        maxH: 'calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom))',
        pointerEvents: 'auto',
      },
      // A 32×4 pill in a target big enough to grab, and a Close button for
      // screen readers and keyboards.
      handle: {
        display: 'grid',
        placeItems: 'center',
        alignSelf: 'center',
        w: '48px',
        h: '24px',
        flex: 'none',
        cursor: 'grab',
        touchAction: 'none',
        '&::before': { content: '""', w: '32px', h: '4px', borderRadius: 'm3.full', bg: 'color-mix(in srgb, var(--chakra-colors-m3-onSurfaceVariant) 40%, transparent)' },
        _focusVisible: { outline: '2px solid', outlineColor: 'm3.primary', borderRadius: 'm3.small' },
      },
      header: { ...OVERLAY_HEADER, pt: '1', touchAction: 'none' },
      body: { px: '6', py: '2', flex: '1', minH: '0', overflowY: 'auto' },
      // Stacked, full width, the main action on top (it comes last, as in a dialog).
      footer: { px: '6', pt: '5', pb: '6', display: 'flex', flexDirection: 'column-reverse', gap: '3', '& > *': { w: '100%' } },
    },
  },
  // A list of choices in a sheet, such as the speeds: each row is the
  // whole target, with Material's ring-and-dot radio.
  Radio: {
    variants: {
      row: {
        container: {
          w: '100%',
          minH: '12',
          px: '3',
          borderRadius: 'm3.medium',
          cursor: 'pointer',
          transition: `background-color ${EFFECTS_DURATION} ${EFFECTS_EASING}`,
          // Only with a real pointer: on a phone, :hover sticks after a tap.
          '@media (hover: hover)': { '&:hover': { bg: 'wash' } },
          '&:has(input:focus-visible)': { outline: '2px solid', outlineColor: 'm3.primary' },
        },
        control: {
          w: '5',
          h: '5',
          borderWidth: '2px',
          borderColor: 'm3.onSurfaceVariant',
          bg: 'transparent',
          _checked: {
            bg: 'transparent',
            borderColor: 'm3.primary',
            color: 'm3.primary',
            _hover: { bg: 'transparent', borderColor: 'm3.primary' },
          },
          _focusVisible: { boxShadow: 'none' },
        },
        label: { ms: '4', flex: '1', fontSize: '16px', fontWeight: '500', color: 'm3.onSurface', fontVariantNumeric: 'tabular-nums' },
      },
    },
  },
  Button: {
    baseStyle: {
      // The shape springs; colours ease without a bounce.
      transitionProperty: 'border-radius, background-color, border-color, color',
      transitionDuration: `${SPRING_DURATION}, ${EFFECTS_DURATION}, ${EFFECTS_DURATION}, ${EFFECTS_DURATION}`,
      transitionTimingFunction: `${SPRING_EASING}, ${EFFECTS_EASING}, ${EFFECTS_EASING}, ${EFFECTS_EASING}`,
      // Material's disabled colours replace Chakra's faded opacity.
      _disabled: { opacity: 1, cursor: 'not-allowed', boxShadow: 'none' },
      // The size's shapes (shape.ts). Round at rest, or square; a selected
      // toggle swaps them; pressed tightens either. Later rules win.
      borderRadius: 'var(--shape-round)',
      '&[data-shape="square"], &[aria-pressed="true"]': { borderRadius: 'var(--shape-square)' },
      '&[data-shape="square"][aria-pressed="true"]': { borderRadius: 'var(--shape-round)' },
      '&:not(:disabled):active, &[data-active]': { borderRadius: 'var(--shape-pressed)' },
    },
    sizes: {
      xs: buttonSize('xs'),
      sm: buttonSize('sm'),
      md: buttonSize('md'),
      lg: buttonSize('lg', { fontSize: 'md' }),
      xl: buttonSize('xl', { fontSize: 'md' }),
      '2xl': buttonSize('2xl', { fontSize: '2xl' }),
    },
    variants: {
      // Drawn like dangerTonal: a light fill, the colour in the label and a
      // visible stroke, so it carries the same stroke-and-shadow elevation
      // as every other button. Primary on primaryContainer is 5.0:1 (5.5:1 in dark).
      loud: filled('m3.primaryContainer', 'm3.primary', 'edge.tonal'),
      loudInverse: filled('bg.panel', 'ink', 'edge.inverse'),
      tonal: filled('m3.primaryContainer', 'm3.onPrimaryContainer', 'edge.tonal'),
      pill: {
        ...filled('wash', 'm3.onSurface'),
        border: '1px solid',
        borderColor: 'hairline.strong',
        boxShadow: 'raised',
      },
      glass: {
        ...filled('glass', 'm3.onSurface'),
        border: '1px solid',
        borderColor: 'hairline.strong',
        boxShadow: 'raised',
      },
      quiet: {
        bg: 'transparent',
        color: 'm3.onSurfaceVariant',
        border: '1px',
        borderColor: 'm3.outlineVariant',
        '@media (hover: hover)': {
          _hover: {
            bg: stateLayer('m3.onSurfaceVariant', 'transparent', 8),
            _disabled: { bg: 'transparent' },
          },
        },
        _active: { bg: stateLayer('m3.onSurfaceVariant', 'transparent', 10) },
        _disabled: { bg: 'transparent', color: DISABLED_LABEL, borderColor: stateLayer('m3.onSurface', 'transparent', 12) },
      },
      // Material's standard icon button: the icon alone, no fill, stroke or
      // shadow, with state layers. Header actions such as Share.
      standard: {
        bg: 'transparent',
        color: 'm3.onSurface',
        '@media (hover: hover)': { _hover: { bg: stateLayer('m3.onSurface', 'transparent', 8) } },
        _active: { bg: stateLayer('m3.onSurface', 'transparent', 10) },
        _disabled: { bg: 'transparent', color: DISABLED_LABEL },
      },
      danger: filled('m3.error', 'm3.onError', 'edge.danger'),
      dangerTonal: filled('m3.errorContainer', 'm3.onErrorContainer', 'edge.dangerTonal'),
    },
  },
};

const styles = {
  global: {
    // Toasts at the bottom sit 32px higher than Chakra's default, so a strip of
    // the content panel shows beneath them: the dark ones otherwise run into
    // the dark frame around it.
    '[id^="chakra-toast-manager-bottom"]': { marginBottom: '32px !important' },
    // Increase contrast (the device setting): edges and secondary text
    // darken. !important, and the dark rule's extra specificity, so these win
    // over the colour mode's own values.
    '@media (prefers-contrast: more)': {
      ':root': {
        '--chakra-colors-hairline': 'rgba(31, 30, 28, 0.28) !important',
        '--chakra-colors-hairline-strong': 'rgba(31, 30, 28, 0.38) !important',
        '--chakra-colors-m3-onSurfaceVariant': '#4A4844 !important',
      },
      ':root[data-theme="dark"]': {
        '--chakra-colors-hairline': 'rgba(255, 255, 255, 0.28) !important',
        '--chakra-colors-hairline-strong': 'rgba(255, 255, 255, 0.38) !important',
        '--chakra-colors-m3-onSurfaceVariant': '#C8C8D0 !important',
      },
    },
  },
};

const fonts = {
  body: `'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  heading: `'Inter Variable', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
};

export const theme = extendTheme({ config, semanticTokens, components, styles, fonts, radii: m3Radii });
