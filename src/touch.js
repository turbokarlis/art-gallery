// Virtueller Joystick für Handy und Tablet: mit dem Daumen unten links gehen,
// mit dem anderen Finger auf der Bühne weiter umsehen (jeder Finger hat seinen eigenen Pointer).

import './touch.css';

const DEAD = 0.12;   // kleine Bewegungen um die Mitte zählen nicht

/**
 * @param {HTMLElement} parent
 * @param {{ signal: AbortSignal, onChange: (x: number, y: number) => void, onStart?: () => void }} o
 *   x = seitwärts (−1 links … 1 rechts), y = vorwärts (−1 zurück … 1 vor)
 */
export function createJoystick(parent, { signal, onChange, onStart }) {
  const el = document.createElement('div');
  el.className = 'joystick';
  el.setAttribute('aria-hidden', 'true');   // mit Tastatur geht man mit W A S D
  el.innerHTML = '<div class="joystick-base"><div class="joystick-knob"></div></div>';
  parent.appendChild(el);
  const base = el.firstElementChild;
  const knob = base.firstElementChild;
  const on = (t, type, fn, o = {}) => t.addEventListener(type, fn, { ...o, signal });

  let id = null, cx = 0, cy = 0, radius = 1;
  let x = 0, y = 0;

  function set(px, py) {
    let dx = px - cx, dy = py - cy;
    const d = Math.hypot(dx, dy);
    if (d > radius) { dx *= radius / d; dy *= radius / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    // Analog: Totzone abziehen, danach leicht gekrümmt, damit langsames Gehen gut dosierbar ist
    const m = Math.min(1, d / radius);
    const k = m < DEAD ? 0 : Math.pow((m - DEAD) / (1 - DEAD), 1.3) / (m || 1);
    const nx = (dx / radius) * k, ny = (-dy / radius) * k;
    if (nx !== x || ny !== y) { x = nx; y = ny; onChange(x, y); }
  }

  function release() {
    if (id === null) return;
    id = null;
    el.classList.remove('active');
    knob.style.transform = '';
    if (x || y) { x = 0; y = 0; onChange(0, 0); }
  }

  on(el, 'pointerdown', (e) => {
    if (id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    id = e.pointerId;
    el.setPointerCapture(id);
    const r = base.getBoundingClientRect();
    cx = r.left + r.width / 2; cy = r.top + r.height / 2;
    radius = r.width * 0.36;
    el.classList.add('active');
    onStart?.();
    set(e.clientX, e.clientY);
  });
  on(el, 'pointermove', (e) => { if (e.pointerId === id) set(e.clientX, e.clientY); });
  on(el, 'pointerup', (e) => { if (e.pointerId === id) release(); });
  on(el, 'pointercancel', (e) => { if (e.pointerId === id) release(); });
  on(el, 'lostpointercapture', (e) => { if (e.pointerId === id) release(); });
  on(el, 'contextmenu', (e) => e.preventDefault());

  return { el, release, get active() { return id !== null; } };
}
