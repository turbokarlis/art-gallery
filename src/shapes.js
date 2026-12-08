// Wiederverwendbare Formen mit abgerundeten Kanten.
import * as THREE from 'three';

/**
 * Rechteckiger Ring mit abgerundetem Profil (für Bilderrahmen, Türrahmen, Paneele).
 * Die Fase ist in die Maße eingerechnet: außen ow × oh, innen iw × ih.
 * Die Geometrie liegt in der XY-Ebene, Vorderseite bei z = depth.
 */
export function ringGeometry(ow, oh, iw, ih, depth, bevel = 0.01, segments = 3) {
  const b = Math.min(bevel, (ow - iw) / 4, (oh - ih) / 4);
  const shape = new THREE.Shape();
  const ox = ow / 2 - b, oy = oh / 2 - b, ix = iw / 2 + b, iy = ih / 2 + b;
  shape.moveTo(-ox, -oy); shape.lineTo(ox, -oy); shape.lineTo(ox, oy); shape.lineTo(-ox, oy); shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-ix, -iy); hole.lineTo(-ix, iy); hole.lineTo(ix, iy); hole.lineTo(ix, -iy); hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: segments, curveSegments: 1,
  });
  geo.translate(0, 0, b);
  return geo;
}

/** Abgerundete Platte (z. B. Tischplatte, Sockel). Liegt in XY, Dicke in z. */
export function slabGeometry(w, h, depth, bevel = 0.02, segments = 3) {
  const b = Math.min(bevel, w / 4, h / 4, depth / 3);
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + b, -h / 2 + b); s.lineTo(w / 2 - b, -h / 2 + b); s.lineTo(w / 2 - b, h / 2 - b); s.lineTo(-w / 2 + b, h / 2 - b); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, depth - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: segments, curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2 + b);
  return geo;
}

/** Gedrechseltes Möbelbein. */
export function turnedLeg(height = 0.3, radius = 0.032) {
  const r = radius, h = height;
  const pts = [
    [0, 0], [r * 0.55, 0], [r * 0.6, h * 0.06], [r * 0.75, h * 0.12], [r * 0.7, h * 0.35],
    [r * 1.0, h * 0.62], [r * 1.05, h * 0.72], [r * 0.85, h * 0.8], [r * 1.1, h * 0.88], [r * 1.1, h], [0, h],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}
