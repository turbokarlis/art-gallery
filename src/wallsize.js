// Größe eines Werks an der Wand. Ohne three.js, damit der Editor dieselbe Rechnung nutzen kann
// wie das 3D-Museum (artworks.js): Die Maße im Editor stimmen so genau mit dem Rundgang überein.

export const MAX_H = 1.7;        // höchstes Bild, wenn der Platz nichts anderes sagt (m)

/**
 * Breite und Höhe des Bildes ohne Rahmen (m): so groß, wie der Platz erlaubt, im Seitenverhältnis.
 * @param {number} ar  Seitenverhältnis Breite / Höhe
 * @param {{maxW:number, maxH?:number}} slot  Platz an der Wand (bei großen Bildern aus spanSlot)
 */
export function wallSize(ar, slot) {
  const maxW = slot.maxW, maxH = slot.maxH || MAX_H;
  if (ar >= maxW / maxH) return { w: maxW, h: maxW / ar };
  return { w: maxH * ar, h: maxH };
}
