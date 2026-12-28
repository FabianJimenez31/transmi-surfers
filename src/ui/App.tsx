import { Component, useEffect, useRef, type ReactNode } from 'react';
import { app } from '../app';
import { useProfile } from '../state/profile';
import { useSession } from '../state/session';
import { Btn } from './kit';
import { Logo } from './logo';
import { Bubbles, EventCard, Hud, MapPanel, Pausa, Phone, Recarga, Tienda, Toasts, Touch } from './hud';
import { SCREENS } from './menu';
import './ui.css';
let started = false;
async function boot(host: HTMLElement) {
  if (started) return; started = true; const S = useSession; if (matchMedia('(pointer: coarse)').matches) S.setState({ touch: true }); addEventListener('touchstart', () => { if (!S.getState().touch) S.setState({ touch: true }); if (app.game) app.game.input.touch = true; }, { passive: true });
  try { const { Game } = await import('../game/Game'); const g = await Game.create(host); app.game = g; app.net = g.net; g.input.touch = S.getState().touch; g.setQuality(); if (new URLSearchParams(location.search).has('piloto')) { const [{ Pilot }, { generateMission }] = await Promise.all([import('../dev/pilot'), import('../mission/generator')]); (window as never as { __TS: unknown }).__TS = { g, Pilot, generateMission, S: useSession, P: useProfile, app }; } }
  catch (e) { console.error(e); const gl = !document.createElement('canvas').getContext('webgl2'); S.setState({ screen: 'error', error: gl ? 'Este navegador no tiene WebGL 2 activo. Prueba con una versión reciente de Chrome, Edge, Firefox o Safari.' : 'No pudimos cargar la ciudad. Revisa la conexión y vuelve a intentar.' }); }
}
/** Si una pantalla falla, el jugador puede volver sin perder su progreso guardado. */
export class Red extends Component<{ children: ReactNode }, { roto: boolean }> {
  state = { roto: false }; static getDerivedStateFromError() { return { roto: true }; }
  render() { return this.state.roto ? <div className="carga"><Logo /><p className="err">Se nos varó la pantalla. Tu progreso está guardado.</p><Btn kind="pri" onClick={() => location.reload()}>Volver a cargar</Btn></div> : this.props.children; }
}
export function App() {
  const el = useRef<HTMLDivElement>(null), screen = useSession((s) => s.screen), panel = useSession((s) => s.panel), touch = useSession((s) => s.touch), pr = useSession((s) => s.progress), pl = useSession((s) => s.progressLabel), err = useSession((s) => s.error); const View = SCREENS[screen]; useEffect(() => { void boot(el.current!); }, []);
  // En el resultado el panel tapa la izquierda: la cámara se corre para que el personaje quede en la parte libre.
  useEffect(() => { const f = () => { const c = app.game?.engine.camera; if (!c) return; const w = innerWidth, h = innerHeight; if (screen === 'resultado' && app.game?.run) { const por = w < h, pw = Math.min(h <= 520 ? 430 : 500, w * (h <= 520 ? 0.56 : 1)); c.setViewOffset(w, h, por ? 0 : -pw / 2, por ? h * 0.3 : 0, w, h); } else c.clearViewOffset(); }; f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, [screen]);
  return <><div id="view" ref={el} />{screen === 'carga' && <div className="carga"><Logo /><div className="barra" role="progressbar" aria-valuenow={Math.round(pr * 100)}><i style={{ transform: `scaleX(${pr})` }} /></div><p>{pl}</p></div>}{screen === 'error' && <div className="carga"><Logo /><p className="err">{err}</p><Btn kind="pri" onClick={() => location.reload()}>Reintentar</Btn></div>}{View && <View />}{screen === 'juego' && <>{touch && !panel && <Touch />}<Hud /><Bubbles /><EventCard />{panel === 'celular' && <Phone />}{panel === 'mapa' && <MapPanel />}{panel === 'recarga' && <Recarga />}{panel === 'tienda' && <Tienda />}{panel === 'pausa' && <Pausa />}</>}<Toasts /></>;
}
