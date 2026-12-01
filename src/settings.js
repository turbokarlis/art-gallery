// Einstellungen der Besucherinnen und Besucher. Bleiben in diesem Browser gespeichert.
// Musik und Besucher-Figuren kommen hier dazu, sobald es sie gibt.

const KEY = 'gallerie:einstellungen:v1';

/**
 * @typedef {Object} Settings
 * @property {'hoch'|'mittel'|'schnell'} quality  Bildqualität
 * @property {number} sensitivity                 Umsehen: 0.5 (langsam) … 1.8 (schnell)
 * @property {boolean} smooth                     sanfte Kamerafahrten (aus = sofort springen)
 * @property {boolean} hints                      Hinweis zur Steuerung anzeigen
 */

const isTouch = () => matchMedia('(pointer: coarse)').matches;

/** @returns {Settings} */
export function defaultSettings() {
  return {
    quality: isTouch() ? 'mittel' : 'hoch',
    sensitivity: 1,
    smooth: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    hints: true,
  };
}

/** @returns {Settings} */
export function loadSettings() {
  const s = defaultSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      if (['hoch', 'mittel', 'schnell'].includes(raw.quality)) s.quality = raw.quality;
      if (typeof raw.sensitivity === 'number') s.sensitivity = Math.min(1.8, Math.max(0.5, raw.sensitivity));
      if (typeof raw.smooth === 'boolean') s.smooth = raw.smooth;
      if (typeof raw.hints === 'boolean') s.hints = raw.hints;
    }
  } catch { /* privates Fenster o. Ä. */ }
  if (new URLSearchParams(location.search).has('einfach')) s.quality = 'schnell';
  return s;
}

/** @param {Settings} s */
export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* egal, gilt dann nur bis zum Neuladen */ }
}
