// Prozedurale Texturen für den Platzhalter-Raum.
// Werden später durch die eigenen Blender-Modelle und Texturen ersetzt.
import * as THREE from 'three';

export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(c, renderer, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/**
 * Helles Fischgrätparkett. Die Kachel wiederholt sich nahtlos
 * (Kantenlänge = Vielfaches von 8 Stabbreiten).
 */
export function herringbone() {
  const S = 1024, W = 32, L = 4 * W;
  const [c, x] = canvas(S);
  x.fillStyle = '#c9a877'; x.fillRect(0, 0, S, S);
  const r = rng(12);
  const plank = (px, py, pw, ph) => {
    const l = 46 + r() * 9, sat = 46 + r() * 10, hue = 29 + r() * 5;
    x.fillStyle = `hsl(${hue} ${sat}% ${l}%)`;
    x.fillRect(px, py, pw, ph);
    x.globalAlpha = 0.07;
    const horiz = pw > ph;
    for (let gI = 0; gI < 4; gI++) {
      x.strokeStyle = r() < 0.5 ? '#6b4a26' : '#fff3dd'; x.lineWidth = 1;
      x.beginPath();
      if (horiz) { const yy = py + r() * ph; x.moveTo(px, yy); x.lineTo(px + pw, yy + (r() - 0.5) * 3); }
      else { const xx = px + r() * pw; x.moveTo(xx, py); x.lineTo(xx + (r() - 0.5) * 3, py + ph); }
      x.stroke();
    }
    x.globalAlpha = 1;
    x.strokeStyle = 'rgba(70,45,20,0.35)'; x.lineWidth = 1.2;
    x.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  };
  // Treppenmuster aus liegenden und stehenden Stäben, versetzt wiederholt
  for (let m = -12; m <= 12; m++) {
    for (let i = -40; i <= 40; i++) {
      const ox = i * W + m * L, oy = i * W - m * L;
      if (ox > S + L || oy > S + L || ox < -2 * L || oy < -2 * L) continue;
      plank(ox, oy, L, W);
      plank(ox, oy + W, W, L);
    }
  }
  return c;
}

/** Schild neben dem Bild: Titel, Initialen, Jahr. */
export function plaque(art, catLabel) {
  const [c, x] = canvas(512, 280);
  x.fillStyle = '#fbf8f1'; x.fillRect(0, 0, 512, 280);
  x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 4; x.strokeRect(2, 2, 508, 276);
  x.fillStyle = '#8a8076'; x.font = '500 22px system-ui, sans-serif';
  x.fillText(catLabel.toUpperCase(), 30, 50);
  x.fillStyle = '#1f1a1a'; x.font = '600 40px Georgia, "Times New Roman", serif';
  wrap(x, art.title || 'Ohne Titel', 30, 104, 452, 44, 2);
  x.font = '500 30px system-ui, sans-serif'; x.fillStyle = '#2b2526';
  x.fillText([art.initials, art.year].filter(Boolean).join(', '), 30, 206);
  x.font = '400 21px system-ui, sans-serif'; x.fillStyle = '#7a7069';
  x.fillText('Für mehr Infos anklicken', 30, 248);
  return c;
}

function trunc(x, s, w) {
  if (x.measureText(s).width <= w) return s;
  while (s.length && x.measureText(s + '…').width > w) s = s.slice(0, -1);
  return s + '…';
}
function wrap(x, s, X, Y, w, lh, max) {
  const words = s.split(/\s+/); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const t = line ? line + ' ' + words[i] : words[i];
    if (x.measureText(t).width > w && line) {
      if (n === max - 1) { x.fillText(trunc(x, line + ' ' + words.slice(i).join(' '), w), X, Y + n * lh); return; }
      x.fillText(line, X, Y + n * lh); n++; line = words[i];
    } else line = t;
  }
  x.fillText(line, X, Y + n * lh);
}

// ---------- Materialstrukturen (Putz, Holz, Stoff) ----------

/** Wertrauschen, das sich nahtlos wiederholt. */
function tileNoise(size, cells, seed) {
  const r = rng(seed);
  const g = Array.from({ length: cells * cells }, () => r());
  const at = (x, y) => g[((y % cells) + cells) % cells * cells + ((x % cells) + cells) % cells];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * cells, fy = (y / size) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    out[y * size + x] = a + (b - a) * sy;
  }
  return out;
}

function fbm(size, seed, octaves = [[4, 0.5], [8, 0.25], [16, 0.15], [64, 0.1]]) {
  const out = new Float32Array(size * size);
  octaves.forEach(([cells, amp], i) => {
    const n = tileNoise(size, cells, seed + i * 17);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
  });
  return out;
}

