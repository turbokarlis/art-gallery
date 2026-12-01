// Ein Raum des Museums, gebaut aus seiner Vorlage (siehe rooms.js).
// Stil historischer Gemäldegalerien: glatter Putz in einer Farbe, dunkler Holzsockel,
// Goldgesims, Messing-Absperrung, helles Fischgrätparkett, Kassettendecke oder Kuppel.
// Alle Kanten sind leicht abgerundet. Platzhalter, bis die eigenen Blender-Modelle fertig sind.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { herringbone, plaster, woodGrain, fabricNormal, toTexture, dataTexture, textSign, exitSign, ventGrille } from './textures.js';
import { ringGeometry, turnedLeg } from './shapes.js';
import { WALL_COLORS, DOOR_W, WALL, octChamfer } from './rooms.js';

const DADO = 0.85;        // Höhe des dunklen Sockels
export const RAIL_GAP = 0.6; // Abstand der Absperrung von der Wand
const DOOR_CASING = 0.22; // Breite der Türpilaster
const CORNER = 0.6;       // Abstand der Bilder von den Ecken
const TRACK_GAP = 1.35;   // Abstand der Stromschiene für die Strahler von der Wand

/** Quader mit leicht abgerundeten Kanten. */
function rbox(sx, sy, sz, mat, radius = 0.012) {
  const r = Math.min(radius, sx / 2.2, sy / 2.2, sz / 2.2);
  const m = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, r), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

// ---------- Gemeinsame Materialien (einmal für alle Räume) ----------
let M = null;
function materials(renderer) {
  if (M) return M;
  const pl = plaster();
  const plasterColor = toTexture(pl.color, renderer, [1, 1]);
  const plasterNormal = dataTexture(pl.normal, renderer, [2, 2]);
  const woodTex = toTexture(woodGrain(), renderer, [1, 1]);
  const woodCache = new Map();
  const wood = (repeatX = 1) => {
    const key = Math.round(repeatX * 4) / 4;
    if (!woodCache.has(key)) {
      const t = woodTex.clone(); t.repeat.set(Math.max(0.25, key), 1); t.needsUpdate = true;
      woodCache.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, metalness: 0 }));
    }
    return woodCache.get(key);
  };
  const wallMats = {};
  const wallMat = (color) => (wallMats[color] ||= new THREE.MeshStandardMaterial({
    color: WALL_COLORS[color], map: plasterColor, normalMap: plasterNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.93, vertexColors: true,
  }));
  M = {
    wood, wallMat,
    floorCanvas: herringbone(),
    darkWood: wood(1),
    moulding: new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.4 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a259, roughness: 0.32, metalness: 1 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb48d4c, roughness: 0.25, metalness: 1 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88 }),
    creamLight: new THREE.MeshStandardMaterial({ color: 0xf3ecdf, roughness: 0.9 }),
    cove: new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88, side: THREE.DoubleSide }),
    track: new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.45, metalness: 0.6 }),
    vent: new THREE.MeshStandardMaterial({ map: toTexture(ventGrille(), renderer), color: 0xb09a72, roughness: 0.45, metalness: 0.7 }),
    stone: new THREE.MeshStandardMaterial({ color: 0x8f8475, roughness: 0.3 }),
    detector: new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.6 }),
    marble: new THREE.MeshStandardMaterial({ color: 0x3d4a44, roughness: 0.22, metalness: 0.05 }),
    exit: new THREE.MeshBasicMaterial({ map: toTexture(exitSign(), renderer) }),
    exitBox: new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }),
  };
  return M;
}

function floorMaterial(renderer, sx, sz) {
  const t = toTexture(M.floorCanvas, renderer, [sx / 3, sz / 3]);
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI / 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.26, envMapIntensity: 1.4 });
}

