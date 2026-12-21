import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { availableBrowsers, server, newPage, seedOldAlbum, savedRound, playToEnd } from './helpers.mjs';

const browsers = await availableBrowsers();
let srv;
before(async () => { srv = await server(); });
after(() => srv && srv.close());

const upUnmatched = (page) => page.locator('.card.is-up:not(.is-matched)').count();
const SETS = ['Boats & fishing', 'Cars', 'Animals', 'Garden & flowers'];

for (const { name, type } of browsers) {
  describe(name, () => {
    test('Home shows the picture sets and no way to add photos', async () => {
      const { browser, page, errors } = await newPage(type, srv.url);
      try {
        await page.getByRole('heading', { name: 'Pick some pictures to play' }).waitFor();
        for (const set of SETS) await page.getByRole('link', { name: `Play ${set}, 10 pictures` }).waitFor();
        assert.equal(await page.getByRole('link', { name: 'Family helper' }).count(), 0);
        assert.equal(await page.getByText('Family albums').count(), 0);
        // a fresh visit makes no photo database and shows no old-photos panel
        assert.equal(await page.locator('.old-photos').count(), 0);
        const dbs = await page.evaluate(async () => (indexedDB.databases ? (await indexedDB.databases()).map((d) => d.name) : []));
        assert.ok(!dbs.includes('photo-pairs'), `databases: ${dbs}`);
        // old links go Home
        for (const hash of ['#/helper', '#/helper/albums', '#/play/album/abc']) {
          await page.evaluate((h) => { location.hash = h; }, hash);
          await page.waitForFunction(() => location.hash === '#/' && document.getElementById('app').dataset.route === 'home');
        }
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });

    test('play a full 3-pair round to completion', async () => {
      const { browser, page, errors } = await newPage(type, srv.url);
      try {
        await page.getByRole('link', { name: /Play Boats & fishing/ }).click();
        await page.locator('.choice[data-pairs="3"]').click();
        await page.locator('.card').first().waitFor();
        assert.equal(await page.locator('.card').count(), 6);
        await page.getByText('Find the matching pictures').waitFor();
        await playToEnd(page);
        await page.getByRole('heading', { name: 'You found every pair' }).waitFor();
        assert.equal(await page.locator('.polaroid').count(), 3);
        await page.getByText('Three pairs found in Boats & fishing').waitFor();
        await page.getByRole('link', { name: 'Choose other pictures' }).click();
        await page.getByRole('heading', { name: 'Pick some pictures to play' }).waitFor();
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });

    test('rapid tapping never shows three unmatched cards', async () => {
      const { browser, page } = await newPage(type, srv.url, { settings: { mismatch: 'short' } });
      try {
        await page.goto(srv.url + '#/play/pack/animals');
        await page.locator('.choice[data-pairs="10"]').click();
        await page.locator('.card').first().waitFor();
        const round = await savedRound(page);
        // three cards from three different pairs
        const picks = [];
        for (let i = 0; i < round.cards.length && picks.length < 3; i++) {
          if (!picks.some((k) => round.cards[k].photoId === round.cards[i].photoId)) picks.push(i);
        }
        for (const delay of [0, 40, 120, 300]) {
          for (const i of picks) {
            await page.locator(`.card[data-i="${i}"]`).tap();
            assert.ok((await upUnmatched(page)) <= 2);
            if (delay) await page.waitForTimeout(delay);
          }
          assert.ok((await upUnmatched(page)) <= 2);
          // reset: if only the first card is showing, turn a non-matching one so both flip back
          await page.waitForTimeout(300);
          const up = await page.$$eval('.card.is-up:not(.is-matched)', (els) => els.map((e) => Number(e.dataset.i)));
          if (up.length === 1) {
            const other = picks.find((k) => k !== up[0]);
            await page.locator(`.card[data-i="${other}"]`).tap();
          }
          await page.waitForFunction(() => !document.querySelector('.card.is-up:not(.is-matched)'), null, { timeout: 6000 });
        }
        // and a burst of double-taps on one card
        await page.locator('.card[data-i="0"]').dblclick();
        assert.ok((await upUnmatched(page)) <= 1);
      } finally { await browser.close(); }
    });

    test('progress survives a reload', async () => {
      const { browser, page } = await newPage(type, srv.url);
      try {
        await page.getByRole('link', { name: /Play Garden & flowers/ }).click();
        await page.locator('.choice[data-pairs="6"]').click();
        await page.locator('.card').first().waitFor();
        const round = await savedRound(page);
        const j = round.cards.findIndex((c, k) => k !== 0 && c.photoId === round.cards[0].photoId);
        await page.locator('.card[data-i="0"]').click();
        await page.waitForTimeout(300);
        await page.locator(`.card[data-i="${j}"]`).click();
        await page.getByRole('button', { name: 'Keep playing' }).click();
        await page.goto(srv.url); // reopening the app resumes the round
        await page.locator('.card').first().waitFor();
        assert.equal(await page.locator('.card.is-matched').count(), 2);
        const after = await savedRound(page);
        assert.deepEqual(after.cards.map((c) => c.photoId), round.cards.map((c) => c.photoId));
        assert.equal(await page.locator('.card .face-front img').count(), 12);
      } finally { await browser.close(); }
    });

    test('loads and plays offline after the first visit', async () => {
      // Its own server, which is shut down after the first visit: the site is
      // genuinely unreachable, so everything must come from the service worker.
      const own = await server();
      const { browser, page } = await newPage(type, own.url);
      try {
        await page.evaluate(async () => { await navigator.serviceWorker.ready; });
        await page.reload();
        await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
        const cached = await page.evaluate(async () => {
          const keys = await caches.keys();
          const c = await caches.open(keys[0]);
          return { keys, count: (await c.keys()).length, controlled: !!navigator.serviceWorker.controller };
        });
        assert.ok(cached.controlled, 'page is controlled by the service worker');
        assert.ok(cached.count >= 80, `precache has ${cached.count} entries (${cached.keys})`);
        await own.close();
        await page.goto(own.url + '#/');
        await page.getByRole('heading', { name: 'Pick some pictures to play' }).waitFor();
        await page.getByRole('link', { name: /Play Cars/ }).click();
        await page.locator('.choice[data-pairs="3"]').click();
        await page.locator('.card').first().waitFor();
        await playToEnd(page);
        await page.getByRole('heading', { name: 'You found every pair' }).waitFor();
        await page.waitForFunction(() => {
          const imgs = [...document.querySelectorAll('.polaroid img')];
          return imgs.length === 3 && imgs.every((i) => i.complete && i.naturalWidth > 0);
        }, null, { timeout: 10000 }).catch(async () => {
          const state = await page.$$eval('.polaroid img', (imgs) => imgs.map((i) => `${i.src} complete=${i.complete} w=${i.naturalWidth}`));
          assert.fail(`starter pictures did not load from the cache: ${state.join(', ')}`);
        });
      } finally { await browser.close(); await own.close().catch(() => {}); }
    });

    test('photos from an earlier version: not played, can be saved as a backup', async () => {
      const { browser, page, errors } = await newPage(type, srv.url, {
        init: () => { try { Object.defineProperty(navigator, 'share', { value: undefined }); Object.defineProperty(navigator, 'canShare', { value: undefined }); } catch { /* ignore */ } },
      });
      try {
        await seedOldAlbum(page, 'Boat days', 4);
        // an unfinished album round saved by the old version
        await page.evaluate(() => {
          const cards = ['a', 'a', 'b', 'b', 'c', 'c'].map((photoId) => ({ photoId, matched: false }));
          localStorage.setItem('photo-pairs:round', JSON.stringify({ sourceType: 'album', sourceId: 'old', round: { v: 1, pairs: 3, cards, up: [], found: [], seen: {} } }));
        });
        await page.goto(srv.url);
        await page.getByRole('heading', { name: 'Pick some pictures to play' }).waitFor();
        assert.equal(await page.evaluate(() => localStorage.getItem('photo-pairs:round')), null, 'old album round is cleared');
        await page.getByRole('heading', { name: 'Your family photos' }).waitFor();
        assert.equal(await page.getByRole('link', { name: /Play Boat days/ }).count(), 0);
        const dl = page.waitForEvent('download');
        await page.getByRole('button', { name: 'Save my photos' }).click();
        const download = await dl;
        assert.match(download.suggestedFilename(), /^Boat-days-backup-\d{4}-\d{2}-\d{2}\.zip$/);
        await page.getByText('Saved. Keep the file somewhere safe').waitFor();
        assert.deepEqual(errors, []);
      } finally { await browser.close(); }
    });

    test('Settings has no helper lock; text size and theme apply', async () => {
      const { browser, page } = await newPage(type, srv.url);
      try {
        await page.getByRole('link', { name: 'Settings' }).click();
        await page.getByRole('heading', { name: 'Playing' }).waitFor();
        assert.equal(await page.getByText('Family helper').count(), 0);
        assert.equal(await page.getByRole('switch', { name: 'Ask for a 4-digit code' }).count(), 0);
        await page.getByRole('radio', { name: 'Extra large' }).click();
        await page.getByRole('radio', { name: 'High contrast' }).click();
        assert.equal(await page.evaluate(() => document.documentElement.dataset.text), 'xl');
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'contrast');
        // read aloud is off by default
        assert.equal(await page.getByRole('switch', { name: 'Read captions aloud' }).getAttribute('aria-checked'), 'false');
      } finally { await browser.close(); }
    });
  });
}
