import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { CLAUSES } from '../../src/sim/content/clauses';
import { PROBLEMS } from '../../src/sim/content/problems';
import { CRISES } from '../../src/sim/content/crises';
import { CHALLENGES, CHILD_EVENTS, COMPANIES, FILES, OFFERS, PARTIES, ROLES, BIDDERS, PAPERS } from '../../src/sim/content/story';
import { STATES, isUT } from '../../src/sim/content/states';
import { POOLS } from '../../src/sim/content/names';
import { LOK_SABHA, NATIONAL_PARTIES, STATES_REAL, UNION, SOURCES, CHECKED_ON, NOTES } from '../../src/real/realIndia';
import type { Fx } from '../../src/sim/types';

const files = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
const hurts = (fx?: Fx): boolean => !!fx && (Object.values(fx.svc ?? {}).some(v => v! < 0) || Object.values(fx.grp ?? {}).some(v => v! < 0) || (fx.cash ?? 0) < 0 || (fx.integrity ?? 0) < 0 || (fx.influence ?? 0) < 0 || (fx.standing ?? 0) < 0 || (fx.mood ?? 0) < 0 || (fx.leak ?? 0) > 0 || (fx.press ?? 0) > 0 || Object.entries(fx.econ ?? {}).some(([k, v]) => ['inflation', 'bank', 'usd', 'yield'].includes(k) ? v! > 0 : v! < 0));

describe('separation of real and invented', () => {
  it('the simulation never imports the Real India section, the clock or unseeded randomness', () => {
    for (const f of files('src/sim')) { const t = readFileSync(f, 'utf8'); expect(t, f).not.toMatch(/real\/realIndia/); expect(t, f).not.toMatch(/Math\.random|Date\.now|new Date\(/); expect(t, f).not.toMatch(/\bdocument\.|\bwindow\.|localStorage|from 'three'/); }
  });
  it('no real office-holder or real party name appears in gameplay content', () => {
    const text = files('src/sim').map(f => readFileSync(f, 'utf8')).join('\n');
    const real = [...UNION.map(u => u[1]), ...STATES_REAL.flatMap(r => [r[1], r[4].replace(/ \(.*/, '')]), ...NATIONAL_PARTIES, ...LOK_SABHA.map(l => l[0]).filter(n => !/seats|Independents|Vacant/.test(n))];
    for (const n of real) expect(text.includes(n), n).toBe(false);
  });
  it('invented name pools cannot produce a real office-holder', () => {
    const real = new Set([...UNION.map(u => u[1]), ...STATES_REAL.flatMap(r => [r[1], r[4]])].map(x => x.toLowerCase()));
    for (const p of Object.values(POOLS)) for (const f of [...p.f, ...p.m]) for (const l of p.last) expect(real.has(`${f} ${l}`.toLowerCase())).toBe(false);
  });
  it('real data is sourced, dated and adds up', () => {
    expect(CHECKED_ON).toMatch(/2026/); expect(LOK_SABHA.reduce((t, x) => t + x[1], 0)).toBe(543); expect(STATES_REAL.length).toBe(31);
    for (const n of NOTES) expect(SOURCES.some(s => s.id === n.src)).toBe(true); for (const s of SOURCES) expect(s.url).toMatch(/^https:\/\//);
  });
  it('state seat numbers add up to the Lok Sabha', () => { expect(STATES.length).toBe(36); expect(STATES.filter(s => isUT(s.id)).length).toBe(8); expect(STATES.reduce((t, s) => t + s.mp, 0)).toBe(543); expect(STATES.reduce((t, s) => t + s.rs, 0) + 12).toBe(245); });
});
describe('no easy choices', () => {
  it('every crisis option costs something, now or later', () => { for (const c of CRISES) for (const o of c.options) expect(hurts(o.fx) || hurts(o.later?.fx) || hurts(o.risk?.fx), `${c.id}: ${o.label}`).toBe(true); });
  it('every crisis has at least three answers and one that needs no money', () => { for (const c of CRISES) { expect(c.options.length, c.id).toBeGreaterThanOrEqual(3); expect(c.options.some(o => (o.fx.cash ?? 0) >= 0), c.id).toBe(true); } });
  it('every policy clause has a catch and at least one real cost', () => { for (const c of CLAUSES) { expect(c.catch.length).toBeGreaterThan(8); expect(c.cap > 0 || c.year > 0 || hurts(c.now), c.id).toBe(true); } });
  it('no child-event answer is free of a price', () => { for (const e of CHILD_EVENTS) for (const o of e.options) expect(hurts(o.fx) || o.stance < 0, `${e.id}: ${o.label}`).toBe(true); });
  it('taking a bribe always hurts people later', () => { for (const o of OFFERS) expect(hurts(o.later.fx), o.id).toBe(true); });
});
describe('content is complete', () => {
  it('every cause can be fixed by at least one clause in every tier where it appears', () => { for (const p of PROBLEMS) for (const c of p.causes) { for (const id of c.fix) expect(CLAUSES.some(x => x.id === id), `${p.id}/${c.id}: ${id}`).toBe(true); for (const t of p.tiers) expect(c.fix.some(id => CLAUSES.find(x => x.id === id)!.tiers.includes(t)), `${p.id}/${c.id} in ${t}`).toBe(true); } });
  it('each problem has three different causes with three kinds of evidence', () => { for (const p of PROBLEMS) { expect(p.causes.length).toBe(3); for (const c of p.causes) for (const k of ['voice', 'site', 'papers'] as const) expect(c[k].length).toBeGreaterThan(10); } });
  it('ids are unique', () => { for (const l of [CLAUSES, PROBLEMS, CRISES, OFFERS, FILES, CHALLENGES]) expect(new Set(l.map(x => x.id)).size).toBe(l.length); });
  it('ranked challenges cover every office', () => { const r = new Set(CHALLENGES.map(c => c.role)); for (const id of Object.keys(ROLES)) if (id !== 'opposition') expect(r.has(id as never), id).toBe(true); });
  it('invented names are long enough to be distinctive', () => { for (const n of [...COMPANIES, ...PARTIES.map(p => p.name), ...BIDDERS, ...PAPERS.map(p => p.name)]) expect(n.split(' ').length).toBeGreaterThan(1); });
});