/** Wände des Raums in lokalen Koordinaten (Raummitte = 0). */
function wallsOf(r) {
  const { w, d } = r;
  if (!r.octagon) {
    return [
      { side: 'N', cx: 0, cz: -d / 2, nx: 0, nz: 1, len: w },
      { side: 'O', cx: w / 2, cz: 0, nx: -1, nz: 0, len: d },
      { side: 'S', cx: 0, cz: d / 2, nx: 0, nz: -1, len: w },
      { side: 'W', cx: -w / 2, cz: 0, nx: 1, nz: 0, len: d },
    ].map((wl) => ({ ...wl, cornerInset: RAIL_GAP, ext: 0 }));
  }
  const s = w, c = octChamfer(s), a = s - 2 * c, h = s / 2, k = Math.SQRT1_2;
  const ins = RAIL_GAP * Math.tan(Math.PI / 8);
  return [
    { side: 'N', cx: 0, cz: -h, nx: 0, nz: 1 },
    { side: 'NO', cx: h - c / 2, cz: -h + c / 2, nx: -k, nz: k },
    { side: 'O', cx: h, cz: 0, nx: -1, nz: 0 },
    { side: 'SO', cx: h - c / 2, cz: h - c / 2, nx: -k, nz: -k },
    { side: 'S', cx: 0, cz: h, nx: 0, nz: -1 },
    { side: 'SW', cx: -h + c / 2, cz: h - c / 2, nx: k, nz: -k },
    { side: 'W', cx: -h, cz: 0, nx: 1, nz: 0 },
    { side: 'NW', cx: -h + c / 2, cz: -h + c / 2, nx: k, nz: k },
  ].map((wl) => ({ ...wl, len: a, cornerInset: ins, ext: 0.3 }));
}

/**
 * Baut einen Raum.
 * @param {THREE.Scene} scene
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} r  platzierter Raum aus placeRoom() mit eingetragenen Türen
 */
