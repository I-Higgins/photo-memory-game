// Shared Playwright helpers (plain `playwright` library + node:test).
import { chromium, webkit } from 'playwright';
import { startServer } from '../../scripts/serve.mjs';

export const IPAD = { width: 1180, height: 820 };

/** Browsers to run: E2E_BROWSERS=chromium,webkit (default both; missing ones are skipped). */
export async function availableBrowsers() {
  const wanted = (process.env.E2E_BROWSERS || 'chromium,webkit').split(',').map((s) => s.trim());
  const out = [];
  for (const name of wanted) {
    const type = { chromium, webkit }[name];
    if (!type) continue;
    try {
      const b = await type.launch();
      await b.close();
      out.push({ name, type });
    } catch (e) {
      if (process.env.CI) throw e;
      console.warn(`[e2e] skipping ${name}: ${String(e.message).split('\n')[0]}`);
    }
  }
  return out;
}

export async function server(port = 0) {
  const s = await startServer(port);
  return {
    url: `http://localhost:${s.address().port}/`,
    port: s.address().port,
    // Really take the site down: stop listening and drop open keep-alive sockets.
    close: () => new Promise((ok) => { s.close(() => ok()); s.closeAllConnections(); }),
  };
}

export async function newPage(browserType, baseUrl, { viewport = IPAD, settings = {}, init } = {}) {
  const browser = await browserType.launch();
  const context = await browser.newContext({ viewport, hasTouch: true, acceptDownloads: true });
  const s = { howToSeen: true, peek: false, installDismissed: true, ...settings };
  await context.addInitScript((json) => {
    if (!localStorage.getItem('photo-pairs:settings')) localStorage.setItem('photo-pairs:settings', json);
  }, JSON.stringify(s));
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(baseUrl);
  await page.waitForSelector('#app[data-route]');
  return { browser, context, page, errors };
}

/** Put a family album straight into IndexedDB, as an earlier version would have left it. */
export async function seedOldAlbum(page, name, count) {
  await page.evaluate(async ({ name, count }) => {
    const db = await import('./js/db.js');
    const album = await db.createAlbum(name);
    for (let i = 0; i < count; i++) {
      const c = document.createElement('canvas');
      c.width = 400; c.height = 300;
      const g = c.getContext('2d');
      g.fillStyle = `hsl(${(i * 67) % 360} 60% 60%)`;
      g.fillRect(0, 0, 400, 300);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
      await db.putPhoto({ id: `${album.id}-p${i}`, albumId: album.id, caption: `Photo ${i + 1}`, display: blob, thumb: blob, order: i, added: Date.now() });
    }
    return album.id;
  }, { name, count });
}

export async function savedRound(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('photo-pairs:round')).round);
}

/** Match every remaining pair using the saved round to find partners. */
export async function playToEnd(page) {
  const round = await savedRound(page);
  const done = new Set();
  for (let i = 0; i < round.cards.length; i++) {
    if (done.has(i) || round.cards[i].matched) continue;
    const j = round.cards.findIndex((c, k) => k !== i && c.photoId === round.cards[i].photoId);
    done.add(i); done.add(j);
    const first = page.locator(`.card[data-i="${i}"]`);
    await first.click();
    try {
      await page.waitForSelector(`.card[data-i="${i}"].is-up`, { timeout: 2000 });
    } catch {
      console.warn(`[e2e] first tap on card ${i} did not turn it over; tapping again`);
      await first.click();
      await page.waitForSelector(`.card[data-i="${i}"].is-up`, { timeout: 2000 });
    }
    await page.waitForTimeout(300);
    await page.locator(`.card[data-i="${j}"]`).click();
    const keep = page.getByRole('button', { name: 'Keep playing' });
    try {
      await keep.waitFor({ timeout: 8000 });
    } catch {
      const state = await page.evaluate(() => ({
        hash: location.hash,
        up: [...document.querySelectorAll('.card.is-up')].map((c) => c.dataset.i),
        matched: [...document.querySelectorAll('.card.is-matched')].map((c) => c.dataset.i),
        overlays: [...document.querySelectorAll('.overlay, .scrim, .banner')].map((o) => o.className + ': ' + o.innerText.slice(0, 80)),
      }));
      throw new Error(`No match moment after tapping ${i} and ${j}: ${JSON.stringify(state)}`);
    }
    await keep.click();
  }
}
