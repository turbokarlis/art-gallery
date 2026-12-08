// Baut das ganze Museum aus dem Grundriss: Räume, automatische Türen, begehbare Flächen, Wege.
import { MUSEUM, placeRoom, computeDoors, checkOverlaps, WALL, DOOR_W } from './rooms.js';
import { buildRoom, RAIL_GAP } from './room.js';

export const RADIUS = 0.4; // halbe Körperbreite beim Gehen

export function buildMuseum(scene, renderer, layout = MUSEUM) {
  const rooms = layout.map(placeRoom);
  const bad = checkOverlaps(rooms);
  if (bad.length) console.warn('Räume überschneiden sich:', bad.map((p) => p.join(' / ')).join(', '));
  const doors = computeDoors(rooms);

  const built = rooms.map((r) => buildRoom(scene, renderer, r));
  const m = RAIL_GAP + RADIUS; // so weit bleibt man von der Wand weg (Absperrung)

  // Begehbare Flächen: das Innere jedes Raums (ohne Streifen hinter der Absperrung) und die Türdurchgänge
  const regions = rooms.map((r) => r.octagon
    ? { room: r, inside: (x, z) => inOct(x - r.x, z - r.z, r.w / 2 - m) }
    : { room: r, inside: (x, z) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m });
  const passages = doors.map((dr) => {
    const half = DOOR_W / 2 - RADIUS;
    const ns = dr.wallA === 'N' || dr.wallA === 'S';
    // Wandflucht von Raum a und Raum b
    const wa = { N: dr.a.z0, S: dr.a.z1, W: dr.a.x0, O: dr.a.x1 }[dr.wallA];
    const dir = dr.wallA === 'S' || dr.wallA === 'O' ? 1 : -1;
    const lo = Math.min(wa - dir * (m + 0.05), wa + dir * (WALL + m + 0.05));
    const hi = Math.max(wa - dir * (m + 0.05), wa + dir * (WALL + m + 0.05));
    const inside = ns
      ? (x, z) => Math.abs(x - dr.at) < half && z > lo && z < hi
      : (x, z) => Math.abs(z - dr.at) < half && x > lo && x < hi;
    // Wegpunkte: je einer vor der Tür auf beiden Seiten
    const pa = ns ? { x: dr.at, z: wa - dir * 1.4 } : { x: wa - dir * 1.4, z: dr.at };
    const pb = ns ? { x: dr.at, z: wa + dir * (WALL + 1.4) } : { x: wa + dir * (WALL + 1.4), z: dr.at };
    return { door: dr, inside, pa, pb };
  });

  const walkable = (x, z) => regions.some((g) => g.inside(x, z)) || passages.some((p) => p.inside(x, z));
  const roomAt = (x, z) => rooms.find((r) => r.octagon
    ? inOct(x - r.x, z - r.z, r.w / 2)
    : x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) || null;

  const solids = built.flatMap((b) => b.solids);

  /** Fügt Umwege um Möbel ein, die auf der geraden Linie zwischen zwei Wegpunkten stehen. */
  function avoid(from, pts) {
    const out = [];
    let a = from;
    for (const b of pts) {
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
      if (len > 0.01) {
        const ux = dx / len, uz = dz / len, px = -uz, pz = ux;
        const hits = solids.map((s) => {
          const c = RADIUS + 0.35;
          const along = (s.x - a.x) * ux + (s.z - a.z) * uz;
          const side = (s.x - a.x) * px + (s.z - a.z) * pz;
          const extU = s.hx * Math.abs(ux) + s.hz * Math.abs(uz) + c;
          const extP = s.hx * Math.abs(px) + s.hz * Math.abs(pz) + c;
          return { s, along, side, extU, extP };
        }).filter((h) => Math.abs(h.side) < h.extP && h.along > -h.extU && h.along < len + h.extU).sort((p, q) => p.along - q.along);
        for (const h of hits) {
          const sign = h.side > 0 ? -1 : 1; // auf der Seite vorbei, auf der mehr Platz ist
          for (const t of [-1, 1]) {
            const k = h.along + t * h.extU;
            out.push({ x: a.x + ux * k + px * (h.side + sign * h.extP), z: a.z + uz * k + pz * (h.side + sign * h.extP), via: true });
          }
        }
      }
      out.push(b);
      a = b;
    }
    return out;
  }

  /** Weg von a nach b: Wegpunkte durch die Türen (Breitensuche über die Räume), um Möbel herum. */
  function route(from, to) {
    return avoid(from, roomRoute(from, to));
  }

  function roomRoute(from, to) {
    const ra = roomAt(from.x, from.z), rb = roomAt(to.x, to.z);
    if (!ra || !rb || ra === rb) return [to];
    const prev = new Map([[ra, null]]);
    const queue = [ra];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === rb) break;
      for (const p of passages) {
        const { a, b } = p.door;
        const next = a === cur ? b : b === cur ? a : null;
        if (next && !prev.has(next)) { prev.set(next, { room: cur, p }); queue.push(next); }
      }
    }
    if (!prev.has(rb)) return [to];
    const pts = [to];
    for (let cur = rb; prev.get(cur); cur = prev.get(cur).room) {
      const { room, p } = prev.get(cur);
      const fromA = p.door.a === room;
      pts.unshift(fromA ? p.pb : p.pa);
      pts.unshift(fromA ? p.pa : p.pb);
    }
    return pts;
  }

  return {
    rooms, doors, built, walkable, roomAt, route,
    floors: built.flatMap((b) => b.floors),
    blockers: built.flatMap((b) => b.blockers),
    solids,
    slots: built.flatMap((b) => b.slots),
  };
}

/** Liegt (x, z) in einem regelmäßigen Achteck mit Seitenabstand 2·f um den Ursprung? */
function inOct(x, z, f) {
  const ax = Math.abs(x), az = Math.abs(z);
  return ax <= f && az <= f && (ax + az) / Math.SQRT2 <= f;
}
