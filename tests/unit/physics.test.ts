import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, Physics } from '../../src/physics/physics';
beforeAll(async () => { await initPhysics(); });
/** Camina en línea recta y devuelve la altura final de los pies. */
function walk(p: Physics, x: number, z: number, dx: number, dz: number, steps: number) { let y = 0.3, vy = 0, low = 9; p.teleport(x, y, z); for (let i = 0; i < steps; i++) { vy -= 21 / 60; const r = p.move(dx / 60, vy / 60, dz / 60); x += r.x; y += r.y; z += r.z; if (r.grounded) vy = -1.5; p.step(); if (i > 30) low = Math.min(low, y); } return { x, y, z, low }; }
describe('física del jugador', () => {
  it('no se hunde en el piso lejos del origen', () => { const p = new Physics(); for (const [x, z] of [[0, 0], [-1120, -420], [280, 1960], [180, 2640]]) { const r = walk(p, x, z, 6, 0, 240); expect(r.low).toBeGreaterThan(-0.03); expect(r.y).toBeLessThan(0.06); expect(r.x - x).toBeGreaterThan(23); } p.free(); });
  it('sube un andén y baja sin hundirse', () => { const p = new Physics(); p.addBox({ x: 6, y: 0.08, z: 0, hx: 2, hy: 0.08, hz: 4 }); p.step(); const r = walk(p, 0, 0, 4, 0, 200); expect(r.x).toBeGreaterThan(12); expect(r.low).toBeGreaterThan(-0.03); p.free(); });
  it('una pared detiene al jugador', () => { const p = new Physics(); p.addBox({ x: 5, y: 1, z: 0, hx: 0.1, hy: 1, hz: 4 }); p.step(); const r = walk(p, 0, 0, 6, 0, 200); expect(r.x).toBeLessThan(4.7); p.free(); });
});
