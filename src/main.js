import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildMuseum } from './museum.js';
import { hang, viewPose } from './artworks.js';
import { Player } from './player.js';
import { ARTWORKS } from './data.js';

const $ = (s) => document.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------- Renderer, Szene, Kamera ----------
const stage = $('#stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  $('#loading').textContent = 'Dieser Browser kann leider keine 3D-Grafik anzeigen.';
  throw new Error('WebGL nicht verfügbar');
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Hohe Qualität (Umgebungsverdeckung) auf Computern; auf Handys oder mit ?einfach aus
const highQuality = !isTouch && !new URLSearchParams(location.search).has('einfach');
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1416);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 100);
camera.rotation.order = 'YXZ';

// ---------- Museum: alle Räume, Türen entstehen automatisch dort, wo Räume aneinandergrenzen ----------
const museum = buildMuseum(scene, renderer);
const startRoom = museum.rooms.find((r) => r.type === 'eingang') || museum.rooms[0];
const player = new Player(camera, museum.solids, museum.walkable, {
  x: startRoom.x, z: startRoom.z1 - 1.6, yaw: 0,   // in der Eingangshalle, Blick nach Norden
});

// Grundlicht für alle Räume und ein Tageslicht mit weichen Schatten, das dem Besucher von Raum zu Raum folgt
scene.add(new THREE.HemisphereLight(0xfff3e2, 0x4a3828, 0.6));
const sun = new THREE.DirectionalLight(0xfff1de, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
function sunTo(r) {
  sun.position.set(r.x + 1.5, 14, r.z + 2.5);
  sun.target.position.set(r.x, 0, r.z);
  Object.assign(sun.shadow.camera, { left: -r.w / 2 - 1, right: r.w / 2 + 1, top: r.d / 2 + 1, bottom: -r.d / 2 - 1, near: 1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.intensity = r.ceiling === 'oberlicht' || r.ceiling === 'band' || r.ceiling === 'kuppel' ? 2.6 : 1.9;
}

// Strahler: ein fester Vorrat, der immer die Bilder in der Nähe beleuchtet
// (so bleibt das Bild flüssig, egal wie viele Bilder im Museum hängen)
const SPOTS = 10;
const spots = Array.from({ length: SPOTS }, () => {
  const s = new THREE.SpotLight(0xffdcae, 0, 0, 0.5, 0.7, 2);
  scene.add(s, s.target);
  return s;
});
function aimSpots() {
  const near = [...hung.values()]
    .map((h) => ({ h, d: Math.hypot(h.light.pos.x - player.x, h.light.pos.z - player.z) }))
    .sort((a, b) => a.d - b.d).slice(0, SPOTS);
  spots.forEach((s, i) => {
    const n = near[i];
    if (!n) { s.intensity = 0; return; }
    s.position.copy(n.h.light.pos);
    s.target.position.copy(n.h.light.aim);
    s.angle = n.h.light.angle;
    s.intensity = 18;
  });
}

// Raumname oben links
let currentRoom = null;
function updateRoom() {
  const r = museum.roomAt(player.x, player.z);
  if (!r || r === currentRoom) return;
  currentRoom = r;
  $('#roomName').textContent = r.name;
  sunTo(r);
}

// ---------- Kunstwerke aufhängen ----------
// Bis echte Werke hochgeladen sind, hängen die Beispielbilder reihum an allen Plätzen
/** @type {Map<string, {art: any, slot: any, w: number, h: number, light: any}>} */
const hung = new Map();
const pickables = [];
const order = [];
const catLabel = (i) => 'Nr. ' + String(i + 1).padStart(2, '0');

Promise.all(
  museum.slots.map(async (slot, i) => {
    const art = ARTWORKS[i % ARTWORKS.length];
    const key = `${slot.room}-${i}`;
    const res = await hang(scene, renderer, art, slot, catLabel(i), key);
    hung.set(key, { art, slot, w: res.w, h: res.h, index: i, light: res.light });
    order[i] = key;
    pickables.push(...res.pickables);
  }),
).finally(() => { aimSpots(); $('#loading').classList.add('gone'); });

// ---------- Betrachten: Bild anklicken = groß ansehen ----------
let viewing = null;   // id des Werks, das gerade groß gezeigt wird
let returnPose = null;

function viewArt(id) {
  const h = hung.get(id);
  if (!h) return;
  if (!viewing) returnPose = player.pose();
  viewing = id;
  player.locked = true;
  player.flyTo(viewPose(h.slot, h.w, h.h, camera), { instant: reduceMotion });
  $('#viewbar').hidden = false;
  $('#hint').classList.add('faded');
  if ($('#info').classList.contains('open')) showInfo(id);
}

function leaveView({ flyBack = true } = {}) {
  if (!viewing) return;
  viewing = null;
  $('#viewbar').hidden = true;
  if (flyBack && returnPose) {
    player.flyTo(returnPose, { instant: reduceMotion, onDone: () => { player.locked = false; } });
  } else {
    player.fly = null;
    player.locked = false;
  }
  returnPose = null;
}

function stepView(dir) {
  const i = order.indexOf(viewing);
  const next = order[(i + dir + order.length) % order.length];
  viewArt(next);
}

$('#vBack').onclick = () => leaveView();
$('#vPrev').onclick = () => stepView(-1);
$('#vNext').onclick = () => stepView(1);
$('#vInfo').onclick = () => viewing && showInfo(viewing);

// ---------- Infos (Schild anklicken) ----------
function showInfo(id) {
  const { art, index } = hung.get(id);
  $('#infoCat').textContent = catLabel(index);
  $('#infoImg').src = art.image;
  $('#infoImg').alt = art.title;
  $('#infoTitle').textContent = art.title || 'Ohne Titel';
  const facts = [
    ['Von', art.initials],
    ['Jahr', art.year],
    ['Technik', art.medium],
    ['Größe', art.size],
    ['Klasse', art.klasse],
  ].filter(([, v]) => v);
  if (art.example) facts.push(['Hinweis', 'Beispielbild (Platzhalter)']);
  const dl = $('#infoFacts');
  dl.replaceChildren(...facts.flatMap(([k, v]) => {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = v;
    return [dt, dd];
  }));
  $('#infoDesc').textContent = art.description || '';
  $('#info').classList.add('open');
}
const infoOpen = () => $('#info').classList.contains('open');
const closeInfo = () => $('#info').classList.remove('open');
$('#infoClose').onclick = closeInfo;

// Auf dem Handy: Infos nach rechts wegwischen
{
  const drawer = $('#info');
  let sx = null, sy = 0, dx = 0;
  drawer.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; dx = 0; });
  drawer.addEventListener('pointermove', (e) => {
    if (sx === null) return;
    dx = e.clientX - sx;
    if (Math.abs(e.clientY - sy) > Math.abs(dx) && dx < 20) { sx = null; drawer.style.transform = ''; return; } // senkrecht = scrollen
    if (dx > 0) { drawer.classList.add('swiping'); drawer.style.transform = `translateX(${dx}px)`; }
  });
  const end = () => {
    if (sx === null) return;
    sx = null;
    drawer.classList.remove('swiping'); drawer.style.transform = '';
    if (dx > 70) closeInfo();
  };
  drawer.addEventListener('pointerup', end);
  drawer.addEventListener('pointercancel', end);
}

// ---------- Maus und Touch ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointers = new Map();

function hitAt(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects([...pickables, ...museum.blockers, ...museum.floors], false)[0] || null;
}

stage.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
  stage.classList.add('dragging');
});

