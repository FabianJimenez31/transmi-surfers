import { DIM, PLAYER } from '../config/game';
import { POI_INFO } from '../config/profiles';
import type { Edge, Network, Route, Station, Stop } from '../transport/network';
import { alternatives, plan, type Conditions, type Plan } from '../transport/planner';
import type { Fleet } from '../transport/fleet';
import { Crowd } from '../npc/crowd';
import { toWorld } from '../world/stationLayout';
import { STAIR_LAT, StationPaths, type Way } from './navgraph';
import type { Player } from '../player/player';
import type { Vitals } from './vitals';
import type { PoiSpot } from '../world/city';
export type Step = 'recargar' | 'validar' | 'abordar' | 'viajar' | 'bajar' | 'caminar' | 'llegar' | 'entrar';
export interface Goal { step: Step; text: string; hint: string; target: { x: number; y: number; z: number } | null; route: Route | null; alight: Station | null; stopsLeft: number }
const contract = (t: string) => (t.startsWith('el ') ? `al ${t.slice(3)}` : `a ${t}`);
const W = DIM.road.walkY, F = DIM.station.floorY;
const adj = (a: Edge, b: Edge) => a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to;
/** Traduce el plan de rutas al siguiente paso concreto del jugador. */
export class Nav {
  private paths = new Map<string, StationPaths>(); near: Station | null = null; paid = false; /** torniquete ya validado, falta cruzarlo */ open: { x: number; z: number; inward: 1 | -1; st: string } | null = null; zone = 'calle'; plans: Plan[] = []; plan: Plan | null = null; prefer = ''; goal: Goal = { step: 'validar', text: '', hint: '', target: null, route: null, alight: null, stopsLeft: 0 }; way: Way[] = []; avoid = new Map<string, number>(); private dirty = true; local = { x: 0, z: 0 };
  constructor(private net: Network, private fleet: Fleet, public cond: Conditions, public dest: Station, private poi: PoiSpot) {}
  of(st: Station) { let p = this.paths.get(st.id); if (!p) this.paths.set(st.id, (p = new StationPaths(st))); return p; }
  invalidate() { this.dirty = true; }
  private c(): Conditions { if (!this.avoid.size) return this.cond; const d = new Map(this.cond.serviceDelay); for (const [k, v] of this.avoid) d.set(k, (d.get(k) ?? 0) + v); return { ...this.cond, serviceDelay: d }; }
  locate(x: number, y: number, z: number) {
    let best: Station | null = null, d = Infinity; for (const st of this.net.stations.values()) { const p = this.of(st), l = p.local(x, z), over = Math.max(0, p.l.ext[0] - 12 - l.x, l.x - p.l.ext[1] - 10) + Math.max(0, Math.abs(l.z) - 30); if (over < d) { d = over; best = st; this.local = l; } } this.near = best; if (!best) return; const p = this.of(best); this.local = p.local(x, z); this.zone = d > 25 ? 'lejos' : p.zoneAt(this.local.x, y, this.local.z); this.paid = this.zone === 'paga' && y > 0.5;
  }
  get dist() { return this.local; }
  private lastKey = '';
  private computePlans(from: string, on: Route | null) { const key = `${from}|${on?.key ?? ''}|${this.prefer}`; if (!this.dirty && key === this.lastKey) return; this.lastKey = key; this.dirty = false; this.plans = alternatives(this.net, from, this.dest.id, this.c(), on); this.plan = this.plans.find((p) => this.prefer && Nav.sig(p) === this.prefer) ?? this.plans[0] ?? plan(this.net, from, this.dest.id, { ...this.cond, blockedEdges: new Set(), closedStations: new Set() }, 'rapida', on); }
  static sig(p: Plan) { return p.legs.map((l) => l.route?.service.code ?? 'pie').join('>'); }
  choose(i: number) { const p = this.plans[i]; if (!p) return; this.prefer = Nav.sig(p); this.plan = p; this.dirty = true; }
  /** Paradas que faltan según el plan, en orden. */
  ahead(clean = false): { stop: Stop; route: Route }[] { const from = this.lastFrom; if (!from) return []; const p = clean ? plan(this.net, from, this.dest.id, { ...this.cond, blockedEdges: new Set(), closedStations: new Set(), skipStops: new Map() }, 'rapida', this.lastOn) : this.plan; const o: { stop: Stop; route: Route }[] = []; for (const l of p?.legs ?? []) { if (!l.route) continue; const s = l.route.stops, a = s.findIndex((k) => k.station.id === l.from), b = s.findIndex((k) => k.station.id === l.to); for (let i = a; i <= b; i++) if (i >= 0) o.push({ stop: s[i], route: l.route }); } return o; }
  private lastFrom = ''; private lastOn: Route | null = null;
  update(p: Player, vit: Vitals, w: { x: number; y: number; z: number }): Goal {
    const g = this.goal; this.locate(w.x, w.y, w.z); g.route = null; g.alight = null; g.stopsLeft = 0; g.hint = '';
    if (p.mode === 'bus' && p.bus) {
      const b = p.bus, r = b.route, at = b.atStop ?? r.stops[Math.min(b.next, r.stops.length - 1)], from = at.station.id; this.lastFrom = from; this.lastOn = r; g.route = r; this.computePlans(from, r); const l0 = this.plan?.legs[0]; let off: Station; if (from === this.dest.id) off = at.station; else if (l0?.kind === 'ride' && l0.route === r) off = this.net.stations.get(l0.to)!; else off = at.station; g.alight = off; const i0 = r.stops.findIndex((s) => s.station === at.station), i1 = r.stops.findIndex((s) => s.station === off); let n = 0; for (let i = i0; i <= i1; i++) if (!this.cond.skipStops.get(r.key)?.has(r.stops[i].station.id) && !this.cond.closedStations.has(r.stops[i].station.id)) n++; if (b.atStop) n--; g.stopsLeft = Math.max(0, n);
      const now = off === at.station; g.step = now ? 'bajar' : 'viajar'; g.text = b.state === 'averiado' ? 'El bus está varado' : now ? (b.atStop ? `¡Bájate ya! ${off.name}` : `Bájate en la próxima: ${off.name}`) : `Sigue hasta ${off.name}`; const nx = this.plan?.legs[l0?.kind === 'ride' && l0.route === r ? 1 : 0]; g.hint = now ? 'Acércate a una puerta' : `${g.stopsLeft} ${g.stopsLeft === 1 ? 'parada' : 'paradas'}${nx?.route && off !== this.dest ? ` y cambias al ${nx.route.service.code}` : ''}`; const cab = b.bi ? 6 : 4; let bd = -DIM.bus.doors[0]; for (let i = 1; i < cab; i++) if (Math.abs(-DIM.bus.doors[i] - p.x) < Math.abs(bd - p.x)) bd = -DIM.bus.doors[i]; const q = p.pose.toWorld(bd, now && b.door > 0.6 ? -2.2 : -1.15, { x: 0, z: 0, yaw: 0 }); g.target = now ? { x: q.x, y: F, z: q.z } : null; this.way = g.target ? [{ ...g.target }] : []; return g;
    }
    const st = this.near!; this.lastFrom = st.id; this.lastOn = null; const S = this.of(st), far = this.zone === 'lejos';
    if (Math.hypot(w.x - this.poi.x, w.z - this.poi.z) < 4.5) { g.step = 'entrar'; g.text = `Entra ${contract(POI_INFO[this.poi.poi].label)}`; g.target = this.poi; this.way = [{ ...this.poi }]; return g; }
    // Cerca del destino pero sobre otra avenida: primero hay que doblar la esquina.
    const cur = this.net.nearestEdge(w.x, w.z), onAve = cur?.edge === this.dest.edge && Math.abs(cur.lat) < 30, close = Math.hypot(w.x - this.poi.x, w.z - this.poi.z) < 110;
    if (st === this.dest && !onAve && cur) { const o = [...this.net.stations.values()].filter((k) => k.edge === cur.edge && k !== this.dest).sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0]; if (o) { g.step = 'llegar'; g.text = `Camina hasta ${this.dest.name}`; g.hint = `Dobla la esquina hacia ${POI_INFO[this.poi.poi].label}`; g.target = this.poi; this.way = this.walk(w, o, this.dest, this.poi); return g; } }
    if (st === this.dest || (close && onAve)) { g.step = 'llegar'; g.text = `Sal hacia ${POI_INFO[this.poi.poi].label}`; g.hint = 'Usa el puente o el paso peatonal'; g.target = this.poi; this.way = this.of(this.dest).path(w.x, w.y, w.z, this.poi.x, this.poi.y, this.poi.z); return g; }
    this.computePlans(st.id, null); const l0 = this.plan?.legs[0];
    if (!l0 || l0.kind === 'walk') { const to = this.net.stations.get(l0?.to ?? this.dest.id)!; g.step = 'caminar'; g.text = `Camina hasta ${to.name}`; g.hint = `${Math.round((this.net.distance(st.id, to.id) * DIM.scale) / 10) * 10} m`; const e = this.entry(to); g.target = e; this.way = this.walk(w, st, to, e); return g; }
    const r = l0.route!; g.route = r; g.alight = this.net.stations.get(l0.to)!;
    if (far) { const e = this.entry(st); g.step = 'caminar'; g.text = `Camina hasta ${st.name}`; g.target = e; this.way = this.walk(w, st, st, e); return g; }
    if (this.paid) { const stop = r.stops.find((k) => k.station === st)!, bay = Crowd.layoutBay(st, stop.dir, stop.bay); let best = { x: 0, z: 0 }, d = Infinity; for (const k of S.l.doors) if (k.side === stop.dir && k.bay === bay && k.i > 0 && k.i < 4) { const q = Math.abs(k.x - this.local.x); if (q < d) { d = q; best = k; } } const q = toWorld(S.f, best.x, Math.sign(best.z) * 2.3); g.step = 'abordar'; g.text = `Toma el ${r.service.code} a ${r.terminus.name.replace('Portal ', '')}`; const a = this.fleet.arrivals(st.id, 40).find((k) => k.route === r), m = a ? Math.round((a.eta * DIM.scale) / 60) : 0; g.hint = `Vagón ${bay + 1} · ${a ? (m <= 0 ? '¡está en el andén!' : `llega en ${m} min`) : 'sin datos'}`; g.target = { x: q.x, y: F, z: q.z }; }
    else if (this.open && this.open.st === st.id) { g.step = 'validar'; g.text = 'Pasa el torniquete'; g.hint = 'Quedó abierto'; const q = toWorld(S.f, this.open.x + this.open.inward * 2.7, this.open.z); g.target = { x: q.x, y: F, z: q.z }; const a = toWorld(S.f, this.open.x - this.open.inward * 0.75, this.open.z); this.way = [...((this.local.x - this.open.x) * this.open.inward < -1 ? [{ x: a.x, y: F, z: a.z }] : []), { ...g.target }]; return g; }
    else if (vit.golden > 0 || vit.card >= vit.fare) { g.step = 'validar'; g.text = 'Valida la tarjeta en el torniquete'; g.hint = st.name; let best = S.l.gates[0], d = Infinity; for (const k of S.l.gates) { const q = Math.hypot(k.x - this.local.x, k.z - this.local.z); if (q < d) { d = q; best = k; } } const q = toWorld(S.f, best.x - best.inward * 0.95, best.z); g.target = { x: q.x, y: F, z: q.z }; }
    else { g.step = 'recargar'; g.text = 'Recarga la tarjeta'; g.hint = 'Máquina o taquilla'; let best = S.l.spots[0], d = Infinity; for (const k of S.l.spots) if (k.kind === 'recarga' || k.kind === 'taquilla') { const q = Math.hypot(k.x - this.local.x, k.z - this.local.z) + (k.kind === 'taquilla' ? 4 : 0); if (q < d) { d = q; best = k; } } const q = toWorld(S.f, best.x, best.z); g.target = { x: q.x, y: F, z: q.z }; }
    this.way = S.path(w.x, w.y, w.z, g.target.x, g.target.y, g.target.z); return g;
  }
  private lat(E: Edge, s: number) { let l = 22.45; for (const st of this.net.stations.values()) if (st.edge === E && !st.portal) l = Math.min(l, STAIR_LAT(s - st.s)); return l; }
  /** Punto de acceso a la zona de torniquetes. */
  entry(st: Station) { const S = this.of(st), q = toWorld(S.f, st.portal ? -15.5 : -41, st.portal ? -1.2 : 0); return { x: q.x, y: F, z: q.z }; }
  private side(e: Edge, w: { x: number; z: number }) { const n = e.curve.nearest(w.x, w.z); return n.lat >= 0 ? 1 : -1; }
  /** Primera estación del tramo siguiente cuando el origen y el destino a pie no comparten cruce. */
  private via(from: Station, to: Station): Station | null {
    const seen = new Map<Edge, Edge | null>([[from.edge, null]]), q = [from.edge]; while (q.length) { const e = q.shift()!; if (e === to.edge) break; for (const o of this.net.edges.values()) if (!seen.has(o) && adj(e, o)) { seen.set(o, e); q.push(o); } }
    let e: Edge | null | undefined = to.edge; while (e && seen.get(e) !== from.edge) e = seen.get(e); if (!e) return null; return [...this.net.stations.values()].filter((s) => s.edge === e).sort((a, b) => this.net.distance(from.id, a.id) - this.net.distance(from.id, b.id))[0] ?? null;
  }
  private walk(w: { x: number; y: number; z: number }, from: Station, to: Station, e: { x: number; y: number; z: number }): Way[] {
    if (from.edge !== to.edge && !adj(from.edge, to.edge)) { const via = this.via(from, to); if (via) return this.walk(w, from, via, this.entry(via)); }
    const T = this.of(to), l = T.local(w.x, w.z); if (l.x > T.l.ext[0] - 14 && l.x < T.l.ext[1] + 12 && Math.abs(l.z) < 27) return T.path(w.x, w.y, w.z, e.x, e.y, e.z); const out: Way[] = [], ed = from.edge, sd = this.side(ed, w), n = ed.curve.nearest(w.x, w.z), P = (E: Edge, s: number, side: number): Way => { const p = E.curve.at(s), l = this.lat(E, s) * side; return { x: p.x - p.dz * l, y: W, z: p.z + p.dx * l }; };
    let end: number, sd2 = sd; if (to.edge === ed) end = to.s + (to.s > n.s ? -52 : 52); else { const node = [ed.from, ed.to].find((k) => k === to.edge.from || k === to.edge.to) ?? ed.to; end = node === ed.to ? ed.length - ed.trimB - 2 : ed.trimA + 2; }
    const F0 = this.of(from), fl = F0.local(w.x, w.z), dir = Math.sign(end - n.s) || 1; let s = n.s; if (!from.portal && dir > 0 && w.y <= 0.3 && fl.x > 37.5 && fl.x < 43.5 && Math.abs(fl.z) > 21.2) { const q = toWorld(F0.f, 39.4, 20.3 * Math.sign(fl.z)); out.push({ x: q.x, y: W, z: q.z }); s = from.s + 39.4; } else if ((Math.abs(n.lat) < 17 || w.y > 0.3) && fl.x > F0.l.ext[0] - 10 && fl.x < F0.l.ext[1] + 10) { const q = toWorld(F0.f, dir > 0 ? Math.min(60, F0.l.ext[1] - 2) : -58, 22.45 * sd); out.push(...F0.path(w.x, w.y, w.z, q.x, W, q.z)); s = (from.portal ? 0 : from.s) + dir * 60; } const done = to.edge !== ed && out.length === 0 && (end > ed.length / 2 ? s >= end - 1.6 : s <= end + 1.6); if (!done) { for (let k = 1; k * 6 < Math.abs(end - s); k++) out.push(P(ed, s + dir * k * 6, sd)); out.push(P(ed, end, sd)); }
    if (to.edge !== ed) { const E = to.edge, node = [ed.from, ed.to].find((k) => k === E.from || k === E.to), a = node === E.from ? E.trimA + 2 : E.length - E.trimB - 2, lp = out[out.length - 1] ?? { x: w.x, z: w.z }, q1 = P(E, a, 1), q2 = P(E, a, -1); sd2 = Math.hypot(q1.x - lp.x, q1.z - lp.z) < Math.hypot(q2.x - lp.x, q2.z - lp.z) ? 1 : -1; const b = to.s + (to.s > a ? -52 : 52), d2 = Math.sign(b - a) || 1, m = E.curve.nearest(w.x, w.z), on = Math.abs(m.lat) > 17 && Math.abs(m.lat) < 26 && (m.s - a) * d2 > -1 && (Math.abs(n.lat) > 26 || done); let a2 = a; if (on) { a2 = m.s; sd2 = m.lat >= 0 ? 1 : -1; out.length = 0; } else out.push(P(E, a, sd2)); for (let k = 1; k * 6 < Math.abs(b - a2); k++) out.push(P(E, a2 + d2 * k * 6, sd2)); out.push(P(E, b, sd2)); } return out;
  }
  get pace() { return PLAYER.walk; }
}
