// Der erste Raum: ein Saal im Stil historischer Gemäldegalerien.
// Schlicht und edel: glatter Putz in einer Farbe, dunkler Holzsockel, Goldgesims,
// Messing-Absperrung, helles Fischgrätparkett, Kassettendecke mit Oberlicht.
// Alle Kanten sind leicht abgerundet; Licht mit weichen Schatten.
// Platzhalter, bis die eigenen Blender-Modelle fertig sind.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { herringbone, plaster, woodGrain, fabricNormal, toTexture, dataTexture } from './textures.js';
import { ringGeometry, turnedLeg } from './shapes.js';

export const ROOM = { w: 14, d: 10, h: 6 };

/** Wandfarben für spätere Raum-Vorlagen. */
export const WALL_COLORS = {
  gruen: 0x2c5a4b,
  blau: 0x1f2f5c,
  rot: 0xb5432a,
  grau: 0x9a9ea3,
};

const DADO = 0.85;      // Höhe des dunklen Sockels
const CORNICE = 4.55;   // Unterkante des Gesimses
const RAIL_GAP = 0.6;   // Abstand der Absperrung von der Wand
const DOOR = { w: 1.7, h: 3.3 };

/** Quader mit leicht abgerundeten Kanten. */
function rbox(sx, sy, sz, mat, radius = 0.012) {
  const r = Math.min(radius, sx / 2.2, sy / 2.2, sz / 2.2);
  const m = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, r), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

