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

/** Stoffbespannung (Damast) in Weinrot, wie in historischen Gemäldegalerien. */
export function damask() {
  const [c, x] = canvas(256);
  x.fillStyle = '#6e1a22'; x.fillRect(0, 0, 256, 256);
  const r = rng(3);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(0,0,0,${r() * 0.06})`; x.fillRect(r() * 256, r() * 256, 1, 2 + r() * 3); }
  x.strokeStyle = 'rgba(30,4,8,0.28)'; x.fillStyle = 'rgba(30,4,8,0.16)'; x.lineWidth = 2;
  const motif = (cx, cy) => {
    x.beginPath(); x.moveTo(cx, cy - 46); x.bezierCurveTo(cx + 30, cy - 20, cx + 30, cy + 20, cx, cy + 46);
    x.bezierCurveTo(cx - 30, cy + 20, cx - 30, cy - 20, cx, cy - 46); x.fill(); x.stroke();
    x.beginPath(); x.arc(cx, cy, 9, 0, Math.PI * 2); x.stroke();
  };
  motif(64, 64); motif(192, 192); motif(192, -64); motif(-64, 192); motif(64, 320); motif(320, 64);
  return c;
}

/** Grünlicher Marmor für den Sockel der Wände. */
export function marble() {
  const [c, x] = canvas(512);
  x.fillStyle = '#5f6b5f'; x.fillRect(0, 0, 512, 512);
  const r = rng(9);
  for (let i = 0; i < 60; i++) {
    x.strokeStyle = r() < 0.5 ? 'rgba(225,230,215,0.22)' : 'rgba(30,38,32,0.3)';
    x.lineWidth = 0.6 + r() * 2.2;
    x.beginPath(); let px = r() * 512, py = r() * 512; x.moveTo(px, py);
    for (let s = 0; s < 14; s++) { px += (r() - 0.3) * 50; py += (r() - 0.5) * 40; x.lineTo(px, py); }
    x.stroke();
  }
  return c;
}

/** Parkettboden mit Fischgrät-ähnlichem Stabmuster. */
export function parquet() {
  const [c, x] = canvas(1024);
  const r = rng(7);
  const bw = 32, bl = 128;
  for (let gy = -1; gy < 1024 / bw + 1; gy++) {
    for (let gx = -1; gx < 1024 / bl + 2; gx++) {
      const off = (gy % 2) * (bl / 2);
      const l = 34 + r() * 9, s = 38 + r() * 12, h = 26 + r() * 6;
      x.fillStyle = `hsl(${h} ${s}% ${l}%)`;
      x.fillRect(gx * bl + off, gy * bw, bl, bw);
      x.globalAlpha = 0.1;
      for (let g = 0; g < 5; g++) {
        x.strokeStyle = r() < 0.5 ? '#2a170a' : '#e8c79c'; x.lineWidth = 1;
        const yy = gy * bw + r() * bw;
        x.beginPath(); x.moveTo(gx * bl + off, yy); x.lineTo(gx * bl + off + bl, yy + (r() - 0.5) * 4); x.stroke();
      }
      x.globalAlpha = 1;
      x.strokeStyle = 'rgba(20,10,4,0.45)'; x.lineWidth = 1.5;
      x.strokeRect(gx * bl + off, gy * bw, bl, bw);
    }
  }
  return c;
}

/** Kassettendecke in Cremeweiß. */
export function coffers() {
  const [c, x] = canvas(256);
  x.fillStyle = '#e9e1d1'; x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#d6ccb8'; x.fillRect(28, 28, 200, 200);
  x.fillStyle = '#e2d9c6'; x.fillRect(44, 44, 168, 168);
  x.strokeStyle = 'rgba(180,138,60,0.7)'; x.lineWidth = 3; x.strokeRect(44, 44, 168, 168);
  x.fillStyle = 'rgba(180,138,60,0.75)'; x.beginPath(); x.arc(128, 128, 14, 0, Math.PI * 2); x.fill();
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
