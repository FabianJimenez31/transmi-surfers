import * as THREE from 'three';
import { DIM } from '../config/game';
import { clamp, damp } from '../core/util';
import type { Rng } from '../core/rng';
import type { Edge, Dir, Network } from '../transport/network';
import { Connector, type Sample } from '../transport/geometry';
import type { SignalSystem } from '../transport/signals';
import type { Crossings } from '../transport/crossings';
import type { Assets } from '../render/assets';
import { paintMat, U } from '../render/materials';
import { mat } from '../render/batch';
import { simplify } from '../render/lod';
import { beamMat } from '../render/busView';
import { PORTAL_TAIL } from './roads';
const LAT = [...DIM.road.carLanes, 18.1]; interface Kind { n: string; len: number; w: number; h: number; v: number; p: number; paint: string[] }
const KINDS: Kind[] = [{ n: 'v_sedan', len: 4.3, w: 2, h: 1.46, v: 12, p: 3, paint: ['#e9ecef', '#2f4f8f', '#b8bcc4', '#a8324a', '#30343c', '#3f7a5a'] }, { n: 'v_hatch', len: 3.6, w: 2, h: 1.5, v: 12, p: 3, paint: ['#d7263d', '#f2f2f2', '#3b8fd6', '#6b6f7a', '#e8a33a'] }, { n: 'v_suv', len: 4.5, w: 2.1, h: 1.8, v: 12, p: 2, paint: ['#23272f', '#f2f2f2', '#6b3b2a', '#4a5a6a'] }, { n: 'v_taxi', len: 3.7, w: 2, h: 1.7, v: 13.5, p: 3.4, paint: ['#ffd100'] }, { n: 'v_van', len: 4.9, w: 2, h: 2.35, v: 11, p: 1, paint: ['#f2f2f2', '#2b6fb0', '#e86a2a'] }, { n: 'v_bus_azul', len: 8.7, w: 2.4, h: 3.07, v: 10, p: 1.1, paint: ['#2b6fd6'] }, { n: 'v_moto', len: 1.9, w: 0.8, h: 1.9, v: 13.5, p: 2, paint: ['#d7263d', '#22242c', '#2f6bd6'] }];
const BICI: Kind = { n: 'v_bici', len: 1.7, w: 0.6, h: 1.9, v: 5.4, p: 1, paint: ['#d7263d', '#f2b01e', '#18a5a0', '#5a3da0'] };
export interface Car { k: Kind; edge: Edge; dir: Dir; lane: number; s: number; v: number; vmax: number; conn: Connector | null; cs: number; to: { edge: Edge; dir: Dir; s: number } | null; node: string; col: THREE.Color; x: number; z: number; yaw: number; px: number; pz: number; pyaw: number; honk: number; dead: boolean; stuck: number }
/** Tráfico particular, bicicletas y SITP cerca del jugador. */
export class Traffic {
  cars: Car[] = []; group = new THREE.Group(); target = 30; jam = 1; blocks = new Map<string, number>(); private im = new Map<string, { near: THREE.InstancedMesh; far: THREE.InstancedMesh }>(); private conns = new Map<string, Connector>(); private beam: THREE.InstancedMesh; onHonk?: (c: Car) => void; private lanes = new Map<string, Car[]>(); private inNode = new Map<string, number>();
  constructor(private net: Network, private sig: SignalSystem, private cross: Crossings, private rng: Rng, A: Assets) {
    const m = paintMat(); for (const k of [...KINDS, BICI]) { const g = A.props.get(k.n)!, mk = (q: THREE.BufferGeometry) => { const i = new THREE.InstancedMesh(q, m, 40); q.setAttribute('aPaint', new THREE.InstancedBufferAttribute(new Float32Array(120), 3).setUsage(THREE.DynamicDrawUsage)); i.count = 0; i.frustumCulled = false; i.castShadow = i.receiveShadow = true; this.group.add(i); return i; }; this.im.set(k.n, { near: mk(g.clone()), far: mk(simplify(g, 0.3, 0.05)) }); }
    this.beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), beamMat(), 60); this.beam.frustumCulled = false; this.beam.renderOrder = 1; this.group.add(this.beam);
  }
  private spawn(px: number, pz: number, view: number, first: boolean) {
    const es: { e: Edge; s: number; d: number }[] = []; for (const e of this.net.edges.values()) { const n = e.curve.nearest(px, pz); if (n.d < view) es.push({ e, s: n.s, d: n.d }); } if (!es.length) return; const { e, s: s0 } = this.rng.pick(es), portal = !!this.net.nodes.get(e.from)!.portal; const dir: Dir = this.rng.chance(0.5) ? 1 : -1, bike = this.rng.chance(0.16), lane = bike ? 2 : this.rng.int(0, 1), k = bike ? BICI : this.rng.weighted(KINDS, (q) => q.p);
    const s = s0 + this.rng.range(first ? 14 : view * 0.55, view) * (this.rng.chance(0.5) ? 1 : -1), lo = portal ? -PORTAL_TAIL + 8 : e.trimA + 8, hi = e.length - e.trimB - 8; if (s < lo || s > hi) return; const key = `${e.id}${dir}${lane}`; for (const c of this.cars) if (!c.conn && `${c.edge.id}${c.dir}${c.lane}` === key && Math.abs(c.s - s) < 12) return;
    const v = k.v * this.rng.range(0.82, 1.08); const c: Car = { k, edge: e, dir, lane, s, v: v * 0.7, vmax: v, conn: null, cs: 0, to: null, node: '', col: new THREE.Color(this.rng.pick(k.paint)), x: 0, z: 0, yaw: 0, px: 0, pz: 0, pyaw: 0, honk: 0, dead: false, stuck: 0 }; this.place(c); if (!first && Math.hypot(c.x - px, c.z - pz) < 45) return; c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; this.cars.push(c);
  }
  private place(c: Car) { if (c.conn) c.conn.at(c.cs, _s); else this.net.pose(c.edge, c.dir, c.s, LAT[c.lane], _s); c.x = _s.x; c.z = _s.z; c.yaw = Math.atan2(-_s.dz, _s.dx); }
  private pick(c: Car) { const node = c.dir > 0 ? c.edge.to : c.edge.from, l = this.net.incident.get(node)!.filter((q) => q.edge !== c.edge); if (!l.length) return null; const q = this.rng.pick(l), dir: Dir = q.end === 'A' ? 1 : -1; return { node, edge: q.edge, dir, s: q.end === 'A' ? q.edge.trimA : q.edge.length - q.edge.trimB }; }
  step(dt: number, px: number, pz: number, py: number, view: number, first = false) {
    if (first) for (let i = 0; i < this.target * 6 && this.cars.length < this.target; i++) this.spawn(px, pz, view, true); else if (this.cars.length < this.target) this.spawn(px, pz, view, false);
    this.lanes.clear(); this.inNode.clear(); for (const c of this.cars) { if (c.conn) { this.inNode.set(c.node, (this.inNode.get(c.node) ?? 0) + 1); continue; } const k = `${c.edge.id}${c.dir}${c.lane}`; let l = this.lanes.get(k); if (!l) this.lanes.set(k, (l = [])); l.push(c); } for (const l of this.lanes.values()) l.sort((a, b) => (b.s - a.s) * a.dir); for (const n of this.sig.nodes()) this.sig.setCars(n, this.inNode.get(n) ?? 0);
    for (const c of this.cars) {
      c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.honk = Math.max(0, c.honk - dt); let free = Infinity, vm = c.vmax * this.jam; const lim = (d: number) => { if (d < free) free = d; };
      if (c.conn) { vm = Math.min(vm, 7.5); for (const o of this.cars) if (o !== c && o.conn === c.conn && o.cs > c.cs) lim(o.cs - c.cs - (o.k.len + c.k.len) / 2 - 1.5); const l = this.lanes.get(`${c.to!.edge.id}${c.to!.dir}${c.lane}`); if (l?.length) { const o = l[l.length - 1]; lim(c.conn.length - c.cs + (o.s - c.to!.s) * c.to!.dir - (o.k.len + c.k.len) / 2 - 1.5); } }
      else {
        const l = this.lanes.get(`${c.edge.id}${c.dir}${c.lane}`)!, i = l.indexOf(c); if (i > 0) { const o = l[i - 1]; lim((o.s - c.s) * c.dir - (o.k.len + c.k.len) / 2 - 1.6); } lim(this.cross.stop(c.edge.id, c.s + (c.dir * c.k.len) / 2, c.dir, c.v, 4) - 0.3);
        const bl = this.blocks.get(c.edge.id); if (bl !== undefined && c.lane < 2) { const q = (bl - c.s) * c.dir - c.k.len / 2 - 5; if (q > -2) lim(Math.max(0, q)); } const end = c.dir > 0 ? c.edge.length - c.edge.trimB : c.edge.trimA, open = this.net.incident.get(c.dir > 0 ? c.edge.to : c.edge.from)!.length > 1, d = (end - c.s) * c.dir - c.k.len / 2 - 3; if (open) { const node = c.dir > 0 ? c.edge.to : c.edge.from; if (d < 26 && d > -1) { this.sig.requestCar(node, c.edge.id); if (!this.sig.carGreen(node, c.edge.id)) lim(Math.max(0, d)); } if (d < 14) vm = Math.min(vm, 8); if (d <= -1) { const to = this.pick(c); if (!to) { c.dead = true; continue; } const key = `${c.edge.id}${c.dir}${c.lane}>${to.edge.id}${to.dir}`; let cn = this.conns.get(key); if (!cn) { this.net.pose(c.edge, c.dir, end, LAT[c.lane], _s); this.net.pose(to.edge, to.dir, to.s, LAT[c.lane], _t); cn = new Connector(_s, _t); this.conns.set(key, cn); } c.node = to.node; c.to = to; c.conn = cn; c.cs = Math.max(0, (c.s - end) * c.dir); c.s = end; } } else if (c.dir < 0 && c.s < -PORTAL_TAIL + 4) { c.dead = true; continue; }
      }
      // jugador en la vía: frena si alcanza a verlo
      const dx = px - c.x, dz = pz - c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), a = dx * cy - dz * sy, b = dx * sy + dz * cy; if (py < 2 && Math.abs(b) < c.k.w / 2 + 0.6 && a > 0 && a < 26) { lim(a - c.k.len / 2 - 1.2); if (c.honk <= 0 && a < 16) { c.honk = 3.5; this.onHonk?.(c); } }
      free = Math.max(0, free); const tgt = Math.min(vm, Math.sqrt(2 * 3.4 * free)); c.v = Math.max(0, c.v + clamp((tgt - c.v) * 4, -6.2, 2.8) * dt); if (free < 0.03) c.v = 0; const m = Math.min(c.v * dt, free); c.stuck = c.v < 0.2 ? c.stuck + dt : 0; if (c.conn) { c.cs += m; if (c.cs >= c.conn.length) { c.edge = c.to!.edge; c.dir = c.to!.dir; c.s = c.to!.s + (c.cs - c.conn.length) * c.dir; c.conn = null; c.to = null; } } else c.s += m * c.dir; this.place(c); const D = Math.hypot(c.x - px, c.z - pz); if (D > view + 45 || (c.stuck > 60 && D > 60)) c.dead = true;
    }
    this.cars = this.cars.filter((c) => !c.dead);
  }
  /** Vehículo que toca al jugador, en su marco local. */
  touch(px: number, pz: number, py: number, r: number) { for (const c of this.cars) { if (py > c.k.h) continue; const dx = px - c.x, dz = pz - c.z; if (Math.abs(dx) + Math.abs(dz) > 12) continue; const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), a = dx * cy - dz * sy, b = dx * sy + dz * cy, ox = c.k.len / 2 + r - Math.abs(a), oz = c.k.w / 2 + r - Math.abs(b); if (ox > 0 && oz > 0) return { car: c, a, b, ox, oz, cy, sy }; } return null; }
  draw(cam: THREE.Vector3, alpha: number) {
    for (const i of this.im.values()) i.near.count = i.far.count = 0; this.beam.count = 0; for (const c of this.cars) { const s = this.im.get(c.k.n)!, x = c.px + (c.x - c.px) * alpha, z = c.pz + (c.z - c.pz) * alpha; let d = c.yaw - c.pyaw; if (d > 3) d -= 6.2832; if (d < -3) d += 6.2832; const m = Math.hypot(x - cam.x, z - cam.z) < 34 ? s.near : s.far, i = m.count; if (i >= 40) continue; m.count++; mat(x, c.lane === 2 ? DIM.road.walkY : 0, z, c.pyaw + d * alpha, 1, _m); m.setMatrixAt(i, _m); (m.geometry.attributes.aPaint as THREE.InstancedBufferAttribute).setXYZ(i, c.col.r, c.col.g, c.col.b); if (U.uNight.value > 0.3 && c.lane < 2 && this.beam.count < 60) { const r = c.k.len / 2 + 3.4; mat(x + Math.cos(c.yaw) * r, 0.045, z - Math.sin(c.yaw) * r, c.yaw, 1, _m).scale(_v.set(7.5, 1, 3.2)); this.beam.setMatrixAt(this.beam.count++, _m); } }
    for (const i of this.im.values()) for (const m of [i.near, i.far]) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aPaint.needsUpdate = true; } } this.beam.visible = this.beam.count > 0; this.beam.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const i of this.im.values()) for (const m of [i.near, i.far]) { m.geometry.dispose(); m.dispose(); } this.group.removeFromParent(); }
}
const _s: Sample = { x: 0, z: 0, dx: 1, dz: 0 }, _t: Sample = { x: 0, z: 0, dx: 1, dz: 0 }, _m = new THREE.Matrix4(), _v = new THREE.Vector3(); void damp;
