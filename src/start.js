// Startseite: Titel, „Museum betreten“, Infos, Einstellungen und die Anmeldung für die Lehrerin.
// Dahinter läuft unscharf ein langsamer Rundflug durch das Museum (viewer.js im attract-Modus).
// Sind mehrere Museen veröffentlicht, wählen die Besucher hier eines aus; ist keines
// veröffentlicht, steht statt des Knopfs ein kurzer Hinweis da.
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import './start.css';
import { loadSettings, saveSettings, defaultSettings } from './settings.js';

const ICON = {
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  key: '<circle cx="8" cy="15" r="3.5"/><path d="M10.5 12.5L19 4M16 7l2.5 2.5M14 9l2 2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h13M13 6l6 6-6 6"/>',
};
// Gerät mit Finger statt Maus? Dann kein automatischer Fokus (sonst leuchtet der Fokusrahmen ohne Grund).
const isTouch = () => matchMedia('(pointer: coarse)').matches;

const svg = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

const START = `
  <div class="start-shade"></div>
  <main class="start-center">
    <p class="start-eyebrow">Virtuelles Museum</p>
    <h1 class="start-title" data-id="title">Schülerkunst</h1>
    <div class="start-rule" aria-hidden="true"><span></span><i></i><span></span></div>
    <p class="start-sub" data-id="sub">Bilder und Videos unserer Schülerinnen und Schüler</p>
    <div class="start-choice" data-id="choice" hidden>
      <p class="start-choice-label" id="startChoiceLabel">Ausstellung wählen</p>
      <div class="start-cards" data-id="cards" role="radiogroup" aria-labelledby="startChoiceLabel"></div>
    </div>
    <div class="start-actions" data-id="actions">
      <button class="start-enter" data-id="enter" disabled>
        <span data-id="enterLabel">Das Museum öffnet …</span>${svg('arrow', 20)}
      </button>
      <button class="start-ghost" data-id="info">${svg('info', 20)}<span>Über das Museum</span></button>
    </div>
    <p class="start-meta" data-id="meta" aria-live="polite"></p>
  </main>
  <footer class="start-foot">
    <button class="start-link" data-id="settings">${svg('settings')}<span>Einstellungen</span></button>
    <button class="start-link" data-id="login">${svg('key')}<span data-id="loginLabel">Anmelden für Lehrkräfte</span></button>
  </footer>`;

const INFO = `
  <form method="dialog" class="sheet-card">
    <header class="sheet-head">
      <h2>Über das Museum</h2>
      <button class="sheet-x" value="close" aria-label="Schließen">${svg('close', 20)}</button>
    </header>
    <div class="sheet-body">
      <p class="lead">In diesem virtuellen Museum stellen Schülerinnen und Schüler ihre Kunstwerke aus.
        Man geht durch die Säle, sieht sich die Werke aus der Nähe an und liest auf den Schildern, von wem sie sind.</p>
      <h3>Steuerung</h3>
      <table class="keys">
        <thead><tr><th></th><th>Computer</th><th>Handy und Tablet</th></tr></thead>
        <tbody>
          <tr><th>Umsehen</th><td data-label="Computer">Maus ziehen</td><td data-label="Handy">Mit dem Finger wischen (außerhalb des Joysticks)</td></tr>
          <tr><th>Gehen</th><td data-label="Computer"><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> oder Pfeiltasten, <kbd>Umschalt</kbd> = schneller</td><td data-label="Handy">Joystick unten links</td></tr>
          <tr><th>Hingehen</th><td data-label="Computer">Boden anklicken</td><td data-label="Handy">Boden antippen</td></tr>
          <tr><th>Werk groß ansehen</th><td data-label="Computer">Bild anklicken, <kbd>Esc</kbd> = zurück</td><td data-label="Handy">Bild antippen</td></tr>
          <tr><th>Mehr erfahren</th><td data-label="Computer">Schild neben dem Bild anklicken</td><td data-label="Handy">Schild antippen</td></tr>
        </tbody>
      </table>
      <h3>Rechte an den Werken</h3>
      <p>Alle Werke gehören den Schülerinnen und Schülern, die sie gemacht haben. Auf den Schildern stehen nur ihre Initialen.
        Bitte die Werke nicht ohne Erlaubnis kopieren oder weiterverwenden.</p>
    </div>
    <footer class="sheet-foot">
      <button class="sheet-primary" value="close">Verstanden</button>
    </footer>
  </form>`;

