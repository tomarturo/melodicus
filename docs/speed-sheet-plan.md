# Speed sheet: plan

> **Decided:** no slider. A custom speed would need a way to confirm it,
> and that means a submit button in the sheet. What shipped: tapping the
> speed in the middle of the − / 1× / + group opens a sheet with every
> speed as a radio button, 1× marked Normal. One tap applies the speed and
> closes the sheet, and so does tapping the speed already picked.
> - The arrow keys move the speed and leave the sheet open; Enter or Escape
>   closes it.
> - The reset to 1× on the middle tap is gone: 1× Normal is in the sheet.
> - From `md` up it's a dialog, as the rule says.
>
> The rest of this page is the original plan, kept for the record.

The last item in dialogs-and-sheets-plan.md. Speed gets a sheet with every
preset as a radio button and a slider for anything in between.

## What's there today

- The footer's speed control is a connected group: − / `1×` / +.
- − and + step through eight presets: 0.25, 0.5, 0.75, 1, 1.25, 1.5,
  1.75 and 2.
- Tapping `1×` resets to normal speed.
- The step only works on the presets: `PLAYBACK_RATES.indexOf(rate)`. Any
  other rate gives −1, so − is disabled and + jumps to 0.25.
- The speed isn't saved. Each song starts at 1×.
- The play button spins at the speed, so any rate works there.

## The sheet

Tapping the speed in the middle of the group opens the sheet. − and + stay
for quick steps.

```
        ───
  Speed

  ○ 0.25×
  ○ 0.5×
  ○ 0.75×
  ● 1×   Normal
  ○ 1.25×
  ○ 1.5×
  ○ 1.75×
  ○ 2×

  Custom                       0.85×
  ├───────●──────┼──────┼──────┤
  0.25×          1×            2×
```

- **Radio buttons.** One row each, the whole row is the target (48px), and
  1× carries "Normal". Picking one applies it and closes the sheet.
- **Slider.** It runs from 0.25× to 2× in steps of 0.05, with marks at 0.5,
  1, 1.5 and 2. The readout on the right updates as you drag. The speed
  applies when you let go, so the audio doesn't stutter through every step.
  The sheet stays open after a drag.
- **One value, two ways in.** If the slider lands on a preset, that radio
  checks. Between presets, no radio is checked and the readout says the
  speed. Picking a radio moves the slider to it.
- **No footer.** Every change applies straight away, so there's nothing to
  save or cancel. You close the sheet with the handle, the scrim or Escape.
- **Keyboard and screen readers.**
  - The radios are a real radio group: the arrow keys move between them.
  - The slider is a real slider: the arrow keys move it one step, and Page
    Up / Page Down move it 0.25.
  - The slider reads its value as "0.85 times".
- **Drag conflicts.** The sheet only drags from its handle and title, so
  dragging the slider sideways never moves the sheet.

## The group with a custom speed

- − and + step to the nearest preset below or above. From 0.85×, − goes to
  0.75× and + goes to 1×.
- The middle shows the speed as it is ("0.85×"). Its width is fixed, so
  the group doesn't shift.
- Tapping the middle opens the sheet instead of resetting. Resetting moves
  into the sheet, as 1× Normal.

## How it's built

- `SpeedSheet`, built on `Sheet`, in `src/features/player/page/`.
  `SpeedControl` and `PLAYBACK_RATES` move there from LoopPlayerPage.
- `nearestRate(rate, direction)` for − and +, with unit tests.
- The radio rows and the slider get their look from the theme:
  - a `Radio` style in the `m3` colours;
  - a `Slider` style with the m3 track, a 44px thumb target, and marks.
  No one-off styles in the component.
- The controller reads back the speed YouTube actually took
  (`onPlaybackRateChange`) and shows that, not the one we asked for. If the
  player rounds a speed, the sheet tells the truth.
- Analytics: `playback_rate_change` gets a `via` of `preset`, `custom`,
  `step` or `reset`.
- Tests:
  - picking a radio applies it and closes;
  - a slider drag applies on release, and checks no radio between presets;
  - the arrow keys work on both;
  - − and + work from a custom speed;
  - on desktop, the dialog version.

## Risk to settle first

YouTube's IFrame API calls `setPlaybackRate` a suggestion. YouTube's own
player has offered custom speeds in 0.05 steps for a while, but the embed
may still round to its listed rates (`getAvailablePlaybackRates`).

If it rounds to quarters, the slider can't do anything the radios don't.
So the first step is a check on the Vercel preview, on desktop and on an
iPhone:
1. set 0.85;
2. read back `getPlaybackRate()`.

It can't be checked from here: YouTube isn't reachable in this environment.

## Order of work

1. The YouTube check above.
2. `nearestRate`, and − / + working from any speed.
3. The theme's `Radio` and `Slider` styles.
4. `SpeedSheet`, opened from the middle of the group; reading back the real
   speed.
5. Tests and screenshots.

## Questions

- Tapping the middle used to reset to 1×. Is moving reset into the sheet OK?
- Should picking a radio close the sheet (proposed), or leave it open?
- From `md` up, sheets become dialogs. For something this small, would a
  popover anchored to the speed button be better there? It would break the
  rule, but a dialog in the middle of a desktop screen is a lot for a speed.
- Range and step: 0.25–2 in 0.05 steps (proposed, matching YouTube), or
  coarser, such as 0.1?
- Should the speed carry over between songs, or reset per song as now? Out
  of scope unless you want it.
