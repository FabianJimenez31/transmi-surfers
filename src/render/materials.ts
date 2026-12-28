import * as THREE from 'three';
/** Uniformes compartidos por toda la ciudad. */
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uRim: { value: new THREE.Color('#fff2dc') }, uGlow: { value: 1 },
};
const NOISE = /* glsl */ `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ return vn(p)*.6+vn(p*2.3+7.1)*.3+vn(p*5.1+3.7)*.1; }
`;
export const PAT = { none: 0, brick: 1, glass: 2, floor: 3, leaf: 4, puddle: 5, windows: 6, curtain: 7, glasstower: 8, asphalt: 9, tiles: 10, grass: 11, concrete: 12, bike: 13 };
interface Opt { paint?: boolean; glass?: boolean; character?: boolean; interior?: boolean }

/** Material estándar con patrones procedurales, noche, humedad y borde de luz. */
export function patch(mat: THREE.MeshStandardMaterial, o: Opt = {}, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 code; varying vec4 vCode; varying vec3 vObj; varying vec3 vWP; varying vec3 vWN; varying float vRnd;
      ${o.paint ? 'attribute vec3 aPaint; varying vec3 vPaint;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp4 = vec4(transformed,1.); vec3 wn = objectNormal; vec3 org = vec3(0.);
      #ifdef USE_BATCHING
        wp4 = batchingMatrix*wp4; wn = mat3(batchingMatrix)*wn; org = batchingMatrix[3].xyz;
      #endif
      #ifdef USE_INSTANCING
        wp4 = instanceMatrix*wp4; wn = mat3(instanceMatrix)*wn; org = instanceMatrix[3].xyz;
      #endif
      wp4 = modelMatrix*wp4; vWP = wp4.xyz; vWN = normalize(mat3(modelMatrix)*wn); vCode = code; vObj = position; vRnd = fract(sin(dot(org.xz,vec2(12.9898,78.233)))*43758.5453); ${o.paint ? 'vPaint = aPaint;' : ''} }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uTime,uNight,uWet,uRain,uGlow; uniform vec3 uRim; varying vec4 vCode; varying vec3 vObj; varying vec3 vWP; varying vec3 vWN; varying float vRnd; float cEmit; float cRough; float cMetal;
      ${o.paint ? 'varying vec3 vPaint;' : ''}
      ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { int pat=int(vCode.y+.5); float slot=vCode.w; cRough=vCode.x; cEmit=vCode.z; cMetal=0.; vec3 c=diffuseColor.rgb; vec3 an=abs(vWN); float up=vWN.y;
      ${o.paint ? 'if(slot>2.5&&slot<3.5) c*=vPaint;' : ''}
      vec2 fuv = an.x>an.z ? vec2(vObj.z,vObj.y) : vec2(vObj.x,vObj.y);
      float px = max(length(fwidth(fuv)),1e-4);
      if(pat==1){ vec2 b=fuv/vec2(.46,.16); b.x+=.5*mod(floor(b.y),2.); vec2 id=floor(b), f=fract(b); float fade=1.-smoothstep(.03,.12,px); float m=step(f.x,.05)+step(f.y,.12); c*=mix(1.,.86+.26*h21(id),fade); c=mix(c,vec3(.72,.62,.52)*.75,clamp(m,0.,1.)*.45*fade); c*=.94+.12*vn(fuv*.35+vRnd*20.); }
      else if(pat==2){ float fr=pow(1.-abs(dot(normalize(cameraPosition-vWP),vWN)),3.); c=mix(c,c*1.35+vec3(.05,.08,.1),fr); float lit=step(.52,fract(cEmit*7.13+vRnd)); cEmit=cEmit>.99? 1. : lit*uNight*.95; vec3 warm=mix(vec3(1.,.72,.36),vec3(1.,.9,.7),fract(cEmit*3.7+vRnd*5.)); c=mix(c,warm,cEmit>.98&&uNight<.1?0.:cEmit); }
      else if(pat==3){ vec2 g=vWP.xz/1.2; vec2 f=fract(g); float l=smoothstep(.0,.02,f.x)*smoothstep(.0,.02,f.y); float fd=1.-smoothstep(.2,.8,length(fwidth(g))); c*=mix(1.,mix(.80,1.,l)*(.95+.1*h21(floor(g))),fd); }
      else if(pat==4){ float n=vn(vWP.xz*2.6+vWP.y*1.7); c*=.80+.42*n; c+=vec3(.06,.07,.0)*smoothstep(.62,.9,n)*max(up,0.); }
      else if(pat==5){ c=mix(c,vec3(.55,.66,.76),.5); cRough=.03; }
      else if(pat==6||pat==7||pat==8){ vec2 cell=pat==6?vec2(2.35,2.9):pat==7?vec2(1.6,3.0):vec2(1.9,3.4); vec2 off=pat==7?vec2(0.,1.2):vec2(0.); vec2 g=(fuv+off)/cell; vec2 id=floor(g), f=fract(g); float r=h21(id+floor(vRnd*97.)+(an.x>an.z?31.:0.)); float w=pat==6?step(.24,f.x)*step(f.x,.76)*step(.30,f.y)*step(f.y,.80):pat==8?step(.05,f.x)*step(.13,f.y):1.; if(up>.5) w=0.; if(pat==6&&fuv.y<2.9) w*=.0; float lit=w*step(.56,r)*uNight; vec3 gl=mix(vec3(.16,.27,.38),vec3(.32,.5,.64),f.y*.7+.3*r); if(pat==7) gl=c*(.82+.3*r); if(pat==8) gl=mix(c*.75,c*1.15,r); c=mix(c*(.92+.12*vn(fuv*.2+vRnd*9.)),gl,w); cRough=mix(cRough,.1,w); cEmit=lit*.85; c=mix(c,mix(vec3(1.,.74,.4),vec3(.95,.93,.8),r),lit); }
      else if(pat==9){ float n=fbm2(vWP.xz*.35), g=vn(vWP.xz*9.); c*=.86+.22*n+.07*(g-.5); }
      else if(pat==10){ vec2 g=vWP.xz/vec2(.8,.4); g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g); float fd=1.-smoothstep(.15,.6,length(fwidth(g))); float l=smoothstep(.0,.05,f.x)*smoothstep(.0,.08,f.y); c*=mix(1.,mix(.78,1.,l)*(.9+.18*h21(floor(g))),fd)*(.95+.1*vn(vWP.xz*.3)); }
      else if(pat==11){ float n=fbm2(vWP.xz*.8); c*=.72+.55*n; c+=vec3(.03,.05,0.)*step(.78,vn(vWP.xz*7.)); }
      else if(pat==12){ c*=.92+.14*fbm2(vWP.xz*.5+vWP.y); }
      else if(pat==13){ c*=.93+.12*vn(vWP.xz*3.); }
      ${o.interior || o.character ? '' : `if(uWet>.01&&up>.6&&pat!=3&&pat!=5&&pat!=4){ float pd=smoothstep(.50,.66,fbm2(vWP.xz*.22+3.)); float wet=uWet*(pat==11?.25:1.); c*=1.-.34*wet; cRough=mix(cRough,mix(.32,.03,pd),wet*.92); if(pat==9||pat==10) { c=mix(c,c*.7+vec3(.03,.05,.08),pd*wet); } }`}
      diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(cRough,.04,1.);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb*cEmit*mix(.35,1.55,uNight)*uGlow;
      { float rim=pow(1.-saturate(dot(normalize(vViewPosition),normalize(vNormal))),${o.character ? '2.6' : '4.'}); totalEmissiveRadiance += uRim*diffuseColor.rgb*rim*${o.character ? '.55' : '.10'}*(1.-.65*uNight); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${o.interior || o.character ? '' : `if(uRain>.05&&vWN.y>.8&&cRough<.25){ vec2 q=vWP.xz*2.2; vec2 id=floor(q); float r0=h21(id); vec2 d=fract(q)-.5-(vec2(r0,h21(id+9.))-.5)*.5; float t=fract(uTime*1.3+r0*7.); float w=sin((length(d)-t*.45)*42.)*smoothstep(.1,.0,abs(length(d)-t*.45))*(1.-t); normal=normalize(normal+vec3(d.x,0.,d.y)*w*uRain*.9); }`}`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => JSON.stringify(o) + (extra ? extra.toString().length : '');
  return mat;
}
export const cityMat = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, envMapIntensity: 0.9 }));
export const interiorMat = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0 }), { interior: true });
export const paintMat = () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, envMapIntensity: 1.1 }), { paint: true });
export const glassMat = () => { const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.26, depthWrite: false, metalness: 0.1, envMapIntensity: 1.5 }), { interior: true }); return m; };