export function buildRoom(scene, renderer, { wallColor = WALL_COLORS.gruen } = {}) {
  const { w, d, h } = ROOM;
  const blockers = [];

  // ---------- Materialien ----------
  const pl = plaster();
  const plasterColor = toTexture(pl.color, renderer, [w / 3, h / 3]);
  const plasterNormal = dataTexture(pl.normal, renderer, [w / 1.5, h / 1.5]);
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor, map: plasterColor, normalMap: plasterNormal, normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.93,
  });

  const woodTex = toTexture(woodGrain(), renderer, [1, 1]);
  const wood = (repeatX = 1) => {
    const t = woodTex.clone(); t.repeat.set(repeatX, 1); t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, metalness: 0 });
  };
  const darkWood = wood(1);
  const moulding = new THREE.MeshStandardMaterial({ color: 0x2b211a, roughness: 0.4 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9a259, roughness: 0.32, metalness: 1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb48d4c, roughness: 0.25, metalness: 1 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88 });
  const creamLight = new THREE.MeshStandardMaterial({ color: 0xf3ecdf, roughness: 0.9 });
  const coveMat = new THREE.MeshStandardMaterial({ color: 0xece3d1, roughness: 0.88, side: THREE.DoubleSide });

  // ---------- Wände ----------
  const walls = [
    { cx: 0, cz: -d / 2, nx: 0, nz: 1, len: w },
    { cx: w / 2, cz: 0, nx: -1, nz: 0, len: d, door: 0 },
    { cx: 0, cz: d / 2, nx: 0, nz: -1, len: w },
    { cx: -w / 2, cz: 0, nx: 1, nz: 0, len: d },
  ];

  for (const wall of walls) {
    const g = new THREE.Group();
    g.position.set(wall.cx, 0, wall.cz);
    g.rotation.y = Math.atan2(wall.nx, wall.nz);
    const L = wall.len;
    const hasDoor = wall.door !== undefined;

    // Glatter Putz, mit Türöffnung falls vorhanden
    const shape = new THREE.Shape();
    shape.moveTo(-L / 2, 0); shape.lineTo(L / 2, 0); shape.lineTo(L / 2, h); shape.lineTo(-L / 2, h); shape.closePath();
    if (hasDoor) {
      const hole = new THREE.Path();
      const x0 = wall.door - DOOR.w / 2, x1 = wall.door + DOOR.w / 2;
      hole.moveTo(x0, 0.001); hole.lineTo(x0, DOOR.h); hole.lineTo(x1, DOOR.h); hole.lineTo(x1, 0.001); hole.closePath();
      shape.holes.push(hole);
    }
    const sg = new THREE.ShapeGeometry(shape);
    // UVs in Raum-Einheiten, damit der Putz auf allen Wänden gleich groß wirkt
    const uv = sg.attributes.uv, pos = sg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + L / 2) / w, pos.getY(i) / h);
    const surface = new THREE.Mesh(sg, wallMat);
    surface.receiveShadow = true;
    g.add(surface); blockers.push(surface);

    // Abschnitte entlang der Wand (ohne Türbereich)
    const doorEdge = 0.42;
    const spans = hasDoor
      ? [[-L / 2, wall.door - DOOR.w / 2 - doorEdge, 'corner', 'door'], [wall.door + DOOR.w / 2 + doorEdge, L / 2, 'door', 'corner']]
      : [[-L / 2, L / 2, 'corner', 'corner']];

    for (const [a, b, endA, endB] of spans) {
      const len = b - a, mid = (a + b) / 2;
      const woodLong = wood(len / 3);
      put(g, rbox(len, DADO, 0.05, woodLong, 0.008), mid, DADO / 2, 0.025);         // Sockel aus dunklem Holz
      // Füllungen im Sockel: flache Rahmenleisten
      const panels = Math.max(1, Math.round(len / 1.6));
      const pw = len / panels;
      for (let i = 0; i < panels; i++) {
        const p = new THREE.Mesh(ringGeometry(pw - 0.16, DADO - 0.26, pw - 0.26, DADO - 0.36, 0.018, 0.006), moulding);
        p.position.set(a + pw * (i + 0.5), DADO / 2 + 0.02, 0.05);
        p.castShadow = true; p.receiveShadow = true;
        g.add(p);
      }
      put(g, rbox(len, 0.06, 0.08, woodLong, 0.02), mid, DADO + 0.01, 0.04);       // Abschlussleiste
      put(g, rbox(len, 0.014, 0.084, gold, 0.006), mid, DADO + 0.045, 0.042);       // feine Goldkante
      put(g, rbox(len, 0.13, 0.07, woodLong, 0.015), mid, 0.065, 0.035);            // Fußleiste

      // Messing-Absperrung: an Ecken auf den Abstand eingerückt, damit sie sich sauber treffen
      const ra = endA === 'corner' ? a + RAIL_GAP : a;
      const rb = endB === 'corner' ? b - RAIL_GAP : b;
      const rlen = rb - ra;
      const posts = Math.max(2, Math.round(rlen / 2.2) + 1);
      for (let i = 0; i < posts; i++) {
        const px = ra + (i / (posts - 1)) * rlen;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.8, 16), brass);
        post.position.set(px, 0.4, RAIL_GAP); post.castShadow = true;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.025, 20), brass);
        foot.position.set(px, 0.0125, RAIL_GAP); foot.castShadow = true;
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), brass);
        knob.position.set(px, 0.81, RAIL_GAP);
        g.add(post, foot, knob);
      }
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, rlen, 16), brass);
      rail.rotation.z = Math.PI / 2;
      rail.position.set((ra + rb) / 2, 0.8, RAIL_GAP); rail.castShadow = true;
      g.add(rail);
    }

    // Gesims: dunkler Holzfries mit gerundeten Goldprofilen, darüber eine helle Hohlkehle
    const woodFull = wood(L / 3);
    put(g, rbox(L, 0.035, 0.07, gold, 0.015), 0, CORNICE, 0.035);
    put(g, rbox(L, 0.36, 0.055, woodFull, 0.01), 0, CORNICE + 0.2, 0.027);
    put(g, rbox(L, 0.03, 0.09, gold, 0.014), 0, CORNICE + 0.12, 0.045);
    put(g, rbox(L, 0.03, 0.09, gold, 0.014), 0, CORNICE + 0.28, 0.045);
    put(g, rbox(L, 0.08, 0.13, gold, 0.035), 0, CORNICE + 0.42, 0.065);
    put(g, rbox(L, 0.26, 0.04, cream), 0, CORNICE + 0.59, 0.02);
    const cove = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, L, 24, 1, true, Math.PI, Math.PI / 2), coveMat);
    cove.rotation.z = Math.PI / 2;
    cove.position.set(0, CORNICE + 0.72, 0.26);
    cove.receiveShadow = true;
    g.add(cove);
    put(g, rbox(L, 0.05, 0.3, gold, 0.02), 0, CORNICE + 1.0, 0.15);
    put(g, rbox(L, h - (CORNICE + 1.02), 0.34, cream), 0, (CORNICE + 1.02 + h) / 2, 0.17);

    if (hasDoor) buildDoor(g, wall.door, { darkWood, gold, wallMat });

    scene.add(g);
  }

  // ---------- Boden ----------
  const floorTex = toTexture(herringbone(), renderer, [w / 3, d / 3]);
  floorTex.center.set(0.5, 0.5);
  floorTex.rotation = Math.PI / 4;
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- Decke: Kassetten mit gerundeten Balken, Oberlicht ----------
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), creamLight);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  scene.add(ceil);
  const beamY = h - 0.1;
  for (let x = -w / 2 + 2; x < w / 2 - 0.1; x += 2) {
    put(scene, rbox(0.24, 0.2, d - 0.68, cream, 0.04), x, beamY, 0);
    put(scene, rbox(0.05, 0.015, d - 0.7, gold, 0.006), x, beamY - 0.103, 0);
  }
  for (let z = -d / 2 + 2; z < d / 2 - 0.1; z += 2) {
    put(scene, rbox(w - 0.68, 0.2, 0.24, cream, 0.04), 0, beamY, z);
    put(scene, rbox(w - 0.7, 0.015, 0.05, gold, 0.006), 0, beamY - 0.103, z);
  }
  // Rosetten in den Kassetten
  for (let x = -w / 2 + 1; x < w / 2; x += 2) for (let z = -d / 2 + 1; z < d / 2; z += 2) {
    if (Math.abs(x) < 3 && Math.abs(z) < 2) continue;
    const ros = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold);
    ros.rotation.x = Math.PI; ros.position.set(x, h - 0.005, z);
    scene.add(ros);
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), new THREE.MeshBasicMaterial({ color: 0xfff6e8 }));
  sky.rotation.x = Math.PI / 2; sky.position.y = h - 0.21;
  scene.add(sky);
  for (const [fx, fz, fw, fd] of [[0, -1.86, 5.96, 0.14], [0, 1.86, 5.96, 0.14], [-2.91, 0, 0.14, 3.6], [2.91, 0, 0.14, 3.6]]) {
    put(scene, rbox(fw, 0.26, fd, gold, 0.03), fx, h - 0.2, fz);
  }

  // ---------- Licht ----------
  // Grundhelligkeit (das Oberlicht streut im ganzen Raum)
  scene.add(new THREE.HemisphereLight(0xfff3e2, 0x4a3828, 0.6));
  // Tageslicht durch das Oberlicht, mit weichen Schatten
  const sun = new THREE.DirectionalLight(0xfff1de, 2.6);
  sun.position.set(1.5, 14, 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // ---------- Mitte: Podest mit Sofas Rücken an Rücken ----------
  const solids = [];
  const center = buildBenches({ darkWood: wood(1.2), moulding, gold, renderer });
  scene.add(center.group);
  blockers.push(...center.blockers);
  solids.push({ x: 0, z: 0, hx: 1.8, hz: 1.4 });

  // ---------- Hängeplätze für Bilder, im Uhrzeigersinn ----------
  const slots = [];
  const long = [-4.5, 0, 4.5];
  long.forEach((x) => slots.push({ x, z: -d / 2, nx: 0, nz: 1, maxW: 2.4 }));
  [-3.3, 3.3].forEach((z) => slots.push({ x: w / 2, z, nx: -1, nz: 0, maxW: 1.7 }));
  [...long].reverse().forEach((x) => slots.push({ x, z: d / 2, nx: 0, nz: -1, maxW: 2.4 }));
  [2.5, -2.5].forEach((z) => slots.push({ x: -w / 2, z, nx: 1, nz: 0, maxW: 2.2 }));

  // Was hoch oben unter der Decke hängt, wirft keine Schatten (sonst läge ein Gitter auf dem Boden)
  scene.updateMatrixWorld(true);
  const wp = new THREE.Vector3();
  scene.traverse((o) => { if (o.isMesh && o.getWorldPosition(wp).y > 4.3) o.castShadow = false; });

  return { floor, blockers, solids, slots, wallGap: RAIL_GAP };
}

