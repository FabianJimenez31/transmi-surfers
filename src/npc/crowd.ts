import { BUS, DIM } from '../config/game';
import seats from '../../shared/busSeats.json';
import { clamp, dampAngle, lerp } from '../core/util';
import type { Rng } from '../core/rng';
import { bus as ev } from '../core/events';
import type { Bus, Fleet } from '../transport/fleet';
import type { Edge, Network, Station } from '../transport/network';
import type { Crossing, Crossings } from '../transport/crossings';
import type { CrowdItem } from '../render/characterKit';
import type { BusPose } from '../render/busView';
import type { Shop } from '../world/city';
import { doorX, frameOf, layoutFor, toLocal, toWorld, type Frame, type Layout } from '../world/stationLayout';
import { NPC_LINES } from './lines';
const S = DIM.station, P = DIM.portal, B = DIM.bus, F = S.floorY, W = DIM.road.walkY;
export type NpcState = 'camina' | 'espera' | 'cola' | 'aborda' | 'baja' | 'sentado' | 'de_pie' | 'cruza' | 'semaforo' | 'fijo' | 'huye' | 'mira';
export interface Agent { it: CrowdItem; st: NpcState; x: number; z: number; y: number; px: number; pz: number; py: number; yaw: number; path: [number, number][]; v: number; vmax: number; t: number; slot: string; bump: number; seat: number; next: NpcState; cross: Crossing | null; say: number; anim: string; old: boolean; edge?: Edge; side: number; dir: number; s: number; lat: number; dead: boolean; tag: string; sway: number }
let uid = 0;
/** Seno: clips cuyo avance depende de la velocidad. */
const GAIT: Record<string, number> = { walk: 1.35, run: 3.6 };
function setClip(a: Agent, name: string) { const c = a.old && ['walk', 'run', 'idle'].includes(name) ? `${name}_old` : name; if (a.it.clip === c) return; a.it.prev = a.it.clip; a.it.pt = a.it.t; a.it.mix = 1; a.it.clip = c; a.it.t = Math.random() * 0.4; a.anim = name; }
/** Bus con pasajeros visibles: asientos, gente de pie, subida y bajada por las puertas. */
export class Cabin {
  list: Agent[] = []; spots: [number, number][] = []; chairs: [number, number][]; taken = new Set<number>(); private wait = 0; crowdDoor = false;
  constructor(public bus: Bus, private C: Crowd) {
    this.chairs = [...seats.A, ...(bus.bi ? [...seats.Bm, ...seats.C] : seats.Be)] as [number, number][]; const doors = B.doors.slice(0, bus.bi ? 6 : 4).map((d) => -d), free = (x: number, z: number) => !this.chairs.some((c) => Math.abs(c[0] - x) < 0.5 && Math.abs(c[1] - z) < 0.42) && !doors.some((d) => Math.abs(d - x) < 0.95) && !(x > -11.9 && x < -10.2) && !(x > -21 && x < -19.3);
    const lo = -bus.length + 1, rows: [number, number][][] = [[], [], []]; for (let x = -3.6; x > lo; x -= 0.62) { if (free(x, -1.02)) rows[0].push([x, -1.02]); if (free(x, -0.45)) rows[1].push([x - 0.3, -0.5]); rows[2].push([x, 0.08]); } const g = C.rng; for (const r of rows) r.sort(() => g.next() - 0.5); this.spots = [...rows[0], ...rows[1], ...rows[2]];
    const n = Math.min(bus.load, C.cabinCap); const order = this.chairs.map((_, i) => i).sort(() => g.next() - 0.5); for (let i = 0; i < n; i++) { const a = C.make(); if (i < order.length * 0.94) this.seat(a, order[i]); else { const p = this.spot(a); a.x = p[0]; a.z = p[1]; this.stand(a); } a.px = a.x; a.pz = a.z; this.list.push(a); }
  }
  seat(a: Agent, i: number) { this.taken.add(i); a.seat = i; const c = this.chairs[i]; a.x = c[0]; a.z = c[1]; a.y = F; a.yaw = Math.PI / 2; a.st = 'sentado'; setClip(a, this.C.rng.weighted(['sit', 'sit_phone', 'sit_sleep'], (k) => (k === 'sit' ? 3 : k === 'sit_phone' ? 3 : 1.2))); }
  private stand(a: Agent) { a.st = 'de_pie'; a.y = F; setClip(a, this.C.rng.chance(0.75) ? 'hold' : 'phone'); a.yaw = this.C.rng.range(0, 6.28); }
  private spot(a: Agent): [number, number] { for (const [i, p] of this.spots.entries()) { if (this.list.some((o) => o !== a && o.slot === `p${i}`)) continue; a.slot = `p${i}`; return p; } a.slot = ''; return [this.C.rng.range(-this.bus.length + 1, -3), 0.1]; }
  door(x: number) { const n = this.bus.bi ? 6 : 4; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(-B.doors[i] - x) < Math.abs(-B.doors[b] - x)) b = i; return -B.doors[b]; }
  freeSeat(x: number, z: number, r = 1.1) { let best = -1, d = r; this.chairs.forEach((c, i) => { if (this.taken.has(i)) return; const k = Math.hypot(c[0] - x, c[1] - z); if (k < d) { d = k; best = i; } }); return best; }
  leave(a: Agent) { if (a.seat >= 0) { this.taken.delete(a.seat); a.seat = -1; } a.slot = ''; const d = this.door(a.x) + this.C.rng.range(-0.3, 0.3); a.st = 'baja'; a.path = [[a.x, 0.1], [d, 0.1], [d, -2.1]]; }
  enter(a: Agent, x: number) { a.x = a.px = x; a.z = a.pz = -1.5; a.y = a.py = F; a.st = 'aborda'; const s = this.C.rng.chance(0.55) ? this.freeSeat(x, 0.4, 7) : -1; if (s >= 0) { this.taken.add(s); a.seat = s; const c = this.chairs[s]; a.path = [[x, 0.05], [c[0], 0.1], [c[0], c[1]]]; } else { const p = this.spot(a); a.path = [[x, 0.05], [p[0], 0.05], p]; } this.list.push(a); }
  dock() { const last = this.bus.ending || this.bus.next >= this.bus.route.stops.length - 1, n = last ? this.list.length : Math.min(this.list.length, Math.round(this.list.length * this.C.rng.range(0.12, 0.3)) + 1); const c = this.list.filter((a) => a.st === 'sentado' || a.st === 'de_pie').sort(() => this.C.rng.next() - 0.5).slice(0, n); c.forEach((a, i) => { a.t = i * 0.22 + BUS.doorTime; a.next = 'baja'; }); }
  step(dt: number) {
    const b = this.bus, open = b.door > 0.7; this.wait -= dt; const moving = b.v > 1.5;
    for (const a of this.list) {
      a.px = a.x; a.pz = a.z; a.py = a.y; if (a.next === 'baja' && open) { a.t -= dt; if (a.t <= 0) { a.next = 'camina'; this.leave(a); } } else if (a.next === 'baja' && b.state === 'corre') a.next = 'camina';
      if (a.st === 'aborda' || a.st === 'baja') { if (a.st === 'baja' && !open && a.z > -1.2 && a.path.length === 1) { a.st = 'de_pie'; setClip(a, 'hold'); a.path = []; continue; } if (this.C.walk(a, dt, this.list, 'cab')) { if (a.st === 'baja') { a.dead = true; this.C.fromBus(this.bus, a); } else if (a.seat >= 0) { const i = a.seat; this.seat(a, i); } else this.stand(a); } }
      else if (a.st === 'de_pie') { if (moving && a.anim !== 'hold' && Math.abs(b.acc) > 1.6) setClip(a, 'hold'); if (a.bump > 0) a.bump -= dt; }
      this.C.tick(a, dt);
    }
    if (this.list.some((a) => a.dead)) this.list = this.list.filter((a) => !a.dead);
  }
}
interface Site { st: Station; f: Frame; l: Layout; list: Agent[]; queues: Map<string, Agent[]>; t: number; warm: boolean }
export interface CrowdCtx { x: number; y: number; z: number; own: Bus | null; bx: number; bz: number; rain: boolean; crowd: number; paused?: boolean }
/** Toda la población cercana. Las máquinas de estado viven aquí; el dibujo es aparte. */
export class Crowd {
  sites = new Map<string, Site>(); cabins = new Map<number, Cabin>(); street: Agent[] = []; fixed: Agent[] = []; cap = 110; private shopKey = ''; private vendors: Agent[] = []; private bubbleT = 3; items: CrowdItem[] = []; private jam = 0;
  constructor(private net: Network, private fleet: Fleet, private cross: Crossings, public rng: Rng, private clipInfo: (n: string) => { dur: number } | undefined) { fleet.onDock = (b) => this.cabins.get(b.id)?.dock(); }
  get cabinCap() { return Math.round(this.cap * 0.42); }
  make(): Agent { const g = this.rng, k = g.int(0, 11), old = k % 6 >= 4; uid++; return { it: { arche: k, pal: g.int(0, 95), x: 0, y: 0, z: 0, yaw: 0, scale: g.range(0.93, 1.05), clip: 'idle', t: g.range(0, 3), prev: 'idle', pt: 0, mix: 0, prop: 0, pitch: 0 }, st: 'camina', x: 0, z: 0, y: W, px: 0, pz: 0, py: W, yaw: 0, path: [], v: 0, vmax: old ? g.range(1.1, 1.4) : g.range(1.5, 2.3), t: 0, slot: '', bump: 0, seat: -1, next: 'camina', cross: null, say: 0, anim: 'idle', old, side: 1, dir: 1, s: 0, lat: 0, dead: false, tag: '', sway: g.range(0, 6) }; }
  tick(a: Agent, dt: number) { const g = GAIT[a.anim]; a.it.t += dt * (g ? Math.max(0.35, a.v / g) : 1); if (a.it.mix > 0) a.it.mix = Math.max(0, a.it.mix - dt / 0.18); a.say = Math.max(0, a.say - dt); void this.clipInfo; }
  /** Avanza por su camino esquivando a los demás. Devuelve true al llegar. */
  walk(a: Agent, dt: number, others: Agent[], space: string): boolean {
    if (!a.path.length) { a.v = 0; return true; } const [tx, tz] = a.path[0]; let dx = tx - a.x, dz = tz - a.z; const d = Math.hypot(dx, dz); if (d < (a.path.length > 1 ? 0.35 : 0.12)) { a.path.shift(); return a.path.length === 0; } dx /= d; dz /= d; let sp = a.vmax, sx = 0, sz = 0;
    for (const o of others) { if (o === a) continue; const ox = o.x - a.x, oz = o.z - a.z, q = ox * ox + oz * oz; if (q > 0.72 || q < 1e-5) continue; const l = Math.sqrt(q), f = ox * dx + oz * dz; if (l < 0.42) { sx -= (ox / l) * (0.42 - l) * 3; sz -= (oz / l) * (0.42 - l) * 3; } if (f > 0 && f / l > 0.6) { sp *= 0.55; const side = -ox * dz + oz * dx > 0 ? -1 : 1; sx += -dz * side * 0.5; sz += dx * side * 0.5; } }
    const p = this.pl; if (p.space === space) { const ox = p.x - a.x, oz = p.z - a.z, l = Math.hypot(ox, oz), f = ox * dx + oz * dz; if (l < 0.85 && l > 0.01) { if (f > 0) { sp *= 0.35; const side = -ox * dz + oz * dx > 0 ? -1 : 1; sx += -dz * side * 0.9; sz += dx * side * 0.9; } if (l < 0.5) { sx -= (ox / l) * 0.8; sz -= (oz / l) * 0.8; } } }
    a.v = lerp(a.v, sp, 1 - Math.exp(-8 * dt)); let mx = dx * a.v + sx, mz = dz * a.v + sz; const ml = Math.hypot(mx, mz) || 1, cl = Math.min(ml, sp * 1.2) / ml; mx *= cl; mz *= cl; a.x += mx * dt; a.z += mz * dt; a.yaw = dampAngle(a.yaw, Math.atan2(mx, mz), 9, dt); setClip(a, a.v > 2.9 ? 'run' : 'walk'); return false;
  }
  pl = { x: 0, z: 0, space: '' };
  // ---------- estaciones
  /** Altura del piso en el marco local de la estación. */
  static ground(l: Layout, x: number, z: number): number { const L = (a: number, b: number, t: number) => a + (b - a) * clamp(t), az = Math.abs(z); if (l.portal) { const e = P.galleryLen + 30 * P.bays + S.hallLen; if (x < -P.hallLen - 2.2) return W; if (x < -P.hallLen) return L(W, F, (x + P.hallLen + 2.2) / 2.2); if (x < e) return F; if (x < e + S.rampLen) return L(F, W, (x - e) / S.rampLen); return az > 3.1 && az < 16.9 ? 0 : W; }
    if (az > 21 && x > 40.9 && x < 49.6) return L(W, S.deckY, (x - 40.9) / 8.6); if (x >= 49.5 && x < 53) return S.deckY; if (x < -49) return az > 3.1 && az < 16.9 ? 0 : W; if (az > 16.9) return W; if (x < -42) return L(W, F, (x + 49) / 7); if (x > 42) return L(F, S.deckY, (x - 42) / 7.5); return F; }
  private route(l: Layout, inward: boolean, to: [number, number] | null): [number, number][] {
    const g = this.rng, lane = g.range(0.95, 1.7) * (g.chance(0.5) ? 1 : -1); let p: [number, number][];
    if (l.portal) { const gz = -0.0 + -1.18 * g.int(0, 3) + 0.0, z0 = g.range(-3.4, 1), end = P.galleryLen + 30 * P.bays; p = g.chance(0.8) || !inward ? [[g.range(-50, -38), g.range(-6, 5)], [-25, z0], [-21.4, z0], [-6.4, gz], [-2.6, gz], [0.8, clamp(lane, -1.5, 1.5)], [6, lane]] : [[end + 21.4, g.range(-19, 19)], [end + 21.4, 0], [end + S.hallLen, 0], [end + 9, 0.59], [end + 5, 0.59], [end, lane]]; }
    else { const left = g.chance(0.5), gz = g.chance(0.5) ? 0.59 : -0.59, sd = g.chance(0.5) ? 1 : -1; p = left ? [[-51.4 + g.range(-1, 1), sd * g.range(20, 22.6)], [-51.4 + g.range(-0.9, 0.9), sd * 17.8], [-51.4, sd * 1], [-48.6, 0], [-41.6, 0], [-38.6, gz], [-35.4, gz], [-31, lane]] : [[38 + g.range(-4, 0), sd * 22.35], [40.6, sd * 22.35], [49.8, sd * 22.35], [51.1, sd * 21.4], [51.1, sd * 0.6], [49.4, 0], [41.8, 0], [38.6, gz], [35.4, gz], [31, lane]]; }
    if (!inward) p.reverse(); if (to) { if (inward) p.push([to[0], Math.sign(to[1]) * 1.35], to); } return p;
  }
  private slotPos(s: Site, key: string, i: number): [number, number] { const d = s.l.doors[+key]; return [d.x + (i % 2 ? 0.42 : -0.42) + (Math.floor(i / 2) % 2 ? 0.1 : 0), d.side * (2.45 - 0.56 * Math.floor(i / 2))]; }
  private pickSlot(s: Site): string { const g = this.rng; for (let k = 0; k < 6; k++) { const i = g.int(0, s.l.doors.length - 1), d = s.l.doors[i]; if (!this.served(s.st, d.side, d.bay).length) continue; const q = s.queues.get(String(i)) ?? []; if (q.length < 5) return String(i); } return '0'; }
  private servedC = new Map<string, string[]>();
  /** Servicios que paran en ese costado y vagón. */
  served(st: Station, side: 1 | -1, bay: number) { const k = `${st.id}${side}${bay}`; let r = this.servedC.get(k); if (!r) { r = []; for (const rt of this.net.routes.values()) { const s = rt.stops.find((q) => q.station === st); if (s && s.dir === side && Crowd.layoutBay(st, s.dir, s.bay) === bay && s !== rt.stops[rt.stops.length - 1]) r.push(rt.key); } this.servedC.set(k, r); } return r; }
  static layoutBay(st: Station, dir: number, bay: number) { return st.portal ? bay : dir > 0 ? bay : 1 - bay; }
  private join(s: Site, a: Agent, key: string) { let q = s.queues.get(key); if (!q) s.queues.set(key, (q = [])); q.push(a); a.slot = key; return q.length - 1; }
  private site(st: Station): Site { const s: Site = { st, f: frameOf(st), l: layoutFor(st), list: [], queues: new Map(), t: 0, warm: false }; this.sites.set(st.id, s); return s; }
  /** Un pasajero que baja del bus se vuelve usuario de la estación. */
  fromBus(b: Bus, a: Agent) { const st = b.atStop?.station; if (!st) return; const s = this.sites.get(st.id); if (!s || s.list.length > this.cap * 0.62) return; const stop = b.atStop!, X = this.localX(s, stop.s, stop.dir, a.px); a.dead = false; a.slot = ''; a.x = a.px = X; a.z = a.pz = stop.dir * 2.7; a.y = a.py = F; a.next = 'camina'; if (this.rng.chance(0.3)) { const k = this.pickSlot(s), i = this.join(s, a, k), to = this.slotPos(s, k, i); a.path = [[X, stop.dir * 1.3], [to[0], Math.sign(to[1]) * 1.3], to]; a.st = 'cola'; } else { a.path = [[X, stop.dir * 1.3], ...this.exitPath(s, X)]; a.st = 'camina'; } s.list.push(a); }
  private exitPath(s: Site, x: number) { const p = this.route(s.l, false, null); if (s.l.portal) return p; let i = 0; while (i < p.length - 1 && Math.sign(p[i][0]) === Math.sign(x) && Math.abs(p[i][0]) < Math.abs(x) - 1 && i < 1) i++; return p.slice(i); }
  private localX(s: Site, busS: number, dir: number, x: number) { return busS - (s.st.portal ? 0 : s.st.s) + dir * x; }
  private stepSite(s: Site, dt: number, ctx: CrowdCtx) {
    const g = this.rng, target = Math.round(this.cap * 0.5 * lerp(0.3, 1, ctx.crowd) * (ctx.own ? 0.7 : 1)); s.t -= dt;
    if (!s.warm) { s.warm = true; const n = Math.round(target * 0.75); for (let i = 0; i < n; i++) { const a = this.make(), k = this.pickSlot(s), j = this.join(s, a, k), p = this.slotPos(s, k, j); a.x = a.px = p[0]; a.z = a.pz = p[1]; a.y = a.py = F; a.st = 'espera'; a.yaw = p[1] > 0 ? 0 : Math.PI; setClip(a, g.chance(0.5) ? 'wait' : g.chance(0.5) ? 'phone' : 'idle'); s.list.push(a); } }
    if (s.t <= 0 && s.list.length < target) { s.t = g.range(0.5, 1.6) / Math.max(0.3, ctx.crowd); const a = this.make(), k = this.pickSlot(s), j = this.join(s, a, k), p = this.route(s.l, true, this.slotPos(s, k, j)); [a.x, a.z] = p[0]; a.px = a.x; a.pz = a.z; a.path = p.slice(1); a.st = 'cola'; if (g.chance(0.12 + ctx.crowd * 0.18)) a.vmax = g.range(3.2, 4.4); s.list.push(a); }
    // buses en andén: los de la fila suben
    for (const b of this.fleet.buses) { if (b.atStop?.station !== s.st || b.door < 0.75 || b.state === 'cierra' || b.ending || b.next >= b.route.stops.length - 1) continue; const st = b.atStop, lb = Crowd.layoutBay(s.st, st.dir, st.bay); const cab = this.cabins.get(b.id); s.l.doors.forEach((d, i) => { if (d.side !== st.dir || d.bay !== lb || (!b.bi && d.i > 3)) return; if (ctx.own === b && ctx.bz < 0.3 && Math.abs(ctx.bx + DIM.bus.doors[d.i]) < 1.4) return; /* dejar salir */ const q = s.queues.get(String(i)); if (!q?.length) return; const a = q[0]; if (a.st === 'espera' && a.t <= 0 && b.t > 1.3 && (!cab || cab.list.length < this.cabinCap + 6) && b.load <= b.cap) { a.t = 0.5; if (g.chance(0.82)) { q.shift(); a.slot = ''; a.st = 'aborda'; a.path = [[d.x + g.range(-0.25, 0.25), d.side * 2.6], [d.x, d.side * 3.45]]; a.tag = String(b.id); this.reflow(s, String(i)); } else { q.push(q.shift()!); } } }); }
    for (const a of s.list) {
      a.px = a.x; a.pz = a.z; a.py = a.y; a.t -= dt; if (a.bump > 0) a.bump -= dt;
      if (a.st === 'camina' || a.st === 'cola' || a.st === 'aborda' || a.st === 'huye') {
        // esperar el semáforo peatonal
        const az = Math.abs(a.z), nx = a.path[0]; if (nx && !s.l.portal && a.x < -49 && ((az > 16.9 && Math.abs(nx[1]) < 16) || (az < 3 && Math.abs(nx[1]) > 16))) { const c = this.cross.of(s.st.edge.id).find((q) => q.station === s.st.id); if (c && (c.phase !== 'peatones' || c.t > this.cross.walk - 4.5)) { this.cross.request(c); a.v = 0; setClip(a, 'idle'); a.y = Crowd.ground(s.l, a.x, a.z); this.tick(a, dt); continue; } }
        if (this.walk(a, dt, s.list, s.st.id)) { if (a.st === 'cola') { a.st = 'espera'; a.t = 0.3; setClip(a, g.chance(0.5) ? 'wait' : g.chance(0.5) ? 'phone' : 'idle'); } else if (a.st === 'aborda') { a.dead = true; const b = this.fleet.buses.find((q) => String(q.id) === a.tag), cab = b && this.cabins.get(b.id); if (b && b.door > 0.3 && cab) { a.dead = false; const st = b.atStop!; cab.enter(a, (a.x - this.localX(s, st.s, st.dir, 0)) * st.dir); s.list = s.list.filter((q) => q !== a); continue; } } else a.dead = true; }
      } else if (a.st === 'espera') { const d = s.l.doors[+a.slot]; if (d) a.yaw = dampAngle(a.yaw, d.side > 0 ? 0 : Math.PI, 4, dt); if (g.chance(dt * 0.05)) setClip(a, g.pick(['wait', 'phone', 'idle', 'talk'])); }
      a.y = Crowd.ground(s.l, a.x, a.z); this.tick(a, dt);
    }
    if (s.list.some((a) => a.dead)) { for (const a of s.list) if (a.dead && a.slot) { const q = s.queues.get(a.slot); if (q) { const i = q.indexOf(a); if (i >= 0) q.splice(i, 1); } } s.list = s.list.filter((a) => !a.dead); }
  }
  private reflow(s: Site, key: string) { (s.queues.get(key) ?? []).forEach((a, i) => { if (a.st !== 'espera') return; a.path = [this.slotPos(s, key, i)]; a.st = 'cola'; }); }
  // ---------- calle
  private stepStreet(dt: number, ctx: CrowdCtx) {
    const g = this.rng, want = ctx.own ? Math.round(this.cap * 0.12) : Math.round(this.cap * 0.36 * lerp(0.45, 1, ctx.crowd) * (ctx.rain ? 0.75 : 1)); const R = 62;
    if (this.street.length < want) for (let k = 0; k < 2; k++) { const n = this.net.nearestEdge(ctx.x, ctx.z), a = this.make(); a.edge = n.edge; a.side = g.chance(0.5) ? 1 : -1; a.dir = g.chance(0.5) ? 1 : -1; a.lat = g.range(22.2, 22.8); const far = this.street.length > want * 0.6; a.s = n.s + (far ? (g.chance(0.5) ? 1 : -1) * g.range(R * 0.7, R) : g.range(-R, R)); const lo = this.net.nodes.get(n.edge.from)!.portal ? -150 : n.edge.trimA, hi = n.edge.length - n.edge.trimB; if (a.s < lo || a.s > hi) continue; if (g.chance(0.1)) a.vmax = 3.6; this.placeStreet(a); a.px = a.x; a.pz = a.z; a.yaw = Math.atan2(Math.cos(0) * this.dx * a.dir, this.dz * a.dir); this.street.push(a); }
    for (const a of this.street) {
      a.px = a.x; a.pz = a.z; a.py = a.y; a.it.prop = ctx.rain && a.it.arche % 3 !== 0 ? 1 : 0; let v = a.vmax * (ctx.rain ? 1.15 : 1), push = 0; const p = this.pl; if (p.space === 'mundo') { const ox = p.x - a.x, oz = p.z - a.z, l = Math.hypot(ox, oz); if (l < 1.5) { const f = (ox * this.dirX(a) + oz * this.dirZ(a)) / l; if (f > 0.3) { v *= 0.6; push = 1; } } }
      a.v = lerp(a.v, v, 1 - Math.exp(-6 * dt)); a.s += a.dir * a.v * dt; a.sway += dt; const lat = clamp(a.lat + push * 0.5, 22.15, 22.95); a.lat = lerp(a.lat, lat, dt * 3); this.placeStreet(a); a.yaw = dampAngle(a.yaw, Math.atan2(this.dirX(a), this.dirZ(a)), 8, dt); setClip(a, a.v > 2.9 ? 'run' : 'walk'); this.tick(a, dt); const e = a.edge!; if (Math.hypot(a.x - ctx.x, a.z - ctx.z) > R + 14 || a.s < (this.net.nodes.get(e.from)!.portal ? -155 : e.trimA - 2) || a.s > e.length - e.trimB + 2) a.dead = true;
    }
    if (this.street.some((a) => a.dead)) this.street = this.street.filter((a) => !a.dead);
  }
  private dx = 1; private dz = 0; private placeStreet(a: Agent) { const p = a.edge!.curve.at(a.s); this.dx = p.dx; this.dz = p.dz; const l = (a.lat - this.stairs(a.edge!, a.s) * (a.lat - 20.25)) * a.side; a.x = p.x - p.dz * l; a.z = p.z + p.dx * l; a.y = W; }
  /** 1 junto a las escaleras del puente, 0 lejos. */
  private stairs(e: Edge, s: number) { let k = 0; for (const st of this.net.stations.values()) { if (st.edge !== e || st.portal) continue; const x = s - st.s; if (x > 33 && x < 60) k = Math.max(k, clamp((x - 33) / 5) * clamp((60 - x) / 5)); } return k; }
  private dirX(a: Agent) { return a.edge!.curve.at(a.s).dx * a.dir; } private dirZ(a: Agent) { return a.edge!.curve.at(a.s).dz * a.dir; }
  // ---------- vendedores
  vendorsFor(shops: Shop[]) { const near = shops.filter((s) => s.street); const key = near.map((s) => `${s.x | 0},${s.z | 0}`).join(';'); if (key === this.shopKey) return; this.shopKey = key; this.vendors = near.map((s) => { const a = this.make(); const back = s.kind === 'kiosco' ? 0.2 : -1.25; a.x = a.px = s.x + Math.sin(s.yaw) * back; a.z = a.pz = s.z + Math.cos(s.yaw) * back; a.y = a.py = s.y; a.yaw = s.yaw; a.st = 'fijo'; setClip(a, 'sell'); a.tag = 'vendedor'; return a; }); }
  /** Figurante de un evento: queda quieto con una animación en coordenadas del mundo. */
  extra(x: number, y: number, z: number, yaw: number, clip: string, tag: string) { const a = this.make(); a.x = a.px = x; a.z = a.pz = z; a.y = a.py = y; a.yaw = yaw; a.st = 'fijo'; setClip(a, clip); a.tag = tag; this.fixed.push(a); return a; }
  clearExtra(tag: string) { this.fixed = this.fixed.filter((a) => a.tag !== tag); }
  // ---------- ciclo
  step(dt: number, ctx: CrowdCtx, busNear: { bus: Bus; d: number }[], maxCabins = 3) {
    this.pl.x = ctx.own ? ctx.bx : ctx.x; this.pl.z = ctx.own ? ctx.bz : ctx.z; this.pl.space = ctx.own ? 'cab' : 'mundo';
    for (const st of this.net.stations.values()) { const d = Math.hypot(st.x - ctx.x, st.z - ctx.z), lim = st.portal ? 135 : 92; if (d < lim && !this.sites.has(st.id)) this.site(st); else if (d > lim + 25) this.sites.delete(st.id); }
    const keep = new Set<number>(); if (ctx.own) keep.add(ctx.own.id); for (const { bus, d } of busNear) { if (keep.size >= maxCabins) break; if (d < 46) keep.add(bus.id); } for (const id of this.cabins.keys()) if (!keep.has(id)) this.cabins.delete(id); for (const id of keep) if (!this.cabins.has(id)) { const b = this.fleet.buses.find((q) => q.id === id); if (b) this.cabins.set(id, new Cabin(b, this)); }
    for (const c of this.cabins.values()) c.step(dt);
    for (const s of this.sites.values()) { if (!ctx.own) { const q = toLocal(s.f, ctx.x, ctx.z); this.pl.x = q.x; this.pl.z = q.z; this.pl.space = s.st.id; } this.stepSite(s, dt, ctx); } if (!ctx.own) { this.pl.x = ctx.x; this.pl.z = ctx.z; this.pl.space = 'mundo'; }
    this.stepStreet(dt, ctx); for (const a of this.vendors) this.tick(a, dt); for (const a of this.fixed) { a.px = a.x; a.pz = a.z; a.py = a.y; if (a.path.length) this.walk(a, dt, this.fixed, 'mundo'); this.tick(a, dt); } this.chatter(dt, ctx);
  }
  private chatter(dt: number, ctx: CrowdCtx) { this.bubbleT -= dt; if (this.bubbleT > 0) return; this.bubbleT = this.rng.range(6, 13); const n = this.nearest(ctx, 5); if (!n || n.a.tag === 'vendedor' ) { if (n) this.say(n.a, n.w, this.rng.pick(NPC_LINES.vendedor)); return; } this.say(n.a, n.w, this.rng.pick(ctx.own ? NPC_LINES.bus : ctx.rain ? NPC_LINES.lluvia : n.kind === 'est' ? NPC_LINES.estacion : NPC_LINES.calle)); }
  say(a: Agent, w: { x: number; y: number; z: number }, text: string) { if (a.say > 0) return; a.say = 5; ev.emit('bubble', { x: w.x, y: w.y + 1.75, z: w.z, text }); }
  poseOf: (b: Bus) => BusPose | null = () => null;
  /** Agente más cercano al jugador, en coordenadas del mundo. */
  nearest(ctx: { x: number; y: number; z: number; own: Bus | null; bx: number; bz: number }, r: number) { let best: { a: Agent; d: number; w: { x: number; y: number; z: number }; kind: string } | null = null; const T = (a: Agent, d: number, w: () => { x: number; z: number }, kind: string) => { if (d < r && (!best || d < best.d)) { const q = w(); best = { a, d, w: { x: q.x, y: a.y, z: q.z }, kind }; } };
    if (ctx.own) { const c = this.cabins.get(ctx.own.id), p = this.poseOf(ctx.own); if (c && p) for (const a of c.list) T(a, Math.hypot(a.x - ctx.bx, a.z - ctx.bz), () => p.toWorld(a.x, a.z, { x: 0, z: 0, yaw: 0 }), 'bus'); } else { for (const s of this.sites.values()) { const q = toLocal(s.f, ctx.x, ctx.z); for (const a of s.list) T(a, Math.hypot(a.x - q.x, a.z - q.z) + Math.abs(a.y - ctx.y), () => toWorld(s.f, a.x, a.z), 'est'); } for (const l of [this.street, this.vendors, this.fixed]) for (const a of l) T(a, Math.hypot(a.x - ctx.x, a.z - ctx.z) + Math.abs(a.y - ctx.y), () => a, 'calle'); } return best as { a: Agent; d: number; w: { x: number; y: number; z: number }; kind: string } | null; }
  /** Empuje suave entre el jugador y la gente. Devuelve la corrección y cuántos lo rodean. */
  push(ctx: CrowdCtx, moving: boolean, running: boolean) { let ox = 0, oz = 0, n = 0, hit: Agent | null = null; const go = (l: Agent[], x: number, z: number, y: number, rot: number) => { for (const a of l) { if (Math.abs(a.y - y) > 1) continue; const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < 1.05) n++; const m = a.st === 'sentado' ? 0.42 : 0.5; if (d < m && d > 1e-4) { const o = m - d, k = a.st === 'sentado' || a.tag === 'vendedor' || a.st === 'fijo' ? 0 : moving ? 0.86 : 0.5, ux = dx / d, uz = dz / d; if (k) { a.x -= ux * o * k; a.z -= uz * o * k; if (l === this.cabins.get(ctx.own?.id ?? -1)?.list) a.z = clamp(a.z, -1.15, 1.2); } const c = Math.cos(rot), s = Math.sin(rot), px = ux * o * (1 - k), pz = uz * o * (1 - k); ox += c * px + s * pz; oz += -s * px + c * pz; if (running && a.bump <= 0 && a.st !== 'sentado') { a.bump = 3; hit = a; } } } };
    if (ctx.own) { const c = this.cabins.get(ctx.own.id); if (c) go(c.list, ctx.bx, ctx.bz, F, 0); } else { for (const s of this.sites.values()) { const q = toLocal(s.f, ctx.x, ctx.z); if (Math.abs(q.z) < 26) go(s.list, q.x, q.z, ctx.y, s.f.yaw); } go(this.street, ctx.x, ctx.z, ctx.y, 0); go(this.vendors, ctx.x, ctx.z, ctx.y, 0); go(this.fixed, ctx.x, ctx.z, ctx.y, 0); } this.jam = n; const l = Math.hypot(ox, oz), q = l > 0.014 ? 0.014 / l : 1; return { x: ox * q, z: oz * q, n, hit: hit as Agent | null }; }
  /** Arma la lista de dibujo interpolada. */
  collect(alpha: number, cam: { x: number; z: number }, max: number): CrowdItem[] {
    const out = this.items; out.length = 0; const add = (a: Agent, x: number, z: number, y: number, yaw: number) => { const i = a.it; i.x = x; i.y = y; i.z = z; i.yaw = yaw; if (i.prop !== 1) i.prop = a.anim === 'phone' || a.anim === 'sit_phone' ? 2 : 0; out.push(i); }; const L = (a: number, b: number) => a + (b - a) * alpha;
    for (const c of this.cabins.values()) { const p = this.poseOf(c.bus); if (!p) continue; for (const a of c.list) { const q = p.toWorld(L(a.px, a.x), L(a.pz, a.z), _w); a.it.prop = 0; add(a, q.x, q.z, a.y, a.yaw + q.yaw); } }
    for (const s of this.sites.values()) for (const a of s.list) { const x = L(a.px, a.x), z = L(a.pz, a.z), q = toWorld(s.f, x, z); a.it.prop = 0; add(a, q.x, q.z, L(a.py, a.y), a.yaw + s.f.yaw); }
    for (const l of [this.street, this.vendors, this.fixed]) for (const a of l) add(a, L(a.px, a.x), L(a.pz, a.z), L(a.py, a.y), a.yaw); if (out.length > max) { out.sort((a, b) => (a.x - cam.x) ** 2 + (a.z - cam.z) ** 2 - (b.x - cam.x) ** 2 - (b.z - cam.z) ** 2); out.length = max; } return out;
  }
}
const _w = { x: 0, z: 0, yaw: 0 }; export { setClip, doorX };
