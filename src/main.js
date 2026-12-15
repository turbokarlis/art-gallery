// Öffentliche Seite: Startseite mit unscharfem Rundflug, dann das Museum so,
// wie die Lehrerin es im Editor eingerichtet hat. Besucher sehen nur veröffentlichte Museen;
// sind es mehrere, wählen sie auf der Startseite eines aus.
import { startMuseum } from './viewer.js';
import { loadLibrary, publishedMuseums, museumData } from './store.js';
import { planLayout } from './rooms.js';
import { createStartScreen } from './start.js';

const app = document.getElementById('app');
// In der Vorschau (eine HTML-Datei, ohne Server) öffnet „Anmelden“ den Editor im Probemodus
const SINGLE = import.meta.env.MODE === 'single';
// Zuletzt gewähltes Museum (nur auf diesem Gerät)
const CHOICE_KEY = 'gallerie:start:museum';

const lib = loadLibrary();
// Werke zählen, die wirklich auf einem vorhandenen Platz hängen (wie im Rundgang)
const artIds = new Set(lib.artworks.map((a) => a.id));
const list = publishedMuseums(lib).map((m) => {
  const works = planLayout(m.rooms).slots.filter((s) => artIds.has(m.hangings[s.key])).length;
  return { id: m.id, name: m.name, rooms: m.rooms.length, works };
});

let museum = null;
let chosen = null;
const start = createStartScreen(document.body, {
  onEnter() { start.hide(); museum?.enter(); },
  onSettings(s) { museum?.applySettings(s); },
  onChoose: choose,
  async onLogin() {
    if (!SINGLE) { location.href = './admin/'; return; }
    museum?.stop();
    museum = null;
    clearTimeout(switchTimer);
    const { startEditor } = await import('./editor/editor.js');
    startEditor({ mode: 'probe', homeHref: location.pathname });
  },
});

/** Startet das gewählte Museum im Hintergrund (Rundflug); ein vorher laufendes wird beendet. */
function open(id) {
  museum?.stop();
  museum = startMuseum(app, museumData(lib, id), {
    attract: true,
    // nur melden, wenn inzwischen nicht schon ein anderes Museum gewählt wurde
    onReady: (r) => { if (id === chosen) start.ready(r); },
    menu: {
      onInfo: () => start.openInfo(),
      onSettings: () => start.openSettings(),
      onHome: () => { museum.toAttract(); start.show(); },
    },
  });
}

// Beim Durchblättern mit den Pfeiltasten nicht jedes Museum einzeln aufbauen: kurz abwarten
let switchTimer = 0;
function choose(id) {
  if (id === chosen) return;
  chosen = id;
  try { localStorage.setItem(CHOICE_KEY, id); } catch { /* privates Fenster */ }
  start.loading();
  clearTimeout(switchTimer);
  switchTimer = setTimeout(() => open(id), 250);
}

let saved = null;
try { saved = localStorage.getItem(CHOICE_KEY); } catch { /* privates Fenster */ }
chosen = list.find((m) => m.id === saved)?.id || list[0]?.id || null;
start.setMuseums(list, chosen);
if (chosen) open(chosen);
if (list.length === 1) document.title = `${list[0].name} – Virtuelles Museum`;

// Ist die Lehrerin schon angemeldet? Dann heißt der Knopf unten rechts „Museum bearbeiten“.
if (!SINGLE) {
  fetch('/api/session', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : null))
    .then((s) => start.setLoggedIn(!!s?.admin))
    .catch(() => {});
}
