import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Geometrías ya descomprimidas: position, normal, color y code (rugosidad, patrón, emisión, ranura). */
export interface Assets { props: Map<string, THREE.BufferGeometry>; characters: GLTF; parts: Map<string, THREE.SkinnedMesh> }
const FILES = ['city', 'street', 'bus', 'vehicles', 'characters'] as const;

export function bakeGeometry(m: THREE.Mesh, applyMatrix = true): THREE.BufferGeometry {
  const src = m.geometry, n = src.attributes.position.count, out = new THREE.BufferGeometry();
  const copy = (name: string, size: number, to: string, fill = 0) => { const a = src.attributes[name], b = new Float32Array(n * size).fill(fill); if (a) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) b[i * size + k] = a.getComponent(i, k); out.setAttribute(to, new THREE.BufferAttribute(b, size)); };
  copy('position', 3, 'position'); copy('normal', 3, 'normal'); copy('color', 3, 'color', 1);
  const u = src.attributes.uv, w = src.attributes.uv1, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c[i * 4] = u ? u.getX(i) : 0.8; c[i * 4 + 1] = u ? Math.round(u.getY(i) * 10) : 0; c[i * 4 + 2] = w ? w.getX(i) : 0; c[i * 4 + 3] = w ? Math.round(w.getY(i) * 10) : 0; } out.setAttribute('code', new THREE.BufferAttribute(c, 4));
  if (src.index) out.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1)); if (applyMatrix) { m.updateWorldMatrix(true, false); out.applyMatrix4(m.matrixWorld); } out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
/** Suaviza las normales del follaje para que las copas se vean redondas. */
function smoothLeaves(g: THREE.BufferGeometry) { const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.code, m = new Map<string, THREE.Vector3>(), key = (i: number) => `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; for (let i = 0; i < p.count; i++) { if (c.getY(i) !== 4) continue; const k = key(i), v = m.get(k) ?? new THREE.Vector3(); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); m.set(k, v); } for (const v of m.values()) v.normalize(); for (let i = 0; i < p.count; i++) if (c.getY(i) === 4) { const v = m.get(key(i))!; n.setXYZ(i, v.x, v.y, v.z); } }
export async function loadAssets(progress: (p: number, label: string) => void): Promise<Assets> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); let done = 0;
  const all = await Promise.all(FILES.map(async (f) => { const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${f}.glb`); progress(++done / FILES.length, f); return g; }));
  const props = new Map<string, THREE.BufferGeometry>(), parts = new Map<string, THREE.SkinnedMesh>();
  FILES.forEach((f, i) => all[i].scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) parts.set(o.name, o as THREE.SkinnedMesh); else if ((o as THREE.Mesh).isMesh) { const g = bakeGeometry(o as THREE.Mesh); if (/^(tree_|bush|hedge|planter|flowerbed)/.test(o.name)) smoothLeaves(g); props.set(o.name, g); } void f; }));
  return { props, characters: all[4], parts };
}
