import { DIM } from '../config/game';
export interface P2 { x: number; z: number }
export interface Sample extends P2 { dx: number; dz: number }
/** Línea central suavizada: rectas y arcos, parametrizada por longitud. */
export class Curve {
  pts: Sample[] = []; length = 0; private step = 2;
  constructor(raw: P2[], radius = 60) {
    const dense: P2[] = [];
    for (let i = 0; i < raw.length; i++) {
      if (i === 0 || i === raw.length - 1) { dense.push(raw[i]); continue; }
      const a = raw[i - 1], b = raw[i], c = raw[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z);
      const u = { x: (a.x - b.x) / l1, z: (a.z - b.z) / l1 }, v = { x: (c.x - b.x) / l2, z: (c.z - b.z) / l2 };
      const ang = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.z * v.z)));
      const t = Math.min(radius / Math.tan(ang / 2), l1 * 0.45, l2 * 0.45), r = t * Math.tan(ang / 2);
      const bis = { x: u.x + v.x, z: u.z + v.z }, bl = Math.hypot(bis.x, bis.z), h = r / Math.sin(ang / 2);
      const o = { x: b.x + (bis.x / bl) * h, z: b.z + (bis.z / bl) * h };
      const p0 = { x: b.x + u.x * t, z: b.z + u.z * t }, p1 = { x: b.x + v.x * t, z: b.z + v.z * t };
      const a0 = Math.atan2(p0.z - o.z, p0.x - o.x); let da = Math.atan2(p1.z - o.z, p1.x - o.x) - a0;
      if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      const n = Math.max(6, Math.ceil((Math.abs(da) * r) / 2));
      for (let k = 0; k <= n; k++) { const q = a0 + (da * k) / n; dense.push({ x: o.x + Math.cos(q) * r, z: o.z + Math.sin(q) * r }); }
    }
    const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].z - dense[i - 1].z));
    this.length = cum[cum.length - 1]; const n = Math.ceil(this.length / this.step); this.step = this.length / n; let j = 0;
    for (let i = 0; i <= n; i++) { const s = i * this.step; while (j < cum.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); this.pts.push({ x: dense[j].x + (dense[j + 1].x - dense[j].x) * f, z: dense[j].z + (dense[j + 1].z - dense[j].z) * f, dx: 0, dz: 0 }); }
    for (let i = 0; i <= n; i++) { const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; this.pts[i].dx = (b.x - a.x) / l; this.pts[i].dz = (b.z - a.z) / l; }
  }
  /** Extrapola en línea recta fuera de rango. */
  at(s: number, out: Sample = { x: 0, z: 0, dx: 1, dz: 0 }): Sample {
    if (s <= 0 || s >= this.length) { const p = s <= 0 ? this.pts[0] : this.pts[this.pts.length - 1], e = s <= 0 ? s : s - this.length; out.x = p.x + p.dx * e; out.z = p.z + p.dz * e; out.dx = p.dx; out.dz = p.dz; return out; }
    const f = s / this.step, i = Math.min(this.pts.length - 2, Math.floor(f)), t = f - i, a = this.pts[i], b = this.pts[i + 1];
    out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; const dx = a.dx + (b.dx - a.dx) * t, dz = a.dz + (b.dz - a.dz) * t, l = Math.hypot(dx, dz) || 1; out.dx = dx / l; out.dz = dz / l; return out;
  }
  nearest(x: number, z: number) { let best = Infinity, bi = 0; for (let i = 0; i < this.pts.length; i += 4) { const p = this.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
    for (let i = Math.max(0, bi - 4); i <= Math.min(this.pts.length - 1, bi + 4); i++) { const p = this.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const p = this.pts[bi], s = bi * this.step + (x - p.x) * p.dx + (z - p.z) * p.dz, lat = (x - p.x) * -p.dz + (z - p.z) * p.dx; return { s, lat, d: Math.sqrt(best) }; }
}
/** Bézier cúbica entre dos poses, muestreada por longitud (conectores de cruces). */
export class Connector {
  pts: Sample[] = []; length = 0; private n = 24;
  constructor(a: Sample, b: Sample) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), k = d * 0.42, q: P2[] = [];
    for (let i = 0; i <= 48; i++) { const t = i / 48, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t; q.push({ x: c0 * a.x + c1 * (a.x + a.dx * k) + c2 * (b.x - b.dx * k) + c3 * b.x, z: c0 * a.z + c1 * (a.z + a.dz * k) + c2 * (b.z - b.dz * k) + c3 * b.z }); }
    const cum = [0]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z)); this.length = cum[48]; let j = 0;
    for (let i = 0; i <= this.n; i++) { const s = (this.length * i) / this.n; while (j < 47 && cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1); this.pts.push({ x: q[j].x + (q[j + 1].x - q[j].x) * f, z: q[j].z + (q[j + 1].z - q[j].z) * f, dx: 0, dz: 0 }); }
    for (let i = 0; i <= this.n; i++) { if (i === 0) { this.pts[0].dx = a.dx; this.pts[0].dz = a.dz; } else if (i === this.n) { this.pts[i].dx = b.dx; this.pts[i].dz = b.dz; } else { const p = this.pts[i - 1], r = this.pts[i + 1], l = Math.hypot(r.x - p.x, r.z - p.z) || 1; this.pts[i].dx = (r.x - p.x) / l; this.pts[i].dz = (r.z - p.z) / l; } }
  }
  at(s: number, out: Sample): Sample { const f = Math.max(0, Math.min(0.99999, s / this.length)) * this.n, i = Math.floor(f), t = f - i, a = this.pts[i], b = this.pts[i + 1]; out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; const dx = a.dx + (b.dx - a.dx) * t, dz = a.dz + (b.dz - a.dz) * t, l = Math.hypot(dx, dz) || 1; out.dx = dx / l; out.dz = dz / l; return out; }
}
export const HALF = DIM.road.build;
