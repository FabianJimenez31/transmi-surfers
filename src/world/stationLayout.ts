import { DIM } from '../config/game';
import type { Station } from '../transport/network';
import type { Box } from '../physics/physics';
/** Plano de estación en marco local: X = sentido +, Y arriba, Z derecha. Puro, sin Three. */
export interface Placed { name: string; x: number; y: number; z: number; /** rotación en Y sobre el marco local */ ry: number }
export interface DoorSlot { side: 1 | -1; bay: number; i: number; x: number; z: number }
export interface Gate { x: number; z: number; y: number; /** sentido de entrada en X */ inward: 1 | -1 }
export interface Spot { kind: 'recarga' | 'taquilla' | 'mapa' | 'banca' | 'puesto'; x: number; y: number; z: number; r: number }
export interface Layout {
  portal: boolean; props: Placed[]; solids: Box[]; doors: DoorSlot[]; gates: Gate[]; spots: Spot[]; screens: { x: number; y: number; z: number; side: 1 | -1; bay: number }[]; names: { x: number; y: number; z: number; ry: number; w: number; big?: boolean }[];
  /** zona paga */ paid: [number, number]; bays: number; bayCenter: number[]; cross: number[]; bridge: number | null; ext: [number, number]; spawn: { x: number; z: number };
}
const S = DIM.station, P = DIM.portal, B = DIM.bus, F = S.floorY, W = DIM.road.walkY; const DW = 1.7;
export const doorX = (front: number, i: number, side: 1 | -1) => front - side * B.doors[i];
export function layoutFor(st: Station): Layout {
  const L: Layout = { portal: st.portal, props: [], solids: [], doors: [], gates: [], spots: [], screens: [], names: [], paid: [0, 0], bays: 0, bayCenter: [], cross: [], bridge: null, ext: [0, 0], spawn: { x: 0, z: 0 } };
  const put = (name: string, x: number, y = 0, z = 0, ry = 0) => L.props.push({ name, x, y, z, ry }); const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => L.solids.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2 });
  const ramp = (x0: number, y0: number, x1: number, y1: number, hz: number, z = 0) => { const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), t = 0.2; L.solids.push({ x: (x0 + x1) / 2 + Math.sin(a) * t, y: (y0 + y1) / 2 - Math.cos(a) * t, z, hx: l / 2, hy: t, hz, tilt: a }); };
  const bay = (c: number, b: number) => {
    put('st_bay', c); L.bayCenter[b] = c; box(c - 15, c + 15, 0, F, -3.2, 3.2); box(c - 15, c + 15, 4.1, 4.4, -4, 4);
    for (const side of [1, -1] as const) {
      const xs = B.doors.map((_, i) => doorX(c + side * 14, i, side)).sort((a, z) => a - z); const e = [c - 15, ...xs.flatMap((x) => [x - DW / 2, x + DW / 2]), c + 15]; for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > 0.05) box(e[i], e[i + 1], F, 3.7, side * 2.93, side * 3.07);
      for (let i = 0; i < 6; i++) L.doors.push({ side, bay: b, i, x: doorX(c + side * 14, i, side), z: side * S.halfW }); L.screens.push({ x: c + side * 6, y: 3.05, z: side * 1.55, side, bay: b });
    }
    for (const x of [c - 7.5, c + 7.5]) { box(x - 1.1, x + 1.1, F, F + 0.47, -0.34, 0.34); L.spots.push({ kind: 'banca', x, y: F, z: 0.7, r: 1.5 }); }
  };
  const gates = (x: number, zs: number[], inward: 1 | -1) => { for (let i = 0; i < zs.length; i++) { box(x - 0.62, x + 0.62, F, F + 1.02, zs[i] - 0.11, zs[i] + 0.11); if (i) L.gates.push({ x, y: F, z: (zs[i] + zs[i - 1]) / 2, inward }); } };
  const hall = (x0: number, out: 1 | -1) => { // salón de torniquetes de 12 m; out = hacia afuera
    const c = x0 + out * 6; put('st_hall', c, 0, 0, out > 0 ? 0 : Math.PI); box(c - 6, c + 6, 0, F, -3.2, 3.2); box(c - 6, c + 6, F, 3.7, 2.93, 3.07); box(c - 6, c + 6, F, 3.7, -3.07, -2.93); box(c - 6, c + 6, 4.1, 4.4, -4, 4);
    gates(c + out, [-2.36, -1.18, 0, 1.18, 2.36], -out as 1 | -1); const zb = -out; // taquilla: Y+ de Blender = Z- con out>0
    box(c + out * 3, c + out * 5.4, F, F + 1.12, zb * 1.62, zb * 2.93); L.spots.push({ kind: 'taquilla', x: c + out * 4.2, y: F, z: zb * 1.1, r: 1.6 });
    put('recharge', c + out * 3.6, F, -zb * 2.55, zb > 0 ? 0 : Math.PI); box(c + out * 3.6 - 0.45, c + out * 3.6 + 0.45, F, F + 2, -zb * 2.25, -zb * 2.9); L.spots.push({ kind: 'recarga', x: c + out * 3.6, y: F, z: -zb * 1.7, r: 1.4 });
    put('mapboard', c - out * 3, F, -zb * 2.75, zb > 0 ? 0 : Math.PI); L.spots.push({ kind: 'mapa', x: c - out * 3, y: F, z: -zb * 2.0, r: 1.5 });
  };
  const rampOut = (x: number, out: 1 | -1) => { put('st_ramp', x, 0, 0, out > 0 ? 0 : Math.PI); ramp(out > 0 ? x : x - S.rampLen, out > 0 ? F : W, out > 0 ? x + S.rampLen : x, out > 0 ? W : F, 2.4); for (const z of [-2.35, 2.35]) L.solids.push({ x: x + (out * S.rampLen) / 2, y: 1, z, hx: S.rampLen / 2, hy: 1, hz: 0.06 }); L.cross.push(x + out * (S.rampLen + 2.4)); };
  if (st.portal) {
    const G = P.galleryLen, Hh = P.hallHalfW, Hl = P.hallLen; put('pt_hall', 0); put('pt_gallery', 0); put('pt_garage', 0); put('pt_garage_l', 0);
    box(-Hl, 0, 0, F, -Hh, Hh); box(0, G, 0, F, -3.2, 3.2); for (const s of [1, -1]) { box(-Hl, 0, F, 6.2, s * (Hh - 0.15), s * (Hh + 0.15)); box(-0.3, 0, F, 6.2, s * 3.2, s * Hh); box(0, G, F, 3.7, s * 2.88, s * 3.12); box(-Hl, -Hl + 0.4, F, 6.2, s * (Hh - 1.8), s * Hh); for (const x of [-Hl + 2.5, -11]) box(x - 0.3, x + 0.3, F, 6, s * 8.4, s * 9); box(-4.05, -3.95, F, F + 1.1, s * 6.6, s * (Hh - 0.1)); box(0, G, 0, 5, s * 10.2, s * 10.55); }
    box(-Hl - 3, 1, 7, 7.3, -Hh - 1, Hh + 1); box(0, G, 4.1, 4.4, -4, 4); ramp(-Hl - 2.2, W, -Hl, F, Hh - 2); gates(-4, Array.from({ length: 12 }, (_, i) => -6.49 + 1.18 * i), 1);
    for (const z of [-6, -8.4]) { box(-15, -12.4, F, F + 1.13, z - 1.1, z + 1.1); L.spots.push({ kind: 'taquilla', x: -15.7, y: F, z, r: 1.5 }); } box(-16, -11, F, F + 1.1, 7.7, 9.7); L.spots.push({ kind: 'puesto', x: -13.5, y: F, z: 7.0, r: 1.7 });
    for (const z of [2.4, 3.6, 4.8]) { put('recharge', -8.2, F, z, -Math.PI / 2); box(-8.5, -7.9, F, F + 2, z - 0.45, z + 0.45); L.spots.push({ kind: 'recarga', x: -9.2, y: F, z, r: 1.1 }); }
    put('mapboard', -19.4, F, 4.6, -Math.PI / 2); L.spots.push({ kind: 'mapa', x: -20.2, y: F, z: 4.6, r: 1.5 }); put('mapboard', 5, F, 2.7, Math.PI); L.spots.push({ kind: 'mapa', x: 5, y: F, z: 1.9, r: 1.4 });
    for (let b = 0; b < P.bays; b++) { bay(G + 15 + 30 * b, b); put('pt_canopy', G + 15 + 30 * b); } const end = G + 30 * P.bays; hall(end, 1); rampOut(end + S.hallLen, 1);
    L.paid = [-4, end + 7]; L.bays = P.bays; L.ext = [-Hl - P.plazaLen, end + S.hallLen + S.rampLen + 4.4]; L.spawn = { x: -Hl - 13, z: 0 }; L.names.push({ x: -Hl - 0.6, y: 6.36, z: 0, ry: -Math.PI / 2, w: 8, big: true }, { x: -0.42, y: 5.1, z: 0, ry: -Math.PI / 2, w: 5.4 });
  } else {
    bay(15, 0); bay(-15, 1); hall(30, 1); hall(-30, -1); rampOut(-42, -1);
    const xs = 42, xd = xs + S.stairLen, D = S.deckY; put('br_stairs_in', xs); ramp(xs, F, xd, D, 1.5); for (const z of [-1.5, 1.5]) L.solids.push({ x: xs + S.stairLen / 2, y: 3.4, z, hx: S.stairLen / 2, hy: 2.6, hz: 0.05 });
    const c = xd + S.deckW / 2; put('br_deck', c); L.bridge = c; box(xd, xd + S.deckW, D - 0.32, D, -24.2, 24.2); box(xd + S.deckW - 0.05, xd + S.deckW + 0.05, D, D + 1.3, -24.2, 24.2); for (const s of [1, -1]) { box(xd, xd + S.deckW, D, D + 1.3, s * 24.15, s * 24.25); box(xd - 0.05, xd + 0.05, D, D + 1.3, s * 1.5, s * 20.9); put('br_stairs_out', xd - 8.6, 0, s * 22.35); ramp(xd - 8.6, W, xd, D, 1.1, s * 22.35); for (const z of [21.25, 23.45]) L.solids.push({ x: xd - 4.3, y: 2.6, z: s * z, hx: 4.3, hy: 2.6, hz: 0.05 }); for (const z of [10.3, 24]) box(c - 0.28, c + 0.28, 0, D - 0.3, s * z - 0.28, s * z + 0.28); }
    L.paid = [-35, 35]; L.bays = 2; L.ext = [-54, xd + S.deckW + 1]; L.names.push({ x: 0, y: 4.62, z: 4.09, ry: 0, w: 7 }, { x: 0, y: 4.62, z: -4.09, ry: Math.PI, w: 7 }, { x: 41.6, y: 3.75, z: 0, ry: Math.PI / 2, w: 3.6 }, { x: -41.6, y: 3.75, z: 0, ry: -Math.PI / 2, w: 3.6 }, { x: 0, y: 3.2, z: 0, ry: Math.PI / 2, w: 2.6 }, { x: 0, y: 3.2, z: -0.02, ry: -Math.PI / 2, w: 2.6 });
  }
  return L;
}
/** Origen y ejes del marco local de una estación. */
export interface Frame { x: number; z: number; dx: number; dz: number; yaw: number }
export function frameOf(st: Station): Frame { const p = st.edge.curve.at(st.portal ? 0 : st.s); return { x: p.x, z: p.z, dx: p.dx, dz: p.dz, yaw: Math.atan2(-p.dz, p.dx) }; }
export const toWorld = (f: Frame, x: number, z: number) => ({ x: f.x + f.dx * x - f.dz * z, z: f.z + f.dz * x + f.dx * z });
export const toLocal = (f: Frame, x: number, z: number) => { const a = x - f.x, b = z - f.z; return { x: a * f.dx + b * f.dz, z: -a * f.dz + b * f.dx }; };
