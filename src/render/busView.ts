import * as THREE from 'three';
import { DIM } from '../config/game';
import type { Bus, Fleet } from '../transport/fleet';
import type { Route } from '../transport/network';
import type { Sample } from '../transport/geometry';
import type { Assets } from './assets';
import { glassMat, interiorMat, patch, U } from './materials';
import { simplify } from './lod';
import { mat } from './batch';
import { Led } from '../world/signage';
const B = DIM.bus; export const SECS: [number, number][] = [B.secA as [number, number], B.secB as [number, number], B.secC as [number, number]];
const _a: Sample = { x: 0, z: 0, dx: 1, dz: 0 }, _b: Sample = { x: 0, z: 0, dx: 1, dz: 0 };
export interface SecPose { x: number; z: number; yaw: number }
/** Pose de cada vagón y conversión entre coordenadas desenrolladas del bus y el mundo. */
export class BusPose {
  sec: SecPose[] = []; n = 3; roll = 0;
  compute(f: Fleet, b: Bus, alpha: number) { this.n = b.bi ? 3 : 2; for (let i = 0; i < this.n; i++) { const [s0, s1] = SECS[i]; f.pose(b, s0, alpha, _a); f.pose(b, s1, alpha, _b); const o = this.sec[i] ?? (this.sec[i] = { x: 0, z: 0, yaw: 0 }); o.x = _a.x; o.z = _a.z; o.yaw = Math.atan2(-(_a.z - _b.z), _a.x - _b.x); } return this; }
  private one(i: number, x: number, z: number, o: { x: number; z: number; yaw: number }) { const s = this.sec[i], lx = x + SECS[i][0], c = Math.cos(s.yaw), n = Math.sin(s.yaw); o.x = s.x + c * lx + n * z; o.z = s.z - n * lx + c * z; o.yaw = s.yaw; return o; }
  /** x desenrollado (0 al frente, negativo atrás), z a la derecha. Suaviza en los fuelles. */
  toWorld(x: number, z: number, o: { x: number; z: number; yaw: number }) {
    for (let i = 0; i < this.n - 1; i++) { const m = -(SECS[i][1] + SECS[i + 1][0]) / 2, w = 1.3; if (Math.abs(x - m) < w) { const t = 0.5 - (x - m) / (2 * w), a = this.one(i, x, z, { x: 0, z: 0, yaw: 0 }), b = this.one(i + 1, x, z, { x: 0, z: 0, yaw: 0 }); let d = b.yaw - a.yaw; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; o.x = a.x + (b.x - a.x) * t; o.z = a.z + (b.z - a.z) * t; o.yaw = a.yaw + d * t; return o; } if (x > m) return this.one(i, x, z, o); }
    return this.one(this.n - 1, x, z, o);
  }
  /** Mundo a coordenadas del bus usando el vagón más cercano. */
  toLocal(wx: number, wz: number) { let best = { x: 0, z: 0 }, d = Infinity; for (let i = 0; i < this.n; i++) { const s = this.sec[i], a = wx - s.x, b = wz - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw), lx = a * c - b * n, lz = a * n + b * c, len = SECS[i][1] - SECS[i][0], over = Math.max(0, lx, -len - lx) + Math.max(0, Math.abs(lz) - B.halfW); if (over < d) { d = over; best = { x: lx - SECS[i][0], z: lz }; } } return { ...best, d }; }
}
/** Buses visibles: exterior, interior, vidrios, puertas y avisos luminosos por instancias. */
export class BusViews {
  group = new THREE.Group(); private im = new Map<string, THREE.InstancedMesh>(); private leds = new Map<string, { front: THREE.MeshBasicMaterial; back: THREE.MeshBasicMaterial; led: Led }>(); private signs: THREE.Mesh[] = []; shown: { bus: Bus; pose: BusPose; d: number }[] = []; private pool: BusPose[] = [];
  constructor(A: Assets, private cap: number) {
    const ext = patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.08, envMapIntensity: 1.15 }), { interior: true }), int = interiorMat(), gl = glassMat(); int.side = THREE.DoubleSide;
    const add = (n: string, g: THREE.BufferGeometry, m: THREE.Material, k: number, sh: boolean) => { const i = new THREE.InstancedMesh(g, m, k); i.count = 0; i.frustumCulled = false; i.castShadow = sh; i.receiveShadow = m !== gl; if (m === gl) i.renderOrder = 4; this.im.set(n, i); this.group.add(i); };
    for (const s of ['A', 'Bm', 'Be', 'C']) { add(`${s}_ext`, A.props.get(`bus_${s}_ext`)!, ext, cap, true); const g = A.props.get(`bus_${s}_int`)!; add(`${s}_int`, g, int, cap, false); add(`${s}_low`, simplify(g, 0.22, 0.04), int, cap, false); add(`${s}_glass`, A.props.get(`bus_${s}_glass`)!, gl, cap, false); }
    add('joint_ext', A.props.get('bus_joint_ext')!, ext, cap * 2, true); add('joint_int', A.props.get('bus_joint_int')!, int, cap * 2, false); add('door_ext', A.props.get('bus_door_ext')!, ext, cap * 12, true); add('door_glass', A.props.get('bus_door_glass')!, gl, cap * 12, false);
    const pg = new THREE.PlaneGeometry(1.95, 0.4); for (let i = 0; i < cap * 2; i++) { const m = new THREE.Mesh(pg); m.visible = false; this.signs.push(m); this.group.add(m); }
    const hg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.beam = new THREE.InstancedMesh(hg, beamMat(), cap); this.beam.count = 0; this.beam.frustumCulled = false; this.beam.renderOrder = 1; this.group.add(this.beam);
  }
  private beam: THREE.InstancedMesh;
  private mats(r: Route) { let m = this.leds.get(r.key); if (!m) { const led = new Led(92, 19, 5); led.set([{ t: `${r.service.code} ${r.terminus.name.replace('Portal ', 'P. ').toUpperCase()}` }]); const front = new THREE.MeshBasicMaterial({ map: led.tex, toneMapped: false }); m = { front, back: front, led }; this.leds.set(r.key, m); } return m; }
  private put(n: string, m: THREE.Matrix4) { const i = this.im.get(n)!; if (i.count < i.instanceMatrix.count) i.setMatrixAt(i.count++, m); }
  /** own = bus del jugador; hideOwn oculta su carrocería cuando la cámara va adentro. */
  update(f: Fleet, cam: THREE.Vector3, alpha: number, view: number, own: Bus | null, hideOwn: boolean) {
    for (const i of this.im.values()) i.count = 0; this.beam.count = 0; for (const s of this.signs) s.visible = false; const list: { bus: Bus; d: number }[] = []; for (const b of f.buses) { f.pose(b, b.length / 2, alpha, _a); const d = b === own ? 0 : Math.hypot(_a.x - cam.x, _a.z - cam.z); if (d < view) list.push({ bus: b, d }); } list.sort((a, b) => a.d - b.d); this.shown = list.slice(0, this.cap).map(({ bus, d }, i) => ({ bus, d, pose: (this.pool[i] ??= new BusPose()).compute(f, bus, alpha) })); let ns = 0;
    for (const { bus, pose, d } of this.shown) {
      const inside = bus === own && hideOwn, near = d < 32; const kinds = bus.bi ? ['A', 'Bm', 'C'] : ['A', 'Be'];
      kinds.forEach((k, i) => { const s = pose.sec[i]; mat(s.x, 0, s.z, s.yaw, 1, _m); if (!inside) this.put(`${k}_ext`, _m); this.put(near ? `${k}_int` : `${k}_low`, _m); this.put(`${k}_glass`, _m); });
      for (let i = 0; i < kinds.length - 1; i++) { const x = -(SECS[i][1] + SECS[i + 1][0]) / 2, p = pose.toWorld(x, 0, _p); mat(p.x, 0, p.z, p.yaw, 1, _m); if (!inside) this.put('joint_ext', _m); this.put('joint_int', _m); }
      if (d < 130) { const nd = bus.bi ? 6 : 4, sl = bus.door * bus.door * (3 - 2 * bus.door); for (let i = 0; i < nd; i++) for (const s of [-1, 1]) { const p = pose.toWorld(-B.doors[i] + s * (0.375 + sl * 0.7), -B.halfW - Math.min(1, sl * 4) * 0.07, _p); mat(p.x, B.floorY, p.z, p.yaw, 1, _m); this.put('door_ext', _m); this.put('door_glass', _m); } }
      if (d < 110) { const m = this.mats(bus.route); for (const back of [0, 1]) { if (ns >= this.signs.length || (inside && !back)) continue; const g = this.signs[ns++], p = pose.toWorld(back ? -bus.length - 0.09 : 0.15, 0, _p); g.position.set(p.x, back ? 2.98 : 2.84, p.z); g.rotation.y = p.yaw + (back ? -Math.PI / 2 : Math.PI / 2); g.material = m.front; g.visible = !back; } }
      if (U.uNight.value > 0.3) { const p = pose.toWorld(6.5, 0, _p); mat(p.x, 0.05, p.z, p.yaw, 1, _m).scale(_s.set(12, 1, 5)); this.beam.setMatrixAt(this.beam.count++, _m); }
    }
    for (const i of this.im.values()) { i.visible = i.count > 0; if (i.count) i.instanceMatrix.needsUpdate = true; } this.beam.visible = this.beam.count > 0; this.beam.instanceMatrix.needsUpdate = true;
  }
  poseOf(b: Bus) { return this.shown.find((s) => s.bus === b)?.pose ?? null; }
  dispose() { for (const i of this.im.values()) i.dispose(); for (const l of this.leds.values()) { l.led.tex.dispose(); l.front.dispose(); } this.group.removeFromParent(); }
}
export const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xz; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float uNight; void main(){ float x=vU.x+.5; float a=smoothstep(0.,.12,x)*(1.-smoothstep(.15,1.,x))*(1.-smoothstep(.12,.5,abs(vU.y)*(1.25-x*.5))); gl_FragColor=vec4(vec3(1.,.93,.75)*a*uNight*.5,1.); }' });
const _m = new THREE.Matrix4(), _p = { x: 0, z: 0, yaw: 0 }, _s = new THREE.Vector3();