stage.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') hover(e); return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
  if (p.moved > 5 && !viewing) {
    const k = isTouch ? 0.006 : 0.0042;
    player.look(dx * k, dy * k);
    player.goTo([]);
    interacted();
  }
});

function endPointer(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (!pointers.size) stage.classList.remove('dragging');
  if (e.type === 'pointerup' && p.moved <= 6) click(e);
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);
stage.addEventListener('pointerleave', () => { marker.visible = false; });

function click(e) {
  const hit = hitAt(e);
  const kind = hit?.object.userData.kind;
  if (kind === 'info') { showInfo(hit.object.userData.artId); return; }
  // Ein Klick irgendwo in den Raum schließt die Infos
  if (infoOpen()) { closeInfo(); return; }
  if (kind === 'art') {
    const id = hit.object.userData.artId;
    if (viewing === id) leaveView(); else viewArt(id);
    interacted();
    return;
  }
  if (viewing) { leaveView(); return; }
  if (hit?.object.userData.kind === 'floor') {
    player.goTo(museum.route(player, { x: hit.point.x, z: hit.point.z }));
    pulse(hit.point);
    interacted();
  }
}

// Ring auf dem Boden: zeigt, wohin man geht
const marker = new THREE.Mesh(
  new THREE.RingGeometry(0.2, 0.26, 40),
  new THREE.MeshBasicMaterial({ color: 0xf4e3c0, transparent: true, opacity: 0.6, depthWrite: false }),
);
marker.rotation.x = -Math.PI / 2;
marker.visible = false;
scene.add(marker);
let pulseT = 0;
function pulse(p) { marker.position.set(p.x, 0.01, p.z); marker.visible = true; pulseT = 1; }

