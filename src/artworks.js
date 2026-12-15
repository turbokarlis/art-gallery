// Hängt Kunstwerke mit Goldrahmen, Schild und Spot an die Wand.
import * as THREE from 'three';
import { plaque, toTexture } from './textures.js';
import { ringGeometry } from './shapes.js';
import { wallSize } from './wallsize.js';

export const HANG_HEIGHT = 2.1;   // Bildmitte über dem Boden (m)
const FRAME = 0.13;
const PLAQUE_Y = 1.35;

const loader = new THREE.TextureLoader();
const textures = new Map(); // dasselbe Bild nur einmal laden
function loadTexture(url, renderer) {
  if (!textures.has(url)) {
    textures.set(url, loader.loadAsync(url).then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    }).catch(() => fallbackTexture()));
  }
  return textures.get(url);
}
/** Ersatz, falls ein Bild nicht geladen werden kann (z. B. Vorschaubild eines Videos). */
function fallbackTexture() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 360;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 360);
  g.addColorStop(0, '#2b2326'); g.addColorStop(1, '#15100f');
  x.fillStyle = g; x.fillRect(0, 0, 640, 360);
  return new THREE.CanvasTexture(c);
}

let goldMat;
const wireMat = new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: 0.35, metalness: 1 });
const lampBody = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.45, metalness: 0.6 });
const lampLens = new THREE.MeshBasicMaterial({ color: 0xfff3dc });

/** Strahler: Zylinder mit Kühlrippen und leuchtender Linse; die Linse zeigt entlang +z. */
function buildSpotFixture() {
  const f = new THREE.Group();
  const body = new THREE.Group();
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.2, 20), lampBody);
  can.rotation.x = Math.PI / 2; // Achse entlang z
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.044, 20), lampLens);
  lens.position.z = 0.101; // vorne (Object3D.lookAt dreht +z zum Ziel)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 24), lampBody);
  ring.position.z = 0.1;
  const fins = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 20), lampBody);
  fins.rotation.x = Math.PI / 2; fins.position.z = -0.08;
  body.add(can, lens, ring, fins);
  f.add(body);
  return f;
}

/**
 * @param {import('./data.js').Artwork} art
 * @param {{x:number,z:number,nx:number,nz:number,maxW:number,maxH:number,cornice:number,trackY:number,trackGap:number}} slot
 * @param {string} catLabel  z. B. "Nr. 03"
 * @param {string} key  eindeutige Kennung dieses Bildplatzes
 * @returns {Promise<{group: THREE.Group, pickables: THREE.Mesh[], w: number, h: number, light: {pos: THREE.Vector3, aim: THREE.Vector3, angle: number}}>}
 */
