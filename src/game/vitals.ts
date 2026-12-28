import { ECONOMY, RESOURCES as R } from '../config/game';
import type { Difficulty } from '../config/difficulty';
import { ITEMS, type ItemId } from '../config/items';
import type { Profile } from '../config/profiles';
import { clamp } from '../core/util';
import type { Trip } from '../state/session';
export interface Activity { moving: boolean; running: boolean; sitting: boolean; holding: boolean; inBus: boolean; crowd: number; wet: boolean; phoneOpen: boolean; gps: boolean }
/** Energía, estrés, plata, tarjeta, batería y objetos. Sin gráficos ni DOM. */
export class Vitals {
  energy = 100; stress = 0; battery = 100; inv = new Map<ItemId, number>(); buffs = new Map<ItemId, number>(); umbrella = false; gps = false; golden = 0; saver = false; empty = 0; boil = 0; trips: Trip[] = [];
  constructor(public money: number, public card: number, public fare: number, private d: Difficulty, private p: Profile) {}
  addEnergy(n: number) { this.energy = clamp(this.energy + (n < 0 ? n * this.d.energy : n), 0, 100); }
  addStress(n: number) { const k = n > 0 ? this.d.stress * this.p.stressGain * (this.buffs.has('audifonos') ? 0.5 : 1) : 1; this.stress = clamp(this.stress + n * k, 0, 100); }
  /** Pago en efectivo. */
  spend(n: number, what: string, at: number) { if (this.money < n) return false; this.money -= n; this.trips.push({ at, what, amount: -n }); return true; }
  recharge(n: number, at: number, fee = 0) { if (n <= 0 || this.money < n + fee) return false; this.money -= n + fee; this.card += n; this.trips.push({ at, what: 'Recarga', amount: n }); return true; }
  /** Valida el ingreso. Devuelve cómo se pagó o null si no alcanza. */
  validate(at: number, station: string): 'tarjeta' | 'dorada' | null { if (this.golden > 0) { this.golden--; this.trips.push({ at, what: `Ingreso gratis · ${station}`, amount: 0 }); return 'dorada'; } if (this.card < this.fare) return null; this.card -= this.fare; this.trips.push({ at, what: `Ingreso · ${station}`, amount: -this.fare }); return 'tarjeta'; }
  canPay() { return this.golden > 0 || this.card >= this.fare || this.money + this.card >= this.fare; }
  give(id: ItemId, n = 1) { if (id === 'tarjeta') { this.golden += n; return; } if (id === 'gps') { this.gps = true; return; } if (ITEMS[id].instant) { this.apply(id); return; } this.inv.set(id, (this.inv.get(id) ?? 0) + n); }
  use(id: ItemId) { const n = this.inv.get(id) ?? 0; if (n <= 0) return false; if (id === 'sombrilla' && this.umbrella) return false; if (n === 1) this.inv.delete(id); else this.inv.set(id, n - 1); this.apply(id); return true; }
  private apply(id: ItemId) { switch (id) { case 'tinto': this.addEnergy(35); break; case 'empanada': this.addEnergy(22); this.buffs.set('empanada', 45); break; case 'fruta': this.addEnergy(15); this.stress = clamp(this.stress - 10, 0, 100); break; case 'corrientazo': this.addEnergy(70); break; case 'bateria': this.battery = clamp(this.battery + 60, 0, 100); break; case 'audifonos': this.buffs.set('audifonos', 70); break; case 'tenis': this.buffs.set('tenis', 30); break; case 'sombrilla': this.umbrella = true; break; } }
  step(dt: number, a: Activity) {
    for (const [k, t] of this.buffs) if (t - dt <= 0) this.buffs.delete(k); else this.buffs.set(k, t - dt); const e = this.d.energy * this.p.energyDrain * (this.buffs.has('empanada') ? 0.55 : 1);
    if (a.running) this.energy -= R.runDrain * 2.6 * e * dt; else if (a.sitting) this.energy += R.sitRegen * dt; else if (a.holding) this.energy += R.holdRegen * dt; else this.energy += (a.moving ? R.walkRegen : R.idleRegen) * dt; this.energy = clamp(this.energy, 0, 100);
    let s = 0; if (a.crowd > 3) s += R.stressCrowd * Math.min(4, a.crowd - 2) * (a.inBus && a.sitting ? 0.2 : 0.6); if (a.wet) s += R.rainStress * 2.2; /* la multitud y la lluvia incomodan, pero solas no tumban a nadie */ if (s > 0 && this.stress < 78) this.addStress(s * dt); else this.stress = clamp(this.stress - (a.sitting ? R.stressSitDecay : R.stressIdleDecay) * dt * (this.buffs.has('audifonos') ? 2 : 1), 0, 100);
    this.battery = clamp(this.battery - (R.batteryDrain * (a.gps ? 1.6 : 1) + (a.phoneOpen ? R.batteryPhone : 0)) * (this.saver ? 0.45 : 1) * dt, 0, 100); this.empty = this.energy <= 0.01 ? this.empty + dt : 0; this.boil = this.stress >= 99.9 ? this.boil + dt : 0;
  }
  price(id: ItemId, factor = 1) { return Math.round((ITEMS[id].price * factor) / 100) * 100; }
  get minRecharge() { return ECONOMY.rechargeAmounts[0]; }
}
