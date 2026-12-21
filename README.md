# Photo Pairs

A gentle "match the pairs" memory game with big, friendly pictures. Made for someone in hospital with an iPad: big cards, no timers, no scores, no way to lose, and it works with the Wi‑Fi off.

**Live app:** https://i-higgins.github.io/photo-memory-game/

![The game on an iPad, using the built-in Animals pictures](screenshots/game.png)

- Four built-in **picture sets**: Boats & fishing, Cars, Animals, and Garden & flowers (10 drawn pictures each).
- 3, 6, 8 or 10 pairs. When a pair is found, the picture and its caption are shown large.
- **Works offline** after it's opened once. No accounts, no tracking, no ads.
- Free and open source (MIT). Plain HTML, CSS and JavaScript: no framework, no build step, no runtime dependencies.

## Installing on an iPad

1. Open the live link above in **Safari**.
2. Tap **Share** (the square with an arrow) → **Add to Home Screen** → **Add**.
3. **Open it once from the new Home Screen icon while you're on Wi‑Fi.** That downloads everything it needs. After that it works without internet.

## Family photos from earlier versions

Earlier versions let you add your own family photos. The free web version no longer does. If photos were added on an iPad before, they are not deleted: the Home screen shows **Your family photos → Save my photos**, which saves them as a `.zip` (photos as JPEG plus a `photo-pairs.json` with album names and captions) to keep in Files / iCloud Drive.

## Tip: Guided Access

To keep the iPad in the game (no accidental swipes into other apps): **Settings → Accessibility → Guided Access → On**, set a passcode. Then open Photo Pairs and **triple‑click the top (or Home) button** to start Guided Access. Triple‑click again and enter the passcode to finish.

## Privacy

- No accounts, analytics, tracking, ads or third-party requests. A Content Security Policy blocks requests to any other site.
- Settings are kept in the browser's local storage on the device. Family photos left over from earlier versions stay in IndexedDB on the device and only leave it if you save the backup file.

## Run it locally

Requires Node 18+ (only for the dev server and tests; the app itself has no dependencies).

```bash
npm install
```

```bash
npm start
```

Then open http://localhost:8080. Service workers need `localhost` or HTTPS.

## Tests

```bash
npm test
```

Unit tests (`node --test`): dealing/shuffling, the match state machine (including "ignore the third tap"), save/resume, the grid table from the design spec, the zip format, and a check that every app file is precached by the service worker.

```bash
npx playwright install chromium webkit
```

```bash
npm run test:e2e
```

Playwright in Chromium and WebKit at an iPad viewport with touch: the Home screen's picture sets, a full round, rapid triple-tapping, reload survival, offline play, and saving family photos left over from an earlier version. Set `E2E_BROWSERS=chromium` to run one browser.

Other scripts: `npm run icons` regenerates the PNG icons from `assets/app/*.svg`; `node scripts/update-precache.mjs` refreshes the service-worker file list after adding app files; `node scripts/screenshots.mjs` screenshots every screen for comparing with `design/`.

## Releasing an update

Bump `VERSION` in `sw.js` and `APP_VERSION` in `js/version.js` (a test checks they match). Installed copies show "A new version is ready" and only refresh when someone taps it, never mid-game.

## Project layout

```
index.html, manifest.webmanifest, sw.js
css/tokens.css      design tokens (from design/tokens.css)
css/app.css         all styles
js/                 app (ES modules): game.js and layout.js are pure logic
assets/             card back, placeholder art, UI icons, picture sets
icons/              generated PNG app icons
design/             the design handoff (reference only, not deployed)
tests/              unit + Playwright tests
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to add a picture set.
