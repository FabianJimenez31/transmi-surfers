import { describe, expect, it } from 'vitest';
import { Network } from '../../src/transport/network';
import { Fleet, type Bus } from '../../src/transport/fleet';
import { SignalSystem } from '../../src/transport/signals';
import { Rng } from '../../src/core/rng';
import { conditionsFor } from '../../src/mission/generator';
import { plan } from '../../src/transport/planner';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../../src/config/difficulty';
const net = new Network(), DT = 1 / 30;
const run = (f: Fleet, s: SignalSystem, sec: number, each?: (t: number) => void) => { for (let t = 0; t < sec; t += DT) { s.step(DT); f.step(DT); each?.(t); } };
describe('flota autónoma', () => {
  for (const id of DIFFICULTY_ORDER) it(`${id}: los buses avanzan, paran y no se traban ni se atraviesan`, () => {
    const s = new SignalSystem(net), f = new Fleet(net, conditionsFor(DIFFICULTIES[id]), new Rng(id), s); let docks = 0, ends = 0, worst = 0; f.onDock = () => docks++; f.onArriveEnd = () => ends++; const still = new Map<Bus, number>(); let maxStill = 0, n = 0, clash = 0;
    run(f, s, 420, (t) => { for (const b of f.buses) { const q = b.state === 'corre' && b.v < 0.05 ? (still.get(b) ?? 0) + DT : 0; still.set(b, q); if (q > maxStill) maxStill = q; }
      if (Math.floor(t * 30) % 15 === 0 && t > 10) for (const a of f.buses) { n++; const o = f.ahead(a, (b) => Math.abs(a.lat - b.lat) < 2.6); if (o && o.gap < -1.5) { clash++; worst = Math.min(worst, o.gap); } } });
    console.log(`${id} buses=${f.buses.length} paradas=${docks} fin=${ends} quietoMax=${maxStill.toFixed(1)} choques=${clash}/${n} peor=${worst.toFixed(1)}`);
    expect(f.buses.length).toBeGreaterThan(30); expect(docks).toBeGreaterThan(200); expect(ends).toBeGreaterThan(6); expect(maxStill).toBeLessThan(75); expect(clash / n).toBeLessThan(0.004);
  }, 60000);
  it('los tiempos de llegada anunciados son razonables', () => {
    const err: number[] = [];
    for (const seed of [5, 6, 7]) { const s = new SignalSystem(net), f = new Fleet(net, conditionsFor(DIFFICULTIES.normal), new Rng(seed), s); run(f, s, 40); let now = 0; const w = ['sub3', 'kh1', 'car2', 'nor3', 'vju5'].flatMap((id) => f.arrivals(id, 12)).filter((a) => a.bus && a.eta > 8 && a.eta < 80).map((a) => ({ a, hit: -1 })); run(f, s, 150, (t) => { now = t; for (const k of w) if (k.hit < 0 && k.a.bus!.atStop === k.a.stop) k.hit = now; }); for (const k of w) if (k.hit >= 0) err.push(k.hit - k.a.eta); }
    const mean = err.reduce((a, b) => a + b, 0) / err.length, abs = err.reduce((a, b) => a + Math.abs(b), 0) / err.length; console.log(`llegadas n=${err.length} sesgo=${mean.toFixed(1)}s error=${abs.toFixed(1)}s`); expect(err.length).toBeGreaterThan(15); expect(Math.abs(mean)).toBeLessThan(7); expect(abs).toBeLessThan(12);
  });
  it('el viaje simulado dura parecido a lo que promete el plan', () => {
    const ratio: number[] = [];
    for (const id of ['facil', 'normal', 'dificil', 'experto', 'pesadilla'] as const) { const cond = conditionsFor(DIFFICULTIES[id]), s = new SignalSystem(net), f = new Fleet(net, cond, new Rng(3), s); const first = new Map<Bus, number>(); let now = 0; f.onDock = (b) => { if (b.route.key !== 'S1a' && b.route.key !== 'S9a') return; const st = b.atStop!.station.id; if (st === 'PSU') first.set(b, now); if (st === 'car2' && first.has(b)) { const only = net.servicesAt('PSU').filter((r) => r.service !== b.route.service).map((r) => r.service.id); const p = plan(net, 'PSU', 'car2', { ...cond, serviceDelay: new Map(only.map((k) => [k, 9999])) }, 'directa')!; if (p.legs.length !== 1) return; const ride = p.legs[0].sec; ratio.push((now - first.get(b)!) / ride); } }; run(f, s, 420, (t) => { now = t; }); }
    const m = ratio.reduce((a, b) => a + b, 0) / ratio.length; console.log(`viaje/plan n=${ratio.length} media=${m.toFixed(2)} max=${Math.max(...ratio).toFixed(2)}`); expect(ratio.length).toBeGreaterThan(10); expect(m).toBeGreaterThan(0.8); expect(m).toBeLessThan(1.15); expect(Math.max(...ratio)).toBeLessThan(1.4);
  });
  it('un bloqueo detiene buses y al levantarse siguen', () => { const s = new SignalSystem(net), f = new Fleet(net, conditionsFor(DIFFICULTIES.normal), new Rng(9), s); f.setBlock('KH', 40); run(f, s, 60); const q = f.buses.filter((b) => b.v < 0.05 && b.state === 'corre').length; expect(q).toBeGreaterThan(0); f.setBlock('KH', null); run(f, s, 90); expect(f.buses.filter((b) => b.v > 1).length).toBeGreaterThan(8); });
});
