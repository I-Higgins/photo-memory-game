// One-off preview screenshots for review (this branch is never merged).
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { startServer } from './serve.mjs';
import { seedOldAlbum, playToEnd } from '../tests/e2e/helpers.mjs';

const out = 'preview-shots';
await mkdir(out, { recursive: true });
const srv = await startServer(0);
const base = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();

async function session(width, height, settings = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, acceptDownloads: true });
  await ctx.addInitScript((s) => {
    if (!localStorage.getItem('photo-pairs:settings')) localStorage.setItem('photo-pairs:settings', s);
  }, JSON.stringify({ howToSeen: true, peek: false, installDismissed: true, ...settings }));
  const page = await ctx.newPage();
  await page.goto(base);
  await page.waitForSelector('#app[data-route]');
  await page.waitForTimeout(600);
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });

{
  const { ctx, page } = await session(1180, 820);
  await shot(page, '1-home-ipad');
  await page.getByRole('link', { name: /Play Boats & fishing/ }).click();
  await page.waitForTimeout(500);
  await shot(page, '2-how-many-pairs');
  await page.locator('.choice[data-pairs="8"]').click();
  await page.locator('.card').first().waitFor();
  const round = await page.evaluate(() => JSON.parse(localStorage.getItem('photo-pairs:round')).round);
  const j = round.cards.findIndex((c, k) => k && c.photoId === round.cards[0].photoId);
  await page.locator('.card[data-i="0"]').click();
  await page.waitForTimeout(300);
  await page.locator(`.card[data-i="${j}"]`).click();
  await page.waitForTimeout(1200);
  await shot(page, '3-pair-found');
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await page.waitForTimeout(500);
  await shot(page, '4-game');
  await playToEnd(page);
  await page.waitForTimeout(1500);
  await shot(page, '5-all-found');
  await page.evaluate(() => { location.hash = '#/settings'; });
  await page.waitForTimeout(600);
  await shot(page, '6-settings');
  await ctx.close();
}
{
  const { ctx, page } = await session(1180, 820);
  await seedOldAlbum(page, 'Boat days', 4);
  await page.reload();
  await page.waitForTimeout(800);
  await page.evaluate(() => document.querySelector('.old-photos').scrollIntoView());
  await page.waitForTimeout(300);
  await shot(page, '7-home-with-old-photos');
  await ctx.close();
}
{
  const { ctx, page } = await session(390, 844, { installDismissed: false });
  await shot(page, '8-home-phone');
  await ctx.close();
}
await browser.close();
srv.close();
