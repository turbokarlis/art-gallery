// Raum-Vorlagen und der Grundriss des Museums.
// Jeder Raum hat ein festes Maß. Türen werden NICHT von Hand gesetzt: Wo zwei Räume
// Wand an Wand liegen (genau eine Mauerstärke Abstand), entsteht automatisch eine Tür
// in der Mitte der gemeinsamen Wand.

/** Mauerstärke zwischen zwei Räumen (m). Entspricht der Tiefe des Türdurchgangs. */
export const WALL = 1.0;
/** Türöffnung (m). Hohe Türen nur, wenn beide Räume hoch genug sind. */
export const DOOR_W = 1.8;
export const DOOR_H_TALL = 3.7;
export const DOOR_H_LOW = 2.8;
/** Kürzeste gemeinsame Wand, auf die noch eine Tür mit Rahmen passt (m). */
export const MIN_SHARED = 2.9;

export const WALL_COLORS = {
  gruen: 0x2c5a4b,
  blau: 0x1f2f5c,
  rot: 0xb5432a,
  grau: 0x9a9ea3,
  marmor: 0xb8a98a,
};

/**
 * Raum-Vorlagen. w = Breite (Ost-West), d = Tiefe (Nord-Süd), h = Raumhöhe,
 * cornice = Unterkante des Gesimses, spacing = Abstand der Bildplätze,
 * maxW/maxH = größtes Bild, ceiling = Art der Decke.
 */
export const ROOM_TYPES = {
  saal:     { label: 'Großer Saal',     w: 14, d: 10, h: 7,   cornice: 5.4, spacing: 4.2, maxW: 2.6, maxH: 2.3, color: 'gruen',  ceiling: 'oberlicht', benches: 1 },
  prunk:    { label: 'Prunksaal',       w: 22, d: 12, h: 8.5, cornice: 6.6, spacing: 4.0, maxW: 3.0, maxH: 2.6, color: 'rot',    ceiling: 'oberlicht', benches: 2 },
  kuppel:   { label: 'Kuppelsaal',      w: 12, d: 12, h: 7.5, cornice: 6.0, spacing: 0,   maxW: 3.0, maxH: 2.4, color: 'marmor', ceiling: 'kuppel', octagon: true, pedestal: true },
  galerie:  { label: 'Galerie',         w: 20, d: 5,  h: 5.5, cornice: 4.4, spacing: 2.2, maxW: 1.5, maxH: 1.6, color: 'rot',    ceiling: 'band' },
  langkab:  { label: 'Langes Kabinett', w: 10, d: 6,  h: 4.5, cornice: 3.3, spacing: 2.2, maxW: 1.5, maxH: 1.2, color: 'grau',   ceiling: 'kassetten' },
  kabinett: { label: 'Kabinett',        w: 6,  d: 6,  h: 4.5, cornice: 3.3, spacing: 2.0, maxW: 1.3, maxH: 1.2, color: 'blau',   ceiling: 'kassetten' },
  eingang:  { label: 'Eingangshalle',   w: 12, d: 8,  h: 7,   cornice: 5.4, spacing: 3.0, maxW: 2.2, maxH: 2.0, color: 'marmor', ceiling: 'kassetten' },
  flur:     { label: 'Durchgang',       w: 8,  d: 4,  h: 4.5, cornice: 3.3, spacing: 2.0, maxW: 1.2, maxH: 1.0, color: 'grau',   ceiling: 'kassetten' },
};

/**
 * Der Grundriss: welche Räume wo stehen. x/z = Raummitte in Metern (x nach Osten, z nach Süden).
 * turned = um 90° gedreht (Breite und Tiefe getauscht).
 * name = frei wählbarer Name; steht auf der Tafel über jeder Tür, die in diesen Raum führt.
 * Später stellt die Lehrerin das im Editor zusammen.
 */
