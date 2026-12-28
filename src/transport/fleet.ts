import { BUS, DIM } from '../config/game';
import { clamp, damp, smooth } from '../core/util';
import type { Rng } from '../core/rng';
import type { Leg, Network, Route, Stop } from './network';
import { cruise, SIGNAL_SEC, type Conditions } from './planner';
/** Segundos que cuesta frenar y arrancar en cada parada (calibrado con la simulación). */
const ETA_RAMP = 10.5;
/** Velocidad en el cruce según cuánto gira. */
const connSpeed = (l: Leg) => { const p = l.conn!.pts, a = p[0], b = p[p.length - 1], c = a.dx * b.dx + a.dz * b.dz; return c > 0.95 ? 15 : c > 0.6 ? 11.5 : 9; };
import type { Sample } from './geometry';

export type BusState = 'corre' | 'abre' | 'parado' | 'cierra' | 'averiado' | 'fuera';
export interface Bus {
  id: number; route: Route; dist: number; prev: number; v: number; acc: number; lat: number; plat: number; state: BusState; t: number; next: number; door: number;
  load: number; cap: number; bi: boolean; length: number; hold: number; broken: number; hazard: boolean; braking: number; atStop: Stop | null; skipped: Set<string>; visible: boolean; announced: number; ending: boolean; /** lleno por evento */ jam: boolean;
}
const IN = DIM.road.stopLane, OUT = DIM.road.passLane, TUNNEL = DIM.portal.galleryLen;
export interface Signals { reserve(node: string, key: string, bus: number): boolean; release(node: string, bus: number): void; has(node: string, bus: number): boolean }
/** Tramo ocupado por un bus en una vía: u crece en el sentido de marcha. */
interface Slot { b: Bus; front: number; tail: number; head: boolean }

