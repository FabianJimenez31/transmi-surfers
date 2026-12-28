import { ACHIEVEMENTS, CHALLENGES, STORY, dayKey } from '../config/content';
import { PROFILES } from '../config/profiles';
import type { Mission } from '../mission/generator';
import type { RunResult, Score } from '../mission/scoring';
import { levelOf, useProfile } from '../state/profile';
interface Extra { hour: number; helped: number; recharges: number; hits: number; tutorial: boolean; dest: string }
/** Aplica el resultado al perfil guardado y devuelve lo que se desbloqueó, listo para mostrar. */
export function reward(m: Mission, r: RunResult, s: Score, x: Extra): string[] {
  const p = useProfile.getState(), out: string[] = [], st = { ...p.stats }, ach = { ...p.achievements }, now = Date.now(); let coins = s.coins; const lvl = levelOf(p.xp).level;
  st.km += r.km; st.transfers += r.transfers; st.incidents += r.incidentsWell; st.helped += x.helped; st.recharges += x.recharges; if (r.won) { st.wins++; if (s.stars === 3) st.perfect++; if (x.hour >= 18) st.night++; }
  const wonBy = { ...p.wonBy }; if (r.won && !x.tutorial) wonBy[m.profile] = true; let story = p.story; const daily = { ...p.daily };
  const [kind, a, b] = (m.tag ?? '').split(':'); if (r.won && kind === 'historia') { const i = +a, prev = story[i] ?? 0; story = [...story]; while (story.length < i) story.push(0); story[i] = Math.max(prev, s.stars); if (!prev) { coins += STORY[i].reward; out.push(`Capítulo ${i + 1} completado: +${STORY[i].reward} monedas`); } }
  if (r.won && kind === 'diario' && a === dayKey()) { const c = CHALLENGES.find((q) => q.id === b); if (c && !daily[`${a}:${b}`]) { if (c.ok({ stress: r.stress, energy: r.energy, money: r.money, hits: x.hits, well: r.incidentsWell, left: r.minutesLeft, stars: s.stars })) { daily[`${a}:${b}`] = s.stars; coins += c.reward; out.push(`Desafío «${c.title}»: +${c.reward} monedas`); } else out.push(`Llegaste, pero el desafío pedía: ${c.rule.toLowerCase()}`); } }
  const hard = m.difficulty === 'dificil' || m.difficulty === 'experto' || m.difficulty === 'pesadilla', w = r.won && !x.tutorial; const ok: Record<string, boolean> = { primera: w, tres: w && s.stars === 3, rasguno: w && hard && x.hits === 0, filo: w && r.minutesLeft < 2, zen: w && r.stress < 15, transbordo: st.transfers >= 10, vecino: st.helped >= 3, recursivo: st.incidents >= 25, kilometros: st.km >= 100, nocturno: w && x.hour >= 18, lluvia: w && m.weather === 'lluvia', perfiles: Object.keys(PROFILES).every((k) => wonBy[k as keyof typeof wonBy]), dificil: w && m.difficulty === 'dificil', pesadilla: w && m.difficulty === 'pesadilla', historia: STORY.every((_, i) => (story[i] ?? 0) > 0), tutorial: r.won && x.tutorial };
  for (const q of ACHIEVEMENTS) if (ok[q.id] && !ach[q.id]) { ach[q.id] = now; coins += q.coins; out.push(`Logro «${q.name}»: +${q.coins} monedas`); }
  const xp = p.xp + (x.tutorial ? 0 : s.xp), l2 = levelOf(xp).level; if (l2 > lvl) { coins += 25 * (l2 - lvl); out.push(`Subiste a nivel ${l2}: hay ropa nueva en Personalización`); }
  const ranking = r.won && !x.tutorial ? [...p.ranking, { score: s.total, stars: s.stars, difficulty: m.difficulty, profile: m.profile, gender: m.gender, dest: x.dest, left: r.minutesLeft, date: now }].sort((q, k) => k.score - q.score).slice(0, 20) : p.ranking;
  st.coins += coins; p.set({ coins: p.coins + coins, xp, stats: st, achievements: ach, wonBy, story, daily, ranking, tutorial: p.tutorial || (x.tutorial && r.won) }); return out;
}
