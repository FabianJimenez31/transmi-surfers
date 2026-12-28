import { DIM } from '../config/game';
import { Curve, Connector, type Sample } from './geometry';
import { EDGES, NODES, SERVICES, type EdgeDef, type NodeDef, type ServiceDef, type ZoneStyle } from './networkData';

export interface Edge extends EdgeDef { curve: Curve; length: number; trimA: number; trimB: number }
export interface Station { id: string; name: string; portal: boolean; edge: Edge; /** centro del andén sobre la línea central */ s: number; zone: ZoneStyle; x: number; z: number; color: string; node?: NodeDef }
export type Dir = 1 | -1;
export interface Stop { station: Station; dist: number; bay: number; s: number; dir: Dir }
export interface Leg { kind: 'edge' | 'conn'; edge?: Edge; dir: Dir; s0: number; conn?: Connector; start: number; len: number; node?: string; key: string }
export interface Route { key: string; service: ServiceDef; dir: Dir; legs: Leg[]; length: number; stops: Stop[]; origin: Station; terminus: Station }
const LANE = DIM.road.stopLane, P = DIM.portal, ST = DIM.station;
export const portalCenter = P.galleryLen + (P.bays * ST.bayLen) / 2;

export class Network {
  nodes = new Map<string, NodeDef>(); edges = new Map<string, Edge>(); stations = new Map<string, Station>(); routes = new Map<string, Route>();
  incident = new Map<string, { edge: Edge; end: 'A' | 'B' }[]>();
  constructor() {
    for (const n of NODES) { this.nodes.set(n.id, n); this.incident.set(n.id, []); }
    for (const d of EDGES) {
      const a = this.nodes.get(d.from)!, b = this.nodes.get(d.to)!; const curve = new Curve([a, ...(d.via ?? []).map(([x, z]) => ({ x, z })), b]);
      const e: Edge = { ...d, curve, length: curve.length, trimA: 0, trimB: 0 }; this.edges.set(d.id, e); this.incident.get(d.from)!.push({ edge: e, end: 'A' }); this.incident.get(d.to)!.push({ edge: e, end: 'B' });
    }
    this.computeTrims();
    for (const e of this.edges.values()) {
      const n = this.nodes.get(e.from)!;
      if (n.portal) this.addStation({ id: n.id, name: n.portal, portal: true, edge: e, s: portalCenter, zone: 'comercial', node: n });
      for (const s of e.stations) this.addStation({ id: s.id, name: s.name, portal: false, edge: e, s: s.s, zone: s.zone });
    }
    for (const s of SERVICES) for (const d of [1, -1] as Dir[]) { const r = this.buildRoute(s, d); this.routes.set(r.key, r); }
  }
  private addStation(s: Omit<Station, 'x' | 'z' | 'color'>) { const p = s.edge.curve.at(s.s); this.stations.set(s.id, { ...s, x: p.x, z: p.z, color: s.edge.color }); }
  /** Dirección saliente del nodo por cada vía, y recorte para que las esquinas no se crucen. */
  private computeTrims() {
    for (const [id, list] of this.incident) {
      if (list.length < 2) continue;
      const dirs = list.map(({ edge, end }) => { const p = edge.curve.at(end === 'A' ? 0 : edge.length); const k = end === 'A' ? 1 : -1; return Math.atan2(p.dz * k, p.dx * k); });
      list.forEach((it, i) => { let t = 26; dirs.forEach((a, j) => { if (i === j) return; let d = Math.abs(a - dirs[i]); if (d > Math.PI) d = 2 * Math.PI - d; if (d < Math.PI - 0.05) t = Math.max(t, DIM.road.build / Math.tan(d / 2) + 5); }); if (it.end === 'A') it.edge.trimA = t; else it.edge.trimB = t; }); void id;
    }
  }
  pose(e: Edge, dir: Dir, s: number, lat: number, out: Sample): Sample { e.curve.at(s, out); if (dir < 0) { out.dx = -out.dx; out.dz = -out.dz; } const rx = -out.dz, rz = out.dx; out.x += rx * lat; out.z += rz * lat; return out; }
  /** Posición del frente del bus al parar, medida sobre la vía. */
  stopS(st: Station, dir: Dir, bay: number) {
    if (st.portal) { const c = P.galleryLen + ST.bayLen / 2 + ST.bayLen * bay; return dir > 0 ? c + 14 : c - 14; }
    return dir > 0 ? st.s + ST.fronts[bay] : st.s - ST.fronts[bay];
  }
  bayOf(sv: ServiceDef, st: Station, dir: Dir): number {
    if (!st.portal) return sv.bay;
    const at = SERVICES.filter((k) => k.ends.includes(st.id)).map((k) => k.id); const i = Math.max(0, at.indexOf(sv.id)); return dir > 0 ? Math.min(P.bays - 1, i) : i % P.bays;
  }
  private buildRoute(sv: ServiceDef, d: Dir): Route {
    const nodes = d > 0 ? sv.route : [...sv.route].reverse(); const legs: Leg[] = []; const stops: Stop[] = []; let dist = 0; const a: Sample = { x: 0, z: 0, dx: 0, dz: 0 }, b: Sample = { x: 0, z: 0, dx: 0, dz: 0 };
    let prev: { e: Edge; dir: Dir } | null = null;
    for (let i = 0; i < nodes.length - 1; i++) {
      const e = [...this.edges.values()].find((k) => (k.from === nodes[i] && k.to === nodes[i + 1]) || (k.to === nodes[i] && k.from === nodes[i + 1]))!; const dir: Dir = e.from === nodes[i] ? 1 : -1;
      if (prev) {
        const pe = prev.e, ps = prev.dir > 0 ? pe.length - pe.trimB : pe.trimA, ns = dir > 0 ? e.trimA : e.length - e.trimB;
        this.pose(pe, prev.dir, ps, LANE, a); this.pose(e, dir, ns, LANE, b); const c = new Connector(a, b);
        legs.push({ kind: 'conn', dir, s0: 0, conn: c, start: dist, len: c.length, node: nodes[i], key: `${pe.id}${prev.dir}>${e.id}${dir}` }); dist += c.length;
      }
      const s0 = dir > 0 ? (i === 0 ? 0 : e.trimA) : e.length - (i === 0 ? 0 : e.trimB), s1 = dir > 0 ? e.length - (i === nodes.length - 2 ? 0 : e.trimB) : i === nodes.length - 2 ? 0 : e.trimA, len = Math.abs(s1 - s0);
      legs.push({ kind: 'edge', edge: e, dir, s0, start: dist, len, key: `${e.id}${dir}` });
      const here = [...this.stations.values()].filter((k) => k.edge === e && (k.portal ? sv.ends.includes(k.id) : sv.stops === 'all' || sv.stops.includes(k.id)));
      for (const k of here) { const bay = this.bayOf(sv, k, dir), s = this.stopS(k, dir, bay); stops.push({ station: k, bay, s, dir, dist: dist + (s - s0) * dir }); }
      dist += len; prev = { e, dir };
    }
    stops.sort((x, y) => x.dist - y.dist);
    return { key: `${sv.id}${d > 0 ? 'a' : 'b'}`, service: sv, dir: d, legs, length: dist, stops, origin: this.stations.get(nodes[0])!, terminus: this.stations.get(nodes[nodes.length - 1])! };
  }
  legAt(r: Route, d: number): Leg { for (let i = r.legs.length - 1; i >= 0; i--) if (d >= r.legs[i].start) return r.legs[i]; return r.legs[0]; }
  /** Pose sobre la ruta a distancia d con desplazamiento lateral. */
  sample(r: Route, d: number, lat: number, out: Sample): Sample {
    const l = this.legAt(r, d);
    if (l.kind === 'conn') { l.conn!.at(d - l.start, out); const k = lat - LANE, rx = -out.dz, rz = out.dx; out.x += rx * k; out.z += rz * k; return out; }
    return this.pose(l.edge!, l.dir, l.s0 + (d - l.start) * l.dir, lat, out);
  }
  /** Distancia física entre dos estaciones por la vía. */
  distance(a: string, b: string): number { const A = this.stations.get(a)!; return this.distanceFrom(A.edge, A.s, b); }
  distanceFrom(edge: Edge, s: number, b: string): number {
    const A = { edge, s: Math.max(0, Math.min(edge.length, s)) }, B = this.stations.get(b)!; if (A.edge === B.edge) return Math.abs(A.s - B.s);
    const D = new Map<string, number>([[A.edge.from, A.s], [A.edge.to, A.edge.length - A.s]]); const done = new Set<string>();
    for (;;) { let n = '', best = Infinity; for (const [k, v] of D) if (!done.has(k) && v < best) { best = v; n = k; } if (!n) break; done.add(n); for (const { edge, end } of this.incident.get(n)!) { const o = end === 'A' ? edge.to : edge.from, nd = best + edge.length; if (nd < (D.get(o) ?? Infinity)) D.set(o, nd); } }
    return Math.min((D.get(B.edge.from) ?? Infinity) + B.s, (D.get(B.edge.to) ?? Infinity) + B.edge.length - B.s);
  }
  private nb = new Map<string, { id: string; dist: number }[]>();
  /** Estaciones a las que se puede llegar a pie: las contiguas en la vía y la primera de cada vía tras el cruce. */
  neighbors(id: string): { id: string; dist: number }[] {
    const hit = this.nb.get(id); if (hit) return hit;
    const s = this.stations.get(id)!, on = (e: Edge) => [...this.stations.values()].filter((k) => k.edge === e).sort((a, b) => a.s - b.s), l = on(s.edge), i = l.indexOf(s);
    const out = [l[i - 1], l[i + 1]].filter(Boolean).map((k) => ({ id: k.id, dist: Math.abs(k.s - s.s) }));
    const cross = (node: string, d0: number) => { for (const { edge, end } of this.incident.get(node)!) { if (edge === s.edge) continue; const o = on(edge), k = end === 'A' ? o[0] : o[o.length - 1]; if (k) out.push({ id: k.id, dist: d0 + (end === 'A' ? k.s : edge.length - k.s) }); } };
    if (i === 0) cross(s.edge.from, s.s); if (i === l.length - 1) cross(s.edge.to, s.edge.length - s.s); this.nb.set(id, out); return out;
  }
  servicesAt(id: string) { return [...this.routes.values()].filter((r) => r.stops.some((s) => s.station.id === id)); }
  nearestEdge(x: number, z: number) { let best: { edge: Edge; s: number; lat: number; d: number } | null = null; for (const e of this.edges.values()) { const n = e.curve.nearest(x, z); if (!best || n.d < best.d) best = { edge: e, ...n }; } return best!; }
}
