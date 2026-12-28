/** Generador determinista (mulberry32) para partidas, sectores y desafíos reproducibles. */
export class Rng {
  private s: number;
  constructor(seed: number | string) { this.s = typeof seed === 'string' ? hash(seed) : seed >>> 0; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  weighted<T>(items: readonly T[], w: (t: T) => number): T {
    let total = 0; for (const i of items) total += Math.max(0, w(i));
    let r = this.next() * total; for (const i of items) { r -= Math.max(0, w(i)); if (r <= 0) return i; } return items[items.length - 1];
  }
}
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
