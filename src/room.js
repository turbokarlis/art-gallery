// Der erste Raum: ein Saal im Stil historischer Gemäldegalerien.
// Platzhalter-Geometrie, bis die eigenen Blender-Modelle fertig sind.
import * as THREE from 'three';
import { damask, marble, parquet, coffers, toTexture } from './textures.js';

export const ROOM = { w: 14, d: 10, h: 6 };

const DADO = 0.9;      // Höhe des Marmorsockels
const CORNICE = 4.7;   // Höhe des Goldgesimses

/**
 * Baut den Raum und gibt zurück, was der Rest der App braucht.
 * @returns {{ floor: THREE.Mesh, blockers: THREE.Object3D[], solids: {x:number,z:number,hx:number,hz:number}[], slots: {x:number,z:number,nx:number,nz:number,maxW:number}[] }}
 */
export function buildRoom(scene, renderer) {
  const { w, d, h } = ROOM;
  const blockers = [];

  const fabricTex = toTexture(damask(), renderer);
  const marbleTex = toTexture(marble(), renderer);
  const fabric = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.92 });
  const stone = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.35, metalness: 0.0 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xece4d3, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc49a47, roughness: 0.32, metalness: 0.9 });

  // Wände: Mittelpunkt auf der Wandlinie, Normale zeigt in den Raum.
  const walls = [
    { cx: 0, cz: -d / 2, nx: 0, nz: 1, len: w },
    { cx: w / 2, cz: 0, nx: -1, nz: 0, len: d },
    { cx: 0, cz: d / 2, nx: 0, nz: -1, len: w },
    { cx: -w / 2, cz: 0, nx: 1, nz: 0, len: d },
  ];

  for (const wall of walls) {
    const g = new THREE.Group();
    g.position.set(wall.cx, 0, wall.cz);
    g.rotation.y = Math.atan2(wall.nx, wall.nz);
    const L = wall.len;

    const band = (y0, y1, mat, repeatX) => {
      const geo = new THREE.PlaneGeometry(L, y1 - y0);
      if (repeatX && mat.map) {
        const m = mat.clone(); m.map = mat.map.clone();
        m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
        m.map.repeat.set(L / repeatX, (y1 - y0) / repeatX); m.map.needsUpdate = true;
        mat = m;
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, (y0 + y1) / 2, 0);
      g.add(mesh); blockers.push(mesh);
    };
    band(0, DADO, stone, 2.5);
    band(DADO, CORNICE, fabric, 0.9);
    band(CORNICE, h, cream);

    const strip = (y, height, depth, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, height, depth), mat);
      m.position.set(0, y, depth / 2); g.add(m);
    };
    strip(0.08, 0.16, 0.05, cream);           // Sockelleiste
    strip(DADO, 0.07, 0.06, cream);           // Abschluss Marmor
    strip(DADO + 0.05, 0.025, 0.07, gold);    // feine Goldleiste
    strip(CORNICE, 0.18, 0.16, gold);         // Goldgesims
    strip(CORNICE + 0.16, 0.1, 0.22, cream);  // Gesims oben
    strip(h - 0.12, 0.24, 0.3, cream);        // Deckenkehle

    scene.add(g);
  }

  // Boden
  const floorTex = toTexture(parquet(), renderer, [w / 6, d / 6]);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Decke mit Kassetten und Oberlicht in der Mitte
  const coffTex = toTexture(coffers(), renderer, [w / 2, d / 2]);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: coffTex, roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = h;
  scene.add(ceil);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ color: 0xfff6e6 }));
  sky.rotation.x = Math.PI / 2; sky.position.y = h - 0.01;
  scene.add(sky);
  for (const [fx, fz, fw, fd] of [[0, -1.575, 6.3, 0.15], [0, 1.575, 6.3, 0.15], [-3.075, 0, 0.15, 3], [3.075, 0, 0.15, 3]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.12, fd), gold);
    bar.position.set(fx, h - 0.06, fz);
    scene.add(bar);
  }

  // Licht: weiches Oberlicht + Raumhelligkeit
  scene.add(new THREE.HemisphereLight(0xfff4e2, 0x4a2a22, 1.1));
  const top = new THREE.DirectionalLight(0xfff1dc, 0.6);
  top.position.set(0.5, 10, 0.3);
  scene.add(top);

  // Samtbank in der Mitte
  const solids = [];
  const bench = new THREE.Group();
  const velvet = new THREE.MeshStandardMaterial({ color: 0x3b2a4a, roughness: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.5 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.7), velvet);
  seat.position.y = 0.46;
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.62), wood);
  base.position.y = 0.34;
  bench.add(seat, base);
  for (const sx of [-1.05, 1.05]) for (const sz of [-0.24, 0.24]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.34, 10), gold);
    leg.position.set(sx, 0.17, sz); bench.add(leg);
  }
  scene.add(bench);
  blockers.push(seat);
  solids.push({ x: 0, z: 0, hx: 1.2, hz: 0.35 });

  // Hängeplätze für Bilder, im Uhrzeigersinn
  const slots = [];
  const long = [-4.5, 0, 4.5], short = [-2.5, 2.5];
  long.forEach((x) => slots.push({ x, z: -d / 2, nx: 0, nz: 1, maxW: 2.4 }));
  short.forEach((z) => slots.push({ x: w / 2, z, nx: -1, nz: 0, maxW: 2.2 }));
  [...long].reverse().forEach((x) => slots.push({ x, z: d / 2, nx: 0, nz: -1, maxW: 2.4 }));
  [...short].reverse().forEach((z) => slots.push({ x: -w / 2, z, nx: 1, nz: 0, maxW: 2.2 }));

  return { floor, blockers, solids, slots };
}
