// Speicher für das Museum: Grundriss, Kunstwerk-Sammlung, Kategorien und was wo hängt.
//
// Im Moment wird alles im Browser gespeichert (localStorage für die Daten, IndexedDB
// für die Bilder). Sobald Cloudflare eingerichtet ist, ersetzen loadData/saveData/putImage
// diese Datei durch Aufrufe an /api/… und R2. Der Rest des Codes bleibt gleich.
import { MUSEUM, planLayout } from './rooms.js';
import { ARTWORKS } from './data.js';

/**
 * @typedef {Object} MuseumData
 * @property {number} version
 * @property {{id:string,type:string,name:string,x:number,z:number,turned?:boolean}[]} rooms
 * @property {{id:string,name:string}[]} categories   frei wählbare Kategorien (Dateityp ist fest eingebaut)
 * @property {StoredArtwork[]} artworks
 * @property {Record<string,string>} hangings         Hängeplatz-Kennung -> Werk-id
 *
 * @typedef {Object} StoredArtwork
 * @property {string} id
 * @property {'bild'|'video'} kind
 * @property {string} title
 * @property {string} initials
 * @property {string} year
 * @property {string} [medium]
 * @property {string} [size]
 * @property {string} [description]
 * @property {string} image      "sample:<name>", "idb:<id>" oder eine Adresse
 * @property {string} [thumb]    kleines Vorschaubild, gleiche Schreibweise
 * @property {string} [youtube]  Video-Kennung bei YouTube
 * @property {Record<string,string>} tags  Kategorie-id -> Wert, z. B. { klasse: "6B" }
 * @property {boolean} [example]
 */

const KEY = 'gallerie:museum:v1';
export const KIND_LABEL = { bild: 'Bild', video: 'Video' };

// ---------- Beispieldaten ----------
const SAMPLE_URLS = Object.fromEntries(ARTWORKS.map((a) => [a.id, a.image]));

export function defaultData() {
  const artworks = ARTWORKS.map((a) => ({
    id: a.id, kind: 'bild', title: a.title, initials: a.initials, year: a.year,
    medium: a.medium, size: a.size, description: a.description,
    image: `sample:${a.id}`, tags: { klasse: a.klasse }, example: true,
  }));
  const rooms = MUSEUM.map((r) => ({ ...r }));
  // Jedes Beispielbild hängt einmal, verteilt auf die ersten Räume ab der Eingangshalle
  const { slots } = planLayout(rooms);
  const hangings = {};
  const byRoom = rooms.map((r) => slots.filter((s) => s.room === r.id));
  let i = 0;
  for (const list of byRoom) {
    for (let k = 0; k < list.length && i < artworks.length; k += 2) hangings[list[k].key] = artworks[i++].id;
    if (i >= artworks.length) break;
  }
  return { version: 1, rooms, categories: [{ id: 'klasse', name: 'Klasse' }], artworks, hangings };
}

// ---------- Daten laden und speichern ----------
let memory = null; // falls der Browser nichts speichern darf

/** @returns {MuseumData} */
export function loadData() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch { /* privates Fenster o. Ä. */ }
  return memory ? structuredClone(memory) : defaultData();
}

