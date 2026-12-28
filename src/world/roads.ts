import * as THREE from 'three';
import { DIM } from '../config/game';
import type { Edge, Network, Station } from '../transport/network';
import type { Sample } from '../transport/geometry';
import { patch, PAT } from '../render/materials';
import { layoutFor } from './stationLayout';
const R = DIM.road; const ZEBRA = 14, BUSROAD = 15, CARROAD = 16, PLAZA = 10;
export const PORTAL_TAIL = 170;
type Strip = [number, number, number, number, string, number, number];
const hex = (h: string) => new THREE.Color(h);
/** Acumula cuadriláteros con los mismos atributos que usa toda la ciudad. */
export class Ribbon {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = []; r: number[] = []; i: number[] = [];
  quad(v: [number, number, number][], nrm: [number, number, number], col: THREE.Color, pat: number, rough: number, rd: [number, number][]) { const b = this.p.length / 3; for (let q = 0; q < 4; q++) { this.p.push(...v[q]); this.n.push(...nrm); this.c.push(col.r, col.g, col.b); this.k.push(rough, pat, 0, 0); this.r.push(...rd[q]); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('code', new THREE.Float32BufferAttribute(this.k, 4)); g.setAttribute('rd', new THREE.Float32BufferAttribute(this.r, 2)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}
export const roadMat = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, envMapIntensity: 1 }), {}, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rd; varying vec2 vRd;').replace('#include <project_vertex>', '#include <project_vertex>\nvRd = rd;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRd;').replace('diffuseColor.rgb=c; }', /* glsl */ `
    if(pat>=14){ float a=abs(vRd.y), w=max(fwidth(vRd.y),.004), ws=max(fwidth(vRd.x),.004); float n=fbm2(vWP.xz*.35), gr=vn(vWP.xz*9.); vec3 asf=c*(.84+.24*n+.08*(gr-.5)); vec3 paint=vec3(.93,.92,.86)*(.86+.14*gr); vec3 yel=vec3(.98,.70,.10)*(.86+.14*gr); float m=0.,y=0.;
      #define LN(c0,hw) (1.-smoothstep(hw,hw+w,abs(a-(c0))))
      if(pat==14){ float st=fract(vRd.y/1.15); m=smoothstep(.0,w,st)*(1.-smoothstep(.56,.56+w,st)); }
      if(pat==15){ float d=step(fract(vRd.x/6.),.5); m=LN(6.5,.07)*d; y=LN(3.42,.08)+LN(9.82,.08); }
      if(pat==16){ float d=step(fract(vRd.x/5.),.5); m=LN(13.75,.07)*d+LN(16.68,.07)+LN(10.9,.07); }
      float tr=(1.-smoothstep(.0,.55,abs(abs(a-(pat==15?(a<6.5?4.8:8.2):(a<13.75?12.2:15.3)))-.85))); asf*=1.-.10*tr*(pat==14?0.:1.); float pw=smoothstep(.50,.66,fbm2(vWP.xz*.22+3.))*uWet; asf*=1.-.36*uWet; asf=mix(asf,asf*.7+vec3(.03,.05,.08),pw); cRough=mix(.93,mix(.32,.03,pw),uWet*.92); c=mix(asf,paint,clamp(m,0.,1.)*.9); c=mix(c,yel,clamp(y,0.,1.)*.92); }
    diffuseColor.rgb=c; }`);
});
/** Franjas de un lado de la vía según el tramo. */
function section(kind: 'verde' | 'estacion' | 'plaza' | 'parque', zebra: boolean): Strip[] {
  const w = R.walkY, bus = '#6b625c', car = '#6e6a67', out: Strip[] = []; const tile = '#c9b9a4', curb = '#bdb6aa';
  if (kind === 'plaza') out.push([0, w, 10.4, w, '#d9b48f', PLAZA, 0.85], [10.4, w, 10.4, 0, curb, PAT.concrete, 0.9], [10.4, 0, 10.6, 0, car, PAT.asphalt, 0.9]);
  else if (kind === 'parque') out.push([0, w + 0.04, 9.9, w + 0.04, '#6fae4c', PAT.grass, 0.95], [9.9, w + 0.04, 10.4, w, curb, PAT.concrete, 0.9], [10.4, w, 10.4, 0, curb, PAT.concrete, 0.9], [10.4, 0, 10.6, 0, car, PAT.asphalt, 0.9]);
  else {
    if (kind === 'verde') out.push([0, w + 0.1, 2.75, w + 0.06, '#6fae4c', PAT.grass, 0.95], [2.75, w + 0.06, 3.1, w, curb, PAT.concrete, 0.9], [3.1, w, 3.1, 0, curb, PAT.concrete, 0.9], [3.1, 0, 3.2, 0, bus, BUSROAD, 0.93]); else out.push([0, w, 3.1, w, tile, PLAZA, 0.85], [3.1, w, 3.1, 0, curb, PAT.concrete, 0.9], [3.1, 0, 3.2, 0, bus, BUSROAD, 0.93]);
    out.push([3.2, 0, 10, 0, bus, zebra ? ZEBRA : BUSROAD, 0.93]);
    if (zebra) out.push([10, 0, 10.6, 0, car, ZEBRA, 0.93]); else out.push([10, 0, 10.02, 0.2, '#f0b41c', PAT.none, 0.7], [10.02, 0.2, 10.58, 0.2, '#e8e2d6', PAT.concrete, 0.8], [10.58, 0.2, 10.6, 0, '#f0b41c', PAT.none, 0.7]);
  }
  out.push([10.6, 0, 16.9, 0, car, zebra ? ZEBRA : CARROAD, 0.93], [16.9, 0, 16.92, w, curb, PAT.concrete, 0.9], [16.92, w, 17.2, w, curb, PAT.concrete, 0.9], [17.2, w, 19, w, '#3f9a7c', PAT.bike, 0.85], [19, w, 19.12, w, '#f4efe2', PAT.none, 0.8], [19.12, w, 24.4, w, tile, PLAZA, 0.86], [24.4, w, 58, w, '#b9ad98', PAT.concrete, 0.95]);
  return out;
}
/** Tramos de separador a lo largo de una vía. */
export class RoadPlan {
  marks: number[]; private plaza = -1e9; private park = -1e9; zones: { a: number; b: number }[] = []; cross: number[] = [];
  constructor(public net: Network, public edge: Edge) {
    const cuts = new Set<number>(); for (const st of net.stations.values()) { if (st.edge !== edge) continue; const l = layoutFor(st), o = st.portal ? 0 : st.s; this.zones.push({ a: o + l.ext[0], b: o + l.ext[1] }); for (const c of l.cross) { this.cross.push(o + c); cuts.add(o + c - 2); cuts.add(o + c + 2); } if (st.portal) { this.plaza = 0; this.park = l.ext[0]; cuts.add(0); cuts.add(l.ext[0]); } }
    for (const z of this.zones) { cuts.add(z.a); cuts.add(z.b); } this.marks = [...cuts].sort((a, b) => a - b);
  }
  get s0() { return this.plaza > -1 ? -PORTAL_TAIL : this.edge.trimA; }
  get s1() { return this.net.incident.get(this.edge.to)!.length > 1 ? this.edge.length - this.edge.trimB : this.edge.length; }
  kind(s: number) { if (s < this.park) return 'parque' as const; if (s < this.plaza) return 'plaza' as const; return this.zones.some((z) => s > z.a && s < z.b) ? ('estacion' as const) : ('verde' as const); }
  zebra(s: number) { return this.cross.some((c) => Math.abs(s - c) < 2) || (this.s1 < this.edge.length && s > this.s1 - 2.4) || (this.edge.trimA > 0 && s < this.s0 + 2.4); }
  mesh(a: number, b: number, mat: THREE.Material): THREE.Mesh {
    const rb = new Ribbon(), cv = this.edge.curve, sm: number[] = [a]; const cuts = [...this.marks, this.s0 + 2.4, this.s1 - 2.4]; const A: Sample = { x: 0, z: 0, dx: 1, dz: 0 }, B: Sample = { x: 0, z: 0, dx: 1, dz: 0 };
    let s = a; while (s < b - 0.01) { cv.at(s, A); cv.at(Math.min(b, s + 10), B); const bend = Math.abs(A.dx * B.dz - A.dz * B.dx); let nx = Math.min(b, s + (bend > 0.004 ? 2.5 : 20)); for (const c of cuts) if (c > s + 0.01 && c < nx) nx = c; sm.push(nx); s = nx; }
    for (let i = 0; i < sm.length - 1; i++) { const s0 = sm[i], s1 = sm[i + 1], mid = (s0 + s1) / 2; cv.at(s0, A); cv.at(s1, B); const st = section(this.kind(mid), this.zebra(mid));
      for (const side of [1, -1]) for (const [l0, y0, l1, y1, col, pat, ro] of st) { const P = (q: Sample, l: number, y: number): [number, number, number] => [q.x - q.dz * l * side, y, q.z + q.dx * l * side]; const v = [P(A, l0, y0), P(B, l0, y0), P(B, l1, y1), P(A, l1, y1)], up = Math.abs(l1 - l0), dy = y1 - y0, L = Math.hypot(up, dy) || 1; const nx = -A.dz * side * (-dy / L), nz = A.dx * side * (-dy / L), ny = up / L; const rd: [number, number][] = [[s0, l0 * side], [s1, l0 * side], [s1, l1 * side], [s0, l1 * side]]; if (side > 0) rb.quad([v[0], v[3], v[2], v[1]], [nx, ny, nz], C(col), pat, ro, [rd[0], rd[3], rd[2], rd[1]]); else rb.quad(v, [nx, ny, nz], C(col), pat, ro, rd); } }
    const m = new THREE.Mesh(rb.build(), mat); m.receiveShadow = true; return m;
  }
}
const cc = new Map<string, THREE.Color>(); const C = (h: string) => { let c = cc.get(h); if (!c) cc.set(h, (c = hex(h))); return c; };
export interface JunctionGeo { mesh: THREE.Mesh; walkVerts: Float32Array; walkIdx: Uint32Array; corners: { x: number; z: number; nx: number; nz: number }[]; r: number }
/** Cruce: asfalto central con esquinas curvas y andén perimetral. */
export function junction(net: Network, node: string, mat: THREE.Material): JunctionGeo {
  const n = net.nodes.get(node)!, arms = net.incident.get(node)!.map(({ edge, end }) => { const s = end === 'A' ? edge.trimA : edge.length - edge.trimB, k = end === 'A' ? 1 : -1, p = edge.curve.at(s); return { x: p.x, z: p.z, dx: p.dx * k, dz: p.dz * k, a: Math.atan2(p.dz * k, p.dx * k) }; }).sort((a, b) => a.a - b.a);
  const rb = new Ribbon(), asf: THREE.Vector2[] = [], wv: number[] = [], wi: number[] = [], w = R.walkY, corners: JunctionGeo['corners'] = []; let r = 0; const N = 14;
  // Rama vista desde el centro: derecha (+) es -dz,dx; al avanzar en ángulo se pasa del lado + de una al lado - de la siguiente.
  const pt = (q: (typeof arms)[0], l: number) => new THREE.Vector2(q.x - q.dz * l, q.z + q.dx * l);
  const bez = (p0: THREE.Vector2, d0: THREE.Vector2, p1: THREE.Vector2, d1: THREE.Vector2) => { const det = d0.x * d1.y - d0.y * d1.x; let c: THREE.Vector2; if (Math.abs(det) < 0.08) c = p0.clone().add(p1).multiplyScalar(0.5); else { const t = ((p1.x - p0.x) * d1.y - (p1.y - p0.y) * d1.x) / det; c = p0.clone().addScaledVector(d0, t); if (c.distanceTo(p0) > 90) c = p0.clone().add(p1).multiplyScalar(0.5); } return Array.from({ length: N + 1 }, (_, i) => { const t = i / N, u = 1 - t; return new THREE.Vector2(u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, u * u * p0.y + 2 * u * t * c.y + t * t * p1.y); }); };
  arms.forEach((q, i) => {
    const o = arms[(i + 1) % arms.length], dq = new THREE.Vector2(-q.dx, -q.dz), dor = new THREE.Vector2(-o.dx, -o.dz); r = Math.max(r, Math.hypot(q.x - n.x, q.z - n.z) + 26);
    asf.push(pt(q, -R.curb)); asf.push(pt(q, 0)); const inner = bez(pt(q, R.curb), dq, pt(o, -R.curb), dor); asf.push(...inner.slice(0, -1));
    const rows = [inner, bez(pt(q, 17.2), dq, pt(o, -17.2), dor), bez(pt(q, 19), dq, pt(o, -19), dor), bez(pt(q, 24.4), dq, pt(o, -24.4), dor), bez(pt(q, 58), dq, pt(o, -58), dor)]; const cols: [string, number][] = [['#bdb6aa', PAT.concrete], ['#3f9a7c', PAT.bike], ['#c9b9a4', PLAZA], ['#b9ad98', PAT.concrete]];
    for (let k = 0; k < N; k++) { const a = inner[k], b = inner[k + 1], e = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize(); rb.quad([[a.x, 0, a.y], [a.x, w, a.y], [b.x, w, b.y], [b.x, 0, b.y]], [e.y, 0, -e.x], C('#bdb6aa'), PAT.concrete, 0.9, [[0, 0], [0, 0], [0, 0], [0, 0]]);
      for (let l = 0; l < 4; l++) { const A = rows[l][k], B = rows[l][k + 1], D = rows[l + 1][k], E = rows[l + 1][k + 1]; const area = (E.x - A.x) * (D.y - A.y) - (E.y - A.y) * (D.x - A.x); const v: [number, number, number][] = [[A.x, w, A.y], [D.x, w, D.y], [E.x, w, E.y], [B.x, w, B.y]]; if (area < 0) v.reverse(); rb.quad(v, [0, 1, 0], C(cols[l][0]), cols[l][1], 0.88, [[0, 0], [0, 0], [0, 0], [0, 0]]); if (l < 4) { const base = wv.length / 3; for (const p of v) wv.push(...p); wi.push(base, base + 1, base + 2, base, base + 2, base + 3); } } }
    const m = rows[2][N / 2], c = rows[0][N / 2], nx = m.x - c.x, nz = m.y - c.y, l = Math.hypot(nx, nz) || 1; corners.push({ x: rows[1][N / 2].x, z: rows[1][N / 2].y, nx: nx / l, nz: nz / l });
  });
  const tri = THREE.ShapeUtils.triangulateShape(asf, []), base = rb.p.length / 3, col = C('#6c6865'); for (const p of asf) { rb.p.push(p.x, 0, p.y); rb.n.push(0, 1, 0); rb.c.push(col.r, col.g, col.b); rb.k.push(0.93, PAT.asphalt, 0, 0); rb.r.push(0, 0); } for (const t of tri) { const [a, b, c] = t.map((k) => asf[k]); const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (area > 0) rb.i.push(base + t[0], base + t[2], base + t[1]); else rb.i.push(base + t[0], base + t[1], base + t[2]); }
  const mesh = new THREE.Mesh(rb.build(), mat); mesh.receiveShadow = true; return { mesh, walkVerts: new Float32Array(wv), walkIdx: new Uint32Array(wi), corners, r };
}
export type StationRef = Station;
/** Suelo general por debajo de todo. */
export function groundPlane(mat: THREE.Material) { const rb = new Ribbon(), S = 5000; rb.quad([[-S, -0.05, S], [S, -0.05, S], [S, -0.05, -S], [-S, -0.05, -S]], [0, 1, 0], C('#a79f8a'), PAT.concrete, 0.95, [[0, 0], [0, 0], [0, 0], [0, 0]]); const m = new THREE.Mesh(rb.build(), mat); m.receiveShadow = true; m.frustumCulled = false; return m; }
/** Césped de un lote sobre la vía. */
export function lawn(e: Edge, s0: number, s1: number, side: number, mat: THREE.Material) { const rb = new Ribbon(), n = Math.max(1, Math.ceil((s1 - s0) / 6)), P = (s: number, l: number): [number, number, number] => { const p = e.curve.at(s); return [p.x - p.dz * l * side, R.walkY + 0.03, p.z + p.dx * l * side]; }; for (let i = 0; i < n; i++) { const a = s0 + ((s1 - s0) * i) / n, b = s0 + ((s1 - s0) * (i + 1)) / n, v = [P(a, 24.4), P(b, 24.4), P(b, 41), P(a, 41)]; if (side > 0) v.reverse(); rb.quad(v, [0, 1, 0], C('#6fae4c'), PAT.grass, 0.95, [[0, 0], [0, 0], [0, 0], [0, 0]]); } const m = new THREE.Mesh(rb.build(), mat); m.receiveShadow = true; return m; }
