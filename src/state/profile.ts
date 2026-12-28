import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Quality } from '../config/game';
import type { DifficultyId } from '../config/difficulty';
import type { Gender, ProfileId } from '../config/profiles';
import { DEFAULT_LOOK, type Look } from '../render/characterKit';
import type { MissionRequest } from '../mission/generator';
import type { ItemId } from '../config/items';
export interface Settings { quality: Quality; auto: boolean; music: number; ambient: number; voice: number; sfx: number; sens: number; invert: boolean; subtitles: boolean; shake: boolean; lefty: boolean }
export interface RankRow { score: number; stars: number; difficulty: DifficultyId; profile: ProfileId; gender: Gender; dest: string; left: number; date: number }
/** Punto de control: se retoma en la última estación alcanzada. */
export interface Checkpoint { req: MissionRequest; station: string; elapsed: number; energy: number; stress: number; money: number; card: number; battery: number; inv: Partial<Record<ItemId, number>>; transfers: number; rides: number; incidents: number; well: number; km: number; umbrella: boolean; date: number }
export interface Stats { runs: number; wins: number; km: number; transfers: number; incidents: number; helped: number; recharges: number; perfect: number; coins: number; night: number }
interface P {
  gender: Gender; profile: ProfileId; difficulty: DifficultyId; coins: number; xp: number; looks: Record<ProfileId, Record<Gender, Look>>; owned: string[]; achievements: Record<string, number>; stats: Stats; ranking: RankRow[]; story: number[]; daily: Record<string, number>; settings: Settings; tutorial: boolean; checkpoint: Checkpoint | null; boosts: Partial<Record<ItemId, number>>; wonBy: Partial<Record<ProfileId, boolean>>;
  set: (p: Partial<P>) => void; setLook: (l: Look) => void; setSettings: (s: Partial<Settings>) => void; wipe: () => void;
}
const base = () => ({ gender: 'mujer' as Gender, profile: 'estudiante' as ProfileId, difficulty: 'normal' as DifficultyId, coins: 60, xp: 0, looks: structuredClone(DEFAULT_LOOK), owned: [] as string[], achievements: {}, stats: { runs: 0, wins: 0, km: 0, transfers: 0, incidents: 0, helped: 0, recharges: 0, perfect: 0, coins: 0, night: 0 }, ranking: [] as RankRow[], story: [] as number[], daily: {}, settings: { quality: guess(), auto: true, music: 0.55, ambient: 0.7, voice: 0.8, sfx: 0.8, sens: 1, invert: false, subtitles: true, shake: true, lefty: false }, tutorial: false, checkpoint: null, boosts: {}, wonBy: {} });
function guess(): Quality { if (typeof navigator === 'undefined') return 'alta'; const m = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 2; return m ? 'media' : 'alta'; }
export const useProfile = create<P>()(persist((set) => ({ ...base(), set: (p) => set(p), setLook: (l) => set((s) => ({ looks: { ...s.looks, [s.profile]: { ...s.looks[s.profile], [l.gender]: l } } })), setSettings: (k) => set((s) => ({ settings: { ...s.settings, ...k } })), wipe: () => set(base()) }), { name: 'transmi-surfers', version: 1 }));
/** Nivel: cada uno pide un poco más de experiencia. */
export const levelOf = (xp: number) => { let l = 1, n = 150; while (xp >= n) { xp -= n; l++; n = Math.round(n * 1.22); } return { level: l, into: xp, need: n }; };