export function buildRoom(scene, renderer, r) {
  materials(renderer);
  const { w, d, h, cornice } = r;
  const root = new THREE.Group();
  root.position.set(r.x, 0, r.z);
  root.name = r.id;
  const blockers = [], solids = [], slots = [], floors = [];
  const wallMat = M.wallMat(r.color);
  const trackY = cornice - 0.2;

  // ---------- Wände ----------
  for (const wall of wallsOf(r)) {
    const g = new THREE.Group();
    g.position.set(wall.cx, 0, wall.cz);
    const theta = Math.atan2(wall.nx, wall.nz);
    g.rotation.y = theta;
    const cos = Math.cos(theta), sin = Math.sin(theta);
    const L = wall.len, LX = L + wall.ext;
    // Türen dieser Wand, umgerechnet auf die Länge entlang der Wand
    const doors = r.doors.filter((dr) => dr.wall === wall.side).map((dr) => {
      const isNS = dr.wall === 'N' || dr.wall === 'S';
      const px = isNS ? dr.at - r.x : wall.cx, pz = isNS ? wall.cz : dr.at - r.z;
      return { ...dr, offset: (px - wall.cx) * cos - (pz - wall.cz) * sin };
    }).sort((p, q) => p.offset - q.offset);

    // Glatter Putz mit Türöffnungen
    const shape = new THREE.Shape();
    shape.moveTo(-L / 2, 0); shape.lineTo(L / 2, 0); shape.lineTo(L / 2, h); shape.lineTo(-L / 2, h); shape.closePath();
    for (const dr of doors) {
      const hole = new THREE.Path();
      const x0 = dr.offset - DOOR_W / 2, x1 = dr.offset + DOOR_W / 2;
      hole.moveTo(x0, 0.001); hole.lineTo(x0, dr.h); hole.lineTo(x1, dr.h); hole.lineTo(x1, 0.001); hole.closePath();
      shape.holes.push(hole);
    }
    const sg = new THREE.ShapeGeometry(shape);
    // UVs in Metern (eine Putz-Kachel = 3 m), damit der Putz überall gleich groß wirkt
    const uv = sg.attributes.uv, pos = sg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + L / 2) / 3, pos.getY(i) / 3);
    // Nach oben hin etwas dunkler (das Licht fällt auf die Bilder, nicht auf die Wandkrone)
    const cols = [];
    for (let i = 0; i < pos.count; i++) {
      const v = 1 - 0.32 * THREE.MathUtils.smoothstep(pos.getY(i), 2.2, h);
      cols.push(v, v, v);
    }
    sg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const surface = new THREE.Mesh(sg, wallMat);
    surface.receiveShadow = true;
    g.add(surface); blockers.push(surface);

    // Abschnitte entlang der Wand zwischen Ecken und Türrahmen
    const spans = [];
    let a = -LX / 2, endA = 'corner';
    for (const dr of doors) {
      spans.push([a, dr.offset - DOOR_W / 2 - DOOR_CASING, endA, 'door']);
      a = dr.offset + DOOR_W / 2 + DOOR_CASING; endA = 'door';
    }
    spans.push([a, LX / 2, endA, 'corner']);

    for (const [sa, sb, eA, eB] of spans) {
      const len = sb - sa, mid = (sa + sb) / 2;
      if (len < 0.05) continue;
      const woodLong = M.wood(len / 3);
      put(g, rbox(len, DADO, 0.05, woodLong, 0.008), mid, DADO / 2, 0.025);      // Sockel aus dunklem Holz
      const panels = Math.max(1, Math.round(len / 1.6));                          // Füllungen im Sockel
      const pw = len / panels;
      if (pw > 0.5) for (let i = 0; i < panels; i++) {
        const p = new THREE.Mesh(ringGeometry(pw - 0.16, DADO - 0.26, pw - 0.26, DADO - 0.36, 0.018, 0.006), M.moulding);
        p.position.set(sa + pw * (i + 0.5), DADO / 2 + 0.02, 0.05);
        p.castShadow = true; p.receiveShadow = true;
        g.add(p);
      }
      put(g, rbox(len, 0.06, 0.08, woodLong, 0.02), mid, DADO + 0.01, 0.04);     // Abschlussleiste
      put(g, rbox(len, 0.014, 0.084, M.gold, 0.006), mid, DADO + 0.045, 0.042);   // feine Goldkante
      put(g, rbox(len, 0.13, 0.07, woodLong, 0.015), mid, 0.065, 0.035);          // Fußleiste

      // Messing-Absperrung: an Ecken so eingerückt, dass sie sich mit der Nachbarwand trifft
      const ra = eA === 'corner' ? -L / 2 + wall.cornerInset : sa;
      const rb = eB === 'corner' ? L / 2 - wall.cornerInset : sb;
      const rlen = rb - ra;
      if (rlen > 0.3) {
        const posts = Math.max(2, Math.round(rlen / 2.2) + 1);
        for (let i = 0; i < posts; i++) {
          const px = ra + (i / (posts - 1)) * rlen;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.8, 16), M.brass);
          post.position.set(px, 0.4, RAIL_GAP); post.castShadow = true;
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.025, 20), M.brass);
          foot.position.set(px, 0.0125, RAIL_GAP); foot.castShadow = true;
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), M.brass);
          knob.position.set(px, 0.81, RAIL_GAP);
          g.add(post, foot, knob);
        }
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, rlen, 16), M.brass);
        rail.rotation.z = Math.PI / 2;
        rail.position.set((ra + rb) / 2, 0.8, RAIL_GAP); rail.castShadow = true;
        g.add(rail);
        // Lüftungsgitter in langen Abschnitten, mittig in einer Füllung weit weg von den Pfosten
        if (len > 12) {
          const postX = Array.from({ length: posts }, (_, i) => ra + (i / (posts - 1)) * rlen);
          const centers = Array.from({ length: panels }, (_, i) => sa + pw * (i + 0.5));
          const gap = (cx) => Math.min(...postX.map((px) => Math.abs(px - cx)));
          const left = centers.filter((cx) => cx < mid - 1).sort((p, q) => gap(q) - gap(p))[0];
          if (left !== undefined) for (const vx of [left, 2 * mid - left]) g.add(buildVent(vx, DADO / 2 + 0.02));
        }
      }
    }

    // Gesims: dunkler Holzfries mit Goldprofilen, darüber eine helle Hohlkehle
    const woodFull = M.wood(LX / 3);
    put(g, rbox(LX, 0.035, 0.07, M.gold, 0.015), 0, cornice, 0.035);
    put(g, rbox(LX, 0.36, 0.055, woodFull, 0.01), 0, cornice + 0.2, 0.027);
    put(g, rbox(LX, 0.03, 0.09, M.gold, 0.014), 0, cornice + 0.12, 0.045);
    put(g, rbox(LX, 0.03, 0.09, M.gold, 0.014), 0, cornice + 0.28, 0.045);
    put(g, rbox(LX, 0.08, 0.13, M.gold, 0.035), 0, cornice + 0.42, 0.065);
    put(g, rbox(LX, 0.26, 0.04, M.cream), 0, cornice + 0.59, 0.02);
    const cove = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, LX, 24, 1, true, Math.PI, Math.PI / 2), M.cove);
    cove.rotation.z = Math.PI / 2;
    cove.position.set(0, cornice + 0.72, 0.26);
    cove.receiveShadow = true;
    g.add(cove);
    put(g, rbox(LX, 0.05, 0.3, M.gold, 0.02), 0, cornice + 1.0, 0.15);
    if (h - (cornice + 1.02) > 0.02) put(g, rbox(LX, h - (cornice + 1.02), 0.34, M.cream), 0, (cornice + 1.02 + h) / 2, 0.17);

    // Stromschiene für die Bilderstrahler, von der Decke abgehängt
    const tl = L - 2 * TRACK_GAP * (r.octagon ? 0.42 : 1);
    if (tl > 0.5) {
      put(g, new THREE.Mesh(new THREE.BoxGeometry(tl, 0.035, 0.035), M.track), 0, trackY, TRACK_GAP);
      const hangers = Math.max(2, Math.round(tl / 3) + 1);
      for (let i = 0; i < hangers; i++) {
        const hx = -tl / 2 + 0.1 + (i / (hangers - 1)) * (tl - 0.2);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, h - trackY, 6), M.track);
        rod.position.set(hx, (h + trackY) / 2, TRACK_GAP);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), M.track);
        cup.position.set(hx, h - 0.01, TRACK_GAP);
        g.add(rod, cup);
      }
    }

    for (const dr of doors) { const pf = buildDoor(g, dr, renderer, r); if (pf) floors.push(pf); }

    // Bildplätze in den freien Abschnitten (Abstand zu Ecken und Türen)
    const free = [];
    let fa = -L / 2 + CORNER;
    for (const dr of doors) { free.push([fa, dr.offset - DOOR_W / 2 - 0.62]); fa = dr.offset + DOOR_W / 2 + 0.62; }
    free.push([fa, L / 2 - CORNER]);
    for (const [s0, s1] of free) {
      const len = s1 - s0;
      if (len < 1.6) continue;
      const n = r.spacing ? Math.max(1, Math.floor(len / r.spacing)) : 1;
      const maxW = Math.min(r.maxW, len / n - 0.9);
      if (maxW < 0.7) continue;
      for (let i = 0; i < n; i++) {
        const off = s0 + len * (i + 0.5) / n;
        slots.push({
          room: r.id,
          x: r.x + wall.cx + off * cos, z: r.z + wall.cz - off * sin, nx: wall.nx, nz: wall.nz,
          maxW, maxH: n === 1 && len > 6 ? Math.min(r.maxH + 0.6, cornice - 2.6) : r.maxH,
          cornice, trackY, trackGap: TRACK_GAP,
        });
      }
    }

    root.add(g);
  }

  // ---------- Boden ----------
  let floorGeo;
  if (r.octagon) {
    const c = octChamfer(w), hw = w / 2;
    const fs = new THREE.Shape();
    const pts = [[-hw + c, -hw], [hw - c, -hw], [hw, -hw + c], [hw, hw - c], [hw - c, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]];
    fs.moveTo(pts[0][0], -pts[0][1]); for (const [px, pz] of pts.slice(1)) fs.lineTo(px, -pz); fs.closePath();
    floorGeo = new THREE.ShapeGeometry(fs);
    const uv = floorGeo.attributes.uv, pos = floorGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + hw) / w, (pos.getY(i) + hw) / w);
  } else floorGeo = new THREE.PlaneGeometry(w, d);
  const floor = new THREE.Mesh(floorGeo, floorMaterial(renderer, w, d));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.kind = 'floor';
  root.add(floor); floors.push(floor);

  // ---------- Decke ----------
  if (r.ceiling === 'kuppel') buildDome(root, r);
  else {
    const long = w >= d;
    let skies = [];
    if (r.ceiling === 'oberlicht' && r.benches === 2) skies = [-1, 1].map((sd) => long ? { x: sd * w * 0.25, z: 0, w: 5.6, d: 4.0 } : { x: 0, z: sd * d * 0.25, w: 4.0, d: 5.6 });
    else if (r.ceiling === 'oberlicht') skies = [long ? { x: 0, z: 0, w: 5.6, d: 3.6 } : { x: 0, z: 0, w: 3.6, d: 5.6 }];
    else if (r.ceiling === 'band') skies = [long ? { x: 0, z: 0, w: w - 6, d: 1.6 } : { x: 0, z: 0, w: 1.6, d: d - 6 }];
    buildCoffered(root, r, skies);
  }

  // ---------- Möbel ----------
  const turn = d > w;
  const benchSpots = r.benches === 2 ? [-1, 1].map((sd) => (turn ? [0, sd * d * 0.25] : [sd * w * 0.25, 0])) : r.benches ? [[0, 0]] : [];
  for (const [bx, bz] of benchSpots) {
    const center = buildBenches(renderer);
    center.group.position.set(bx, 0, bz);
    if (turn) center.group.rotation.y = Math.PI / 2;
    root.add(center.group);
    blockers.push(...center.blockers);
    solids.push({ x: r.x + bx, z: r.z + bz, hx: turn ? 1.4 : 1.8, hz: turn ? 1.8 : 1.4 });
  }
  if (r.pedestal) {
    // Sockel in der Mitte für eine spätere Skulptur
    const ped = new THREE.Group();
    put(ped, new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.12, 48), M.marble), 0, 0.06, 0);
    put(ped, new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.86, 48), M.marble), 0, 0.55, 0);
    put(ped, new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 48), M.marble), 0, 1.0, 0);
    put(ped, new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.012, 8, 48), M.gold), 0, 0.96, 0).rotation.x = Math.PI / 2;
    ped.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; blockers.push(o); } });
    root.add(ped);
    solids.push({ x: r.x, z: r.z, hx: 0.62, hz: 0.62, round: true });
  }

  // Rauchmelder an der Decke
  if (!r.octagon) for (const [sx, sz] of [[-w * 0.36, -d * 0.3], [w * 0.36, d * 0.3]]) {
    put(root, new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.04, 20), M.detector), sx, h - 0.02, sz);
  }

  // Was hoch oben unter der Decke hängt, wirft keine Schatten (sonst läge ein Gitter auf dem Boden)
  scene.add(root);
  scene.updateMatrixWorld(true);
  const wp = new THREE.Vector3();
  root.traverse((o) => { if (o.isMesh && o.getWorldPosition(wp).y > cornice - 1.1) o.castShadow = false; });

  return { root, room: r, floors, blockers, solids, slots };
}

