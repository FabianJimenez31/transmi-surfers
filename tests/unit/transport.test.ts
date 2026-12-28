import { describe, expect, it } from 'vitest';
import { Network } from '../../src/transport/network';
import { alternatives, freshConditions, plan } from '../../src/transport/planner';
import { NODES, SERVICES } from '../../src/transport/networkData';
import { destinationsFrom, generateMission } from '../../src/mission/generator';
import { DIFFICULTY_ORDER } from '../../src/config/difficulty';
import { PROFILE_ORDER } from '../../src/config/profiles';
import { DIM, toRealSec } from '../../src/config/game';
const net = new Network(); const portals = NODES.filter((n) => n.portal);
describe('red', () => {
  it('las estaciones caben entre cruces y curvas, sobre tramo recto', () => {
    for (const s of net.stations.values()) { const e = s.edge; if (s.portal) continue; expect(s.s - 56, s.id).toBeGreaterThan(e.trimA - 1); expect(s.s + 56, s.id).toBeLessThan(e.length - e.trimB + 1); const a = e.curve.at(s.s - 54), b = e.curve.at(s.s + 54); expect(a.dx * b.dx + a.dz * b.dz, s.id).toBeGreaterThan(0.9999); }
  });
  it('cada servicio conecta sus portales y sus paradas van en orden', () => {
    expect(net.routes.size).toBe(SERVICES.length * 2);
    for (const r of net.routes.values()) { expect(r.origin.portal && r.terminus.portal).toBe(true); expect(r.stops[0].station).toBe(r.origin); expect(r.stops.at(-1)!.station).toBe(r.terminus); const want = r.service.stops === 'all' ? r.stops.length : r.service.stops.length + 2; expect(r.stops.length, r.key).toBe(want); for (let i = 1; i < r.stops.length; i++) expect(r.stops[i].dist - r.stops[i - 1].dist).toBeGreaterThan(60); }
  });
  it('la ruta es continua en los cruces', () => {
    const a = { x: 0, z: 0, dx: 0, dz: 0 }, b = { ...a };
    for (const r of net.routes.values()) for (let d = 1; d < r.length; d += 1) { net.sample(r, d - 1, 4.8, a); net.sample(r, d, 4.8, b); expect(Math.hypot(a.x - b.x, a.z - b.z), `${r.key}@${d}`).toBeLessThan(1.35); expect(a.dx * b.dx + a.dz * b.dz, `${r.key}@${d}`).toBeGreaterThan(0.95); }
  });
  it('el bus queda con las puertas pegadas al andén', () => {
    const o = { x: 0, z: 0, dx: 0, dz: 0 };
    for (const r of net.routes.values()) for (const s of r.stops) { net.sample(r, s.dist, DIM.road.stopLane, o); const n = s.station.edge.curve.nearest(o.x, o.z); expect(Math.abs(Math.abs(n.lat) - 4.8)).toBeLessThan(0.05); expect(Math.abs(n.s - s.s)).toBeLessThan(0.6); }
  });
});
describe('planificador', () => {
  it('encuentra ruta entre todos los pares de estaciones', () => { const ids = [...net.stations.keys()]; for (const a of ids) for (const b of ids) if (a !== b) expect(plan(net, a, b, freshConditions()), `${a}->${b}`).toBeTruthy(); });
  it('recalcula ante bloqueo, cierre y retraso', () => {
    const c = freshConditions(), base = plan(net, 'PSU', 'car4', c)!; expect(base.legs.every((l) => l.kind === 'ride')).toBe(true);
    const blk = plan(net, 'PSU', 'car4', freshConditions({ blockedEdges: new Set(['KH']) }))!; expect(blk.sec).toBeGreaterThan(base.sec); expect(blk.legs.some((l) => l.kind === 'walk') || blk.legs[0].to !== base.legs[0].to).toBe(true);
    const closed = plan(net, 'PSU', 'car1', freshConditions({ closedStations: new Set(['car1']) }))!; expect(closed.legs.at(-1)!.kind).toBe('walk');
    const late = plan(net, 'PSU', 'car4', freshConditions({ serviceDelay: new Map([[base.legs[0].route!.service.id, 500]]) }))!; expect(late.legs[0].route!.service.id).not.toBe(base.legs[0].route!.service.id);
  });
  it('ofrece alternativas distintas', () => { expect(alternatives(net, 'PSU', 'car3', freshConditions()).length).toBeGreaterThanOrEqual(2); });
});
describe('misiones', () => {
  it('todo portal tiene destinos a 10 km o más y con transbordos variados', () => { for (const p of portals) { const d = destinationsFrom(net, p.id); expect(d.length, p.id).toBeGreaterThan(3); for (const s of d) expect((net.distance(p.id, s.id) * 8) / 1000).toBeGreaterThanOrEqual(10); expect(new Set(d.map((s) => plan(net, p.id, s.id, freshConditions())!.transfers)).size, p.id).toBeGreaterThan(1); } });
  it('son realizables, duran entre 5 y 12 min reales y aprietan con la dificultad', () => {
    const slack: number[] = [];
    for (const difficulty of DIFFICULTY_ORDER) { let sum = 0, n = 0; for (const profile of PROFILE_ORDER) for (let seed = 1; seed <= 60; seed++) { const m = generateMission(net, { seed, gender: 'mujer', profile, difficulty, origin: 'PSU' }); expect(m.km).toBeGreaterThanOrEqual(10); expect(m.totalMin).toBeGreaterThan(m.estimateMin * 1.1); const real = toRealSec(m.totalMin) / 60; expect(real, `${difficulty} ${profile} ${m.destStation}`).toBeGreaterThanOrEqual(5); expect(real, `${difficulty} ${profile} ${m.destStation}`).toBeLessThanOrEqual(12); expect(m.budget + m.card).toBeGreaterThanOrEqual(m.fare * 2); sum += m.totalMin / m.estimateMin; n++; } slack.push(sum / n); }
    for (let i = 1; i < slack.length; i++) expect(slack[i]).toBeLessThan(slack[i - 1]);
  });
  it('es determinista por semilla', () => { const q = { seed: 77, gender: 'hombre' as const, profile: 'trabajador' as const, difficulty: 'normal' as const, origin: 'PSU' }; expect(generateMission(net, q).story).toBe(generateMission(net, q).story); });
});
