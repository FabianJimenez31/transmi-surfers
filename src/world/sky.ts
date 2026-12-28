import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/util';
import { U } from '../render/materials';
import type { Weather } from '../mission/generator';
interface Key { h: number; top: string; hor: string; sun: string; si: number; hi: number; sky: string; gnd: string; night: number; fog: string }
const KEYS: Key[] = [
  { h: 0, top: '#0a1238', hor: '#27306b', sun: '#8fa6ff', si: 0.7, hi: 0.75, sky: '#5267b8', gnd: '#3a3450', night: 1, fog: '#1e2757' },
  { h: 5.2, top: '#1a2a63', hor: '#6b5a92', sun: '#ffb38a', si: 0.6, hi: 0.8, sky: '#6f7fca', gnd: '#5a4a60', night: 0.9, fog: '#4b4a7e' },
  { h: 6.1, top: '#3f7ccb', hor: '#ffc08a', sun: '#ffbf80', si: 2.6, hi: 0.95, sky: '#9dc3f0', gnd: '#b08a78', night: 0.25, fog: '#f0bd9a' },
  { h: 7.5, top: '#2f86dd', hor: '#cbe7f7', sun: '#ffe2b0', si: 3.5, hi: 1.15, sky: '#cfe2f2', gnd: '#c9ae93', night: 0, fog: '#c9e2f0' },
  { h: 12, top: '#1f7be0', hor: '#bfe4fa', sun: '#fff3d6', si: 3.9, hi: 1.25, sky: '#d6e6f2', gnd: '#cfb89c', night: 0, fog: '#c3e0f2' },
  { h: 16.3, top: '#2a7ad6', hor: '#ffe0b0', sun: '#ffd79a', si: 3.7, hi: 1.1, sky: '#cfdcea', gnd: '#cfab8a', night: 0, fog: '#eed9ba' },
  { h: 17.7, top: '#34509f', hor: '#ff9a5c', sun: '#ff9d5c', si: 2.9, hi: 0.95, sky: '#a99fd6', gnd: '#a8705f', night: 0.35, fog: '#e59a78' },
  { h: 18.5, top: '#1a2560', hor: '#8a4f86', sun: '#a98cff', si: 0.9, hi: 0.85, sky: '#6d74c4', gnd: '#5a4460', night: 0.9, fog: '#56437d' },
  { h: 19.5, top: '#0a1238', hor: '#2b3372', sun: '#8fa6ff', si: 0.7, hi: 0.75, sky: '#5267b8', gnd: '#3a3450', night: 1, fog: '#1e2757' },
  { h: 24, top: '#0a1238', hor: '#27306b', sun: '#8fa6ff', si: 0.7, hi: 0.75, sky: '#5267b8', gnd: '#3a3450', night: 1, fog: '#1e2757' },
];
const mixc = (a: string, b: string, t: number, o: THREE.Color) => o.set(a).lerp(_c.set(b), t); const _c = new THREE.Color();
/** Cúpula con hora del día, nubes y clima; actualiza luces, niebla y mapa de reflejos. */
export class Sky {
  dome: THREE.Mesh; sun = new THREE.DirectionalLight('#fff', 3); hemi = new THREE.HemisphereLight('#fff', '#888', 1); fog = new THREE.Fog('#cfe', 60, 300);
  rain = 0; private rainT = 0; cloud = 0.4; hour = 9; private pm: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private rt: THREE.WebGLRenderTarget | null = null; private lastEnv = -99; private lastRain = -9; dir = new THREE.Vector3(0.5, 0.8, 0.3);
  private u = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uDir: { value: this.dir }, uCloud: { value: 0.4 }, uNight: U.uNight, uTime: U.uTime, uCover: { value: new THREE.Color() } };
  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */ `varying vec3 vD; uniform vec3 uTop,uHor,uSun,uDir,uCover; uniform float uCloud,uNight,uTime;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+11.3; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uTop,pow(smoothstep(0.,.62,y),.72)); float s=max(dot(d,normalize(uDir)),0.);
        c+=uSun*(pow(s,420.)*2.2*(1.-uCloud*.8)+pow(s,9.)*.22*(1.-uCloud*.5)); if(uNight>.3&&d.y>.05){ vec2 g=d.xz/(d.y+.35)*70.; float st=step(.988,h(floor(g)))*smoothstep(.45,.0,length(fract(g)-.5)); c+=st*(uNight-.3)*(1.-uCloud); }
        if(d.y>.015){ vec2 q=d.xz/(d.y+.12); float f=fb(q*.9+uTime*.006); float k=smoothstep(.62-uCloud*.42,.86-uCloud*.26,f); float li=fb(q*.9+uDir.xz*.22+uTime*.006); vec3 cl=mix(mix(uHor*1.12+.08,vec3(1.),.35*(1.-uNight)),uCover,clamp((li-f)*1.8+.35+uCloud*.35,0.,1.)); c=mix(c,cl,k*smoothstep(.015,.14,d.y)*.94); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome, this.sun, this.sun.target, this.hemi); scene.fog = this.fog; this.pm = new THREE.PMREMGenerator(renderer);
    const em = mat.clone(); em.uniforms = { ...this.u }; const ed = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), em); const g = new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2).translate(0, -3, 0), new THREE.MeshBasicMaterial({ color: '#7d7468' })); this.envScene.add(ed, g); this.ground = g.material as THREE.MeshBasicMaterial;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.045; this.sun.shadow.radius = 3.5;
  }
  private ground: THREE.MeshBasicMaterial;
  setWeather(w: Weather, instant = false) { this.rainT = w === 'lluvia' ? 1 : 0; this.cloudT = w === 'lluvia' ? 1 : w === 'nublado' ? 0.72 : 0.28; if (instant) { this.rain = this.rainT; this.cloud = this.cloudT; U.uWet.value = this.rainT; } }
  private cloudT = 0.4; get raining() { return this.rainT > 0.5; }
  setShadow(size: number, range: number) { this.sun.castShadow = size > 0; if (size) { this.sun.shadow.mapSize.set(size, size); const c = this.sun.shadow.camera; c.left = -range; c.right = range; c.top = range; c.bottom = -range; c.near = 1; c.far = 260; c.updateProjectionMatrix(); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } this.range = range || 50; } private range = 50;
  update(dt: number, hour: number, view: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    this.hour = hour; this.rain = lerp(this.rain, this.rainT, 1 - Math.exp(-dt * 0.35)); this.cloud = lerp(this.cloud, this.cloudT, 1 - Math.exp(-dt * 0.4)); U.uWet.value = lerp(U.uWet.value, this.rain, 1 - Math.exp(-dt * (this.rain > U.uWet.value ? 0.25 : 0.04))); U.uRain.value = this.rain;
    const h = ((hour % 24) + 24) % 24; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++; const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, (h - a.h) / (b.h - a.h)), r = this.rain, cl = clamp((this.cloud - 0.28) / 0.72);
    const gray = _g.set('#8796a6').multiplyScalar(lerp(1, 0.22, lerp(a.night, b.night, t))); mixc(a.top, b.top, t, this.u.uTop.value).lerp(gray, cl * 0.62); mixc(a.hor, b.hor, t, this.u.uHor.value).lerp(_h.copy(gray).multiplyScalar(1.35), cl * 0.6); mixc(a.sun, b.sun, t, this.u.uSun.value); this.u.uCloud.value = this.cloud; this.u.uCover.value.copy(gray).multiplyScalar(lerp(1.25, 0.72, r));
    U.uNight.value = clamp(lerp(a.night, b.night, t) + r * 0.22 + cl * 0.04); const ang = ((h - 6) / 12) * Math.PI, nightSun = h < 5.7 || h > 18.2; const el = nightSun ? 0.9 : clamp(Math.sin(ang), 0.24, 0.95); this.dir.set(nightSun ? -0.4 : Math.cos(ang) * 0.9, el, 0.42).normalize();
    this.sun.color.copy(this.u.uSun.value).lerp(_h.set('#dfe6ee'), cl * 0.55); this.sun.intensity = lerp(a.si, b.si, t) * lerp(1, 0.28, cl); mixc(a.sky, b.sky, t, this.hemi.color).lerp(_h.set('#b9c6d4'), cl * 0.4); mixc(a.gnd, b.gnd, t, this.hemi.groundColor); this.hemi.intensity = lerp(a.hi, b.hi, t) * lerp(1, 0.92, cl) * 1.05;
    mixc(a.fog, b.fog, t, this.fog.color).lerp(_h.copy(gray).multiplyScalar(1.15), cl * 0.6); this.fog.near = view * lerp(0.34, 0.1, r); this.fog.far = view * lerp(1.02, 0.78, r); this.dome.position.copy(camera);
    const tx = (this.range * 2) / 1024; this.sun.target.position.set(Math.round(focus.x / tx) * tx, 0, Math.round(focus.z / tx) * tx); this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 130);
    if (Math.abs(h - this.lastEnv) > 0.3 || Math.abs(this.cloud - this.lastRain) > 0.12) { this.lastEnv = h; this.lastRain = this.cloud; this.ground.color.copy(this.hemi.groundColor).multiplyScalar(0.6); const o = this.rt; this.rt = this.pm.fromScene(this.envScene, 0.02, 0.1, 100); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = 0.5; o?.dispose(); }
  }
}
const _g = new THREE.Color(), _h = new THREE.Color();
/** Lluvia en líneas instanciadas alrededor de la cámara, animada en el shader. */
export class Rain {
  mesh: THREE.InstancedMesh; private u = { uTime: U.uTime, uRain: U.uRain, uCam: { value: new THREE.Vector3() }, uIn: { value: 0 }, uBox: { value: new THREE.Vector4(0, 0, 1, 0) }, uExt: { value: new THREE.Vector4(0, 0, 0, 0) } };
  constructor(n: number) {
    const g = new THREE.PlaneGeometry(0.009, 0.6); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: /* glsl */ `attribute vec3 aP; uniform float uTime; uniform vec3 uCam; uniform vec4 uBox,uExt; varying float vA; void main(){ vec3 b=vec3(26.,14.,26.); vec3 p=aP*b; p.y-=uTime*(17.+aP.x*6.); p=mod(p-uCam+b*.5,b)-b*.5+uCam; vec3 to=normalize(vec3(uCam.x-p.x,0.,uCam.z-p.z)); vec3 r=vec3(to.z,0.,-to.x); vec3 w=p+r*position.x+vec3(.05,1.,.03)*position.y; float dd=distance(p,uCam); vA=smoothstep(13.,6.,dd)*smoothstep(1.2,3.2,dd); vec2 q=w.xz-uBox.xy; float lx=q.x*uBox.z-q.y*uBox.w, lz=q.x*uBox.w+q.y*uBox.z; if(lx>uExt.x&&lx<uExt.y&&abs(lz)<uExt.z&&w.y<uExt.w) vA=0.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: 'uniform float uRain,uIn; varying float vA; void main(){ gl_FragColor=vec4(.82,.9,1.,.42*uRain*vA*(1.-uIn)); }' });
    const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 3)); this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false;
  }
  /** Volumen techado (estación o bus) donde no cae lluvia. */
  shelter(b: { x: number; z: number; yaw: number; x0: number; x1: number; hz: number; top: number } | null) { if (!b) { this.u.uExt.value.set(0, 0, 0, 0); return; } this.u.uBox.value.set(b.x, b.z, Math.cos(b.yaw), Math.sin(b.yaw)); this.u.uExt.value.set(b.x0, b.x1, b.hz, b.top); }
  update(cam: THREE.Vector3, inside: number) { this.u.uCam.value.copy(cam); this.u.uIn.value = inside; this.mesh.visible = U.uRain.value > 0.02 && inside < 0.98; }
}
