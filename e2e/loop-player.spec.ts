import { expect, test, type Page } from '@playwright/test';
import { VIDEO_ID, mockSupabase, mockYouTube } from './fixtures';

// The new loop player, behind its flag (?player=next, remembered on the device):
// the timeline, the loop cards, edit mode and the playback controls.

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
  await page.addInitScript(() => localStorage.setItem('melodicus:player', 'next'));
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
const selected = (page: Page) => page.locator('[aria-current="true"] b');
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A card's main button, which selects it. Its name starts with the loop's (the range follows). */
const card = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${escapeRegExp(name)}`) });
/** Opens a loop for editing: select its card, then its pencil. */
const editLoop = async (page: Page, name: string) => {
  await card(page, name).click();
  await page.getByRole('button', { name: `Edit ${name}` }).click();
};
const savedHere = (page: Page) =>
  page.evaluate((videoId) => {
    const raw = localStorage.getItem(`melodicus:v1:sections:${videoId}`);
    return raw ? (JSON.parse(raw) as Array<{ name: string | null; start_time: number; end_time: number }>).map((loop) => [loop.name, loop.start_time, loop.end_time]) : null;
  }, VIDEO_ID);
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
  // Not editing: no handles.
  await expect(page.getByRole('slider')).toHaveCount(0);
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

test('a new loop is the seconds just played; its end snaps to another loop’s edge; Save stores it', async ({ page }) => {
  await openWith(page);
  await page.evaluate(() => (window as unknown as { __fakeYt: { player: { seekTo(t: number): void } } }).__fakeYt.player.seekTo(70));
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'New loop' }).click();
  await expect(page.getByTestId('loop-range')).toHaveText('1:02 → 1:10 · 8 s');
  // Not one of the saved loops: no Delete.
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0);

  // Toward the chorus's end at 1:14, stopping a few px short: it snaps.
  const draft = await page.getByTestId('loop-draft').boundingBox();
  const pxPerSecond = draft!.width / 8;
  await dragHandle(page, 'Loop end', 4 * pxPerSecond - 4);
  await expect(page.getByTestId('snap-guide')).toBeVisible();
  await page.mouse.up();
  await expect(page.getByTestId('snap-guide')).toHaveCount(0);
  await expect(page.getByTestId('loop-range')).toHaveText('1:02 → 1:14 · 12 s');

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
  await expect(page.getByTestId('loop-range')).toHaveText('0:08 → 0:17.5 · 9.5 s');

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('loop-range')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('loop-range')).toHaveText('0:08 → 0:17.5 · 9.5 s');

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Changes saved')).toBeVisible();
  expect(await savedHere(page)).toContainEqual(['Intro riff', 8, 17.5]);
});

test('holding a dragged handle at the edge of the view scrolls it, stretching the loop past what was in view', async ({ page }) => {
  await openWith(page);
  await editLoop(page, 'Solo pt 2');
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
  await page.getByRole('textbox', { name: 'Loop name' }).fill('First');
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

test('speed: slower and faster step, and the speed itself goes back to 1×', async ({ page }) => {
  await openWith(page);
  await page.getByRole('button', { name: 'Slower' }).click();
  await page.getByRole('button', { name: 'Slower' }).click();
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('0.5×');
  await page.getByRole('button', { name: /^Speed / }).click();
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('1×');
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.getByRole('button', { name: /^Speed / })).toHaveText('1.25×');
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
