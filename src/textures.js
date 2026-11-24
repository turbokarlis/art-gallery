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
    const l = 50 + r() * 8, sat = 42 + r() * 10, hue = 30 + r() * 5;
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
