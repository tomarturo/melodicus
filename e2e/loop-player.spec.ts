import { expect, test, type Page } from '@playwright/test';
import { VIDEO_ID, VIDEO_TITLE, mockSupabase, mockYouTube, signIn } from './fixtures';

// The loop player: the timeline, the loop cards, edit mode and the playback controls.

const LOOPS = [
  { id: 'a', name: 'Intro riff', start_time: 8, end_time: 16 },
  { id: 'b', name: 'Chorus hook', start_time: 62, end_time: 74 },
  { id: 'c', name: 'Guitar solo', start_time: 128, end_time: 164 },
  { id: 'd', name: 'Solo pt 1', start_time: 128, end_time: 140 },
  { id: 'e', name: 'Solo pt 2', start_time: 140, end_time: 152 },
  { id: 'f', name: 'Solo pt 3', start_time: 152, end_time: 164 },
];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockYouTube(page, { player: true });
});

const openWith = async (page: Page, loops = LOOPS, hash = '') => {
  await page.addInitScript(
    ([videoId, saved]) => {
      if (saved.length > 0 && !sessionStorage.getItem('seeded')) {
        localStorage.setItem(`melodicus:v1:sections:${videoId}`, JSON.stringify(saved));
        sessionStorage.setItem('seeded', '1');
      }
    },
    [VIDEO_ID, loops] as const,
  );
  await page.goto(`/video/${VIDEO_ID}${hash}`);
  await expect(page.getByTestId('loop-timeline')).toBeVisible();
  // The page shows before the player is ready; the tests drive the player.
  await page.waitForFunction(() => (window as unknown as { __fakeYt?: { player: unknown } }).__fakeYt?.player);
};

/** A new loop opens on its name: typed here, then Done. */
const nameNewLoop = async (page: Page, name: string) => {
  const sheet = page.getByRole('dialog', { name: 'Name this loop' });
  await sheet.getByRole('textbox', { name: 'Loop name' }).fill(name);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toHaveCount(0);
};

/** A new loop opens on its name; Skip goes straight on to its edges. */
const skipNaming = async (page: Page) => {
  const sheet = page.getByRole('dialog', { name: 'Name this loop' });
  await sheet.getByRole('button', { name: 'Skip' }).click();
  await expect(sheet).toHaveCount(0);
};

const block = (page: Page, id: string) => page.locator(`[data-loop-id="${id}"]`);
const box = async (page: Page, id: string) => {
  const found = await block(page, id).boundingBox();
  if (!found) throw new Error(`no block for loop ${id}`);
  return found;
};
/** Taps the timeline at a point of a loop's block: x and y as fractions of it. */
const tapBlock = async (page: Page, id: string, x = 0.5, y = 0.5) => {
  const b = await box(page, id);
  await page.mouse.click(b.x + b.width * x, b.y + b.height * y);
};
const playerTime = (page: Page) => page.evaluate(() => (window as unknown as { __fakeYt: { player: { now(): number } } }).__fakeYt.player.now());
/** The selected card's name: Full track or a loop's. */
const selected = (page: Page) => page.locator('[aria-pressed="true"] b');
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A card's main button, which selects it. Its name starts with the loop's (the range follows). */
const card = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) });
/** Opens a loop for editing: select its card (unless it's selected: a tap would let go of it), then its pencil. */
const editLoop = async (page: Page, name: string) => {
  if ((await card(page, name).getAttribute('aria-pressed')) !== 'true') await card(page, name).click();
  await page.getByRole('button', { name: `Edit ${name}` }).click();
};
const savedHere = (page: Page) =>
  page.evaluate((videoId) => {
    const raw = localStorage.getItem(`melodicus:v1:sections:${videoId}`);
    return raw ? (JSON.parse(raw) as Array<{ name: string | null; start_time: number; end_time: number }>).map((loop) => [loop.name, loop.start_time, loop.end_time]) : null;
  }, VIDEO_ID);
/** Waits until the timeline's scroll has stopped: two readings in a row the same. */
const timelineAtRest = async (page: Page) => {
  let last = Number.NaN;
  await expect
    .poll(
      async () => {
        const now = await page.getByTestId('loop-timeline').evaluate((element) => element.scrollLeft);
        const still = now === last;
        last = now;
        return still;
      },
      { intervals: [150] },
    )
    .toBe(true);
};
/** Drags a handle by a number of px, slowly enough for every move to register. */
const dragHandle = async (page: Page, name: 'Loop start' | 'Loop end', dx: number) => {
  const handle = await page.getByRole('slider', { name }).boundingBox();
  if (!handle) throw new Error(`no ${name} handle`);
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 12 });
};

test('draws the saved loops on the timeline, a loop inside a longer one inset', async ({ page }) => {
  await openWith(page);
  await expect(page.locator('[data-loop-id]')).toHaveCount(6);
  const solo = await box(page, 'c');
  const part = await box(page, 'd');
  expect(part.y - solo.y).toBeCloseTo(18, 0);
  expect(solo.y + solo.height - (part.y + part.height)).toBeCloseTo(18, 0);
  // Not editing: no handles, only the playhead.
  await expect(page.getByRole('slider', { name: /^Loop (start|end)$/ })).toHaveCount(0);
  await expect(page.getByRole('slider')).toHaveCount(1);
});

