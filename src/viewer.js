// Der begehbare 3D-Rundgang. Wird von der öffentlichen Seite (main.js) und als Vorschau
// im Editor gestartet: startMuseum(container, data) … später stop().
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildMuseum } from './museum.js';
import { spanSlot } from './rooms.js';
import { hang, viewPose } from './artworks.js';
import { Player } from './player.js';
import { imageSrc, youtubeEmbed, youtubeThumb, KIND_LABEL } from './store.js';
import { loadSettings } from './settings.js';
import { attractShots } from './attract.js';
import { createJoystick } from './touch.js';

const MARKUP = `
  <div id="stage" aria-label="3D-Museum. Ziehen zum Umsehen, W A S D zum Gehen."></div>
  <header class="topbar">
    <div class="brand">
      <span class="eyebrow">Virtuelles Museum</span>
      <span class="name">Schülerkunst</span>
      <span class="room" data-id="roomName" aria-live="polite"></span>
    </div>
    <button class="btn primary exit" data-id="exit" hidden>‹ Zurück zum Editor</button>
  </header>
  <nav class="menubar" data-id="menu" hidden aria-label="Menü">
    <button class="btn round" data-id="mInfo" aria-label="Über das Museum" title="Über das Museum">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/></svg>
    </button>
    <button class="btn round" data-id="mSettings" aria-label="Einstellungen" title="Einstellungen">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>
    </button>
  </nav>
  <div class="attract-fade" data-id="fade"></div>
  <div class="hint" data-id="hint"></div>
  <div class="viewbar" data-id="viewbar" hidden>
    <button class="btn" data-id="vPrev" aria-label="Vorheriges Werk">‹</button>
    <button class="btn" data-id="vInfo">Infos</button>
    <button class="btn primary" data-id="vBack">Zurück</button>
    <button class="btn" data-id="vNext" aria-label="Nächstes Werk">›</button>
  </div>
  <aside class="drawer" data-id="info" aria-label="Informationen zum Werk">
    <div class="sheet-grip" aria-hidden="true"></div>
    <header>
      <span class="catno" data-id="infoCat"></span>
      <button class="icon-btn" data-id="infoClose" aria-label="Schließen">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </header>
    <div class="body">
      <div class="art-img" data-id="infoMedia"></div>
      <h1 class="art-title" data-id="infoTitle"></h1>
      <dl class="facts" data-id="infoFacts"></dl>
      <p class="art-desc" data-id="infoDesc"></p>
    </div>
  </aside>
  <div class="loading" data-id="loading">Das Museum öffnet …</div>`;

/**
 * @param {HTMLElement} container
 * @param {import('./store.js').MuseumData} data
 * @param {{ startRoom?: string, onExit?: () => void, attract?: boolean,
 *   menu?: { onInfo: () => void, onSettings: () => void, onHome: () => void },
 *   onReady?: () => void }} [opts]
 *   attract = mit einem langsamen Rundflug beginnen (Hintergrund der Startseite); enter() betritt das Museum.
 */
