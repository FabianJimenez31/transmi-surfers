import { DIFFICULTIES, type DifficultyId } from './config/difficulty';
import { CHALLENGES, STORY, dayKey } from './config/content';
import type { Game } from './game/Game';
import { generateMission, type Mission, type MissionRequest } from './mission/generator';
import { useProfile } from './state/profile';
import { useSession, type Screen } from './state/session';
import { Network } from './transport/network';
/** Acciones de la interfaz. Los componentes no tocan los sistemas del juego directamente. */
export const app: { game: Game | null; net: Network; last: MissionRequest | null } = { game: null, net: new Network(), last: null };
const S = useSession, P = useProfile;
export const seed = () => (Math.random() * 1e9) | 0;
export const go = (screen: Screen) => S.setState({ screen });
export function propose(q: Partial<MissionRequest> = {}): Mission { const p = P.getState(); const r: MissionRequest = { seed: seed(), gender: p.gender, profile: p.profile, difficulty: p.difficulty, origin: S.getState().origin, ...q }; app.last = r; const m = generateMission(app.net, r); S.setState({ mission: m, screen: 'mision' }); return m; }
export function reroll() { propose({ ...(app.last ?? {}), seed: seed(), dest: undefined, poi: undefined, tag: undefined, title: undefined, text: undefined, startMin: undefined, weather: undefined }); }
export function chapter(i: number) { const c = STORY[i]; P.getState().set({ profile: c.profile, gender: c.gender, difficulty: c.difficulty }); propose({ seed: c.seed, profile: c.profile, gender: c.gender, difficulty: c.difficulty, origin: 'PSU', dest: c.dest, poi: c.poi, startMin: c.startMin, weather: c.weather, slack: c.slack, title: c.title, text: c.text, tag: `historia:${i}` }); }
export function daily(id: string, sd: number) { const c = CHALLENGES.find((q) => q.id === id)!; P.getState().set({ profile: c.profile, difficulty: c.difficulty }); propose({ seed: sd, profile: c.profile, difficulty: c.difficulty, origin: 'PSU', weather: c.weather, slack: c.slack, title: c.title, tag: `diario:${dayKey()}:${id}` }); }
export function launch() { const m = S.getState().mission; if (m && app.game) app.game.start(m); }
export function tutorial() { const p = P.getState(), m = generateMission(app.net, { seed: 77, gender: p.gender, profile: p.profile, difficulty: 'facil', origin: 'PSU', dest: 'nor3', weather: 'soleado', startMin: 540, title: 'Tutorial', text: 'Hoy solo vas a aprender a moverte por la ciudad' }); app.last = null; app.game?.start({ ...m, budget: 20000, card: 1200 }, null, true); }
export function resume() { const c = P.getState().checkpoint; if (!c || !app.game) return; const m = generateMission(app.net, c.req); app.last = c.req; S.setState({ mission: m }); app.game.start(m, c); }
export function retry(d?: DifficultyId) { const m = S.getState().mission; if (S.getState().result?.r && !app.last) { tutorial(); return; } if (!m) return go('jugar'); if (d && d !== m.difficulty) { P.getState().set({ difficulty: d }); propose({ ...(app.last ?? {}), difficulty: d, tag: undefined }); return; } app.game?.start(m); }
export function home() { S.setState({ result: null }); app.game?.backToMenu(); }
export const easier = (d: DifficultyId): DifficultyId | null => { const o = Object.keys(DIFFICULTIES) as DifficultyId[], i = o.indexOf(d); return i > 0 ? o[i - 1] : null; };
