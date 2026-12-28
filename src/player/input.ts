export type Action = 'interactuar' | 'contexto' | 'mapa' | 'celular' | 'pausa' | 'op1' | 'op2' | 'op3' | 'saltar' | 'item1' | 'item2' | 'item3' | 'item4';
const KEYS: Record<string, Action> = { KeyE: 'interactuar', KeyF: 'contexto', KeyM: 'mapa', Tab: 'celular', Escape: 'pausa', Digit1: 'op1', Digit2: 'op2', Digit3: 'op3', Space: 'saltar', KeyZ: 'item1', KeyX: 'item2', KeyC: 'item3', KeyV: 'item4' };
/** Teclado, ratón, pantalla táctil y piloto de pruebas en una sola interfaz analógica. */
export class Input {
  private keys = new Set<string>(); private queue: Action[] = []; private lx = 0; private ly = 0; stick = { x: 0, y: 0, run: false }; bot: { x: number; y: number; run: boolean } | null = null; touch = false; enabled = false; private off: (() => void)[] = []; private drag = false; sens = 1; invert = false; zoom = 0; locked = false; held = new Set<Action>();
  constructor(private el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: Window | HTMLElement | Document, k: K | string, f: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(k as string, f as EventListener, o); this.off.push(() => t.removeEventListener(k as string, f as EventListener, o)); };
    on(window, 'keydown', (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest?.('input,textarea,select')) return; const a = KEYS[e.code]; if (this.enabled && (a || /^(Arrow|Space)/.test(e.code))) e.preventDefault(); if (!this.keys.has(e.code) && a) { this.queue.push(a); this.held.add(a); } this.keys.add(e.code); });
    on(window, 'keyup', (e: KeyboardEvent) => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.held.delete(a); }); on(window, 'blur', () => { this.keys.clear(); this.held.clear(); });
    on(el, 'mousedown', (e: MouseEvent) => { if (!this.enabled || this.touch) return; if (e.button === 0 || e.button === 2) { this.drag = true; if (!document.pointerLockElement && e.button === 0) { try { const p = el.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* arrastrar también funciona */ } } } }); on(window, 'mouseup', () => { this.drag = false; }); on(el, 'contextmenu', (e: Event) => e.preventDefault());
    on(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === el; }); on(window, 'mousemove', (e: MouseEvent) => { if (!this.enabled || !(this.locked || this.drag)) return; this.look(e.movementX * 0.0024, e.movementY * 0.0021); }); on(el, 'wheel', (e: WheelEvent) => { this.zoom += Math.sign(e.deltaY) * 0.35; }, { passive: true });
  }
  look(dx: number, dy: number) { this.lx += dx * this.sens; this.ly += dy * this.sens * (this.invert ? -1 : 1); }
  takeLook() { const r = { x: this.lx, y: this.ly }; this.lx = this.ly = 0; return r; }
  press(a: Action) { this.queue.push(a); } hold(a: Action, v: boolean) { if (v) { if (!this.held.has(a)) this.queue.push(a); this.held.add(a); } else this.held.delete(a); }
  take(): Action[] { const q = this.queue; this.queue = []; return q; }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  axes() { if (!this.enabled) return { x: 0, y: 0, run: false }; if (this.bot) return this.bot; const k = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l > 0) return { x, y, run: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') }; return this.stick; }
  reset() { this.keys.clear(); this.held.clear(); this.queue = []; this.stick = { x: 0, y: 0, run: false }; this.lx = this.ly = 0; }
  dispose() { for (const f of this.off) f(); }
}