export async function hang(scene, renderer, art, slot, catLabel, key = art.id) {
  goldMat ||= new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 0.3, metalness: 1 });

  const tex = await loadTexture(art.image, renderer);
  const CORNICE = slot.cornice, TRACK = { y: slot.trackY, gap: slot.trackGap };
  const ar = tex.image.width / tex.image.height;
  // So groß, wie der Platz erlaubt, mal der eingestellten Größe (art.scale, 30–100 %).
  // Rahmen, Schild, Drähte, Licht und Blickpunkt richten sich unten nach w und h.
  const { w, h } = wallSize(ar, slot, art.scale);

  // Große Bilder etwas höher hängen, damit sie nicht in den Holzsockel reichen
  const cy = centerHeight(h);
  const g = new THREE.Group();
  g.position.set(slot.x, 0, slot.z);
  g.rotation.y = Math.atan2(slot.nx, slot.nz);

  const pickablesExtra = [];
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.75, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
  pic.position.set(0, cy, 0.045);

  // Rahmen: drei gerundete Profile übereinander (außen flach, Mitte erhaben, innen feine Kante)
  const frame = new THREE.Group();
  const F = FRAME;
  const rings = [
    [w + F * 2, h + F * 2, w + 0.03, h + 0.03, 0.05, 0.012],
    [w + F * 2 - 0.035, h + F * 2 - 0.035, w + 0.07, h + 0.07, 0.085, 0.026],
    [w + 0.05, h + 0.05, w - 0.005, h - 0.005, 0.07, 0.009],
  ];
  for (const [ow, oh, iw, ih, dep, bev] of rings) {
    const m = new THREE.Mesh(ringGeometry(ow, oh, iw, ih, dep, bev), goldMat);
    m.position.set(0, cy, 0.001);
    m.castShadow = true;
    frame.add(m);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), new THREE.MeshBasicMaterial({ color: 0x1a1410 }));
  back.position.set(0, cy, 0.03);

  const ptex = toTexture(plaque(art, catLabel), renderer);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.175), new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.6 }));
  pl.position.set(w / 2 + FRAME + 0.3, PLAQUE_Y, 0.017);
  const plBack = new THREE.Mesh(new THREE.BoxGeometry(0.336, 0.191, 0.012), goldMat);
  plBack.position.set(w / 2 + FRAME + 0.3, PLAQUE_Y, 0.008);
  plBack.castShadow = true;
  g.add(plBack);

  g.add(back, pic, frame, pl);

  // Videos: Abspiel-Zeichen auf dem Vorschaubild (das Video selbst läuft in den Infos)
  if (art.kind === 'video') {
    const r = Math.min(w, h) * 0.16;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
    disc.position.set(0, cy, 0.05);
    const tri = new THREE.Shape();
    tri.moveTo(-r * 0.32, -r * 0.45); tri.lineTo(r * 0.5, 0); tri.lineTo(-r * 0.32, r * 0.45); tri.closePath();
    const play = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    play.position.set(0, cy, 0.052);
    g.add(disc, play);
    pickablesExtra.push(disc, play);
  }

  // Zwei feine Drähte von der Bilderschiene unter dem Gesims zum Rahmen
  const top = cy + h / 2 + FRAME;
  for (const sx of [-1, 1]) {
    const x0 = sx * Math.max(0.15, w / 2 - 0.35), x1 = sx * Math.max(0.1, w / 2 - 0.12);
    const len = Math.hypot(x1 - x0, CORNICE - top);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, len, 6), wireMat);
    wire.position.set((x0 + x1) / 2, (CORNICE + top) / 2, 0.035);
    wire.rotation.z = Math.atan2(x1 - x0, CORNICE - top);
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), goldMat);
    hook.position.set(x0, CORNICE - 0.01, 0.035);
    g.add(wire, hook);
  }

  // Museumsstrahler an der Stromschiene: das Licht kommt sichtbar aus der Leuchte
  const lamp = buildSpotFixture();
  const lampPos = new THREE.Vector3(0, TRACK.y - 0.16, TRACK.gap);
  const aim = new THREE.Vector3(0, cy - h * 0.22, 0.05); // etwas unter die Mitte, damit die Wand darüber nicht hell wird
  lamp.position.copy(lampPos);
  lamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim.clone().sub(lampPos).normalize());
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10), lampBody);
  stem.position.set(0, TRACK.y - 0.08, TRACK.gap);
  const adapter = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.05), lampBody);
  adapter.position.set(0, TRACK.y - 0.01, TRACK.gap);
  g.add(lamp, stem, adapter);
  const reach = lampPos.distanceTo(aim);
  const spread = Math.atan((Math.max(w * 0.5, h * 0.62) + FRAME) / reach) * 0.85;

  scene.add(g);
  g.updateMatrixWorld(true);
  // Das Licht selbst kommt aus einem gemeinsamen Vorrat an Strahlern (siehe main.js)
  const light = { pos: g.localToWorld(lampPos.clone()), aim: g.localToWorld(aim.clone()), angle: Math.min(0.55, spread) };

  const pickables = [pic, back, ...frame.children, ...pickablesExtra];
  pickables.forEach((m) => { m.userData.artId = key; m.userData.kind = 'art'; });
  pl.userData.artId = key; pl.userData.kind = 'info';
  pickables.push(pl);

  return { group: g, pickables, w, h, cy, light };
}

/** Standpunkt, von dem aus das Bild groß und mittig zu sehen ist. */
export function centerHeight(h) {
  return Math.max(HANG_HEIGHT, 1.12 + FRAME + h / 2);
}

export function viewPose(slot, w, h, camera) {
  const vf = THREE.MathUtils.degToRad(camera.fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  const fillV = (h + FRAME * 2) / 0.78 / 2 / Math.tan(vf / 2);
  const fillH = (w + FRAME * 2) / 0.82 / 2 / Math.tan(hf / 2);
  const dist = Math.max(0.9, fillV, fillH) + 0.045;
  return { x: slot.x + slot.nx * dist, z: slot.z + slot.nz * dist, y: centerHeight(h), yaw: Math.atan2(slot.nx, slot.nz), pitch: 0 };
}
