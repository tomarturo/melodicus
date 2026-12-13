// TEMPORARY diagnostic for PR #62's WebKit-only failure; to be removed. It fails on purpose to print its numbers.
import { expect, test, type Page } from '@playwright/test';
import { VIDEO_ID, mockYouTube } from './fixtures';

const LOOPS = [
  { id: 'a', name: 'Intro riff', start_time: 8, end_time: 16 },
  { id: 'c', name: 'Guitar solo', start_time: 128, end_time: 164 },
  { id: 'd', name: 'Solo pt 1', start_time: 128, end_time: 140 },
  { id: 'e', name: 'Solo pt 2', start_time: 140, end_time: 152 },
  { id: 'f', name: 'Solo pt 3', start_time: 152, end_time: 164 },
];

const run = async (page: Page, css: string) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockYouTube(page, { player: true });
  await page.addInitScript(([videoId, saved]) => localStorage.setItem(`melodicus:v1:sections:${videoId}`, JSON.stringify(saved)), [VIDEO_ID, LOOPS] as const);
  await page.goto(`/video/${VIDEO_ID}`);
  await page.waitForFunction(() => (window as unknown as { __fakeYt?: { player: unknown } }).__fakeYt?.player);
  if (css) await page.addStyleTag({ content: css });
  await page.getByRole('button', { name: /^Solo pt 2/ }).first().click();
  await page.getByRole('button', { name: 'Edit Solo pt 2' }).click();
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const t = document.querySelector('[data-testid="loop-timeline"]') as HTMLElement;
    const w = window as unknown as { __log: string[]; __frames: number; __stop: boolean };
    w.__log = [];
    w.__frames = 0;
    const t0 = performance.now();
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture']) {
      document.addEventListener(type, () => w.__log.push(`${Math.round(performance.now() - t0)}ms ${type}`), true);
    }
    t.addEventListener('scroll', () => w.__log.length < 40 && w.__log.push(`${Math.round(performance.now() - t0)}ms scroll ${t.scrollLeft} cw=${t.clientWidth}`));
    const tick = () => { w.__frames++; if (!w.__stop) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const timeline = (await page.getByTestId('loop-timeline').boundingBox())!;
  const end = (await page.getByRole('slider', { name: 'Loop end' }).boundingBox())!;
  const before = await page.getByTestId('loop-timeline').evaluate((e) => e.scrollLeft);
  const frames0 = await page.evaluate(() => (window as unknown as { __frames: number }).__frames);
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2);
  await page.mouse.down();
  await page.mouse.move(timeline.x + timeline.width - 4, end.y + end.height / 2, { steps: 6 });
  await page.waitForTimeout(700);
  const frames1 = await page.evaluate(() => (window as unknown as { __frames: number }).__frames);
  await page.mouse.up();
  const after = await page.getByTestId('loop-timeline').evaluate((e) => e.scrollLeft);
  const log = await page.evaluate(() => (window as unknown as { __log: string[] }).__log);
  return `css=${css || 'none'} before=${before} after=${after} framesDuringDrag=${frames1 - frames0} sw=${await page.getByTestId('loop-timeline').evaluate((e) => e.scrollWidth)}\n${log.join('\n')}`;
};

test('diagnostic: edge scroll frames, as is', async ({ page }) => {
  expect(await run(page, '')).toBe('');
});
test('diagnostic: edge scroll frames, without shadows in the timeline', async ({ page }) => {
  expect(await run(page, '[data-testid="loop-timeline"] * { box-shadow: none !important; }')).toBe('');
});
test('diagnostic: edge scroll frames, without any shadows or filters', async ({ page }) => {
  expect(await run(page, '* { box-shadow: none !important; filter: none !important; }')).toBe('');
});
