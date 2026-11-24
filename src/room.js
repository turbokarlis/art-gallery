// Der erste Raum: ein Saal im Stil historischer Gemäldegalerien.
// Schlicht und edel: glatte einfarbige Wände, dunkler Sockel, Goldgesims,
// Messing-Absperrung, helles Fischgrätparkett. Alle Details sind echte
// Geometrie, keine aufgemalten Muster.
// Platzhalter, bis die eigenen Blender-Modelle fertig sind.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { herringbone, toTexture } from './textures.js';

export const ROOM = { w: 14, d: 10, h: 6 };

/** Wandfarben für spätere Raum-Vorlagen. */
export const WALL_COLORS = {
  gruen: 0x2f5a4c,
  blau: 0x1f2f5c,
  rot: 0xb5432a,
  grau: 0x9a9ea3,
};

const DADO = 0.85;      // Höhe des dunklen Sockels
const CORNICE = 4.55;   // Unterkante des Gesimses
const RAIL_GAP = 0.6;   // Abstand der Absperrung von der Wand
const DOOR = { w: 1.7, h: 3.3 };

export function buildRoom(scene, renderer, { wallColor = WALL_COLORS.gruen } = {}) {
  const { w, d, h } = ROOM;
  const blockers = [];

  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.55 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x2a2019, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc7a052, roughness: 0.3, metalness: 1 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a48, roughness: 0.28, metalness: 1 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: 0.85 });
  const beige = new THREE.MeshStandardMaterial({ color: 0xe4d9c3, roughness: 0.85 });

  const box = (parent, sx, sy, sz, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Wände: Mittelpunkt auf der Wandlinie, Normale zeigt in den Raum.
  // Die Ostwand hat in der Mitte einen Durchgang zum nächsten Raum.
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

    // Glatte Wandfläche (mit Türöffnung, falls vorhanden)
    const shape = new THREE.Shape();
    shape.moveTo(-L / 2, 0); shape.lineTo(L / 2, 0); shape.lineTo(L / 2, h); shape.lineTo(-L / 2, h); shape.closePath();
    if (hasDoor) {
      const hole = new THREE.Path();
      const x0 = wall.door - DOOR.w / 2, x1 = wall.door + DOOR.w / 2;
      hole.moveTo(x0, 0.001); hole.lineTo(x0, DOOR.h); hole.lineTo(x1, DOOR.h); hole.lineTo(x1, 0.001); hole.closePath();
      shape.holes.push(hole);
    }
    const surface = new THREE.Mesh(new THREE.ShapeGeometry(shape), wallMat);
    g.add(surface); blockers.push(surface);

    // Abschnitte entlang der Wand (ohne Türbereich)
    const spans = hasDoor
      ? [[-L / 2, wall.door - DOOR.w / 2 - 0.3], [wall.door + DOOR.w / 2 + 0.3, L / 2]]
      : [[-L / 2, L / 2]];

    for (const [a, b] of spans) {
      const len = b - a, mid = (a + b) / 2;
      box(g, len, DADO, 0.04, mid, DADO / 2, 0.02, dark);            // dunkler Sockel
      box(g, len, 0.06, 0.07, mid, DADO + 0.01, 0.035, darkWood);    // Abschlussleiste
      box(g, len, 0.012, 0.075, mid, DADO + 0.045, 0.04, gold);      // feine Goldkante
      box(g, len, 0.12, 0.06, mid, 0.06, 0.03, darkWood);            // Fußleiste

      // Messing-Absperrung: Pfosten und Handlauf
      const posts = Math.max(2, Math.round(len / 2.2) + 1);
      for (let i = 0; i < posts; i++) {
        const px = a + 0.2 + (i / (posts - 1)) * (len - 0.4);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.8, 12), brass);
        post.position.set(px, 0.4, RAIL_GAP);
        g.add(post);
      }
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, len - 0.4, 12), brass);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(mid, 0.8, RAIL_GAP);
      g.add(rail);
    }

    // Gesims: dunkler Fries mit Goldprofilen, darüber eine helle Kehle
    box(g, L, 0.03, 0.06, 0, CORNICE, 0.03, gold);
    box(g, L, 0.36, 0.05, 0, CORNICE + 0.2, 0.025, darkWood);
    box(g, L, 0.025, 0.08, 0, CORNICE + 0.12, 0.05, gold);
    box(g, L, 0.025, 0.08, 0, CORNICE + 0.28, 0.05, gold);
    box(g, L, 0.07, 0.12, 0, CORNICE + 0.415, 0.06, gold);
    box(g, L, 0.5, 0.2, 0, CORNICE + 0.7, 0.1, cream);
    box(g, L, 0.04, 0.26, 0, CORNICE + 0.97, 0.13, gold);
    box(g, L, h - (CORNICE + 0.99), 0.32, 0, (CORNICE + 0.99 + h) / 2, 0.16, cream);

    if (hasDoor) buildDoor(g, wall.door, { darkWood, gold, box });

    scene.add(g);
  }

  // Boden: helles Fischgrätparkett
  const floorTex = toTexture(herringbone(), renderer, [w / 3, d / 3]);
  floorTex.center.set(0.5, 0.5);
  floorTex.rotation = Math.PI / 4;
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Decke: Kassetten aus echten Balken, Oberlicht in der Mitte
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cream);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  scene.add(ceil);
  const beamY = h - 0.09;
  for (let x = -w / 2 + 2; x < w / 2 - 0.1; x += 2) {
    box(scene, 0.22, 0.18, d - 0.6, x, beamY, 0, beige);
    box(scene, 0.06, 0.01, d - 0.6, x, beamY - 0.095, 0, gold);
  }
  for (let z = -d / 2 + 2; z < d / 2 - 0.1; z += 2) {
    box(scene, w - 0.6, 0.18, 0.22, 0, beamY, z, beige);
    box(scene, w - 0.6, 0.01, 0.06, 0, beamY - 0.095, z, gold);
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), new THREE.MeshBasicMaterial({ color: 0xfff7ea }));
  sky.rotation.x = Math.PI / 2; sky.position.y = h - 0.2;
  scene.add(sky);
  for (const [fx, fz, fw, fd] of [[0, -1.85, 5.9, 0.12], [0, 1.85, 5.9, 0.12], [-2.9, 0, 0.12, 3.6], [2.9, 0, 0.12, 3.6]]) {
    box(scene, fw, 0.25, fd, fx, h - 0.2, fz, gold);
  }

  // Licht: helles, gleichmäßiges Oberlicht
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x5a4634, 1.5));
  const top = new THREE.DirectionalLight(0xfff3e0, 0.8);
  top.position.set(0.5, 10, 0.3);
  scene.add(top);

  // Mitte: dunkles Podest mit blaugrauen Sofas Rücken an Rücken
  const solids = [];
  const center = buildBenches({ dark, darkWood });
  scene.add(center.group);
  blockers.push(...center.blockers);
  solids.push({ x: 0, z: 0, hx: 1.75, hz: 1.35 });

  // Hängeplätze für Bilder, im Uhrzeigersinn
  const slots = [];
  const long = [-4.5, 0, 4.5];
  long.forEach((x) => slots.push({ x, z: -d / 2, nx: 0, nz: 1, maxW: 2.4 }));
  [-3.3, 3.3].forEach((z) => slots.push({ x: w / 2, z, nx: -1, nz: 0, maxW: 1.7 }));
  [...long].reverse().forEach((x) => slots.push({ x, z: d / 2, nx: 0, nz: -1, maxW: 2.4 }));
  [2.5, -2.5].forEach((z) => slots.push({ x: -w / 2, z, nx: 1, nz: 0, maxW: 2.2 }));

  return { floor, blockers, solids, slots, wallGap: RAIL_GAP };
}

