import { create } from 'zustand';
import type { Mission } from '../mission/generator';
import type { RunResult, Score } from '../mission/scoring';
import type { Plan } from '../transport/planner';
import type { ItemId } from '../config/items';
export type Screen = 'carga' | 'inicio' | 'jugar' | 'historia' | 'personajes' | 'diario' | 'estilo' | 'logros' | 'ranking' | 'ajustes' | 'tutorial' | 'mision' | 'juego' | 'resultado' | 'error';
export type Panel = null | 'pausa' | 'celular' | 'mapa' | 'recarga' | 'tienda' | 'historial';
export interface Hud {
  now: number; left: number; limit: number; km: number; energy: number; stress: number; money: number; card: number; battery: number; fare: number; station: string; next: string; route: { code: string; color: string; name: string } | null; stopsLeft: number; objective: string; hint: string; targetDist: number; weather: string; paid: boolean; inBus: boolean; run: boolean; buffs: { id: ItemId; t: number }[]; inv: { id: ItemId; n: number }[]; transfers: number; load: number; urgent: boolean; x: number; z: number; yaw: number; tx: number; tz: number; hold: boolean; speed: number;
}
export interface Prompt { key: 'E' | 'F'; label: string; progress?: number }
export interface Bubble { id: number; x: number; y: number; z: number; text: string; t: number; sx: number; sy: number; on: boolean }
export interface Toast { id: number; text: string; tone: 'info' | 'good' | 'bad' }
export interface Card { id: string; title: string; text: string; tone: 'aviso' | 'grave' | 'bueno'; options: { label: string; note?: string; disabled?: boolean }[]; t: number; total: number }
export interface Trip { at: number; what: string; amount: number }
export interface Arrival { key: string; code: string; color: string; to: string; min: number; load: number; bay: string; express: boolean }
export interface PhoneInfo { station: string; arrivals: Arrival[]; plans: Plan[]; chosen: number; alerts: { text: string; bad: boolean }[]; stops: { name: string; here: boolean; mine: boolean }[] }
export const emptyHud = (): Hud => ({ now: 0, left: 0, limit: 0, km: 0, energy: 100, stress: 0, money: 0, card: 0, battery: 100, fare: 0, station: '', next: '', route: null, stopsLeft: 0, objective: '', hint: '', targetDist: 0, weather: '', paid: false, inBus: false, run: false, buffs: [], inv: [], transfers: 0, load: 0, urgent: false, x: 0, z: 0, yaw: 0, tx: 0, tz: 0, hold: false, speed: 0 });
interface S {
  screen: Screen; panel: Panel; progress: number; progressLabel: string; hud: Hud; prompts: Prompt[]; toasts: Toast[]; bubbles: Bubble[]; card: Card | null; subtitle: string; mission: Mission | null; result: { r: RunResult; s: Score; unlocked: string[]; line: string; title: string } | null; phone: PhoneInfo | null; shop: { kind: string; name: string; items: ItemId[]; factor: number } | null; trips: Trip[]; tutorial: { i: number; text: string; done: boolean } | null; flash: string; error: string; touch: boolean; origin: string; fps: number;
  set: (p: Partial<S>) => void; toast: (text: string, tone?: Toast['tone']) => void;
}
let id = 1;
export const useSession = create<S>()((set) => ({ screen: 'carga', panel: null, progress: 0, progressLabel: '', hud: emptyHud(), prompts: [], toasts: [], bubbles: [], card: null, subtitle: '', mission: null, result: null, phone: null, shop: null, trips: [], tutorial: null, flash: '', error: '', touch: false, origin: 'PSU', fps: 60, set: (p) => set(p), toast: (text, tone = 'info') => { const k = id++; set((s) => ({ toasts: [...s.toasts.slice(-2), { id: k, text, tone }] })); setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== k) })), 3600); } }));
