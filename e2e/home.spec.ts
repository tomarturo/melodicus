import { expect, test } from '@playwright/test';
import { mockSupabase, mockYouTube } from './fixtures';

test.beforeEach(async ({ page }) => {
  await mockYouTube(page);
  await mockSupabase(page);
});

test('a new visitor sees how it works, the demo and what they get', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Tackle hard songs one part at a time' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Built for practice' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pick up where you left off' })).toHaveCount(0);

  // The demo opens straight onto its loops: no dialog, and nothing saved, so
  // the homepage still explains the product afterwards.
  await page.getByRole('link', { name: 'Open the demo' }).click();
  await expect(page).toHaveURL(/\/video\/b00h8iKaklQ$/);
  // A card for each loop, after Full track's.
  await expect(page.locator('[data-card-id]:not([data-card-id="full-track"])')).toHaveCount(8);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Tackle hard songs one part at a time' })).toBeVisible();
});

test('Find your song goes back up to the song search, ready to type', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Find your song' });
  await button.scrollIntoViewIfNeeded();
  await button.click();

  const search = page.getByRole('searchbox', { name: 'Search for a song, or paste a link' });
  await expect(search).toBeFocused();
  await expect(search).toBeInViewport();
});

test('the one search bar searches for a song, or opens a pasted YouTube link', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search for a song, or paste a link' });

  await page.getByRole('search').getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('Enter a song title & artist, or paste a YouTube link.')).toBeVisible();

  // Wrong or broken links each say why, and never search.
  let searches = 0;
  await page.route('**/api/youtube-search**', (route) => {
    searches += 1;
    return route.fulfill({ json: { items: [] } });
  });
  for (const [link, message] of [
    ['https://www.youtube.com/@someone', 'That YouTube link isn’t to a video.'],
    ['vimeo.com/123', 'Only YouTube links work here.'],
    ['https://youtu.be/dQw4w9', 'That link looks cut off.'],
  ]) {
    await search.fill(link!);
    await search.press('Enter');
    await expect(page.getByText(message!)).toBeVisible();
  }
  expect(searches).toBe(0);
  await expect(page).toHaveURL(/\/$/);

  await search.fill('youtu.be/dQw4w9WgXcQ');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/video\/dQw4w9WgXcQ$/);

  await page.goto('/');
  await search.fill('little wing');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/search\/little%20wing$/);
});

test('someone with saved songs sees their recent songs instead', async ({ page }) => {
  await page.addInitScript(() => {
    const songs = ['Little Wing', 'Hotel California', 'Blackbird', 'Wonderwall'].map((title, i) => ({
      videoId: `vid${i}`,
      title,
      savedAt: `2026-01-0${4 - i}T00:00:00Z`,
    }));
    localStorage.setItem('melodicus:v1:songs', JSON.stringify(songs));
    localStorage.setItem(
      'melodicus:v1:sections:vid0',
      JSON.stringify([{ id: 'a', name: 'Solo', start_time: 80, end_time: 110 }]),
    );
  });
  await page.goto('/');
  const recent = page.getByRole('region', { name: 'Pick up where you left off' });
  await expect(recent.getByRole('heading', { level: 3 })).toHaveText(['Little Wing', 'Hotel California', 'Blackbird']);
  await expect(recent.getByText('Solo')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Built for practice' })).toHaveCount(0);

  await recent.getByRole('link', { name: 'All my songs' }).click();
  await expect(page).toHaveURL(/\/saved-songs$/);
});
