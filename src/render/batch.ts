import * as THREE from 'three';
import { cityMat, glassMat } from './materials';
import { simplify } from './lod';
export interface Handle { b: 0 | 1 | 2; id: number; name: string; r: number; x: number; y: number; z: number; far: number; lod: number; on: boolean }
interface Geo { ids: number[]; r: number; tri: number }
/** Piezas que no proyectan sombra (planas, lejanas o transparentes). */
const FLAT = new Set(['wires', 'puddle', 'manhole', 'grass', 'blk_casas', 'blk_claro', 'blk_gris', 'blk_ladrillo', 'blk_rojo', 'blk_vidrio', 'flowerbed', 'iglesia_cerro']);
const _m = new THREE.Matrix4();
/** Toda la utilería fija en pocos BatchedMesh, con culling por objeto y niveles de detalle. */
export class CityBatch {
  meshes: THREE.BatchedMesh[]; private geo: Map<string, Geo>[] = [new Map(), new Map(), new Map()]; private all = new Set<Handle>(); private iter: Iterator<Handle> | null = null; group = new THREE.Group(); view = 300;
  constructor(props: Map<string, THREE.BufferGeometry>, private names: (n: string) => boolean) {
    const sets: [string, THREE.BufferGeometry[]][][] = [[], [], []]; for (const [n, g] of props) { if (!names(n)) continue; const b = n.endsWith('_glass') ? 2 : FLAT.has(n) ? 1 : 0, tri = g.index!.count / 3, l = [g]; if (b === 0 && tri > 700) l.push(simplify(g, tri > 3000 ? 0.3 : 0.4, 0.012), simplify(g, tri > 3000 ? 0.09 : 0.15, 0.05)); sets[b].push([n, l]); }
    const mats = [cityMat(), cityMat(), glassMat()], max = [5200, 2600, 260];
    this.meshes = sets.map((s, b) => { let v = 0, i = 0; for (const [, l] of s) for (const g of l) { v += g.attributes.position.count; i += g.index!.count; } const m = new THREE.BatchedMesh(max[b], v, i, mats[b]); m.sortObjects = b === 2; m.castShadow = b === 0; m.receiveShadow = b < 2; m.frustumCulled = false; if (b === 2) m.renderOrder = 3; for (const [n, l] of s) this.geo[b].set(n, { ids: l.map((g) => m.addGeometry(g)), r: l[0].boundingSphere!.radius, tri: l[0].index!.count / 3 }); this.group.add(m); return m; });
  }
  has(name: string) { return this.names(name) && this.geo.some((g) => g.has(name)); }
  /** Coloca una pieza (y su vidrio si tiene). */
  add(name: string, m: THREE.Matrix4, tint?: THREE.Color): Handle[] { const out: Handle[] = []; for (const n of [name, `${name}_glass`]) for (const b of [0, 1, 2] as const) { const g = this.geo[b].get(n); if (!g) continue; const mesh = this.meshes[b]; if (mesh.instanceCount >= mesh.maxInstanceCount) { console.warn('[ciudad] lote lleno'); continue; } const id = mesh.addInstance(g.ids[0]); mesh.setMatrixAt(id, m); mesh.setColorAt(id, tint ?? WHITE); const s = g.r * Math.max(m.elements[0], 1) ** 0; const h: Handle = { b, id, name: n, r: g.r, x: m.elements[12], y: m.elements[13], z: m.elements[14], far: s > 7 ? 1e9 : 45 + s * 55, lod: 0, on: true }; this.all.add(h); out.push(h); } return out; }
  move(h: Handle, m: THREE.Matrix4) { this.meshes[h.b].setMatrixAt(h.id, m); h.x = m.elements[12]; h.y = m.elements[13]; h.z = m.elements[14]; }
  remove(list: Handle[]) { for (const h of list) if (this.all.delete(h)) this.meshes[h.b].deleteInstance(h.id); this.iter = null; }
  /** Ajusta detalle y visibilidad por distancia, repartido en varios cuadros. */
  update(x: number, z: number, all = false) { let n = all ? this.all.size : Math.ceil(this.all.size / 10); while (n-- > 0) { this.iter ??= this.all.values(); const k = this.iter.next(); if (k.done) { this.iter = null; if (!this.all.size) return; continue; } const h = k.value, d = Math.hypot(h.x - x, h.z - z) - h.r, on = d < Math.min(h.far, this.view + 20); if (on !== h.on) { h.on = on; this.meshes[h.b].setVisibleAt(h.id, on); } if (!on) continue; const g = this.geo[h.b].get(h.name)!; if (g.ids.length < 2) continue; const near = 16 + h.r * 2.1, l = d < near ? 0 : d < near * 3.2 ? 1 : 2; if (l !== h.lod) { h.lod = l; this.meshes[h.b].setGeometryIdAt(h.id, g.ids[l]); } } }
  get count() { return this.all.size; }
  dispose() { for (const m of this.meshes) { m.dispose(); (m.material as THREE.Material).dispose(); } this.all.clear(); }
}
const WHITE = new THREE.Color(1, 1, 1);
/** Matriz a partir de posición, giro en Y y escala. */
export const mat = (x: number, y: number, z: number, ry = 0, s = 1, o = new THREE.Matrix4()) => { const c = Math.cos(ry) * s, n = Math.sin(ry) * s; return o.set(c, 0, n, x, 0, s, 0, y, -n, 0, c, z, 0, 0, 0, 1); }; void _m;