/** Kassettendecke mit gerundeten Balken; skies = Oberlichter (lokal, achsparallel). */
function buildCoffered(root, r, skies) {
  const { w, d, h } = r;
  const cs = new THREE.Shape();
  cs.moveTo(-w / 2, -d / 2); cs.lineTo(w / 2, -d / 2); cs.lineTo(w / 2, d / 2); cs.lineTo(-w / 2, d / 2); cs.closePath();
  for (const s of skies) {
    const ch = new THREE.Path();
    ch.moveTo(s.x - s.w / 2, s.z - s.d / 2); ch.lineTo(s.x - s.w / 2, s.z + s.d / 2); ch.lineTo(s.x + s.w / 2, s.z + s.d / 2); ch.lineTo(s.x + s.w / 2, s.z - s.d / 2); ch.closePath();
    cs.holes.push(ch);
  }
  const ceil = new THREE.Mesh(new THREE.ShapeGeometry(cs), M.creamLight);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  root.add(ceil);

  const rise = 0.9;
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xf6efe2, roughness: 0.9, emissive: 0x2a251c });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xfff8ec });
  const mullion = new THREE.MeshStandardMaterial({ color: 0x5a4a36, roughness: 0.5, metalness: 0.4 });
  for (const s of skies) {
    // Lichtschacht mit hellen Seiten, oben Milchglas mit Sprossen, Goldrahmen um die Öffnung
    for (const [sx, sz, sw, ry] of [[0, -s.d / 2, s.w, 0], [0, s.d / 2, s.w, Math.PI], [-s.w / 2, 0, s.d, Math.PI / 2], [s.w / 2, 0, s.d, -Math.PI / 2]]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(sw, rise), sideMat);
      side.position.set(s.x + sx, h + rise / 2, s.z + sz); side.rotation.y = ry;
      root.add(side);
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.d), glassMat);
    glass.rotation.x = Math.PI / 2; glass.position.set(s.x, h + rise, s.z);
    root.add(glass);
    for (let x = -s.w / 2 + 0.7; x < s.w / 2 - 0.1; x += 0.7) put(root, new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, s.d), mullion), s.x + x, h + rise - 0.03, s.z);
    for (let z = -s.d / 2 + 0.6; z < s.d / 2 - 0.1; z += 0.6) put(root, new THREE.Mesh(new THREE.BoxGeometry(s.w, 0.05, 0.03), mullion), s.x, h + rise - 0.03, s.z + z);
    for (const [fx, fz, fw, fd] of [[0, -s.d / 2 - 0.08, s.w + 0.32, 0.16], [0, s.d / 2 + 0.08, s.w + 0.32, 0.16], [-s.w / 2 - 0.08, 0, 0.16, s.d], [s.w / 2 + 0.08, 0, 0.16, s.d]]) {
      put(root, rbox(fw, 0.22, fd, M.gold, 0.04), s.x + fx, h - 0.11, s.z + fz);
    }
  }

  // Balken: alle 2 m, aber nicht durch die Oberlichter
  const beamY = h - 0.1;
  const cut = (lo, hi, blocks) => {
    const out = []; let a = lo;
    for (const [b0, b1] of blocks.sort((p, q) => p[0] - q[0])) { if (b0 > a) out.push([a, Math.min(b0, hi)]); a = Math.max(a, b1); }
    if (a < hi) out.push([a, hi]);
    return out.filter(([p, q]) => q - p > 0.2);
  };
  const exp = 0.16;
  for (let x = -w / 2 + 2; x < w / 2 - 0.1; x += 2) {
    const blocks = skies.filter((s) => Math.abs(x - s.x) < s.w / 2 + exp).map((s) => [s.z - s.d / 2 - exp, s.z + s.d / 2 + exp]);
    for (const [z0, z1] of cut(-d / 2 + 0.34, d / 2 - 0.34, blocks)) {
      put(root, rbox(0.24, 0.2, z1 - z0, M.cream, 0.04), x, beamY, (z0 + z1) / 2);
      put(root, rbox(0.05, 0.015, z1 - z0, M.gold, 0.006), x, beamY - 0.103, (z0 + z1) / 2);
    }
  }
  for (let z = -d / 2 + 2; z < d / 2 - 0.1; z += 2) {
    const blocks = skies.filter((s) => Math.abs(z - s.z) < s.d / 2 + exp).map((s) => [s.x - s.w / 2 - exp, s.x + s.w / 2 + exp]);
    for (const [x0, x1] of cut(-w / 2 + 0.34, w / 2 - 0.34, blocks)) {
      put(root, rbox(x1 - x0, 0.2, 0.24, M.cream, 0.04), (x0 + x1) / 2, beamY, z);
      put(root, rbox(x1 - x0, 0.015, 0.05, M.gold, 0.006), (x0 + x1) / 2, beamY - 0.103, z);
    }
  }
  // Rosetten in den Kassetten
  const rosGeo = new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let x = -w / 2 + 1; x < w / 2; x += 2) for (let z = -d / 2 + 1; z < d / 2; z += 2) {
    if (skies.some((s) => Math.abs(x - s.x) < s.w / 2 + 0.3 && Math.abs(z - s.z) < s.d / 2 + 0.3)) continue;
    const ros = new THREE.Mesh(rosGeo, M.gold);
    ros.rotation.x = Math.PI; ros.position.set(x, h - 0.005, z);
    root.add(ros);
  }
}

