// Der Editor für die Lehrerin: Grundriss von oben (ohne Decke), Räume aus Vorlagen,
// Kunstwerk-Sammlung mit Kategorien, Werke auf Wandplätze hängen.
import '../style.css';
import './editor.css';
import { ROOM_TYPES, WALL_COLORS, WALL, DOOR_W, planLayout, octChamfer } from '../rooms.js';
import {
  loadData, saveData, putImage, imageSrc, prepareImage, cleanupImages, newId,
  youtubeId, youtubeThumb, defaultData, KIND_LABEL,
} from '../store.js';

const SVGNS = 'http://www.w3.org/2000/svg';

// ---------- kleine Helfer ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  setAttrs(el, attrs);
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
}
function sv(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  setAttrs(el, attrs);
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
  return el;
}
function setAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'value' && 'value' in el) el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "Lena Maier" -> "L. M." (auf dem Schild stehen nur Initialen) */
export function toInitials(s) {
  const t = (s || '').trim();
  if (!t) return '';
  const words = t.split(/[\s.]+/).filter(Boolean);
  if (words.every((w) => w.length <= 2)) return words.map((w) => w[0].toUpperCase() + '.').join(' ');
  return words.map((w) => w[0].toUpperCase() + '.').join(' ');
}

/**
 * Startet den Editor.
 * @param {{ mode: 'probe'|'online', onLogout?: () => void }} opts
 */
