import dims from '../../shared/dims.json';
export const DIM = dims;

/** Compresión 1:8 en espacio y tiempo: 1 m = 8 m virtuales, 1 s = 8 s virtuales. */
export const SCALE = dims.scale;
export const STEP = 1 / 60;
export const toKm = (m: number) => (m * SCALE) / 1000;
export const toVirtualMin = (realSec: number) => (realSec * SCALE) / 60;
export const toRealSec = (virtualMin: number) => (virtualMin * 60) / SCALE;
export const MIN_TRIP_KM = 10;

export const PLAYER = {
  radius: 0.3, height: 1.5, walk: 3.3, run: 6.3, jump: 7.4, gravity: -21, accel: 14, airAccel: 4,
};

/** Tarifas y reglas económicas (pesos ficticios). Todo configurable. */
export const ECONOMY = {
  fare: 3200, transferWindowMin: 0, rechargeAmounts: [3200, 5000, 10000, 20000], bikeTaxi: 6000, taxiPerStation: 9000,
  prices: { tinto: 1500, empanada: 2500, sombrilla: 9000, bateria: 7000 } as Record<string, number>,
  busTip: 1000,
};

export const BUS = {
  cruise: 19, accel: 2.3, brake: 2.7, hardBrake: 7, dwell: 9.5, dwellExtra: 6, doorTime: 0.9,
  capacityArt: 40, capacityBi: 56, gap: 5,
};

export const RESOURCES = {
  runDrain: 1.15, jumpCost: 0.8, walkRegen: 0.1, idleRegen: 0.45, sitRegen: 1.5, holdRegen: 0.35,
  stressIdleDecay: 0.10, stressSitDecay: 0.55, stressCrowd: 0.16, batteryDrain: 0.03, batteryPhone: 0.3,
  rainStress: 0.25, collapseGrace: 14,
};

export type Quality = 'baja' | 'media' | 'alta' | 'ultra';
export const QUALITY: Record<Quality, {
  pixelRatio: number; shadow: number; shadowRange: number; view: number; crowd: number; traffic: number; post: boolean; ao: boolean; rain: number; busViews: number; msaa: number;
}> = {
  baja: { pixelRatio: 1, shadow: 0, shadowRange: 0, view: 170, crowd: 40, traffic: 14, post: false, ao: false, rain: 500, busViews: 4, msaa: 0 },
  media: { pixelRatio: 1.25, shadow: 1024, shadowRange: 38, view: 230, crowd: 70, traffic: 22, post: false, ao: false, rain: 1000, busViews: 5, msaa: 0 },
  alta: { pixelRatio: 1.5, shadow: 2048, shadowRange: 52, view: 300, crowd: 110, traffic: 32, post: true, ao: false, rain: 1800, busViews: 7, msaa: 4 },
  ultra: { pixelRatio: 2, shadow: 4096, shadowRange: 70, view: 380, crowd: 150, traffic: 42, post: true, ao: true, rain: 3000, busViews: 9, msaa: 4 },
};
