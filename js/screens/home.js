import { packs } from '../starter-packs.js';
import { icon } from '../icons.js';
import { esc, el, appMark } from '../ui.js';
import { getSettings, setSettings } from '../settings.js';
import { isStandalone } from '../pwa.js';
import { hasOldAlbums, saveOldPhotos } from '../old-photos.js';

export async function renderHome(root) {
  const s = getSettings();
  const showInstall = !isStandalone() && !s.installDismissed;
  const oldAlbums = await hasOldAlbums();

  const setTiles = packs().map((p) => {
    const strip = [p.cover, ...p.photos.map((ph) => ph.src).filter((src) => src !== p.cover)].slice(0, 4);
    return `<a class="tile set" href="#/play/pack/${p.id}" aria-label="Play ${esc(p.name)}, ${p.photos.length} pictures">
      <span class="strip" aria-hidden="true">${strip.map((src) => `<img src="${src}" alt="">`).join('')}</span>
      <div class="meta"><div><div class="name">${esc(p.name)}</div><div class="count">${p.photos.length} pictures</div></div>
      <span class="play-chip">${icon('play', 20)}Play</span></div></a>`;
  }).join('');

  const view = el(`<main class="screen home">
    <header class="home-head">
      <div class="brand">${appMark(52)}<h1>Pick some pictures to play</h1></div>
      <nav class="home-actions" aria-label="More">
        <a class="btn btn-quiet btn-top" href="#/settings">${icon('settings', 24)}<span>Settings</span></a>
      </nav>
    </header>
    ${showInstall ? `<section class="install" aria-labelledby="h-install">
      ${appMark(120)}
      <div class="body"><h2 id="h-install">Keep it on the Home Screen</h2>
        <ol>
          <li><span class="step-no">1</span><span>Tap Share <span class="share-ic">${icon('share', 26, 'style="vertical-align:-6px"')}</span> at the top of Safari</span></li>
          <li><span class="step-no">2</span><span>Choose “Add to Home Screen”</span></li>
          <li><span class="step-no">3</span><span>Open it once while on Wi‑Fi. After that it works without internet.</span></li>
        </ol></div>
      <button type="button" class="btn btn-quiet" data-act="not-now">Not now</button>
    </section>` : ''}
    <section class="section" aria-label="Picture sets">
      <div class="set-grid">${setTiles}</div>
    </section>
    ${oldAlbums ? `<section class="old-photos" aria-labelledby="h-old">
      <div class="body"><h2 id="h-old">Your family photos</h2>
        <p>Family photo albums aren’t part of this free version any more. The photos you added are still on this iPad. You can save a copy of them.</p>
        <p class="small" data-old-msg role="status"></p></div>
      <button type="button" class="btn btn-quiet" data-act="save-old">${icon('back-up', 24)}<span>Save my photos</span></button>
    </section>` : ''}
  </main>`);
  const nn = view.querySelector('[data-act="not-now"]');
  if (nn) nn.addEventListener('click', () => { setSettings({ installDismissed: true }); nn.closest('.install').remove(); });
  const so = view.querySelector('[data-act="save-old"]');
  if (so) {
    so.addEventListener('click', async () => {
      const msg = view.querySelector('[data-old-msg]');
      so.disabled = true;
      msg.textContent = 'Making the file…';
      try {
        const r = await saveOldPhotos();
        msg.textContent = r === 'cancelled' ? '' : 'Saved. Keep the file somewhere safe, like iCloud Drive.';
      } catch (e) {
        console.error(e); // eslint-disable-line no-console
        msg.textContent = 'That didn’t work. Please try again.';
      } finally {
        so.disabled = false;
      }
    });
  }
  root.replaceChildren(view);
}
