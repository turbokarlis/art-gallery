// Gehen durch das Museum: Tastatur, Maus ziehen, Boden anklicken. Kein Springen.
import { ROOM } from './room.js';

export const EYE = 1.62;
const RADIUS = 0.4;
const SPEED = 2.4;

export class Player {
  constructor(camera, solids, wallGap = 0) {
    this.wallGap = wallGap; // Abstand der Absperrung von der Wand
    this.camera = camera;
    this.solids = solids;
    this.x = -4.2; this.z = 2.9; this.y = EYE;
    this.yaw = Math.atan2(-0.55, 0.83); this.pitch = 0;
    this.keys = {};
    this.walkTo = null;
    this.fly = null;
    this.locked = false; // im Betrachtungsmodus ist Gehen gesperrt
  }

  get moving() {
    const k = this.keys;
    return !!(k.KeyW || k.KeyS || k.KeyA || k.KeyD || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight || k.KeyQ || k.KeyE);
  }

  look(dx, dy) {
    this.yaw += dx;
    this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch + dy));
  }

  pose() { return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch }; }

  /** Weich zu einem Standpunkt gleiten. */
  flyTo(p, { duration = 1.1, instant = false, onDone } = {}) {
    let dy = p.yaw - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    if (instant) { Object.assign(this, { x: p.x, y: p.y, z: p.z, pitch: p.pitch }); this.yaw += dy; onDone?.(); return; }
    this.walkTo = null;
    this.fly = { t: 0, duration, from: this.pose(), to: { ...p, yaw: this.yaw + dy }, onDone };
  }

  collide() {
    const hw = ROOM.w / 2 - this.wallGap - RADIUS, hd = ROOM.d / 2 - this.wallGap - RADIUS;
    for (const s of this.solids) {
      const cx = Math.max(s.x - s.hx, Math.min(s.x + s.hx, this.x));
      const cz = Math.max(s.z - s.hz, Math.min(s.z + s.hz, this.z));
      let ox = this.x - cx, oz = this.z - cz; const d = Math.hypot(ox, oz);
      if (d < RADIUS) {
        if (d < 1e-6) { ox = 0; oz = 1; } else { ox /= d; oz /= d; }
        this.x = cx + ox * RADIUS; this.z = cz + oz * RADIUS;
      }
    }
    this.x = Math.max(-hw, Math.min(hw, this.x));
    this.z = Math.max(-hd, Math.min(hd, this.z));
  }

  update(dt) {
    const k = this.keys;
    if (this.fly) {
      const f = this.fly; f.t += dt / f.duration;
      const t = Math.min(1, f.t), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) this[key] = f.from[key] + (f.to[key] - f.from[key]) * e;
      if (t >= 1) { this.fly = null; f.onDone?.(); }
    } else if (!this.locked) {
      const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      const str = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
      const turn = (k.ArrowLeft || k.KeyQ ? 1 : 0) - (k.ArrowRight || k.KeyE ? 1 : 0);
      const run = k.ShiftLeft || k.ShiftRight ? 1.8 : 1;
      this.yaw += turn * 1.7 * dt;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      if (fwd || str) {
        const n = Math.hypot(fwd, str);
        this.x += ((fx * fwd + rx * str) / n) * SPEED * run * dt;
        this.z += ((fz * fwd + rz * str) / n) * SPEED * run * dt;
        this.walkTo = null;
        this.collide();
      }
      if (this.walkTo) {
        const dx = this.walkTo.x - this.x, dz = this.walkTo.z - this.z, d = Math.hypot(dx, dz);
        if (d < 0.05) this.walkTo = null;
        else {
          const step = Math.min(d, Math.max(0.6, Math.min(SPEED, d * 2)) * dt);
          const px = this.x, pz = this.z;
          this.x += (dx / d) * step; this.z += (dz / d) * step;
          this.collide();
          if (Math.hypot(this.x - px, this.z - pz) < step * 0.2) this.walkTo = null; // hängt an einem Hindernis
        }
      }
      // Augenhöhe bleibt immer gleich: kein Springen, kein Fliegen
      this.y += (EYE - this.y) * Math.min(1, dt * 8);
    }
    this.camera.position.set(this.x, this.y, this.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