test('a tap on a block selects its loop: the part under the finger, or the solo around it', async ({ page }) => {
  await openWith(page);
  await tapBlock(page, 'e');
  await expect(selected(page)).toHaveText('Solo pt 2');
  expect(await playerTime(page)).toBeCloseTo(140, 0);

  // Zoomed to the part now. The solo shows above it: a tap there selects the solo.
  const solo = await box(page, 'c');
  await page.mouse.click(solo.x + solo.width / 2, solo.y + 8);
  await expect(selected(page)).toHaveText('Guitar solo');
  expect(await playerTime(page)).toBeCloseTo(128, 0);

  // And a tap on a part inside the selected solo drills in.
  await tapBlock(page, 'f');
  await expect(selected(page)).toHaveText('Solo pt 3');
});

test('a tap inside the selected loop seeks; outside it, goes back to Full track', async ({ page }) => {
  await openWith(page);
  await card(page, 'Chorus hook').click();
  await expect(selected(page)).toHaveText('Chorus hook');

  await tapBlock(page, 'b', 0.75);
  await expect(selected(page)).toHaveText('Chorus hook');
  expect(await playerTime(page)).toBeCloseTo(71, 0);

  // Past the loop's end, on empty track.
  const chorus = await box(page, 'b');
  await page.mouse.click(chorus.x + chorus.width + 40, chorus.y + chorus.height / 2);
  await expect(selected(page)).toHaveText('Full track');
  expect(await playerTime(page)).toBeGreaterThan(74);
});

test('a new loop starts at the playhead; its end snaps to another loop’s edge; Save stores it', async ({ page }) => {
  await openWith(page);
  await page.evaluate(() => (window as unknown as { __fakeYt: { player: { seekTo(t: number): void } } }).__fakeYt.player.seekTo(62));
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'New loop' }).click();
  await skipNaming(page);
  await expect(page.getByTestId('loop-range')).toHaveText('1:02 → 1:10');
  // Not one of the saved loops: no Delete.
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);

  // Toward the chorus's end at 1:14, stopping a few px short: it snaps.
  const draft = await page.getByTestId('loop-draft').boundingBox();
  const pxPerSecond = draft!.width / 8;
  await dragHandle(page, 'Loop end', 4 * pxPerSecond - 4);
  await expect(page.getByTestId('snap-guide')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId('snap-guide')).toHaveCount(0);
  await expect(page.getByTestId('loop-range')).toHaveText('1:02 → 1:14');

  await page.getByRole('textbox', { name: 'Loop name' }).fill('Hook again');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Loop saved')).toBeVisible();
  await expect(selected(page)).toHaveText('Hook again');
  expect(await savedHere(page)).toContainEqual(['Hook again', 62, 74]);
});

test('a handle moves by keyboard; Cancel discards the change, and Undo brings it back to save', async ({ page }) => {
  await openWith(page);
  await editLoop(page, 'Intro riff');
  const end = page.getByRole('slider', { name: 'Loop end' });
  await end.focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(page.getByTestId('loop-range')).toHaveText('0:08 → 0:17.5');

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('loop-range')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('loop-range')).toHaveText('0:08 → 0:17.5');

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  expect(await savedHere(page)).toContainEqual(['Intro riff', 8, 17.5]);
});