/** @returns {boolean} true = dauerhaft gespeichert */
export function saveData(data) {
  memory = structuredClone(data);
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function hasSavedData() {
  try { return !!localStorage.getItem(KEY); } catch { return !!memory; }
}

function normalize(d) {
  const base = defaultData();
  return {
    version: 1,
    rooms: Array.isArray(d.rooms) ? d.rooms : base.rooms,
    categories: Array.isArray(d.categories) ? d.categories : base.categories,
    artworks: Array.isArray(d.artworks) ? d.artworks.map((a) => ({ tags: {}, kind: 'bild', ...a })) : [],
    hangings: d.hangings && typeof d.hangings === 'object' ? d.hangings : {},
  };
}

// ---------- Bilder (IndexedDB) ----------
const memImages = new Map();
let dbPromise = null;
function db() {
  dbPromise ||= new Promise((resolve) => {
    try {
      const req = indexedDB.open('gallerie', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('images');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}
async function idb(mode, fn) {
  const d = await db();
  if (!d) return null;
  return new Promise((resolve) => {
    try {
      const tx = d.transaction('images', mode);
      const req = fn(tx.objectStore('images'));
      tx.oncomplete = () => resolve(req?.result ?? null);
      tx.onerror = tx.onabort = () => resolve(null);
    } catch { resolve(null); }
  });
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Speichert ein Bild und liefert die Schreibweise für art.image ("idb:<id>"). */
export async function putImage(blob) {
  const id = newId();
  memImages.set(id, blob);
  await idb('readwrite', (s) => s.put(blob, id));
  return `idb:${id}`;
}

const urlCache = new Map();
/** Macht aus "sample:…", "idb:…" oder einer Adresse etwas, das <img> und three.js laden können. */
export async function imageSrc(ref) {
  if (!ref) return '';
  if (ref.startsWith('sample:')) return SAMPLE_URLS[ref.slice(7)] || '';
  if (!ref.startsWith('idb:')) return ref;
  if (urlCache.has(ref)) return urlCache.get(ref);
  const id = ref.slice(4);
  const blob = memImages.get(id) || (await idb('readonly', (s) => s.get(id)));
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  urlCache.set(ref, url);
  return url;
}

/** Löscht Bilder, die kein Werk mehr braucht. */
export async function cleanupImages(data) {
  const used = new Set(data.artworks.flatMap((a) => [a.image, a.thumb]).filter((r) => r?.startsWith('idb:')).map((r) => r.slice(4)));
  const keys = (await idb('readonly', (s) => s.getAllKeys())) || [];
  const unused = keys.filter((k) => !used.has(k));
  if (unused.length) await idb('readwrite', (s) => { for (const k of unused) s.delete(k); });
}

/** Verkleinert ein Foto für das Museum (lange Seite höchstens 2400 px) und macht ein Vorschaubild. */
export async function prepareImage(file) {
  let bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp && isHeic(file)) {
    const c = await heicToCanvas(file);
    if (c) bmp = await createImageBitmap(c).catch(() => null);
  }
  if (!bmp) {
    throw new Error(isHeic(file)
      ? 'Dieses iPhone-Foto (HEIC) ließ sich nicht umwandeln. Bitte am iPhone unter Einstellungen › Kamera › Formate „Maximale Kompatibilität“ wählen oder das Foto als JPG exportieren.'
      : 'Diese Datei ist kein Bild, das der Browser lesen kann. Bitte JPG oder PNG verwenden.');
  }
  const scaled = async (max, quality) => {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); // durchsichtige PNGs auf Weiß
    x.drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  };
  const full = await scaled(2400, 0.88);
  const thumb = await scaled(360, 0.8);
  bmp.close?.();
  return { full, thumb };
}

// ---------- iPhone-Fotos (HEIC) ----------
// Nur Safari kann HEIC selbst lesen. Für alle anderen Browser steckt ein Umwandler (libheif) im
// Editor selbst; er wird erst beim ersten iPhone-Foto geladen, aus keiner fremden Adresse.
export const isHeic = (f) => /^image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name || '');
let heifLib = null;
async function libheif() {
  heifLib ||= import('libheif-js/libheif/libheif.js').then(async (m) => {
    const factory = m.default || m;
    const lib = await factory();
    return lib;
  });
  return heifLib;
}
/** Wandelt ein HEIC-Foto in ein Canvas um (oder null). */
async function heicToCanvas(file) {
  try {
    const lib = await libheif();
    const images = new lib.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
    if (!images?.length) return null;
    const img = images[0];
    const w = img.get_width(), h = img.get_height();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const target = ctx.createImageData(w, h);
    const ok = await new Promise((res) => img.display(target, (d) => res(d)));
    img.free?.();
    if (!ok) return null;
    ctx.putImageData(target, 0, 0);
    return c;
  } catch (e) {
    console.warn('HEIC-Umwandlung fehlgeschlagen', e);
    return null;
  }
}

// ---------- YouTube ----------
/** Holt die Video-Kennung aus einem YouTube-Link (oder nimmt sie direkt). */
export function youtubeId(text) {
  const s = (text || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') return valid(u.pathname.slice(1));
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (u.searchParams.get('v')) return valid(u.searchParams.get('v'));
      const m = u.pathname.match(/\/(embed|shorts|live|v)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch { /* kein Link */ }
  return null;
}
const valid = (id) => (/^[\w-]{11}/.test(id) ? id.slice(0, 11) : null);
export const youtubeThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youtubeEmbed = (id) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