/** Durchgang mit dunklem Holzrahmen und Giebel; dahinter der Anfang des nächsten Saals. */
function buildDoor(g, offset, { darkWood, gold, wallMat }) {
  const { w: dw, h: dh } = DOOR;
  const fw = 0.22, depth = 0.16;

  // Laibung (Wandstärke) in der Öffnung
  const reveal = new THREE.MeshStandardMaterial({ color: 0xe9e0cf, roughness: 0.9 });
  put(g, rbox(0.02, dh, 0.5, reveal, 0.005), offset - dw / 2, dh / 2, -0.25);
  put(g, rbox(0.02, dh, 0.5, reveal, 0.005), offset + dw / 2, dh / 2, -0.25);
  put(g, rbox(dw, 0.02, 0.5, reveal, 0.005), offset, dh, -0.25);

  // Rahmen: Pilaster mit Profil, Gebälk, Giebel
  for (const side of [-1, 1]) {
    const px = offset + side * (dw / 2 + fw / 2);
    put(g, rbox(fw, dh, depth, darkWood, 0.02), px, dh / 2, depth / 2);
    put(g, rbox(fw - 0.07, dh - 0.3, 0.02, darkWood, 0.006), px, dh / 2, depth + 0.01);
    put(g, rbox(fw + 0.05, 0.14, depth + 0.04, darkWood, 0.03), px, 0.07, (depth + 0.04) / 2);
  }
  const archW = dw + fw * 2;
  put(g, rbox(archW + 0.06, 0.32, depth + 0.03, darkWood, 0.02), offset, dh + 0.16, (depth + 0.03) / 2);
  put(g, rbox(archW + 0.1, 0.035, depth + 0.06, gold, 0.014), offset, dh + 0.33, (depth + 0.06) / 2);
  put(g, rbox(archW + 0.22, 0.09, depth + 0.1, darkWood, 0.03), offset, dh + 0.395, (depth + 0.1) / 2);

  const half = (archW + 0.22) / 2;
  const tri = new THREE.Shape();
  tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, 0.52); tri.closePath();
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }), darkWood);
  ped.position.set(offset, dh + 0.46, 0.02); ped.castShadow = true;
  g.add(ped);
  const inner = new THREE.Shape(); const ih = half - 0.26, ihh = 0.52 * (ih / half);
  inner.moveTo(-ih, 0); inner.lineTo(ih, 0); inner.lineTo(0, ihh); inner.closePath();
  const pedGold = new THREE.Mesh(new THREE.ExtrudeGeometry(inner, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2 }), gold);
  pedGold.position.set(offset, dh + 0.54, 0.13);
  g.add(pedGold);

  // Nächster Saal (Vorschau; wird in Schritt 6 begehbar). Hinter der Wand liegt lokal z < 0.
  const nr = new THREE.Group();
  nr.position.set(offset, 0, -0.5);
  const NW = 7, ND = 6, NH = 5.4;
  const nextWall = new THREE.MeshStandardMaterial({
    color: WALL_COLORS.rot, roughness: 0.93, map: wallMat.map, normalMap: wallMat.normalMap, normalScale: wallMat.normalScale,
  });
  const nf = new THREE.Mesh(new THREE.PlaneGeometry(NW, ND), new THREE.MeshStandardMaterial({ color: 0xc9a473, roughness: 0.45 }));
  nf.rotation.x = -Math.PI / 2; nf.position.set(0, 0.001, -ND / 2);
  nr.add(nf);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(NW, NH), nextWall); back.position.set(0, NH / 2, -ND); nr.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(ND, NH), nextWall); left.rotation.y = Math.PI / 2; left.position.set(-NW / 2, NH / 2, -ND / 2); nr.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(ND, NH), nextWall); right.rotation.y = -Math.PI / 2; right.position.set(NW / 2, NH / 2, -ND / 2); nr.add(right);
  const nc = new THREE.Mesh(new THREE.PlaneGeometry(NW, ND), new THREE.MeshStandardMaterial({ color: 0xf1e9db, roughness: 0.9 }));
  nc.rotation.x = Math.PI / 2; nc.position.set(0, NH, -ND / 2); nr.add(nc);
  const sock = new THREE.MeshStandardMaterial({ color: 0x241b15, roughness: 0.4 });
  put(nr, rbox(NW, 0.85, 0.05, sock), 0, 0.425, -ND + 0.025);
  put(nr, rbox(0.05, 0.85, ND, sock), -NW / 2 + 0.025, 0.425, -ND / 2);
  put(nr, rbox(0.05, 0.85, ND, sock), NW / 2 - 0.025, 0.425, -ND / 2);
  // ein großes Bild an der Rückwand, damit man den Blick in den nächsten Saal erkennt
  const fr = new THREE.Mesh(ringGeometry(2.3, 1.75, 1.95, 1.4, 0.1, 0.03), gold);
  fr.position.set(0, 2.3, -ND + 0.01); nr.add(fr);
  const cv = new THREE.Mesh(new THREE.PlaneGeometry(1.97, 1.42), new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.85 }));
  cv.position.set(0, 2.3, -ND + 0.02); nr.add(cv);
  const glow = new THREE.PointLight(0xfff0da, 14, 9, 2);
  glow.position.set(0, 4.6, -ND / 2); nr.add(glow);
  g.add(nr);
}

/** Podest mit zwei Sofas Rücken an Rücken. */
function buildBenches({ darkWood, moulding, gold, renderer }) {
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
