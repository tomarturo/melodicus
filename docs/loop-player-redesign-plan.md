# Loop player redesign: implementation plan

This plan brings the Material 3 Expressive loop prototype
([Melodicus loop selector](https://claude.ai/artifact/HDCtbYrLFbx1FKKQsfABWD))
into this codebase. It covers the theme, the player and timeline logic, the new
page layout, testing and rollout.

The prototype was designed for a phone (an iPhone 13 mini, with no page
scrolling). Production also runs on an iPad on a music stand and on desktop, so
part of this work is a tablet and desktop design pass that the prototype hasn't
had yet (see decision 4).

---

## 1. Decisions to make first

Each decision below changes the scope of the work. A recommendation is given
for each.

| # | Decision | Recommendation | Why |
| --- | --- | --- | --- |
| 1 | Keep wavesurfer.js for the timeline, or replace it with our own component | **Replace it** | See section 3. Without a waveform, wavesurfer only draws a solid bar, a ruler and regions. Every prototype behaviour (nested insets, tap to select, snapping, zoom to a loop, the overview bar) would mean working against its regions plugin and its encapsulated styles, which `useWaveformTimeline.ts` already does with `!important` overrides and event workarounds. |
| 2 | Keep drag-to-create on the track | **Drop it** | In the prototype a tap on the track seeks or selects, and new loops come from the + tile (the 8 s ending at the playhead), then get adjusted with handles. Supporting drag-to-create as well would make taps and drags on the track ambiguous. The README's feature list ("drag across the timeline to mark a part") needs rewording. |
| 3 | Keep "Save as new" (currently offered after you move a saved loop's edges) | **Drop it** | With snapping, making a second loop over the same span is quick: tap +, then snap its edges. Edit mode then needs only Delete, Cancel and Save. |
| 4 | Layout for tablet and desktop | **Do a design pass before phase 4** | Your main use case is an iPad on a stand. The phone layout could simply be centred at a maximum width, but on an iPad that wastes the space. One question is whether the card carousel becomes a grid. |
| 5 | Where Share and Save song go (they currently sit over the video thumbnail, which the prototype removes) | **Share as an icon button at the end of the song row. Save song as a full-width banner above the band while a share link's loops are unsaved** | The prototype has no slot for either. |
| 6 | Fonts and icons | **Keep Phosphor icons and the current fonts for now** | Changing the brand typography is separate from this work. Phosphor's fill and regular weights cover every icon the prototype uses. |
| 7 | Dark theme | **Generate the dark tokens now, but ship the dark theme as its own follow-up** | The generated colour scheme includes dark values at no extra cost. Switching to dark touches every screen, not just the player. |

---

## 2. Theme: Material 3 tokens in Chakra (phase 1)

This phase re-skins the existing UI without changing any behaviour, and it can
ship on its own. It stays on **Chakra v2**: moving to Chakra v3 is a separate
migration and shouldn't be mixed into this work.

### Colour
- Add `scripts/m3-tokens/`, a generator in the style of the existing
  `scripts/og-image` and `scripts/app-icons`. It uses Google's
  `@material/material-color-utilities` (a dev dependency) to build a
  `SchemeTonalSpot` from one starting colour, and writes
  `src/theme/m3Tokens.ts` with both light and dark values. Nothing is added to
  the runtime bundle.
- Map the generated roles onto the existing `semanticTokens` so that current
  components follow automatically:
  - `bg.panel` → `surface`
  - `bg.muted` → `surfaceContainerHighest`
  - `fg.default` → `onSurface`
  - `fg.muted` → `onSurfaceVariant`
  - `border.default` → `outlineVariant`
  - and so on.
- Add the Material 3 roles the prototype uses: `primary`, `onPrimary`,
  `primaryContainer`, `onPrimaryContainer`, `surfaceContainer` (the band), and
  `error` / `errorContainer`.
- Loop palette: six colours, each with a light and a dark value, in
  `src/theme/loopColors.ts`. A loop's colour comes from its position in
  `orderedLoops`, so `Section` doesn't need a colour column.

### Buttons
The existing variants map onto Material 3's, keeping their names so call sites
don't change:

| Today | Material 3 | Used by in the new design |
| --- | --- | --- |
| `loud` | filled (`primary`) | Save, the + tile |
| `pill` | tonal (`primaryContainer`) | Play |
| `pill` (neutral) → new `neutral` | filled neutral (`surfaceContainerHighest`) | Restart, speed −/+, the 1× button, zoom |
| `quiet` | outlined | dialogs |
| `danger` | error container | Delete (red pill with the word Delete) |

- **Shape:** pills at rest. On press, corners tighten (for example 28 px → 16
  px) with a spring.
- **Connected button group:** a `ButtonGroup` with `isAttached` as the base,
  with inner corners of about 10 px and outer corners fully round.

### Motion
- Add `src/theme/motion.ts` with the spring constants: the prototype's
  `cubic-bezier(.34,1.56,.64,1)` for CSS, and the matching Framer Motion spring
  (`stiffness ≈ 500, damping ≈ 30`).
- The play button's shape change from circle to scalloped "cookie" uses
  `clip-path: polygon()` with two polygons that have the same number of points,
  animated by CSS, as in the prototype. The polygon generator moves over
  unchanged.
- Respect `prefers-reduced-motion`, as the prototype does.

---

## 3. Timeline: replacing wavesurfer (phases 2–3)

### What wavesurfer does today, and what replaces each part

| wavesurfer today | Replaced by |
| --- | --- |
| A solid track bar (`renderTrackBar`) and a played-part colour | Nothing. The prototype has no bar: ticks on the tonal band. |
| Timeline plugin (the ruler) | Tick labels drawn by our existing SVG tick code (`tickPath` in `timelineLogic.ts`) |
| Regions plugin (loops and handles) | Absolutely positioned `div`s inside a scroll container |
| Click to seek, scrolling and zoom (`minPxPerSec`) | Our own `scrollLeft` and pixels-per-second, which `pixelsPerSecond` and `followScrollLeft` already work out |
| Cursor | A playhead element moved with `transform`, through `controller.subscribeTime`, without React state |

What stays: `PlayerController` (as the only owner of the YouTube player), the
separate time channel, `followScrollLeft`, `orderedLoops`, `drawableSections`
and `tickPath`. Once `HomeStory` no longer imports from the timeline (it uses
`LOOP_GRIP` and `loopPillStyle`), `wavesurfer.js` comes out of
`package.json`.

### New pure functions in `timelineLogic.ts`, each with unit tests
These are ported from the prototype:
- `loopDepths(loops)`: for each loop, how many longer loops fully contain it,
  capped at 3. This sets each block's vertical inset (18 px per level).
- `hitLoop({ time, yWithinTrack, trackHeight, loops, depths, selectedId, pxPerSec })`:
  the loop that a tap at this point selects. The innermost loop wins, then the
  selected loop, then the shortest. If nothing is directly under the tap, a
  loop within 10 px still counts.
- `snapTime({ time, edges, pxPerSec })`: snaps to the nearest edge within 10
  px. The edges are the other loops' starts and ends, plus 0 and the song's
  duration.
- `zoomToFit({ loop, viewWidth, duration })`: the zoom level at which the loop
  fills about 50% of the width, and the scroll position that centres it.
  `ZOOM_LEVELS` grows from `[1, 2, 4, 8]` to `[1, 2, 4, 8, 16, 32, 64]`, which
  a short loop in a long song needs on a phone.
- `newLoopRange({ playhead, duration })`: the 8 s ending at the playhead,
  clamped to the song.
- `loopColor(index)`: picks from the loop palette.

### New components in `src/features/player/timeline/`
- `LoopTimeline.tsx`: the scroll container, ticks, loop blocks, the playhead
  and its time bubble. Pinch and ctrl+wheel zoom. The tap rules:
  - **In view mode:**
    - A tap on a loop that isn't selected selects it.
    - A tap inside the selected loop seeks.
    - A tap on empty track seeks and switches to Full track.
  - **In edit mode:** only the draft loop's handles and body can be dragged,
    with snapping. The dashed guide line shows while an edge is snapped.
    `navigator.vibrate(8)` fires where the browser supports it.
- `TimelineOverview.tsx`: the mini-map scrollbar. Zoom buttons at each end, a
  draggable window, and loop marks: neutral, except the selected loop in its
  colour.
- `useTimelineView.ts`: zoom level, scroll position, following the playhead,
  and the "the user scrolled, stop following" timer, moved over from
  `useWaveformTimeline`.

---

## 4. Player state: selection and edit mode (phase 2)

`PlayerController` stays the only owner of playback. Its loop state changes
from "one free selection plus where it came from" to "the selected saved loop,
or none".

- **Selection:** `selectedId: string | null` replaces `hasCustomLoop` and
  `loopOrigin`. The playing loop comes from it: the selected section's
  times, or `fullLoop(duration)` when nothing is selected.
  - `selectLoop(section)`: zoom to fit, seek to its start, follow the
    playhead.
  - `selectFullTrack()`: zoom out.
  - `jumpToLoop` and `clearLoop` become these two.
- **Edit session:** `edit: { sectionId: string | null; draft: { name, start, end }; original } | null`.
  - `openEdit(section?)`: with no section it starts a new loop from
    `newLoopRange`.
  - `updateDraft(patch)`: while editing, the draft is what plays and wraps,
    replacing `previewLoop`. Keep the mute-while-scrubbing behaviour.
  - `closeEdit()`.
- **Removed:**
  - `startNewLoop`, `resetLoop`, `setLoopOrigin`, `previewLoop`,
    `endLoopPreview`
  - `selection.ts` (and its "modified" status), because there's no free-form
    selection anymore
  - `LoopSelectionBar`, `LoopPills` and `SectionNameModal`

### Storage
- Add `updateSection(videoId, sectionId, { name, start_time, end_time })` to
  `SectionsRepository`, with local and Supabase versions plus tests in
  `localSectionsRepo.test.ts` and `supabaseSectionsRepo.test.ts`. Save in edit
  mode changes the name and the times together. Two separate calls (rename,
  then retime) could leave a half-saved loop if the second one fails.
- Keep `renameSection` and `retimeSection` until nothing calls them.
- **Share-link loops** (ids starting `from-link-`): Save, Delete and New
  behave as they do today. The first change saves the song with all of the
  link's loops (`saveSongWith`). The existing handlers in `VideoPage.tsx`
  merge into a single `handleSaveEdit`.

### Messages (`notify`)
- On the player page, show the message bar at the **top** of the screen.
  Tapping anywhere outside it dismisses it.
- Wording:
  - "Loop saved" or "Changes saved" after Save.
  - On Cancel, only if something changed: "Changes discarded" or "New loop
    discarded", with Undo, which reopens the edit with the discarded draft.
  - After Delete: "Deleted “…”", with Undo, which uses the existing
    `restoreSection`.

---

## 5. Page layout (phase 4)

The new layout lives in `src/features/player/LoopPlayerPage.tsx`, behind a
flag (see section 7). `VideoPage.tsx` keeps the data and mutation wiring and
renders either the old body or the new one.

From top to bottom, the page fills the screen height without scrolling:
1. **The app's top bar:** stays (the app shell's mobile header).
2. **Song row:** the title (truncated) and artist; Share as an icon button at
   the right end. In edit mode this row is replaced by the edit header: a name
   field (dashed underline, solid on focus) and a line such as
   "1:02 → 1:14 · 12 s".
3. **Band** (full-bleed `surfaceContainer`): `LoopTimeline`, then
   `TimelineOverview`, then, in edit mode only, a row with Delete (a red pill;
   hidden for new loops) followed by equal-width Cancel and Save.
4. **Card row** (view mode only):
   - A carousel that snaps to cards, aligned left. The first card is Full
     track.
   - Each loop card shows its colour dot, name, and "start → end". The
     selected card shows a pencil that opens edit mode.
   - A fade on the right edge appears only when more cards are hidden.
   - A pinned **+ tile** in the `primary` colour sits outside the scroller on
     the right. With no loops it reads "New loop" and is wider; after that it
     shows only the plus icon.
5. **Footer controls:** the same in both modes, so Play never moves. Restart
   (neutral), Play (tonal, with the shape change), and speed as a connected
   group: − (neutral), the speed value (neutral), + (neutral).

The **video thumbnail** goes away on phones. Whether it stays on tablet and
desktop is part of decision 4. The YouTube player stays hidden, as it is today.

Below 760 px of height, the prototype's compact sizes apply: a smaller header,
44 px buttons, and a 68 px play button.

---

## 6. Analytics

Update `docs/analytics-plan.md` and `src/lib/analytics.ts`:
- `loop_play` → `loop_select` with `source: 'card' | 'timeline'`. Keep sending
  `loop_play` as well for one release, so existing reports carry on.
- New events:
  - `loop_edit_open` with `{ is_new }`
  - `loop_edit_cancel` with `{ changed }`
  - `loop_edit_cancel_undo`
- `loop_create`, `loop_rename` and `loop_retime` are sent from Save, based on
  what changed. A single Save can send both `loop_rename` and `loop_retime`.
- The "Activation" funnel (`video_open` → `loop_create`) is unchanged.

---

## 7. Rollout and testing

### Flag
A `?player=next` query parameter, remembered in `localStorage`, switches
`VideoPage` to the new layout. This lets you test against real songs and real
saved loops on your phone while production stays as it is. Once it's
approved, remove the flag and the old components.

### Tests
- **Unit (Vitest):**
  - every new pure function in `timelineLogic.ts`
  - the controller's selection and edit methods, in
    `playerController.test.tsx`
  - `updateSection` in both repositories
- **End to end (Playwright, using the existing fake YouTube iframe API):**
  rewrite `selection.spec.ts`, `loops.spec.ts` and `player.spec.ts` for the
  new interactions. That's 26 tests today. Cover:
  - selecting a loop from a card and from the timeline
  - drilling into a nested loop and back out to the outer loop
  - snapping while dragging a handle
  - Save, Cancel and Undo, and Delete and Undo
  - share-link loops being saved on their first edit
  - no vertical scrolling at 375×629, 375×560 and 375×500 (the prototype's
    checks)
- Leave `share-links.spec.ts` and `saved-songs.spec.ts` unchanged. They should
  pass unmodified, which shows the data layer is untouched.

---

## 8. Phases

Each phase is one pull request, or a few. Each one leaves `main` deployable.

| Phase | Scope | Visible change | Size | Status |
| --- | --- | --- | --- | --- |
| 1 | Token generator, Material 3 semantic tokens, button variants, motion constants | The current UI in the new colours and shapes | M | Done (#54) |
| 2 | Pure timeline functions, controller selection and edit state, `updateSection`, with tests | None | M | Done (#56) |
| 3 | `LoopTimeline` and `TimelineOverview`, behind the flag | New timeline, flag only | L | Done (#57) |
| 4 | `LoopPlayerPage`: song row, band, cards, + tile, edit mode, footer, top message bar | The full new design, flag only | L | Done (#58) |
| — | Tablet and desktop design pass (decision 4) | — | Design | Done |
| 5 | Tablet and desktop layout, analytics, rewritten e2e tests, README text | — | M | Done (#59) |
| 6 | Turn the flag on for everyone. Delete the old timeline, `LoopPills`, `LoopSelectionBar`, `SectionNameModal`, `selection.ts` and wavesurfer, and update `HomeStory` | Live | S | Done |

Later, outside this plan: the dark theme (decision 7), and restoring each
song's last selected loop and speed.
