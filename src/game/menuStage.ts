import * as THREE from 'three';
import { DIM } from '../config/game';
import { PROFILES } from '../config/profiles';
import { smooth } from '../core/util';
import { Actor, type Look } from '../render/characterKit';
import { useProfile } from '../state/profile';
import { useSession, type Screen } from '../state/session';
import type { Station } from '../transport/network';
import { frameOf, toWorld, type Frame } from '../world/stationLayout';
import type { Game } from './Game';
interface Shot { st: string; a: [number, number, number]; b: [number, number, number]; ta: [number, number, number]; tb: [number, number, number]; t: number; fov: number }
/** Tomas de cámara en marco de estación (x a lo largo de la vía, y arriba, z a la derecha). */
const SHOTS: Shot[] = [
  { st: 'PSU', a: [-46, 5.5, 15], b: [-40, 3.4, 9], ta: [-14, 5, -2], tb: [-14, 4.6, -2], t: 13, fov: 46 },
  { st: 'sub2', a: [-56, 6.2, 19], b: [-30, 5.2, 16], ta: [6, 2.6, 2], tb: [22, 2.4, 0], t: 13, fov: 44 },
  { st: 'sub2', a: [51.1, 6.4, -9], b: [51.1, 6.4, 7], ta: [0, 2.6, 5], tb: [0, 2.4, 1], t: 11, fov: 50 },
  { st: 'sub3', a: [-20, 1.9, 23.6], b: [4, 2.1, 23.2], ta: [22, 3.0, 12], tb: [44, 3.6, 10], t: 12, fov: 50 },
  { st: 'PSU', a: [66, 9, 20], b: [96, 7, 17], ta: [92, 1.6, 0], tb: [118, 1.6, 0], t: 12, fov: 42 },
];
const HOME: Partial<Record<Screen, { dist: number; h: number; look: number }>> = { personajes: { dist: 3.5, h: 1.15, look: 0.8 }, estilo: { dist: 3.1, h: 1.15, look: 0.82 }, jugar: { dist: 4.3, h: 1.2, look: 0.85 }, resultado: { dist: 4.0, h: 1.2, look: 0.85 }, mision: { dist: 4.3, h: 1.2, look: 0.85 } };
/** Fondo vivo del menú: la ciudad funcionando y una tarima para ver al personaje. */
export class MenuStage {
  hour = 8.4; private i = 0; private t = 0; private at = ''; private look: Look | null = null; private spin = 0; private greet = 0; private actor: Actor | null = null; private stage = { x: 0, z: 0, yaw: 0 }; private cut = 0; private foc = { x: 0, y: 1, z: 0 }; drag = 0; private was: Screen = 'carga';
  constructor(private g: Game) {}
  private frame(id: string): { st: Station; f: Frame } { const st = this.g.net.stations.get(id)!; return { st, f: frameOf(st) }; }
  enter() { this.at = ''; this.i = 0; this.t = 0; this.cut = 1; const { f } = this.frame('PSU'), p = toWorld(f, -33, 5.4); this.stage = { x: p.x, z: p.z, yaw: f.yaw - Math.PI / 2 }; this.g.actor.group.visible = true; this.g.engine.sky.setWeather('soleado', true); this.g.player.place(p.x, DIM.road.walkY, p.z, this.stage.yaw); }
  private ensure(id: string) { if (this.at === id) return; this.at = id; const { st } = this.frame(id); this.g.menuAround(st.x, st.z); }
  private focusOnActor(s: Screen) { return HOME[s] ?? null; }
  step(dt: number) { const g = this.g, f = this.foc; g.stepWorld(dt, f); g.crowd.step(dt, { x: f.x, y: 1, z: f.z, own: null, bx: 0, bz: 0, rain: false, crowd: 0.55 }, g.busViews.shown, 2); }
  update(dt: number, _a: number) {
    const g = this.g, c = g.engine.camera, s = useSession.getState().screen, k = this.focusOnActor(s); const pr = useProfile.getState(), L = pr.looks[pr.profile][pr.gender]; if (this.look !== L) { this.look = L; if (g.actor.suffix !== PROFILES[pr.profile].anim || !this.actor) { g.actor.suffix = PROFILES[pr.profile].anim; } g.actor.setLook(L); this.actor = g.actor; this.greet = 1.5; }
    if (s !== this.was) { if (!!HOME[s] !== !!HOME[this.was]) this.cut = 1; this.was = s; } const A = g.actor; this.greet -= dt; A.group.position.set(this.stage.x, DIM.road.walkY, this.stage.z); this.spin += this.drag; this.drag = 0; if (!k) this.spin = 0; A.group.rotation.y = this.stage.yaw + this.spin + 0.25; A.play(this.greet > 0 ? 'celebrate' : 'idle', { fade: 0.25 }); if (A.umbrella) A.umbrella.visible = false; if (A.phone) A.phone.visible = false; A.update(dt); A.mesh.visible = true;
    if (k) { this.ensure('PSU'); const y = this.stage.yaw, fx = Math.sin(y), fz = Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y), por = innerWidth < innerHeight, d = por ? k.dist * 1.35 : k.dist, side = por ? 0 : (-Math.min(innerHeight <= 520 ? 430 : 500, innerWidth * (innerHeight <= 520 ? 0.56 : 1)) / innerWidth) * d * 0.344 * (innerWidth / innerHeight); _p.set(this.stage.x + fx * d + rx * side, DIM.road.walkY + k.h, this.stage.z + fz * d + rz * side); _t.set(this.stage.x + rx * side, DIM.road.walkY + k.look - (por ? 0.55 : 0), this.stage.z + rz * side); const q = this.cut ? 1 : 1 - Math.exp(-5 * dt); c.position.lerp(_p, q); _l.lerp(_t, q); c.lookAt(_l); this.fov(38); this.cut = 0; this.foc.x = this.stage.x; this.foc.z = this.stage.z; }
    else { const h = SHOTS[this.i]; this.ensure(h.st); this.t += dt; if (this.t > h.t) { this.t = 0; this.i = (this.i + 1) % SHOTS.length; this.cut = 1; const n = SHOTS[this.i]; if (n.st !== h.st) this.ensure(n.st); return this.shot(SHOTS[this.i], 0, c); } this.shot(h, this.t / h.t, c); this.cut = 0; }
    g.focus.x = this.foc.x; g.focus.y = 1; g.focus.z = this.foc.z; this.hour = 8.4;
  }
  private shot(h: Shot, u: number, c: THREE.PerspectiveCamera) { const e = u * 0.75 + smooth(0, 1, u) * 0.25, { f } = this.frame(h.st), L = (a: number[], b: number[], o: THREE.Vector3) => { const x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e, z = a[2] + (b[2] - a[2]) * e, q = toWorld(f, x, z); return o.set(q.x, y, q.z); }; L(h.a, h.b, c.position); L(h.ta, h.tb, _l); c.lookAt(_l); this.fov(innerWidth < innerHeight ? h.fov * 1.35 : h.fov); this.foc.x = _l.x; this.foc.z = _l.z; }
  private fov(v: number) { const c = this.g.engine.camera; if (Math.abs(c.fov - v) > 0.01) { c.fov = v; c.updateProjectionMatrix(); } }
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _l = new THREE.Vector3();
