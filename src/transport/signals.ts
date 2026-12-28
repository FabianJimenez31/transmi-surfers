import { DIM } from '../config/game';
import type { Network } from './network';
import type { Connector } from './geometry';
interface Junction { list: string[]; phase: 'bus' | 'despeje' | 'carros' | 'despeje2'; t: number; i: number; res: Map<number, string>; cars: number; want: Map<string, number>; queue: Map<number, { key: string; t: number; last: number }> }
/**
 * Cruces: los buses reservan paso y entran a la vez si sus trayectorias no se tocan.
 * Cuando hay carros esperando se abre una ventana para un acceso y los buses que cruzan esperan.
 */
export class SignalSystem {
  private st = new Map<string, Junction>(); private time = 0; private conflict = new Map<string, boolean>(); private conn = new Map<string, Connector>();
  constructor(net: Network) {
    for (const [id, l] of net.incident) if (l.length > 1) this.st.set(id, { list: l.map((e) => e.edge.id), phase: 'bus', t: 0, i: 0, res: new Map(), cars: 0, want: new Map(), queue: new Map() });
    for (const r of net.routes.values()) for (const l of r.legs) if (l.kind === 'conn') this.conn.set(l.key, l.conn!);
  }
  private clash(a: string, b: string) {
    if (a === b) return false; const k = a < b ? `${a}|${b}` : `${b}|${a}`; const hit = this.conflict.get(k); if (hit !== undefined) return hit;
    const [fa, ta] = a.split('>'), [fb, tb] = b.split('>'); let c = fa === fb || ta === tb;
    if (!c) { const w = DIM.bus.halfW * 2 + 0.9; for (const p of this.conn.get(a)!.pts) { for (const q of this.conn.get(b)!.pts) if (Math.hypot(p.x - q.x, p.z - q.z) < w) { c = true; break; } if (c) break; } }
    this.conflict.set(k, c); return c;
  }
  /** Reserva el paso de un bus. key = "vía+dir>vía+dir". */
  reserve(node: string, key: string, bus: number): boolean {
    const s = this.st.get(node); if (!s || s.res.has(bus)) return true; let q = s.queue.get(bus); if (!q) s.queue.set(bus, (q = { key, t: this.time, last: this.time })); q.last = this.time;
    if (s.phase !== 'bus') return false; for (const k of s.res.values()) if (this.clash(k, key)) return false;
    // Turno justo: quien ya esperó de más tiene prioridad sobre los que chocan con su paso.
    for (const [id, o] of s.queue) if (id !== bus && this.time - o.last < 0.3 && this.time - o.t > 6 && o.t < q.t && this.clash(o.key, key)) return false;
    s.queue.delete(bus); s.res.set(bus, key); return true;
  }
  release(node: string, bus: number) { const s = this.st.get(node); s?.res.delete(bus); s?.queue.delete(bus); }
  has(node: string, bus: number) { return this.st.get(node)?.res.has(bus) ?? false; }
  /** Tráfico particular: pide paso, informa cuántos van dentro del cruce. */
  requestCar(node: string, edge: string) { this.st.get(node)?.want.set(edge, this.time); }
  setCars(node: string, n: number) { const s = this.st.get(node); if (s) s.cars = n; }
  carGreen(node: string, edge: string) { const s = this.st.get(node); return !s || (s.phase === 'carros' && s.list[s.i] === edge); }
  color(node: string, edge: string): 'verde' | 'amarillo' | 'rojo' { const s = this.st.get(node); if (!s) return 'verde'; if (s.list[s.i] !== edge) return 'rojo'; return s.phase === 'carros' ? 'verde' : s.phase === 'despeje2' && s.t < 1.2 ? 'amarillo' : 'rojo'; }
  nodes() { return [...this.st.keys()]; }
  step(dt: number) {
    this.time += dt;
    for (const s of this.st.values()) {
      s.t += dt; const wants = s.list.some((e) => this.time - (s.want.get(e) ?? -9) < 0.5);
      if (s.phase === 'bus' && wants && s.t > 9) { s.phase = 'despeje'; s.t = 0; }
      else if (s.phase === 'despeje' && s.res.size === 0) { for (let n = 1; n <= s.list.length; n++) { const j = (s.i + n) % s.list.length; if (this.time - (s.want.get(s.list[j]) ?? -9) < 1.5) { s.i = j; break; } } s.phase = 'carros'; s.t = 0; }
      else if (s.phase === 'despeje' && s.t > 20) { s.phase = 'bus'; s.t = 0; }
      else if (s.phase === 'carros' && s.t > 5.5) { s.phase = 'despeje2'; s.t = 0; }
      else if (s.phase === 'despeje2' && ((s.t > 1.2 && s.cars <= 0) || s.t > 9)) { s.phase = 'bus'; s.t = 0; }
    }
  }
}
