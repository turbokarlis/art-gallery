// Gehen durch das Museum: Tastatur, Joystick (Touch), Maus ziehen, Boden anklicken. Kein Springen.
import { RADIUS } from './museum.js';

export const EYE = 1.62;
const SPEED = 2.4;

export class Player {
  /**
   * @param {(x:number, z:number) => boolean} walkable  liegt der Punkt auf begehbarem Boden?
   */
  constructor(camera, solids, walkable, start = { x: 0, z: 0, yaw: 0 }) {
    this.camera = camera;
    this.solids = solids;
    this.walkable = walkable;
    this.x = start.x; this.z = start.z; this.y = EYE;
    this.yaw = start.yaw; this.pitch = 0;
    this.lookQ = { x: 0, y: 0 }; // noch nicht ausgeführtes Umsehen (Finger)
    this.lookV = { x: 0, y: 0 }; // Schwung nach dem Loslassen
    this.keys = {};
    this.axis = { x: 0, y: 0 };   // Joystick auf dem Handy: x = seitwärts, y = vorwärts, je −1 … 1
    this.path = [];   // weitere Wegpunkte nach walkTo (z. B. durch Türen)
    this.walkTo = null;
    this.fly = null;
    this.locked = false; // im Betrachtungsmodus ist Gehen gesperrt
  }

  get moving() {
    const k = this.keys;
    if (this.axis.x || this.axis.y) return true;
    return !!(k.KeyW || k.KeyS || k.KeyA || k.KeyD || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight || k.KeyQ || k.KeyE);
  }

  look(dx, dy) {
    this.yaw += dx;
    this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch + dy));
  }

  /** Umsehen mit dem Finger: weich nachgeführt, nach dem Loslassen kurz ausrollend. */
  lookSoft(dx, dy) { this.lookQ.x += dx; this.lookQ.y += dy; }
  /** Schwung nach dem Loslassen (rad/s); 0 = sofort anhalten. */
  fling(vx = 0, vy = 0) { this.lookV.x = vx; this.lookV.y = vy; }

  pose() { return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch }; }

  /** Weich zu einem Standpunkt gleiten. */
  flyTo(p, { duration = 1.1, instant = false, onDone } = {}) {
    let dy = p.yaw - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (instant) { Object.assign(this, { x: p.x, y: p.y, z: p.z, pitch: p.pitch }); this.yaw += dy; onDone?.(); return; }
    this.walkTo = null;
    this.lookQ = { x: 0, y: 0 }; this.fling();
    this.fly = { t: 0, duration, from: this.pose(), to: { ...p, yaw: this.yaw + dy }, onDone };
  }

  /** Bewegung von (px, pz) auf die aktuelle Position prüfen: an Wänden entlanggleiten, Möbeln ausweichen. */
  collide(px, pz) {
    for (const s of this.solids) {
      const cx = Math.max(s.x - s.hx, Math.min(s.x + s.hx, this.x));
      const cz = Math.max(s.z - s.hz, Math.min(s.z + s.hz, this.z));
      let ox = this.x - cx, oz = this.z - cz; const d = Math.hypot(ox, oz);
      if (d < RADIUS) {
        if (d < 1e-6) { ox = 0; oz = 1; } else { ox /= d; oz /= d; }
        this.x = cx + ox * RADIUS; this.z = cz + oz * RADIUS;
      }
    }
    if (this.walkable(this.x, this.z)) return;
    if (this.walkable(this.x, pz)) { this.z = pz; return; }
    if (this.walkable(px, this.z)) { this.x = px; return; }
    this.x = px; this.z = pz;
  }

  /** Zu einem Ziel gehen, unterwegs über die Wegpunkte (Türen). */
  goTo(points) {
    this.path = points.slice(1);
    this.walkTo = points[0] || null;
  }

  update(dt) {
    const k = this.keys;
    if (this.fly) {
      const f = this.fly; f.t += dt / f.duration;
      const t = Math.min(1, f.t), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) this[key] = f.from[key] + (f.to[key] - f.from[key]) * e;
      if (t >= 1) { this.fly = null; f.onDone?.(); }
    } else if (!this.locked) {
      // Tasten und Joystick zusammen; mit dem Joystick geht man stufenlos langsam bis normal schnell
      const a = this.axis;
      const fwd = Math.max(-1, Math.min(1, (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + a.y));
      const str = Math.max(-1, Math.min(1, (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + a.x));
      const turn = (k.ArrowLeft || k.KeyQ ? 1 : 0) - (k.ArrowRight || k.KeyE ? 1 : 0);
      const run = k.ShiftLeft || k.ShiftRight ? 1.8 : 1;
      this.yaw += turn * 1.7 * dt;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const px0 = this.x, pz0 = this.z;
      if (fwd || str) {
        const n = Math.max(1, Math.hypot(fwd, str));   // schräg nicht schneller, analog darf langsamer sein
        this.x += ((fx * fwd + rx * str) / n) * SPEED * run * dt;
        this.z += ((fz * fwd + rz * str) / n) * SPEED * run * dt;
        this.walkTo = null; this.path = [];
        this.collide(px0, pz0);
      }
      if (this.walkTo) {
        const dx = this.walkTo.x - this.x, dz = this.walkTo.z - this.z, d = Math.hypot(dx, dz);
        if (d < (this.path.length ? 0.3 : 0.05)) this.walkTo = this.path.shift() || null;
        else {
          const step = Math.min(d, Math.max(0.6, Math.min(SPEED, d * 2)) * dt);
          const px = this.x, pz = this.z;
          this.x += (dx / d) * step; this.z += (dz / d) * step;
          this.collide(px, pz);
          if (Math.hypot(this.x - px, this.z - pz) < step * 0.2) { this.walkTo = null; this.path = []; } // hängt an einem Hindernis
        }
      }
      // Augenhöhe bleibt immer gleich: kein Springen, kein Fliegen
      this.y += (EYE - this.y) * Math.min(1, dt * 8);
    }
    if (!this.fly) {
      // Fingerbewegung in ca. 40 ms weich nachziehen: kein Ruckeln, wenn Touch-Ereignisse unregelmäßig kommen
      const q = this.lookQ, v = this.lookV;
      q.x += v.x * dt; q.y += v.y * dt;
      const decay = Math.exp(-dt * 6);   // Schwung ist nach ca. 0,4 s weg
      v.x *= decay; v.y *= decay;
      if (Math.abs(v.x) + Math.abs(v.y) < 0.02) this.fling();
      const a = 1 - Math.exp(-dt * 26);
      this.look(q.x * a, q.y * a);
      q.x -= q.x * a; q.y -= q.y * a;
    }
    this.camera.position.set(this.x, this.y, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