const SETTINGS = `
  <form method="dialog" class="sheet-card">
    <header class="sheet-head">
      <h2>Einstellungen</h2>
      <button class="sheet-x" value="close" aria-label="Schließen">${svg('close', 20)}</button>
    </header>
    <div class="sheet-body">
      <fieldset class="row">
        <legend>Bildqualität</legend>
        <div class="seg" role="radiogroup">
          <label><input type="radio" name="quality" value="hoch"><span>Hoch</span></label>
          <label><input type="radio" name="quality" value="mittel"><span>Mittel</span></label>
          <label><input type="radio" name="quality" value="schnell"><span>Schnell</span></label>
        </div>
        <p class="help">„Schnell“ wählen, wenn das Bild ruckelt oder das Gerät warm wird.</p>
      </fieldset>
      <div class="row">
        <label for="setSens" class="row-label">Umsehen mit Maus oder Finger</label>
        <div class="range">
          <span>Langsam</span>
          <input id="setSens" name="sensitivity" type="range" min="0.5" max="1.8" step="0.1">
          <span>Schnell</span>
        </div>
      </div>
      <label class="row switch">
        <span><b>Sanfte Kamerafahrten</b><small>Beim Anklicken eines Bildes gleitet die Ansicht hin. Aus = sofort springen.</small></span>
        <input type="checkbox" name="smooth" role="switch">
      </label>
      <label class="row switch">
        <span><b>Hinweis zur Steuerung</b><small>Kurzer Hinweis am unteren Rand nach dem Betreten.</small></span>
        <input type="checkbox" name="hints" role="switch">
      </label>
    </div>
    <footer class="sheet-foot">
      <button type="button" class="sheet-ghost" data-id="reset">Zurücksetzen</button>
      <button class="sheet-primary" value="close">Fertig</button>
    </footer>
  </form>`;

const count = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const countLabel = (rooms, works) => `${count(rooms, 'Raum', 'Räume')} · ${count(works, 'Werk', 'Werke')}`;

/**
 * @typedef {{ id: string, name: string, rooms: number, works: number }} MuseumChoice
 * @param {HTMLElement} host
 * @param {{ onEnter: () => void, onSettings: (s: import('./settings.js').Settings) => void, onLogin: () => void,
 *   onChoose?: (id: string) => void }} opts   onChoose = Besucher hat ein anderes Museum gewählt
 */
