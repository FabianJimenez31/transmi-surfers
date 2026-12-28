import { MIN_TRIP_KM, toKm, toVirtualMin } from '../config/game';
import { DIFFICULTIES, type Difficulty, type DifficultyId } from '../config/difficulty';
import { PROFILES, POI_INFO, type Gender, type PoiType, type ProfileId } from '../config/profiles';
import { Rng } from '../core/rng';
import { clock, money } from '../core/util';
import type { Network } from '../transport/network';
import { freshConditions, plan, type Conditions, type Plan } from '../transport/planner';
export type Weather = 'soleado' | 'nublado' | 'lluvia';
export interface Mission {
  seed: number; gender: Gender; profile: ProfileId; difficulty: DifficultyId; origin: string; destStation: string; poi: PoiType; poiSide: 1 | -1;
  title: string; story: string; km: number; startMin: number; limitMin: number; totalMin: number; estimateMin: number; transfers: number;
  budget: number; card: number; energy: number; weather: Weather; congestion: number; fare: number; plan: Plan; tag?: string;
  /** petición completa: con ella se reconstruye la misma misión */ req: MissionRequest;
}
export interface MissionRequest { seed: number; gender: Gender; profile: ProfileId; difficulty: DifficultyId; origin: string; dest?: string; poi?: PoiType; startMin?: number; weather?: Weather; slack?: number; title?: string; text?: string; tag?: string }
/** Segundos reales fijos: salir del punto de partida, torniquete, y caminar de la estación al destino. */
/** 12 min reales. */
export const MAX_TOTAL_MIN = 95;
export const WALK_IN = 26, WALK_OUT = 34;
export const conditionsFor = (d: Difficulty): Conditions => freshConditions({ headway: d.headway, congestion: d.congestion, crowd: d.crowd, dwell: d.dwell });

export function destinationsFrom(net: Network, origin: string) {
  return [...net.stations.values()].filter((s) => !s.portal && s.id !== origin && toKm(net.distance(origin, s.id)) >= MIN_TRIP_KM);
}
const POI_ZONES: Partial<Record<PoiType, string[]>> = { oficinas: ['empresarial', 'comercial'], casa: ['residencial', 'popular'], museo: ['centro', 'comercial', 'empresarial'], restaurante: ['centro', 'comercial'], parque: ['parque', 'residencial'], aeropuerto: ['empresarial'] };
export function generateMission(net: Network, q: MissionRequest): Mission {
  const rng = new Rng(q.seed), d = DIFFICULTIES[q.difficulty], pr = PROFILES[q.profile], cond = conditionsFor(d); const theme = rng.pick(pr.themes); const poi = q.poi ?? rng.pick(theme.poi);
  const all = destinationsFrom(net, q.origin); if (!all.length) throw new Error('sin destinos a 10 km');
  let pool = q.dest ? all.filter((s) => s.id === q.dest) : all.filter((s) => { const z = POI_ZONES[poi]; return poi === 'aeropuerto' ? s.id === 'dor1' : !z || z.includes(s.zone); }); if (!pool.length) pool = all;
  // Recorridos realizables: se descartan los que pasarían de 12 min reales.
  const est = (sec: number) => toVirtualMin(sec + WALK_IN + WALK_OUT), total = (sec: number) => Math.ceil((est(sec) * d.slack * pr.slackBonus * (q.slack ?? 1) + d.bufferMin) / 5) * 5;
  const rate = (l: typeof all) => l.map((s) => ({ s, p: plan(net, q.origin, s.id, cond)! })).filter((o) => o.p), fits = (o: { p: Plan }) => total(o.p.sec) <= MAX_TOTAL_MIN;
  let ok = rate(pool).filter(fits); if (!ok.length && !q.dest) ok = rate(all).filter(fits); if (!ok.length) ok = rate(pool).sort((a, b) => a.p.sec - b.p.sec).slice(0, 1);
  const { s: dest, p } = rng.pick(ok); const estimateMin = est(p.sec), totalMin = total(p.sec);
  const startMin = q.startMin ?? Math.round((rng.range(d.hours[0], d.hours[1]) * 60) / 5) * 5; const limitMin = startMin + totalMin; const weather: Weather = q.weather ?? (rng.chance(d.rain) ? 'lluvia' : rng.chance(0.5) ? 'nublado' : 'soleado');
  const fare = Math.round((3200 * d.fare) / 100) * 100, budget = Math.round((pr.budget * d.budget) / 500) * 500, card = q.difficulty === 'facil' ? Math.max(pr.card, fare * 2) : q.difficulty === 'pesadilla' ? 1500 : pr.card; const km = toKm(net.distance(q.origin, dest.id));
  const story = `Son las ${clock(startMin)} del ${d.day}. ${q.text ?? theme.text}. Te esperan antes de las ${clock(limitMin)} en ${POI_INFO[poi].label}, cerca de la estación ${dest.name}. Estás en ${net.stations.get(q.origin)!.name}, tienes ${money(card)} de saldo y ${weather === 'lluvia' ? 'está comenzando a llover' : weather === 'nublado' ? 'el cielo se está cerrando' : 'milagrosamente hace sol'}. ¡Buena suerte!`;
  return { seed: q.seed, gender: q.gender, profile: q.profile, difficulty: q.difficulty, origin: q.origin, destStation: dest.id, poi, poiSide: rng.chance(0.5) ? 1 : -1, title: q.title ?? theme.title, story, km, startMin, limitMin, totalMin, estimateMin, transfers: p.transfers, budget, card, energy: 100, weather, congestion: d.congestion, fare, plan: p, tag: q.tag, req: { ...q, dest: dest.id, poi, startMin, weather } };
}
