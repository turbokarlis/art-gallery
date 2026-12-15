// Größe eines Werks an der Wand. Ohne three.js, damit der Editor dieselbe Rechnung nutzen kann
// wie das 3D-Museum (artworks.js): Die Maße im Editor stimmen so genau mit dem Rundgang überein.

export const MAX_H = 1.7;        // höchstes Bild, wenn der Platz nichts anderes sagt (m)
export const SCALE_MIN = 0.3;    // kleinste einstellbare Größe (30 %)

/** Größe als Anteil 0.3–1; fehlt sie oder ist sie ungültig, gilt 1 (so groß, wie der Platz erlaubt). */
export function clampScale(s) {
  const v = Number(s);
  return Number.isFinite(v) && v > 0 ? Math.min(1, Math.max(SCALE_MIN, v)) : 1;
}

/**
 * Breite und Höhe des Bildes ohne Rahmen (m).
 * @param {number} ar  Seitenverhältnis Breite / Höhe
 * @param {{maxW:number, maxH?:number}} slot  Platz an der Wand
 * @param {number} [scale]  Größe an der Wand (art.scale)
 */
export function wallSize(ar, slot, scale = 1) {
  const maxW = slot.maxW, maxH = slot.maxH || MAX_H;
  let w, h;
  if (ar >= maxW / maxH) { w = maxW; h = w / ar; } else { h = maxH; w = h * ar; }
  const k = clampScale(scale);
  return { w: w * k, h: h * k };
}