test('holding a dragged handle at the edge of the view scrolls it, stretching the loop past what was in view', async ({ page, browserName }) => {
  // Skipped in WebKit for now: CI's WebKit, which draws without a GPU, manages
  // only a frame or two in the hold since the softer shadows went in. Not seen
  // on a real device; to be looked at.
  test.skip(browserName === 'webkit', 'Too few frames in CI’s WebKit since the shadows; to be looked at');
  await openWith(page);
  await editLoop(page, 'Solo pt 2');
  // Selecting the loop scrolls it smoothly into view; grab the handle once that's done.
  await timelineAtRest(page);
  const timeline = await page.getByTestId('loop-timeline').boundingBox();
  const end = await page.getByRole('slider', { name: 'Loop end' }).boundingBox();
  const before = await page.getByTestId('loop-timeline').evaluate((element) => element.scrollLeft);
  await page.mouse.move(end!.x + end!.width / 2, end!.y + end!.height / 2);
  await page.mouse.down();
  await page.mouse.move(timeline!.x + timeline!.width - 4, end!.y + end!.height / 2, { steps: 6 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  expect(await page.getByTestId('loop-timeline').evaluate((element) => element.scrollLeft)).toBeGreaterThan(before + 100);
  expect(Number(await page.getByRole('slider', { name: 'Loop end' }).getAttribute('aria-valuenow'))).toBeGreaterThan(170);
});

test('a new loop starts with its name: the quick-add words build it without the keyboard', async ({ page }) => {
  await openWith(page);
  await page.getByRole('button', { name: 'New loop' }).click();
  const sheet = page.getByRole('dialog', { name: 'Name this loop' });
  const sheetName = sheet.getByRole('textbox', { name: 'Loop name' });
  await expect(sheet.getByRole('button', { name: 'Done' })).toBeFocused();
  const words = sheet.getByRole('group', { name: 'Add to the name' });
  await words.getByRole('button', { name: 'Verse', exact: true }).click();
  await words.getByRole('button', { name: 'Riff', exact: true }).click();
  await words.getByRole('button', { name: 'B', exact: true }).click();
  await expect(sheetName).toHaveValue('Verse riff B');
  await expect(sheetName).not.toBeFocused();
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toHaveCount(0);

  // Then the edges, with the name in the header, the song in a slim bar above it.
  await expect(page.getByRole('textbox', { name: 'Loop name' })).toHaveValue('Verse riff B');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('E2E song');
  await expect(page.getByRole('button', { name: 'Song details' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Loop saved')).toBeVisible();
  await expect(selected(page)).toHaveText('Verse riff B');
});

test('Skip goes on to the edges unnamed', async ({ page }) => {
  await openWith(page);
  await page.getByRole('button', { name: 'New loop' }).click();
  const sheet = page.getByRole('dialog', { name: 'Name this loop' });
  await sheet.getByRole('button', { name: 'Solo', exact: true }).click();
  await sheet.getByRole('button', { name: 'Skip' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Loop name' })).toHaveValue('');
  await expect(page.getByTestId('loop-range')).toBeVisible();
});

test('wider, the timeline stays put between the song view and editing', async ({ page }) => {
  for (const [width, height] of [[820, 1180], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await openWith(page);
    const top = async () => (await page.getByTestId('loop-timeline').boundingBox())!.y;
    const before = await top();
    await editLoop(page, 'Guitar solo');
    await expect(page.getByTestId('loop-range')).toBeVisible();
    // The art shrinks with a spring; measure once it has settled.
    await page.waitForTimeout(500);
    expect(Math.abs((await top()) - before), `${width}×${height}`).toBeLessThanOrEqual(1);
    await page.keyboard.press('Escape');
  }
});

test('Escape leaves edit mode; an unchanged loop needs no Undo', async ({ page }) => {
  await openWith(page);
  await editLoop(page, 'Intro riff');
  await expect(page.getByTestId('loop-range')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('loop-range')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(selected(page)).toHaveText('Intro riff');
});

test('Delete in edit mode deletes the loop, and Undo brings it back', async ({ page }) => {
  await openWith(page);
  await editLoop(page, 'Chorus hook');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Deleted “Chorus hook”')).toBeVisible();
  await expect(page.locator('[data-loop-id]')).toHaveCount(5);
  await expect(selected(page)).toHaveText('Full track');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(card(page, 'Chorus hook')).toBeVisible();
});

test('nesting deeper than two levels: the timeline draws three at a time from the selected loop, each named', async ({ page }) => {
  await openWith(page, [
    ...LOOPS,
    { id: 'g', name: 'Bend lick', start_time: 142, end_time: 150 },
    { id: 'h', name: 'The bend', start_time: 143, end_time: 145 },
  ]);
  const timeline = page.getByTestId('loop-timeline');
  const label = (id: string) => timeline.locator(`[data-loop-id="${id}"] [data-loop-label]`);
  // Four levels deep, The bend waits until the focus moves down.
  await expect(timeline.locator('[data-loop-id="h"]')).toHaveCount(0);
  await expect(label('c')).toHaveText('Guitar solo');

  await page.locator('[data-card-id="e"]').click();
  await expect(label('e')).toHaveText('Solo pt 2');
  // The solo is a frame around Solo pt 2 now, so its name would sit on pt 2's.
  await expect(label('c')).toHaveCount(0);
  const bend = (await timeline.locator('[data-loop-id="h"]').boundingBox())!;
  await page.mouse.click(bend.x + bend.width / 2, bend.y + bend.height / 2);
  await expect(selected(page)).toHaveText('The bend');
});

test('the selected loop’s card tapped again lets go of the loop: the whole song, playback and the view left where they are', async ({ page }) => {
  await openWith(page);
  await card(page, 'Intro riff').click();
  await expect(selected(page)).toHaveText('Intro riff');
  await expect(card(page, 'Intro riff')).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => (window as unknown as { __fakeYt: { player: { seekTo(t: number): void } } }).__fakeYt.player.seekTo(12));
  await page.waitForTimeout(100);

  await card(page, 'Intro riff').click();
  await expect(selected(page)).toHaveText('Full track');
  await expect(card(page, 'Intro riff')).toHaveAttribute('aria-pressed', 'false');
  // Playback stays put, and the timeline stays zoomed in on the riff.
  expect(await playerTime(page)).toBeCloseTo(12, 0);
  await expect(page.getByRole('button', { name: 'Zoom out' })).toBeEnabled();
  // The playhead can go past the riff's end now.
  const range = await page.evaluate(() => document.querySelector('[role="slider"][aria-label*="layhead"]')?.getAttribute('aria-valuemax'));
  expect(Number(range)).toBeGreaterThan(16);
});

test('zoomed all the way out, a tap on the overview zooms in: onto the outermost loop there, which plays, or onto that point', async ({ page }) => {
  await openWith(page);
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  await expect(zoomOut).toBeDisabled();
  const bar = (await page.getByTestId('timeline-overview').boundingBox())!;
  // The song is 3:30; 2:26 is in Solo pt 2, inside Guitar solo: the solo is picked, not its part.
  const at = (seconds: number) => ({ x: bar.x + (seconds / 210) * bar.width, y: bar.y + bar.height / 2 });
  await page.mouse.click(at(146).x, at(146).y);
  await expect(selected(page)).toHaveText('Guitar solo');
  // The solo is a frame, not a solid fill, so its parts still show over it.
  const overview = page.getByTestId('timeline-overview');
  await expect(overview.locator('[data-overview-mark="c"]')).toHaveCSS('background-color', /0\.38\)$/);
  await expect(overview.locator('[data-overview-mark="d"]')).toHaveCSS('background-color', /0\.55\)$/);
  await expect(overview.locator('[data-overview-mark="e"]')).toHaveCSS('background-color', /0\.75\)$/);
  await expect(zoomOut).toBeEnabled();
  await expect(page.getByTestId('overview-window')).toBeVisible();

  // Back out, then a tap where there's no loop just zooms in there.
  await page.locator('[data-card-id="full-track"]').click();
  await expect(zoomOut).toBeDisabled();
  await page.mouse.click(at(100).x, at(100).y);
  await expect(zoomOut).toBeEnabled();
  await expect(selected(page)).toHaveText('Full track');
});

test('zooming in shows the overview’s window, which scrolls the timeline when dragged', async ({ page }) => {
  await openWith(page);
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  await expect(zoomOut).toBeDisabled();
  await expect(page.getByTestId('overview-window')).toBeHidden();

  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoomOut).toBeEnabled();
  const windowBox = await page.getByTestId('overview-window').boundingBox();
  const bar = await page.getByTestId('timeline-overview').boundingBox();
  // A quarter of the song at four times the zoom, plus the track's padding at the ends.
  expect(windowBox!.width / bar!.width).toBeGreaterThan(0.25);
  expect(windowBox!.width / bar!.width).toBeLessThan(0.35);

  const scrollLeft = () => page.getByTestId('loop-timeline').evaluate((element) => element.scrollLeft);
  const before = await scrollLeft();
  await page.mouse.move(windowBox!.x + windowBox!.width / 2, windowBox!.y + windowBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(bar!.x + bar!.width - 10, windowBox!.y + windowBox!.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await scrollLeft()).toBeGreaterThan(before + 500);
});

test('a share link’s loop, changed in the new player, saves the song with it changed', async ({ page }) => {
  await mockSupabase(page);
  await openWith(page, [], '#v1=10-20:Intro,30-45.5:Solo');
  await editLoop(page, 'Solo');
  await page.getByRole('textbox', { name: 'Loop name' }).fill('Solo, slow');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  expect(await savedHere(page)).toEqual([
    ['Intro', 10, 20],
    ['Solo, slow', 30, 45.5],
  ]);
  // Still selected, under its saved id.
  await expect(selected(page)).toHaveText('Solo, slow');
});

test('the playhead moves with playback', async ({ page }) => {
  await openWith(page);
  await card(page, 'Chorus hook').click();
  const playhead = page.getByTestId('playhead');
  await expect(playhead).toHaveText('1:02.0');
  const startX = (await playhead.boundingBox())!.x;
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(playhead).not.toHaveText('1:02.0');
  await expect.poll(async () => (await playhead.boundingBox())!.x).toBeGreaterThan(startX);
});

/** Grabs the playhead's time and drags it by dx px, then lets go. */
const dragPlayhead = async (page: Page, dx: number) => {
  const grip = (await page.getByRole('slider', { name: 'Playhead' }).boundingBox())!;
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 8 });
  await page.mouse.up();
};
const fakeTime = (page: Page) =>
  page.evaluate(() => (window as unknown as { __fakeYt: { player: { getCurrentTime: () => number } } }).__fakeYt.player.getCurrentTime());
const playheadTime = async (page: Page) => Number(await page.getByRole('slider', { name: 'Playhead' }).getAttribute('aria-valuenow'));

test('the playhead’s time drags to scrub, and the video follows it there', async ({ page }) => {
  await openWith(page);
  await timelineAtRest(page);
  const before = await playheadTime(page);
  await dragPlayhead(page, 120);
  const after = await playheadTime(page);
  expect(after).toBeGreaterThan(before + 5);
  expect(await fakeTime(page)).toBeCloseTo(after, 0);
  // A drag, not a tap: still on Full track, and the track didn't scroll.
  await expect(selected(page)).toHaveText('Full track');
});

test('with a loop selected, the playhead drags only within it, and the loop stays selected', async ({ page }) => {
  await openWith(page);
  await card(page, 'Chorus hook').click();
  await timelineAtRest(page);
  await dragPlayhead(page, 2000);
  expect(await playheadTime(page)).toBeLessThanOrEqual(74);
  expect(await playheadTime(page)).toBeGreaterThan(70);
  await dragPlayhead(page, -4000);
  expect(await playheadTime(page)).toBe(62);
  await expect(selected(page)).toHaveText('Chorus hook');
});

test('the playhead steps by keyboard: a second, or five with Shift', async ({ page }) => {
  await openWith(page);
  await card(page, 'Chorus hook').click();
  const playhead = page.getByRole('slider', { name: 'Playhead' });
  await playhead.focus();
  await page.keyboard.press('ArrowRight');
  await expect(playhead).toHaveAttribute('aria-valuenow', '63');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(playhead).toHaveAttribute('aria-valuenow', '68');
  // The arrow keys move the playhead, not the selection.
  await expect(selected(page)).toHaveText('Chorus hook');
});

test('zoomed all the way in, the ruler is drawn to the song’s end', async ({ page }) => {
  await openWith(page);
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  for (let i = 0; i < 6; i += 1) await zoomIn.click();
  await expect(zoomIn).toBeDisabled();
  await page.getByTestId('loop-timeline').evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(page.getByTestId('loop-timeline').getByText('3:30', { exact: true })).toBeVisible();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('a tap on a block selects its loop', async ({ page }) => {
    await openWith(page);
    const b = await box(page, 'b');
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(selected(page)).toHaveText('Chorus hook');
  });
});

for (const height of [629, 560, 500]) {
  test(`fits a ${height}px-tall phone without scrolling, viewing and editing`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height });
    await openWith(page);
    const fits = async () => {
      for (const control of [
        page.getByRole('button', { name: 'Play', exact: true }),
        page.getByRole('button', { name: 'Zoom in' }),
        page.getByTestId('loop-timeline'),
      ]) {
        const b = (await control.boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(height);
      }
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
      const scrolled = await page.locator('main').evaluate((main) => main.parentElement!.parentElement!.scrollTop);
      expect(scrolled).toBe(0);
    };
    await expect(page.getByRole('button', { name: 'New loop' })).toBeVisible();
    await fits();
    await editLoop(page, 'Guitar solo');
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeInViewport();
    await fits();
  });
}

test('the cards: Full track first, a card selects its loop, the arrow keys step, Space plays', async ({ page }) => {
  await openWith(page);
  await expect(selected(page)).toHaveText('Full track');
  // Of loops that start together, the longer first: the solo, then its parts.
  await expect(page.getByRole('list', { name: 'Loops' }).locator('b')).toHaveText([
    'Full track',
    'Intro riff',
    'Chorus hook',
    'Guitar solo',
    'Solo pt 1',
    'Solo pt 2',
    'Solo pt 3',
  ]);

  await card(page, 'Chorus hook').click();
  await expect(selected(page)).toHaveText('Chorus hook');
  expect(await playerTime(page)).toBeCloseTo(62, 0);
  // Only the selected card offers editing.
  await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(1);

  await page.keyboard.press('ArrowRight');
  await expect(selected(page)).toHaveText('Guitar solo');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(selected(page)).toHaveText('Full track');

  await page.locator('body').click({ position: { x: 5, y: 60 } });
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
});

test('the + tile reads New loop until there is a loop, then is a plus', async ({ page }) => {
  await openWith(page, []);
  const tile = page.getByRole('button', { name: 'New loop' });
  await expect(tile).toHaveText('New loop');
  const wide = (await tile.boundingBox())!.width;
  await tile.click();
  await nameNewLoop(page, 'First');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(selected(page)).toHaveText('First');
  await expect(tile).toHaveText('');
  expect((await tile.boundingBox())!.width).toBeLessThan(wide);
});

test('notices show at the top, and a tap elsewhere closes them', async ({ page }) => {
  await openWith(page);
  await editLoop(page, 'Intro riff');
  await page.getByRole('textbox', { name: 'Loop name' }).fill('Intro');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const notice = page.getByText('Changes saved');
  await expect(notice).toBeVisible();
  expect((await notice.boundingBox())!.y).toBeLessThan(120);
  await page.mouse.click(200, 400);
  await expect(notice).toHaveCount(0);
});

test('speed: slower and faster step', async ({ page }) => {
  await openWith(page);
  await page.getByRole('button', { name: 'Slower' }).click();
  await page.getByRole('button', { name: 'Slower' }).click();
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('0.5×');
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('0.75×');
});

test('speed: the speed opens a sheet of every speed, and one tap picks one and closes it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openWith(page);
  await page.getByRole('button', { name: /^Speed / }).click();
  const sheet = page.getByRole('dialog', { name: 'Playback speed' });
  await expect(sheet.getByRole('radio')).toHaveCount(8);
  await expect(sheet.getByRole('radio', { name: '1× Normal' })).toBeChecked();
  await expect(sheet.getByRole('radio', { name: '1× Normal' })).toBeFocused();

  await sheet.getByText('0.75×').click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('0.75×');
  expect(await fakeRate(page)).toBe(0.75);

  // The arrow keys move the speed and leave the sheet open; Enter closes it.
  await page.getByRole('button', { name: /^Speed / }).click();
  await expect(sheet.getByRole('radio', { name: '0.75×' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => fakeRate(page)).toBe(1);
  await expect(sheet.getByRole('radio', { name: '1× Normal' })).toBeChecked();
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(sheet).toHaveCount(0);

  // Tapping the speed already picked just closes.
  await page.getByRole('button', { name: /^Speed / }).click();
  await sheet.getByText('Normal').click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('1×');
});

test('Play morphs from a circle to a cookie while playing', async ({ page }) => {
  await openWith(page);
  const fill = page.getByRole('button', { name: 'Play', exact: true }).locator('[data-fill]');
  const resting = await fill.evaluate((element) => element.style.clipPath);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const playing = page.getByRole('button', { name: 'Pause', exact: true }).locator('[data-fill]');
  expect(await playing.evaluate((element) => element.style.clipPath)).not.toBe(resting);
});

test('loops from a share link offer Save song above the timeline', async ({ page }) => {
  await mockSupabase(page);
  await openWith(page, [], '#v1=10-20:Intro,30-45.5:Solo');
  await expect(page.getByText('2 loops from a shared link')).toBeVisible();
  await page.getByRole('button', { name: 'Save song' }).click();
  await expect(page.getByText('Saved to My songs')).toBeVisible();
  await expect(page.getByText('2 loops from a shared link')).toHaveCount(0);
  expect(await savedHere(page)).toEqual([
    ['Intro', 10, 20],
    ['Solo', 30, 45.5],
  ]);
});

// Ported from the old player's specs (loops, player and selection), for the new page.

const fakeRate = (page: Page) => page.evaluate(() => (window as unknown as { __fakeYt: { player: { rate: number } } }).__fakeYt.player.rate);
const fakeSeeks = (page: Page) => page.evaluate(() => (window as unknown as { __fakeYt: { seeks: number[] } }).__fakeYt.seeks);
const timelineScroll = (page: Page) =>
  page.getByTestId('loop-timeline').evaluate((el) => ({ left: el.scrollLeft, width: el.clientWidth, content: el.scrollWidth }));
/** The timeline's scroll position once it has stopped moving. */
const settledScroll = async (page: Page) => {
  let last = -1;
  await expect
    .poll(async () => {
      const { left } = await timelineScroll(page);
      const still = left === last;
      last = left;
      return still;
    }, { intervals: [150] })
    .toBe(true);
  return last;
};
const playheadInView = async (page: Page) => {
  const view = (await page.getByTestId('loop-timeline').boundingBox())!;
  const head = await page.getByTestId('playhead').boundingBox();
  return !!head && head.x + head.width > view.x && head.x < view.x + view.width;
};
const zoomAllTheWayIn = async (page: Page) => {
  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  while (await zoomIn.isEnabled()) await zoomIn.click();
};
/** Opens a song with nothing saved, signed in, against the fake database. */
const openSignedIn = async (page: Page, options?: Parameters<typeof mockSupabase>[2]) => {
  const db = await mockSupabase(page, undefined, options);
  await signIn(page);
  await page.goto(`/video/${VIDEO_ID}`);
  await expect(page.getByTestId('loop-timeline')).toBeVisible();
  await page.waitForFunction(() => (window as unknown as { __fakeYt?: { player: unknown } }).__fakeYt?.player);
  return db;
};

test('a guest saves, renames and deletes a loop, and the song shows under My songs', async ({ page }) => {
  // Wide enough for the sidebar, where My songs is.
  await page.setViewportSize({ width: 1280, height: 800 });
  await mockSupabase(page);
  await openWith(page, []);
  await page.getByRole('button', { name: 'New loop' }).click();
  await nameNewLoop(page, 'Chorus');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(selected(page)).toHaveText('Chorus');

  await editLoop(page, 'Chorus');
  await page.getByRole('textbox', { name: 'Loop name' }).fill('Last chorus');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(selected(page)).toHaveText('Last chorus');

  await page.getByRole('link', { name: 'My songs' }).click();
  await expect(page.getByRole('heading', { name: VIDEO_TITLE })).toBeVisible();

  await page.goBack();
  await editLoop(page, 'Last chorus');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, 'Last chorus')).toHaveCount(0);
  expect(await savedHere(page)).toEqual([]);
});