let hoverQueued = false, lastHover = null;
function hover(e) {
  lastHover = e;
  if (hoverQueued) return;
  hoverQueued = true;
  requestAnimationFrame(() => {
    hoverQueued = false;
    const hit = hitAt(lastHover);
    const kind = hit?.object.userData.kind;
    stage.classList.toggle('hover-art', kind === 'art');
    stage.classList.toggle('hover-info', kind === 'info');
    if (pulseT > 0) return;
    if (!viewing && hit?.object.userData.kind === 'floor') {
      marker.position.set(hit.point.x, 0.01, hit.point.z);
      marker.material.opacity = 0.4;
      marker.visible = true;
    } else marker.visible = false;
  });
}

// ---------- Tastatur ----------
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea')) return;
  if (e.code === 'Escape') {
    if (infoOpen()) closeInfo(); else leaveView();
    return;
  }
  if (e.code === 'Space') { e.preventDefault(); return; } // kein Springen
  player.keys[e.code] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (player.moving) {
    closeInfo();   // Losgehen schließt die Infos
    if (viewing) leaveView({ flyBack: false });
    player.goTo([]);
    interacted();
  }
});
addEventListener('keyup', (e) => { player.keys[e.code] = false; });
addEventListener('blur', () => { player.keys = {}; });

// ---------- Hinweis ----------
const hint = $('#hint');
hint.innerHTML = isTouch
  ? '<b>Ziehen</b> zum Umsehen · <b>Boden antippen</b> zum Hingehen · <b>Bild antippen</b> zum Vergrößern'
  : '<b>Ziehen</b> zum Umsehen · <b>W A S D</b> oder <b>Boden anklicken</b> zum Gehen · <b>Bild anklicken</b> zum Vergrößern';
let hinted = false;
function interacted() {
  if (hinted) return;
  hinted = true;
  setTimeout(() => hint.classList.add('faded'), 3000);
}

// ---------- Schleife ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 75 : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let spotT = 0;
// Nachbearbeitung: weiche Verschattung in Ecken und unter Möbeln (Ambient Occlusion)
let composer = null;
if (highQuality) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, stage.clientWidth, stage.clientHeight);
  ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.4, samples: 12 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  ao.blendIntensity = 1;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  const size = () => composer.setSize(stage.clientWidth, stage.clientHeight);
  addEventListener('resize', size); size();
}

renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  player.update(dt);
  updateRoom();
  spotT -= dt;
  if (spotT <= 0 && hung.size) { spotT = 0.25; aimSpots(); }
  if (pulseT > 0) {
    pulseT -= dt * 1.4;
    marker.material.opacity = Math.max(0, pulseT) * 0.8;
    marker.scale.setScalar(1 + (1 - pulseT) * 0.6);
    if (pulseT <= 0) { marker.visible = false; marker.scale.setScalar(1); }
  }
  if (composer) composer.render(); else renderer.render(scene, camera);
});

// Für Tests im Browser
window.__museum = { player, viewArt, leaveView, showInfo, hung, camera, museum };
