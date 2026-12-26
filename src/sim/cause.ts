import type { Cause, CauseKind, GameState } from './types';
/** The web of causes. Every action opens a knot, every number that moves is written on the knot that moved it, and everything that follows later remembers which knot it came from. */
const MAX = 300;
export const causeOf = (s: GameState, id: number | undefined): Cause | undefined => {
  if (!id) return undefined; const w = s.web; let a = 0, b = w.length - 1; while (a <= b) { const m = (a + b) >> 1, x = w[m]!; if (x.id === id) return x; if (x.id < id) a = m + 1; else b = m - 1; } return undefined;
};
export function cause(s: GameState, k: CauseKind, text: string, from: (number | undefined)[] = []): number {
  const id = ++s.causes; s.web.push({ id, t: s.turn, k, text: text.slice(0, 150), from: [...new Set(from.filter((x): x is number => !!x && x !== id))].slice(0, 6), d: {} });
  return id;
}
/** Once a quarter, small knots that led nowhere are forgotten. */
export function trim(s: GameState): void {
  while (s.web.length > MAX) { const used = new Set(s.web.flatMap(x => x.from)), old = s.web.slice(0, MAX - 100), i = old.findIndex(x => !used.has(x.id) && impact(x) < 2); s.web.splice(i < 0 ? 0 : i, 1); }
}
const TRACKED = ['delayed', 'bills', 'promises', 'secrets', 'cases', 'problems', 'rumours', 'calls'] as const;
/** Anything new remembers the knot it was born from. */
export function tag(s: GameState, id: number): boolean {
  let any = false; for (const k of TRACKED) for (const x of s[k] as { c?: number }[]) if (x.c === undefined) { x.c = id; any = true; }
  for (const p of s.problems) for (const c of p.clues) if (c.c === undefined) { c.c = id; any = true; } for (const x of [s.crisis, s.offer]) if (x && x.c === undefined) { x.c = id; any = true; } return any;
}
export function within<T>(s: GameState, id: number, fn: () => T): T { const was = s.cur; tag(s, was); s.cur = id; try { return fn(); } finally { tag(s, id); s.cur = was; } }
/** Runs something that may or may not matter. If it moved nothing and left nothing behind, the knot is untied again. The first headline it caused becomes its name. */
export function during(s: GameState, k: CauseKind, from: (number | undefined)[], text: string, fn: () => void, headline = true): number {
  const last = s.news.at(-1), was = s.cur; tag(s, was); const id = cause(s, k, text, from); s.cur = id; try { fn(); } finally { s.cur = was; } const born = tag(s, id), c = causeOf(s, id);
  const fresh = s.news.slice(last ? s.news.lastIndexOf(last) + 1 : 0).filter(n => n.c === id), used = s.web.some(x => x.from.includes(id)); if (c && headline && fresh[0]) c.text = fresh[0].head.slice(0, 150);
  if (c && !born && !fresh.length && !used && !Object.keys(c.d).length) { s.web.splice(s.web.indexOf(c), 1); if (s.causes === id) s.causes--; return 0; } return id;
}
/** The knots that moved one number the most in one direction. */
export function blame(s: GameState, what: string | RegExp, sign: 1 | -1, since: number, n = 2, min = .8): number[] {
  const hit = (c: Cause) => Object.entries(c.d).reduce((t, [k, v]) => (typeof what === 'string' ? k === what : what.test(k)) ? t + v : t, 0) * sign;
  return s.web.filter(c => c.t >= since && (c.k !== 'world')).map(c => ({ c, v: hit(c) })).filter(x => x.v > min).sort((a, b) => b.v - a.v).slice(0, n).map(x => x.c.id);
}
/** How much a knot has moved, all numbers together. Trust and services count most. */
export function impact(c: Cause): number { return Object.entries(c.d).reduce((t, [k, v]) => t + Math.abs(v) * (k === 'Treasury' ? 0 : k === 'Trust' ? 1.6 : 1), 0); }
export const kids = (s: GameState, id: number): Cause[] => s.web.filter(c => c.from.includes(id));
export interface Branch { c: Cause; next: Branch[] }
/** Everything that grew out of one knot, up to a few steps away. */
export function branch(s: GameState, id: number, depth = 5, seen = new Set<number>()): Branch | null {
  const c = causeOf(s, id); if (!c || seen.has(id)) return null; seen.add(id); return { c, next: depth ? kids(s, id).map(k => branch(s, k.id, depth - 1, seen)).filter((x): x is Branch => !!x) : [] };
}
export const reach = (b: Branch): number => b.next.reduce((t, n) => t + reach(n), 1);
/** All the numbers moved by a knot and by everything after it. */
export function totals(b: Branch, out: Record<string, number> = {}): Record<string, number> { for (const [k, v] of Object.entries(b.c.d)) out[k] = (out[k] ?? 0) + v; for (const n of b.next) totals(n, out); return out; }
