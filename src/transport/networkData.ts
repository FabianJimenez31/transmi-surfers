/**
 * Red FICTICIA inspirada en Bogotá. Los portales usan los nombres pedidos en el diseño;
 * estaciones, servicios, longitudes y paradas son inventados y no describen el sistema real.
 * Coordenadas en metros de mundo: +X oriente, +Z sur.
 */
export type ZoneStyle = 'residencial' | 'popular' | 'comercial' | 'empresarial' | 'centro' | 'parque';
export interface NodeDef { id: string; x: number; z: number; portal?: string; ready?: boolean }
export interface StationDef { id: string; name: string; s: number; zone: ZoneStyle }
export interface EdgeDef { id: string; name: string; from: string; to: string; via?: [number, number][]; color: string; stations: StationDef[]; zone: ZoneStyle }

export const NODES: NodeDef[] = [
  { id: 'PSU', x: -1120, z: -420, portal: 'Portal Suba', ready: true },
  { id: 'PNO', x: 0, z: -1300, portal: 'Portal Norte' },
  { id: 'P80', x: -1250, z: 0, portal: 'Portal 80' },
  { id: 'PDO', x: -1200, z: 820, portal: 'Portal El Dorado' },
  { id: 'PAM', x: -1250, z: 1240, portal: 'Portal Américas' },
  { id: 'PSR', x: -1000, z: 1960, portal: 'Portal Sur' },
  { id: 'PTU', x: -430, z: 2260, portal: 'Portal Tunal' },
  { id: 'PUS', x: 180, z: 2640, portal: 'Portal Usme' },
  { id: 'P20', x: 280, z: 1960, portal: 'Portal 20 de Julio' },
  { id: 'K', x: -260, z: 0 }, { id: 'H', x: 0, z: 0 }, { id: 'C', x: 0, z: 820 }, { id: 'S', x: 0, z: 1240 }, { id: 'T', x: 0, z: 1700 }, { id: 'R', x: -560, z: 1240 },
];
const st = (id: string, name: string, s: number, zone: ZoneStyle): StationDef => ({ id, name, s, zone });
export const EDGES: EdgeDef[] = [
  { id: 'SUB', name: 'Troncal Suba', from: 'PSU', to: 'K', via: [[-480, -420]], color: '#f2a93b', zone: 'residencial', stations: [
    st('sub1', 'Humedal La Garza', 330, 'parque'), st('sub2', 'La Colina', 540, 'residencial'), st('sub3', 'Calle del Tinto', 760, 'comercial'), st('sub4', 'Las Ferias Viejas', 950, 'popular')] },
  { id: 'OCH', name: 'Troncal 80', from: 'P80', to: 'K', color: '#8e5bd0', zone: 'popular', stations: [
    st('och1', 'Quirigua Alto', 330, 'popular'), st('och2', 'Los Talleres', 560, 'popular'), st('och3', 'Avenida Trébol', 790, 'residencial')] },
  { id: 'KH', name: 'Enlace 80', from: 'K', to: 'H', color: '#18a5a0', zone: 'comercial', stations: [st('kh1', 'El Polo Chico', 130, 'comercial')] },
  { id: 'NOR', name: 'Autopista Norte', from: 'PNO', to: 'H', color: '#1f8a5b', zone: 'empresarial', stations: [
    st('nor1', 'Los Eucaliptos', 330, 'parque'), st('nor2', 'Calle de los Mangos', 560, 'residencial'), st('nor3', 'Puente Largote', 790, 'empresarial'), st('nor4', 'Zona Fría', 1020, 'empresarial'), st('nor5', 'Chicó Reservado', 1185, 'empresarial')] },
  { id: 'CAR', name: 'Avenida Caracas', from: 'H', to: 'C', color: '#d81f33', zone: 'comercial', stations: [
    st('car1', 'Plaza Héroes', 130, 'comercial'), st('car2', 'Siete de Agosto', 330, 'popular'), st('car3', 'Chapinero Alegre', 530, 'comercial'), st('car4', 'Centro Internacional', 700, 'empresarial')] },
  { id: 'DOR', name: 'Avenida El Dorado', from: 'PDO', to: 'C', color: '#3b6fd6', zone: 'empresarial', stations: [
    st('dor1', 'Pista Vieja', 330, 'empresarial'), st('dor2', 'Salitre Verde', 560, 'parque'), st('dor3', 'Ciudad U', 790, 'residencial'), st('dor4', 'Plaza de la Hoja Seca', 1020, 'comercial')] },
  { id: 'CS', name: 'Avenida Caracas Sur', from: 'C', to: 'S', color: '#d81f33', zone: 'centro', stations: [st('cs1', 'La Candelaria Vieja', 210, 'centro')] },
  { id: 'AMW', name: 'Avenida Américas', from: 'PAM', to: 'R', color: '#e86a2a', zone: 'popular', stations: [st('amw1', 'Patio Bonito', 330, 'popular'), st('amw2', 'Mundo Mercado', 555, 'comercial')] },
  { id: 'AME', name: 'Avenida Américas', from: 'R', to: 'S', color: '#e86a2a', zone: 'comercial', stations: [st('ame1', 'Puente Aranda Chico', 180, 'popular'), st('ame2', 'San Victorino Nuevo', 420, 'centro')] },
  { id: 'SUR', name: 'Autopista Sur', from: 'PSR', to: 'R', color: '#6b8f2a', zone: 'popular', stations: [st('sur1', 'Bosa Linda', 330, 'popular'), st('sur2', 'La Despensa', 600, 'residencial')] },
  { id: 'ST', name: 'Avenida Caracas Sur', from: 'S', to: 'T', color: '#d81f33', zone: 'popular', stations: [st('st1', 'Restrepo del Cuero', 230, 'popular')] },
  { id: 'TUN', name: 'Ramal Tunal', from: 'PTU', to: 'T', color: '#2aa3c9', zone: 'popular', stations: [st('tun1', 'Parque del Sur', 330, 'parque'), st('tun2', 'Biblioteca Mayor', 530, 'residencial')] },
  { id: 'USM', name: 'Ramal Usme', from: 'PUS', to: 'T', color: '#a0522d', zone: 'popular', stations: [st('usm1', 'Mirador del Páramo', 330, 'popular'), st('usm2', 'Las Canteras', 560, 'popular'), st('usm3', 'Molinos de Viento', 780, 'residencial')] },
  { id: 'VJU', name: 'Carrera Décima', from: 'P20', to: 'C', via: [[280, 820]], color: '#c2417f', zone: 'popular', stations: [
    st('vju1', 'Divino Portal', 330, 'popular'), st('vju2', 'La Victoria', 560, 'popular'), st('vju3', 'San Cristóbal Chico', 790, 'residencial'), st('vju4', 'Las Cruces', 1000, 'centro'), st('vju5', 'Bicentenario Doble', 1290, 'centro')] },
];
export interface ServiceDef { id: string; code: string; name: string; kind: 'corriente' | 'expreso'; color: string; bi: boolean; bay: number; /** multiplica el intervalo entre buses */ every: number; route: string[]; ends: [string, string]; stops: string[] | 'all' }
/** route = nodos que recorre; stops = estaciones donde para (los portales siempre). */
export const SERVICES: ServiceDef[] = [
  { id: 'S1', code: 'S1', name: 'Corriente Suba – Tunal', kind: 'corriente', color: '#f2a93b', bi: true, bay: 0, every: 1, ends: ['PSU', 'PTU'], route: ['PSU', 'K', 'H', 'C', 'S', 'T', 'PTU'], stops: 'all' },
  { id: 'S9', code: 'S9', name: 'Expreso Suba – 20 de Julio', kind: 'expreso', color: '#d81f33', bi: true, bay: 1, every: 1, ends: ['PSU', 'P20'], route: ['PSU', 'K', 'H', 'C', 'P20'], stops: ['sub3', 'kh1', 'car2', 'car4', 'vju5', 'vju3', 'vju1'] },
  { id: 'N2', code: 'N2', name: 'Corriente Norte – Usme', kind: 'corriente', color: '#1f8a5b', bi: true, bay: 1, every: 2, ends: ['PNO', 'PUS'], route: ['PNO', 'H', 'C', 'S', 'T', 'PUS'], stops: 'all' },
  { id: 'N7', code: 'N7', name: 'Expreso Norte – Sur', kind: 'expreso', color: '#2d6bd6', bi: true, bay: 0, every: 2.4, ends: ['PNO', 'PSR'], route: ['PNO', 'H', 'C', 'S', 'R', 'PSR'], stops: ['nor3', 'nor5', 'car1', 'car3', 'ame2', 'sur2'] },
  { id: 'D3', code: 'D3', name: 'Corriente 80 – Norte', kind: 'corriente', color: '#8e5bd0', bi: false, bay: 1, every: 2, ends: ['P80', 'PNO'], route: ['P80', 'K', 'H', 'PNO'], stops: 'all' },
  { id: 'K4', code: 'K4', name: 'Corriente El Dorado – 20 de Julio', kind: 'corriente', color: '#18a5a0', bi: false, bay: 0, every: 2.2, ends: ['PDO', 'P20'], route: ['PDO', 'C', 'P20'], stops: 'all' },
  { id: 'A5', code: 'A5', name: 'Semiexpreso Américas – Suba', kind: 'expreso', color: '#e86a2a', bi: true, bay: 1, every: 2.4, ends: ['PAM', 'PSU'], route: ['PAM', 'R', 'S', 'C', 'H', 'K', 'PSU'], stops: ['amw1', 'amw2', 'ame1', 'ame2', 'cs1', 'car3', 'car1', 'sub4', 'sub2'] },
  { id: 'G6', code: 'G6', name: 'Corriente Sur – El Dorado', kind: 'corriente', color: '#6b8f2a', bi: false, bay: 0, every: 2.4, ends: ['PSR', 'PDO'], route: ['PSR', 'R', 'S', 'C', 'PDO'], stops: 'all' },
];
