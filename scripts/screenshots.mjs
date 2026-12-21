// Screenshot every screen/state for comparing with design/boards.
// (The helper and family-album screens in design/ are no longer part of the app.)
// Usage: node scripts/screenshots.mjs [outDir]   (default screenshots/out)
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { startServer } from './serve.mjs';

const out = process.argv[2] || 'screenshots/out';
await mkdir(out, { recursive: true });
const srv = await startServer(0);
const base = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch();

const PLAY = /Play Boats & fishing/;

async function session({ width, height, theme = null, reduced = false }) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, colorScheme: theme === 'dark' ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript((t) => {
    if (!localStorage.getItem('photo-pairs:settings')) localStorage.setItem('photo-pairs:settings', JSON.stringify({ howToSeen: true, peek: false, installDismissed: true, theme: t }));
  }, theme);
  const page = await ctx.newPage();
  await page.goto(base);
  await page.waitForSelector('#app[data-route]');
  return { ctx, page };
}

const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(400); };

async function ipad(theme, w = 1180, h = 820) {
  const tag = `${w}x${h}-${theme || 'light'}`;
  const { ctx, page } = await session({ width: w, height: h, theme });
  await shot(page, `home-${tag}`);
  await go(page, '#/settings');
  await shot(page, `settings-${tag}`);
  await go(page, '#/');
  await page.getByRole('link', { name: PLAY }).click();
  await page.waitForTimeout(300);
  await shot(page, `difficulty-${tag}`);
  for (const pairs of [3, 6, 8, 10]) {
    await go(page, '#/');
    await page.getByRole('link', { name: PLAY }).click();
    const sw = page.getByRole('switch', { name: 'Look at all the cards first' });
    if ((await sw.getAttribute('aria-checked') === 'true') !== (pairs === 6)) await sw.click();
    await page.locator(`.choice[data-pairs="${pairs}"]`).click();
    await page.locator('.card').first().waitFor();
    await page.waitForTimeout(700);
    if (pairs === 6) { await shot(page, `game-peek-${tag}`); await page.getByRole('button', { name: 'I’m ready' }).click(); await page.waitForTimeout(900); }
    const round = await page.evaluate(() => JSON.parse(localStorage.getItem('photo-pairs:round')).round);
    const j = round.cards.findIndex((c, k) => k && c.photoId === round.cards[0].photoId);
    await page.locator('.card[data-i="0"]').click();
    await page.waitForTimeout(300);
    await page.locator(`.card[data-i="${j}"]`).click();
    await page.waitForTimeout(1100);
    if (pairs === 6) await shot(page, `match-moment-${tag}`);
    await page.getByRole('button', { name: 'Keep playing' }).click();
    const k = round.cards.findIndex((c, n) => n !== 0 && n !== j);
    await page.locator(`.card[data-i="${k}"]`).click();
    await page.waitForTimeout(500);
    await shot(page, `game-${pairs * 2}-${tag}`);
    if (pairs === 6) {
      await page.getByRole('button', { name: 'Hint' }).first().click();
      await page.waitForTimeout(650);
      await shot(page, `game-hint-${tag}`);
      await page.getByRole('button', { name: 'Restart' }).first().click();
      await page.waitForTimeout(400);
      await shot(page, `restart-confirm-${tag}`);
      await page.getByRole('button', { name: 'Keep playing' }).click();
    }
    if (pairs === 3) {
      await page.waitForTimeout(2200);
      const r = await page.evaluate(() => JSON.parse(localStorage.getItem('photo-pairs:round')).round);
      const left = [...new Set(r.cards.filter((c) => !c.matched).map((c) => c.photoId))];
      for (const pid of left) {
        const idx = r.cards.map((c, n) => (c.photoId === pid ? n : -1)).filter((n) => n >= 0);
        await page.locator(`.card[data-i="${idx[0]}"]`).click();
        await page.waitForTimeout(300);
        await page.locator(`.card[data-i="${idx[1]}"]`).click();
        await page.getByRole('button', { name: 'Keep playing' }).click();
      }
      await page.waitForTimeout(1200);
      await shot(page, `round-complete-${tag}`);
    }
  }
  await ctx.close();
}

if (!process.env.README_ONLY) {
  await ipad(null);
  await ipad('dark');
  await ipad('contrast');
  await ipad(null, 820, 1180);
  await ipad(null, 768, 1024);
  await ipad(null, 390, 844);
}

// README screenshot: starter-pack art only
{
  const { ctx, page } = await session({ width: 1180, height: 820 });
  await go(page, '#/play/pack/animals');
  await page.locator('.choice[data-pairs="6"]').click();
  await page.locator('.card').first().waitFor();
  const round = await page.evaluate(() => JSON.parse(localStorage.getItem('photo-pairs:round')).round);
  const pairs = [...new Set(round.cards.map((c) => c.photoId))].slice(0, 2);
  for (const pid of pairs) {
    const idx = round.cards.map((c, n) => (c.photoId === pid ? n : -1)).filter((n) => n >= 0);
    await page.locator(`.card[data-i="${idx[0]}"]`).click();
    await page.waitForTimeout(300);
    await page.locator(`.card[data-i="${idx[1]}"]`).click();
    await page.getByRole('button', { name: 'Keep playing' }).click();
  }
  const first = round.cards.findIndex((c) => !pairs.includes(c.photoId));
  await page.locator(`.card[data-i="${first}"]`).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'screenshots/game.png' });
  await go(page, '#/');
  await page.screenshot({ path: 'screenshots/home.png' });
  await ctx.close();
}

await browser.close();
srv.close();
console.log('screenshots in', out);
