# Dialogs and sheets: plan

Every overlay in the app, what it is for, and how it should open. The aim is one
rule, applied the same way everywhere, built on one shared component.

## What's there today

| Overlay | Where | What it holds | Today |
| --- | --- | --- | --- |
| Log in or sign up | Sidebar, Save prompts | Email, then a 6-digit code; keyboard up the whole time | Centred Chakra modal |
| Share | Player header | A sentence, the link, Copy link | Centred Chakra modal |
| Delete your account? | Account page | Warning, type-to-confirm field, Cancel / Delete | Centred Chakra modal |
| Search | Rail, ⌘K / Ctrl K | Search field and a results list | Modal anchored near the top |
| Navigation | Phone menu button | The sidebar | Drawer from the left |
| Song options | My songs, each row | One item: Remove | Popup menu |
| Song details (new) | Player header, Details | Thumbnail and facts, Open on YouTube (see song-details-plan.md) | Not built |
| Speed picker (later) | Player, 1× | A list of speeds | Not built |

## The rule

**A dialog interrupts; a sheet is something you opened.**

1. **Dialogs: decisions the app needs before it goes on.** Centred, at every
   size. Destructive confirmations: Delete your account. Short, with
   explicit buttons, and no dismissing by swiping (Escape and Cancel still
   close it).
2. **Sheets: tasks and content the person asked for.** A bottom sheet on a
   phone; a centred dialog from tablet width up, where the screen has room
   and a mouse is likely. Share, Song details, the speed picker. Dismissed by
   dragging down, tapping the scrim, Escape or Close.
3. **Keep as they are:**
   - **Search** stays anchored to the top. The keyboard takes the bottom of
     a phone's screen, and results need to show above it.
   - **Navigation** stays a drawer from the left, where the rail lives on
     larger screens.
   - **Song options** stays a menu: one item doesn't warrant a sheet. Its
     styling moves onto the theme (it hard-codes red.700 and red.50 today).

**Log in is the hard case.** It is a task, so a sheet by the rule, but the
keyboard is up from start to finish. A bottom sheet with a field has to ride
above the keyboard, which iOS Safari makes fiddly (the visual viewport, not
the layout viewport, shrinks). Options:

- A sheet that grows to nearly full height on a phone, with the field at its
  top, so the keyboard never covers it. **Recommended.**
- Keep it a centred dialog, pinned near the top on a phone like Search.

## How they look

From Material 3, in our theme's terms:

- **Corners:** dialogs `m3.extraLarge` (28px) all round; sheets 28px on the
  top corners only.
- **Surface:** `bg.panel`, with the `raised` shadow in light; the scrim is
  ink at about 40%.
- **Sheet handle:** a 32×4 pill, `m3.onSurfaceVariant` at 40%, 8px from the
  top. It is also a button (Close), for screen readers and keyboards.
- **Header:** the title in the header's title type, left-aligned. A close (×)
  icon button only on dialogs and desktop sheets; a phone sheet has its
  handle.
- **Actions:** right-aligned in a dialog, `quiet` then the main action
  (`loud`, or `danger` for a destructive one). In a sheet, full width and
  stacked, main action first, above the home indicator
  (`env(safe-area-inset-bottom)`).
- **Height:** a sheet fits its content up to 90% of the screen
  (`90dvh`), then scrolls inside.
- **Motion:** sheets slide up with the theme's spring; dialogs fade and scale
  from 95%. Reduced motion: fade only.

## How it's built

One component, `Sheet`, on Chakra's own Modal and Drawer, so focus
trapping, Escape, scroll locking and the portal work the same as today, and
there is no second dialog system.

- `Sheet` renders a bottom `Drawer` below the `md` breakpoint and a `Modal`
  at `md` and up, with the same header, body and actions slots in both.
- Drag to dismiss: a small pointer handler on the handle and header. Past a
  third of the sheet's height, or flicked down, it closes; otherwise it
  springs back. No gesture library.
- The keyboard: while a field is focused, the sheet sits on
  `visualViewport.height`, so it rides above the keyboard on iOS.
- `Dialog`: the existing Modal, restyled to the shapes above, for the
  decisions in rule 1.

Alternatives considered: **vaul**, the drawer library behind many iOS-style
React sheets, is good but brings Radix's dialog alongside Chakra's: two
focus traps and two portal stacks to keep in step. Not worth it for four
sheets.

## Order of work

1. `Sheet` and the restyled `Dialog`, with tests for opening, Escape, scrim
   tap and drag to dismiss.
2. Share moves to `Sheet`.
3. Song details, built on `Sheet` (song-details-plan.md), wiring up the
   header's Details button.
4. Log in moves to `Sheet`, once the keyboard handling is proven on an iPhone.
5. Delete your account moves to the restyled `Dialog`.
6. Song options' menu onto the theme.
7. Later: the speed picker, as a `Sheet`.

## Decided

- The rule stands: dialogs for decisions, sheets for things you opened.
- Log in is a tall sheet: it fills the screen less the inset, so the
  keyboard never has to push it up.
- From `md` up, iPad included, sheets become dialogs.
- On phones nothing touches the screen's edges: dialogs and sheets both sit
  16px in from every edge (plus the safe areas), and sheets float with all
  four corners rounded.

## Done

Steps 1 to 6. Song details hides the channel when it is just the artist
again, and folds the description's blank lines until More is tapped. Still
to do: the speed picker.
