import { DIFFICULTIES } from '../config/difficulty';
import type { Mission } from './generator';
export interface RunResult { won: boolean; cause: LoseCause | null; minutesLeft: number; money: number; card: number; energy: number; stress: number; incidents: number; incidentsWell: number; transfers: number; km: number; realSec: number }
export type LoseCause = 'tarde' | 'plata' | 'energia' | 'estres' | 'accidente' | 'abandono';
export interface Score { total: number; stars: 0 | 1 | 2 | 3; coins: number; xp: number; parts: { label: string; value: number }[] }
export function score(m: Mission, r: RunResult): Score {
  const d = DIFFICULTIES[m.difficulty]; const spare = Math.max(0, r.minutesLeft) / m.totalMin; const eff = Math.max(0, 1 - Math.max(0, r.transfers - m.transfers) * 0.35);
  const parts = r.won ? [
    { label: 'Tiempo de sobra', value: Math.round(Math.min(1, spare / 0.35) * 400) }, { label: 'Plata conservada', value: Math.round(Math.min(1, (r.money + r.card) / Math.max(1, m.budget + m.card)) * 150) },
    { label: 'Energía', value: Math.round(r.energy * 1.2) }, { label: 'Calma', value: Math.round((100 - r.stress) * 1.5) }, { label: 'Incidentes superados', value: Math.min(200, r.incidentsWell * 50) },
    { label: 'Transbordos eficientes', value: Math.round(eff * 120) }, { label: 'Distancia', value: Math.round(r.km * 8) }] : [{ label: 'Distancia', value: Math.round(r.km * 6) }, { label: 'Incidentes superados', value: r.incidentsWell * 15 }];
  const base = parts.reduce((a, p) => a + p.value, 0), total = Math.round(base * d.reward); const stars = !r.won ? 0 : base >= 1000 ? 3 : base >= 760 ? 2 : 1;
  return { total, stars, coins: Math.round((r.won ? 40 + stars * 30 : 8) * d.reward), xp: Math.round((r.won ? 100 : 25) * d.reward), parts };
}
export const LOSE_COPY: Record<LoseCause, { title: string; lines: string[] }> = {
  tarde: { title: 'Bogotá te ganó esta vez', lines: ['Llegaste tarde. Tu jefe ya te escribió.', 'Mañana salimos más temprano, ¿sí?', '«Ya voy llegando» dejó de funcionar.'] },
  plata: { title: 'Sin saldo y sin un peso', lines: ['Ni para el tinto alcanzó.', 'La tarjeta y tú, ambos en cero.'] },
  energia: { title: 'Se te fundió el motor', lines: ['Una empanada a tiempo lo habría evitado.', 'Las piernas presentaron la renuncia.'] },
  estres: { title: 'Te sacó la piedra', lines: ['Respira. Era solo un bus. O cinco.', 'Bogotá 1, tu paciencia 0.'] },
  accidente: { title: '¡Uy, quieto!', lines: ['Los carros también van tarde. Usa el puente.', 'El semáforo no era decoración.'] },
  abandono: { title: 'Hoy no fue', lines: ['Te devolviste para la casa. Se entiende.', 'Mañana salimos más temprano, ¿sí?'] },
};
