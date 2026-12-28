import { useSession } from '../state/session';
import { bus as ev } from '../core/events';
import type { Game } from './Game';
interface Step { text: (t: boolean, g: Game) => string; done: (g: Game, m: Tutorial) => boolean }
const card = (g: Game) => g.vit.canPay();
/** Diez pasos sobre una partida real sin imprevistos: cada uno termina cuando el jugador hace lo que pide. */
const STEPS: Step[] = [
  { text: (t) => (t ? 'Desliza el dedo por el lado derecho para mirar alrededor.' : 'Haz clic en la ciudad y mueve el ratón para mirar alrededor.'), done: (_, m) => m.look > 1.1 },
  { text: (t) => (t ? 'Mueve la palanca izquierda para caminar. Sigue las flechas del piso.' : 'Camina con W A S D. Sigue las flechas del piso.'), done: (_, m) => m.walk > 7 },
  { text: (t) => (t ? 'Toca el botón de correr y luego el de saltar.' : 'Corre con Shift y salta con la barra espaciadora.'), done: (_, m) => m.run > 0.8 && m.jumps > 0 },
  { text: (t) => `Tu saldo no alcanza para el pasaje. Ve a una máquina amarilla y ${t ? 'toca la mano' : 'presiona E'} para recargar.`, done: (g) => card(g) || g.nav!.paid },
  { text: () => 'Ya tienes saldo. Valida la tarjeta en un torniquete y crúzalo antes de que se cierre.', done: (g) => !!g.nav!.paid || g.player.mode === 'bus' },
  { text: (t) => (t ? 'Toca el celular, arriba: ahí ves rutas, buses que llegan y alertas.' : 'Abre el celular con Tab: ahí ves rutas, buses que llegan y alertas.'), done: (_, m) => m.phone },
  { text: (_, g) => `Sigue las flechas hasta el vagón del ${g.nav?.goal.route?.service.code ?? 'bus'} y espera junto a la puerta. Entra cuando abra.`, done: (g) => g.player.mode === 'bus' },
  { text: (t) => (t ? 'Agárrate con el botón de la silla, o siéntate si hay puesto. Los frenazos tumban.' : 'Agárrate con F o siéntate con E si hay puesto. Los frenazos tumban.'), done: (g, m) => g.player.state !== 'libre' || m.t > 25 },
  { text: (_, g) => `Mira arriba a la izquierda dónde te bajas. Cuando el bus pare${g.nav?.goal.alight ? ` en ${g.nav.goal.alight.name}` : ''}, camina hacia la puerta abierta.`, done: (g) => g.player.mode === 'mundo' && g.atDest() },
  { text: () => '¡Llegaste! Sal por el torniquete, cruza por el puente o la cebra y entra al sitio marcado.', done: () => false },
];
export class Tutorial {
  i = -1; t = 0; look = 0; walk = 0; run = 0; jumps = 0; phone = false; private yaw = 0; private shown = ''; private off: () => void;
  constructor(private g: Game) { this.yaw = g.cam.yaw; this.off = ev.on('sfx', (e) => { if (e.name === 'salto') this.jumps++; }); this.next(); }
  private next() { this.i++; this.t = 0; this.look = this.walk = this.run = this.jumps = 0; if (this.i > 0) ev.emit('sfx', { name: 'item', vol: 0.6 }); }
  step(dt: number) {
    const g = this.g, p = g.player, s = useSession.getState(); this.t += dt; this.look += Math.abs(g.cam.yaw - this.yaw); this.yaw = g.cam.yaw; if (p.moving) { this.walk += p.v * dt; if (p.running) this.run += dt; } if (s.panel === 'celular') this.phone = true;
    if (this.i < STEPS.length - 1 && this.t > 0.9 && STEPS[this.i].done(g, this)) this.next(); const text = STEPS[this.i].text(s.touch, g); if (text !== this.shown) { this.shown = text; useSession.setState({ tutorial: { i: this.i, text, done: false } }); }
  }
  static readonly total = STEPS.length;
  dispose() { this.off(); }
}
