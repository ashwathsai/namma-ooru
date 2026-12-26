import { SERVICES, SERVICE_NAME, type RoleId, type Service } from './types';
import { ROLES, type ChallengeDef } from './content/story';
import { crisisById, CRISES } from './content/crises';
import { STATES } from './content/states';
import { noSuchOffice } from './content/local';
import { hashSeed } from './rng';

/** A start written by a player. Every part is a choice from a list or a number between two limits, except the title and the story, so nobody can write new rules or break old ones. */
export interface Made { title: string; story: string; by: string; role: RoleId; stateId: string; turns: number; seed: number; crisis: string[]; low: Partial<Record<Service, number>>; trust: number; cash: number; leak: number; debt: number; thin: boolean; goals: [GoalKind, number][] }
export type GoalKind = 'trust' | 'passed' | 'solved' | 'avg' | 'saved' | 'integrity' | 'caught' | 'leak' | 'constitution' | `svc.${Service}`;
export interface GoalRule { id: GoalKind; name: string; min: number; max: number; step: number; text: (n: number) => string; test: (n: number) => string }
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], atLeast = (name: string) => (n: number) => `${name} at ${n} or better`;
export const GOALS: GoalRule[] = [
  { id: 'trust', name: 'Trust', min: 40, max: 85, step: 1, text: atLeast('Trust'), test: n => `trust>=${n}` },
  { id: 'passed', name: 'Laws passed', min: 1, max: 12, step: 1, text: n => n === 1 ? 'Pass one law' : `Pass ${n} laws`, test: n => `passed>=${n}` },
  { id: 'solved', name: 'Problems solved', min: 1, max: 8, step: 1, text: n => n === 1 ? 'Solve one problem at the root' : `Solve ${words[n]} problems at the root`, test: n => `solved>=${n}` },
  { id: 'avg', name: 'Average service', min: 30, max: 75, step: 1, text: atLeast('Average service'), test: n => `avg>=${n}` },
  { id: 'saved', name: 'Money saved', min: 2, max: 30, step: 1, text: n => `Save ${n}% of a year's income`, test: n => `saved>=${n}` },
  { id: 'integrity', name: 'Integrity', min: 60, max: 95, step: 1, text: atLeast('Integrity'), test: n => `integrity>=${n}` },
  { id: 'constitution', name: 'Respect for the Constitution', min: 50, max: 90, step: 1, text: atLeast('Constitution'), test: n => `constitution>=${n}` },
  { id: 'leak', name: 'Money wasted or stolen', min: 5, max: 40, step: 1, text: n => `Waste and theft at ${n}% or less`, test: n => `leak<=${n / 100}` },
  { id: 'caught', name: 'Never be caught', min: 0, max: 0, step: 1, text: () => 'Never be caught', test: () => 'caught<=0' },
  ...SERVICES.map((k): GoalRule => ({ id: `svc.${k}`, name: SERVICE_NAME[k], min: 30, max: 85, step: 1, text: atLeast(SERVICE_NAME[k]), test: n => `svc.${k}>=${n}` })),
];
export const goalRule = (id: string): GoalRule | undefined => GOALS.find(g => g.id === id);
export const LIMITS = { title: 44, story: 260, by: 24, turns: [4, 12], trust: [20, 65], cash: [-5, 20], leak: [10, 50], debt: [0, 100], low: [8, 60] } as const;
export const crisesFor = (role: RoleId) => CRISES.filter(c => c.tiers.includes(ROLES[role].tier));
/** Plain text only: no tags, no control marks, no hidden or direction-changing characters. */
export const plain = (t: unknown, n: number): string => typeof t === 'string' ? [...t.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff<>&"`\\]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim() : '';
const num = (v: unknown, [a, b]: readonly [number, number]): number | null => typeof v === 'number' && Number.isInteger(v) && v >= a && v <= b ? v : null;
/** What stops this scenario from being played, in plain words. Empty means it is ready. */
export function faults(m: Made): string[] {
  const out: string[] = []; if ([...m.title].length < 3) out.push('Give it a title.'); if ([...m.story].length < 20) out.push('Tell the player what is wrong, in a sentence or two.'); if (!m.goals.length) out.push('Choose at least one goal.');
  if (new Set(m.goals.map(g => g[0])).size !== m.goals.length) out.push('Two goals ask for the same thing.'); const none = noSuchOffice(m.stateId, m.role as 'ward'); if (none) out.push(`${none}.`);
  for (const [k, n] of m.goals) { const at = k === 'trust' ? m.trust : k.startsWith('svc.') ? m.low[k.slice(4) as Service] : undefined; if (at !== undefined && at >= n) out.push(`"${goalRule(k)!.text(n)}" is already true on the first day. Ask for more.`); } return out;
}
/** Reads a scenario from anywhere: a form, a shared code or the server. Anything strange is refused, never repaired. */
export function readMade(x: unknown): Made | null {
  if (!x || typeof x !== 'object') return null; const o = x as Record<string, unknown>, role = o.role as RoleId, title = plain(o.title, LIMITS.title), story = plain(o.story, LIMITS.story), by = plain(o.by, LIMITS.by);
  if (typeof o.role !== 'string' || !Object.hasOwn(ROLES, o.role) || typeof o.stateId !== 'string' || !STATES.some(s => s.id === o.stateId)) return null;
  const turns = num(o.turns, LIMITS.turns), seed = num(o.seed, [1, 2147483647]), trust = num(o.trust, LIMITS.trust), cash = num(o.cash, LIMITS.cash), leak = num(o.leak, LIMITS.leak), debt = num(o.debt, LIMITS.debt); if (turns === null || seed === null || trust === null || cash === null || leak === null || debt === null || typeof o.thin !== 'boolean') return null;
  if (!Array.isArray(o.crisis) || o.crisis.length > 3 || new Set(o.crisis).size !== o.crisis.length || !Array.isArray(o.goals) || o.goals.length > 3 || !o.low || typeof o.low !== 'object' || Array.isArray(o.low)) return null;
  const fit = new Set(crisesFor(role).map(c => c.id)), crisis: string[] = []; for (const c of o.crisis) { if (typeof c !== 'string' || !fit.has(c)) return null; crisis.push(c); }
  const low: Made['low'] = {}; let n = 0; for (const k of SERVICES) if (Object.hasOwn(o.low, k)) { const v = num((o.low as Record<string, unknown>)[k], LIMITS.low); if (v === null || ++n > 4) return null; low[k] = v; }
  const goals: Made['goals'] = []; for (const g of o.goals) { if (!Array.isArray(g) || g.length !== 2 || typeof g[0] !== 'string') return null; const r = goalRule(g[0]), v = r && num(g[1], [r.min, r.max]); if (!r || v === null || v === undefined) return null; goals.push([r.id, v]); }
  return { title, story, by, role, stateId: o.stateId, turns, seed, crisis, low, trust, cash, leak, debt, thin: o.thin, goals };
}
/** The same scenario always has the same id, whoever holds it. The writer's name is not part of it. */
export const madeId = (m: Made): string => { const t = JSON.stringify({ ...m, by: '' }); return `m${(hashSeed('a' + t) >>> 0).toString(36)}${(hashSeed('b' + t) >>> 0).toString(36)}`; };
export const toChallenge = (m: Made): ChallengeDef => ({ id: madeId(m), role: m.role, title: m.title, brief: m.story, turns: m.turns, stateId: m.stateId, seed: m.seed, crisis: [...m.crisis], setup: { services: { ...m.low }, trust: m.trust, cash: m.cash / 100, leak: m.leak / 100, ...(m.debt ? { debt: m.debt / 100 } : {}), ...(m.thin ? { coalition: 'thin' as const } : {}) }, goal: m.goals.map(([k, n]) => { const r = goalRule(k)!; return { text: r.text(n), test: r.test(n) }; }) });
export const blankMade = (seed: number): Made => ({ title: '', story: '', by: '', role: 'thalaivar', stateId: 'TN', turns: 8, seed, crisis: ['drought'], low: { water: 22 }, trust: 44, cash: 2, leak: 26, debt: 0, thin: false, goals: [['svc.water', 45], ['trust', 60]] });
export const crisisName = (id: string): string => crisisById(id).title;