test('tapping Save twice while a slow save is in flight saves the loop once', async ({ page }) => {
  const db = await openSignedIn(page, { writeDelayMs: 800 });
  await page.getByRole('button', { name: 'New loop' }).click();
  await nameNewLoop(page, 'Once');
  // Both clicks land before React can re-render the button as busy.
  await page.getByRole('button', { name: 'Save', exact: true }).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(selected(page)).toHaveText('Once');
  expect(db.tables.saved_sections).toHaveLength(1);
  expect(db.tables.saved_songs).toHaveLength(1);
});

test('a failed save shows an error that a tap elsewhere doesn’t close, and keeps the edit to try again', async ({ page }) => {
  await openSignedIn(page);
  // Loops can't be written. Added after the fake database, so it's tried first.
  await page.route('https://e2e.supabase.co/rest/v1/saved_sections**', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'database is down' }) })
      : route.fallback(),
  );
  await page.getByRole('button', { name: 'New loop' }).click();
  await skipNaming(page);
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  const alert = page.getByRole('alert').filter({ hasText: 'Couldn’t save the loop' });
  await expect(alert).toBeVisible();
  // Unlike other notices, an error stays through a tap elsewhere, and its own time.
  // A tap on the track past the loop, which only moves the playhead; the notice
  // covers the top of the header on a phone.
  const track = await page.getByTestId('loop-timeline').boundingBox();
  await page.getByTestId('loop-timeline').click({ position: { x: track!.width - 24, y: track!.height / 2 } });
  await page.waitForTimeout(5000);
  await expect(alert).toBeVisible();
  // Still editing, so Save is there to try again.
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  await alert.getByRole('button', { name: 'Close' }).click();
  await expect(alert).toHaveCount(0);
});

