/** Bus de eventos tipado. Los sistemas se hablan por aquí, no por referencias cruzadas. */
export interface GameEvents {
  'sfx': { name: string; x?: number; y?: number; z?: number; vol?: number };
  'say': { text: string; kind: 'aviso' | 'npc' };
  'toast': { text: string; tone?: 'info' | 'good' | 'bad' };
  'bubble': { x: number; y: number; z: number; text: string };
  'gate:pass': { fare: number }; 'card:denied': Record<string, never>;
  'player:board': { service: string }; 'player:alight': { station: string | null }; 'player:step': { run: boolean };
  'player:hit': { by: string; hard: boolean };
  'incident:start': { id: string }; 'incident:end': { id: string; good: boolean };
  'run:end': { won: boolean };
}
type Fn<K extends keyof GameEvents> = (e: GameEvents[K]) => void;
class Bus {
  private m = new Map<string, Set<Fn<never>>>();
  on<K extends keyof GameEvents>(k: K, f: Fn<K>) { if (!this.m.has(k)) this.m.set(k, new Set()); this.m.get(k)!.add(f as Fn<never>); return () => { this.m.get(k)?.delete(f as Fn<never>); }; }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]) { this.m.get(k)?.forEach((f) => (f as Fn<K>)(e)); }
  clear() { this.m.clear(); }
}
export const bus = new Bus();
