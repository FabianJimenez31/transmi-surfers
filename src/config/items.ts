export type ItemId = 'tinto' | 'empanada' | 'sombrilla' | 'bateria' | 'audifonos' | 'tenis' | 'tarjeta' | 'gps' | 'fruta' | 'corrientazo';
export interface Item { id: ItemId; name: string; effect: string; price: number; model: string | null; instant?: boolean; color: string }
export const ITEMS: Record<ItemId, Item> = {
  tinto: { id: 'tinto', name: 'Tinto', effect: 'Recupera 35 de energía', price: 1500, model: 'it_tinto', color: '#7a3b1e' },
  empanada: { id: 'empanada', name: 'Empanada', effect: '+22 de energía y te cansas menos por 45 s', price: 2500, model: 'it_empanada', color: '#f0a324' },
  sombrilla: { id: 'sombrilla', name: 'Sombrilla', effect: 'Te cubre de la lluvia toda la partida', price: 9000, model: 'it_sombrilla', color: '#d7263d' },
  bateria: { id: 'bateria', name: 'Batería portátil', effect: 'Carga 60 % del celular', price: 7000, model: 'it_bateria', color: '#1f8a5b' },
  audifonos: { id: 'audifonos', name: 'Audífonos', effect: 'La mitad de estrés por 70 s', price: 12000, model: 'it_audifonos', color: '#5a3da0' },
  tenis: { id: 'tenis', name: 'Tenis Correcaminos', effect: 'Más velocidad por 30 s', price: 15000, model: 'it_tenis', color: '#ff7a2f' },
  tarjeta: { id: 'tarjeta', name: 'Tarjeta dorada', effect: 'Un ingreso gratis', price: 0, model: 'it_tarjeta', color: '#ffc21a' },
  gps: { id: 'gps', name: 'GPS mejorado', effect: 'Rutas alternas y sin errores de señal', price: 0, model: 'it_gps', color: '#2d6bd6' },
  fruta: { id: 'fruta', name: 'Salpicón', effect: '+15 de energía y -10 de estrés', price: 3000, model: null, instant: true, color: '#e8344e' },
  corrientazo: { id: 'corrientazo', name: 'Corrientazo', effect: '+70 de energía, pero comes rápido o llegas tarde', price: 9000, model: null, instant: true, color: '#2f8f5b' },
};
export const SHOP_STOCK: Record<string, { name: string; items: ItemId[] }> = {
  tinto: { name: 'Tintos Don Beto', items: ['tinto', 'sombrilla'] }, empanada: { name: 'Empanadas La 45', items: ['empanada', 'tinto'] }, fruta: { name: 'Salpicones La Reina', items: ['fruta'] }, panaderia: { name: 'Panadería', items: ['tinto', 'empanada'] }, drogueria: { name: 'Droguería', items: ['bateria', 'sombrilla', 'tinto'] }, miscelanea: { name: 'Miscelánea', items: ['sombrilla', 'bateria', 'audifonos', 'tenis'] }, cafe: { name: 'Café', items: ['tinto', 'fruta'] }, corrientazo: { name: 'Restaurante', items: ['corrientazo', 'empanada'] }, kiosco: { name: 'Kiosco', items: ['tinto', 'empanada', 'bateria', 'audifonos'] },
};
