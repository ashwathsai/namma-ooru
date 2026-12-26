import { GROUPS, SERVICES, SERVICE_NAME, type Area, type Fx, type GameState, type Group, type Politician, type Service, type Tier } from './types';
import { chance, gauss, pick } from './rng';
import { PAPERS, PARTIES, INDEPENDENT } from './content/story';
import { stateById } from './content/states';
import { POOLS } from './content/names';
import { causeOf } from './cause';

export const clamp = (v: number, a = 0, b = 100) => Math.max(a, Math.min(b, v));
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const newId = (s: GameState, p: string) => p + s.nextId++;
export const MAX_TURN = 160;

/* ---------- Money. Everything is in crore rupees. ---------- */
export function money(cr: number): string {
  const sign = cr < 0 ? '−' : '', a = Math.abs(cr);
  const f = (n: number) => n >= 100 ? Math.round(n).toLocaleString('en-IN') : n >= 10 ? n.toFixed(1) : n.toFixed(2);
  if (a >= 100000) return `${sign}₹${f(a / 100000)} lakh crore`;
  if (a >= 1) return `${sign}₹${f(a)} crore`;
  if (a < .01) { const n = Math.round(a * 1e7), k = n >= 10000 ? 100 : 10; return n < 5 ? '₹0' : `${sign}₹${(Math.round(n / k) * k).toLocaleString('en-IN')}`; }
  return `${sign}₹${f(a * 100)} lakh`;
}
/** A title in the middle of a sentence. */
export const low = (t: string) => /^(?:I\b|[A-Z]{2})/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1);
/** Size of a private bribe, donation or campaign cost at each level, in crore. */
export const UNIT: Record<Tier, number> = { village: .04, city: 2, state: 40, union: 300 };
export const unit = (s: GameState) => UNIT[s.me.tier];
export const weightOf = (tier: Tier): Record<Group, number> => tier === 'village' ? { farmers: .34, workers: .2, traders: .06, youth: .14, women: .16, elders: .1 }
  : tier === 'city' ? { farmers: .02, workers: .3, traders: .18, youth: .2, women: .2, elders: .1 } : { farmers: .24, workers: .22, traders: .12, youth: .16, women: .16, elders: .1 };
export const LIKES: Record<Group, Partial<Record<Service, number>>> = {
  farmers: { water: .35, jobs: .3, roads: .15, power: .1, nature: .1 }, workers: { jobs: .35, homes: .25, safety: .15, health: .15, roads: .1 },
  traders: { roads: .3, power: .3, safety: .25, jobs: .15 }, youth: { schools: .35, jobs: .35, power: .1, safety: .1, nature: .1 },
  women: { water: .25, safety: .25, health: .2, schools: .15, homes: .15 }, elders: { health: .45, water: .2, homes: .15, nature: .1, safety: .1 },
};
export function trustIn(s: GameState, tier: Tier): number { const w = weightOf(tier), g = s.areas[tier].groups; return GROUPS.reduce((t, k) => t + w[k] * g[k], 0); }
export const trust = (s: GameState) => trustIn(s, s.me.tier);
export const avgService = (a: Area) => SERVICES.reduce((t, k) => t + a.services[k], 0) / SERVICES.length;

