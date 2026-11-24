// Hängt Kunstwerke mit Goldrahmen, Schild und Spot an die Wand.
import * as THREE from 'three';
import { plaque, toTexture } from './textures.js';

export const HANG_HEIGHT = 2.1;   // Bildmitte über dem Boden (m)
const MAX_H = 1.7;
const FRAME = 0.13;
const PLAQUE_Y = 1.35;

const loader = new THREE.TextureLoader();
let goldMat;

/**
 * @param {import('./data.js').Artwork} art
 * @param {{x:number,z:number,nx:number,nz:number,maxW:number}} slot
 * @param {string} catLabel  z. B. "Nr. 03"
 * @returns {Promise<{group: THREE.Group, pickables: THREE.Mesh[], w: number, h: number}>}
 */
export async function hang(scene, renderer, art, slot, catLabel) {
  goldMat ||= new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 1 });

  const tex = await loader.loadAsync(art.image);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ar = tex.image.width / tex.image.height;
  const maxW = Math.min(slot.maxW, 2.2);
  let w, h;
  if (ar >= maxW / MAX_H) { w = maxW; h = w / ar; } else { h = MAX_H; w = h * ar; }

  const g = new THREE.Group();
  g.position.set(slot.x, 0, slot.z);
  g.rotation.y = Math.atan2(slot.nx, slot.nz);

  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  pic.position.set(0, HANG_HEIGHT, 0.05);

  // Rahmen aus vier Leisten mit kleiner Innenkante
  const frame = new THREE.Group();
  const bars = [
    [0, h / 2 + FRAME / 2, w + FRAME * 2, FRAME],
    [0, -h / 2 - FRAME / 2, w + FRAME * 2, FRAME],
    [-w / 2 - FRAME / 2, 0, FRAME, h],
    [w / 2 + FRAME / 2, 0, FRAME, h],
  ];
  for (const [bx, by, bw, bh] of bars) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.09), goldMat);
    m.position.set(bx, HANG_HEIGHT + by, 0.045);
    frame.add(m);
  }
  // Profil: äußerer Wulst und innere Kante geben dem Rahmen Tiefe
  const lip = 0.025;
  for (const [bx, by, bw, bh] of [
    [0, h / 2 + lip / 2, w + lip * 2, lip], [0, -h / 2 - lip / 2, w + lip * 2, lip],
    [-w / 2 - lip / 2, 0, lip, h], [w / 2 + lip / 2, 0, lip, h],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.11), goldMat);
    m.position.set(bx, HANG_HEIGHT + by, 0.055);
    frame.add(m);
  }
  for (const [bx, by, bw, bh] of [
    [0, h / 2 + FRAME - 0.015, w + FRAME * 2, 0.03], [0, -h / 2 - FRAME + 0.015, w + FRAME * 2, 0.03],
    [-w / 2 - FRAME + 0.015, 0, 0.03, h + FRAME * 2], [w / 2 + FRAME - 0.015, 0, 0.03, h + FRAME * 2],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.12), goldMat);
    m.position.set(bx, HANG_HEIGHT + by, 0.06);
    frame.add(m);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), new THREE.MeshBasicMaterial({ color: 0x1a1410 }));
  back.position.set(0, HANG_HEIGHT, 0.04);

  const ptex = toTexture(plaque(art, catLabel), renderer);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.175), new THREE.MeshBasicMaterial({ map: ptex }));
  pl.position.set(w / 2 + FRAME + 0.3, PLAQUE_Y, 0.012);

  g.add(back, pic, frame, pl);

  // Bilderspot von der Decke
  const spot = new THREE.SpotLight(0xfff0d8, 12, 0, 0.5, 0.8, 2);
  spot.position.set(0, 5.2, 2.0);
  spot.target.position.set(0, HANG_HEIGHT, 0);
  g.add(spot, spot.target);

  scene.add(g);

  const pickables = [pic, back, ...frame.children];
  pickables.forEach((m) => { m.userData.artId = art.id; m.userData.kind = 'art'; });
  pl.userData.artId = art.id; pl.userData.kind = 'info';
  pickables.push(pl);

  return { group: g, pickables, w, h };
}

/** Standpunkt, von dem aus das Bild groß und mittig zu sehen ist. */
export function viewPose(slot, w, h, camera) {
  const vf = THREE.MathUtils.degToRad(camera.fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  const fillV = (h + FRAME * 2) / 0.78 / 2 / Math.tan(vf / 2);
  const fillH = (w + FRAME * 2) / 0.82 / 2 / Math.tan(hf / 2);
  const dist = Math.max(0.9, fillV, fillH) + 0.045;
  return { x: slot.x + slot.nx * dist, z: slot.z + slot.nz * dist, y: HANG_HEIGHT, yaw: Math.atan2(slot.nx, slot.nz), pitch: 0 };
}
