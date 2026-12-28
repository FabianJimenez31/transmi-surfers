import { DIM, PLAYER } from '../config/game';
import { bus as ev } from '../core/events';
import { angleDelta, clamp, damp, dampAngle } from '../core/util';
import type { Physics } from '../physics/physics';
import { BusStage, STAGE_Y } from '../physics/busStage';
import type { Bus, Fleet } from '../transport/fleet';
import { BusPose } from '../render/busView';
import type { Profile } from '../config/profiles';
const B = DIM.bus;
export type Pose = 'libre' | 'sentado' | 'banca' | 'agarrado';
export interface Mods { speed: number; accel: number; drift: number; push: { x: number; z: number }; canRun: boolean }
/** Jugador con dos marcos: el mundo y el interior del bus. Coordenadas a los pies. */
export class Player {
  mode: 'mundo' | 'bus' = 'mundo'; bus: Bus | null = null; pose: BusPose = new BusPose(); x = 0; y = 0; z = 0; px = 0; py = 0; pz = 0; yaw = 0; pyaw = 0; vx = 0; vy = 0; vz = 0; grounded = true; state: Pose = 'libre'; seat = -1; stun = 0; stunAnim = 'stumble'; running = false; moving = false; anim = 'idle'; onceAnim = ''; onceT = 0; air = 0; stage: BusStage; stepT = 0; coyote = 0; private kx = 0; private kz = 0;
  constructor(private phys: Physics, private fleet: Fleet, public prof: Profile) { this.stage = new BusStage(phys); }
  setFleet(f: Fleet) { this.fleet = f; }
  private syncBody() { this.phys.teleport(this.x, this.mode === 'bus' ? this.y + STAGE_Y : this.y, this.z); }
  place(x: number, y: number, z: number, yaw: number) { this.mode = 'mundo'; this.bus = null; this.x = this.px = x; this.y = this.py = y; this.z = this.pz = z; this.yaw = this.pyaw = yaw; this.vx = this.vy = this.vz = 0; this.state = 'libre'; this.seat = -1; this.stun = 0; this.onceT = 0; this.syncBody(); }
  /** Posición en el mundo, sin importar el marco. */
  world() { if (this.mode === 'mundo') return { x: this.x, y: this.y, z: this.z, yaw: this.yaw }; const p = this.pose.toWorld(this.x, this.z, { x: 0, z: 0, yaw: 0 }); return { x: p.x, y: this.y, z: p.z, yaw: this.yaw + p.yaw }; }
  refreshPose(alpha = 1) { if (this.bus) this.pose.compute(this.fleet, this.bus, alpha); }
  /** Cruza una puerta abierta hacia adentro. Devuelve el giro que debe sumar la cámara. */
  board(b: Bus): number { this.pose.compute(this.fleet, b, 1); const l = this.pose.toLocal(this.x, this.z), yaw = this.pose.sec[0].yaw; this.mode = 'bus'; this.bus = b; this.x = this.px = l.x; this.z = this.pz = l.z; this.y = this.py = B.floorY; this.yaw = this.pyaw = this.yaw - yaw; const c = Math.cos(yaw), s = Math.sin(yaw), vx = this.vx, vz = this.vz; this.vx = vx * c - vz * s; this.vz = vx * s + vz * c; this.stage.setup(b.bi); for (let i = 0; i < 6; i++) this.stage.open(i, b.door > 0.6 && (b.bi || i < 4)); this.syncBody(); return -yaw; }
  alight(y: number): number { const w = this.pose.toWorld(this.x, this.z, { x: 0, z: 0, yaw: 0 }), c = Math.cos(w.yaw), s = Math.sin(w.yaw), vx = this.vx, vz = this.vz; this.mode = 'mundo'; this.bus = null; this.x = this.px = w.x; this.z = this.pz = w.z; this.y = this.py = y; this.yaw = this.pyaw = this.yaw + w.yaw; this.vx = vx * c + vz * s; this.vz = -vx * s + vz * c; this.state = 'libre'; this.seat = -1; this.syncBody(); return w.yaw; }
  hit(anim: string, t: number, kx = 0, kz = 0) { this.stun = Math.max(this.stun, t); this.stunAnim = anim; this.onceT = 0; this.kx = kx; this.kz = kz; if (this.state === 'agarrado') this.state = 'libre'; }
  once(anim: string, t: number) { this.onceAnim = anim; this.onceT = t; }
  sit(x: number, y: number, z: number, yaw: number, kind: 'sentado' | 'banca', seat = -1) { this.x = x; this.z = z; this.y = y; this.yaw = yaw; this.vx = this.vz = this.vy = 0; this.state = kind; this.seat = seat; }
  /** Se levanta hacia el espacio libre indicado. */
  stand(x = this.x, z = this.z) { this.state = 'libre'; this.seat = -1; this.x = x; this.z = z; this.syncBody(); }
  step(dt: number, ax: { x: number; y: number; run: boolean }, camYaw: number, jump: boolean, m: Mods) {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; if (this.onceT > 0) this.onceT -= dt; this.stepT += dt;
    if (this.state === 'sentado' || this.state === 'banca') { this.anim = 'sit'; this.moving = this.running = false; this.phys.step(); return; }
    let ix = ax.x, iy = ax.y; if (this.stun > 0) { this.stun -= dt; ix = iy = 0; } const mag = clamp(Math.hypot(ix, iy)); if (this.state === 'agarrado') { if (mag > 0.35) this.state = 'libre'; else { ix = iy = 0; } }
    this.running = ax.run && mag > 0.5 && m.canRun; const sp = (this.running ? PLAYER.run * this.prof.run : PLAYER.walk * this.prof.speed) * m.speed * (this.mode === 'bus' ? 0.72 : 1); const s = Math.sin(camYaw), c = Math.cos(camYaw), tx = (s * iy - c * ix) * sp, tz = (c * iy + s * ix) * sp, k = (this.grounded ? PLAYER.accel : PLAYER.airAccel) * m.accel;
    this.vx = damp(this.vx, tx, k * 0.75, dt); this.vz = damp(this.vz, tz, k * 0.75, dt); if (this.stun > 0) { this.kx *= Math.exp(-3 * dt); this.kz *= Math.exp(-3 * dt); } else this.kx = this.kz = 0; this.coyote = this.grounded ? 0.12 : this.coyote - dt; if (jump && this.coyote > 0 && this.stun <= 0) { this.vy = PLAYER.jump * Math.sqrt(this.prof.jump); this.coyote = 0; this.grounded = false; this.state = 'libre'; ev.emit('sfx', { name: 'salto', vol: 0.5 }); } this.vy += PLAYER.gravity * dt;
    const drift = this.mode === 'bus' && this.state !== 'agarrado' ? m.drift : 0; const r = this.phys.move((this.vx + drift + this.kx) * dt + m.push.x, this.vy * dt, (this.vz + this.kz) * dt + m.push.z); this.x += r.x; this.y += r.y; this.z += r.z; if (r.grounded && this.vy <= 0) { if (!this.grounded && this.air > 0.35) ev.emit('sfx', { name: 'caida', vol: 0.4 }); this.vy = -1.5; this.grounded = true; this.air = 0; } else { if (r.y >= -1e-5 && this.vy > 0 && r.y < this.vy * dt * 0.3) this.vy = 0; this.air += dt; this.grounded = this.air < 0.08 && this.vy <= 0; } this.phys.step();
    const rs = Math.hypot(this.vx, this.vz); this.moving = rs > 0.35 && mag > 0.05; if (this.moving) this.yaw = dampAngle(this.yaw, Math.atan2(this.vx, this.vz), 12, dt); this.v = rs;
    const a = this.stun > 0 ? this.stunAnim : !this.grounded ? 'air' : this.moving ? (rs > PLAYER.walk * 1.25 ? 'run' : 'walk') : this.state === 'agarrado' ? 'hold' : this.onceT > 0 ? this.onceAnim : 'idle'; if (a !== this.anim) this.anim = a; if (this.moving && this.grounded) { this.stride += rs * dt; if (this.stride > (this.running ? 1.75 : 1.05)) { this.stride = 0; ev.emit('player:step', { run: this.running }); } }
    if (this.y < (this.mode === 'bus' ? -3 : -6)) { this.y = this.mode === 'bus' ? B.floorY : 1; this.vy = 0; if (this.mode === 'bus') { this.z = 0; } this.syncBody(); }
  }
  v = 0; private stride = 0;
  /** Corrige la posición sin pasar por la física (puertas que se cierran, vehículos). */
  nudge(dx: number, dz: number) { const r = this.phys.move(dx, 0, dz); this.x += r.x; this.z += r.z; }
  setXZ(x: number, z: number) { this.x = x; this.z = z; this.syncBody(); }
  lerpYaw(alpha: number) { return this.pyaw + angleDelta(this.pyaw, this.yaw) * alpha; }
}