test('playback jumps back to the loop start at the loop end', async ({ page }) => {
  await openWith(page, [{ id: 'r1', name: 'Riff', start_time: 10, end_time: 11.5 }]);
  await card(page, 'Riff').click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => (await fakeSeeks(page)).filter((time) => time === 10).length, { timeout: 6000 }).toBeGreaterThanOrEqual(3);
  const time = await playerTime(page);
  expect(time).toBeGreaterThanOrEqual(10);
  expect(time).toBeLessThan(11.6);
});

test('a scroll by hand stops the view following the playhead, until it has been left alone', async ({ page }) => {
  await openWith(page, []);
  await zoomAllTheWayIn(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => playheadInView(page)).toBe(true);

  const view = (await page.getByTestId('loop-timeline').boundingBox())!;
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  await page.mouse.wheel(4000, 0);
  await expect.poll(() => playheadInView(page)).toBe(false);
  // WebKit animates a wheel scroll: wait for it to land.
  const left = await settledScroll(page);
  // Playback goes on, but the view stays where it was put…
  await page.waitForTimeout(1500);
  expect((await timelineScroll(page)).left).toBe(left);
  expect(await playheadInView(page)).toBe(false);
  // …and goes back to the playhead once it's been left alone a while.
  await expect.poll(() => playheadInView(page), { timeout: 4000 }).toBe(true);
});