/** Kuppel über dem Achteck: flacher Ring, Kuppelschale mit Goldringen, rundes Licht oben. */
function buildDome(root, r) {
  const { w, h } = r;
  const c = octChamfer(w), hw = w / 2;
  const R = hw - 0.35;
  const ring = new THREE.Shape();
  const pts = [[-hw + c, -hw], [hw - c, -hw], [hw, -hw + c], [hw, hw - c], [hw - c, hw], [-hw + c, hw], [-hw, hw - c], [-hw, -hw + c]];
  ring.moveTo(...pts[0]); for (const p of pts.slice(1)) ring.lineTo(...p); ring.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, R, 0, Math.PI * 2, true); ring.holes.push(hole);
  const flat = new THREE.Mesh(new THREE.ShapeGeometry(ring, 48), M.creamLight);
  flat.rotation.x = Math.PI / 2; flat.position.y = h;
  root.add(flat);
  // Kuppelschale (von innen sichtbar), oben offen für das Licht
  const rise = 3.6;
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xf1e8d8, roughness: 0.85, side: THREE.BackSide });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, 0.16, Math.PI / 2 - 0.16), domeMat);
  dome.scale.y = rise / R; dome.position.y = h;
  root.add(dome);
  // Goldringe
  for (const phi of [0, 0.55, 1.0]) {
    const tor = new THREE.Mesh(new THREE.TorusGeometry(R * Math.cos(phi) * 0.995, phi === 0 ? 0.06 : 0.035, 8, 96), M.gold);
    tor.rotation.x = Math.PI / 2; tor.position.y = h + rise * Math.sin(phi);
    root.add(tor);
  }
  // Rippen von unten nach oben
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const curve = new THREE.EllipseCurve(0, 0, R * 0.99, rise * 0.99, 0, Math.PI / 2 - 0.17, false);
    const pts2 = curve.getPoints(24).map((p) => new THREE.Vector3(Math.cos(ang) * p.x, h + p.y, Math.sin(ang) * p.x));
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 24, 0.04, 6), M.gold);
    root.add(rib);
  }
  // Oberes Rundfenster (Opaion)
  const oR = R * Math.sin(0.16) + 0.02;
  const op = new THREE.Mesh(new THREE.CircleGeometry(oR + 0.05, 48), new THREE.MeshBasicMaterial({ color: 0xfff8ec }));
  op.rotation.x = Math.PI / 2; op.position.y = h + rise + 0.05;
  root.add(op);
}

