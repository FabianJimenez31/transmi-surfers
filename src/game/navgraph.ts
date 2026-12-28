import { DIM } from '../config/game';
import type { Station } from '../transport/network';
import { frameOf, layoutFor, toLocal, toWorld, type Frame, type Layout } from '../world/stationLayout';
const S = DIM.station, P = DIM.portal, F = S.floorY, W = DIM.road.walkY;
export interface Way { x: number; y: number; z: number; tag?: 'cruce' | 'torniquete' }
interface N { x: number; y: number; z: number; to: { i: number; w: number; tag?: Way['tag'] }[]; zone: Zone }
type Zone = 'calle' | 'libre' | 'paga' | 'puente' | 'mediana';
/** Lateral del andén por donde se puede caminar, según la posición respecto a la estación. */
export const STAIR_LAT = (x: number) => (x > 39 && x < 54 ? 20.3 : 22.45);
/** Red de caminos de una estación: la usan la guía del GPS y el piloto de pruebas. */
export class StationPaths {
  nodes: N[] = []; f: Frame; l: Layout;
  constructor(public st: Station) {
    this.f = frameOf(st); this.l = layoutFor(st); const add = (x: number, z: number, y: number, zone: Zone) => { this.nodes.push({ x, y, z, to: [], zone }); return this.nodes.length - 1; }; const link = (a: number, b: number, tag?: Way['tag'], k = 1) => { const A = this.nodes[a], B = this.nodes[b], w = (Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z) + (tag === 'cruce' ? 14 : 0)) * k; A.to.push({ i: b, w, tag }); B.to.push({ i: a, w, tag }); }; const chain = (l: number[]) => { for (let i = 1; i < l.length; i++) link(l[i - 1], l[i]); };
    const lanes = (a: number, b: number) => { const up: number[] = [], dn: number[] = [], n = Math.round((b - a) / 5); for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; up.push(add(x, 1.2, F, 'paga')); dn.push(add(x, -1.2, F, 'paga')); const c = this.l.bayCenter.some((k) => Math.abs(Math.abs(x - k) - 7.5) < 1.9); if (!c) link(up[i], dn[i]); } chain(up); chain(dn); return { up, dn }; };
    // las escaleras del puente ocupan parte del andén (x 41 a 52): ahí se camina pegado a la ciclovía
    const walk = (a: number, b: number, sd: number) => { const n = Math.ceil(Math.abs(b - a) / 10), xs: number[] = []; for (let i = 0; i <= n; i++) xs.push(a + ((b - a) * i) / n); const l = st.portal ? xs : [...xs.filter((x) => x < 37 || x > 55), 38, 40, 46.5, 53, 55].sort((p, q) => p - q); const o = l.map((x) => add(x, sd * (st.portal ? 22.45 : STAIR_LAT(x)), W, 'calle')); chain(o); return o; };
    const crossing = (x: number, mid: number, side: number[][]) => { for (const sd of [1, -1]) { const a = add(x, sd * 17.7, W, 'calle'), b = add(x, sd * 2.2, W, 'mediana'); link(a, b, 'cruce'); link(b, mid); const s = side[sd > 0 ? 0 : 1]; let best = s[0]; for (const i of s) if (Math.abs(this.nodes[i].x - x) < Math.abs(this.nodes[best].x - x)) best = i; link(a, best); } };
    if (st.portal) {
      const e = P.galleryLen + 30 * P.bays, hub = [add(-46, 0, W, 'libre'), add(-35, -0.5, W, 'libre'), add(-26, -1.2, W, 'libre'), add(-21.2, -1.2, F, 'libre'), add(-15.5, -1.2, F, 'libre'), add(-9.9, -1.0, F, 'libre')]; chain(hub); const rec = add(-9.7, 3.4, F, 'libre'), tq = add(-16.2, -5.6, F, 'libre'), g0 = add(-6.4, -1.18, F, 'libre'), g1 = add(-2.2, -1.18, F, 'paga'), g2 = add(0.9, -0.6, F, 'paga'); link(hub[5], rec); link(hub[4], tq); link(hub[5], g0); link(rec, g0); link(g0, g1, 'torniquete'); link(g1, g2); const L = lanes(4, e - 1); link(g2, L.up[0]); link(g2, L.dn[0]); const h = e + 6, i0 = add(h - 1, 0.59, F, 'paga'), i1 = add(h + 2.7, 0.59, F, 'libre'), i2 = add(h + 5.6, 0, F, 'libre'), i3 = add(h + 13.4, 0, W, 'mediana'), i4 = add(this.l.cross[0], 0, W, 'mediana'); link(L.up[L.up.length - 1], i0); link(L.dn[L.dn.length - 1], i0); link(i0, i1, 'torniquete'); chain([i1, i2, i3, i4]); const w = [walk(-60, e + 24, 1), walk(-60, e + 24, -1)]; crossing(this.l.cross[0], i4, w);
    } else {
      const L = lanes(-31, 31), half = (o: 1 | -1) => { const a = add(o * 35.2, 0.59, F, 'paga'), b = add(o * 38.8, 0.59, F, 'libre'), c = add(o * 41.6, 0, F, 'libre'); link(o > 0 ? L.up[L.up.length - 1] : L.up[0], a); link(o > 0 ? L.dn[L.dn.length - 1] : L.dn[0], a); link(a, b, 'torniquete'); link(b, c); return c; }; const cm = half(-1), cp = half(1); const r = add(-49.2, 0, W, 'mediana'), x = add(-51.4, 0, W, 'mediana'); chain([cm, r, x]); const w = [walk(-62, 62, 1), walk(-62, 62, -1)]; crossing(-51.4, x, w);
      const up = add(49.9, 0, S.deckY, 'puente'), d0 = add(51.1, 0, S.deckY, 'puente'); chain([cp, up, d0]); for (const sd of [1, -1]) { const a = add(51.1, sd * 22.35, S.deckY, 'puente'), b = add(49.8, sd * 22.35, S.deckY, 'puente'), c = add(40.3, sd * 22.35, W, 'calle'); chain([d0, a, b, c]); const s = w[sd > 0 ? 0 : 1]; let best = s[0]; for (const i of s) if (Math.abs(this.nodes[i].x - 38) < Math.abs(this.nodes[best].x - 38)) best = i; link(c, best); }
    }
  }
  zoneAt(x: number, y: number, z: number): Zone { const [a, b] = this.l.paid, az = Math.abs(z); if (y > 1.4 && az > 1.6) return 'puente'; if (!this.st.portal && x > 42 && az < 26 && y > 1.2) return 'puente'; if (az > 16.8) return 'calle'; if (x > a && x < b && az < 3.4) return 'paga'; if (y < 0.5 && !(this.st.portal && x < 0)) return az < 3.4 ? 'mediana' : 'calle'; return 'libre'; }
  /** Sobre las escaleras exteriores del puente solo se puede subir o bajar. */
  onStairs(x: number, y: number, z: number) { const az = Math.abs(z); return !this.st.portal && y > 0.3 && x > 40.4 && x < 50 && az > 21.1 && az < 23.6; }
  local(x: number, z: number) { return toLocal(this.f, x, z); }
  /** Camino en coordenadas del mundo. */
  path(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): Way[] {
    const a = toLocal(this.f, fx, fz), b = toLocal(this.f, tx, tz), pick = (p: { x: number; z: number }, y: number) => { const zn = this.zoneAt(p.x, y, p.z), esc = this.onStairs(p.x, y, p.z); let i = -1, d = Infinity; this.nodes.forEach((n, k) => { if (esc && Math.abs(Math.abs(n.z) - 22.35) > 0.01) return; const q = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - y) * 2 + (n.zone !== zn ? 14 : 0); if (q < d) { d = q; i = k; } }); return i; }; const s = pick(a, fy), g = pick(b, ty);
    if (Math.hypot(a.x - b.x, a.z - b.z) < 4 && Math.abs(fy - ty) < 0.6 && this.zoneAt(a.x, fy, a.z) === this.zoneAt(b.x, ty, b.z)) return [{ x: tx, y: ty, z: tz }];
    const D = new Array(this.nodes.length).fill(Infinity), from = new Array(this.nodes.length).fill(-1), tag: (Way['tag'] | undefined)[] = [], done = new Set<number>(); D[s] = 0; for (;;) { let u = -1; for (let i = 0; i < D.length; i++) if (!done.has(i) && D[i] < Infinity && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || u === g) break; done.add(u); for (const e of this.nodes[u].to) { const n = D[u] + e.w; if (n < D[e.i]) { D[e.i] = n; from[e.i] = u; tag[e.i] = e.tag; } } }
    const out: Way[] = [{ x: tx, y: ty, z: tz }]; if (D[g] < Infinity) for (let i = g; i >= 0; i = from[i]) { const n = this.nodes[i], w = toWorld(this.f, n.x, n.z); out.unshift({ x: w.x, y: n.y, z: w.z, tag: tag[i] }); }
    // salta el primer nodo si queda atrás
for (let k = 0; k < 2 && out.length > 1 && out[1].tag !== 'torniquete'; k++) { const p = out[0], q = out[1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, v = ((q.x - p.x) * (fx - p.x) + (q.z - p.z) * (fz - p.z)) / l, lat = Math.abs((q.x - p.x) * (fz - p.z) - (q.z - p.z) * (fx - p.x)) / l; const tight = !this.st.portal && a.x > 34 && a.x < 57 && Math.abs(a.z) > 17; if (v > 0 && (lat < (tight ? 0.9 : 1.8) || (!tight && Math.hypot(p.x - fx, p.z - fz) < 9))) out.shift(); else break; } return out;
  }
}
