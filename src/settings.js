// Einstellungen der Besucherinnen und Besucher. Bleiben in diesem Browser gespeichert.
// Musik und Besucher-Figuren kommen hier dazu, sobald es sie gibt.

const KEY = 'gallerie:einstellungen:v1';

/**
 * @typedef {Object} Settings
 * @property {'hoch'|'mittel'|'schnell'} quality  Bildqualität
 * @property {number} sensitivity                 Umsehen: 0.5 (langsam) … 1.8 (schnell)
 * @property {boolean} invert                     Umsehen umgekehrt: Finger nach rechts = Blick nach rechts
 * @property {boolean} smooth                     sanfte Kamerafahrten (aus = sofort springen)
 * @property {boolean} hints                      Hinweis zur Steuerung anzeigen
 */

const isTouch = () => matchMedia('(pointer: coarse)').matches;
// Schwaches Gerät: wenig Arbeitsspeicher (nur Chrome/Android meldet das) oder sehr kleiner Bildschirm
const isWeak = () => (navigator.deviceMemory || 8) <= 4 || Math.min(screen.width, screen.height) < 360;

/** Voreinstellung der Bildqualität: Computer hoch, Handy/Tablet mittel, schwache Handys schnell */
function defaultQuality() {
  if (!isTouch()) return 'hoch';
  return isWeak() ? 'schnell' : 'mittel';
}

/** @returns {Settings} */
export function defaultSettings() {
  return {
    quality: defaultQuality(),
    sensitivity: 1,
    invert: true,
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
      if (typeof raw.invert === 'boolean') s.invert = raw.invert;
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
