import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER, STEP } from '../config/game';
export interface Box { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw?: number; /** inclinación sobre el eje Z local (rampas a lo largo de X) */ tilt?: number }
export type Col = RAPIER.Collider;
export async function initPhysics() { await RAPIER.init(); }
/** Envoltorio de Rapier: colliders fijos, controlador de personaje y consultas para la cámara. */
export class Physics {
  world = new RAPIER.World({ x: 0, y: PLAYER.gravity, z: 0 }); private cc: RAPIER.KinematicCharacterController; body: RAPIER.RigidBody; capsule: Col; /** piso que acompaña al jugador: una caja enorme pierde precisión y lo hunde */ private ground: Col; private gx = 0; private gz = 0; private dirty = true;
  private static WORLD = 0x0001; private static PLAYERG = 0x0002; private static PROP = 0x0004;
  constructor() {
    this.world.timestep = STEP; this.cc = this.world.createCharacterController(0.02); this.cc.enableAutostep(0.32, 0.12, false); this.cc.enableSnapToGround(0.28); this.cc.setMaxSlopeClimbAngle(0.85); this.cc.setMinSlopeSlideAngle(1.0); this.cc.setApplyImpulsesToDynamicBodies(true); this.cc.setCharacterMass(60);
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 5, 0)); this.capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(PLAYER.height / 2 - PLAYER.radius, PLAYER.radius).setCollisionGroups((Physics.PLAYERG << 16) | 0xffff), this.body);
    this.ground = this.world.createCollider(RAPIER.ColliderDesc.cuboid(60, 2, 60).setTranslation(0, -2, 0));
  }
  private quat(b: Box) { const y = (b.yaw ?? 0) / 2, t = (b.tilt ?? 0) / 2, cy = Math.cos(y), sy = Math.sin(y), ct = Math.cos(t), st = Math.sin(t); return { x: sy * st, y: sy * ct, z: cy * st, w: cy * ct }; }
  addBox(b: Box): Col { this.dirty = true; return this.world.createCollider(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation(this.quat(b)).setCollisionGroups((Physics.WORLD << 16) | 0xffff)); }
  addCyl(x: number, y: number, z: number, r: number, h: number): Col { this.dirty = true; return this.world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, r).setTranslation(x, y + h / 2, z)); }
  addTri(v: Float32Array, i: Uint32Array): Col { this.dirty = true; return this.world.createCollider(RAPIER.ColliderDesc.trimesh(v, i).setCollisionGroups((Physics.WORLD << 16) | 0xffff)); }
  /** Objeto suelto que se puede tumbar (conos, bultos). */
  addLoose(x: number, y: number, z: number, hx: number, hy: number, hz: number) { this.dirty = true; const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y + hy, z).setLinearDamping(0.6).setAngularDamping(0.8)); this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setMass(3).setCollisionGroups((Physics.PROP << 16) | 0xffff), b); return b; }
  removeBody(b: RAPIER.RigidBody) { this.world.removeRigidBody(b); }
  remove(c: Col) { this.world.removeCollider(c, false); this.dirty = true; }
  teleport(x: number, y: number, z: number) { this.body.setTranslation({ x, y: y + PLAYER.height / 2, z }, true); this.body.setNextKinematicTranslation({ x, y: y + PLAYER.height / 2, z }); this.dirty = true; }
  feet() { const t = this.body.translation(); return { x: t.x, y: t.y - PLAYER.height / 2, z: t.z }; }
  /** Mueve la cápsula y devuelve el desplazamiento real y si toca suelo. */
  move(dx: number, dy: number, dz: number) {
    const b = this.body.translation(); if (Math.abs(b.x - this.gx) > 25 || Math.abs(b.z - this.gz) > 25) { this.gx = Math.round(b.x); this.gz = Math.round(b.z); this.ground.setTranslation({ x: this.gx, y: -2, z: this.gz }); this.dirty = true; }
    if (this.dirty) { this.world.propagateModifiedBodyPositionsToColliders(); this.dirty = false; }
    this.cc.computeColliderMovement(this.capsule, { x: dx, y: dy, z: dz }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS); const m = this.cc.computedMovement(), t = this.body.translation(); this.body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }); return { x: m.x, y: m.y, z: m.z, grounded: this.cc.computedGrounded() };
  }
  step() { this.world.step(); }
  private ball = new RAPIER.Ball(0.18);
  /** Distancia libre desde o en dirección d, con volumen, para que la cámara no atraviese muros. */
  sweep(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number { const h = this.world.castShape(o, { x: 0, y: 0, z: 0, w: 1 }, d, this.ball, 0, max, true, undefined, (0xffff << 16) | Physics.WORLD, this.capsule); return h ? h.time_of_impact : max; }
  free() { this.world.free(); }
}
