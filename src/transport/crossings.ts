import type { Network } from './network';
import { layoutFor } from '../world/stationLayout';
export interface Crossing { station: string; edge: string; s: number; phase: 'carros' | 'amarillo' | 'peatones' | 'despeje'; t: number; want: boolean; flash: number }
/** Semáforos peatonales de mitad de cuadra junto a cada estación: paso autorizado bajo demanda. */
export class Crossings {
  list: Crossing[] = []; private byEdge = new Map<string, Crossing[]>(); walk = 9.5;
  constructor(net: Network) { for (const st of net.stations.values()) { const l = layoutFor(st); for (const c of l.cross) { const k: Crossing = { station: st.id, edge: st.edge.id, s: (st.portal ? 0 : st.s) + c, phase: 'carros', t: 99, want: false, flash: 0 }; this.list.push(k); if (!this.byEdge.has(k.edge)) this.byEdge.set(k.edge, []); this.byEdge.get(k.edge)!.push(k); } } }
  of(edge: string) { return this.byEdge.get(edge) ?? NONE; }
  request(c: Crossing) { if (c.phase === 'carros') c.want = true; }
  step(dt: number) { for (const c of this.list) { c.t += dt; if (c.phase === 'carros') { if (c.want && c.t > 7) { c.phase = 'amarillo'; c.t = 0; } } else if (c.phase === 'amarillo') { if (c.t > 2.6) { c.phase = 'peatones'; c.t = 0; c.want = false; } } else if (c.phase === 'peatones') { if (c.t > this.walk) { c.phase = 'despeje'; c.t = 0; } } else if (c.t > 2.2) { c.phase = 'carros'; c.t = 0; } } }
  /** Distancia a la línea de pare si hay que detenerse, o Infinity. */
  stop(edge: string, s: number, dir: number, v: number, brake: number): number { let best = Infinity; for (const c of this.of(edge)) { if (c.phase === 'carros') continue; const d = (c.s - s) * dir - 3.6; if (d < -0.8 || d > 60) continue; if (c.phase === 'amarillo' && d < (v * v) / (2 * brake)) continue; if (d < best) best = Math.max(0, d); } return best; }
}
const NONE: Crossing[] = [];
