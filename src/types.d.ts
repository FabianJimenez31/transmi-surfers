declare module 'three/addons/libs/meshopt_simplifier.module.js' {
  export const MeshoptSimplifier: {
    ready: Promise<void>;
    simplify(i: Uint32Array, p: Float32Array, stride: number, target: number, error: number, flags?: string[]): [Uint32Array, number];
    simplifyWithAttributes(i: Uint32Array, p: Float32Array, stride: number, a: Float32Array, astride: number, w: number[], lock: Uint8Array | null, target: number, error: number, flags?: string[]): [Uint32Array, number];
  };
}
