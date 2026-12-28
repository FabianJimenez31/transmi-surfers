import * as THREE from 'three';
import { clamp, damp, lerp } from '../core/util';
import type { Physics } from '../physics/physics';
import { STAGE_Y } from '../physics/busStage';
import type { BusPose } from '../render/busView';
import type { Input } from './input';
import type { Player } from './player';
/** Cámara en tercera persona. Trabaja en el marco del jugador y luego pasa al mundo. */
export class CameraRig {
  yaw = 0; pitch = 0.16; dist = 4.6; private cur = 4.6; private zoom = 0; private sh = 0; private look = new THREE.Vector3(); private idle = 0; private ty = 0; private first = true; fov = 58; indoor = 0; follow = true;
  constructor(private phys: Physics) {}
  shake(v: number) { this.sh = Math.max(this.sh, v); }
  snap(yaw: number) { this.yaw = yaw; this.pitch = 0.14; this.first = true; this.idle = 0; }
  update(dt: number, p: Player, pose: BusPose, input: Input, cam: THREE.PerspectiveCamera, alpha: number, roof: boolean) {
    const l = input.takeLook(), inBus = p.mode === 'bus'; this.yaw -= l.x; this.pitch = clamp(this.pitch + l.y, inBus ? -0.35 : -0.42, inBus ? 0.62 : 1.05); this.zoom = clamp(this.zoom + input.zoom, -1.6, 2.6); input.zoom = 0; const x = lerp(p.px, p.x, alpha), z = lerp(p.pz, p.z, alpha), y = lerp(p.py, p.y, alpha); this.idle = l.x || l.y ? 0 : this.idle + dt;
    // se acomoda detrás del jugador si no se mueve la cámara a mano
    if (this.follow && p.moving && this.idle > (input.touch ? 0.5 : 1.6)) { const a = Math.atan2(p.vx, p.vz); let d = (a - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; if (Math.abs(d) < 2.3) this.yaw += d * (1 - Math.exp(-dt * (input.touch ? 1.7 : 1.1))); }
    this.ty = this.first ? y : damp(this.ty, y, Math.abs(y - this.ty) > 1.5 ? 30 : 13, dt); const sit = p.state === 'sentado' || p.state === 'banca'; const H = sit ? 0.98 : 1.3, want = inBus ? clamp(2.35 + this.zoom * 0.4, 1.5, 3.4) : clamp((roof ? 3.9 : 4.7) + (p.running ? 0.35 : 0) + this.zoom, 2.2, 8); this.dist = want;
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp; const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw), off = inBus ? 0.12 : 0.34; const oy = (inBus ? STAGE_Y : 0) + this.ty + H; const o = { x, y: oy, z }; const so = this.phys.sweep(o, { x: rx, y: 0, z: rz }, off), t = { x: x + rx * so * 0.9, y: oy, z: z + rz * so * 0.9 }; const free = this.phys.sweep(t, { x: dx, y: dy, z: dz }, want); const d = Math.max(0.55, free - 0.05); /* dentro del bus busca el pasillo para no quedar contra la pared */ if (inBus && !p.moving && this.idle > 0.8 && free < 1.7) { const a = Math.sin(this.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2; let k = (a - this.yaw) % (Math.PI * 2); if (k > Math.PI) k -= Math.PI * 2; if (k < -Math.PI) k += Math.PI * 2; this.yaw += k * (1 - Math.exp(-dt * 2.2)); } this.cur = this.first || d < this.cur ? lerp(this.cur, d, this.first ? 1 : 1 - Math.exp(-28 * dt)) : damp(this.cur, d, 3.2, dt); if (this.cur > free) this.cur = d;
    const cx = t.x + dx * this.cur, cy = t.y + dy * this.cur - (inBus ? STAGE_Y : 0), cz = t.z + dz * this.cur, lx = t.x - dx * 4, ly = t.y - dy * 4 - (inBus ? STAGE_Y : 0), lz = t.z - dz * 4; this.sh = Math.max(0, this.sh - dt * 1.8); const s = this.sh * this.sh * 0.14, n = performance.now() * 0.03, ex = Math.sin(n * 1.7) * s, ey = Math.sin(n * 2.3 + 1) * s;
    if (inBus) { const a = pose.toWorld(cx, cz, _a), ax = a.x, az = a.z, b = pose.toWorld(clamp(lx, -29, 1), clamp(lz, -3, 3), _a); const yaw = this.yaw + b.yaw; cam.position.set(ax + ex, cy + ey, az); const fx = Math.sin(yaw) * cp, fz = Math.cos(yaw) * cp; this.look.set(ax + fx * 4, cy - dy * 4 + ey, az + fz * 4); void b; } else { cam.position.set(cx + ex, Math.max(0.35, cy + ey), cz); this.look.set(lx, ly, lz); }
    cam.lookAt(this.look); const f = this.fov + (p.running ? 4 : 0) + (inBus ? 10 : 0); if (Math.abs(cam.fov - f) > 0.05) { cam.fov = this.first ? f : damp(cam.fov, f, 5, dt); cam.updateProjectionMatrix(); } this.indoor = damp(this.indoor, inBus || roof ? 1 : 0, 8, dt); this.first = false;
  }
}
const _a = { x: 0, z: 0, yaw: 0 };
