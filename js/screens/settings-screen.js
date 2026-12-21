import { icon } from '../icons.js';
import { el, esc, switchHtml, bindSwitch, segHtml, bindSeg } from '../ui.js';
import { getSettings, setSettings, effectiveTheme } from '../settings.js';
import { APP_VERSION } from '../version.js';

export function renderSettings(root) {
  const s = getSettings();
  const theme = effectiveTheme();
  const view = el(`<main class="screen settings">
    <header class="topbar">
      <a class="btn btn-quiet btn-player" href="#/" style="min-width:160px;font-size:var(--fs-body)">${icon('back', 26)}<span>Done</span></a>
      <h1 style="font-size:calc(var(--fs-heading) - 2px);text-align:center;padding-top:8px">Settings</h1>
      <span></span>
    </header>
    <div class="settings-cols">
      <div>
        <section class="spanel" aria-labelledby="h-look">
          <h2 id="h-look">How it looks</h2>
          ${segHtml('size', 'Text size', [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large']], s.textSize)}
          ${segHtml('theme', 'Colours', [['light', 'Light'], ['dark', 'Dark'], ['contrast', 'High contrast']], theme)}
          <p class="small" data-theme-note>${s.theme ? '' : 'Following the iPad’s light or dark setting until you choose.'}</p>
          <div class="preview" aria-hidden="true">
            <span class="pc"><svg width="44" height="37" viewBox="0 0 104 88" fill="none" stroke="currentColor" stroke-width="4"><rect x="8" y="14" width="54" height="62" rx="6" transform="rotate(-9 35 45)" opacity=".55"/><rect x="40" y="10" width="54" height="62" rx="6" transform="rotate(8 67 41)"/></svg></span>
            <span class="pt">Sailing boat<br><span>Preview of text and cards</span></span>
          </div>
        </section>
        <section class="spanel" aria-labelledby="h-about" style="gap:8px">
          <h2 id="h-about">About</h2>
          <p class="about">Photo Pairs is free and open source. There’s no account, no tracking and no ads.</p>
          <p class="small">Version ${esc(APP_VERSION)} · Works offline</p>
        </section>
      </div>
      <div>
        <section class="spanel" aria-labelledby="h-play">
          <h2 id="h-play">Playing</h2>
          ${toggle('peek', 'Look at the cards first', 'Pictures show for a few seconds at the start', s.peek)}
          ${segHtml('delay', 'Cards that don’t match stay up for', [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']], s.mismatch)}
          ${toggle('read', 'Read captions aloud', 'Shows a “Read aloud” button', s.readAloud)}
          ${toggle('sound', 'Sounds', 'A soft chime when a pair is found', s.sound)}
        </section>
      </div>
    </div>
  </main>`);

  bindSeg(view, 'size', (v) => setSettings({ textSize: v }));
  bindSeg(view, 'theme', (v) => { setSettings({ theme: v }); view.querySelector('[data-theme-note]').textContent = ''; });
  bindSeg(view, 'delay', (v) => setSettings({ mismatch: v }));
  bindSwitch(view, 'sw-peek', (on) => setSettings({ peek: on }));
  bindSwitch(view, 'sw-read', (on) => setSettings({ readAloud: on }));
  bindSwitch(view, 'sw-sound', (on) => setSettings({ sound: on }));
  root.replaceChildren(view);
}

function toggle(key, label, help, on) {
  return `<div class="toggle-row"><div><div class="row-label" id="lbl-${key}">${esc(label)}</div><div class="row-help" id="sw-${key}-help">${esc(help)}</div></div>
    ${switchHtml('sw-' + key, 'lbl-' + key, on)}</div>`;
}