/** Flota autónoma: horario por servicio, sigue al de adelante, respeta semáforos y paradas. Sin gráficos. */
export class Fleet {
  buses: Bus[] = []; private uid = 1; private index = new Map<string, Slot[]>(); private clock = new Map<string, number>(); time = 0;
  onDock?: (b: Bus) => void; onDepart?: (b: Bus) => void; onArriveEnd?: (b: Bus) => void;
  crossings: { stop(edge: string, s: number, dir: number, v: number, brake: number): number } | null = null;
  constructor(private net: Network, public cond: Conditions, private rng: Rng, private signals: Signals | null = null) { this.seed(); }
  headway(r: Route) { return this.cond.headway * r.service.every; }
  private avg(r: Route) { return r.length / (r.length / cruise(this.cond) + r.stops.length * (BUS.dwell * this.cond.dwell + 8)); }
  private seed() {
    for (const r of this.net.routes.values()) {
      const gap = this.avg(r) * this.headway(r), off = this.rng.range(0.15, 0.85) * gap;
      for (let d = off + TUNNEL; d < r.length - 140; d += gap * this.rng.range(0.85, 1.15)) { const b = this.make(r, d); if (this.clear(b)) { this.buses.push(b); this.reindex(); b.v = cruise(this.cond) * 0.6; } }
      this.clock.set(r.key, this.headway(r) * this.rng.range(0.1, 0.95));
    }
  }
  private make(r: Route, d: number): Bus {
    const bi = r.service.bi, cap = bi ? BUS.capacityBi : BUS.capacityArt; let n = r.stops.findIndex((s) => s.dist > d + 25); if (n < 0) n = r.stops.length - 1;
    return { id: this.uid++, route: r, dist: d, prev: d, v: 0, acc: 0, lat: IN, plat: IN, state: 'corre', t: 0, next: n, door: 0, load: Math.round(cap * clamp(this.cond.crowd * this.rng.range(0.6, 1.2), 0, 1)), cap, bi, length: bi ? DIM.bus.secC[1] : DIM.bus.secB[1], hold: 0, broken: 0, hazard: false, braking: 0, atStop: null, skipped: new Set(), visible: false, announced: -1, ending: false, jam: false };
  }
  private clear(b: Bus) { const m = 14; for (let d = b.dist - b.length - m; d <= b.dist + m; d += 6) { const l = this.net.legAt(b.route, Math.max(0, d)), u = this.u(l, d - l.start); if (this.index.get(l.key)?.some((k) => u > k.tail && u < k.front)) return false; } return true; }
  /** Coordenada común de la vía en el sentido de marcha, válida entre servicios distintos. */
  private u(l: Leg, along: number) { return l.kind === 'conn' ? along : l.dir > 0 ? l.s0 + along : l.edge!.length - l.s0 + along; }
  private legEnd(l: Leg) { return this.u(l, l.len); }
  private reindex() {
    this.index.clear();
    for (const b of this.buses) { const t0 = b.dist - b.length; for (const l of b.route.legs) { const a = Math.max(l.start, t0), c = Math.min(l.start + l.len, b.dist); if (c < a || (c === a && b.dist !== c)) continue; const head = b.dist < l.start + l.len || l === b.route.legs[b.route.legs.length - 1]; let list = this.index.get(l.key); if (!list) this.index.set(l.key, (list = [])); list.push({ b, front: this.u(l, c - l.start), tail: this.u(l, a - l.start), head }); } }
  }
  /** Bus más cercano adelante que cumpla el filtro. gap < 0 = van lado a lado. */
  ahead(b: Bus, ok: (o: Bus) => boolean, reach = 100): { bus: Bus; gap: number } | null {
    const legs = b.route.legs; let i = legs.indexOf(this.net.legAt(b.route, b.dist)), base = -this.u(legs[i], b.dist - legs[i].start), best: { bus: Bus; gap: number } | null = null;
    for (let h = 0; h < 4 && i < legs.length; h++, i++) {
      const l = legs[i]; if (h > 0) base -= this.u(l, 0);
      for (const k of this.index.get(l.key) ?? []) { if (k.b === b || !ok(k.b)) continue; if (h === 0 && k.head) { const du = k.front + base; if (du < 0 || (du === 0 && k.b.id > b.id)) continue; } const gap = k.tail + base; if (!best || gap < best.gap) best = { bus: k.b, gap }; }
      base += this.legEnd(l); if (base > reach) break;
    }
    return best;
  }
  /** ¿Hay espacio al lado para pasarse a ese carril? */
  private laneFree(b: Bus, lat: number) { const l = this.net.legAt(b.route, b.dist), f = this.u(l, b.dist - l.start), t = f - b.length; for (const k of this.index.get(l.key) ?? []) if (k.b !== b && Math.abs(k.b.lat - lat) < 2.9 && k.front > t - 5 && k.tail < f + 4) return false; const i = b.route.legs.indexOf(l), pl = b.route.legs[i - 1]; if (pl && f - this.u(l, 0) < b.length) return false; return true; }
  stopFor(b: Bus): Stop | null { while (b.next < b.route.stops.length) { const s = b.route.stops[b.next]; const sk = this.cond.skipStops.get(b.route.key)?.has(s.station.id) || this.cond.closedStations.has(s.station.id); if (!sk || b.next === b.route.stops.length - 1) return s; b.skipped.add(s.station.id); b.next++; } return null; }
  /** Carril: junto al andén por defecto; por fuera al pasar estaciones donde no para. */
  private laneTarget(b: Bus) {
    const l = this.net.legAt(b.route, b.dist); if (l.kind !== 'edge') return IN; const s = l.s0 + (b.dist - l.start) * l.dir, stop = b.next < b.route.stops.length ? b.route.stops[b.next] : null;
    for (const st of this.net.stations.values()) { if (st.edge !== l.edge || st.portal) continue; const rel = (s - st.s) * l.dir; if (rel < -92 || rel > 78) continue; const stops = stop?.station === st || b.atStop?.station === st; const served = b.route.stops.some((k) => k.station === st) && !b.skipped.has(st.id); if (!stops && !served) return OUT; }
    return IN;
  }
  step(dt: number) {
    this.time += dt;
    for (const [k, t] of this.clock) { const r = this.net.routes.get(k)!; const n = t - dt; if (n <= 0) { const b = this.make(r, TUNNEL - 3); b.next = 0; const busy = this.buses.some((o) => o.route.origin === r.origin && o.dist - o.length < TUNNEL + 3); if (!busy) { b.load = Math.round(b.cap * this.cond.crowd * 0.25); this.buses.push(b); this.clock.set(k, this.headway(r) * this.rng.range(0.85, 1.15) + (this.cond.serviceDelay.get(r.service.id) ?? 0)); } else this.clock.set(k, 1.5); } else this.clock.set(k, n); }
    this.reindex(); for (const b of this.buses) this.move(b, dt);
    this.buses = this.buses.filter((b) => b.state !== 'fuera');
  }
  private move(b: Bus, dt: number) {
    b.prev = b.dist; b.plat = b.lat; b.t += dt; b.braking = Math.max(0, b.braking - dt); if (b.broken > 0) { b.broken -= dt; if (b.broken <= 0) { b.hazard = false; if (b.state === 'averiado') b.state = 'corre'; } }
    const stop = this.stopFor(b);
    if (b.state === 'abre') { b.door = clamp(b.door + dt / BUS.doorTime); if (b.door >= 1) { b.state = 'parado'; b.t = 0; } return; }
    if (b.state === 'parado') { const need = BUS.dwell * this.cond.dwell * (b.load > b.cap * 0.85 ? 1.25 : 1) + b.hold; if (b.t > need && !b.hazard) { b.state = 'cierra'; b.t = 0; } return; }
    if (b.state === 'cierra') { b.door = clamp(b.door - dt / BUS.doorTime); if (b.door <= 0) { b.state = 'corre'; b.t = 0; b.hold = 0; b.next++; this.onDepart?.(b); b.atStop = null; if (b.next >= b.route.stops.length) { b.ending = true; } } return; }
    const leg = this.net.legAt(b.route, b.dist); let vmax = leg.kind === 'conn' ? connSpeed(leg) : cruise(this.cond, leg.edge?.id); let free = Infinity; const lim = (d: number) => { if (d < free) free = d; };
    if (b.state === 'averiado') lim(0);
    if (b.ending) { const end = b.route.length - 2; vmax = Math.min(vmax, 8); lim(end - b.dist); if (b.dist > end - 0.6) { this.onArriveEnd?.(b); b.state = 'fuera'; return; } }
    else if (stop) { const d = stop.dist - b.dist; lim(d); if (d < 45) vmax = Math.min(vmax, 13); }
    // semáforo a la salida de la vía
    if (leg.kind === 'edge' && this.signals) { const i = b.route.legs.indexOf(leg), nx = b.route.legs[i + 1]; if (nx?.kind === 'conn') { const d = leg.start + leg.len - 3 - b.dist; if (d > -0.5 && d < 48 && !this.signals.has(nx.node!, b.id)) { const first = !(this.index.get(leg.key) ?? []).some((k) => k.b !== b && k.head && k.front > this.u(leg, b.dist - leg.start)); const after = b.route.legs[i + 2], room = !after || !(this.index.get(after.key) ?? []).some((k) => k.tail < this.u(after, 0) + b.length + 4 && k.b.v < 2); if (d > 34 || !first || !room || !this.signals.reserve(nx.node!, nx.key, b.id)) lim(Math.max(0, d)); } }
    if (this.signals) for (const l of b.route.legs) if (l.kind === 'conn' && b.dist - b.length > l.start + l.len && b.dist - b.length < l.start + l.len + 12) this.signals.release(l.node!, b.id); }
    // vía bloqueada adelante: esperar antes de la estación o quedarse quieto en la fila
    if (leg.kind === 'edge' && this.crossings) lim(this.crossings.stop(leg.edge!.id, leg.s0 + (b.dist - leg.start) * leg.dir, leg.dir, b.v, BUS.brake));
    if (leg.kind === 'edge') { const i = b.route.legs.indexOf(leg), nx = b.route.legs[i + 2]; const blk = this.cond.blockedEdges; if (nx?.kind === 'edge' && blk.has(nx.edge!.id) && !blk.has(leg.edge!.id)) lim(Math.max(0, leg.start + leg.len - 6 - b.dist)); if (blk.has(leg.edge!.id)) { const mid = this.blockPoint(leg.edge!.id); if (mid !== null) { const pd = leg.start + (mid - leg.s0) * leg.dir - 14 - b.dist; if (pd > -1) lim(Math.max(0, pd)); } } }
    const want = this.laneTarget(b), moving = Math.abs(want - b.lat) > 0.25, free2 = !moving || this.laneFree(b, want), goal = free2 ? want : Math.abs(b.lat - IN) < Math.abs(b.lat - OUT) ? IN : OUT;
    const lead = this.ahead(b, (o) => Math.min(Math.abs(o.lat - b.lat), Math.abs(o.lat - goal)) < 2.9); if (lead) lim(lead.gap - BUS.gap);
    if (!free2 && want === IN && stop && stop.dist - b.dist < 95) { const o = this.ahead(b, (k) => Math.abs(k.lat - IN) < 2.9); if (o) lim(Math.max(0, o.gap - BUS.gap)); lim(Math.max(0, stop.dist - b.dist - 32)); }
    free = Math.max(0, free); const safe = Math.sqrt(2 * BUS.brake * 0.82 * free), target = Math.min(vmax, safe); const a = b.braking > 0 ? -BUS.hardBrake : clamp((target - b.v) * 3, -BUS.brake * 1.7, BUS.accel); const v0 = b.v; b.v = Math.max(0, b.v + a * dt); if (free < 0.02) b.v = 0; b.acc = damp(b.acc, (b.v - v0) / dt, 8, dt);
    b.dist += Math.min(b.v * dt, Math.max(0, free)); b.lat += clamp((goal - b.lat) * 1.6, -2.4, 2.4) * dt * smooth(0.5, 6, b.v);
    if (stop && !b.ending && stop.dist - b.dist < 0.12 && b.v < 0.7 && Math.abs(b.lat - IN) < 0.6) { b.dist = stop.dist; b.v = 0; b.lat = IN; b.state = 'abre'; b.t = 0; b.atStop = stop; this.exchange(b, stop); this.onDock?.(b); }
  }
  private blocks = new Map<string, number>();
  setBlock(edge: string, s: number | null) { if (s === null) { this.blocks.delete(edge); this.cond.blockedEdges.delete(edge); } else { this.blocks.set(edge, s); this.cond.blockedEdges.add(edge); } }
  blockPoint(edge: string) { return this.blocks.get(edge) ?? null; }
  /** Suben y bajan pasajeros según la hora y si la parada es terminal. */
  private exchange(b: Bus, s: Stop) { const last = b.next === b.route.stops.length - 1; const off = last ? b.load : Math.round(b.load * this.rng.range(0.1, 0.32)); b.load -= off; if (!last) b.load = b.jam ? b.cap : Math.min(b.cap, b.load + Math.round(b.cap * this.cond.crowd * this.rng.range(0.12, 0.42))); void s; }
  /** Tiempo estimado hasta que un bus de la ruta llegue a la estación. */
  arrivals(station: string, max = 8): { bus: Bus | null; route: Route; stop: Stop; eta: number; load: number }[] {
    const out: { bus: Bus | null; route: Route; stop: Stop; eta: number; load: number }[] = [];
    for (const r of this.net.servicesAt(station)) {
      const st = r.stops.find((k) => k.station.id === station)!; if (st === r.stops[r.stops.length - 1]) continue; if (this.cond.closedStations.has(station) || this.cond.skipStops.get(r.key)?.has(station)) continue; let any = false;
      for (const b of this.buses) { if (b.route !== r || b.ending || b.dist > st.dist + 0.5) continue; if (b.state === 'cierra' && b.atStop === st) continue; any = true; out.push({ bus: b, route: r, stop: st, eta: b.atStop === st ? 0 : this.eta(b, st), load: b.load / b.cap }); }
      if (!any || out.filter((o) => o.route === r).length < 2) { const base = (this.clock.get(r.key) ?? 0); out.push({ bus: null, route: r, stop: st, eta: base + (st.dist - TUNNEL) / this.avg(r) + 4, load: this.cond.crowd * 0.5 }); }
    }
    return out.sort((a, b) => a.eta - b.eta).slice(0, max);
  }
  /** Llegada estimada en segundos: recorrido, paradas intermedias y semáforos. */
  eta(b: Bus, st: Stop) { const mid = b.route.stops.filter((k) => k.dist > b.dist + 1 && k.dist < st.dist - 1), leg = this.net.legAt(b.route, b.dist), v = cruise(this.cond, leg.edge?.id); const lights = b.route.legs.filter((l) => l.kind === 'conn' && l.start > b.dist && l.start < st.dist).length; const wait = b.state === 'corre' || b.state === 'averiado' ? 0 : Math.max(0, BUS.dwell * this.cond.dwell + 1.8 - b.t); return (st.dist - b.dist) / v + (mid.length + 1) * ETA_RAMP + mid.length * (BUS.dwell * this.cond.dwell + 1.8) + lights * SIGNAL_SEC + wait + Math.max(0, b.broken); }
  pose(b: Bus, back: number, alpha: number, out: Sample) { const d = b.prev + (b.dist - b.prev) * alpha - back; return this.net.sample(b.route, d, b.plat + (b.lat - b.plat) * alpha, out); }
}