/** Tür: Pilaster, Gebälk, Giebel und Namenstafel auf dieser Seite; der Durchgang wird nur einmal gebaut. */
function buildDoor(g, dr, renderer, r) {
  const { offset } = dr, dw = DOOR_W, dh = dr.h;
  const fw = DOOR_CASING, depth = 0.16, dd = WALL;
  let passFloor = null;

  if (dr.owner) {
    // Laibung: der Durchgang durch die dicke Wand ist mit dunklem Holz verkleidet, mit Füllungen wie im Sockel
    const T = 0.05;
    for (const side of [-1, 1]) {
      const x = offset + side * (dw / 2 + T / 2);
      put(g, rbox(T, dh, dd + 0.04, M.moulding, 0.006), x, dh / 2, -dd / 2);
      const face = x - side * (T / 2);
      for (const [y0, y1] of [[0.12, DADO - 0.04], [DADO + 0.12, dh - 0.12]]) {
        const ph = y1 - y0;
        const p = new THREE.Mesh(ringGeometry(dd - 0.2, ph, dd - 0.3, ph - 0.1, 0.016, 0.005), M.moulding);
        p.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        p.position.set(face, (y0 + y1) / 2, -dd / 2);
        g.add(p);
      }
      put(g, rbox(0.03, 0.13, dd, M.darkWood, 0.008), face - side * 0.015, 0.065, -dd / 2);
      put(g, rbox(0.016, 0.014, dd, M.gold, 0.005), face - side * 0.008, DADO + 0.045, -dd / 2);
    }
    // Sturz mit einer Kassette
    put(g, rbox(dw + 2 * T, T, dd + 0.04, M.moulding, 0.006), offset, dh + T / 2, -dd / 2);
    const soffit = new THREE.Mesh(ringGeometry(dw - 0.2, dd - 0.2, dw - 0.32, dd - 0.32, 0.016, 0.005), M.moulding);
    soffit.rotation.x = Math.PI / 2;
    soffit.position.set(offset, dh, -dd / 2);
    g.add(soffit);
    // Boden: Parkett läuft durch, an beiden Enden eine Schwelle aus hellem Stein
    const revealFloor = new THREE.Mesh(new THREE.PlaneGeometry(dw, dd), floorMaterial(renderer, dw, dd));
    revealFloor.rotation.x = -Math.PI / 2; revealFloor.position.set(offset, 0.002, -dd / 2); revealFloor.receiveShadow = true;
    revealFloor.userData.kind = 'floor';
    passFloor = revealFloor;
    g.add(revealFloor);
    for (const z of [-0.05, -dd + 0.05]) put(g, rbox(dw, 0.008, 0.09, M.stone, 0.003), offset, 0.004, z);
  }

  // Rahmen: Pilaster mit Profil, Gebälk
  for (const side of [-1, 1]) {
    const px = offset + side * (dw / 2 + fw / 2);
    put(g, rbox(fw, dh, depth, M.darkWood, 0.02), px, dh / 2, depth / 2);
    put(g, rbox(fw - 0.07, dh - 0.3, 0.02, M.darkWood, 0.006), px, dh / 2, depth + 0.01);
    put(g, rbox(fw + 0.05, 0.14, depth + 0.04, M.darkWood, 0.03), px, 0.07, (depth + 0.04) / 2);
  }
  const archW = dw + fw * 2;
  put(g, rbox(archW + 0.06, 0.32, depth + 0.03, M.darkWood, 0.02), offset, dh + 0.16, (depth + 0.03) / 2);
  put(g, rbox(archW + 0.1, 0.035, depth + 0.06, M.gold, 0.014), offset, dh + 0.33, (depth + 0.06) / 2);
  put(g, rbox(archW + 0.22, 0.09, depth + 0.1, M.darkWood, 0.03), offset, dh + 0.395, (depth + 0.1) / 2);

  // Giebel nur bei hohen Türen (in niedrigen Räumen ist dafür kein Platz)
  if (dr.tall) {
    const half = (archW + 0.22) / 2;
    const tri = new THREE.Shape();
    tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, 0.52); tri.closePath();
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }), M.darkWood);
    ped.position.set(offset, dh + 0.46, 0.02); ped.castShadow = true;
    g.add(ped);
    const inner = new THREE.Shape(); const ih = half - 0.26, ihh = 0.52 * (ih / half);
    inner.moveTo(-ih, 0); inner.lineTo(ih, 0); inner.lineTo(0, ihh); inner.closePath();
    const pedGold = new THREE.Mesh(new THREE.ExtrudeGeometry(inner, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2 }), M.gold);
    pedGold.position.set(offset, dh + 0.54, 0.13);
    g.add(pedGold);
    // Notausgang-Schild darüber
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), M.exit);
    exit.position.set(offset, dh + 1.35, 0.03);
    put(g, rbox(0.54, 0.23, 0.05, M.exitBox, 0.01), offset, dh + 1.35, 0.0);
    g.add(exit);
  }

  // Namenstafel auf dem Türsturz: zeigt, welcher Raum hinter der Tür liegt
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.22),
    new THREE.MeshStandardMaterial({ map: toTexture(textSign(dr.other.name.toUpperCase(), { w: 896, h: 132 }), renderer), roughness: 0.5 }),
  );
  sign.position.set(offset, dh + 0.16, depth + 0.032);
  g.add(sign);
  return passFloor;
}