export function startEditor(opts) {
  document.body.className = 'editor';
  document.body.replaceChildren();

  let data = loadData();
  let saved = true;
  const undoStack = [];
  let layout = planLayout(data.rooms);

  // Auswahl und laufende Aktionen
  let tab = 'raeume';
  let selRoom = null;      // id des ausgewählten Raums
  let selArt = null;       // id des Werks, dessen Angaben offen sind
  let pending = null;      // { hang: artId } oder { fill: slotKey }
  let showCats = false;
  let filter = { q: '', chip: 'alle' };
  let confirmRemove = false;
  let videoForm = false;

  // ---------- Grundgerüst ----------
  const statusEl = h('span', { class: 'ed-status' });
  const undoBtn = h('button', { class: 'ed-btn', onclick: undo, title: 'Letzte Änderung zurücknehmen (Strg+Z)' }, '↶ Rückgängig');
  const tourBtn = h('button', { class: 'ed-btn ed-primary', onclick: () => openTour() }, '▶ Rundgang ansehen');
  const logoutBtn = opts.mode === 'online' ? h('button', { class: 'ed-btn', onclick: () => opts.onLogout?.() }, 'Abmelden') : null;
  const banner = h('div', { class: 'ed-banner' },
    opts.mode === 'probe'
      ? h('span', {}, h('b', {}, 'Probemodus. '), 'Alles wird nur in diesem Browser gespeichert. Besucher sehen davon noch nichts.')
      : h('span', {}, h('b', {}, 'Noch nicht online. '), 'Änderungen werden vorerst nur in diesem Browser gespeichert, bis die Online-Speicherung eingerichtet ist.'));

  const tabsEl = h('div', { class: 'ed-tabs', role: 'tablist' });
  const sideBody = h('div', { class: 'ed-side-body' });
  const side = h('aside', { class: 'ed-side' }, tabsEl, sideBody);

  const svg = sv('svg', { class: 'ed-plan', 'aria-label': 'Grundriss des Museums von oben' });
  const planHint = h('div', { class: 'ed-planhint' });
  const zoomBox = h('div', { class: 'ed-zoom' },
    h('button', { class: 'ed-btn', title: 'Näher', onclick: () => zoomBy(1 / 1.4) }, '+'),
    h('button', { class: 'ed-btn', title: 'Weiter weg', onclick: () => zoomBy(1.4) }, '−'),
    h('button', { class: 'ed-btn', title: 'Ganzes Museum zeigen', onclick: () => { fitAll(); renderPlan(); } }, 'Alles'));
  const planWrap = h('section', { class: 'ed-planwrap' }, svg, zoomBox, planHint);
  const toastEl = h('div', { class: 'ed-toast', role: 'status', 'aria-live': 'polite' });

  document.body.append(
    h('header', { class: 'ed-top' },
      h('div', { class: 'ed-brand' }, h('span', { class: 'ed-eyebrow' }, 'Virtuelles Museum'), h('span', { class: 'ed-name' }, 'Museum bearbeiten')),
      statusEl,
      h('div', { class: 'ed-topactions' }, undoBtn, tourBtn, logoutBtn)),
    banner,
    h('main', { class: 'ed-main' }, side, planWrap),
    toastEl,
  );

  // ---------- Speichern, Rückgängig ----------
  let saveTimer = 0;
  function scheduleSave() {
    clearTimeout(saveTimer);
    statusEl.textContent = 'Speichere …';
    saveTimer = setTimeout(() => {
      saved = saveData(data);
      statusEl.textContent = saved ? '✓ Alles gespeichert' : '⚠ Speichern im Browser nicht möglich (privates Fenster?)';
      statusEl.classList.toggle('bad', !saved);
    }, 250);
  }
  function snapshot() { return JSON.stringify(data); }
  function pushUndo(snap = snapshot()) {
    if (undoStack[undoStack.length - 1] === snap) return;
    undoStack.push(snap);
    if (undoStack.length > 60) undoStack.shift();
    undoBtn.disabled = false;
  }
  function undo() {
    const snap = undoStack.pop();
    if (!snap) return;
    data = JSON.parse(snap);
    undoBtn.disabled = !undoStack.length;
    if (selRoom && !data.rooms.some((r) => r.id === selRoom)) selRoom = null;
    if (selArt && !data.artworks.some((a) => a.id === selArt)) selArt = null;
    pending = null;
    refresh();
    toast('Letzte Änderung zurückgenommen.');
  }
  undoBtn.disabled = true;

  /** Ändert die Daten mit Rückgängig-Möglichkeit, prüft die Hängeplätze und speichert. */
  function commit(fn) {
    pushUndo();
    fn();
    refresh();
  }

  function refresh() {
    layout = planLayout(data.rooms);
    const lost = reconcile();
    if (lost.length) toast(`${plural(lost.length, 'Werk wurde', 'Werke wurden')} abgehängt, weil der Platz weggefallen ist (z. B. durch eine neue Tür). ${lost.length === 1 ? 'Es ist' : 'Sie sind'} weiter in der Sammlung.`, 6000);
    scheduleSave();
    renderSide();
    renderPlan();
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
    return lost;
  }

  let toastTimer = 0;
  function toast(msg, ms = 3500) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---------- Abfragen ----------
  const roomOf = (id) => data.rooms.find((r) => r.id === id);
  const placedRoom = (id) => layout.rooms.find((r) => r.id === id);
  const artOf = (id) => data.artworks.find((a) => a.id === id);
  const slotOfArt = (artId) => {
    const key = Object.keys(data.hangings).find((k) => data.hangings[k] === artId);
    return key ? layout.slots.find((s) => s.key === key) : null;
  };
  const roomName = (id) => placedRoom(id)?.name || '';

  // Vorschaubilder (aus IndexedDB erst nach dem Laden verfügbar)
  const thumbs = new Map();
  function thumbUrl(art) {
    if (art.kind === 'video' && art.youtube) return youtubeThumb(art.youtube);
    const ref = art.thumb || art.image;
    if (thumbs.has(ref)) return thumbs.get(ref);
    thumbs.set(ref, '');
    imageSrc(ref).then((url) => { thumbs.set(ref, url); if (url) { renderPlan(); renderSide(); } });
    return '';
  }

  // ---------- Hängen ----------
  function hangArt(artId, slotKey) {
    const art = artOf(artId);
    if (!art) return;
    const slot = layout.slots.find((s) => s.key === slotKey);
    const prev = data.hangings[slotKey];
    commit(() => {
      for (const [k, id] of Object.entries(data.hangings)) if (id === artId) delete data.hangings[k];
      data.hangings[slotKey] = artId;
    });
    pending = null;
    const replaced = prev && prev !== artId ? artOf(prev) : null;
    toast(`„${art.title || 'Ohne Titel'}“ hängt jetzt in ${roomName(slot.room)}.` + (replaced ? ` „${replaced.title}“ ist zurück in der Sammlung.` : ''));
    renderSide(); renderPlan();
  }
  function unhang(artId) {
    commit(() => { for (const [k, id] of Object.entries(data.hangings)) if (id === artId) delete data.hangings[k]; });
  }

  // ======================================================================
  // Seitenleiste
  // ======================================================================
  function renderSide() {
    tabsEl.replaceChildren(
      tabBtn('raeume', 'Räume'),
      tabBtn('werke', `Kunstwerke (${data.artworks.length})`),
    );
    const scroll = sideBody.scrollTop;
    sideBody.replaceChildren(...(tab === 'raeume' ? roomsPanel() : worksPanel()).filter((x) => x != null && x !== false));
    sideBody.scrollTop = scroll;
  }
  function tabBtn(id, label) {
    return h('button', {
      class: 'ed-tab' + (tab === id ? ' on' : ''), role: 'tab', 'aria-selected': String(tab === id),
      onclick: () => { tab = id; renderSide(); sideBody.scrollTop = 0; },
    }, label);
  }
  function setTab(id) { if (tab !== id) { tab = id; sideBody.scrollTop = 0; } }

  // ---------- Räume ----------
  function roomsPanel() {
    const out = [];
    const r = selRoom && placedRoom(selRoom);
    if (r) out.push(roomCard(r));
    else {
      out.push(h('p', { class: 'ed-help' },
        data.rooms.length
          ? 'Klicken Sie im Plan auf einen Raum, um ihn zu benennen, zu drehen oder zu entfernen. Zum Verschieben den Raum mit der Maus ziehen.'
          : 'Das Museum ist noch leer. Fangen Sie mit einer Eingangshalle an: Dort beginnt der Rundgang.'));
    }

    out.push(h('h3', { class: 'ed-h' }, 'Raum hinzufügen'));
    out.push(h('div', { class: 'ed-presets' }, Object.entries(ROOM_TYPES).map(([type, t]) =>
      h('button', { class: 'ed-preset', onclick: () => addRoom(type), title: `${t.label} hinzufügen` },
        presetIcon(t),
        h('span', { class: 'ed-preset-name' }, t.label),
        h('span', { class: 'ed-preset-size' }, `${t.w} × ${t.d} m`)))));
    out.push(h('p', { class: 'ed-note' }, h('b', {}, 'Türen entstehen von selbst: '),
      'Wo zwei Räume Wand an Wand stehen, setzt das Museum automatisch eine Tür in die Mitte der gemeinsamen Wand.'));

    if (layout.rooms.length) {
      out.push(h('h3', { class: 'ed-h' }, 'Alle Räume'));
      out.push(h('ul', { class: 'ed-roomlist' }, layout.rooms.map((pr) => {
        const slots = layout.slots.filter((s) => s.room === pr.id);
        const used = slots.filter((s) => data.hangings[s.key]).length;
        return h('li', {},
          h('button', { class: 'ed-roomrow' + (pr.id === selRoom ? ' on' : ''), onclick: () => { selRoom = pr.id; confirmRemove = false; focusRoom(pr); renderSide(); renderPlan(); } },
            h('span', { class: 'ed-swatch', style: `background:${hex(WALL_COLORS[pr.color])}` }),
            h('span', { class: 'ed-roomrow-name' }, pr.name),
            h('span', { class: 'ed-roomrow-meta' }, pr.doors.length ? `${used}/${slots.length} Plätze` : '⚠ keine Tür')));
      })));
    }
    return out;
  }

  function roomCard(r) {
    const src = roomOf(r.id);
    const t = ROOM_TYPES[r.type];
    const slots = layout.slots.filter((s) => s.room === r.id);
    const used = slots.filter((s) => data.hangings[s.key]).length;
    let before = null;
    const name = h('input', {
      class: 'ed-input', value: src.name, maxlength: 40, 'aria-label': 'Name des Raums',
      onfocus: () => { before = snapshot(); },
      oninput: (e) => { src.name = e.target.value; layout = planLayout(data.rooms); renderPlan(); scheduleSave(); },
      onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; renderSide(); },
      onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
    });
    const noDoor = data.rooms.length > 1 && !r.doors.length;
    const card = h('div', { class: 'ed-card' },
      h('label', { class: 'ed-label' }, 'Name des Raums', name),
      h('p', { class: 'ed-meta' }, `${t.label} · ${r.w} × ${r.d} m · ${plural(r.doors.length, 'Tür', 'Türen')} · ${used} von ${slots.length} Plätzen belegt`),
      noDoor && h('p', { class: 'ed-warn' }, 'Dieser Raum hat noch keine Tür. Schieben Sie ihn direkt an einen anderen Raum, dann entsteht eine.'),
      h('p', { class: 'ed-small' }, 'Der Name steht im Museum auf der Tafel über jeder Tür in diesen Raum.'),
      h('div', { class: 'ed-row' },
        t.w !== t.d && h('button', { class: 'ed-btn', onclick: () => turnRoom(r.id) }, '⟳ Drehen'),
        h('button', { class: 'ed-btn', onclick: () => openTour(r.id) }, '▶ Rundgang hier'),
        h('button', { class: 'ed-btn ed-danger', onclick: () => { confirmRemove = true; renderSide(); } }, 'Entfernen')),
      confirmRemove && h('div', { class: 'ed-confirm' },
        h('p', {}, used ? `Raum „${r.name}“ wirklich entfernen? ${plural(used, 'Werk kommt', 'Werke kommen')} zurück in die Sammlung.` : `Raum „${r.name}“ wirklich entfernen?`),
        h('div', { class: 'ed-row' },
          h('button', { class: 'ed-btn ed-danger', onclick: () => removeRoom(r.id) }, 'Ja, entfernen'),
          h('button', { class: 'ed-btn', onclick: () => { confirmRemove = false; renderSide(); } }, 'Abbrechen'))),
      h('button', { class: 'ed-link', onclick: () => { selRoom = null; confirmRemove = false; renderSide(); renderPlan(); } }, 'Auswahl aufheben'),
    );
    return card;
  }

  function presetIcon(t) {
    const s = 34 / Math.max(t.w, t.d);
    const w = t.w * s, d = t.d * s;
    const fill = hex(WALL_COLORS[t.color]);
    const shape = t.octagon
      ? sv('polygon', { points: octPoints(20, 20, w / 2).map((p) => p.join(',')).join(' '), fill })
      : sv('rect', { x: 20 - w / 2, y: 20 - d / 2, width: w, height: d, rx: 1, fill });
    return sv('svg', { viewBox: '0 0 40 40', width: 40, height: 40, 'aria-hidden': 'true' }, shape);
  }

  function addRoom(type) {
    const t = ROOM_TYPES[type];
    const same = data.rooms.filter((r) => r.type === type).length;
    const room = { id: `${type}-${newId().slice(-5)}`, type, name: same ? `${t.label} ${same + 1}` : t.label, x: 0, z: 0 };
    const spot = findSpot(room);
    Object.assign(room, spot.pos);
    commit(() => data.rooms.push(room));
    selRoom = room.id;
    setTab('raeume');
    renderSide();
    focusRoom(placedRoom(room.id));
    renderPlan();
    toast(spot.touching ? `${t.label} hinzugefügt. Eine Tür verbindet ihn mit dem Nachbarraum.` : `${t.label} hinzugefügt. Ziehen Sie ihn an einen anderen Raum, damit eine Tür entsteht.`, 5000);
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
    // Kein Platz direkt daneben: rechts neben alles stellen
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
    const test = planLayout(data.rooms.map((q) => (q.id === id ? { ...q, turned: !q.turned } : q)));
    const pr = test.rooms.find((q) => q.id === id);
    const pos = snapPos(pr);
    const test2 = planLayout(data.rooms.map((q) => (q.id === id ? { ...q, turned: !q.turned, ...pos } : q)));
    if (test2.overlaps.some((p) => p.includes(id))) {
      toast('Gedreht würde der Raum einen anderen überlappen. Bitte erst etwas Platz schaffen.');
      return;
    }
    commit(() => { r.turned = !r.turned || undefined; Object.assign(r, pos); });
  }

  function removeRoom(id) {
    commit(() => { data.rooms = data.rooms.filter((r) => r.id !== id); });
    selRoom = null; confirmRemove = false;
    renderSide(); renderPlan();
  }

  // ---------- Kunstwerke ----------
  function worksPanel() {
    if (showCats) return categoriesPanel();
    if (selArt && artOf(selArt)) return artDetails(artOf(selArt));
    const out = [];
    const fileInput = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: (e) => upload([...e.target.files]) });
    out.push(h('div', { class: 'ed-row' },
      h('button', { class: 'ed-btn ed-primary', onclick: () => fileInput.click() }, '+ Bilder hochladen'),
      h('button', { class: 'ed-btn', onclick: () => { videoForm = !videoForm; renderSide(); } }, '+ Video (YouTube)'),
      fileInput));
    if (videoForm) out.push(videoFormEl());

    if (pending?.fill) {
      const slot = layout.slots.find((s) => s.key === pending.fill);
      out.push(h('div', { class: 'ed-pending' },
        h('span', {}, `Freier Platz in ${roomName(slot?.room)} ausgewählt. Klicken Sie jetzt auf das Werk, das dort hängen soll.`),
        h('button', { class: 'ed-link', onclick: () => { pending = null; renderSide(); renderPlan(); } }, 'Abbrechen')));
    }
    if (pending?.hang) {
      out.push(h('div', { class: 'ed-pending' },
        h('span', {}, `Klicken Sie im Plan auf einen Platz für „${artOf(pending.hang)?.title}“.`),
        h('button', { class: 'ed-link', onclick: () => { pending = null; renderSide(); renderPlan(); } }, 'Abbrechen')));
    }

    const examples = data.artworks.filter((a) => a.example);
    if (examples.length) {
      out.push(h('div', { class: 'ed-note' },
        `Die ${examples.length} Beispielbilder sind nur Platzhalter. `,
        h('button', { class: 'ed-link', onclick: () => {
          commit(() => { data.artworks = data.artworks.filter((a) => !a.example); });
          toast('Beispielbilder entfernt. Mit „Rückgängig“ kommen sie zurück.');
        } }, 'Alle Beispielbilder entfernen')));
    }

    // Suche und Filter
    const search = h('input', {
      class: 'ed-input', type: 'search', placeholder: 'Suchen: Titel, Initialen, Jahr …', value: filter.q, 'aria-label': 'Suchen',
      oninput: (e) => { filter.q = e.target.value; renderGrid(); },
    });
    out.push(search);
    out.push(chipsEl());

    const grid = h('div', { class: 'ed-grid' });
    function renderGrid() {
      const list = filtered();
      grid.replaceChildren(...(list.length ? list.map(artCard) : [h('p', { class: 'ed-help' },
        data.artworks.length ? 'Kein Werk passt zu Suche oder Filter.' : 'Noch keine Werke. Laden Sie Bilder hoch oder ziehen Sie Bilddateien hierher.')]));
    }
    renderGrid();
    out.push(grid);
    out.push(h('button', { class: 'ed-link', onclick: () => { showCats = true; renderSide(); } }, 'Kategorien verwalten …'));
    return out;
  }

  function chipsEl() {
    const chips = [['alle', 'Alle'], ['frei', 'Nicht aufgehängt'], ['kind:bild', 'Bilder'], ['kind:video', 'Videos']];
    const groups = [h('div', { class: 'ed-chips' }, chips.map(([id, label]) => chip(id, label)))];
    for (const c of data.categories) {
      const values = [...new Set(data.artworks.map((a) => a.tags?.[c.id]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
      if (!values.length) continue;
      groups.push(h('div', { class: 'ed-chips' }, h('span', { class: 'ed-chiplabel' }, c.name + ':'), values.map((v) => chip(`tag:${c.id}:${v}`, v))));
    }
    return h('div', { class: 'ed-filters' }, groups);
  }
  function chip(id, label) {
    return h('button', { class: 'ed-chip' + (filter.chip === id ? ' on' : ''), 'aria-pressed': String(filter.chip === id), onclick: () => { filter.chip = filter.chip === id && id !== 'alle' ? 'alle' : id; renderSide(); } }, label);
  }
  function filtered() {
    const q = filter.q.trim().toLowerCase();
    const hungIds = new Set(Object.values(data.hangings));
    return data.artworks.filter((a) => {
      const c = filter.chip;
      if (c === 'frei' && hungIds.has(a.id)) return false;
      if (c.startsWith('kind:') && a.kind !== c.slice(5)) return false;
      if (c.startsWith('tag:')) { const [, cat, ...v] = c.split(':'); if (a.tags?.[cat] !== v.join(':')) return false; }
      if (q) {
        const hay = [a.title, a.initials, a.year, a.medium, a.description, ...Object.values(a.tags || {})].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function artCard(a) {
    const slot = slotOfArt(a.id);
    const missing = !a.title || !a.initials || !a.year;
    const url = thumbUrl(a);
    return h('button', {
      class: 'ed-art' + (pending?.hang === a.id ? ' on' : ''), draggable: 'true',
      title: 'Klicken: Angaben bearbeiten. Ziehen: auf einen Platz im Plan hängen.',
      onclick: () => {
        if (pending?.fill) { hangArt(a.id, pending.fill); return; }
        selArt = a.id; renderSide(); renderPlan();
      },
      ondragstart: (e) => { e.dataTransfer.setData('text/x-art', a.id); e.dataTransfer.effectAllowed = 'move'; document.body.classList.add('ed-dragging-art'); },
      ondragend: () => document.body.classList.remove('ed-dragging-art'),
    },
    h('span', { class: 'ed-thumb' }, url ? h('img', { src: url, alt: '', draggable: 'false' }) : null, a.kind === 'video' && h('span', { class: 'ed-play' }, '▶')),
    h('span', { class: 'ed-art-title' }, a.title || 'Ohne Titel'),
    h('span', { class: 'ed-art-meta' }, [a.initials, a.year].filter(Boolean).join(', ') || '–'),
    h('span', { class: 'ed-art-where' + (slot ? ' hung' : '') }, slot ? roomName(slot.room) : missing ? 'Angaben fehlen' : 'nicht aufgehängt'));
  }

  function videoFormEl() {
    const link = h('input', { class: 'ed-input', placeholder: 'https://www.youtube.com/watch?v=…', 'aria-label': 'YouTube-Link' });
    const title = h('input', { class: 'ed-input', placeholder: 'Titel des Videos', 'aria-label': 'Titel' });
    const err = h('p', { class: 'ed-warn', hidden: true });
    return h('form', {
      class: 'ed-card', onsubmit: (e) => {
        e.preventDefault();
        const id = youtubeId(link.value);
        if (!id) { err.textContent = 'Das sieht nicht wie ein YouTube-Link aus. Bitte den Link aus der Adresszeile oder von „Teilen“ einfügen.'; err.hidden = false; return; }
        const art = { id: newId(), kind: 'video', youtube: id, title: title.value.trim(), initials: '', year: String(new Date().getFullYear()), image: youtubeThumb(id), tags: {} };
        commit(() => data.artworks.unshift(art));
        videoForm = false; selArt = art.id; renderSide();
        toast('Video hinzugefügt. Bitte Initialen und Jahr ergänzen.');
      },
    },
    h('label', { class: 'ed-label' }, 'Link zum YouTube-Video', link),
    h('label', { class: 'ed-label' }, 'Titel', title),
    err,
    h('p', { class: 'ed-small' }, 'Tipp: Das Video bei YouTube als „Nicht gelistet“ hochladen. Dann findet es nur, wer den Link hat.'),
    h('div', { class: 'ed-row' }, h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Video hinzufügen'), h('button', { class: 'ed-btn', type: 'button', onclick: () => { videoForm = false; renderSide(); } }, 'Abbrechen')));
  }

  async function upload(files) {
    files = files.filter((f) => f.type.startsWith('image/'));
    if (!files.length) { toast('Bitte Bilddateien auswählen (JPG, PNG …).'); return; }
    toast(files.length === 1 ? 'Bild wird geladen …' : `${files.length} Bilder werden geladen …`, 60000);
    const added = [];
    for (const f of files) {
      try {
        const { full, thumb } = await prepareImage(f);
        const image = await putImage(full);
        const th = await putImage(thumb);
        const title = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
        added.push({ id: newId(), kind: 'bild', title, initials: '', year: String(new Date().getFullYear()), image, thumb: th, tags: {} });
      } catch (e) {
        toast(`„${f.name}“: ${e.message}`, 6000);
      }
    }
    if (!added.length) return;
    commit(() => data.artworks.unshift(...added));
    setTab('werke');
    if (added.length === 1) { selArt = added[0].id; renderSide(); toast('Bild hinzugefügt. Bitte Titel, Initialen und Jahr prüfen.'); }
    else toast(`${added.length} Werke hinzugefügt. Bitte bei jedem Titel, Initialen und Jahr ergänzen.`, 6000);
  }

  // Bilddateien auf die Seitenleiste ziehen = hochladen
  side.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); side.classList.add('drop'); } });
  side.addEventListener('dragleave', (e) => { if (!side.contains(e.relatedTarget)) side.classList.remove('drop'); });
  side.addEventListener('drop', (e) => {
    side.classList.remove('drop');
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    upload([...e.dataTransfer.files]);
  });

  function artDetails(a) {
    const slot = slotOfArt(a.id);
    const url = thumbUrl(a);
    let before = null;
    const field = (label, key, attrs = {}, tag = 'input') => h('label', { class: 'ed-label' }, label, h(tag, {
      class: 'ed-input', value: a[key] || '', ...attrs,
      onfocus: () => { before = snapshot(); },
      oninput: (e) => { a[key] = e.target.value; scheduleSave(); renderPlan(); },
      onchange: (e) => {
        if (key === 'initials') { a.initials = toInitials(e.target.value); e.target.value = a.initials; scheduleSave(); }
        if (before && before !== snapshot()) pushUndo(before);
        before = null;
      },
    }));
    const tagField = (c) => {
      const listId = `dl-${c.id}`;
      const values = [...new Set(data.artworks.map((x) => x.tags?.[c.id]).filter(Boolean))];
      return h('label', { class: 'ed-label' }, c.name,
        h('input', {
          class: 'ed-input', value: a.tags?.[c.id] || '', list: listId,
          onfocus: () => { before = snapshot(); },
          oninput: (e) => { a.tags ||= {}; if (e.target.value.trim()) a.tags[c.id] = e.target.value.trim(); else delete a.tags[c.id]; scheduleSave(); },
          onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; },
        }),
        h('datalist', { id: listId }, values.map((v) => h('option', { value: v }))));
    };
    let confirmDel = false;
    const delBox = h('div');
    const renderDel = () => delBox.replaceChildren(confirmDel
      ? h('div', { class: 'ed-confirm' }, h('p', {}, `„${a.title || 'Ohne Titel'}“ endgültig löschen?`),
        h('div', { class: 'ed-row' },
          h('button', { class: 'ed-btn ed-danger', onclick: () => {
            commit(() => { data.artworks = data.artworks.filter((x) => x.id !== a.id); });
            selArt = null; renderSide(); cleanupLater();
            toast('Werk gelöscht. Mit „Rückgängig“ kommt es zurück.');
          } }, 'Ja, löschen'),
          h('button', { class: 'ed-btn', onclick: () => { confirmDel = false; renderDel(); } }, 'Abbrechen')))
      : h('button', { class: 'ed-btn ed-danger', onclick: () => { confirmDel = true; renderDel(); } }, 'Werk löschen'));
    renderDel();

    return [
      h('button', { class: 'ed-link ed-back', onclick: () => { selArt = null; renderSide(); renderPlan(); } }, '‹ Zurück zur Sammlung'),
      h('div', { class: 'ed-detail-img' }, url ? h('img', { src: url, alt: '' }) : null, a.kind === 'video' && h('span', { class: 'ed-play big' }, '▶')),
      a.example && h('p', { class: 'ed-note' }, 'Beispielbild (Platzhalter)'),
      h('div', { class: 'ed-card ed-where' },
        slot
          ? [h('p', {}, 'Hängt in ', h('b', {}, roomName(slot.room)), '.'),
            h('div', { class: 'ed-row' },
              h('button', { class: 'ed-btn', onclick: () => { focusPoint(slot.x, slot.z, 14); renderPlan(); } }, 'Im Plan zeigen'),
              h('button', { class: 'ed-btn', onclick: () => { pending = { hang: a.id }; renderPlan(); toast('Klicken Sie im Plan auf den neuen Platz.'); } }, 'Umhängen'),
              h('button', { class: 'ed-btn', onclick: () => { unhang(a.id); toast('Abgehängt. Das Werk bleibt in der Sammlung.'); } }, 'Abhängen'))]
          : [h('p', {}, 'Hängt noch nicht im Museum.'),
            h('button', { class: 'ed-btn ed-primary', onclick: () => { pending = { hang: a.id }; renderSide(); renderPlan(); } }, 'Aufhängen …'),
            pending?.hang === a.id && h('p', { class: 'ed-pending' }, 'Klicken Sie im Plan auf einen freien Platz (gestrichelt). Oder ziehen Sie das Bild oben direkt auf den Platz.')]),
      h('p', { class: 'ed-small' }, 'Auf dem Schild neben dem Werk stehen Titel, Initialen und Jahr.'),
      field('Titel', 'title', { maxlength: 80 }),
      h('div', { class: 'ed-two' },
        field('Initialen', 'initials', { placeholder: 'z. B. L. M.', maxlength: 12 }),
        field('Jahr', 'year', { inputmode: 'numeric', maxlength: 4 })),
      ...data.categories.map(tagField),
      h('div', { class: 'ed-two' },
        field('Technik', 'medium', { placeholder: 'z. B. Acryl' }),
        field('Größe', 'size', { placeholder: 'z. B. 50 × 70 cm' })),
      field('Beschreibung (optional)', 'description', { rows: 4 }, 'textarea'),
      h('p', { class: 'ed-small' }, `Dateityp: ${KIND_LABEL[a.kind]} (wird automatisch erkannt)`),
      delBox,
    ];
  }

  let cleanupT = 0;
  function cleanupLater() { clearTimeout(cleanupT); cleanupT = setTimeout(() => cleanupImages(data), 120000); }

  function categoriesPanel() {
    let before = null;
    return [
      h('button', { class: 'ed-link ed-back', onclick: () => { showCats = false; renderSide(); } }, '‹ Zurück zur Sammlung'),
      h('h3', { class: 'ed-h' }, 'Kategorien'),
      h('p', { class: 'ed-help' }, 'Mit Kategorien lässt sich die Sammlung sortieren und filtern, z. B. nach Klasse, Thema oder Schuljahr. Bei jedem Werk kann man dann einen Wert eintragen.'),
      h('div', { class: 'ed-card' }, h('p', {}, h('b', {}, 'Dateityp'), ' (Bild oder Video) ist immer dabei und wird automatisch erkannt.')),
      ...data.categories.map((c) => h('div', { class: 'ed-card ed-row' },
        h('input', {
          class: 'ed-input', value: c.name, 'aria-label': 'Name der Kategorie', maxlength: 30,
          onfocus: () => { before = snapshot(); },
          oninput: (e) => { c.name = e.target.value; scheduleSave(); },
          onchange: () => { if (before && before !== snapshot()) pushUndo(before); before = null; },
        }),
        h('button', { class: 'ed-btn ed-danger', onclick: () => {
          commit(() => {
            data.categories = data.categories.filter((x) => x !== c);
            for (const a of data.artworks) if (a.tags) delete a.tags[c.id];
          });
          toast(`Kategorie „${c.name}“ entfernt.`);
        } }, 'Entfernen'))),
      h('form', {
        class: 'ed-row', onsubmit: (e) => {
          e.preventDefault();
          const name = e.target.elements.cat.value.trim();
          if (!name) return;
          commit(() => data.categories.push({ id: newId(), name }));
        },
      }, h('input', { class: 'ed-input', name: 'cat', placeholder: 'Neue Kategorie, z. B. Thema', maxlength: 30 }), h('button', { class: 'ed-btn ed-primary', type: 'submit' }, 'Hinzufügen')),
    ];
  }

  // ======================================================================
  // Grundriss
  // ======================================================================
  let view = { x: -10, y: -10, w: 60, h: 40 };
  function setViewBox() {
    const r = svg.getBoundingClientRect();
    const aspect = (r.width || 1) / (r.height || 1);
    // viewBox an das Seitenverhältnis anpassen, damit Meter in x und y gleich groß sind
    const cx = view.x + view.w / 2, cy = view.y + view.h / 2;
    let w = view.w, hh = view.h;
    if (w / hh > aspect) hh = w / aspect; else w = hh * aspect;
    view = { x: cx - w / 2, y: cy - hh / 2, w, h: hh };
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  }
  function fitAll() {
    if (!layout.rooms.length) { view = { x: -20, y: -15, w: 40, h: 30 }; return; }
    const x0 = Math.min(...layout.rooms.map((r) => r.x0)) - 4, x1 = Math.max(...layout.rooms.map((r) => r.x1)) + 4;
    const z0 = Math.min(...layout.rooms.map((r) => r.z0)) - 4, z1 = Math.max(...layout.rooms.map((r) => r.z1)) + 4;
    view = { x: x0, y: z0, w: x1 - x0, h: z1 - z0 };
  }
  function focusRoom(r) {
    if (!r) return;
    const m = 4;
    const inView = r.x0 > view.x && r.x1 < view.x + view.w && r.z0 > view.y && r.z1 < view.y + view.h;
    if (!inView) view = { x: r.x0 - m, y: r.z0 - m, w: r.w + 2 * m, h: r.d + 2 * m };
  }
  function focusPoint(x, z, size) { view = { x: x - size / 2, y: z - size / 2, w: size, h: size }; }
  function zoomBy(k, cx = view.x + view.w / 2, cy = view.y + view.h / 2) {
    const w = Math.min(400, Math.max(6, view.w * k));
    const kk = w / view.w;
    view = { x: cx - (cx - view.x) * kk, y: cy - (cy - view.y) * kk, w, h: view.h * kk };
    renderPlan();
  }
  function toWorld(e) {
    const p = svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return { x: q.x, z: q.y };
  }

  let drag = null; // { kind: 'room'|'pan', ... }

  function renderPlan() {
    setViewBox();
    const rooms = sv('g');
    const doors = sv('g');
    const slots = sv('g');
    const labels = sv('g', { class: 'ed-labels' });
    const bad = new Set(layout.overlaps.flat());
    const draggingId = drag?.kind === 'room' && drag.moved ? drag.id : null;

    for (const r of layout.rooms) {
      const wallCol = hex(WALL_COLORS[r.color]);
      const outer = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2 + WALL / 2).join(' ') }) : sv('rect', { x: r.x0 - WALL / 2, y: r.z0 - WALL / 2, width: r.w + WALL, height: r.d + WALL });
      outer.setAttribute('fill', wallCol);
      outer.setAttribute('class', 'ed-wall');
      const floor = r.octagon ? sv('polygon', { points: octPoints(r.x, r.z, r.w / 2).join(' ') }) : sv('rect', { x: r.x0, y: r.z0, width: r.w, height: r.d });
      floor.setAttribute('class', 'ed-floor' + (r.id === selRoom ? ' sel' : '') + (bad.has(r.id) ? ' bad' : '') + (data.rooms.length > 1 && !r.doors.length ? ' nodoor' : ''));
      const g = sv('g', { class: 'ed-room' + (r.id === draggingId ? ' dragging' : ''), 'data-room': r.id }, outer, floor, sv('title', {}, `${r.name}: anklicken zum Bearbeiten, ziehen zum Verschieben`));
      rooms.append(g);

      const fs = Math.max(0.55, Math.min(1.1, Math.min(r.w, r.d) / 7));
      labels.append(
        sv('text', { x: r.x, y: r.z - fs * 0.15, 'font-size': fs, class: 'ed-rname' }, r.name),
        sv('text', { x: r.x, y: r.z + fs * 0.95, 'font-size': fs * 0.6, class: 'ed-rsize' }, `${r.w} × ${r.d} m`));
    }

    // Türen: Durchbruch durch die Mauer zwischen zwei Räumen
    for (const dr of layout.doors) {
      const ns = dr.wallA === 'N' || dr.wallA === 'S';
      const wa = { N: dr.a.z0, S: dr.a.z1, W: dr.a.x0, O: dr.a.x1 }[dr.wallA];
      const dir = dr.wallA === 'S' || dr.wallA === 'O' ? 1 : -1;
      const lo = Math.min(wa, wa + dir * WALL) - 0.05, len = WALL + 0.1;
      doors.append(ns
        ? sv('rect', { x: dr.at - DOOR_W / 2, y: lo, width: DOOR_W, height: len, class: 'ed-door' })
        : sv('rect', { x: lo, y: dr.at - DOOR_W / 2, width: len, height: DOOR_W, class: 'ed-door' }));
    }

    // Hängeplätze
    const selSlot = selArt ? slotOfArt(selArt)?.key : null;
    for (const s of layout.slots) {
      const art = artOf(data.hangings[s.key]);
      const tx = -s.nz, tz = s.nx; // entlang der Wand
      const half = Math.min(s.maxW, 2.4) / 2;
      const inset = 0.12;
      const lx = s.x + s.nx * inset, lz = s.z + s.nz * inset;
      const T = 0.95, cx = s.x + s.nx * (0.25 + T / 2), cz = s.z + s.nz * (0.25 + T / 2);
      const cls = 'ed-slot' + (art ? ' full' : ' empty') + (s.key === selSlot ? ' sel' : '') + (pending?.fill === s.key ? ' sel' : '') + (pending?.hang && !art ? ' target' : '');
      const g = sv('g', { class: cls, 'data-slot': s.key },
        sv('line', { x1: lx - tx * half, y1: lz - tz * half, x2: lx + tx * half, y2: lz + tz * half, class: 'ed-slotline' }),
        sv('rect', { x: cx - T / 2, y: cz - T / 2, width: T, height: T, rx: 0.08, class: 'ed-tile' }),
        sv('title', {}, art ? `${art.title || 'Ohne Titel'} (${[art.initials, art.year].filter(Boolean).join(', ')}): anklicken zum Bearbeiten` : 'Freier Platz: anklicken oder ein Werk hierher ziehen'));
      if (art) {
        const url = thumbUrl(art);
        if (url) g.append(sv('image', { href: url, x: cx - T / 2 + 0.06, y: cz - T / 2 + 0.06, width: T - 0.12, height: T - 0.12, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'inset(0 round 0.05px)' }));
        if (art.kind === 'video') g.append(sv('text', { x: cx, y: cz + 0.14, class: 'ed-slotplay', 'font-size': 0.42 }, '▶'));
      } else {
        g.append(sv('text', { x: cx, y: cz + 0.2, class: 'ed-plus', 'font-size': 0.62 }, '+'));
      }
      slots.append(g);
    }

    svg.replaceChildren(rooms, doors, labels, slots);
    planHint.textContent = pending?.hang
      ? `Platz für „${artOf(pending.hang)?.title || 'Ohne Titel'}“ wählen: auf einen Platz klicken. Esc = abbrechen.`
      : pending?.fill
        ? 'Links in der Sammlung das Werk für diesen Platz anklicken. Esc = abbrechen.'
        : data.rooms.length
          ? 'Raum ziehen = verschieben · Platz (□) anklicken = Werk aufhängen · Mausrad = zoomen · leere Fläche ziehen = Ansicht verschieben'
          : 'Links eine Vorlage anklicken, um den ersten Raum hinzuzufügen.';
    planHint.classList.toggle('active', !!pending);
  }

  // ---------- Maus im Plan ----------
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const slotEl = e.target.closest('[data-slot]');
    const roomEl = e.target.closest('[data-room]');
    const p = toWorld(e);
    if (slotEl) { drag = { kind: 'slot', key: slotEl.dataset.slot, sx: e.clientX, sy: e.clientY }; return; }
    svg.setPointerCapture(e.pointerId);
    if (roomEl) {
      const r = roomOf(roomEl.dataset.room);
      drag = { kind: 'room', id: r.id, start: p, ox: r.x, oz: r.z, sx: e.clientX, sy: e.clientY, moved: false, before: snapshot() };
    } else {
      drag = { kind: 'pan', start: { x: e.clientX, y: e.clientY }, view: { ...view }, moved: false };
    }
  });

  let rafQueued = false;
  svg.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (drag.kind === 'pan') {
      const rect = svg.getBoundingClientRect();
      const k = view.w / rect.width;
      const dx = e.clientX - drag.start.x, dy = e.clientY - drag.start.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      view = { ...view, x: drag.view.x - dx * k, y: drag.view.y - dy * k };
      svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
      svg.classList.add('panning');
      return;
    }
    if (drag.kind !== 'room') return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return;
    drag.moved = true;
    svg.classList.add('moving');
    const p = toWorld(e);
    const r = roomOf(drag.id);
    const pr = placedRoom(drag.id);
    Object.assign(r, snapPos({ x: drag.ox + p.x - drag.start.x, z: drag.oz + p.z - drag.start.z, w: pr.w, d: pr.d }));
    if (!rafQueued) {
      rafQueued = true;
      requestAnimationFrame(() => { rafQueued = false; layout = planLayout(data.rooms); renderPlan(); });
    }
  });

  function endDrag(e) {
    const d = drag;
    drag = null;
    svg.classList.remove('panning', 'moving');
    if (!d) return;
    if (d.kind === 'slot') {
      if (e.type === 'pointerup' && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) slotClick(d.key);
      return;
    }
    if (d.kind === 'pan') {
      if (!d.moved && e.type === 'pointerup') {
        // Klick ins Leere: Auswahl aufheben
        if (selRoom) { selRoom = null; confirmRemove = false; renderSide(); }
        renderPlan();
      }
      return;
    }
    if (d.kind === 'room') {
      if (!d.moved) {
        selRoom = d.id; confirmRemove = false;
        if (!pending) setTab('raeume');
        renderSide(); renderPlan();
        return;
      }
      layout = planLayout(data.rooms);
      const r = roomOf(d.id);
      if (layout.overlaps.some((p) => p.includes(d.id))) {
        r.x = d.ox; r.z = d.oz;
        layout = planLayout(data.rooms);
        toast('Räume dürfen sich nicht überlappen. Der Raum ist zurück an seinem Platz.');
        renderPlan();
        return;
      }
      if (r.x === d.ox && r.z === d.oz) { renderPlan(); return; }
      pushUndo(d.before);
      selRoom = d.id;
      refresh();
      const pr = placedRoom(d.id);
      if (pr.doors.length) toast(`${pr.name}: ${plural(pr.doors.length, 'Tür', 'Türen')}.`, 2000);
    }
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = toWorld(e);
    zoomBy(Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), p.x, p.z);
  }, { passive: false });

  // Werk aus der Sammlung auf einen Platz ziehen
  svg.addEventListener('dragover', (e) => {
    const slotEl = e.target.closest?.('[data-slot]');
    if (slotEl && e.dataTransfer.types.includes('text/x-art')) {
      e.preventDefault();
      svg.querySelectorAll('.ed-slot.over').forEach((el) => el !== slotEl && el.classList.remove('over'));
      slotEl.classList.add('over');
    }
  });
  svg.addEventListener('dragleave', (e) => e.target.closest?.('[data-slot]')?.classList.remove('over'));
  svg.addEventListener('drop', (e) => {
    const slotEl = e.target.closest?.('[data-slot]');
    const id = e.dataTransfer.getData('text/x-art');
    if (!slotEl || !id) return;
    e.preventDefault();
    hangArt(id, slotEl.dataset.slot);
  });

  function slotClick(key) {
    const artId = data.hangings[key];
    if (pending?.hang) { hangArt(pending.hang, key); return; }
    if (artId) {
      pending = null; selArt = artId; showCats = false; setTab('werke');
      renderSide(); renderPlan();
      return;
    }
    pending = pending?.fill === key ? null : { fill: key };
    selArt = null; showCats = false; setTab('werke');
    renderSide(); renderPlan();
  }

  addEventListener('keydown', (e) => {
    if (tour) return;
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'Escape' && pending) { pending = null; renderSide(); renderPlan(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  });
  addEventListener('resize', () => renderPlan());

  // ---------- Rundgang (3D-Vorschau) ----------
  let tour = null;
  async function openTour(startRoom) {
    if (!data.rooms.length) { toast('Erst einen Raum hinzufügen.'); return; }
    const { startMuseum } = await import('../viewer.js');
    const box = h('div', { id: 'app', class: 'ed-tour' });
    document.body.append(box);
    const close = () => { tour?.stop(); box.remove(); tour = null; };
    tour = startMuseum(box, structuredClone(data), { startRoom, onExit: close });
  }

  // ---------- Los geht's ----------
  fitAll();
  renderSide();
  renderPlan();
  statusEl.textContent = '✓ Alles gespeichert';
  cleanupImages(data);

  // Für Tests im Browser
  window.__editor = { get data() { return data; }, get layout() { return layout; }, hangArt, addRoom, openTour, reset: () => { data = defaultData(); refresh(); } };
}

/** Eckpunkte eines regelmäßigen Achtecks mit Seitenabstand 2·f um (cx, cz). */
function octPoints(cx, cz, f) {
  const c = octChamfer(2 * f);
  return [[-f + c, -f], [f - c, -f], [f, -f + c], [f, f - c], [f - c, f], [-f + c, f], [-f, f - c], [-f, -f + c]].map(([x, z]) => [cx + x, cz + z]);
}