/* ---------- The ledger: nothing changes without a reason ---------- */
export function note(s: GameState, what: string, delta: number, why: string, unitText?: string): void {
  if (Math.abs(delta) < .05) return;
  const c = causeOf(s, s.cur); if (c) c.d[what] = r1((c.d[what] ?? 0) + delta);
  s.log.push({ turn: s.turn, what, delta: r1(delta), why, unit: unitText, c: s.cur || undefined });
  if (s.log.length > 420) s.log.splice(0, s.log.length - 420);
}
export function addSvc(s: GameState, tier: Tier, k: Service, d: number, why: string, lasting = .5): number {
  const a = s.areas[tier], was = a.services[k];
  const eff = d > 0 ? d * (1 - Math.max(0, was - 40) / 62) : d;
  a.services[k] = clamp(was + eff, 3, 98);
  a.reform[k] = clamp(a.reform[k] + eff * lasting, -28, 52);
  note(s, SERVICE_NAME[k], a.services[k] - was, why);
  if (Math.abs(eff) >= 3.5) for (const c of s.citizens) if (c.need === k && tierOfPlace(s, c.place) === tier) remember(s, c.id, why, eff > 0 ? eff * 1.1 : eff * 1.3);
  return a.services[k] - was;
}
const tierOfPlace = (s: GameState, p: 'village' | 'town' | 'city'): Tier => p === 'village' ? (s.me.tier === 'village' ? 'village' : s.me.tier) : s.me.tier === 'village' ? 'city' : s.me.tier;
export function addGrp(s: GameState, tier: Tier, g: Group | 'all', d: number, why: string): void {
  const a = s.areas[tier].groups, list = g === 'all' ? GROUPS : [g];
  const before = trustIn(s, tier);
  for (const k of list) {
    const v = a[k], soft = d > 0 ? d * (1 - Math.max(0, v - 58) / 70) : d * (1 - Math.max(0, 30 - v) / 45);
    a[k] = clamp(v + soft, 2, 96);
  }
  if (g === 'all') note(s, 'Trust', trustIn(s, tier) - before, why);
  else note(s, 'Support: ' + g, d, why);
}
export function addStat(s: GameState, k: 'integrity' | 'influence' | 'standing' | 'press' | 'constitution', d: number, why: string): void {
  const was = s[k]; s[k] = clamp(was + d);
  const label = { integrity: 'Integrity', influence: 'Influence', standing: 'Party standing', press: 'Press attention', constitution: 'Constitution' }[k];
  note(s, label, s[k] - was, why);
}
export function addCash(s: GameState, tier: Tier, crore: number, why: string): void { s.budgets[tier].cash += crore; note(s, 'Treasury', crore, why, 'cr'); }

export function remember(s: GameState, citizenId: string, text: string, delta: number): void {
  const c = s.citizens.find(x => x.id === citizenId); if (!c) return;
  c.feel = clamp(c.feel + delta, -100, 100);
  c.memories.push({ turn: s.turn, text, delta: r1(delta) });
  if (c.memories.length > 9) { c.memories.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)); c.memories.length = 8; c.memories.sort((a, b) => a.turn - b.turn); }
  if (c.child && s.child && !s.child.rival) childMark(s, text, delta * .55);
}
export function childMark(s: GameState, text: string, delta: number): void {
  const k = s.child; if (!k || Math.abs(delta) < 1) return;
  k.stance = clamp(k.stance + delta, -100, 100); k.log.push({ turn: s.turn, text, delta: r1(delta), c: s.cur || undefined });
  if (k.log.length > 16) k.log.splice(2, 1);
}