export const MUSEUM = [
  { id: 'eingang',  type: 'eingang',  name: 'Eingangshalle', x: 0,   z: 30 },
  { id: 'kuppel',   type: 'kuppel',   name: 'Kuppelsaal',    x: 0,   z: 19 },
  { id: 'prunk',    type: 'prunk',    name: 'Prunksaal',     x: 0,   z: 6 },
  { id: 'saal1',    type: 'saal',     name: 'Saal I',        x: -14, z: 19 },
  { id: 'langkab',  type: 'langkab',  name: 'Kabinett I',    x: -27, z: 19 },
  { id: 'flur',     type: 'flur',     name: 'Durchgang',     x: 11,  z: 19 },
  { id: 'galerie',  type: 'galerie',  name: 'Galerie',       x: 26,  z: 19 },
  { id: 'kabinett', type: 'kabinett', name: 'Kabinett II',   x: 40,  z: 19 },
];

/** Abschrägung eines regelmäßigen Achtecks mit Seitenabstand s. */
export const octChamfer = (s) => s / (2 + Math.SQRT2);

/** Setzt Typ, Maße (gedreht) und Grenzen eines platzierten Raums zusammen. */
export function placeRoom(p) {
  const t = ROOM_TYPES[p.type];
  const w = p.turned ? t.d : t.w, d = p.turned ? t.w : t.d;
  return { ...t, ...p, name: p.name || t.label, w, d, x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2, doors: [] };
}

/** Wandabschnitte, an denen eine Tür möglich ist: [Wand, von, bis] in Weltkoordinaten entlang der Wand. */
function doorableSides(r) {
  if (r.octagon) {
    const half = r.w / 2 - octChamfer(r.w); // halbe Länge einer geraden Seite
    return { N: [r.x - half, r.x + half], S: [r.x - half, r.x + half], W: [r.z - half, r.z + half], O: [r.z - half, r.z + half] };
  }
  return { N: [r.x0, r.x1], S: [r.x0, r.x1], W: [r.z0, r.z1], O: [r.z0, r.z1] };
}

/**
 * Findet alle Stellen, an denen zwei Räume Wand an Wand liegen, und setzt dort eine Tür.
 * Jede Tür wird in beiden Räumen eingetragen: { wall, at (Weltkoordinate entlang der Wand), h, other, owner }.
 */
export function computeDoors(rooms) {
  const near = (a, b) => Math.abs(a - b) < 0.05;
  const doors = [];
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i], b = rooms[j];
      const sa = doorableSides(a), sb = doorableSides(b);
      let pair = null;
      if (near(b.x0 - a.x1, WALL)) pair = ['O', 'W', a.x1, sa.O, sb.W];
      else if (near(a.x0 - b.x1, WALL)) pair = ['W', 'O', a.x0, sa.W, sb.O];
      else if (near(b.z0 - a.z1, WALL)) pair = ['S', 'N', a.z1, sa.S, sb.N];
      else if (near(a.z0 - b.z1, WALL)) pair = ['N', 'S', a.z0, sa.N, sb.S];
      if (!pair) continue;
      const [wa, wb, , ra, rb] = pair;
      const lo = Math.max(ra[0], rb[0]), hi = Math.min(ra[1], rb[1]);
      if (hi - lo < MIN_SHARED) continue;
      const at = Math.round(((lo + hi) / 2) * 10) / 10;
      const tall = a.cornice >= 5 && b.cornice >= 5;
      const door = { at, h: tall ? DOOR_H_TALL : DOOR_H_LOW, tall, a, b };
      a.doors.push({ wall: wa, at, h: door.h, tall, other: b, owner: true });
      b.doors.push({ wall: wb, at, h: door.h, tall, other: a, owner: false });
      doors.push({ ...door, wallA: wa });
    }
  }
  return doors;
}

/** Liefert Paare von Räumen, die sich überschneiden oder ohne Mauer dazwischen aneinanderstoßen. */
export function checkOverlaps(rooms) {
  const bad = [];
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
    const a = rooms[i], b = rooms[j];
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    if (ox > -WALL + 0.01 && oz > -WALL + 0.01) bad.push([a.id, b.id]);
  }
  return bad;
}