/** Normal-Map aus einer Höhenkarte (nahtlos). */
function normalFromHeight(hgt, size, strength) {
  const [c, x] = canvas(size);
  const img = x.createImageData(size, size);
  const H = (i, j) => hgt[((j + size) % size) * size + ((i + size) % size)];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength;
    const dy = (H(i, j + 1) - H(i, j - 1)) * strength;
    const len = Math.hypot(dx, dy, 1);
    const k = (j * size + i) * 4;
    img.data[k] = ((-dx / len) * 0.5 + 0.5) * 255;
    img.data[k + 1] = ((dy / len) * 0.5 + 0.5) * 255;
    img.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export function dataTexture(c, renderer, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}

/** Feiner Wandputz: leichte Helligkeitswolken (Farbe) und eine sanfte Oberflächenstruktur. */
export function plaster() {
  const S = 512;
  const h = fbm(S, 5);
  const [c, x] = canvas(S);
  const img = x.createImageData(S, S);
  for (let k = 0; k < h.length; k++) {
    const v = 236 + (h[k] - 0.5) * 30;
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v; img.data[k * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const fine = fbm(S, 9, [[32, 0.4], [128, 0.6]]);
  return { color: c, normal: normalFromHeight(fine, S, 1.4) };
}

/** Dunkles, poliertes Holz mit Maserung (Maserung läuft horizontal). */
export function woodGrain(base = [42, 31, 24]) {
  const W = 1024, H = 256;
  const [c, x] = canvas(W, H);
  const r = rng(21);
  const img = x.createImageData(W, H);
  const n = tileNoise(256, 8, 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const warp = n[(j % 256) * 256 + (i % 256)] * 9;
    const ring = Math.sin((j + warp) * 0.55 + Math.sin(i * 0.004) * 6) * 0.5 + 0.5;
    const f = 0.85 + ring * 0.25;
    const k = (j * W + i) * 4;
    img.data[k] = base[0] * f; img.data[k + 1] = base[1] * f; img.data[k + 2] = base[2] * f; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.globalAlpha = 0.18;
  for (let s = 0; s < 40; s++) {
    x.strokeStyle = r() < 0.5 ? '#000' : '#6b4a33'; x.lineWidth = 0.6 + r();
    const y0 = r() * H; x.beginPath(); x.moveTo(0, y0);
    for (let i = 0; i <= W; i += 64) x.lineTo(i, y0 + Math.sin(i * 0.01 + s) * 3);
    x.stroke();
  }
  return c;
}

/** Stoffgewebe für die Sofas (Normal-Map). */
export function fabricNormal() {
  const S = 256, h = new Float32Array(S * S);
  const r = rng(33);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const warp = Math.sin((i / 4) * Math.PI), weft = Math.sin((j / 4) * Math.PI);
    h[j * S + i] = ((Math.floor(i / 4) + Math.floor(j / 4)) % 2 ? warp : weft) * 0.5 + r() * 0.25;
  }
  return normalFromHeight(h, S, 1.2);
}

/** Schrift auf einer Tafel (z. B. Saalname über der Tür). */
export function textSign(text, { w = 512, h = 128, bg = '#241a13', fg = '#d8b56a', size = 64, family = 'Georgia, "Times New Roman", serif', spacing = 12 } = {}) {
  const [c, x] = canvas(w, h);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  // Lange Namen werden kleiner geschrieben, damit sie auf die Tafel passen
  let sp = spacing;
  for (; size > 20; size -= 2) {
    sp = spacing * size / 64;
    x.font = `600 ${size}px ${family}`;
    if ('letterSpacing' in x) x.letterSpacing = sp + 'px';
    if (x.measureText(text).width <= w - 56) break;
  }
  x.fillText(text, w / 2, h / 2 + 4);
  return c;
}

/** Grünes Notausgang-Schild mit Pfeil. */
export function exitSign() {
  const [c, x] = canvas(512, 192);
  x.fillStyle = '#0f7a3e'; x.fillRect(0, 0, 512, 192);
  x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.strokeRect(10, 10, 492, 172);
  x.fillStyle = '#ffffff'; x.font = '700 56px system-ui, sans-serif'; x.textBaseline = 'middle';
  x.fillText('AUSGANG', 40, 98);
  x.beginPath(); x.moveTo(380, 70); x.lineTo(450, 96); x.lineTo(380, 122); x.closePath(); x.fill();
  x.fillRect(340, 88, 50, 16);
  return c;
}

/** Lüftungsgitter aus Messing (Rautenmuster). */
export function ventGrille() {
  const [c, x] = canvas(256, 116);
  x.fillStyle = '#7d6440'; x.fillRect(0, 0, 256, 116);
  x.fillStyle = '#120d09';
  for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) {
    const cx = 18 + i * 20 + (j % 2) * 10, cy = 14 + j * 22;
    if (cx > 240) continue;
    x.beginPath(); x.moveTo(cx, cy - 8); x.lineTo(cx + 7, cy); x.lineTo(cx, cy + 8); x.lineTo(cx - 7, cy); x.closePath(); x.fill();
  }
  return c;
}