test('choosing a card brings the view back to its loop, even after a scroll by hand', async ({ page }) => {
  await openWith(page);
  await zoomAllTheWayIn(page);
  await page.getByTestId('loop-timeline').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  await expect(block(page, 'b')).not.toBeInViewport();
  await card(page, 'Chorus hook').click();
  await expect(block(page, 'b')).toBeInViewport();
});

test('zooming back out from the song’s end leaves nothing to scroll past it', async ({ page }) => {
  await openWith(page, []);
  await zoomAllTheWayIn(page);
  await page.getByTestId('loop-timeline').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  while (await zoomOut.isEnabled()) await zoomOut.click();
  await expect.poll(async () => {
    const scroll = await timelineScroll(page);
    return scroll.content - scroll.width;
  }).toBeLessThanOrEqual(1);
});

test('the speed survives rotating an iPad, and each control exists once', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await openWith(page);
  const speed = page.getByRole('button', { name: /^Speed/ });
  await page.getByRole('button', { name: 'Faster' }).click();
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(speed).toHaveAccessibleName('Speed 1.5×. Choose a speed');

  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(speed).toHaveAccessibleName('Speed 1.5×. Choose a speed');
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(speed).toHaveAccessibleName('Speed 1.75×. Choose a speed');
  expect(await fakeRate(page)).toBe(1.75);

  for (const name of ['Share', 'Play', 'Back to start', 'Slower', 'Faster']) {
    await expect(page.getByRole('button', { name, exact: true }), name).toHaveCount(1);
  }
  await expect(speed).toHaveCount(1);
});