/** Applies a bundle of effects to the tier the player works in and records the reason once per number. */
export function applyFx(s: GameState, fx: Fx, why: string, tier: Tier = s.me.tier, k = 1): void {
  if (fx.svc) for (const x of SERVICES) if (fx.svc[x]) addSvc(s, tier, x, fx.svc[x]! * k, why);
  if (fx.grp) for (const g of ['all', ...GROUPS] as const) if (fx.grp[g]) addGrp(s, tier, g, fx.grp[g]! * k, why);
  if (fx.cash) addCash(s, tier, fx.cash * s.budgets[tier].revenue * k, why);
  for (const x of ['integrity', 'influence', 'standing', 'press', 'constitution'] as const) if (fx[x]) addStat(s, x, fx[x]! * k, why);
  if (fx.leak) { const a = s.areas[tier]; const was = a.leak; a.leak = clamp(a.leak + fx.leak * k, .06, .6); note(s, 'Waste and theft', (a.leak - was) * 100, why, '%'); }
  if (fx.econ) for (const key of Object.keys(fx.econ) as (keyof typeof fx.econ)[]) { const d = fx.econ[key]! * k * (tier === 'union' ? 1 : tier === 'state' ? .35 : .1); if (key === 'bank') s.econ.bank = clamp(s.econ.bank + d); else s.econ[key] = Math.max(.5, s.econ[key] + d); note(s, ECON_NAME[key], d, why); }
  if (fx.mood && s.house) { for (const b of s.house.blocs) b.mood = clamp(b.mood + fx.mood * k, -60, 60); note(s, 'Mood of the house', fx.mood * k, why); }
  if (fx.heat) for (const x of s.secrets) if (x.owner === 'me' && !x.out) x.heat = clamp(x.heat + fx.heat);
  const a = s.areas[tier];
  if (fx.floodSafe) { a.floodSafe = clamp(a.floodSafe + fx.floodSafe * k); note(s, 'Flood protection', fx.floodSafe * k, why); }
  if (fx.heatSafe) { a.heatSafe = clamp(a.heatSafe + fx.heatSafe * k); note(s, 'Heat protection', fx.heatSafe * k, why); }
  if (fx.buffer) { a.buffer = clamp(a.buffer + fx.buffer * k); note(s, 'Reserves', fx.buffer * k, why); }
}
export const ECON_NAME = { growth: 'Growth', inflation: 'Inflation', repo: 'Repo rate', oil: 'Oil price', usd: 'Rupees per dollar', reserves: 'Dollar reserves', bank: 'Bank stress', yield: 'Bond yield' } as const;

export function news(s: GameState, head: string, body: string, tone = 0, by?: number): void {
  const paper = by ?? (tone < -.2 ? pick(s, [0, 2]) : tone > .2 ? pick(s, [0, 1]) : pick(s, [0, 1, 2]));
  s.news.push({ turn: s.turn, paper: Math.min(paper, PAPERS.length - 1), head, body, tone, c: s.cur || undefined });
  if (s.news.length > 90) s.news.splice(0, s.news.length - 90);
}

/* ---------- People ---------- */
export function personName(s: GameState, g: 'f' | 'm', anyRegion = false): string {
  const region = anyRegion ? pick(s, Object.keys(POOLS) as (keyof typeof POOLS)[]) : stateById(s.me.stateId).region;
  const p = POOLS[region]; return `${pick(s, g === 'f' ? p.f : p.m)} ${pick(s, p.last)}`;
}
export function makePol(s: GameState, partyId: string, any = false): Politician {
  const g = chance(s, .42) ? 'f' : 'm'; let name = personName(s, g, any);
  for (let i = 0; i < 5 && s.pols.some(p => p.name === name); i++) name = personName(s, g, any);
  const pol: Politician = { id: newId(s, 'p'), name, g, partyId, skill: clamp(50 + gauss(s, 18), 15, 95), greed: clamp(42 + gauss(s, 24), 0, 98) / 100, dirt: 0, dirtKnown: 0, grudge: 0 };
  pol.dirt = clamp(pol.greed * 90 + gauss(s, 18)); s.pols.push(pol); return pol;
}
export const polById = (s: GameState, id: string) => s.pols.find(p => p.id === id);
export const partyById = (s: GameState, id: string) => s.parties.find(p => p.id === id);
export function partyInfo(id: string) { return PARTIES.find(p => p.id === id) ?? { ...INDEPENDENT, stance: { welfare: 0, market: 0, green: 0, order: 0, clean: 0 } }; }

export const ageAt = (s: GameState) => s.me.startAge + Math.floor(s.turn / 4);
export function dateOf(turn: number): { year: number; q: number; label: string; season: string } {
  const year = 2027 + Math.floor(turn / 4), q = ((turn % 4) + 4) % 4;
  return { year, q, label: ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'][q]! + ' ' + year, season: ['cool', 'hot', 'monsoon', 'rains'][q]! };
}
