# Song details: plan

The player's header has a Details button (the info icon, paired with Share).
It is to open the song's thumbnail and what we know about the song. The
button is in place; what it opens waits for the dialog and bottom sheet work,
which decides how every dialog in the app is presented.

## What it's for

- **Is this the right video?** The channel tells a studio version from a live
  one, a cover or a re-upload, which matters when learning a part.
- **Back to the source.** A way to open the video on YouTube.
- **A moment for the song.** The full thumbnail, larger than the header's
  square crop.

## What it shows

Only what we already fetch. No new requests and no new API quota.

| Item | Where it comes from |
| --- | --- |
| The full 16:9 thumbnail | `mqdefault.jpg` (320×180) from the video ID, as the header uses. `hqdefault` is larger but 4:3 with black bars. |
| Song name and artist | The title, split on " - " as the header does. |
| Length | The video lookup (`contentDetails.duration`). |
| Channel | Search keeps it; the video lookup gets it from YouTube but our server drops it (`api/_youtube.ts`). Pass it through. |
| Description | Search keeps a short one; the video lookup gets the full one and drops it. Pass it through, shown clamped to a few lines with "More". Often empty for music uploads, so the layout must not depend on it. |
| Loops | How many loops the song has, from what's on the page. |
| Saved | When the song was saved, if it was (`savedAt` on the song). |
| Open on YouTube | A link to `youtube.com/watch?v=<id>`. |

Not shown: the upload date, views or likes. Search doesn't keep them, and the
rule is to fetch nothing beyond what search uses.

## Layout

1. The thumbnail, full width, with the panel's large corner radius.
2. The song name (title type), with the artist under it (the header's
   subline style).
3. A short facts row: channel · length · loops.
4. The description, clamped, if there is one.
5. Open on YouTube, as the main action, with Close beside it in a dialog.
   A sheet closes by dragging or tapping outside instead.

## Open questions, for the dialog and bottom sheet branch

- Sheet on a phone and a dialog on desktop, or a sheet everywhere?
- Does the thumbnail run edge to edge in a sheet, under the drag handle?
- Should tapping the header's cover art open it too, alongside the button?
- Does Share's copy-link dialog become a sheet on a phone as well? Ideally
  both follow one rule.

## Work

- `api/_youtube.ts`: keep `channelTitle` and `description` in the video
  lookup's result, and update its test.
- `src/lib/youtube.ts`: carry them through, decoded like the title.
- A `SongDetails` component on the shared dialog or sheet, once that's
  settled, opened from the Details button in `LoopPlayerPage.tsx`
  (`HeaderActions`).
