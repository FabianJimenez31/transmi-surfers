import * as THREE from 'three';
import { mat } from '../render/batch';
const N = (x: number, z: number) => { const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }; const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
/** Cerros orientales: siempre visibles al este, dibujados a escala reducida junto a la cámara para no gastar profundidad. */
export class Hills {
  group = new THREE.Group(); private k = 1 / 6; private u: Record<string, { value: unknown }>;
  constructor(church: THREE.BufferGeometry | undefined, churchMat: THREE.Material, sky: { uHor: { value: THREE.Color }; uSun: { value: THREE.Color }; uDir: { value: THREE.Vector3 } }, uNight: { value: number }) {
    const H = (x: number, z: number) => { const r = Math.min(1, Math.max(0, (x - 430) / 330)), e = r * r * (3 - 2 * r); return e * (95 + 120 * N(z / 330 + 3, 1.3) + 46 * N(z / 110, x / 160) + 16 * N(z / 38, x / 42)) - 6 * (1 - e); };
    const p: number[] = [], ix: number[] = [], nx = 22, nz = 190, X = (i: number) => 430 + (i / nx) ** 1.2 * 560, Z = (j: number) => -2300 + (j / nz) * 6000; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) p.push(X(i), H(X(i), Z(j)), Z(j)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); this.u = { uHor: sky.uHor, uSun: sky.uSun, uDir: sky.uDir, uNight, uCam: { value: new THREE.Vector3() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: /* glsl */ `varying vec3 vP,vN; uniform vec3 uHor,uSun,uDir,uCam; uniform float uNight; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float a=n(vP.xz*.03), b=n(vP.xz*.11), t=n(vP.xz*.35); vec3 c=mix(vec3(.07,.20,.10),vec3(.17,.36,.14),a*.7+b*.4); c=mix(c,vec3(.33,.36,.2),smoothstep(.66,.85,b)*.45); c*=.72+.5*t; float l=max(dot(normalize(vN),normalize(uDir)),0.); vec3 o=c*(uSun*l*1.5*(1.-uNight*.8)+uHor*.55); float d=length(vP.xz-uCam.xz); float f=clamp(.16+d*.00038-vP.y*.0008,.14,.8); o=mix(o,uHor*1.02,f); if(uNight>.4&&vP.y<74.&&vP.y>4.){ vec2 g=vP.xz/9.; float s=step(.86,h(floor(g)))*smoothstep(.32,.05,length(fract(g)-.5)); o+=vec3(1.,.72,.36)*s*(uNight-.4)*1.5*(1.-vP.y/80.); } gl_FragColor=vec4(o,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh); if (church) { const c = new THREE.Mesh(church, churchMat); mat(676, H(676, 300) - 2, 300, -Math.PI / 2, 2.1, c.matrix); c.matrixAutoUpdate = false; this.group.add(c); }
    this.group.traverse((o) => { o.renderOrder = -9; }); this.group.scale.setScalar(this.k);
  }
  update(cam: THREE.Vector3) { (this.u.uCam.value as THREE.Vector3).copy(cam); this.group.position.set(cam.x * (1 - this.k), cam.y * (1 - this.k), cam.z * (1 - this.k)); }
}
