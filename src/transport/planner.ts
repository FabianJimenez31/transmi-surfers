import { BUS, toVirtualMin, PLAYER } from '../config/game';
import type { Network, Route } from './network';
/** Condiciones que cambian durante la partida. El planificador siempre recalcula con ellas. */
export interface Conditions { closedStations: Set<string>; blockedEdges: Set<string>; edgeSpeed: Map<string, number>; serviceDelay: Map<string, number>; skipStops: Map<string, Set<string>>; headway: number; congestion: number; crowd: number; dwell: number }
export const freshConditions = (c: Partial<Conditions> = {}): Conditions => ({ closedStations: new Set(), blockedEdges: new Set(), edgeSpeed: new Map(), serviceDelay: new Map(), skipStops: new Map(), headway: 40, congestion: 0, crowd: 0.4, dwell: 1, ...c });
export interface PlanLeg { kind: 'ride' | 'walk'; from: string; to: string; route?: Route; stops: number; sec: number; wait: number }
export interface Plan { legs: PlanLeg[]; sec: number; min: number; transfers: number; walks: number; label: string }
export type Mode = 'rapida' | 'directa' | 'tranquila';
const LABEL: Record<Mode, string> = { rapida: 'Más rápida', directa: 'Menos transbordos', tranquila: 'Menos llena' };
/** Puertas, arranque y colas por parada; medido en tests/unit/fleet.test.ts. */
const STOP_EXTRA = 5.8;
/** Espera media en un semáforo. */
export const SIGNAL_SEC = 4;
export const cruise = (c: Conditions, edge?: string) => BUS.cruise * (1 - c.congestion) * (edge ? c.edgeSpeed.get(edge) ?? 1 : 1);
export function hopSec(dist: number, v: number) { const ramp = v / BUS.accel / 2 + v / BUS.brake / 2; return dist / v + ramp; }
export function routeStops(r: Route, c: Conditions) { const sk = c.skipStops.get(r.key); return r.stops.filter((s) => !c.closedStations.has(s.station.id) && !sk?.has(s.station.id)); }
/** ¿La ruta cruza una vía bloqueada entre dos distancias? */
export function blockedBetween(r: Route, a: number, b: number, c: Conditions) { return r.legs.some((l) => l.kind === 'edge' && c.blockedEdges.has(l.edge!.id) && l.start < b && l.start + l.len > a); }

