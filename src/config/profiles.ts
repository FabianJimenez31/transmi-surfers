export type ProfileId = 'estudiante' | 'trabajador' | 'joven' | 'mayor';
export type Gender = 'hombre' | 'mujer';
export interface MissionTheme { poi: PoiType[]; title: string; text: string }
export type PoiType = 'universidad' | 'hospital' | 'mall' | 'oficinas' | 'estadio' | 'restaurante' | 'museo' | 'casa' | 'concierto' | 'aeropuerto' | 'parque';
export interface Profile {
  id: ProfileId; name: string; blurb: string; perks: string[];
  speed: number; run: number; energyDrain: number; stressGain: number; budget: number; card: number; jump: number;
  /** Adulto mayor: el celular marca el vagón correcto y las alertas aunque falle el GPS. */
  routeSense: boolean; anim: '' | '_young' | '_old'; slackBonus: number; themes: MissionTheme[];
}
export const PROFILES: Record<ProfileId, Profile> = {
  estudiante: {
    id: 'estudiante', name: 'Estudiante', blurb: 'Corre por la nota y por el bus.', perks: ['Alta agilidad', 'Buena resistencia', 'Presupuesto apretado'],
    speed: 1.06, run: 1.05, energyDrain: 0.85, stressGain: 1, budget: 11000, card: 3200, jump: 1.08, routeSense: false, anim: '', slackBonus: 1,
    themes: [
      { poi: ['universidad'], title: 'Parcial de cálculo', text: 'Tienes un parcial que vale el 40 %' },
      { poi: ['universidad', 'museo'], title: 'Exposición en grupo', text: 'Tu grupo te espera y tú tienes la USB con las diapositivas' },
      { poi: ['universidad'], title: 'Matrícula', text: 'Hoy cierran matrículas y la ventanilla no perdona' },
    ],
  },
  trabajador: {
    id: 'trabajador', name: 'Trabajador', blurb: 'El jefe ya está en línea.', perks: ['Mayor presupuesto', 'Horarios estrictos', 'Paciencia limitada'],
    speed: 1, run: 1, energyDrain: 1, stressGain: 1.1, budget: 32000, card: 6400, jump: 1, routeSense: false, anim: '', slackBonus: 0.95,
    themes: [
      { poi: ['oficinas'], title: 'Entrevista de trabajo', text: 'Tienes una entrevista de trabajo' },
      { poi: ['oficinas', 'restaurante'], title: 'Reunión con el cliente', text: 'El cliente viajó desde Medellín solo para verte' },
      { poi: ['aeropuerto', 'oficinas'], title: 'Vuelo de negocios', text: 'Llevas el contrato firmado y lo necesitan ya' },
    ],
  },
  joven: {
    id: 'joven', name: 'Joven', blurb: 'La boleta decía puntual.', perks: ['Más velocidad', 'Más resistencia física', 'Se distrae fácil'],
    speed: 1.1, run: 1.12, energyDrain: 0.75, stressGain: 1.05, budget: 18000, card: 3200, jump: 1.12, routeSense: false, anim: '_young', slackBonus: 0.97,
    themes: [
      { poi: ['concierto'], title: 'Rock al barrio', text: 'Tu banda favorita abre el festival' },
      { poi: ['estadio'], title: 'El clásico', text: 'Es el clásico y tú tienes las boletas de todos' },
      { poi: ['parque', 'mall'], title: 'Parche con los amigos', text: 'Todo el parche ya llegó, menos tú' },
    ],
  },
  mayor: {
    id: 'mayor', name: 'Adulto mayor', blurb: 'Conoce la ciudad de memoria.', perks: ['Experiencia para hallar rutas', 'Pasajeros le ceden el puesto', 'Menor velocidad'],
    speed: 0.88, run: 0.82, energyDrain: 1.15, stressGain: 0.7, budget: 20000, card: 6400, jump: 0.85, routeSense: true, anim: '_old', slackBonus: 1.12,
    themes: [
      { poi: ['hospital'], title: 'Cita médica', text: 'Tres meses esperando esta cita con el especialista' },
      { poi: ['casa', 'restaurante'], title: 'Cumpleaños de la nieta', text: 'La nieta cumple años y el ponqué lo llevas tú' },
      { poi: ['oficinas', 'mall'], title: 'Diligencia en el banco', text: 'El banco cierra temprano y la fila es larga' },
    ],
  },
};
export const PROFILE_ORDER: ProfileId[] = ['estudiante', 'trabajador', 'joven', 'mayor'];
export const POI_INFO: Record<PoiType, { model: string; label: string; w: number }> = {
  universidad: { model: 'poi_universidad', label: 'la universidad', w: 24 }, hospital: { model: 'poi_hospital', label: 'el hospital', w: 22 },
  mall: { model: 'poi_mall', label: 'el centro comercial', w: 28 }, oficinas: { model: 'poi_oficinas', label: 'la Torre Andina', w: 18 },
  estadio: { model: 'poi_estadio', label: 'el estadio', w: 38 }, restaurante: { model: 'poi_restaurante', label: 'el restaurante El Ajiaco', w: 12 },
  museo: { model: 'poi_museo', label: 'el museo', w: 20 }, casa: { model: 'poi_casa', label: 'la casa de la familia', w: 10 },
  concierto: { model: 'poi_concierto', label: 'el concierto', w: 22 }, aeropuerto: { model: 'poi_aeropuerto', label: 'el aeropuerto', w: 34 },
  parque: { model: 'playground', label: 'el parque', w: 22 },
};
