import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { QUALITY, type Quality } from '../config/game';
import { Rain, Sky } from '../world/sky';
import { U } from './materials';
/** Renderer, cámara, cielo y posproceso. No conoce reglas del juego. */
export class Engine {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(58, 1, 0.12, 1400); sky: Sky; rain!: Rain; quality: Quality = 'alta'; private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null; private scale = 1; private slow = 0; fps = 60; dynamicRes = true; private ro: ResizeObserver;
  constructor(private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.02; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.info.autoReset = false; host.appendChild(this.renderer.domElement);
    this.sky = new Sky(this.scene, this.renderer); this.setQuality('alta'); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
  }
  get q() { return QUALITY[this.quality]; }
  setQuality(id: Quality) {
    this.quality = id; const q = QUALITY[id]; this.renderer.shadowMap.enabled = q.shadow > 0; this.sky.setShadow(q.shadow, q.shadowRange); this.rain?.mesh.removeFromParent(); this.rain?.mesh.geometry.dispose(); this.rain = new Rain(q.rain); this.scene.add(this.rain.mesh); this.scale = 1; this.composer?.dispose(); this.composer = null; this.bloom = null;
    if (q.post) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa }); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 0.92); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); }
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const k of Array.isArray(m) ? m : [m]) k.needsUpdate = true; }); this.resize();
  }
  resize() { const w = Math.max(2, this.host.clientWidth), h = Math.max(2, this.host.clientHeight), pr = Math.min(window.devicePixelRatio || 1, this.q.pixelRatio) * this.scale; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(pr); this.composer?.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /** Baja la resolución interna si el equipo no da abasto. */
  private adapt(ms: number) { this.fps += (1000 / Math.max(1, ms) - this.fps) * 0.05; if (!this.dynamicRes) return; if (this.fps < 45) this.slow++; else if (this.fps > 57) this.slow = Math.max(0, this.slow - 1); if (this.slow > 90 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.12); this.slow = 0; this.resize(); } }
  render(dt: number, ms: number) { U.uTime.value += dt; this.adapt(ms); if (this.bloom) this.bloom.strength = 0.16 + U.uNight.value * 0.32; this.renderer.info.reset(); if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera); }
  dispose() { this.ro.disconnect(); this.composer?.dispose(); this.renderer.dispose(); this.renderer.domElement.remove(); }
}
