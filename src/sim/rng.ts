/** Seeded random numbers. The generator state lives in the save, so the same choices always give the same future. */
export interface HasRng { rng: number }
export function rnd(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const range = (s: HasRng, a: number, b: number) => a + rnd(s) * (b - a);
export const int = (s: HasRng, a: number, b: number) => Math.floor(range(s, a, b + 1));
export const chance = (s: HasRng, p: number) => rnd(s) < p;
export function pick<T>(s: HasRng, list: readonly T[]): T { return list[Math.min(list.length - 1, Math.floor(rnd(s) * list.length))]!; }
export function shuffle<T>(s: HasRng, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
export const gauss = (s: HasRng, sd: number) => (rnd(s) + rnd(s) + rnd(s) + rnd(s) - 2) * sd * 1.73;
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h | 0;
}