test('Share opens a copy-link dialog, carrying the saved loops when there are any', async ({ page }) => {
  await openWith(page, [{ id: 's', name: 'Solo', start_time: 30, end_time: 45 }]);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('dialog', { name: 'Share this song and its loops' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Share link' })).toHaveValue(new RegExp(`/video/${VIDEO_ID}#v1=30-45:Solo$`));
});

test('Share without loops shares the song on its own', async ({ page }) => {
  await openWith(page, []);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('dialog', { name: 'Share this song' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Share link' })).toHaveValue(new RegExp(`/video/${VIDEO_ID}$`));
});

test('on a phone, Share is a sheet: dragged down by its handle, it closes; a short drag springs back', async ({ page }) => {
  await openWith(page, []);
  await page.getByRole('button', { name: 'Share' }).click();
  const sheet = page.getByRole('dialog', { name: 'Share this song' });
  await expect(sheet).toBeVisible();
  // Clear of the screen's edges.
  const box = (await sheet.locator('section').first().boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(16);
  expect(390 - (box.x + box.width)).toBeGreaterThanOrEqual(16);

  // Once it has finished sliding up.
  let lastY = Number.NaN;
  await expect
    .poll(
      async () => {
        const y = (await sheet.getByRole('button', { name: 'Close' }).boundingBox())!.y;
        const still = y === lastY;
        lastY = y;
        return still;
      },
      { intervals: [100] },
    )
    .toBe(true);
  const handle = (await sheet.getByRole('button', { name: 'Close' }).boundingBox())!;
  const drag = async (dy: number) => {
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + dy, { steps: 10 });
    await page.mouse.up();
  };
  await drag(20);
  await page.waitForTimeout(500);
  await expect(sheet).toBeVisible();
  await drag(180);
  await expect(sheet).toHaveCount(0);
});

test('Escape closes a sheet', async ({ page }) => {
  await openWith(page, []);
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('dialog', { name: 'Share this song' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Share this song' })).toHaveCount(0);
});

test('Song details shows the channel, length, loops and description, and links to the video on YouTube', async ({ page }) => {
  await openWith(page, [{ id: 's', name: 'Solo', start_time: 30, end_time: 45 }]);
  await page.getByRole('button', { name: 'Song details' }).click();
  const sheet = page.getByRole('dialog', { name: VIDEO_TITLE });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('E2E channel · 3:30 · 1 loop')).toBeVisible();
  await expect(sheet.getByText('Recorded live.')).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', `https://www.youtube.com/watch?v=${VIDEO_ID}`);
  await sheet.getByRole('button', { name: 'Close' }).last().click();
  await expect(sheet).toHaveCount(0);
});

test.describe('on a tablet or desktop', () => {
  test('sheets are dialogs, with a close button', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openWith(page, []);
    await page.getByRole('button', { name: 'Share' }).click();
    const dialog = page.getByRole('dialog', { name: 'Share this song' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);
  });

  // More than three rows' worth of cards at every size tested.
  const MANY = Array.from({ length: 18 }, (_, i) => ({ id: `m${i}`, name: `Part ${i + 1}`, start_time: i * 14, end_time: i * 14 + 12 }));
  const pageScroll = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight);

  test('the cards are a grid that shows them all, with New loop in the centred playback bar', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await openWith(page);
    for (const loop of LOOPS) await expect(card(page, loop.name)).toBeInViewport({ ratio: 1 });
    const footer = page.getByRole('contentinfo', { name: 'Playback' });
    const newLoop = footer.getByRole('button', { name: 'New loop' });
    await expect(page.getByRole('button', { name: 'New loop' })).toHaveCount(1);
    expect(await pageScroll(page)).toBe(0);

    // Labelled, to the right of the speed control with room between, and the
    // whole row, Restart to New loop, centred in the bar.
    for (const [width, height] of [[820, 1180], [768, 1024], [1180, 820]] as const) {
      await page.setViewportSize({ width, height });
      await expect(newLoop).toHaveText('New loop');
      await expect(async () => {
        const plus = (await newLoop.boundingBox())!;
        const restart = (await page.getByRole('button', { name: 'Back to start' }).boundingBox())!;
        const faster = (await page.getByRole('button', { name: 'Faster' }).boundingBox())!;
        const bar = (await footer.boundingBox())!;
        expect(plus.x).toBeGreaterThanOrEqual(faster.x + faster.width + 32);
        expect(Math.abs(restart.x - bar.x - (bar.x + bar.width - plus.x - plus.width))).toBeLessThan(1);
      }, `at ${width}×${height}`).toPass();
    }

    // Editing a loop, it steps aside.
    await newLoop.click();
    await expect(page.getByRole('button', { name: 'New loop' })).toHaveCount(0);
  });

  for (const [width, height] of [[820, 1180], [1180, 820], [1280, 680]] as const) {
    test(`at ${width}×${height}, many loops scroll inside the grid, keeping the selected one in view`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openWith(page, MANY);
      await page.getByRole('button', { name: 'Faster' }).focus();
      // The arrow keys step through the cards, down past what's in view.
      for (let i = 0; i < 14; i += 1) await page.keyboard.press('ArrowRight');
      await expect(selected(page)).toHaveText('Part 14');
      await expect(card(page, 'Part 14')).toBeInViewport({ ratio: 1 });
      // The grid holds more than it shows.
      const grid = page.getByRole('list', { name: 'Loops' }).locator('..');
      expect(await grid.evaluate((el) => el.scrollHeight > el.clientHeight + 10)).toBe(true);
      expect(await pageScroll(page)).toBe(0);
    });
  }

  test('editing, Cancel and Save keep their width rather than sharing the row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openWith(page);
    await editLoop(page, 'Intro riff');
    const cancel = (await page.getByRole('button', { name: 'Cancel' }).boundingBox())!;
    const save = (await page.getByRole('button', { name: 'Save', exact: true }).boundingBox())!;
    const band = (await page.getByRole('region', { name: 'Timeline' }).boundingBox())!;
    expect(cancel.width).toBeCloseTo(160, 0);
    expect(save.width).toBeCloseTo(160, 0);
    // At the end of the row.
    expect(band.x + band.width - (save.x + save.width)).toBeCloseTo(16, 0);
    expect(await pageScroll(page)).toBe(0);
  });
});
