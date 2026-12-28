import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
/** Reduce una geometría indexada conservando colores y códigos por vértice. */
export async function simplifierReady() { await MeshoptSimplifier.ready; }
export function simplify(g: THREE.BufferGeometry, ratio: number, error = 0.02): THREE.BufferGeometry {
  const idx = g.index!.array as Uint32Array, pos = g.attributes.position.array as Float32Array, col = g.attributes.color?.array as Float32Array | undefined; const target = Math.max(36, Math.floor((idx.length * ratio) / 3) * 3);
  let out: Uint32Array;
  if (col) [out] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), pos, 3, col, 3, [0.35, 0.35, 0.35], null, target, error, ['Prune']);
  else [out] = MeshoptSimplifier.simplify(new Uint32Array(idx), pos, 3, target, error, ['Prune']);
  // Compacta vértices usados
  const map = new Map<number, number>(), order: number[] = [], ni = new Uint32Array(out.length); for (let i = 0; i < out.length; i++) { let k = map.get(out[i]); if (k === undefined) { k = order.length; map.set(out[i], k); order.push(out[i]); } ni[i] = k; }
  const r = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) { const s = a.itemSize, src = a.array as Float32Array, d = new (src.constructor as Float32ArrayConstructor)(order.length * s); for (let i = 0; i < order.length; i++) for (let k = 0; k < s; k++) d[i * s + k] = src[order[i] * s + k]; r.setAttribute(n, new THREE.BufferAttribute(d, s, (a as THREE.BufferAttribute).normalized)); }
  r.setIndex(new THREE.BufferAttribute(ni, 1)); r.computeBoundingBox(); r.computeBoundingSphere(); return r;
}
