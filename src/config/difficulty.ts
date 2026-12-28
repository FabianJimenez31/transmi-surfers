export type DifficultyId = 'facil' | 'normal' | 'dificil' | 'experto' | 'pesadilla';
export interface Difficulty {
  id: DifficultyId; name: string; tagline: string; day: string; hours: [number, number];
  slack: number;          // multiplicador sobre el tiempo estimado
  bufferMin: number;      // minutos virtuales extra
  crowd: number;          // 0..1 ocupación media
  congestion: number;     // 0..1 reduce la velocidad de crucero
  headway: number;        // s reales entre buses del mismo servicio
  dwell: number;          // multiplicador del tiempo de parada
  eventEvery: [number, number]; // s reales entre eventos
  maxHard: number;        // eventos graves por partida
  budget: number; fare: number; rain: number; stress: number; energy: number; reward: number;
  hurt: number;           // multiplicador de daño de eventos
}
export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  facil: { id: 'facil', name: 'Fácil', tagline: 'Domingo por la mañana', day: 'domingo', hours: [8, 10], slack: 1.75, bufferMin: 10, crowd: 0.25, congestion: 0, headway: 38, dwell: 1.2, eventEvery: [65, 95], maxHard: 0, budget: 1.3, fare: 1, rain: 0.1, stress: 0.6, energy: 0.7, reward: 1, hurt: 0.6 },
  normal: { id: 'normal', name: 'Normal', tagline: 'Un día cualquiera', day: 'martes', hours: [9, 15], slack: 1.5, bufferMin: 8, crowd: 0.45, congestion: 0.08, headway: 40, dwell: 1, eventEvery: [46, 70], maxHard: 1, budget: 1, fare: 1, rain: 0.25, stress: 0.85, energy: 0.9, reward: 1.4, hurt: 0.85 },
  dificil: { id: 'dificil', name: 'Difícil', tagline: 'Hora pico', day: 'jueves', hours: [6.5, 7.5], slack: 1.36, bufferMin: 6, crowd: 0.72, congestion: 0.16, headway: 44, dwell: 0.92, eventEvery: [34, 54], maxHard: 2, budget: 0.85, fare: 1, rain: 0.35, stress: 1.1, energy: 1.05, reward: 2, hurt: 1 },
  experto: { id: 'experto', name: 'Experto', tagline: 'Viernes, hora pico y lluvia', day: 'viernes', hours: [17, 18.5], slack: 1.16, bufferMin: 5, crowd: 0.86, congestion: 0.22, headway: 50, dwell: 0.84, eventEvery: [27, 44], maxHard: 2, budget: 0.72, fare: 1.1, rain: 1, stress: 1.3, energy: 1.15, reward: 3, hurt: 1.15 },
  pesadilla: { id: 'pesadilla', name: 'Pesadilla', tagline: 'Bogotá en modo caos', day: 'viernes de quincena', hours: [17, 18], slack: 1.12, bufferMin: 4, crowd: 0.95, congestion: 0.28, headway: 56, dwell: 0.76, eventEvery: [20, 34], maxHard: 3, budget: 0.6, fare: 1.25, rain: 1, stress: 1.55, energy: 1.3, reward: 4.5, hurt: 1.3 },
};
export const DIFFICULTY_ORDER: DifficultyId[] = ['facil', 'normal', 'dificil', 'experto', 'pesadilla'];
