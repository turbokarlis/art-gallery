// Anmeldeseite der Verwaltung. Die eigentliche Prüfung passiert auf dem Server
// (functions/api/*), diese Seite zeigt nur das passende Formular.

const $ = (id) => document.getElementById(id);
const api = (path, options = {}) =>
  fetch(`/api/${path}`, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...options });

// Auf dem eigenen Computer (npm run dev) gibt es keinen Anmelde-Server: dann öffnet der
// Editor im Probemodus, der nur im Browser speichert. Online geht das nie ohne Anmeldung.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

let editorOpen = false;
async function openEditor(mode) {
  if (editorOpen) return;
  editorOpen = true;
  const { startEditor } = await import('../editor/editor.js');
  startEditor({
    mode,
    onLogout: async () => {
      await api('logout', { method: 'POST' }).catch(() => {});
      location.reload();
    },
  });
}

function show(view) {
  for (const id of ['checking', 'login', 'inside', 'setup']) $(id).hidden = id !== view;
  if (view === 'login') $('pw').focus();
}

async function refresh() {
  try {
    const res = await api('session');
    if (!res.ok) throw new Error(res.status);
    const s = await res.json();
    if (s.admin) {
      const until = new Date(s.expires * 1000).toLocaleString('de-AT', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
      $('until').textContent = `Die Anmeldung gilt bis ${until} Uhr.`;
      openEditor('online');
    } else {
      show(s.ready ? 'login' : 'setup');
    }
  } catch {
    if (LOCAL) { openEditor('probe'); return; }
    $('checking').textContent = 'Der Server ist gerade nicht erreichbar. Bitte später nochmal versuchen.';
    show('checking');
  }
}

$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = $('submit');
  button.disabled = true;
  button.textContent = 'Prüfe …';
  $('error').hidden = true;
  try {
    const res = await api('login', { method: 'POST', body: JSON.stringify({ password: $('pw').value }) });
    if (res.ok) {
      $('pw').value = '';
      await $('openEditor').addEventListener('click', () => openEditor('online'));

refresh();
    } else {
      const data = await res.json().catch(() => ({}));
      $('error').textContent = data.error || 'Anmeldung fehlgeschlagen.';
      $('error').hidden = false;
      $('pw').select();
    }
  } catch {
    $('error').textContent = 'Keine Verbindung zum Server.';
    $('error').hidden = false;
  } finally {
    button.disabled = false;
    button.textContent = 'Anmelden';
  }
});

$('show').addEventListener('click', () => {
  const field = $('pw');
  const visible = field.type === 'text';
  field.type = visible ? 'password' : 'text';
  $('show').textContent = visible ? 'Zeigen' : 'Verbergen';
  $('show').setAttribute('aria-pressed', String(!visible));
});

$('logout').addEventListener('click', async () => {
  await api('logout', { method: 'POST' }).catch(() => {});
  show('login');
});

$('openEditor').addEventListener('click', () => openEditor('online'));

refresh();
