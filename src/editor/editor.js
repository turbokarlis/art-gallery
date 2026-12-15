// Der Editor für die Lehrerin, in vier klaren Schritten:
//   1. Räume anordnen   2. Werke sammeln   3. Aufhängen   4. Ansehen
// Jeder Schritt zeigt nur, was man dafür braucht, und sagt oben in einem Satz, was zu tun ist.
import '../style.css';
import './editor.css';
import { ROOM_TYPES, WALL_COLORS, WALL, DOOR_W, planLayout, octChamfer, spanSlot, spanKeys, segSlots } from '../rooms.js';
import {
  loadData, saveData, putImage, isHeic, imageSrc, prepareImage, cleanupImages, newId,
  youtubeId, youtubeThumb, defaultData, KIND_LABEL,
  loadLibrary, saveLibrary, museumData, museumOf, publishedMuseums, addMuseum, removeMuseum,
  allTemplates, addTemplate, removeTemplate,
} from '../store.js';
import { wallSize } from '../wallsize.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const WALL_NAMES = { N: 'Nordwand', O: 'Ostwand', S: 'Südwand', W: 'Westwand', NO: 'Wand Nordost', SO: 'Wand Südost', SW: 'Wand Südwest', NW: 'Wand Nordwest' };
const STEPS = [
  { id: 1, label: 'Räume anordnen', title: 'Schritt 1: Räume anordnen', lead: 'Stellen Sie das Museum aus fertigen Räumen zusammen. Wo zwei Räume aneinanderstoßen, entsteht von selbst eine Tür.' },
  { id: 2, label: 'Werke sammeln', title: 'Schritt 2: Werke sammeln', lead: 'Laden Sie die Bilder der Schülerinnen und Schüler hoch und tragen Sie Titel, Initialen und Jahr ein.' },
  { id: 3, label: 'Aufhängen', title: 'Schritt 3: Aufhängen', lead: 'Wählen Sie links ein Werk und klicken Sie dann im Raum auf einen freien Platz an der Wand.' },
  { id: 4, label: 'Ansehen', title: 'Schritt 4: Ansehen', lead: 'Gehen Sie durch Ihr Museum, so wie es die Besucher sehen werden.' },
];
const WELCOME_KEY = 'gallerie:editor:willkommen';

// Touch-Geräte (Tablet, Handy): Texte sagen dann „tippen“ statt „klicken“.
// Schmale Hochformat-Bildschirme: Seitenleiste liegt als Blatt unter dem Plan („unten“ statt „links“).
const mq = (q) => (typeof matchMedia === 'function' ? matchMedia(q) : { matches: false });
const isTouch = () => mq('(pointer: coarse)').matches || (mq('(hover: none)').matches && navigator.maxTouchPoints > 0);
const isStacked = () => mq('(max-width: 720px) and (orientation: portrait)').matches;
const isShort = () => mq('(max-height: 520px) and (orientation: landscape)').matches;
/** Wählt den passenden Text für Maus oder Finger. */
const tm = (mouse, touch) => (isTouch() ? touch : mouse);

// ---------- kleine Helfer ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}
function sv(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  setAttrs(el, attrs);
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
}
function setAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' && 'value' in el) el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } },
};


