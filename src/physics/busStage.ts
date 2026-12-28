import { DIM } from '../config/game';
import seats from '../../shared/busSeats.json';
import type { Col, Physics } from './physics';
const B = DIM.bus; export const STAGE_Y = -500;
/** Interior del bus como escenario fijo: sin problemas de física sobre plataformas móviles. */
export class BusStage {
  private doors: Col[] = []; private rearArt: Col; private rest: Col[] = []; private art: Col[] = [];
  constructor(p: Physics) {
    const Y = STAGE_Y, F = B.floorY, C = B.ceilY, box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => p.addBox({ x: (x0 + x1) / 2, y: Y + (y0 + y1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2 }); const L = -B.secC[1], W = B.halfW - 0.05;
    box(L, 0.3, F - 0.5, F, -2.6, 1.6); box(L, 0.3, C, C + 0.3, -2, 2); box(L, 0.3, F, C, W, W + 0.3); box(-2.35, -2.15, F, C, -W, W); box(L - 0.2, L + 0.05, F, C, -2, 2); this.rearArt = box(-B.secB[1] - 0.1, -B.secB[1] + 0.05, F, C, -2, 2);
    const e = [0.3, ...B.doors.flatMap((d) => [-d + B.doorW / 2, -d - B.doorW / 2]), L]; for (let i = 0; i < e.length; i += 2) box(e[i + 1], e[i], F, C, -W - 0.3, -W); for (const d of B.doors) { this.doors.push(box(-d - B.doorW / 2, -d + B.doorW / 2, F, C, -W - 0.16, -W - 0.02)); }
    for (const [k, l] of Object.entries(seats) as [string, number[][]][]) { if (k === 'Be') continue; for (const [x, z] of l) { const a = box(x - 0.24, x + 0.24, F, F + 0.48, z - 0.21, z + 0.21), b = box(x - 0.28, x - 0.2, F, F + 1.05, z - 0.21, z + 0.21); if (k === 'C') this.rest.push(a, b); else this.art.push(a, b); } }
  }
  setup(bi: boolean) { this.rearArt.setEnabled(!bi); }
  open(i: number, v: boolean) { const d = this.doors[i]; if (d && d.isEnabled() === v) d.setEnabled(!v); }
}
