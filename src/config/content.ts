import type { DifficultyId } from './difficulty';
import type { Gender, PoiType, ProfileId } from './profiles';
import type { ItemId } from './items';
import type { Weather } from '../mission/generator';
/** Capítulos del modo historia. Todos salen del Portal Suba, el escenario completo. */
export interface Chapter { title: string; who: string; text: string; profile: ProfileId; gender: Gender; difficulty: DifficultyId; dest?: string; poi: PoiType; startMin: number; weather: Weather; slack?: number; seed: number; reward: number }
export const STORY: Chapter[] = [
  { title: 'El primer parcial', who: 'Valentina', text: 'Domingo de parcial extraordinario. El profesor cierra la puerta con seguro', profile: 'estudiante', gender: 'mujer', difficulty: 'facil', poi: 'universidad', startMin: 8 * 60 + 10, weather: 'soleado', seed: 1101, reward: 40 },
  { title: 'La hoja de vida', who: 'Andrés', text: 'Tres meses buscando trabajo y hoy sí te llamaron', profile: 'trabajador', gender: 'hombre', difficulty: 'normal', poi: 'oficinas', startMin: 9 * 60, weather: 'nublado', seed: 1202, reward: 50 },
  { title: 'Abren puertas a las cinco', who: 'Majo', text: 'Tu banda favorita abre el festival y tú guardas las boletas', profile: 'joven', gender: 'mujer', difficulty: 'normal', poi: 'concierto', startMin: 15 * 60 + 40, weather: 'nublado', seed: 1303, reward: 60 },
  { title: 'El ponqué no se cae', who: 'Don Hernando', text: 'La nieta cumple siete años y el ponqué viaja contigo', profile: 'mayor', gender: 'hombre', difficulty: 'normal', poi: 'casa', startMin: 13 * 60, weather: 'soleado', seed: 1404, reward: 70 },
  { title: 'Hora pico', who: 'Andrés', text: 'Primer día de trabajo. El jefe llega antes que el sol', profile: 'trabajador', gender: 'hombre', difficulty: 'dificil', poi: 'oficinas', startMin: 6 * 60 + 40, weather: 'nublado', seed: 1505, reward: 90 },
  { title: 'Tres meses de espera', who: 'Doña Carmen', text: 'La cita con el especialista que pediste en septiembre', profile: 'mayor', gender: 'mujer', difficulty: 'dificil', poi: 'hospital', startMin: 7 * 60, weather: 'lluvia', seed: 1606, reward: 100 },
  { title: 'Viernes de diluvio', who: 'Valentina', text: 'Entrega final del semestre. El archivo pesa 4 gigas y tú también', profile: 'estudiante', gender: 'mujer', difficulty: 'experto', poi: 'universidad', startMin: 17 * 60 + 5, weather: 'lluvia', seed: 1707, reward: 130 },
  { title: 'Bogotá en modo caos', who: 'Todos', text: 'Quincena, viernes, aguacero y clásico. Nadie ha llegado a tiempo jamás', profile: 'joven', gender: 'hombre', difficulty: 'pesadilla', poi: 'estadio', startMin: 17 * 60 + 15, weather: 'lluvia', seed: 1808, reward: 200 },
];
/** Tres desafíos por fecha, los mismos para todo el que juegue ese día en este equipo. */
export interface Challenge { id: string; title: string; rule: string; profile: ProfileId; difficulty: DifficultyId; weather?: Weather; slack?: number; reward: number; ok: (r: { stress: number; energy: number; money: number; hits: number; well: number; left: number; stars: number }) => boolean }
export const CHALLENGES: Challenge[] = [
  { id: 'zen', title: 'Mente fría', rule: 'Llega con menos de 40 de estrés', profile: 'trabajador', difficulty: 'normal', reward: 60, ok: (r) => r.stress < 40 },
  { id: 'intacto', title: 'Sin un rasguño', rule: 'Llega sin que te golpee ningún vehículo', profile: 'joven', difficulty: 'normal', reward: 55, ok: (r) => r.hits === 0 },
  { id: 'ahorro', title: 'El tacaño', rule: 'Termina con más de $8.000 en efectivo', profile: 'mayor', difficulty: 'normal', reward: 65, ok: (r) => r.money > 8000 },
  { id: 'remojo', title: 'Pasado por agua', rule: 'Llega bajo la lluvia con más de 50 de energía', profile: 'estudiante', difficulty: 'normal', weather: 'lluvia', reward: 70, ok: (r) => r.energy > 50 },
  { id: 'recursivo', title: 'Recursivo', rule: 'Resuelve bien 3 imprevistos en una partida', profile: 'trabajador', difficulty: 'dificil', reward: 90, ok: (r) => r.well >= 3 },
  { id: 'puntual', title: 'Puntualidad inglesa', rule: 'Llega con 10 minutos de sobra', profile: 'joven', difficulty: 'dificil', reward: 90, ok: (r) => r.left >= 10 },
  { id: 'estrella', title: 'Tres estrellas', rule: 'Consigue las tres estrellas', profile: 'estudiante', difficulty: 'normal', reward: 80, ok: (r) => r.stars === 3 },
  { id: 'valiente', title: 'Viernes por la tarde', rule: 'Gana en dificultad Experto', profile: 'mayor', difficulty: 'experto', reward: 140, ok: () => true },
];
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dailyOf(key: string): { c: Challenge; seed: number }[] { let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; const l = [...CHALLENGES], o: { c: Challenge; seed: number }[] = []; for (let i = 0; i < 3; i++) { h = (h * 1103515245 + 12345) >>> 0; o.push({ c: l.splice((h >>> 8) % l.length, 1)[0], seed: 3000 + (h % 90000) }); } return o; }
export interface Achievement { id: string; name: string; text: string; coins: number }
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'primera', name: 'Llegué, jefe', text: 'Llega a tu primera cita', coins: 30 }, { id: 'tres', name: 'Bogotano de cepa', text: 'Gana con tres estrellas', coins: 40 }, { id: 'rasguno', name: 'Ni un rasguño', text: 'Gana sin golpes de vehículos en Difícil o más', coins: 40 },
  { id: 'filo', name: 'Al filo', text: 'Llega con menos de 2 minutos de sobra', coins: 50 }, { id: 'zen', name: 'Paciencia de monje', text: 'Gana con menos de 15 de estrés', coins: 50 }, { id: 'transbordo', name: 'Maestro del transbordo', text: 'Haz 10 transbordos en total', coins: 40 },
  { id: 'vecino', name: 'Buen vecino', text: 'Cede la silla 3 veces', coins: 40 }, { id: 'recursivo', name: 'Siempre hay plan B', text: 'Resuelve bien 25 imprevistos', coins: 60 }, { id: 'kilometros', name: 'Cien kilómetros', text: 'Recorre 100 km virtuales', coins: 60 },
  { id: 'nocturno', name: 'Último bus', text: 'Llega a una cita después de las 6 p. m.', coins: 30 }, { id: 'lluvia', name: 'Pasado por agua', text: 'Gana una partida con lluvia', coins: 30 }, { id: 'perfiles', name: 'Toda la familia', text: 'Gana con los cuatro perfiles', coins: 80 },
  { id: 'dificil', name: 'Sobreviví a la hora pico', text: 'Gana en Difícil', coins: 60 }, { id: 'pesadilla', name: 'Modo caos superado', text: 'Gana en Pesadilla', coins: 150 }, { id: 'historia', name: 'Fin de la ruta', text: 'Completa los ocho capítulos', coins: 200 }, { id: 'tutorial', name: 'Ya sé montar en bus', text: 'Termina el tutorial', coins: 25 },
];
/** Prendas y accesorios. Precio 0 o nivel 1: disponibles desde el inicio. */
export interface Cosmetic { id: string; name: string; slot: 'hair' | 'top' | 'bottom' | 'shoes' | 'acc'; price: number; level: number }
export const COSMETICS: Cosmetic[] = [
  { id: 'hair_quiff', name: 'Copete', slot: 'hair', price: 0, level: 1 }, { id: 'hair_curly', name: 'Crespo', slot: 'hair', price: 0, level: 1 }, { id: 'hair_ponytail', name: 'Cola', slot: 'hair', price: 0, level: 1 }, { id: 'hair_long', name: 'Largo', slot: 'hair', price: 0, level: 1 }, { id: 'hair_afro', name: 'Afro', slot: 'hair', price: 40, level: 1 }, { id: 'hair_bun', name: 'Moña', slot: 'hair', price: 40, level: 1 }, { id: 'hair_old', name: 'Clásico', slot: 'hair', price: 40, level: 1 },
  { id: 'top_hoodie', name: 'Saco con capota', slot: 'top', price: 0, level: 1 }, { id: 'top_tee', name: 'Camiseta', slot: 'top', price: 0, level: 1 }, { id: 'top_sweater', name: 'Saco de lana', slot: 'top', price: 0, level: 1 }, { id: 'top_jacket', name: 'Chaqueta', slot: 'top', price: 80, level: 2 }, { id: 'top_blazer', name: 'Blazer', slot: 'top', price: 120, level: 3 }, { id: 'top_ruana', name: 'Ruana', slot: 'top', price: 180, level: 4 },
  { id: 'bot_jeans', name: 'Jean', slot: 'bottom', price: 0, level: 1 }, { id: 'bot_formal', name: 'Pantalón formal', slot: 'bottom', price: 0, level: 1 }, { id: 'bot_shorts', name: 'Bermuda', slot: 'bottom', price: 60, level: 2 }, { id: 'bot_skirt', name: 'Falda', slot: 'bottom', price: 60, level: 2 },
  { id: 'shoe_sneaker', name: 'Tenis', slot: 'shoes', price: 0, level: 1 }, { id: 'shoe_formal', name: 'Zapatos', slot: 'shoes', price: 0, level: 1 },
  { id: 'acc_backpack', name: 'Morral', slot: 'acc', price: 0, level: 1 }, { id: 'acc_messenger', name: 'Bolso', slot: 'acc', price: 0, level: 1 }, { id: 'acc_glasses', name: 'Gafas', slot: 'acc', price: 50, level: 1 }, { id: 'acc_headphones', name: 'Audífonos', slot: 'acc', price: 70, level: 2 }, { id: 'acc_cap', name: 'Gorra', slot: 'acc', price: 60, level: 2 }, { id: 'acc_beanie', name: 'Gorro', slot: 'acc', price: 60, level: 2 }, { id: 'acc_scarf', name: 'Bufanda', slot: 'acc', price: 90, level: 3 }, { id: 'acc_vueltiao', name: 'Sombrero vueltiao', slot: 'acc', price: 220, level: 5 },
];
/** Ayudas que se compran con monedas y entran en la siguiente partida. */
export const BOOSTS: { id: ItemId; price: number }[] = [{ id: 'tinto', price: 15 }, { id: 'empanada', price: 20 }, { id: 'sombrilla', price: 30 }, { id: 'bateria', price: 25 }, { id: 'audifonos', price: 40 }, { id: 'tenis', price: 45 }, { id: 'tarjeta', price: 60 }, { id: 'gps', price: 70 }];
export const SWATCH = { piel: ['#f0c8a0', '#e6ae84', '#d99a6c', '#c98a5e', '#a86b43', '#8a5534', '#5f3a24'], pelo: ['#1c1412', '#2b1a12', '#4a2412', '#8a4a22', '#c98a3e', '#dcdcdc', '#d7263d', '#5a3da0', '#18a5a0'], ropa: ['#f2b01e', '#d7263d', '#ff7a2f', '#e8344e', '#8a2b4f', '#5a3da0', '#25345c', '#2f4f8f', '#18a5a0', '#2f6b4f', '#f2f2f2', '#22242c'] };