// Schlichte Linien-Symbole im Stil der Systemsymbole (eigene Zeichnungen)
const ICONS = {
  rooms: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  works: 'M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.5a1.5 1.5 0 1 0 0-.01',
  hang: 'M12 3v3M7 6h10l-5-3zM5 9h14v11H5zM8 12h8v5H8z',
  view: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  undo: 'M9 7H4V2M4.5 7A8.5 8.5 0 1 1 6 18',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.7-.8 1.2v.9M12 17v.01',
  upload: 'M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  play: 'M8 5.5v13l10.5-6.5z',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l4-4-4-4M14 12H4',
  check: 'M5 12.5l4.5 4.5L19 7',
  'chevron-left': 'M15 5l-7 7 7 7',
  'chevron-right': 'M9 5l7 7-7 7',
  'chevron-down': 'M6 9l6 6 6-6',
  home: 'M3.5 10.5L12 4l8.5 6.5M6 9v10h4.5v-5h3v5H18V9',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  plus: 'M12 5v14M5 12h14',
  layout: 'M4 4h16v16H4zM4 11h9M13 4v16',
};
function icon(name, size = 18) {
  return sv('svg', { class: 'ed-icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, sv('path', { d: ICONS[name] }));
}
const STEP_ICONS = { 1: 'rooms', 2: 'works', 3: 'hang', 4: 'view' };
const STEP_SHORT = { 1: 'Räume', 2: 'Werke', 3: 'Aufhängen', 4: 'Ansehen' };

/** "Lena Maier" -> "L. M." (auf dem Schild stehen nur Initialen) */
export function toInitials(s) {
  const words = (s || '').trim().split(/[\s.]+/).filter(Boolean);
  return words.map((w) => w[0].toUpperCase() + '.').join(' ');
}

/**
 * Startet den Editor.
 * @param {{ mode: 'probe'|'online', onLogout?: () => void, homeHref?: string }} opts
 *   homeHref = Adresse der öffentlichen Startseite (Knopf „Zur Startseite“ oben rechts)
 */
export function startEditor(opts) {
  document.body.className = 'editor';
  // Stile, die im <body> gelandet sind (z. B. wenn die Seite in eine andere eingebettet wird),
  // erst in den <head> holen, sonst würde das Leeren des body sie mitlöschen.
  for (const el of document.body.querySelectorAll('style, link[rel="stylesheet"]')) document.head.appendChild(el);
  document.body.replaceChildren();

  let data = loadData();
  let layout = planLayout(data.rooms);
  const undoStack = [];

  // Zustand der Oberfläche
  let step = 1;
  let selRoom = null;        // Schritt 1: ausgewählter Raum
  let confirmRemove = false;
  let hangRoom = null;       // Schritt 3: Raum, der groß gezeigt wird
  let pickArt = null;        // Schritt 3: Werk, das gerade aufgehängt werden soll
  let pickSlot = null;       // Schritt 3: angeklickter Platz
  let editArt = null;        // Schritt 2: Werk, dessen Angaben offen sind
  let showCats = false;
  let videoForm = false;
  let filter = { q: '', chip: 'alle' };
  let hangFilter = { q: '', onlyFree: true };

  // ---------- Grundgerüst ----------
  const statusEl = h('span', { class: 'ed-status', 'aria-live': 'polite' });
  const undoBtn = h('button', { class: 'ed-tool', onclick: undo, title: 'Rückgängig (Strg+Z)', 'aria-label': 'Rückgängig' }, icon('undo'));
  const helpBtn = h('button', { class: 'ed-tool', onclick: () => showWelcome(), title: 'Hilfe', 'aria-label': 'Hilfe' }, icon('help'));
  const homeBtn = opts.homeHref ? h('a', { class: 'ed-tool', href: opts.homeHref, title: 'Zur Startseite des Museums', 'aria-label': 'Zur Startseite des Museums' }, icon('home')) : null;
  const logoutBtn = opts.mode === 'online' ? h('button', { class: 'ed-tool', onclick: () => opts.onLogout?.(), title: 'Abmelden', 'aria-label': 'Abmelden' }, icon('logout')) : null;
  const stepper = h('nav', { class: 'ed-steps', 'aria-label': 'Schritte' });
  const stage = h('main', { class: 'ed-stage' });
  const toastEl = h('div', { class: 'ed-toast', role: 'status', 'aria-live': 'polite' });

  // Name des Museums, das gerade bearbeitet wird, mit Status; öffnet „Meine Museen“
  const museumBtn = h('button', { class: 'ed-museum', 'aria-haspopup': 'dialog', onclick: () => showMuseums() });

  // Erklärung zum Hinweisschild: mit der Maus als Tooltip, mit dem Finger per Antippen
  const badgeInfo = opts.mode === 'probe'
    ? 'Alles wird nur in diesem Browser gespeichert. Besucher sehen davon noch nichts.'
    : 'Änderungen werden vorerst nur in diesem Browser gespeichert, bis die Online-Speicherung eingerichtet ist.';
  const topEl = h('header', { class: 'ed-top' },
      h('div', { class: 'ed-brand' }, museumBtn,
        h('span', { class: 'ed-badge', title: badgeInfo, role: 'button', tabindex: '0', onclick: () => toast(badgeInfo, 5000),
          onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toast(badgeInfo, 5000); } } },
        opts.mode === 'probe' ? 'Probemodus' : 'Noch nicht online')),
      stepper,
      h('div', { class: 'ed-topactions' }, statusEl, undoBtn, helpBtn, homeBtn, logoutBtn));
  document.body.append(topEl, stage, toastEl);

  /** Passt die Schritt-Steuerung nicht neben Name und Knöpfe (Handy, Tablet hochkant), kommt sie in eine zweite Zeile. */
  function fitTop() {
    const [brand, steps, actions] = topEl.children;
    topEl.classList.remove('wrap', 'tight');
    const cs = getComputedStyle(topEl);
    const room = topEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2 * parseFloat(cs.columnGap || 0);
    // Breite des Inhalts messen (die Spalten selbst sind dehnbar)
    const inner = (el) => {
      const kids = [...el.children].filter((k) => k.offsetWidth);
      return kids.reduce((w, k) => w + k.offsetWidth + parseFloat(getComputedStyle(k).marginLeft) + parseFloat(getComputedStyle(k).marginRight), 0)
        + Math.max(0, kids.length - 1) * (parseFloat(getComputedStyle(el).columnGap) || 0);
    };
    const b = inner(brand), st = steps.scrollWidth, a = inner(actions);
    topEl.classList.toggle('wrap', b + st + a > room);
    // passt nur, wenn die Schritte nicht genau mittig stehen müssen
    topEl.classList.toggle('tight', b + st + a <= room && st + 2 * Math.max(b, a) > room);
  }
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => fitTop()).observe(topEl);

  // ---------- Speichern, Rückgängig ----------
  let saveTimer = 0;
  function scheduleSave() {
    clearTimeout(saveTimer);
    statusEl.textContent = 'Speichert …';
    statusEl.className = 'ed-status';
    saveTimer = setTimeout(saveNow, 250);
  }
  /** Speichert sofort (z. B. vor dem Wechsel in ein anderes Museum). */
  function saveNow() {
    clearTimeout(saveTimer);
    showSaved(saveData(data));
  }
  function showSaved(ok) {
    statusEl.textContent = ok ? '✓ Gespeichert' : '⚠ Nicht gespeichert';
    statusEl.className = 'ed-status' + (ok ? '' : ' bad');
    statusEl.title = ok ? '' : 'Dieser Browser lässt kein Speichern zu (privates Fenster?).';
  }
  const snapshot = () => JSON.stringify(data);
  function pushUndo(snap = snapshot()) {
    if (undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    undoBtn.disabled = false;
  }
  function undo() {
    const snap = undoStack.pop();
    if (!snap) return;
    // Name und Veröffentlichung werden in „Meine Museen“ geändert und nicht zurückgenommen
    const { id, name, published } = data;
    data = { ...JSON.parse(snap), id, name, published };
    undoBtn.disabled = !undoStack.length;
    if (selRoom && !data.rooms.some((r) => r.id === selRoom)) selRoom = null;
    if (editArt && !data.artworks.some((a) => a.id === editArt)) editArt = null;
    pickArt = null; pickSlot = null;
    refresh();
    toast('Letzte Änderung zurückgenommen.');
  }
  undoBtn.disabled = true;

  /** Ändert die Daten mit Rückgängig-Möglichkeit, prüft die Hängeplätze, speichert und zeichnet neu. */
  function commit(fn) {
    pushUndo();
    fn();
    refresh();
  }
  function refresh() {
    layout = planLayout(data.rooms);
    const lost = reconcile();
    if (lost.length) toast(`${plural(lost.length, 'Werk wurde', 'Werke wurden')} abgehängt, weil der Platz weggefallen ist (z. B. durch eine neue Tür). Sie bleiben in der Sammlung.`, 6000);
    scheduleSave();
    render();
  }
  /** Entfernt Hängungen auf Plätzen, die es nicht mehr gibt, und Verweise auf gelöschte Werke. */
  function reconcile() {
    const keys = new Set(layout.slots.map((s) => s.key));
    const ids = new Set(data.artworks.map((a) => a.id));
    const lost = [];
    for (const [k, id] of Object.entries(data.hangings)) {
      if (!ids.has(id)) delete data.hangings[k];
      else if (!keys.has(k)) { lost.push(id); delete data.hangings[k]; }
    }
    // Große Bilder: nur so viele Plätze behalten, wie nebeneinander noch frei sind
    data.spans ||= {};
    for (const [k, n] of Object.entries(data.spans)) {
      if (!data.hangings[k] || !(n > 1)) { delete data.spans?.[k]; continue; }
      const ks = spanKeys(layout.slots, k, n);
      let ok = 1;
      while (ok < ks.length && !data.hangings[ks[ok]]) ok++;
      if (ok > 1) data.spans[k] = ok; else delete data.spans?.[k];
    }
    return lost;
  }

  let toastTimer = 0;
  function toast(msg, ms = 3800) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---------- Abfragen ----------
  const roomOf = (id) => data.rooms.find((r) => r.id === id);
  const placedRoom = (id) => layout.rooms.find((r) => r.id === id);
  const artOf = (id) => data.artworks.find((a) => a.id === id);
  const slotOf = (key) => layout.slots.find((s) => s.key === key);
  const slotOfArt = (artId) => {
    const key = Object.keys(data.hangings).find((k) => data.hangings[k] === artId);
    return key ? slotOf(key) : null;
  };
  // Große Bilder: Ein Werk kann ab seinem Platz mehrere Plätze nebeneinander belegen (data.spans).
  const spanOf = (key) => Math.max(1, data.spans?.[key] || 1);
  /** Platz, an dem das Werk hängt, das diesen Platz belegt (bei großen Bildern auch die Nachbarplätze); sonst null. */
  function anchorAt(key) {
    if (data.hangings[key]) return key;
    for (const k of Object.keys(data.spans || {})) if (data.hangings[k] && spanKeys(layout.slots, k, spanOf(k)).includes(key)) return k;
    return null;
  }
  const taken = (key) => !!anchorAt(key);
  const roomName = (id) => placedRoom(id)?.name || '';
  const slotLabel = (s) => {
    const sameWall = layout.slots.filter((q) => q.room === s.room && q.wall === s.wall);
    const n = sameWall.findIndex((q) => q.key === s.key) + 1;
    return `${roomName(s.room)}, ${WALL_NAMES[s.wall] || 'Wand'}${sameWall.length > 1 ? ` (Platz ${n})` : ''}`;
  };
  const missingInfo = (a) => !a.title || !a.initials || !a.year;
  const artLine = (a) => [a.initials, a.year].filter(Boolean).join(', ');

  const thumbs = new Map();
  function thumbUrl(art) {
    if (art.kind === 'video' && art.youtube) return youtubeThumb(art.youtube);
    const ref = art.thumb || art.image;
    if (thumbs.has(ref)) return thumbs.get(ref);
    thumbs.set(ref, '');
    imageSrc(ref).then((url) => { thumbs.set(ref, url); if (url) render(); });
    return '';
  }
  const thumbEl = (a, cls = 'ed-thumb') => {
    const url = thumbUrl(a);
    return h('span', { class: cls }, url ? h('img', { src: url, alt: '', draggable: 'false' }) : h('span', { class: 'ed-thumb-empty' }, '🖼'), a.kind === 'video' && h('span', { class: 'ed-play' }, '▶'));
  };

  // ---------- Größe an der Wand ----------
  // Seitenverhältnis (Breite / Höhe): beim Hochladen gespeichert (art.ar), sonst einmal am Vorschaubild gemessen.
  // Videos: das Vorschaubild von YouTube, so wie es auch im Museum hängt; geht das nicht, 16:9.
  const aspects = new Map(); // Werk-id -> Zahl oder (solange gemessen wird) Promise
  function measureAspect(a) {
    if (a.ar > 0) return Promise.resolve(a.ar);
    if (!aspects.has(a.id)) {
      const fallback = a.kind === 'video' ? 16 / 9 : 0;
      const ref = a.kind === 'video' && a.youtube ? youtubeThumb(a.youtube) : a.thumb || a.image;
      aspects.set(a.id, imageSrc(ref).then((url) => new Promise((res) => {
        if (!url) { res(fallback); return; }
        const img = new Image();
        img.onload = () => res(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : fallback);
        img.onerror = () => res(fallback);
        img.src = url;
      })).then((ar) => { aspects.set(a.id, ar); return ar; }));
    }
    return Promise.resolve(aspects.get(a.id));
  }
  /** Seitenverhältnis, falls schon bekannt (sonst null; die Messung läuft dann an). */
  function aspectOf(a) {
    if (a.ar > 0) return a.ar;
    const v = aspects.get(a.id);
    if (typeof v === 'number') return v || null;
    measureAspect(a);
    return null;
  }
  const meters = (x) => x.toFixed(2).replace('.', ',');

  const spanLabel = (k, n) => (k === n ? 'Ganze Wand' : k === 1 ? '1 Platz' : `${k} Plätze`);
  /**
   * Fenster aus k Plätzen am selben Wandstück, das den Platz des Werks enthält und sonst nur freie Plätze hat.
   * Liefert den ersten Platz des Fensters (am nächsten an der jetzigen Mitte) oder null und wer im Weg hängt.
   */
  function spanWindow(key, k) {
    const s = slotOf(key);
    const all = segSlots(layout.slots, s);
    const own = new Set(spanKeys(layout.slots, key, spanOf(key)));
    const mid = s.si + spanOf(key) / 2;
    let best = null, bd = Infinity, blocker = null;
    for (let st = 0; st + k <= all.length; st++) {
      const win = all.slice(st, st + k);
      if (!win.some((q) => own.has(q.key))) continue;
      const busy = win.find((q) => !own.has(q.key) && taken(q.key));
      if (busy) { blocker ||= artOf(data.hangings[anchorAt(busy.key)]); continue; }
      const d = Math.abs(st + k / 2 - mid);
      if (d < bd) { bd = d; best = all[st].key; }
    }
    return { start: best, blocker };
  }
  /** Setzt die Größe eines hängenden Werks auf k Plätze (verschiebt es dafür, wenn nötig, an den Anfang des Fensters). */
  function setSpan(key, k) {
    const { start } = spanWindow(key, k);
    if (!start) return;
    const id = data.hangings[key];
    commit(() => {
      delete data.hangings[key]; delete data.spans?.[key];
      data.hangings[start] = id;
      if (k > 1) data.spans[start] = k;
      pickSlot = start;
    });
  }

  /**
   * „Größe an der Wand“: Ein Werk belegt 1 Platz, mehrere Plätze nebeneinander oder das ganze Wandstück.
   * Das Bild hängt dann mittig darüber und wird so groß, wie die Plätze zusammen erlauben.
   */
  function sizeControl(a, key, cls = '') {
    const s = slotOf(key);
    const all = segSlots(layout.slots, s);
    const n = all.length, cur = spanOf(key);
    const ar = aspectOf(a);
    if (!ar) measureAspect(a).then(() => { if (step === 3) render(); });
    const size = ar && wallSize(ar, spanSlot(layout.slots, key, cur));
    const value = h('span', { class: 'ed-size-value' }, size ? `ca. ${meters(size.w)} × ${meters(size.h)} m` : '');
    const head = h('div', { class: 'ed-size-head' }, h('span', { class: 'ed-label', id: `size-${a.id}` }, 'Größe an der Wand'), value);
    if (n < 2) {
      return h('div', { class: 'ed-size' + (cls ? ` ${cls}` : '') }, head,
        h('span', { class: 'ed-size-note' }, 'An diesem Wandstück gibt es nur einen Platz. Für ein großes Bild eine Wand mit mehreren Plätzen wählen.'));
    }
    const ks = n <= 4 ? Array.from({ length: n }, (_, i) => i + 1) : [1, 2, 3, n];
    let blocker = null;
    const opts = ks.map((k) => {
      const win = k === cur ? { start: key } : spanWindow(key, k);
      if (!win.start && win.blocker) blocker ||= win.blocker;
      return h('button', {
        class: 'ed-segbtn' + (k === cur ? ' on' : ''), role: 'radio', 'aria-checked': String(k === cur), disabled: !win.start,
        title: win.start ? '' : 'Daneben ist nicht genug frei',
        onclick: () => { if (k !== cur) { setSpan(key, k); toast(k === 1 ? 'Das Werk belegt wieder einen Platz.' : `Das Werk hängt jetzt groß über ${k === n ? 'die ganze Wand' : `${k} Plätze`}.`); } },
      }, spanLabel(k, n));
    });
    const note = blocker
      ? `Größer geht nicht: Daneben hängt „${blocker.title || 'Ohne Titel'}“. Hängen Sie es erst um oder ab.`
      : cur > 1 ? `Belegt ${cur} von ${n} Plätzen an diesem Wandstück.` : 'Für ein großes Bild mehrere Plätze nebeneinander belegen.';
    return h('div', { class: 'ed-size' + (cls ? ` ${cls}` : '') }, head,
      h('div', { class: 'ed-seg', role: 'radiogroup', 'aria-labelledby': `size-${a.id}` }, opts),
      h('span', { class: 'ed-size-note' }, note));
  }

  // ======================================================================
  // Rahmen: Schritte
  // ======================================================================
  function goStep(n) {
    step = n;
    pickArt = null; pickSlot = null; confirmRemove = false;
    if (n === 3 && (!hangRoom || !placedRoom(hangRoom))) hangRoom = layout.rooms[0]?.id || null;
    if (n === 1 || n === 3) needFit = true;
    render();
    window.scrollTo(0, 0);
  }
  function renderStepper() {
    const counts = {
      1: plural(data.rooms.length, 'Raum', 'Räume'),
      2: plural(data.artworks.length, 'Werk', 'Werke'),
      3: `${Object.keys(data.hangings).length} hängen`,
      4: 'Rundgang',
    };
    stepper.replaceChildren(...STEPS.map((s) => h('button', {
      class: 'ed-step' + (s.id === step ? ' on' : ''), 'aria-current': s.id === step ? 'step' : null, title: `${s.label} · ${counts[s.id]}`,
      onclick: () => goStep(s.id),
    }, icon(STEP_ICONS[s.id], 16), h('span', { class: 'ed-step-label' }, STEP_SHORT[s.id]))));
    fitTop();
  }
  function intro() {
    const s = STEPS[step - 1];
    let lead = s.lead;
    if (s.id === 3) lead = `Wählen Sie ${isStacked() ? 'unten' : 'links'} ein Werk und ${tm('klicken', 'tippen')} Sie dann im Raum auf einen freien Platz an der Wand.`;
    if (s.id === 2 && isTouch()) lead = 'Laden Sie die Bilder der Schülerinnen und Schüler hoch (auch direkt mit der Kamera) und tragen Sie Titel, Initialen und Jahr ein.';
    return h('div', { class: 'ed-intro' }, h('span', { class: 'ed-intro-step' }, `Schritt ${s.id} von 4`), h('h1', {}, s.label), h('p', {}, lead));
  }

  let needFit = true;
  let sheetOpen = false;     // Handy hochkant: Blatt unter dem Plan groß (true) oder klein
  let shownSel = null;       // zuletzt gezeigter ausgewählter Raum (dann Seitenleiste nach oben)
  function render() {
    renderMuseumBtn();
    renderStepper();
    let scrollers = [...stage.querySelectorAll('[data-keep-scroll]')].map((el) => [el.dataset.keepScroll, el.scrollTop]);
    // Neu ausgewählter Raum: Karte steht oben in der Seitenleiste, also dorthin scrollen
    if (step === 1 && selRoom !== shownSel) scrollers = scrollers.filter(([k]) => k !== 'rooms');
    shownSel = step === 1 ? selRoom : null;
    if (step === 1) renderRooms();
    else if (step === 2) renderWorks();
    else if (step === 3) renderHang();
    else renderView();
    for (const [k, top] of scrollers) { const el = stage.querySelector(`[data-keep-scroll="${k}"]`); if (el) el.scrollTop = top; }
  }

  /** Griff des Blatts (nur auf schmalen Bildschirmen sichtbar): Antippen oder Wischen macht es groß oder klein. */
  function sheetHandle(label) {
    let sy = null;
    const toggle = (open = !sheetOpen) => {
      if (open === sheetOpen) return;
      sheetOpen = open;
      stage.querySelector('.ed-split')?.classList.toggle('sheet-open', sheetOpen);
      btn.setAttribute('aria-expanded', String(sheetOpen));
      btn.querySelector('.ed-sheet-text').textContent = sheetOpen ? 'Kleiner' : label;
    };
    const btn = h('button', {
      class: 'ed-sheet-handle', 'aria-expanded': String(sheetOpen),
      // Nach einem Wisch kein zusätzliches Antippen auswerten
      onclick: () => { if (btn.dataset.swiped) delete btn.dataset.swiped; else toggle(); },
      onpointerdown: (e) => { sy = e.clientY; },
      onpointerup: (e) => {
        if (sy == null) return;
        const dy = e.clientY - sy; sy = null;
        if (Math.abs(dy) > 24) { toggle(dy < 0); btn.dataset.swiped = '1'; setTimeout(() => delete btn.dataset.swiped, 400); }
      },
    }, h('span', { class: 'ed-sheet-grip', 'aria-hidden': 'true' }), h('span', { class: 'ed-sheet-text' }, sheetOpen ? 'Kleiner' : label));
    return btn;
  }

  // ======================================================================
  // Schritt 1: Räume
  // ======================================================================
  function renderRooms() {
    const plan = planView({ mode: 'rooms' });
    const r = selRoom && placedRoom(selRoom);
    const side = h('aside', { class: 'ed-side', 'data-keep-scroll': 'rooms' },
      sheetHandle(r ? 'Raum bearbeiten' : 'Räume hinzufügen'),
      intro(),
      r ? roomCard(r) : h('div', { class: 'ed-howto' },
        h('h2', {}, 'So geht’s'),
        h('ol', {},
          h('li', {}, `Unten eine Raumvorlage ${tm('anklicken', 'antippen')}: Der Raum wird neben einen bestehenden gestellt.`),
          h('li', {}, 'Einen Raum im Plan ', h('b', {}, tm('anklicken', 'antippen')), ', um ihn zu benennen, zu drehen oder zu entfernen.'),
          h('li', {}, tm('Einen Raum mit gedrückter Maustaste ', 'Einen Raum mit dem Finger '), h('b', {}, 'ziehen'), ', um ihn zu verschieben.'),
          isTouch() && h('li', {}, 'Mit ', h('b', {}, 'zwei Fingern'), ' den Plan größer, kleiner oder zur Seite schieben.'))),
      h('h2', { class: 'ed-h' }, 'Raum hinzufügen'),
      h('div', { class: 'ed-presets' }, Object.entries(ROOM_TYPES).map(([type, t]) =>
        h('button', { class: 'ed-preset', onclick: () => addRoom(type) },
          presetIcon(t),
          h('span', { class: 'ed-preset-name' }, t.label),
          h('span', { class: 'ed-preset-size' }, `${t.w} × ${t.d} m`),
          h('span', { class: 'ed-preset-add', 'aria-hidden': 'true' }, '+')))),
      h('div', { class: 'ed-tplrow' },
        h('button', { class: 'ed-btn', onclick: () => showTemplates() }, icon('layout', 16), 'Vorlagen …'),
        h('span', { class: 'ed-small' }, 'Räume als Vorlage speichern oder eine Vorlage verwenden')),
    );
    stage.replaceChildren(h('div', { class: 'ed-split' + (sheetOpen ? ' sheet-open' : '') }, side, plan.el));
    plan.draw();
  }

  function roomCard(r) {
    const src = roomOf(r.id);
    const t = ROOM_TYPES[r.type];
    const slots = layout.slots.filter((s) => s.room === r.id);
    const used = slots.filter((s) => taken(s.key)).length;
    let before = null;
    const noDoor = data.rooms.length > 1 && !r.doors.length;
    return h('section', { class: 'ed-card ed-selected' },
      h('div', { class: 'ed-card-head' },
        h('span', { class: 'ed-tag' }, 'Ausgewählter Raum'),
        h('button', { class: 'ed-x', 'aria-label': 'Auswahl aufheben', onclick: () => { selRoom = null; confirmRemove = false; render(); } }, '×')),
      h('label', { class: 'ed-label', for: 'roomName' }, 'Name (steht über der Tür)'),
      h('input', {
        id: 'roomName', class: 'ed-input ed-input-big', value: src.name, maxlength: 40,
        onfocus: () => { before = snapshot(); },
        oninput: (e) => { src.name = e.target.value; layout = planLayout(data.rooms); planRef?.draw(); scheduleSave(); },
        onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; },
        onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
      }),
      h('dl', { class: 'ed-facts' },
        h('dt', {}, 'Vorlage'), h('dd', {}, `${t.label}, ${r.w} × ${r.d} m`),
        h('dt', {}, 'Türen'), h('dd', {}, r.doors.length ? r.doors.map((d) => d.other.name).join(', ') : 'keine'),
        h('dt', {}, 'Plätze'), h('dd', {}, `${used} von ${slots.length} belegt`)),
      noDoor && h('p', { class: 'ed-warn' }, 'Dieser Raum hat keine Tür. Ziehen Sie ihn direkt an einen anderen Raum.'),
      h('div', { class: 'ed-row' },
        t.w !== t.d && h('button', { class: 'ed-btn', onclick: () => turnRoom(r.id) }, '⟳ Drehen'),
        h('button', { class: 'ed-btn ed-danger', onclick: () => { confirmRemove = true; render(); } }, 'Entfernen')),
      confirmRemove && h('div', { class: 'ed-confirm' },
        h('p', {}, `„${r.name}“ wirklich entfernen?` + (used ? ` ${plural(used, 'Werk kommt', 'Werke kommen')} zurück in die Sammlung.` : '')),
        h('div', { class: 'ed-row' },
          h('button', { class: 'ed-btn ed-danger-solid', onclick: () => removeRoom(r.id) }, 'Ja, entfernen'),
          h('button', { class: 'ed-btn', onclick: () => { confirmRemove = false; render(); } }, 'Abbrechen'))));
  }

  function presetIcon(t) {
    const s = 30 / Math.max(t.w, t.d);
    const w = t.w * s, d = t.d * s;
    const fill = hex(WALL_COLORS[t.color]);
    const shape = t.octagon
      ? sv('polygon', { points: octPoints(18, 18, w / 2).map((p) => p.join(',')).join(' '), fill })
      : sv('rect', { x: 18 - w / 2, y: 18 - d / 2, width: w, height: d, rx: 1, fill });
    return sv('svg', { viewBox: '0 0 36 36', width: 36, height: 36, 'aria-hidden': 'true', class: 'ed-preset-icon' }, shape);
  }

  function addRoom(type) {
    const t = ROOM_TYPES[type];
    const same = data.rooms.filter((r) => r.type === type).length;
    const room = { id: `${type}-${newId().slice(-5)}`, type, name: same ? `${t.label} ${same + 1}` : t.label, x: 0, z: 0 };
    const spot = findSpot(room);
    Object.assign(room, spot.pos);
    commit(() => data.rooms.push(room));
    selRoom = room.id;
    planRef?.reveal(placedRoom(room.id));
    render();
    toast(spot.touching ? `„${room.name}“ hinzugefügt und per Tür verbunden.` : `„${room.name}“ hinzugefügt. Ziehen Sie ihn an einen anderen Raum, damit eine Tür entsteht.`, 5000);
  }
  /** Sucht einen freien Platz Wand an Wand neben dem ausgewählten (oder einem anderen) Raum. */
  function findSpot(room) {
    const t = ROOM_TYPES[room.type];
    const others = layout.rooms;
    if (!others.length) return { pos: { x: 0, z: 0 }, touching: false };
    const order = [placedRoom(selRoom), ...others.slice().reverse()].filter(Boolean);
    for (const o of order) {
      for (const turned of [false, true]) {
        const w = turned ? t.d : t.w, d = turned ? t.w : t.d;
        const cands = [
          { x: o.x1 + WALL + w / 2, z: o.z }, { x: o.x0 - WALL - w / 2, z: o.z },
          { x: o.x, z: o.z1 + WALL + d / 2 }, { x: o.x, z: o.z0 - WALL - d / 2 },
        ];
        for (const c of cands) {
          const pos = snapPos({ ...c, w, d });
          const test = planLayout([...data.rooms, { ...room, ...pos, turned }]);
          const mine = test.rooms[test.rooms.length - 1];
          if (!test.overlaps.length && mine.doors.length) return { pos: { ...pos, turned: turned || undefined }, touching: true };
        }
      }
    }
    const maxX = Math.max(...others.map((r) => r.x1));
    const minZ = Math.min(...others.map((r) => r.z0));
    return { pos: snapPos({ x: maxX + 4 + t.w / 2, z: minZ + t.d / 2, w: t.w, d: t.d }), touching: false };
  }
  /** Rastet die Raumkanten auf ganze Meter ein; so stehen Räume genau eine Mauerstärke auseinander. */
  function snapPos({ x, z, w, d }) {
    return { x: Math.round(x - w / 2) + w / 2, z: Math.round(z - d / 2) + d / 2 };
  }
  function turnRoom(id) {
    const r = roomOf(id);
    const pr = planLayout(data.rooms.map((q) => (q.id === id ? { ...q, turned: !q.turned } : q))).rooms.find((q) => q.id === id);
    const pos = snapPos(pr);
    const test = planLayout(data.rooms.map((q) => (q.id === id ? { ...q, turned: !q.turned, ...pos } : q)));
    if (test.overlaps.some((p) => p.includes(id))) { toast('Gedreht würde der Raum einen anderen überlappen. Bitte erst etwas Platz schaffen.'); return; }
    commit(() => { r.turned = !r.turned || undefined; Object.assign(r, pos); });
    toast(`„${r.name}“ gedreht.`);
  }
  function removeRoom(id) {
    const name = roomOf(id).name;
    commit(() => { data.rooms = data.rooms.filter((r) => r.id !== id); });
    selRoom = null; confirmRemove = false;
    render();
    toast(`„${name}“ entfernt. Mit „Rückgängig“ kommt er zurück.`);
  }

  // ======================================================================
  // Schritt 2: Werke
  // ======================================================================
  function renderWorks() {
    const fileInput = h('input', { type: 'file', accept: 'image/*,.heic,.heif', multiple: true, hidden: true, onchange: (e) => upload([...e.target.files]) });
    const drop = h('div', {
      class: 'ed-drop', role: 'button', tabindex: '0',
      onclick: () => fileInput.click(),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } },
      ondragover: (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); drop.classList.add('over'); } },
      ondragleave: () => drop.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); upload([...e.dataTransfer.files]); },
    },
    h('span', { class: 'ed-drop-icon' }, icon('upload', 28)),
    h('span', { class: 'ed-drop-title' }, 'Bilder hochladen'),
    h('span', { class: 'ed-drop-sub' }, tm('Hier klicken oder Bilddateien hierher ziehen. Mehrere auf einmal gehen auch.', 'Hier tippen: Fotos auswählen oder mit der Kamera aufnehmen.')),
    fileInput);

    const examples = data.artworks.filter((a) => a.example);
    const search = h('input', {
      class: 'ed-input', type: 'search', placeholder: 'Suchen nach Titel, Initialen, Jahr …', value: filter.q, 'aria-label': 'Suchen',
      oninput: (e) => { filter.q = e.target.value; drawGrid(); },
    });
    const grid = h('div', { class: 'ed-grid' });
    const count = h('p', { class: 'ed-count' });
    function drawGrid() {
      const list = filtered();
      count.textContent = list.length === data.artworks.length ? plural(list.length, 'Werk', 'Werke') : `${list.length} von ${data.artworks.length} Werken`;
      grid.replaceChildren(...(list.length ? list.map(artCard) : [h('p', { class: 'ed-empty' },
        data.artworks.length ? 'Kein Werk passt zu Suche oder Filter.' : 'Noch keine Werke. Laden Sie oben die ersten Bilder hoch.')]));
    }
    drawGrid();

    const page = h('div', { class: 'ed-page', 'data-keep-scroll': 'works' },
      h('div', { class: 'ed-page-inner' },
        intro(),
        h('div', { class: 'ed-addrow' },
          drop,
          h('div', { class: 'ed-video-col' },
            videoForm ? videoFormEl() : h('button', { class: 'ed-videobtn', onclick: () => { videoForm = true; render(); } },
              h('span', { class: 'ed-drop-icon' }, icon('play', 28)),
              h('span', { class: 'ed-drop-title' }, 'Video hinzufügen'),
              h('span', { class: 'ed-drop-sub' }, 'Mit einem Link zu YouTube')))),
        examples.length > 0 && h('div', { class: 'ed-note' },
          h('span', {}, `Die ${examples.length} Beispielbilder sind nur Platzhalter.`),
          h('button', { class: 'ed-btn', onclick: () => {
            commit(() => { data.artworks = data.artworks.filter((a) => !a.example); });
            editArt = null;
            render();
            toast('Beispielbilder entfernt. Mit „Rückgängig“ kommen sie zurück.');
          } }, 'Alle Beispielbilder entfernen')),
        h('div', { class: 'ed-toolbar' }, h('div', { class: 'ed-toolbar-row' }, search, h('button', { class: 'ed-btn', onclick: () => { showCats = true; editArt = null; render(); } }, 'Kategorien …')), chipsEl()),
        count,
        grid));

    const drawer = editArt && artOf(editArt) ? detailsDrawer(artOf(editArt)) : showCats ? categoriesDrawer() : null;
    stage.replaceChildren(h('div', { class: 'ed-works' + (drawer ? ' with-drawer' : '') }, page, drawer));
  }

  function chipsEl() {
    const base = [['alle', 'Alle'], ['frei', 'Noch nicht aufgehängt'], ['fehlt', 'Angaben fehlen'], ['kind:bild', 'Bilder'], ['kind:video', 'Videos']];
    const groups = [h('div', { class: 'ed-chips' }, base.map(([id, label]) => chip(id, label)))];
    for (const c of data.categories) {
      const values = [...new Set(data.artworks.map((a) => a.tags?.[c.id]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
      if (values.length) groups.push(h('div', { class: 'ed-chips' }, h('span', { class: 'ed-chiplabel' }, c.name), values.map((v) => chip(`tag:${c.id}:${v}`, v))));
    }
    return h('div', { class: 'ed-filters' }, groups);
  }
  function chip(id, label) {
    const on = filter.chip === id;
    return h('button', { class: 'ed-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: () => { filter.chip = on && id !== 'alle' ? 'alle' : id; render(); } }, label);
  }
  function filtered() {
    const q = filter.q.trim().toLowerCase();
    const hungIds = new Set(Object.values(data.hangings));
    const c = filter.chip;
    return data.artworks.filter((a) => {
      if (c === 'frei' && hungIds.has(a.id)) return false;
      if (c === 'fehlt' && !missingInfo(a)) return false;
      if (c.startsWith('kind:') && a.kind !== c.slice(5)) return false;
      if (c.startsWith('tag:')) { const [, cat, ...v] = c.split(':'); if (a.tags?.[cat] !== v.join(':')) return false; }
      if (q && ![a.title, a.initials, a.year, a.medium, a.description, ...Object.values(a.tags || {})].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function artCard(a) {
    const slot = slotOfArt(a.id);
    return h('button', { class: 'ed-art' + (editArt === a.id ? ' on' : ''), onclick: () => { editArt = a.id; showCats = false; videoForm = false; render(); } },
      thumbEl(a),
      h('span', { class: 'ed-art-body' },
        h('span', { class: 'ed-art-title' }, a.title || 'Ohne Titel'),
        h('span', { class: 'ed-art-meta' }, artLine(a) || '–'),
        missingInfo(a)
          ? h('span', { class: 'ed-pill warn' }, 'Angaben fehlen')
          : slot ? h('span', { class: 'ed-pill ok' }, `Hängt: ${roomName(slot.room)}`) : h('span', { class: 'ed-pill' }, 'Nicht aufgehängt')));
  }

  function videoFormEl() {
    const err = h('p', { class: 'ed-warn', hidden: true });
    return h('form', {
      class: 'ed-card ed-videoform', onsubmit: (e) => {
        e.preventDefault();
        const f = e.target.elements;
        const id = youtubeId(f.ytlink.value);
        if (!id) { err.textContent = 'Das ist kein YouTube-Link. Bitte den Link aus der Adresszeile oder von „Teilen“ einfügen.'; err.hidden = false; return; }
        const art = { id: newId(), kind: 'video', youtube: id, title: f.yttitle.value.trim(), initials: '', year: String(new Date().getFullYear()), image: youtubeThumb(id), tags: {} };
        commit(() => data.artworks.unshift(art));
        videoForm = false; editArt = art.id; filter.chip = 'alle';
        render();
        toast(`Video hinzugefügt. Bitte ${innerWidth > 1000 ? 'rechts ' : ''}Initialen und Jahr ergänzen.`);
      },
    },
    h('label', { class: 'ed-label', for: 'ytlink' }, 'Link zum YouTube-Video'),
    h('input', { id: 'ytlink', name: 'ytlink', class: 'ed-input', placeholder: 'https://www.youtube.com/watch?v=…', required: true }),
    h('label', { class: 'ed-label', for: 'yttitle' }, 'Titel'),
    h('input', { id: 'yttitle', name: 'yttitle', class: 'ed-input', placeholder: 'z. B. Trickfilm der 3B' }),
    err,
    h('p', { class: 'ed-small' }, 'Tipp: Das Video bei YouTube als „Nicht gelistet“ hochladen. Dann findet es nur, wer den Link hat.'),
    h('div', { class: 'ed-row' },
      h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Video hinzufügen'),
      h('button', { class: 'ed-btn', type: 'button', onclick: () => { videoForm = false; render(); } }, 'Abbrechen')));
  }

  async function upload(files) {
    files = files.filter((f) => f.type.startsWith('image/') || isHeic(f));
    if (!files.length) { toast('Bitte Bilddateien wählen (JPG, PNG oder iPhone-Fotos).'); return; }
    toast(files.length === 1 ? 'Bild wird geladen …' : `${files.length} Bilder werden geladen …`, 60000);
    const added = [];
    for (const [i, f] of files.entries()) {
      const count = files.length > 1 ? `Bild ${i + 1} von ${files.length}` : 'Bild';
      toast(isHeic(f) ? `${count}: iPhone-Foto wird umgewandelt, das dauert ein paar Sekunden …` : `${count} wird geladen …`, 60000);
      try {
        const { full, thumb } = await prepareImage(f);
        const image = await putImage(full);
        const th = await putImage(thumb);
        // Seitenverhältnis gleich merken (für die Größe an der Wand im Editor)
        const ar = await createImageBitmap(thumb).then((b) => { const r = b.width / b.height; b.close?.(); return r; }).catch(() => 0);
        const title = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
        added.push({ id: newId(), kind: 'bild', title, initials: '', year: String(new Date().getFullYear()), image, thumb: th, tags: {}, ...(ar > 0 ? { ar: Math.round(ar * 10000) / 10000 } : {}) });
      } catch (e) {
        toast(`„${f.name}“: ${e.message}`, 6000);
      }
    }
    if (!added.length) return;
    commit(() => data.artworks.unshift(...added));
    filter.chip = 'alle';
    editArt = added[0].id;
    if (step !== 2) step = 2;
    render();
    toast(added.length === 1 ? `Bild hinzugefügt. Bitte ${innerWidth > 1000 ? 'rechts ' : ''}Titel, Initialen und Jahr prüfen.` : `${added.length} Bilder hinzugefügt. Bitte bei jedem Titel, Initialen und Jahr ergänzen („Angaben fehlen“).`, 6000);
  }

  function detailsDrawer(a) {
    const slot = slotOfArt(a.id);
    let before = null;
    const track = { onfocus: () => { before = snapshot(); }, onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; } };
    const field = (label, key, attrs = {}, tag = 'input') => {
      const id = `f-${key}`;
      return h('div', { class: 'ed-field' },
        h('label', { class: 'ed-label', for: id }, label),
        h(tag, {
          id, class: 'ed-input', value: a[key] || '', ...attrs, ...track,
          oninput: (e) => { a[key] = e.target.value; scheduleSave(); updateCard(); },
          onchange: (e) => {
            if (key === 'initials' && /[a-zäöüß]{2}/i.test(e.target.value)) { a.initials = toInitials(e.target.value); e.target.value = a.initials; scheduleSave(); toast('Auf dem Schild stehen nur Initialen.'); }
            track.onchange();
            updateCard();
          },
        }));
    };
    const tagField = (c) => {
      const id = `t-${c.id}`, listId = `dl-${c.id}`;
      const values = [...new Set(data.artworks.map((x) => x.tags?.[c.id]).filter(Boolean))];
      return h('div', { class: 'ed-field' },
        h('label', { class: 'ed-label', for: id }, c.name),
        h('input', {
          id, class: 'ed-input', value: a.tags?.[c.id] || '', list: listId, ...track,
          oninput: (e) => { a.tags ||= {}; const v = e.target.value.trim(); if (v) a.tags[c.id] = v; else delete a.tags[c.id]; scheduleSave(); },
        }),
        h('datalist', { id: listId }, values.map((v) => h('option', { value: v }))));
    };
    // Vorschau des Schilds, ändert sich beim Tippen mit
    const plaque = h('div', { class: 'ed-plaque', 'aria-label': 'So sieht das Schild aus' });
    function updateCard() {
      plaque.replaceChildren(h('span', { class: 'ed-plaque-title' }, a.title || 'Ohne Titel'), h('span', { class: 'ed-plaque-line' }, artLine(a) || 'Initialen, Jahr'));
      const card = stage.querySelector('.ed-art.on');
      if (card) {
        card.querySelector('.ed-art-title').textContent = a.title || 'Ohne Titel';
        card.querySelector('.ed-art-meta').textContent = artLine(a) || '–';
      }
    }
    updateCard();

    let confirmDel = false;
    const delBox = h('div');
    const renderDel = () => delBox.replaceChildren(confirmDel
      ? h('div', { class: 'ed-confirm' }, h('p', {}, `„${a.title || 'Ohne Titel'}“ endgültig löschen?`),
        h('div', { class: 'ed-row' },
          h('button', { class: 'ed-btn ed-danger-solid', onclick: () => {
            const title = a.title || 'Ohne Titel';
            commit(() => { data.artworks = data.artworks.filter((x) => x.id !== a.id); });
            editArt = null; render(); cleanupLater();
            toast(`„${title}“ gelöscht. Mit „Rückgängig“ kommt es zurück.`);
          } }, 'Ja, löschen'),
          h('button', { class: 'ed-btn', onclick: () => { confirmDel = false; renderDel(); } }, 'Abbrechen')))
      : h('button', { class: 'ed-btn ed-danger', onclick: () => { confirmDel = true; renderDel(); } }, 'Werk löschen'));
    renderDel();

    return h('aside', { class: 'ed-drawer', 'aria-label': 'Angaben zum Werk' },
      h('div', { class: 'ed-drawer-head' },
        h('h2', {}, 'Angaben zum Werk'),
        h('button', { class: 'ed-x', 'aria-label': 'Schließen', onclick: () => { editArt = null; render(); } }, '×')),
      h('div', { class: 'ed-drawer-body' },
        h('div', { class: 'ed-detail-img' }, thumbEl(a, 'ed-detail-thumb')),
        a.example && h('p', { class: 'ed-small' }, 'Beispielbild (Platzhalter)'),
        h('div', { class: 'ed-plaque-wrap' }, h('span', { class: 'ed-small' }, 'Schild im Museum:'), plaque),
        field('Titel', 'title', { maxlength: 80 }),
        h('div', { class: 'ed-two' },
          field('Initialen', 'initials', { placeholder: 'z. B. L. M.', maxlength: 14 }),
          field('Jahr', 'year', { inputmode: 'numeric', maxlength: 4, placeholder: '2026' })),
        data.categories.map(tagField),
        h('div', { class: 'ed-two' },
          field('Technik (optional)', 'medium', { placeholder: 'z. B. Acryl' }),
          field('Größe (optional)', 'size', { placeholder: 'z. B. 50 × 70 cm' })),
        field('Beschreibung (optional)', 'description', { rows: 4 }, 'textarea'),
        h('p', { class: 'ed-small' }, `Art: ${KIND_LABEL[a.kind]} (wird automatisch erkannt)`),
        h('div', { class: 'ed-card ed-where' },
          slot
            ? [h('p', {}, 'Hängt in ', h('b', {}, slotLabel(slot)), spanOf(slot.key) > 1 ? `, groß über ${spanOf(slot.key)} Plätze` : '', '.'),
              h('button', { class: 'ed-btn', onclick: () => { hangRoom = slot.room; pickArt = null; pickSlot = slot.key; goStepKeep(3); } }, 'Im Raum zeigen')]
            : [h('p', {}, 'Hängt noch nicht im Museum.'),
              h('button', { class: 'ed-btn ed-primary', onclick: () => { pickArt = a.id; goStepKeep(3); } }, 'Jetzt aufhängen →')]),
        delBox));
  }
  /** Wechselt den Schritt, behält aber die gerade gewählte Aktion (Werk oder Platz). */
  function goStepKeep(n) {
    const pa = pickArt, ps = pickSlot;
    goStep(n);
    pickArt = pa; pickSlot = ps;
    if (ps) hangRoom = slotOf(ps)?.room || hangRoom;
    needFit = true;
    render();
  }

  let cleanupT = 0;
  function cleanupLater() { clearTimeout(cleanupT); cleanupT = setTimeout(() => cleanupImages(data), 120000); }

  function categoriesDrawer() {
    let before = null;
    return h('aside', { class: 'ed-drawer', 'aria-label': 'Kategorien' },
      h('div', { class: 'ed-drawer-head' },
        h('h2', {}, 'Kategorien'),
        h('button', { class: 'ed-x', 'aria-label': 'Schließen', onclick: () => { showCats = false; render(); } }, '×')),
      h('div', { class: 'ed-drawer-body' },
        h('p', { class: 'ed-help' }, 'Mit Kategorien lässt sich die Sammlung ordnen und filtern, z. B. nach Klasse, Thema oder Schuljahr. Bei jedem Werk trägt man dann einen Wert ein.'),
        h('p', { class: 'ed-small' }, 'Die Art (Bild oder Video) ist immer dabei und wird automatisch erkannt.'),
        data.categories.map((c) => h('div', { class: 'ed-row ed-catrow' },
          h('input', {
            class: 'ed-input', value: c.name, 'aria-label': 'Name der Kategorie', maxlength: 30,
            onfocus: () => { before = snapshot(); },
            oninput: (e) => { c.name = e.target.value; scheduleSave(); },
            onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; render(); },
          }),
          h('button', { class: 'ed-btn ed-danger', onclick: () => {
            commit(() => { data.categories = data.categories.filter((x) => x !== c); for (const a of data.artworks) if (a.tags) delete a.tags[c.id]; });
            toast(`Kategorie „${c.name}“ entfernt.`);
          } }, 'Entfernen'))),
        h('form', {
          class: 'ed-row', onsubmit: (e) => {
            e.preventDefault();
            const name = e.target.elements.cat.value.trim();
            if (!name) return;
            commit(() => data.categories.push({ id: newId(), name }));
            toast(`Kategorie „${name}“ angelegt. Sie erscheint jetzt bei jedem Werk.`);
          },
        }, h('input', { class: 'ed-input', name: 'cat', placeholder: 'z. B. Thema', maxlength: 30, 'aria-label': 'Neue Kategorie' }), h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Anlegen'))));
  }

  // ======================================================================
  // Schritt 3: Aufhängen
  // ======================================================================
  function renderHang() {
    if (!layout.rooms.length) {
      stage.replaceChildren(h('div', { class: 'ed-page' }, h('div', { class: 'ed-page-inner' }, intro(),
        h('p', { class: 'ed-empty' }, 'Es gibt noch keine Räume. ', h('button', { class: 'ed-link', onclick: () => goStep(1) }, 'Zuerst Räume anordnen')))));
      return;
    }
    if (!placedRoom(hangRoom)) hangRoom = layout.rooms[0].id;

    // Links: Werke zum Aufhängen
    const hungIds = new Set(Object.values(data.hangings));
    const listEl = h('div', { class: 'ed-list' });
    // Beim Tippen in die Suche nur die Liste neu füllen: Das Suchfeld bleibt dasselbe, die Handy-Tastatur bleibt offen.
    function fillList() {
      const q = hangFilter.q.trim().toLowerCase();
      const list = data.artworks.filter((a) => (!hangFilter.onlyFree || !hungIds.has(a.id) || a.id === pickArt)
        && (!q || [a.title, a.initials, a.year, ...Object.values(a.tags || {})].join(' ').toLowerCase().includes(q)));
      listEl.replaceChildren(...(list.length ? list.map(listItem) : [h('p', { class: 'ed-empty' },
        !data.artworks.length ? 'Noch keine Werke. ' : q ? 'Kein Werk passt zur Suche.' : 'Alle Werke hängen schon. ',
        !data.artworks.length && h('button', { class: 'ed-link', onclick: () => goStep(2) }, 'Werke hochladen'),
        // Direkt als Knopf, weil der Haken auf dem Handy im kleinen Blatt nicht zu sehen ist
        data.artworks.length > 0 && !q && hangFilter.onlyFree && h('button', { class: 'ed-link', onclick: () => { hangFilter.onlyFree = false; render(); } }, 'Auch aufgehängte Werke zeigen'))]));
    }
    const listItem = (a) => {
      const slot = slotOfArt(a.id);
      return h('button', {
        class: 'ed-listitem' + (pickArt === a.id ? ' on' : ''), draggable: 'true', 'aria-pressed': String(pickArt === a.id),
        onclick: () => {
          if (pickSlot && !taken(pickSlot)) { hangArt(a.id, pickSlot); return; }
          pickArt = pickArt === a.id ? null : a.id; pickSlot = null; render();
        },
        ondragstart: (e) => { e.dataTransfer.setData('text/x-art', a.id); e.dataTransfer.effectAllowed = 'move'; document.body.classList.add('ed-dragging-art'); },
        ondragend: () => document.body.classList.remove('ed-dragging-art'),
      },
      thumbEl(a, 'ed-listthumb'),
      h('span', { class: 'ed-listtext' },
        h('span', { class: 'ed-art-title' }, a.title || 'Ohne Titel'),
        h('span', { class: 'ed-art-meta' }, slot ? `hängt: ${roomName(slot.room)}` : artLine(a) || '–')));
    };
    fillList();
    const side = h('aside', { class: 'ed-side', 'data-keep-scroll': 'hang' },
      sheetHandle('Alle Werke zeigen'),
      intro(),
      h('div', { class: 'ed-howto' },
        h('ol', {},
          h('li', { class: pickArt ? 'done' : 'now' }, `Unten ein Werk ${tm('anklicken', 'antippen')}`),
          h('li', { class: pickArt ? 'now' : '' }, `Im Raum ${isStacked() ? 'oben' : 'rechts'} einen freien Platz (`, h('span', { class: 'ed-freebox' }, '+'), `) ${tm('anklicken', 'antippen')}`))),
      h('input', { class: 'ed-input ed-hangsearch', type: 'search', placeholder: 'Werk suchen …', value: hangFilter.q, 'aria-label': 'Werk suchen', oninput: (e) => { hangFilter.q = e.target.value; fillList(); } }),
      h('label', { class: 'ed-check' }, h('input', { type: 'checkbox', checked: hangFilter.onlyFree, onchange: (e) => { hangFilter.onlyFree = e.target.checked; render(); } }), 'Nur Werke zeigen, die noch nicht hängen'),
      listEl,
    );

    // Rechts: Raumwahl, Plan, Statusleiste
    const roomNav = roomNavigator();
    const plan = planView({ mode: 'hang' });
    const statusBar = hangStatus();
    stage.replaceChildren(h('div', { class: 'ed-split ed-split-hang' + (sheetOpen ? ' sheet-open' : '') }, side, h('div', { class: 'ed-hangmain' }, roomNav, h('div', { class: 'ed-hangplan' }, plan.el, miniMap()), statusBar)));
    plan.draw();
  }

  // Raumwechsel beim Aufhängen: Pfeile, Auswahlliste und ein kleiner Grundriss zum Anklicken
  function showRoom(id) { if (!id || id === hangRoom) return; hangRoom = id; pickSlot = null; needFit = true; render(); }
  function roomStats(id) {
    const slots = layout.slots.filter((s) => s.room === id);
    const used = slots.filter((s) => taken(s.key)).length;
    return { total: slots.length, used, free: slots.length - used };
  }
  function roomNavigator() {
    const rooms = layout.rooms;
    const i = Math.max(0, rooms.findIndex((r) => r.id === hangRoom));
    const r = rooms[i];
    const st = roomStats(r.id);
    const go = (d) => showRoom(rooms[(i + d + rooms.length) % rooms.length].id);
    return h('div', { class: 'ed-roomnav' },
      h('button', { class: 'ed-btn ed-roomnav-arrow', 'aria-label': 'Vorheriger Raum', title: 'Vorheriger Raum', disabled: rooms.length < 2, onclick: () => go(-1) }, icon('chevron-left', 18)),
      h('label', { class: 'ed-roomnav-pick' },
        h('span', { class: 'ed-swatch', style: `background:${hex(WALL_COLORS[r.color])}` }),
        h('select', { class: 'ed-roomnav-select', 'aria-label': 'Raum wählen', onchange: (e) => showRoom(e.target.value) },
          rooms.map((q) => { const s = roomStats(q.id); return h('option', { value: q.id, selected: q.id === r.id }, `${q.name}  ·  ${s.free} frei`); })),
        icon('chevron-down', 14)),
      h('button', { class: 'ed-btn ed-roomnav-arrow', 'aria-label': 'Nächster Raum', title: 'Nächster Raum', disabled: rooms.length < 2, onclick: () => go(1) }, icon('chevron-right', 18)),
      h('span', { class: 'ed-roomnav-meta' }, `Raum ${i + 1} von ${rooms.length} · ${st.used} von ${st.total} Plätzen belegt`));
  }
  function miniMap() {
    const rs = layout.rooms;
    if (rs.length < 2) return null;
    const m = 2;
    const x0 = Math.min(...rs.map((r) => r.x0)) - m, x1 = Math.max(...rs.map((r) => r.x1)) + m;
    const z0 = Math.min(...rs.map((r) => r.z0)) - m, z1 = Math.max(...rs.map((r) => r.z1)) + m;
    const svgEl = sv('svg', { class: 'ed-minimap-svg', viewBox: `${x0} ${z0} ${x1 - x0} ${z1 - z0}`, role: 'group', 'aria-label': 'Grundriss: Raum anklicken, um ihn zu zeigen' });
    for (const r of rs) {
      const st = roomStats(r.id);
      const shape = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2).join(' ') }) : sv('rect', { x: r.x0, y: r.z0, width: r.w, height: r.d });
      shape.setAttribute('class', 'ed-mm-room' + (r.id === hangRoom ? ' on' : '') + (st.total && !st.free ? ' full' : ''));
      shape.style.setProperty('--wall', hex(WALL_COLORS[r.color]));
      const g = sv('g', { class: 'ed-mm-item', tabindex: '0', role: 'button', 'aria-label': `${r.name}, ${st.free} frei` }, shape, sv('title', {}, `${r.name}: ${st.used} von ${st.total} belegt`));
      g.addEventListener('click', () => showRoom(r.id));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showRoom(r.id); } });
      svgEl.append(g);
    }
    return h('div', { class: 'ed-minimap' }, h('div', { class: 'ed-minimap-title' }, 'Alle Räume'), svgEl);
  }

  function hangStatus() {
    const bar = h('div', { class: 'ed-statusbar' });
    if (pickArt && artOf(pickArt)) {
      const a = artOf(pickArt);
      bar.classList.add('active');
      bar.append(thumbEl(a, 'ed-listthumb'),
        h('span', { class: 'ed-statusbar-text' }, h('b', {}, `„${a.title || 'Ohne Titel'}“ ausgewählt. `), tm('Klicken Sie jetzt im Raum auf einen freien Platz.', 'Tippen Sie jetzt im Raum auf einen freien Platz.')),
        h('button', { class: 'ed-btn', onclick: () => { pickArt = null; render(); } }, 'Abbrechen'));
    } else if (pickSlot && slotOf(pickSlot)) {
      const s = slotOf(pickSlot);
      const a = artOf(data.hangings[pickSlot]);
      bar.classList.add('active');
      if (a) {
        bar.append(thumbEl(a, 'ed-listthumb'),
          h('span', { class: 'ed-statusbar-text' }, h('b', {}, `„${a.title || 'Ohne Titel'}“`), ` hängt hier (${slotLabel(s)}).`),
          sizeControl(a, pickSlot, 'ed-size-bar'),
          h('button', { class: 'ed-btn', onclick: () => { editArt = a.id; goStep(2); } }, 'Angaben ändern'),
          h('button', { class: 'ed-btn', onclick: () => { const t = a.title; unhang(a.id); pickSlot = null; render(); toast(`„${t || 'Ohne Titel'}“ abgehängt. Es bleibt in der Sammlung.`); } }, 'Abhängen'),
          h('button', { class: 'ed-x', 'aria-label': 'Auswahl aufheben', onclick: () => { pickSlot = null; render(); } }, '×'));
      } else {
        bar.append(h('span', { class: 'ed-statusbar-text' }, h('b', {}, `Freier Platz: ${slotLabel(s)}. `), `${tm('Klicken', 'Tippen')} Sie ${isStacked() ? 'unten' : 'links'} auf das Werk, das hier hängen soll.`),
          h('button', { class: 'ed-btn', onclick: () => { pickSlot = null; render(); } }, 'Abbrechen'));
      }
    } else {
      const r = placedRoom(hangRoom);
      const slots = layout.slots.filter((s) => s.room === hangRoom);
      const used = slots.filter((s) => taken(s.key)).length;
      bar.append(h('span', { class: 'ed-statusbar-text' }, h('b', {}, r?.name), ` · ${used} von ${slots.length} Plätzen belegt. ${isStacked() ? 'Unten ein Werk antippen, dann oben einen freien Platz.' : isShort() ? `Links ein Werk ${tm('anklicken', 'antippen')}, dann einen freien Platz.` : tm('Bilder ziehen oder anklicken; ein Platz mit Bild zeigt beim Anklicken, was dort hängt.', 'Erst ein Werk antippen, dann einen freien Platz. Ein Platz mit Bild zeigt beim Antippen, was dort hängt.')}`));
    }
    return bar;
  }

  function hangArt(artId, slotKey) {
    slotKey = anchorAt(slotKey) || slotKey;
    const art = artOf(artId);
    const slot = slotOf(slotKey);
    if (!art || !slot) return;
    const prev = data.hangings[slotKey];
    commit(() => {
      for (const [k, id] of Object.entries(data.hangings)) if (id === artId) { delete data.hangings[k]; if (k !== slotKey) delete data.spans?.[k]; }
      if (prev !== artId) delete data.spans?.[slotKey];
      data.hangings[slotKey] = artId;
    });
    pickArt = null; pickSlot = null;
    flash = slotKey;
    render();
    const replaced = prev && prev !== artId ? artOf(prev) : null;
    toast(`✓ „${art.title || 'Ohne Titel'}“ hängt jetzt: ${slotLabel(slot)}.` + (replaced ? ` „${replaced.title}“ ist zurück in der Sammlung.` : ''));
  }
  function unhang(artId) {
    commit(() => { for (const [k, id] of Object.entries(data.hangings)) if (id === artId) { delete data.hangings[k]; delete data.spans?.[k]; } });
  }
  let flash = null;

  // ======================================================================
  // Schritt 4: Ansehen
  // ======================================================================
  function renderView() {
    const hungIds = new Set(Object.values(data.hangings));
    const noDoor = data.rooms.length > 1 ? layout.rooms.filter((r) => !r.doors.length) : [];
    const missing = data.artworks.filter(missingInfo);
    const unhung = data.artworks.filter((a) => !hungIds.has(a.id));
    const todos = [
      ...noDoor.map((r) => ({ text: `„${r.name}“ hat keine Tür. Besucher kommen nicht hinein.`, go: () => { selRoom = r.id; goStep(1); }, label: 'Zu den Räumen' })),
      missing.length && { text: `${plural(missing.length, 'Werk hat', 'Werke haben')} noch keinen Titel, keine Initialen oder kein Jahr.`, go: () => { filter.chip = 'fehlt'; goStep(2); }, label: 'Ergänzen' },
      unhung.length && { text: `${plural(unhung.length, 'Werk hängt', 'Werke hängen')} noch nicht im Museum.`, go: () => { hangFilter.onlyFree = true; goStep(3); }, label: 'Aufhängen' },
    ].filter(Boolean);
    const startSel = h('select', { class: 'ed-input', id: 'tourStart', 'aria-label': 'Startraum' },
      layout.rooms.map((r) => h('option', { value: r.id }, r.name)));
    const start = layout.rooms.find((r) => r.type === 'eingang') || layout.rooms[0];
    if (start) startSel.value = start.id;

    stage.replaceChildren(h('div', { class: 'ed-page' }, h('div', { class: 'ed-page-inner ed-narrow' },
      intro(),
      h('div', { class: 'ed-summary' },
        h('div', {}, h('span', { class: 'ed-big' }, data.rooms.length), h('span', {}, data.rooms.length === 1 ? 'Raum' : 'Räume')),
        h('div', {}, h('span', { class: 'ed-big' }, data.artworks.length), h('span', {}, data.artworks.length === 1 ? 'Werk' : 'Werke')),
        h('div', {}, h('span', { class: 'ed-big' }, hungIds.size), h('span', {}, 'hängen'))),
      h('div', { class: 'ed-card ed-tourcard' },
        h('label', { class: 'ed-label', for: 'tourStart' }, 'Rundgang beginnt in'),
        h('div', { class: 'ed-row' }, startSel,
          h('button', { class: 'ed-btn ed-primary ed-btn-big', disabled: !layout.rooms.length, onclick: () => openTour(startSel.value) }, '▶ Rundgang starten')),
        h('p', { class: 'ed-small' }, tm('Im Rundgang: mit der Maus ziehen zum Umsehen, W A S D oder Boden anklicken zum Gehen, Bild anklicken zum Vergrößern. Oben links geht es zurück zum Editor.',
          'Im Rundgang: mit dem Finger wischen zum Umsehen, auf den Boden tippen zum Gehen, Bild antippen zum Vergrößern. Oben links geht es zurück zum Editor.'))),
      h('h2', { class: 'ed-h' }, todos.length ? 'Noch zu erledigen' : 'Alles erledigt'),
      todos.length
        ? h('ul', { class: 'ed-todos' }, todos.map((t) => h('li', {}, h('span', {}, t.text), h('button', { class: 'ed-btn', onclick: t.go }, t.label + ' →'))))
        : h('p', { class: 'ed-help' }, 'Alle Räume haben Türen und alle Werke hängen mit vollständigen Angaben.'))));
  }

  let tour = null;
  async function openTour(startRoom) {
    if (!data.rooms.length) { toast('Erst einen Raum hinzufügen.'); return; }
    const { startMuseum } = await import('../viewer.js');
    const box = h('div', { id: 'app', class: 'ed-tour' });
    document.body.append(box);
    const close = () => { tour?.stop(); box.remove(); tour = null; };
    tour = startMuseum(box, structuredClone(data), { startRoom, onExit: close });
  }

  // ======================================================================
  // Grundriss (Schritt 1: ganzes Museum, Schritt 3: ein Raum groß)
  // ======================================================================
  let view = null;
  let fitted = false;
  let hintSeen = false;      // Handy: Hinweis im Plan verschwindet, sobald man einen Raum angefasst hat        // Ansicht zeigt noch genau den eingepassten Ausschnitt (nicht gezoomt/verschoben)
  let planRef = null;
  let drag = null;

  function planView({ mode }) {
    const svg = sv('svg', { class: 'ed-plan', 'aria-label': mode === 'rooms' ? 'Grundriss des Museums von oben' : 'Raum von oben mit Plätzen an den Wänden' });
    const zoom = h('div', { class: 'ed-zoom', role: 'group', 'aria-label': 'Ansicht' },
      h('button', { 'aria-label': 'Weiter weg', title: 'Weiter weg', onclick: () => zoomBy(1.35) }, '−'),
      h('button', { 'aria-label': 'Näher heran', title: 'Näher heran', onclick: () => zoomBy(1 / 1.35) }, '+'),
      // Auf dem Handy steht hier nur das Symbol (Text per CSS ausgeblendet, bleibt als Name für Screenreader)
      h('button', { class: 'ed-zoom-fit', title: mode === 'rooms' ? 'Alles zeigen' : 'Ganzer Raum', onclick: () => { fit(); draw(); } }, h('span', { class: 'ed-zoom-icon' }, icon('fit', 18)), h('span', { class: 'ed-zoom-label' }, mode === 'rooms' ? 'Alles zeigen' : 'Ganzer Raum')));
    const hint = mode === 'rooms' && !(isStacked() && hintSeen) && h('div', { class: 'ed-planhint' }, data.rooms.length
      ? tm('Raum anklicken = auswählen · Raum ziehen = verschieben · Mausrad = zoomen', 'Antippen = auswählen · Ziehen = verschieben · Zwei Finger = zoomen')
      : `Fangen Sie ${isStacked() ? 'unten' : 'links'} mit einer Eingangshalle an.`);
    const el = h('section', { class: 'ed-planwrap' + (mode === 'hang' ? ' hang' : '') }, svg, zoom, hint);

    function fit() {
      const rs = mode === 'hang' ? [placedRoom(hangRoom)].filter(Boolean) : layout.rooms;
      if (!rs.length) { view = { x: -20, y: -15, w: 40, h: 30 }; return; }
      const m = mode === 'hang' ? 1.6 : 4;
      const x0 = Math.min(...rs.map((r) => r.x0)) - m, x1 = Math.max(...rs.map((r) => r.x1)) + m;
      const z0 = Math.min(...rs.map((r) => r.z0)) - m, z1 = Math.max(...rs.map((r) => r.z1)) + m;
      view = { x: x0, y: z0, w: x1 - x0, h: z1 - z0 };
      fitted = true;
      // Beim Aufhängen liegt der kleine Grundriss über dem Plan: den Raum daneben zeigen
      const rect = svg.getBoundingClientRect();
      const mini = mode === 'hang' && el.parentElement?.querySelector('.ed-minimap');
      let padL = 0, padB = 0, padT = 0;
      if (mini && mini.offsetWidth && rect.width && rect.height) {
        // breit: Grundriss oben links, Raum rechts daneben; schmal: Grundriss unten, Raum darüber
        const below = mini.offsetTop > rect.height / 3;
        padL = below ? 0 : mini.offsetWidth + 24; padB = below ? mini.offsetHeight + 24 : 0;
      }
      // Schmaler Plan (Handy, Tablet hochkant): Zoom-Knöpfe und Hinweis nicht über die Räume legen
      let padR = 0;
      if (rect.width && rect.width < 700) {
        // Knöpfe untereinander (Handy): rechts Platz lassen, sonst oben
        if (zoom.offsetHeight > zoom.offsetWidth) padR = rect.width - zoom.offsetLeft;
        else padT = zoom.offsetTop + zoom.offsetHeight;
        if (hint && hint.offsetWidth) padB = Math.max(padB, rect.height - hint.offsetTop);
      }
      if ((padL || padB || padT || padR) && rect.width && rect.height) {
        const W = rect.width - padL - padR, H = rect.height - padB - padT;
        if (W > 200 && H > 120) {
          let w = view.w, hh = view.h;
          if (w / hh > W / H) hh = w / (W / H); else w = hh * (W / H);
          const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
          const ex = w * padL / W, er = w * padR / W, eb = hh * padB / H, et = hh * padT / H;
          view = { x: cx - w / 2 - ex, y: cy - hh / 2 - et, w: w + ex + er, h: hh + eb + et };
        }
      }
    }
    function setViewBox() {
      const r = svg.getBoundingClientRect();
      const aspect = (r.width || 1) / (r.height || 1);
      const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
      let w = view.w, hh = view.h;
      if (w / hh > aspect) hh = w / aspect; else w = hh * aspect;
      view = { x: cx - w / 2, y: cy - hh / 2, w, h: hh };
      svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    }
    function zoomBy(k, cx = view.x + view.w / 2, cy = view.y + view.h / 2) {
      const w = Math.min(400, Math.max(5, view.w * k));
      const kk = w / view.w;
      fitted = false;
      view = { x: cx - (cx - view.x) * kk, y: cy - (cy - view.y) * kk, w, h: view.h * kk };
      draw();
    }
    function reveal(r) {
      if (!r || !view) return;
      const inView = r.x0 > view.x && r.x1 < view.x + view.w && r.z0 > view.y && r.z1 < view.y + view.h;
      if (!inView || fitted) needFit = true;
    }
    function toWorld(e) {
      const p = svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      return { x: q.x, z: q.y };
    }

    function draw() {
      if (needFit || !view) { fit(); needFit = false; }
      setViewBox();
      const g = { rooms: sv('g'), doors: sv('g'), labels: sv('g', { class: 'ed-labels' }), slots: sv('g') };
      const bad = new Set(layout.overlaps.flat());
      for (const r of layout.rooms) {
        const dim = mode === 'hang' && r.id !== hangRoom;
        const outer = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2 + WALL / 2).join(' ') }) : sv('rect', { x: r.x0 - WALL / 2, y: r.z0 - WALL / 2, width: r.w + WALL, height: r.d + WALL });
        outer.setAttribute('fill', hex(WALL_COLORS[r.color]));
        outer.setAttribute('class', 'ed-wall');
        const floor = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2).join(' ') }) : sv('rect', { x: r.x0, y: r.z0, width: r.w, height: r.d });
        const sel = mode === 'rooms' && r.id === selRoom;
        floor.setAttribute('class', 'ed-floor' + (sel ? ' sel' : '') + (bad.has(r.id) ? ' bad' : '') + (mode === 'rooms' && data.rooms.length > 1 && !r.doors.length ? ' nodoor' : ''));
        g.rooms.append(sv('g', {
          class: 'ed-room' + (dim ? ' dim' : '') + (mode === 'rooms' ? ' movable' : ''), 'data-room': r.id,
        }, outer, floor, sv('title', {}, mode === 'rooms' ? `${r.name}: anklicken = auswählen, ziehen = verschieben` : dim ? `Zu „${r.name}“ wechseln` : r.name)));
        if (mode === 'rooms' || dim) {
          const fs = Math.max(0.6, Math.min(1.2, Math.min(r.w, r.d) / 6.5));
          g.labels.append(sv('text', { x: r.x, y: r.z + fs * 0.35, 'font-size': fs, class: 'ed-rname' + (dim ? ' dim' : '') }, r.name));
          if (mode === 'rooms') g.labels.append(sv('text', { x: r.x, y: r.z + fs * 1.25, 'font-size': fs * 0.55, class: 'ed-rsize' }, `${r.w} × ${r.d} m`));
        }
      }
      for (const dr of layout.doors) {
        const ns = dr.wallA === 'N' || dr.wallA === 'S';
        const wa = { N: dr.a.z0, S: dr.a.z1, W: dr.a.x0, O: dr.a.x1 }[dr.wallA];
        const dir = dr.wallA === 'S' || dr.wallA === 'O' ? 1 : -1;
        const lo = Math.min(wa, wa + dir * WALL) - 0.05, len = WALL + 0.1;
        g.doors.append(ns
          ? sv('rect', { x: dr.at - DOOR_W / 2, y: lo, width: DOOR_W, height: len, class: 'ed-door' })
          : sv('rect', { x: lo, y: dr.at - DOOR_W / 2, width: len, height: DOOR_W, class: 'ed-door' }));
      }
      if (mode === 'hang') {
        const r = placedRoom(hangRoom);
        // Türen in die Nachbarräume beschriften
        for (const d of r.doors) {
          const ns = d.wall === 'N' || d.wall === 'S';
          const wa = { N: r.z0, S: r.z1, W: r.x0, O: r.x1 }[d.wall];
          const dir = d.wall === 'S' || d.wall === 'O' ? 1 : -1;
          const x = ns ? d.at : wa - dir * 0.7, z = ns ? wa - dir * 0.7 : d.at;
          g.labels.append(sv('text', { x, y: z + 0.12, 'font-size': 0.36, class: 'ed-doorlabel' }, `Tür → ${d.other.name}`));
        }
        g.labels.append(sv('text', { x: r.x, y: r.z + 0.4, 'font-size': Math.min(1.3, r.w / 9), class: 'ed-rname ed-rname-big' }, r.name));
        // Plätze, die ein großes Bild mitbelegt, zeigt der Plan nicht einzeln: Das Bild steht mittig darüber.
        for (const s of layout.slots.filter((q) => q.room === hangRoom)) if (anchorAt(s.key) === s.key || !taken(s.key)) g.slots.append(slotEl(s));
      }
      svg.replaceChildren(g.rooms, g.doors, g.labels, g.slots);
      if (flash) setTimeout(() => { flash = null; }, 1200);
    }

    function slotEl(s0) {
      const art = artOf(data.hangings[s0.key]);
      const span = art ? spanOf(s0.key) : 1;
      const s = span > 1 ? spanSlot(layout.slots, s0.key, span) : s0;
      const tx = -s.nz, tz = s.nx;
      // Leerer Platz: größtmögliche Breite; hängt ein Werk: seine echte Breite (große Bilder über mehrere Plätze)
      const known = art && (art.ar > 0 || aspects.has(art.id));
      const ar = art && aspectOf(art);
      if (art && !known) measureAspect(art).then(() => { if (step === 3) planRef?.draw(); });
      const full = art && ar ? wallSize(ar, s).w : s.maxW;
      const half = (span > 1 ? full : Math.min(full, 2.4)) / 2;
      const lx = s.x + s.nx * 0.12, lz = s.z + s.nz * 0.12;
      const T = 0.95, off = 0.22 + T / 2;
      const cx = s.x + s.nx * off, cz = s.z + s.nz * off;
      // Großes Bild: Kachel entlang der Wand breiter, damit man es auf einen Blick erkennt
      const TW = span > 1 ? Math.min(2 * half, T * (1 + 0.9 * (span - 1))) : T;
      const along = Math.abs(tx) > Math.abs(tz);
      const tw = along ? TW : T, th = along ? T : TW;
      const sel = s0.key === pickSlot;
      const cls = 'ed-slot' + (art ? ' full' : ' empty') + (span > 1 ? ' big' : '') + (sel ? ' sel' : '') + (pickArt && !art ? ' target' : '') + (flash === s0.key ? ' flash' : '');
      const g = sv('g', { class: cls, 'data-slot': s0.key, tabindex: '0', role: 'button', 'aria-label': art ? `${slotLabel(s0)}: ${art.title || 'Ohne Titel'}${span > 1 ? `, über ${span} Plätze` : ''}` : `${slotLabel(s0)}: frei` },
        sv('line', { x1: lx - tx * half, y1: lz - tz * half, x2: lx + tx * half, y2: lz + tz * half, class: 'ed-slotline' }),
        sv('rect', { x: cx - tw / 2, y: cz - th / 2, width: tw, height: th, rx: 0.1, class: 'ed-tile' }),
        sv('title', {}, art ? `${art.title || 'Ohne Titel'} (${artLine(art)}): anklicken für Abhängen oder Ändern` : 'Freier Platz: anklicken oder ein Werk hierher ziehen'));
      if (art) {
        const url = thumbUrl(art);
        if (url) g.append(sv('image', { href: url, x: cx - tw / 2 + 0.07, y: cz - th / 2 + 0.07, width: tw - 0.14, height: th - 0.14, preserveAspectRatio: 'xMidYMid slice' }));
        if (art.kind === 'video') g.append(sv('text', { x: cx, y: cz + 0.16, class: 'ed-slotplay', 'font-size': 0.45 }, '▶'));
      } else {
        g.append(sv('text', { x: cx, y: cz + T * 0.2, class: 'ed-plus', 'font-size': T * 0.6 }, '+'));
      }
      return g;
    }

    // ---------- Maus und Finger (Pointer Events) ----------
    // Ein Finger/Maus: Raum ziehen oder Plan verschieben, kurz tippen = auswählen.
    // Zwei Finger: Plan zoomen und verschieben (wie bei Karten auf dem Handy).
    const pts = new Map();     // aktive Zeiger: pointerId -> { x, y }
    let pinch = null;
    const svgRect = () => svg.getBoundingClientRect();
    function startPinch() {
      const [a, b] = [...pts.values()];
      const r = svgRect();
      pinch = { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, dist: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), view: { ...view }, r };
    }
    function movePinch() {
      const [a, b] = [...pts.values()];
      const { r, view: v0 } = pinch;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const dist = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const w = Math.min(400, Math.max(5, v0.w * pinch.dist / dist));
      const k = w / v0.w;
      // Der Weltpunkt unter der Fingermitte bleibt unter der Fingermitte
      const wx = v0.x + (pinch.mx - r.left) / r.width * v0.w, wy = v0.y + (pinch.my - r.top) / r.height * v0.h;
      fitted = false;
      view = { x: wx - (mx - r.left) / r.width * w, y: wy - (my - r.top) / r.height * v0.h * k, w, h: v0.h * k };
      svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    }
    /** Raum, der gerade gezogen wird, an seinen Ausgangsplatz zurückstellen (z. B. wenn ein zweiter Finger dazukommt). */
    function cancelRoomDrag() {
      if (drag?.kind !== 'room' || !drag.moved) return;
      const r = roomOf(drag.id);
      if (r) { r.x = drag.ox; r.z = drag.oz; layout = planLayout(data.rooms); draw(); }
    }

    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { svg.setPointerCapture(e.pointerId); } catch { /* egal */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        // Zweiter Finger: jetzt wird gezoomt, nicht gezogen
        cancelRoomDrag();
        drag = null;
        svg.classList.remove('panning', 'moving');
        if (pts.size === 2) startPinch();
        return;
      }
      const slotNode = e.target.closest('[data-slot]');
      const roomNode = e.target.closest('[data-room]');
      const touch = e.pointerType !== 'mouse';
      if (roomNode && mode === 'rooms') {
        const r = roomOf(roomNode.dataset.room);
        drag = { kind: 'room', id: r.id, start: toWorld(e), ox: r.x, oz: r.z, sx: e.clientX, sy: e.clientY, moved: false, before: snapshot(), slop: touch ? 8 : 4 };
      } else {
        // Auch auf einem Platz darf man den Plan verschieben; ohne Bewegung zählt es als Antippen des Platzes
        drag = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, view: { ...view }, moved: false, room: roomNode?.dataset.room, slot: slotNode?.dataset.slot, touch, slop: touch ? 8 : 4 };
      }
    });
    let raf = false;
    svg.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch) { if (pts.size >= 2) movePinch(); return; }
      if (!drag) return;
      if (drag.kind === 'pan') {
        const k = view.w / svgRect().width;
        const dx = e.clientX - drag.start.x, dy = e.clientY - drag.start.y;
        if (Math.abs(dx) + Math.abs(dy) > drag.slop) drag.moved = true;
        if (!drag.moved) return;
        fitted = false;
        view = { ...view, x: drag.view.x - dx * k, y: drag.view.y - dy * k };
        svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
        svg.classList.add('panning');
        return;
      }
      if (drag.kind !== 'room') return;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < drag.slop) return;
      drag.moved = true;
      svg.classList.add('moving');
      const p = toWorld(e);
      const r = roomOf(drag.id);
      const pr = placedRoom(drag.id);
      Object.assign(r, snapPos({ x: drag.ox + p.x - drag.start.x, z: drag.oz + p.z - drag.start.z, w: pr.w, d: pr.d }));
      selRoom = drag.id;
      if (!raf) { raf = true; requestAnimationFrame(() => { raf = false; layout = planLayout(data.rooms); draw(); }); }
    });
    /** Nächster Platz im gezeigten Raum, wenn der Finger knapp daneben tippt (Plätze sind auf dem Handy klein). */
    function nearSlot(e, maxPx) {
      const r = svgRect();
      let best = null, bd = maxPx;
      for (const s of layout.slots.filter((q) => q.room === hangRoom)) {
        const off = 0.22 + 0.95 / 2;
        const sx = r.left + (s.x + s.nx * off - view.x) / view.w * r.width;
        const sy = r.top + (s.z + s.nz * off - view.y) / view.h * r.height;
        const d = Math.hypot(sx - e.clientX, sy - e.clientY);
        if (d < bd) { bd = d; best = s.key; }
      }
      return best;
    }
    function end(e) {
      const wasPinch = !!pinch;
      pts.delete(e.pointerId);
      if (pinch) {
        if (pts.size < 2) {
          pinch = null;
          // Mit dem übrigen Finger einfach weiter verschieben (zählt nicht als Antippen)
          const [rest] = [...pts.values()];
          drag = rest ? { kind: 'pan', start: { ...rest }, view: { ...view }, moved: true, slop: 8 } : null;
        } else startPinch();
        return;
      }
      const d = drag;
      drag = null;
      svg.classList.remove('panning', 'moving');
      if (!d || wasPinch) return;
      const click = e.type === 'pointerup';
      if (d.kind === 'pan') {
        if (d.moved || !click) return;
        if (d.slot) { slotClick(d.slot); return; }
        if (mode === 'hang' && d.room && d.room !== hangRoom) { hangRoom = d.room; pickSlot = null; needFit = true; render(); return; }
        if (mode === 'hang' && d.touch) { const k = nearSlot(e, 30); if (k) { slotClick(k); return; } }
        if (mode === 'rooms' && selRoom) { selRoom = null; confirmRemove = false; render(); }
        return;
      }
      // Raum
      if (!click) { cancelRoomDrag(); return; }
      hintSeen = true;
      if (!d.moved) { selRoom = d.id; confirmRemove = false; render(); return; }
      layout = planLayout(data.rooms);
      const r = roomOf(d.id);
      if (layout.overlaps.some((p) => p.includes(d.id))) {
        r.x = d.ox; r.z = d.oz; layout = planLayout(data.rooms);
        render();
        toast('Räume dürfen sich nicht überlappen. Der Raum steht wieder an seinem alten Platz.');
        return;
      }
      if (r.x === d.ox && r.z === d.oz) { render(); return; }
      pushUndo(d.before);
      refresh();
      const pr = placedRoom(d.id);
      toast(pr.doors.length ? `„${pr.name}“ verschoben. Türen zu: ${pr.doors.map((x) => x.other.name).join(', ')}.` : `„${pr.name}“ verschoben. Er hat jetzt keine Tür.`, 4000);
    }
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    // Safari: eigene Gesten (Seitenzoom) auf dem Plan unterdrücken
    for (const t of ['gesturestart', 'gesturechange']) svg.addEventListener(t, (e) => e.preventDefault());
    // Größe des Plans ändert sich (Drehen, Blatt groß/klein, Tastatur): Ansicht anpassen, ohne alles neu aufzubauen
    if (typeof ResizeObserver === 'function') {
      let last = '';
      const ro = new ResizeObserver(() => {
        if (!svg.isConnected) { ro.disconnect(); return; }
        const r = svgRect();
        const key = `${Math.round(r.width)}x${Math.round(r.height)}`;
        if (key === last || !r.width || !r.height) return;
        const first = !last;
        last = key;
        if (first || drag || pinch) return;
        if (fitted) needFit = true;
        draw();
      });
      ro.observe(svg);
    }
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = toWorld(e);
      zoomBy(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), p.x, p.z);
    }, { passive: false });
    svg.addEventListener('keydown', (e) => {
      const node = e.target.closest?.('[data-slot]');
      if (node && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); slotClick(node.dataset.slot); }
    });
    // Werk aus der Liste auf einen Platz ziehen
    svg.addEventListener('dragover', (e) => {
      const node = e.target.closest?.('[data-slot]');
      if (node && e.dataTransfer.types.includes('text/x-art')) {
        e.preventDefault();
        svg.querySelectorAll('.ed-slot.over').forEach((n) => n !== node && n.classList.remove('over'));
        node.classList.add('over');
      }
    });
    svg.addEventListener('dragleave', (e) => e.target.closest?.('[data-slot]')?.classList.remove('over'));
    svg.addEventListener('drop', (e) => {
      const node = e.target.closest?.('[data-slot]');
      const id = e.dataTransfer.getData('text/x-art');
      if (!node || !id) return;
      e.preventDefault();
      document.body.classList.remove('ed-dragging-art');
      hangArt(id, node.dataset.slot);
    });

    planRef = { draw, reveal };
    return { el, draw };
  }

  function slotClick(key) {
    key = anchorAt(key) || key;
    if (pickArt) { hangArt(pickArt, key); return; }
    pickSlot = pickSlot === key ? null : key;
    render();
  }

  // ---------- Tastatur, Fenster ----------
  addEventListener('keydown', (e) => {
    if (tour || welcomeOpen || modalOpen) return;
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'Escape') { pickArt = null; pickSlot = null; editArt = null; showCats = false; render(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });
  // Beim Drehen oder Ändern der Fenstergröße passt sich der Plan selbst an (ResizeObserver im Plan).
  // Neu aufbauen nur, wenn sich die Anordnung ändert (Texte „links/unten“), und nie während man tippt:
  // Auf dem Handy löst schon die Bildschirmtastatur ein „resize“ aus.
  let layoutKey = `${isStacked()}|${isShort()}|${isTouch()}`;
  addEventListener('resize', () => {
    const k = `${isStacked()}|${isShort()}|${isTouch()}`;
    if (k === layoutKey || tour) return;
    if (document.activeElement?.closest?.('input, textarea, select')) return;
    layoutKey = k;
    needFit = true;
    render();
  });

  // ======================================================================
  // Dialoge (Meine Museen, Neues Museum, Vorlagen)
  // ======================================================================
  let modalOpen = 0;
  /**
   * Öffnet einen Dialog im Stil der Begrüßung. Auf dem Handy kommt er als Blatt von unten.
   * Esc, das × und ein Klick daneben schließen ihn; die Tab-Taste bleibt im Dialog.
   */
  function openModal({ label, cls = '' }) {
    const prev = document.activeElement;
    modalOpen++;
    const card = h('div', { class: `ed-modal-card ed-dlg ${cls}`, tabindex: '-1' });
    const dlg = h('div', { class: 'ed-modal ed-modal-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, card);
    // Trennlinie unter dem Kopf, sobald der Inhalt darunter weggescrollt ist
    card.addEventListener('scroll', (e) => {
      if (e.target.classList?.contains('ed-dlg-body')) card.classList.toggle('scrolled', e.target.scrollTop > 2);
    }, true);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true; modalOpen--; dlg.remove();
      document.removeEventListener('keydown', onKey, true);
      if (prev?.isConnected) prev.focus?.();
    };
    // Auf dem ganzen Dokument hören: Nach dem Neuzeichnen des Inhalts kann der Fokus kurz auf <body> liegen
    function onKey(e) {
      if (!dlg.isConnected || dlg !== [...document.querySelectorAll('.ed-modal')].pop()) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = [...card.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
      else if (e.shiftKey && i === 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
    document.addEventListener('keydown', onKey, true);
    // Fokus nach dem Neuzeichnen im Dialog halten
    new MutationObserver(() => { if (!card.contains(document.activeElement)) card.focus({ preventScroll: true }); }).observe(card, { childList: true });
    // Nur schließen, wenn der Klick auch auf dem Hintergrund begonnen hat (nicht beim Markieren von Text)
    let downOut = false;
    dlg.addEventListener('pointerdown', (e) => { downOut = e.target === dlg; });
    dlg.addEventListener('click', (e) => { if (downOut && e.target === dlg) close(); downOut = false; });
    document.body.append(dlg);
    return { dlg, card, close };
  }
  /** Kopf eines Dialogs: kleine Überschrift, Titel, Schließen-Knopf. */
  const dlgHead = (eyebrow, title, close, back) => h('div', { class: 'ed-dlg-head' },
    back && h('button', { class: 'ed-tool ed-dlg-back', 'aria-label': 'Zurück', title: 'Zurück', onclick: back }, icon('chevron-left', 20)),
    h('div', { class: 'ed-dlg-titles' }, h('span', { class: 'ed-eyebrow' }, eyebrow), h('h2', {}, title)),
    h('button', { class: 'ed-x', 'aria-label': 'Schließen', onclick: close }, '×'));

  const statusPill = (pub, cls = '') => h('span', { class: `ed-pill ${pub ? 'ok' : 'draft'} ${cls}` }, pub ? 'Veröffentlicht' : 'Entwurf');
  function renderMuseumBtn() {
    museumBtn.replaceChildren(
      h('span', { class: 'ed-museum-name' }, h('span', { class: 'ed-museum-text' }, data.name || 'Museum'), icon('chevron-down', 14)),
      statusPill(data.published, 'ed-museum-status'));
    museumBtn.title = `${data.name}: ${data.published ? 'Besucher können es sehen' : 'Entwurf, nur Sie sehen es'}. Hier Museum wechseln, umbenennen oder veröffentlichen.`;
    museumBtn.setAttribute('aria-label', `Museum „${data.name}“, ${data.published ? 'veröffentlicht' : 'Entwurf'}. Meine Museen öffnen`);
  }

  /** Ändert die Sammlung aller Museen (vorher wird das aktuelle Museum gespeichert). */
  function withLib(fn) {
    saveNow();
    const lib = loadLibrary();
    const res = fn(lib);
    showSaved(saveLibrary(lib));
    return res;
  }
  /** Wie viele Werke in einem Museum hängen (nur Werke, die es noch gibt). */
  function hungCount(m) {
    const ids = new Set(data.artworks.map((a) => a.id));
    return Object.values(m.hangings || {}).filter((id) => ids.has(id)).length;
  }
  const museumMeta = (m) => `${plural(m.rooms.length, 'Raum', 'Räume')} · ${plural(hungCount(m), 'Werk hängt', 'Werke hängen')}`;

  /** Wechselt in ein anderes Museum: speichern, laden, Rückgängig und Auswahl leeren, Schritt 1. */
  function switchMuseum(id) {
    withLib((lib) => { lib.current = id; data = museumData(lib, id); });
    undoStack.length = 0; undoBtn.disabled = true;
    selRoom = null; confirmRemove = false; hangRoom = null; pickArt = null; pickSlot = null;
    editArt = null; showCats = false; videoForm = false; sheetOpen = false;
    layout = planLayout(data.rooms);
    reconcile();
    needFit = true;
    goStep(1);
  }

  // ---------- Meine Museen ----------
  function showMuseums() {
    const { card, close } = openModal({ label: 'Meine Museen', cls: 'ed-dlg-museums' });
    let renaming = null, confirmDel = null, confirmOff = null;

    function draw() {
      const lib = withLibRead();
      card.replaceChildren(
        dlgHead('Alle Ihre Museen', 'Meine Museen', close),
        h('div', { class: 'ed-dlg-body' },
          h('div', { class: 'ed-legend' },
            h('p', {}, statusPill(true), h('span', {}, 'Besucher können es auf der Startseite auswählen.')),
            h('p', {}, statusPill(false), h('span', {}, 'Nur Sie sehen es.'))),
          h('ul', { class: 'ed-museums' }, lib.museums.map((m) => museumRow(lib, m))),
          h('p', { class: 'ed-small' }, 'Die Werke-Sammlung teilen sich alle Museen. Änderungen an einem veröffentlichten Museum sehen Besucher sofort.')),
        h('div', { class: 'ed-dlg-foot' },
          h('button', { class: 'ed-btn ed-primary', onclick: () => { close(); showNewMuseum(true); } }, icon('plus', 16), 'Neues Museum')));
      // Rückfrage (Löschen, Zurückziehen) muss sichtbar sein, auch wenn sie unten in der Liste steht
      card.querySelector('.ed-mus .ed-confirm')?.scrollIntoView({ block: 'nearest' });
    }
    /** Liest die Sammlung, ohne etwas zu ändern (das aktuelle Museum aber vorher speichern). */
    function withLibRead() { saveNow(); return loadLibrary(); }

    function museumRow(lib, m) {
      const cur = m.id === data.id;
      const only = lib.museums.length <= 1;
      const lastPublished = m.published && publishedMuseums(lib).length === 1;
      const setPublished = (on) => {
        withLib((l) => { museumOf(l, m.id).published = on; });
        if (cur) data.published = on;
        confirmOff = null;
        renderMuseumBtn(); draw();
        toast(on ? `„${m.name}“ ist veröffentlicht. Besucher können es jetzt auf der Startseite auswählen.` : `„${m.name}“ ist jetzt ein Entwurf. Nur Sie sehen es.`, 5000);
      };
      const sw = h('button', {
        class: 'ed-switch', role: 'switch', 'aria-checked': String(m.published), 'aria-label': `„${m.name}“ veröffentlichen`,
        title: m.published ? 'Veröffentlicht: Besucher können es sehen. Antippen, um es zurückzuziehen.' : 'Entwurf: Antippen, um es zu veröffentlichen.',
        onclick: () => {
          if (m.published && lastPublished) { confirmOff = m.id; confirmDel = null; draw(); return; }
          setPublished(!m.published);
        },
      }, h('span', { class: 'ed-switch-knob' }));

      let body;
      if (renaming === m.id) {
        const input = h('input', { class: 'ed-input ed-input-big', value: m.name, maxlength: 60, 'aria-label': 'Name des Museums', required: true });
        body = h('form', {
          class: 'ed-row ed-rename', onsubmit: (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (!name) { input.focus(); return; }
            withLib((l) => { museumOf(l, m.id).name = name; });
            if (cur) data.name = name;
            renaming = null;
            renderMuseumBtn(); fitTop(); draw();
            toast(`Umbenannt in „${name}“.`);
          },
        }, input,
        h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Sichern'),
        h('button', { class: 'ed-btn', type: 'button', onclick: () => { renaming = null; draw(); } }, 'Abbrechen'));
        input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); renaming = null; draw(); } });
        setTimeout(() => { input.focus(); input.select(); });
      } else {
        body = h('div', { class: 'ed-mus-text' },
          h('span', { class: 'ed-mus-name' }, h('span', { class: 'ed-mus-title' }, m.name), cur && h('span', { class: 'ed-mus-cur' }, 'Wird bearbeitet')),
          h('span', { class: 'ed-mus-meta' }, statusPill(m.published), h('span', {}, museumMeta(m))));
      }

      return h('li', { class: 'ed-mus' + (cur ? ' cur' : '') },
        h('div', { class: 'ed-mus-main' },
          planThumb(m.rooms, 'ed-mus-thumb'),
          body,
          renaming !== m.id && sw),
        renaming !== m.id && h('div', { class: 'ed-mus-actions' },
          cur ? h('span', { class: 'ed-small ed-mus-here' }, icon('check', 14), 'Geöffnet')
            : h('button', { class: 'ed-btn ed-accent', onclick: () => { close(); switchMuseum(m.id); toast(`„${m.name}“ geöffnet.`); } }, 'Öffnen'),
          h('button', { class: 'ed-btn', onclick: () => { renaming = m.id; confirmDel = null; confirmOff = null; draw(); } }, 'Umbenennen'),
          h('button', {
            class: 'ed-btn ed-danger', disabled: only, title: only ? 'Das einzige Museum kann nicht gelöscht werden.' : null,
            onclick: () => { confirmDel = m.id; confirmOff = null; draw(); },
          }, 'Löschen')),
        confirmOff === m.id && h('div', { class: 'ed-confirm' },
          h('p', {}, `„${m.name}“ ist Ihr einziges veröffentlichtes Museum. Als Entwurf sehen Besucher dann gar kein Museum mehr.`),
          h('div', { class: 'ed-row' },
            h('button', { class: 'ed-btn ed-danger-solid', onclick: () => setPublished(false) }, 'Trotzdem zurückziehen'),
            h('button', { class: 'ed-btn', onclick: () => { confirmOff = null; draw(); } }, 'Abbrechen'))),
        confirmDel === m.id && h('div', { class: 'ed-confirm' },
          h('p', {}, `„${m.name}“ wirklich löschen? Seine Räume und was wo hängt gehen verloren. Die Werke bleiben in der Sammlung.`
            + (m.published ? ' Besucher sehen es dann nicht mehr.' : '')),
          h('div', { class: 'ed-row' },
            h('button', { class: 'ed-btn ed-danger-solid', onclick: () => {
              const wasCur = cur;
              withLib((l) => removeMuseum(l, m.id));
              confirmDel = null;
              if (wasCur) {
                // Erst auf das neue aktuelle Museum umstellen, sonst würde beim Wechsel das gelöschte gespeichert
                const lib2 = loadLibrary();
                data = museumData(lib2, lib2.current);
                switchMuseum(lib2.current);
              }
              draw();
              toast(`„${m.name}“ gelöscht. Die Werke sind weiter in der Sammlung.` + (wasCur ? ` Geöffnet ist jetzt „${data.name}“.` : ''), 5000);
            } }, 'Ja, löschen'),
            h('button', { class: 'ed-btn', onclick: () => { confirmDel = null; draw(); } }, 'Abbrechen'))));
    }
    draw();
    card.querySelector('.ed-x').focus();
  }

  // ---------- Kleiner Grundriss als Vorschau ----------
  /** Zeichnet die Räume von oben als kleines Bild (für Museen und Vorlagen). */
  function planThumb(rooms, cls) {
    const rs = planLayout(rooms).rooms;
    const svgEl = sv('svg', { class: 'ed-planthumb ' + (cls || ''), 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid meet' });
    if (!rs.length) { svgEl.setAttribute('viewBox', '0 0 10 10'); return svgEl; }
    const m = 1.5;
    const x0 = Math.min(...rs.map((r) => r.x0)) - m, x1 = Math.max(...rs.map((r) => r.x1)) + m;
    const z0 = Math.min(...rs.map((r) => r.z0)) - m, z1 = Math.max(...rs.map((r) => r.z1)) + m;
    svgEl.setAttribute('viewBox', `${x0} ${z0} ${x1 - x0} ${z1 - z0}`);
    for (const r of rs) {
      const shape = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2).join(' ') }) : sv('rect', { x: r.x0, y: r.z0, width: r.w, height: r.d });
      shape.style.setProperty('--wall', hex(WALL_COLORS[r.color]));
      svgEl.append(shape);
    }
    return svgEl;
  }
  /** Auswahlkarte mit Grundriss (Radio-Knopf, damit Tastatur und Vorlesen funktionieren). */
  function tplCard({ name, meta, rooms, group, value, checked, onpick }) {
    const input = h('input', { type: 'radio', name: group, value, checked, class: 'ed-tpl-radio', onchange: () => onpick(value) });
    return h('label', { class: 'ed-tpl' + (checked ? ' on' : '') },
      input,
      h('span', { class: 'ed-tpl-plan' }, planThumb(rooms)),
      h('span', { class: 'ed-tpl-text' }, h('span', { class: 'ed-tpl-name' }, name), h('span', { class: 'ed-tpl-meta' }, meta)));
  }
  const tplMeta = (t) => plural(t.rooms.length, 'Raum', 'Räume') + (t.builtin ? '' : ' · Ihre Vorlage');

  // ---------- Neues Museum ----------
  function showNewMuseum(fromList = false) {
    const { card, close } = openModal({ label: 'Neues Museum', cls: 'ed-dlg-new' });
    const lib = (saveNow(), loadLibrary());
    const options = [
      ...allTemplates(lib).map((t) => ({ value: `t:${t.id}`, name: t.name, meta: tplMeta(t), rooms: t.rooms })),
      { value: 'copy', name: `Kopie von „${data.name}“`, meta: `${plural(data.rooms.length, 'Raum', 'Räume')} · mit allen Werken`, rooms: data.rooms },
    ];
    let pick = options[0].value;
    const nameIn = h('input', { id: 'newMuseumName', class: 'ed-input ed-input-big', maxlength: 60, placeholder: 'z. B. Kunst der 7. Klassen', required: true });
    const grid = h('div', { class: 'ed-tpls', role: 'radiogroup', 'aria-label': 'Womit soll es anfangen?' });
    const drawGrid = () => grid.replaceChildren(...options.map((o) => tplCard({ ...o, group: 'newStart', checked: o.value === pick, onpick: (v) => { pick = v; drawGrid(); grid.querySelector('input:checked')?.focus(); } })));
    drawGrid();
    const err = h('p', { class: 'ed-warn', hidden: true }, 'Bitte geben Sie dem Museum einen Namen.');
    const back = () => { close(); showMuseums(); };
    const form = h('form', {
      class: 'ed-dlg-form', novalidate: true, onsubmit: (e) => {
        e.preventDefault();
        const name = nameIn.value.trim();
        if (!name) { err.hidden = false; nameIn.focus(); return; }
        const m = withLib((l) => addMuseum(l, pick === 'copy' ? { name, copyOf: data.id } : { name, template: pick.slice(2) }));
        close();
        switchMuseum(m.id);
        toast(`„${m.name}“ angelegt. Es ist ein Entwurf: Besucher sehen es erst, wenn Sie es unter „Meine Museen“ veröffentlichen.`, 6500);
      },
    },
    dlgHead('Meine Museen', 'Neues Museum', close, fromList ? back : null),
    h('div', { class: 'ed-dlg-body' },
      h('div', { class: 'ed-field' }, h('label', { class: 'ed-label', for: 'newMuseumName' }, 'Name (sehen die Besucher auf der Startseite)'), nameIn, err),
      h('div', { class: 'ed-field' }, h('span', { class: 'ed-label' }, 'Womit soll es anfangen?'), grid),
      h('p', { class: 'ed-small' }, 'Die Werke-Sammlung ist in allen Museen dieselbe. Das neue Museum ist zuerst ein Entwurf: Nur Sie sehen es.')),
    h('div', { class: 'ed-dlg-foot' },
      h('button', { class: 'ed-btn', type: 'button', onclick: fromList ? back : close }, fromList ? 'Zurück' : 'Abbrechen'),
      h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Museum anlegen')));
    nameIn.addEventListener('input', () => { err.hidden = true; });
    card.append(form);
    nameIn.focus();
  }

  // ---------- Vorlagen (Schritt 1) ----------
  function showTemplates() {
    const { card, close } = openModal({ label: 'Vorlagen für Räume', cls: 'ed-dlg-tpl' });
    let pick = null, confirmDel = false;

    function draw() {
      saveNow();
      const lib = loadLibrary();
      const tpls = allTemplates(lib);
      if (pick && !tpls.some((t) => t.id === pick)) pick = null;
      const t = pick && tpls.find((x) => x.id === pick);
      const nameIn = h('input', { class: 'ed-input', value: data.name, maxlength: 60, 'aria-label': 'Name der Vorlage' });
      const scroll = card.querySelector('.ed-dlg-body')?.scrollTop || 0;
      card.replaceChildren(
        dlgHead('Räume', 'Vorlagen', close),
        h('div', { class: 'ed-dlg-body' },
          h('p', { class: 'ed-help' }, 'Eine Vorlage ist eine fertige Anordnung von Räumen. Mit ihr legen Sie schnell ein neues Museum an oder ersetzen die Räume dieses Museums.'),
          h('h3', { class: 'ed-dlg-h' }, 'Vorlage verwenden'),
          h('div', { class: 'ed-tpls', role: 'radiogroup', 'aria-label': 'Vorlage' }, tpls.map((x) => tplCard({
            name: x.name, meta: tplMeta(x), rooms: x.rooms, group: 'useTpl', value: x.id, checked: x.id === pick,
            onpick: (v) => { pick = v; confirmDel = false; draw(); card.querySelector('.ed-tpl-radio:checked')?.focus(); card.querySelector('.ed-tpl-confirm')?.scrollIntoView({ block: 'nearest' }); },
          }))),
          t && (confirmDel
            ? h('div', { class: 'ed-confirm ed-tpl-confirm' },
              h('p', {}, `Vorlage „${t.name}“ löschen? Museen, die damit angelegt wurden, bleiben, wie sie sind.`),
              h('div', { class: 'ed-row' },
                h('button', { class: 'ed-btn ed-danger-solid', onclick: () => { withLib((l) => removeTemplate(l, t.id)); pick = null; confirmDel = false; draw(); toast(`Vorlage „${t.name}“ gelöscht.`); } }, 'Ja, löschen'),
                h('button', { class: 'ed-btn', onclick: () => { confirmDel = false; draw(); } }, 'Abbrechen')))
            : h('div', { class: 'ed-confirm ed-tpl-confirm' },
              h('p', {}, `Die Räume von „${data.name}“ werden durch „${t.name}“ ersetzt. Werke, deren Platz dabei wegfällt, kommen zurück in die Sammlung. Mit „Rückgängig“ lässt sich das zurücknehmen.`),
              h('div', { class: 'ed-row' },
                h('button', { class: 'ed-btn ed-primary', onclick: () => { close(); applyTemplate(t); } }, 'Räume ersetzen'),
                h('button', { class: 'ed-btn', onclick: () => { pick = null; draw(); } }, 'Abbrechen'),
                !t.builtin && h('button', { class: 'ed-btn ed-danger ed-push', onclick: () => { confirmDel = true; draw(); } }, 'Vorlage löschen')))),
          h('h3', { class: 'ed-dlg-h' }, 'Diese Räume als Vorlage speichern'),
          h('form', {
            class: 'ed-row ed-nowrap', onsubmit: (e) => {
              e.preventDefault();
              const name = nameIn.value.trim() || data.name;
              const nt = withLib((l) => addTemplate(l, name, data.rooms));
              pick = null; draw();
              toast(`Vorlage „${nt.name}“ gespeichert. Sie steht jetzt auch bei „Neues Museum“ zur Wahl.`, 5000);
            },
          }, nameIn, h('button', { class: 'ed-btn', type: 'submit', disabled: !data.rooms.length }, 'Speichern')),
          h('p', { class: 'ed-small' }, `Gespeichert wird nur die Anordnung der ${plural(data.rooms.length, 'Raum', 'Räume')}, nicht die Werke.`)));
      const body = card.querySelector('.ed-dlg-body');
      if (body) body.scrollTop = scroll;
    }
    draw();
    card.querySelector('.ed-x').focus();
  }
  function applyTemplate(t) {
    const before = Object.keys(data.hangings).length;
    commit(() => { data.rooms = t.rooms.map((r) => ({ ...r })); });
    const lost = before - Object.keys(data.hangings).length;
    selRoom = null; confirmRemove = false; needFit = true;
    render();
    toast(`Räume aus „${t.name}“ übernommen.` + (lost ? ` ${plural(lost, 'Werk ist', 'Werke sind')} zurück in der Sammlung.` : '') + ' Mit „Rückgängig“ kommen die alten Räume zurück.', 6500);
  }

  // ---------- Begrüßung ----------
  let welcomeOpen = false;
  function showWelcome() {
    welcomeOpen = true;
    const close = () => { welcomeOpen = false; store.set(WELCOME_KEY, '1'); dlg.remove(); };
    const dlg = h('div', { class: 'ed-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'welcomeTitle' },
      h('div', { class: 'ed-modal-card' },
        h('span', { class: 'ed-eyebrow' }, 'Willkommen'),
        h('h2', { id: 'welcomeTitle' }, 'So richten Sie das Museum ein'),
        h('ol', { class: 'ed-welcome-steps' }, STEPS.map((s) => h('li', {}, h('span', { class: 'ed-welcome-icon' }, icon(STEP_ICONS[s.id], 22)), h('span', {}, h('b', {}, s.label), h('br'), s.lead)))),
        h('p', { class: 'ed-small' }, 'Oben links steht, welches Museum Sie gerade bearbeiten und ob Besucher es sehen können. Oben sehen Sie auch immer, in welchem Schritt Sie sind. Jede Änderung wird sofort gespeichert und lässt sich mit „Rückgängig“ zurücknehmen.'),
        h('button', { class: 'ed-btn ed-primary ed-btn-big', onclick: close }, 'Los geht’s')));
    dlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.body.append(dlg);
    dlg.querySelector('button').focus();
  }

  // ---------- Los geht's ----------
  render();
  statusEl.textContent = '✓ Gespeichert';
  cleanupImages(data);
  if (!store.get(WELCOME_KEY)) showWelcome();

  // Für Tests im Browser
  window.__editor = {
    get data() { return data; }, get layout() { return layout; }, goStep, hangArt, unhang, addRoom, openTour,
    // Beispieldaten ins aktuelle Museum (Kennung, Name und Status bleiben)
    reset: () => { data = { ...defaultData(), id: data.id, name: data.name, published: data.published }; refresh(); },
    showMuseums, showTemplates, switchMuseum,
  };
}

/** Eckpunkte eines regelmäßigen Achtecks mit Seitenabstand 2·f um (cx, cz). */
function octPoints(cx, cz, f) {
  const c = octChamfer(2 * f);
  return [[-f + c, -f], [f - c, -f], [f, -f + c], [f, f - c], [f - c, f], [-f + c, f], [-f, f - c], [-f, -f + c]].map(([x, z]) => [cx + x, cz + z]);
}