interface Node { key: string; st: string; route: Route | null; cost: number; sec: number; prev: Node | null; hop?: { kind: 'ride' | 'walk' | 'board'; sec: number; wait: number } }
/** Dijkstra sobre estados (estación, servicio). Costos: distancia, tiempo, congestión, espera, transbordo y ocupación. */
export function plan(net: Network, from: string, to: string, c: Conditions, mode: Mode = 'rapida', onRoute: Route | null = null): Plan | null {
  const board = mode === 'directa' ? 420 : mode === 'tranquila' ? 60 : 22, crowdW = mode === 'tranquila' ? 90 : 10;
  const best = new Map<string, number>(); const open: Node[] = [{ key: `${from}|${onRoute?.key ?? '-'}`, st: from, route: onRoute, cost: 0, sec: 0, prev: null }]; const stopsOf = new Map<string, ReturnType<typeof routeStops>>(); for (const r of net.routes.values()) stopsOf.set(r.key, routeStops(r, c));
  let goal: Node | null = null;
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i; const n = open.splice(bi, 1)[0];
    if ((best.get(n.key) ?? Infinity) < n.cost) continue; if (n.st === to) { goal = n; break; }
    const push = (st: string, route: Route | null, cost: number, sec: number, hop: Node['hop']) => { const key = `${st}|${route?.key ?? '-'}`, k = n.cost + cost; if (k < (best.get(key) ?? Infinity)) { best.set(key, k); open.push({ key, st, route, cost: k, sec: n.sec + sec, prev: n, hop }); } };
    if (n.route) {
      const l = stopsOf.get(n.route.key)!, i = l.findIndex((s) => s.station.id === n.st);
      if (i >= 0 && i < l.length - 1) { const a = l[i], b = l[i + 1]; if (!blockedBetween(n.route, a.dist, b.dist, c)) { const v = cruise(c, b.station.edge.id), lights = n.route.legs.filter((l) => l.kind === 'conn' && l.start > a.dist && l.start < b.dist).length, sec = hopSec(b.dist - a.dist, v) * (n.route.service.kind === 'expreso' ? 1.12 : 1) + BUS.dwell * c.dwell + STOP_EXTRA + lights * SIGNAL_SEC; push(b.station.id, n.route, sec, sec, { kind: 'ride', sec, wait: 0 }); } }
      if (n.st !== from || !onRoute) push(n.st, null, 6, 6, { kind: 'board', sec: 6, wait: 0 }); else push(n.st, null, 6, 6, { kind: 'board', sec: 6, wait: 0 });
    } else {
      if (!c.closedStations.has(n.st)) for (const r of net.servicesAt(n.st)) { const l = stopsOf.get(r.key)!, i = l.findIndex((s) => s.station.id === n.st); if (i < 0 || i === l.length - 1) continue; const wait = (c.headway * r.service.every) / 2 + (c.serviceDelay.get(r.service.id) ?? 0), crowd = c.crowd * (r.service.kind === 'expreso' ? 1.2 : 0.8) * crowdW; push(n.st, r, wait + board + crowd, wait, { kind: 'board', sec: wait, wait }); }
      for (const k of net.neighbors(n.st)) { const sec = (k.dist + 40) / (PLAYER.walk * 1.25); push(k.id, null, sec * 1.6 + 30, sec, { kind: 'walk', sec, wait: 0 }); }
    }
  }
  if (!goal) return null;
  const chain: Node[] = []; for (let n: Node | null = goal; n; n = n.prev) chain.unshift(n); const legs: PlanLeg[] = []; let wait = 0;
  for (let i = 1; i < chain.length; i++) { const a = chain[i - 1], b = chain[i], h = b.hop!; if (h.kind === 'board') { wait += h.sec; continue; } const last = legs[legs.length - 1]; if (last && last.kind === h.kind && (h.kind === 'walk' || last.route === b.route) && wait === 0) { last.to = b.st; last.stops++; last.sec += h.sec; } else legs.push({ kind: h.kind as 'ride' | 'walk', from: a.st, to: b.st, route: b.route ?? undefined, stops: 1, sec: h.sec, wait }); wait = 0; }
  const rides = legs.filter((l) => l.kind === 'ride').length;
  return { legs, sec: goal.sec, min: toVirtualMin(goal.sec), transfers: Math.max(0, rides - (onRoute ? 0 : 1)), walks: legs.filter((l) => l.kind === 'walk').length, label: LABEL[mode] };
}
const sig = (p: Plan) => p.legs.map((l) => `${l.route?.key ?? 'w'}${l.from}${l.to}`).join('/');
/** Hasta tres alternativas distintas; decidir es del jugador. */
export function alternatives(net: Network, from: string, to: string, c: Conditions, onRoute: Route | null = null): Plan[] {
  const out: Plan[] = [], seen = new Set<string>();
  for (const m of ['rapida', 'directa', 'tranquila'] as Mode[]) { const p = plan(net, from, to, c, m, onRoute); if (p && !seen.has(sig(p))) { seen.add(sig(p)); out.push(p); } }
  if (out.length < 3) { const f = out[0]?.legs.find((l) => l.kind === 'ride'); if (f?.route) { const c2 = { ...c, serviceDelay: new Map(c.serviceDelay).set(f.route.service.id, 400) }; const p = plan(net, from, to, c2, 'rapida', null); if (p && !seen.has(sig(p))) out.push({ ...p, label: 'Alternativa' }); } }
  return out.sort((a, b) => a.sec - b.sec);
}