/** Podest mit zwei Sofas Rücken an Rücken. */
function buildBenches(renderer) {
  const { darkWood, moulding, gold } = M;
  const group = new THREE.Group();
  const blockers = [];
  const fabric = new THREE.MeshStandardMaterial({
    color: 0x74828f, roughness: 0.96,
    normalMap: dataTexture(fabricNormal(), renderer, [6, 6]), normalScale: new THREE.Vector2(0.5, 0.5),
  });
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // Podest: Korpus, Sockelleiste, überstehende Platte, Füllungen an den Seiten
  const body = put(group, shadowed(new THREE.Mesh(new RoundedBoxGeometry(3.1, 0.66, 0.84, 3, 0.02), darkWood)), 0, 0.43, 0);
  put(group, shadowed(new THREE.Mesh(new RoundedBoxGeometry(3.24, 0.1, 0.98, 3, 0.03), darkWood)), 0, 0.05, 0);
  const top = put(group, shadowed(new THREE.Mesh(new RoundedBoxGeometry(3.3, 0.06, 1.04, 3, 0.025), darkWood)), 0, 0.79, 0);
  put(group, shadowed(new THREE.Mesh(new RoundedBoxGeometry(3.28, 0.012, 1.02, 2, 0.005), gold)), 0, 0.755, 0);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const p = shadowed(new THREE.Mesh(ringGeometry(0.92, 0.46, 0.8, 0.34, 0.02, 0.008), moulding));
      p.position.set(-1.0 + i * 1.0, 0.43, side * 0.42);
      if (side < 0) p.rotation.y = Math.PI;
      group.add(p);
    }
  }
  blockers.push(body, top);

  // Sofas mit Polsterkissen, gerollten Armlehnen und gedrechselten Beinen
  for (const side of [-1, 1]) {
    const sofa = new THREE.Group();
    const frame = shadowed(new THREE.Mesh(new RoundedBoxGeometry(2.36, 0.12, 0.64, 3, 0.04), darkWood));
    frame.position.set(0, 0.3, 0);
    const seatL = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.16, 0.6, 4, 0.07), fabric));
    seatL.position.set(-0.55, 0.43, 0.01);
    const seatR = seatL.clone(); seatR.position.x = 0.55;
    const backrest = shadowed(new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.48, 0.18, 4, 0.08), fabric));
    backrest.position.set(0, 0.68, -0.25); backrest.rotation.x = -0.12;
    sofa.add(frame, seatL, seatR, backrest);
    for (const ax of [-1.14, 1.14]) {
      const arm = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.24, 0.6, 3, 0.05), fabric));
      arm.position.set(ax, 0.47, 0);
      const roll = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.62, 24), fabric));
      roll.rotation.x = Math.PI / 2;
      roll.position.set(ax + Math.sign(ax) * 0.02, 0.6, 0);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), gold);
      cap.position.set(ax + Math.sign(ax) * 0.02, 0.6, 0.312);
      sofa.add(arm, roll, cap);
      for (const lz of [-0.25, 0.25]) {
        const leg = shadowed(new THREE.Mesh(turnedLeg(0.24, 0.032), darkWood));
        leg.position.set(ax * 0.97, 0, lz);
        sofa.add(leg);
      }
    }
    sofa.position.z = side * 0.95;
    sofa.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sofa);
    blockers.push(seatL, seatR, backrest);
  }
  return { group, blockers };
}

/** Messing-Lüftungsgitter, bündig in eine Sockelfüllung eingesetzt (Vorderseite des Sockels bei z = 0.05). */
function buildVent(x, y) {
  const ventMat = M.vent, brass = M.brass;
  const v = new THREE.Group();
  const W = 0.62, H = 0.28;
  const frame = new THREE.Mesh(ringGeometry(W + 0.05, H + 0.05, W, H, 0.012, 0.004), brass);
  frame.position.set(0, 0, 0.05);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ color: 0x0c0907 }));
  back.position.set(0, 0, 0.051);
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(W, H), ventMat);
  grille.position.set(0, 0, 0.056);
  grille.material.transparent = false;
  v.add(back, grille, frame);
  v.position.set(x, y, 0);
  return v;
}