export function startMuseum(container, data, opts = {}) {
  container.innerHTML = MARKUP;
  const $ = (id) => container.querySelector(`[data-id="${id}"]`);
  // Name des Museums oben links (ohne Namen bleibt „Schülerkunst“ stehen)
  if (data.name) container.querySelector('.brand .name').textContent = data.name;
  const stage = container.querySelector('#stage');
  const ac = new AbortController();
  const on = (target, type, fn, o = {}) => target.addEventListener(type, fn, { ...o, signal: ac.signal });
  const coarse = matchMedia('(pointer: coarse)');
  let isTouch = coarse.matches;
  container.classList.add('museum-view');
  container.classList.toggle('touch', isTouch);
  let settings = loadSettings();
  let reduceMotion = !settings.smooth;
  let attract = !!opts.attract;
  container.classList.toggle('attract', attract);

  if (opts.onExit) {
    $('exit').hidden = false;
    $('exit').onclick = () => opts.onExit();
  }
  if (opts.menu) {
    $('menu').hidden = false;
    $('mInfo').onclick = () => opts.menu.onInfo();
    $('mSettings').onclick = () => opts.menu.onSettings();
    const brand = container.querySelector('.brand');
    brand.classList.add('link');
    brand.setAttribute('role', 'button');
    brand.tabIndex = 0;
    brand.title = 'Zur Startseite';
    brand.setAttribute('aria-label', 'Zur Startseite');
    on(brand, 'click', () => opts.menu.onHome());
    on(brand, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.menu.onHome(); } });
  }
  const failed = (msg) => {
    $('loading').textContent = msg;
    opts.onReady?.({ error: msg });
    return { stop: () => { ac.abort(); container.replaceChildren(); }, enter() {}, toAttract() {}, applySettings() {} };
  };

  if (!data.rooms.length) return failed('Das Museum hat noch keine Räume.');

  // ---------- Renderer, Szene, Kamera ----------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return failed('Dieser Browser kann leider keine 3D-Grafik anzeigen.');
  }
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1416);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 100);
  camera.rotation.order = 'YXZ';

  // ---------- Museum: alle Räume, Türen entstehen automatisch dort, wo Räume aneinandergrenzen ----------
  const museum = buildMuseum(scene, renderer, data.rooms);
  const startRoom = museum.rooms.find((r) => r.id === opts.startRoom)
    || museum.rooms.find((r) => r.type === 'eingang') || museum.rooms[0];
  const player = new Player(camera, museum.solids, museum.walkable, {
    x: startRoom.x, z: startRoom.z1 - 1.6, yaw: 0,   // an der Südwand, Blick nach Norden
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
    $('roomName').textContent = r.name;
    sunTo(r);
  }

  // ---------- Kunstwerke aufhängen: was im Editor auf welchen Platz gelegt wurde ----------
  /** @type {Map<string, {art: any, src: string, slot: any, w: number, h: number, index: number, light: any}>} */
  const hung = new Map();
  const pickables = [];
  const arts = new Map(data.artworks.map((a) => [a.id, a]));
  // Große Bilder (data.spans) belegen mehrere Plätze: dann hängt das Bild mittig über allen
  const spans = data.spans || {};
  const placed = museum.slots.filter((s) => arts.get(data.hangings[s.key]))
    .map((s) => ({ slot: spanSlot(museum.slots, s.key, spans[s.key] || 1), art: arts.get(data.hangings[s.key]) }));
  const order = placed.map((p) => p.slot.key);
  const catLabel = (i) => 'Nr. ' + String(i + 1).padStart(2, '0');

  Promise.all(
    placed.map(async ({ slot, art }, i) => {
      const src = art.kind === 'video' && art.youtube ? youtubeThumb(art.youtube) : await imageSrc(art.image);
      if (ac.signal.aborted) return;
      const res = await hang(scene, renderer, { ...art, image: src }, slot, catLabel(i), slot.key);
      if (ac.signal.aborted) return;
      hung.set(slot.key, { art, src, slot, w: res.w, h: res.h, index: i, light: res.light });
      pickables.push(...res.pickables);
    }),
  ).catch((e) => console.error(e)).finally(() => {
    if (ac.signal.aborted) return;
    aimSpots();
    $('loading').classList.add('gone');
    opts.onReady?.({ rooms: museum.rooms.length, works: placed.length });
  });

  // ---------- Betrachten: Bild anklicken = groß ansehen ----------
  let viewing = null;   // Platz des Werks, das gerade groß gezeigt wird
  let returnPose = null;

  function viewArt(id) {
    const h = hung.get(id);
    if (!h) return;
    if (!viewing) returnPose = player.pose();
    viewing = id;
    player.locked = true;
    player.flyTo(viewPose(h.slot, h.w, h.h, camera), { instant: reduceMotion });
    $('viewbar').hidden = false;
    container.classList.add('viewing');
    $('hint').classList.add('faded');
    // Videos spielen in den Infos
    if (infoOpen() || h.art.kind === 'video') showInfo(id);
  }

  function leaveView({ flyBack = true } = {}) {
    if (!viewing) return;
    viewing = null;
    $('viewbar').hidden = true;
    container.classList.remove('viewing');
    if (flyBack && returnPose) {
      player.flyTo(returnPose, { instant: reduceMotion, onDone: () => { player.locked = false; } });
    } else {
      player.fly = null;
      player.locked = false;
    }
    returnPose = null;
  }

  function stepView(dir) {
    if (!order.length) return;
    const i = order.indexOf(viewing);
    viewArt(order[(i + dir + order.length) % order.length]);
  }

  $('vBack').onclick = () => leaveView();
  $('vPrev').onclick = () => stepView(-1);
  $('vNext').onclick = () => stepView(1);
  $('vInfo').onclick = () => viewing && showInfo(viewing);

  // ---------- Infos (Schild anklicken) ----------
  function showInfo(id) {
    const { art, src, index } = hung.get(id);
    $('infoCat').textContent = catLabel(index);
    const media = $('infoMedia');
    if (art.kind === 'video' && art.youtube) {
      const f = document.createElement('iframe');
      f.src = youtubeEmbed(art.youtube);
      f.title = art.title || 'Video';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      f.className = 'video';
      media.replaceChildren(f);
    } else {
      const img = document.createElement('img');
      img.src = src; img.alt = art.title || '';
      media.replaceChildren(img);
    }
    $('infoTitle').textContent = art.title || 'Ohne Titel';
    const facts = [
      ['Von', art.initials],
      ['Jahr', art.year],
      ['Technik', art.medium],
      ['Größe', art.size],
      ...data.categories.map((c) => [c.name, art.tags?.[c.id]]),
    ].filter(([, v]) => v);
    if (art.kind === 'video') facts.push(['Art', KIND_LABEL.video]);
    if (art.example) facts.push(['Hinweis', 'Beispielbild (Platzhalter)']);
    $('infoFacts').replaceChildren(...facts.flatMap(([k, v]) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      return [dt, dd];
    }));
    $('infoDesc').textContent = art.description || '';
    $('info').querySelector('.body').scrollTop = 0;
    $('info').classList.add('open');
    container.classList.add('info-open');
  }
  const infoOpen = () => $('info').classList.contains('open');
  const closeInfo = () => {
    $('info').classList.remove('open');
    container.classList.remove('info-open');
    $('infoMedia').querySelector('iframe')?.remove(); // Video anhalten
  };
  $('infoClose').onclick = closeInfo;

  // Auf dem Handy: Infos wegwischen. Als Seitenleiste nach rechts, als Blatt von unten (Hochformat) nach unten.
  // Mit Touch-Ereignissen statt Pointern, damit das Scrollen im Text das Wischen nicht abbricht.
  const sheetMode = matchMedia('(max-width: 600px) and (orientation: portrait)');
  {
    const drawer = $('info');
    const body = drawer.querySelector('.body');
    let sx = null, sy = 0, d = 0, mode = null, sheet = false;   // mode: null = noch unklar, 'swipe' oder 'scroll'
    on(drawer, 'touchstart', (e) => {
      if (e.touches.length !== 1) { sx = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; d = 0; mode = null;
      sheet = sheetMode.matches;
    }, { passive: true });
    on(drawer, 'touchmove', (e) => {
      if (sx === null || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!mode) {
        if (Math.abs(dx) + Math.abs(dy) < 8) return;
        const atTop = body.scrollTop <= 0 || !body.contains(e.target);
        mode = sheet
          ? (dy > 0 && Math.abs(dy) > Math.abs(dx) && atTop ? 'swipe' : 'scroll')
          : (dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll');
      }
      if (mode !== 'swipe') return;
      e.preventDefault();
      d = Math.max(0, sheet ? dy : dx);
      drawer.classList.add('swiping');
      drawer.style.transform = sheet ? `translateY(${d}px)` : `translateX(${d}px)`;
    }, { passive: false });
    const end = () => {
      if (sx === null) return;
      sx = null;
      if (mode !== 'swipe') return;
      drawer.classList.remove('swiping');
      drawer.style.transform = '';
      if (d > Math.min(90, (sheet ? drawer.offsetHeight : drawer.offsetWidth) * 0.25)) closeInfo();
    };
    on(drawer, 'touchend', end);
    on(drawer, 'touchcancel', end);
  }

  // ---------- Maus und Touch ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointers = new Map();

  function hitAt(e, ox = 0, oy = 0) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX + ox - r.left) / r.width) * 2 - 1, -((e.clientY + oy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects([...pickables, ...museum.blockers, ...museum.floors], false)[0] || null;
  }

  /** Touch erkannt (auch auf Laptops mit Touchscreen): Joystick einblenden. */
  function setTouch(t) {
    if (isTouch === t) return;
    isTouch = t;
    container.classList.toggle('touch', t);
    updateHint();
  }
  on(coarse, 'change', () => setTouch(coarse.matches));
  // Älteres iOS Safari zoomt mit zwei Fingern trotz touch-action: hier abfangen
  on(container, 'gesturestart', (e) => e.preventDefault());

  on(stage, 'pointerdown', (e) => {
    if (e.pointerType === 'touch') setTouch(true);
    if (attract) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, vx: 0, vy: 0, t: e.timeStamp });
    player.fling();   // Finger aufsetzen hält den Schwung an
    stage.classList.add('dragging');
  });

  on(stage, 'pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') hover(e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
    if (p.moved > 5 && !viewing) {
      // Umsehen geht auch, während man zu einem angeklickten Punkt läuft
      if (e.pointerType === 'mouse') {
        const k = 0.0042 * settings.sensitivity;
        player.look(dx * k, dy * k);
      } else {
        // Finger: der Raum bewegt sich etwa so weit wie der Finger (Punkt unter dem Finger bleibt fast darunter),
        // senkrecht etwas gedämpft, damit man beim Drehen nicht ungewollt nach oben/unten kippt.
        const k = (THREE.MathUtils.degToRad(camera.fov) / (stage.clientHeight || 800)) * 1.6 * settings.sensitivity;
        const lx = dx * k, ly = dy * k * 0.6;
        player.lookSoft(lx, ly);
        const dt = Math.max(1, e.timeStamp - p.t) / 1000;
        p.t = e.timeStamp;
        p.vx = p.vx * 0.6 + (lx / dt) * 0.4; p.vy = p.vy * 0.6 + (ly / dt) * 0.4;
      }
      interacted();
    }
  });

  function endPointer(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    pointers.delete(e.pointerId);
    if (!pointers.size) stage.classList.remove('dragging');
    // Kurz ausrollen lassen, aber nur wenn der Finger beim Loslassen noch in Bewegung war
    if (e.type === 'pointerup' && e.pointerType !== 'mouse' && p.moved > 6 && e.timeStamp - p.t < 60 && !viewing) {
      const cap = 4;
      player.fling(Math.max(-cap, Math.min(cap, p.vx)) * 0.5, Math.max(-cap, Math.min(cap, p.vy)) * 0.3);
    }
    if (e.type === 'pointerup' && p.moved <= 6) click(e);
  }
  on(stage, 'pointerup', endPointer);
  on(stage, 'pointercancel', endPointer);
  on(stage, 'pointerleave', () => { marker.visible = false; });

  function click(e) {
    let hit = hitAt(e);
    // Mit dem Finger sind die Schilder klein: ein Tipp knapp daneben zählt auch
    if (e.pointerType !== 'mouse' && !['info', 'art'].includes(hit?.object.userData.kind)) {
      const R = 20;
      for (let i = 0; i < 8; i++) {
        const h = hitAt(e, Math.cos((i * Math.PI) / 4) * R, Math.sin((i * Math.PI) / 4) * R);
        if (h?.object.userData.kind === 'info') { hit = h; break; }
      }
    }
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
      if (ac.signal.aborted) return;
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
  on(window, 'keydown', (e) => {
    if (attract || e.target.closest?.('input, textarea, select, dialog')) return;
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
  on(window, 'keyup', (e) => { player.keys[e.code] = false; });
  on(window, 'blur', () => { player.keys = {}; joystick.release(); });

  // ---------- Joystick (Handy, Tablet) ----------
  const joystick = createJoystick(container, {
    signal: ac.signal,
    onChange(x, y) {
      player.axis = { x, y };
      if ((!x && !y) || attract) return;
      // Losgehen schließt die Infos und beendet das Betrachten, wie mit der Tastatur
      if (infoOpen()) closeInfo();
      if (viewing) leaveView({ flyBack: false });
      player.goTo([]);
      interacted();
    },
  });

  // ---------- Hinweis ----------
  const hint = $('hint');
  function updateHint() {
    hint.innerHTML = isTouch
      ? '<span><b>Joystick</b> zum Gehen</span><span><b>Wischen</b> zum Umsehen</span><span><b>Boden</b> oder <b>Bild antippen</b></span>'
      : '<b>Ziehen</b> zum Umsehen · <b>W A S D</b> oder <b>Boden anklicken</b> zum Gehen · <b>Bild anklicken</b> zum Vergrößern';
  }
  updateHint();
  let hinted = !settings.hints;
  if (hinted) hint.classList.add('faded');
  function interacted() {
    if (hinted) return;
    hinted = true;
    setTimeout(() => hint.classList.add('faded'), 3000);
  }

  // ---------- Schleife ----------
  let composer = null;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 75 : 60;
    camera.updateProjectionMatrix();
    composer?.setSize(w, h);
  }
  on(window, 'resize', resize);

  // Werk betrachten und Infos offen: das Bild rückt in den freien Teil des Bildschirms
  // (über das Blatt von unten bzw. neben die Seitenleiste), statt dahinter zu verschwinden.
  const framing = { k: 1, x: 0, y: 0 };   // Maßstab und Verschiebung der Bildmitte in Pixeln
  function updateFraming(dt) {
    const w = stage.clientWidth, h = stage.clientHeight;
    let k = 1, x = 0, y = 0;
    if (viewing && infoOpen() && w && h) {
      const d = $('info');
      let fy = 0, fw = w, fh = h;
      if (sheetMode.matches) {
        fy = container.querySelector('.topbar').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 8;
        fh = h - d.offsetHeight - fy;
      } else fw = w - d.offsetWidth;
      k = Math.max(0.3, Math.min(1, fw / w, fh / h));
      x = fw / 2 - w / 2; y = fy + fh / 2 - h / 2;
    }
    const a = reduceMotion ? 1 : Math.min(1, dt * 8);
    framing.k += (k - framing.k) * a; framing.x += (x - framing.x) * a; framing.y += (y - framing.y) * a;
    if (k === 1 && !x && !y && Math.abs(framing.k - 1) < 0.002 && Math.abs(framing.x) < 0.5 && Math.abs(framing.y) < 0.5) {
      Object.assign(framing, { k: 1, x: 0, y: 0 });
      if (camera.view?.enabled) camera.clearViewOffset();
      return;
    }
    const f = framing;
    camera.setViewOffset(w * f.k, h * f.k, -(w / 2 + f.x - (w * f.k) / 2), -(h / 2 + f.y - (h * f.k) / 2), w, h);
  }
  // Drehen des Handys, Adressleiste im Browser, Editor-Fenster: die Bühne selbst beobachten
  const ro = new ResizeObserver(() => resize());
  ro.observe(stage);
  ac.signal.addEventListener('abort', () => ro.disconnect());

  // Nachbearbeitung: weiche Verschattung in Ecken und unter Möbeln (Ambient Occlusion), nur bei „Hoch“
  let aoComposer = null;
  function makeComposer() {
    if (aoComposer) return aoComposer;
    aoComposer = new EffectComposer(renderer);
    aoComposer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, stage.clientWidth || 1, stage.clientHeight || 1);
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.4, thickness: 1.2, scale: 1.4, samples: 12 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = 1;
    aoComposer.addPass(ao);
    aoComposer.addPass(new OutputPass());
    return aoComposer;
  }

  // Bildqualität: im Rundflug der Startseite reicht eine geringe Auflösung, das Bild ist ohnehin unscharf
  function applyQuality() {
    const dpr = window.devicePixelRatio || 1;
    const q = settings.quality;
    // Handys haben oft 3 Bildpunkte je Pixel: mehr als 2 sieht man kaum, kostet aber viel Akku
    const ratio = attract ? Math.min(dpr, 1) * 0.5
      : q === 'hoch' ? Math.min(dpr, 2)
      : q === 'mittel' ? Math.min(dpr, isTouch ? 1.25 : 1.5)
      : 1;
    renderer.setPixelRatio(ratio);
    aoComposer?.setPixelRatio(ratio);
    // Schattenkarte: scharf bei „Hoch“, bei „Mittel“ kleiner, bei „Schnell“ ganz ohne Schatten
    const mapSize = q === 'hoch' ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== mapSize) {
      sun.shadow.mapSize.set(mapSize, mapSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    const shadows = q !== 'schnell';
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows;
      scene.traverse((o) => { (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => { m.needsUpdate = true; }); });
    }
    composer = !attract && q === 'hoch' ? makeComposer() : null;
    resize();
  }
  applyQuality();

  let last = performance.now();
  let spotT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (attract) runAttract(dt);
    player.update(dt);
    updateFraming(dt);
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
  }
  renderer.setAnimationLoop(frame);

  // Im Hintergrund (anderer Tab, Handy gesperrt) nicht weiterrechnen: spart Akku
  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      renderer.setAnimationLoop(null);
      player.keys = {};
      joystick.release();
      pointers.clear();
      stage.classList.remove('dragging');
    } else {
      last = performance.now();
      renderer.setAnimationLoop(frame);
    }
  });

  // ---------- Rundflug für die Startseite ----------
  // Langsame Kamerafahrten durch die Räume, dazwischen kurz abblenden.
  const fade = $('fade');
  const shots = attractShots(museum.rooms, [...new Set(placed.map((p) => p.slot.room))]);
  let shotIdx = -1, shotT = 0;
  const SHOT = 11, FADE = 1.1;
  function setShot(i) {
    shotIdx = i % shots.length;
    shotT = 0;
  }
  function runAttract(dt) {
    if (!shots.length) return;
    if (shotIdx < 0) setShot(0);
    shotT += dt;
    if (shotT >= SHOT) setShot(shotIdx + 1);
    const s = shots[shotIdx], t = shotT / SHOT;
    const e = t * t * (3 - 2 * t) * 0.5 + t * 0.5; // fast gleichmäßig, weich am Anfang und Ende
    player.fly = null; player.walkTo = null; player.path = [];
    player.x = s.from.x + (s.to.x - s.from.x) * e;
    player.z = s.from.z + (s.to.z - s.from.z) * e;
    player.y = s.from.y + (s.to.y - s.from.y) * e;
    player.yaw = s.from.yaw + (s.to.yaw - s.from.yaw) * e;
    player.pitch = s.from.pitch + (s.to.pitch - s.from.pitch) * e;
    const edge = Math.min(shotT, SHOT - shotT);
    fade.style.opacity = shots.length > 0 ? String(Math.max(0, 1 - edge / FADE)) : '0';
  }

  const startPose = { x: player.x, y: player.y, z: player.z, yaw: 0, pitch: 0 };
  /** Vom Rundflug ins Museum: kurz abblenden, an den Eingang stellen, Steuerung freigeben. */
  function enter() {
    if (!attract) return;
    attract = false;
    container.classList.remove('attract');
    Object.assign(player, startPose, { fly: null, walkTo: null, path: [], keys: {}, axis: { x: 0, y: 0 }, locked: false });
    fade.style.opacity = '0';
    currentRoom = null;
    applyQuality();
    if (settings.hints && !hinted) hint.classList.remove('faded');
  }
  /** Zurück zur Startseite: der Rundflug läuft wieder. */
  function toAttract() {
    if (attract) return;
    closeInfo();
    leaveView({ flyBack: false });
    joystick.release();
    attract = true;
    container.classList.add('attract');
    applyQuality();
  }
  function applySettings(s) {
    settings = { ...s };
    reduceMotion = !settings.smooth;
    applyQuality();
    if (!settings.hints) hint.classList.add('faded');
  }

  // Für Tests im Browser
  window.__museum = { player, viewArt, leaveView, showInfo, hung, camera, museum };

  function stop() {
    ac.abort();
    renderer.setAnimationLoop(null);
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => m.dispose());
    });
    aoComposer?.dispose?.();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    container.replaceChildren();
    if (window.__museum?.player === player) delete window.__museum;
  }
  return { stop, enter, toAttract, applySettings };
}
