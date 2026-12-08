// Öffentliche Seite: Startseite mit unscharfem Rundflug, dann das Museum so,
// wie die Lehrerin es im Editor eingerichtet hat.
import { startMuseum } from './viewer.js';
import { loadData } from './store.js';
import { createStartScreen } from './start.js';

const app = document.getElementById('app');
// In der Vorschau (eine HTML-Datei, ohne Server) öffnet „Anmelden“ den Editor im Probemodus
const SINGLE = import.meta.env.MODE === 'single';

let museum = null;
const start = createStartScreen(document.body, {
  onEnter() { start.hide(); museum?.enter(); },
  onSettings(s) { museum?.applySettings(s); },
  async onLogin() {
    if (!SINGLE) { location.href = './admin/'; return; }
    museum?.stop();
    const { startEditor } = await import('./editor/editor.js');
    startEditor({ mode: 'probe', homeHref: location.pathname });
  },
});

museum = startMuseum(app, loadData(), {
  attract: true,
  onReady: (r) => start.ready(r),
  menu: {
    onInfo: () => start.openInfo(),
    onSettings: () => start.openSettings(),
    onHome: () => { museum.toAttract(); start.show(); },
  },
});

// Ist die Lehrerin schon angemeldet? Dann heißt der Knopf unten rechts „Museum bearbeiten“.
if (!SINGLE) {
  fetch('/api/session', { credentials: 'same-origin' })
    .then((r) => (r.ok ? r.json() : null))
    .then((s) => start.setLoggedIn(!!s?.admin))
    .catch(() => {});
}