export function createStartScreen(host, opts) {
  const root = document.createElement('div');
  root.className = 'start';
  root.innerHTML = START;
  const $ = (id) => root.querySelector(`[data-id="${id}"]`);

  const info = dialog('info', INFO, 'Über das Museum');
  const settingsDlg = dialog('settings', SETTINGS, 'Einstellungen');
  host.append(root, info, settingsDlg);

  function dialog(name, html, label) {
    const d = document.createElement('dialog');
    d.className = `sheet sheet-${name}`;
    d.setAttribute('aria-label', label);
    d.innerHTML = html;
    // Klick auf den abgedunkelten Hintergrund schließt
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    return d;
  }

  // ---------- Einstellungen ----------
  const form = settingsDlg.querySelector('form');
  function fill(s) {
    form.quality.value = s.quality;
    form.sensitivity.value = String(s.sensitivity);
    form.smooth.checked = s.smooth;
    form.hints.checked = s.hints;
  }
  function read() {
    return {
      quality: form.quality.value,
      sensitivity: Number(form.sensitivity.value),
      smooth: form.smooth.checked,
      hints: form.hints.checked,
    };
  }
  form.addEventListener('input', () => { const s = read(); saveSettings(s); opts.onSettings(s); });
  settingsDlg.querySelector('[data-id="reset"]').onclick = () => {
    const s = defaultSettings(); fill(s); saveSettings(s); opts.onSettings(s);
  };

  const openInfo = () => info.showModal();
  const openSettings = () => { fill(loadSettings()); settingsDlg.showModal(); };

  $('info').onclick = openInfo;
  $('settings').onclick = openSettings;
  $('login').onclick = () => opts.onLogin();
  $('enter').onclick = () => opts.onEnter();

  // ---------- Auswahl der Museen ----------
  let mode = 'one'; // 'none' | 'one' | 'many'
  const cards = $('cards');
  // Pfeiltasten wechseln die Auswahl (das macht der Browser bei Optionsfeldern selbst)
  cards.addEventListener('change', (e) => opts.onChoose?.(e.target.value));

  function card(m, selected) {
    const label = document.createElement('label');
    label.className = 'start-card';
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name: 'museum', value: m.id, checked: m.id === selected });
    const name = document.createElement('span');
    name.className = 'start-card-name';
    name.textContent = m.name;
    const meta = document.createElement('span');
    meta.className = 'start-card-meta';
    meta.textContent = countLabel(m.rooms, m.works);
    label.append(input, name, meta);
    return label;
  }

  function setTitle(text) {
    $('title').textContent = text;
    // lange Namen etwas kleiner, damit sie nicht über mehrere riesige Zeilen laufen
    $('title').classList.toggle('long', text.length > 14);
  }

  /** Lädt das Museum im Hintergrund: Knopf sperren, bis es fertig ist. */
  function loading() {
    $('enter').disabled = true;
    $('enterLabel').textContent = 'Das Museum öffnet …';
    $('meta').textContent = '';
  }

  return {
    root,
    openInfo,
    openSettings,
    /** Das Museum ist geladen: Knopf freigeben, Anzahl Räume und Werke zeigen. */
    ready({ rooms, works, error } = {}) {
      if (error) { $('enterLabel').textContent = error; return; }
      $('enter').disabled = false;
      $('enterLabel').textContent = 'Museum betreten';
      // bei mehreren Museen stehen die Zahlen schon auf den Karten
      $('meta').textContent = mode === 'one' ? countLabel(rooms, works) : '';
      // Fokus nur setzen, wenn er nicht gerade in der Auswahl steht (sonst springen die Pfeiltasten weg)
      if (!isTouch() && !root.hidden && !document.querySelector('dialog[open]') && !cards.contains(document.activeElement)) {
        $('enter').focus({ preventScroll: true });
      }
    },
    loading,
    /**
     * Zeigt die veröffentlichten Museen: keines = Hinweis, eines = wie bisher, mehrere = Auswahl.
     * @param {MuseumChoice[]} list
     * @param {string} [selected]  id des gewählten Museums
     */
    setMuseums(list, selected) {
      mode = list.length === 0 ? 'none' : list.length === 1 ? 'one' : 'many';
      root.dataset.mode = mode;
      $('choice').hidden = mode !== 'many';
      $('enter').hidden = mode === 'none';
      $('info').hidden = mode === 'none';
      $('meta').textContent = '';
      cards.replaceChildren(...(mode === 'many' ? list.map((m) => card(m, selected)) : []));
      if (mode === 'none') {
        setTitle('Willkommen');
        $('sub').textContent = 'Gerade ist keine Ausstellung geöffnet. Bitte schauen Sie später wieder vorbei.';
      } else {
        setTitle(mode === 'one' ? list[0].name : 'Willkommen');
        $('sub').textContent = 'Bilder und Videos unserer Schülerinnen und Schüler';
        loading();
      }
    },
    show() {
      root.hidden = false; root.classList.remove('leaving');
      if (!isTouch() && mode !== 'none') requestAnimationFrame(() => $('enter').focus({ preventScroll: true }));
    },
    hide() {
      root.classList.add('leaving');
      setTimeout(() => { if (root.classList.contains('leaving')) root.hidden = true; }, 700);
    },
    /** Ist die Lehrerin schon angemeldet, heißt der Knopf „Museum bearbeiten“. */
    setLoggedIn(yes) { $('loginLabel').textContent = yes ? 'Museum bearbeiten' : 'Anmelden für Lehrkräfte'; },
  };
}