/** Durchgang mit dunklem Holzrahmen und Giebel; dahinter ein heller Gang. */
function buildDoor(g, offset, { darkWood, gold, box }) {
  const { w: dw, h: dh } = DOOR;
  const fw = 0.2, depth = 0.14;
  box(g, fw, dh, depth, offset - dw / 2 - fw / 2, dh / 2, depth / 2, darkWood);
  box(g, fw, dh, depth, offset + dw / 2 + fw / 2, dh / 2, depth / 2, darkWood);
  box(g, dw + fw * 2 + 0.1, 0.32, depth + 0.04, offset, dh + 0.16, (depth + 0.04) / 2, darkWood);
  box(g, dw + fw * 2 + 0.14, 0.03, depth + 0.07, offset, dh + 0.33, (depth + 0.07) / 2, gold);
  box(g, dw + fw * 2 + 0.24, 0.08, depth + 0.1, offset, dh + 0.39, (depth + 0.1) / 2, darkWood);

  // Giebel (flaches Dreieck)
  const tri = new THREE.Shape();
  const half = (dw + fw * 2 + 0.24) / 2;
  tri.moveTo(-half, 0); tri.lineTo(half, 0); tri.lineTo(0, 0.55); tri.closePath();
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.12, bevelEnabled: false }), darkWood);
  ped.position.set(offset, dh + 0.43, 0.0);
  g.add(ped);
  const inner = new THREE.Shape();
  const ih = half - 0.22;
  inner.moveTo(-ih, 0); inner.lineTo(ih, 0); inner.lineTo(0, 0.55 * (ih / half)); inner.closePath();
  const pedGold = new THREE.Mesh(new THREE.ExtrudeGeometry(inner, { depth: 0.02, bevelEnabled: false }), gold);
  pedGold.position.set(offset, dh + 0.5, 0.12);
  g.add(pedGold);

  // Gang hinter der Tür (der nächste Raum kommt in Schritt 6)
  const back = -2.4;
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(dw, -back), new THREE.MeshStandardMaterial({ color: 0xcdb48a, roughness: 0.5 }));
  hallFloor.rotation.x = -Math.PI / 2; hallFloor.position.set(offset, 0.001, back / 2);
  g.add(hallFloor);
  const glow = new THREE.MeshStandardMaterial({ color: 0xe8dcc6, roughness: 0.9, emissive: 0x3a3225 });
  box(g, 0.05, dh, -back, offset - dw / 2, dh / 2, back / 2, glow);
  box(g, 0.05, dh, -back, offset + dw / 2, dh / 2, back / 2, glow);
  box(g, dw, 0.05, -back, offset, dh, back / 2, glow);
  box(g, dw, dh, 0.05, offset, dh / 2, back, new THREE.MeshBasicMaterial({ color: 0xf1e7d4 }));
}

/** Podest mit zwei Sofas Rücken an Rücken. */
function buildBenches({ dark, darkWood }) {
  const group = new THREE.Group();
  const blockers = [];
  const fabric = new THREE.MeshStandardMaterial({ color: 0x6f7c8c, roughness: 0.97 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.78, 0.9), dark);
  plinth.position.y = 0.39;
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.05, 1.0), darkWood);
  top.position.y = 0.8;
  const foot = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 1.0), darkWood);
  foot.position.y = 0.04;
  group.add(plinth, top, foot);
  blockers.push(plinth, top);

  for (const side of [-1, 1]) {
    const sofa = new THREE.Group();
    const seat = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.2, 0.62, 3, 0.06), fabric);
    seat.position.set(0, 0.42, 0);
    const backrest = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.42, 0.16, 3, 0.06), fabric);
    backrest.position.set(0, 0.68, -0.27);
    backrest.rotation.x = -0.1;
    sofa.add(seat, backrest);
    for (const ax of [-1.2, 1.2]) {
      const arm = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.34, 0.64, 3, 0.07), fabric);
      arm.position.set(ax, 0.55, 0);
      sofa.add(arm);
      for (const lz of [-0.24, 0.24]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.32, 10), darkWood);
        leg.position.set(ax, 0.16, lz);
        sofa.add(leg);
      }
    }
    sofa.position.z = side * 0.88;
    sofa.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(sofa);
    blockers.push(seat, backrest);
  }
  return { group, blockers };
}
