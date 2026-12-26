import { childStands } from '../../src/sim/people';
import { describe, expect, it } from 'vitest';
import { newGame, dailyDef, type NewGame } from '../../src/sim/init';
import { apply, cloneState, replay } from '../../src/sim/apply';
import { playQuarter, dice } from '../../scripts/bot';
import { CRISES } from '../../src/sim/content/crises';
import { answerCrisis, crisisOptions, startCrisis } from '../../src/sim/crisis';
import { avgService, trust } from '../../src/sim/core';
import { auction, budgetPlan, fairYield, published, tickBudget } from '../../src/sim/economy';
import { governingSeats } from './helpers';
import { CHALLENGES, ROLES } from '../../src/sim/content/story';
import { powersFor, POWERS } from '../../src/sim/powers';
import { expose, newSecret, openCorruptionCase } from '../../src/sim/shadow';
import { officeCheck, setRole } from '../../src/sim/career';
import { SERVICES, type Action, type GameState, type RoleId } from '../../src/sim/types';
import { rankedScore } from '../../src/sim/legacy';
import { holdVote, whipCount } from '../../src/sim/house';

const base = (o: Partial<NewGame> = {}): NewGame => ({ name: 'Test', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'bridge', seed: 42, hard: 1, mode: 'career', ...o });
const ROLE_IDS = Object.keys(ROLES).filter(r => r !== 'opposition') as RoleId[];
const run = (s: GameState, n: number, style: 'honest' | 'corrupt' | 'random' | 'idle' = 'honest', log?: Action[]) => { const d = dice(9); for (let i = 0; i < n && s.phase !== 'over'; i++) playQuarter(s, style, d, log); return s; };

describe('determinism and ranked checks', () => {
  it('same seed and same actions give exactly the same state', () => { const a: Action[] = [], s = run(newGame(base()), 40, 'random', a), t = newGame(base()); for (const x of a) apply(t, x); expect(JSON.stringify(t)).toBe(JSON.stringify(s)); });
  it('a saved game continues exactly like the original', () => { const s = run(newGame(base({ seed: 7 })), 12), c = JSON.parse(JSON.stringify(s)) as GameState; run(s, 10); run(c, 10); expect(JSON.stringify(c)).toBe(JSON.stringify(s)); });
  it('the score server can replay a ranked run, and tampering is noticed', () => {
    const set = base({ mode: 'challenge', challengeId: 'drywell' }), log: Action[] = [], s = run(newGame(set), 20, 'honest', log), r = replay(set, log); expect(r.ok).toBe(true); expect(r.score).toBe(rankedScore(s).total);
    expect(replay(set, log.slice(0, -1)).ok).toBe(false); expect(replay(set, [{ t: 'vote', billId: 'fake' }, ...log]).ok).toBe(false);
  });
  it('the daily crisis is the same for everyone on a date and differs between dates', () => { expect(dailyDef('2026-12-26')).toEqual(dailyDef('2026-12-26')); const roles = new Set(Array.from({ length: 7 }, (_, i) => dailyDef(`2027-01-0${i + 1}`).role)); expect(roles.size).toBe(7); });
});
describe('every role is playable', () => {
  for (const role of ROLE_IDS) it(`${role}: starts, uses its powers, and survives eight quarters`, () => {
    const s = newGame(base({ role, seed: 11 })); expect(s.me.role).toBe(role); expect(powersFor(s).length).toBeGreaterThanOrEqual(3);
    for (const p of powersFor(s)) { const c = cloneState(s); c.days = 10; c.influence = 60; const r = apply(c, { t: 'power', id: p.id, arg: p.pick === 'service' ? 'water' : undefined }); expect(typeof r.msg).toBe('string'); expect(r.msg.length).toBeGreaterThan(5); }
    if (!['president'].includes(role)) { const bill = apply(s, { t: 'table', problemId: s.problems[0]!.id, title: 'T', clauses: [{ id: role === 'minister' ? 'nurses' : 'waste', level: 2 }], funding: 'account', safeguards: ['audit'] }); expect(bill.ok, bill.msg).toBe(true); expect(apply(s, { t: 'vote', billId: s.bills[0]!.id }).vote).toBeDefined(); }
    else { expect(s.files.length).toBeGreaterThan(0); }
    run(s, 8); expect(['play', 'formation', 'over']).toContain(s.phase); expect(Number.isFinite(trust(s))).toBe(true);
  });
  it('powers respect the office: a Ward Member cannot set a budget, borrow or issue an ordinance', () => { const s = newGame(base()); const alloc = { ...s.budgets.village.alloc }; expect(apply(s, { t: 'budget', tax: 1.1, outlay: .5, alloc }).ok).toBe(false); expect(apply(s, { t: 'auction', amount: 1, years: 10, cut: 9 }).ok).toBe(false); apply(s, { t: 'table', problemId: null, title: 'x', clauses: [{ id: 'waste', level: 1 }], funding: 'account', safeguards: [] }); expect(apply(s, { t: 'ordinance', billId: s.bills[0]!.id }).ok).toBe(false); expect(apply(s, { t: 'power', id: 'reshuffle' }).ok).toBe(false); });
  it('opposition can use RTI, court cases, marches and return through a by-election', () => { const s = newGame(base()); apply(s, { t: 'resign' }); expect(s.me.role).toBe('opposition'); expect(apply(s, { t: 'power', id: 'rti' }).ok).toBe(true); expect(apply(s, { t: 'power', id: 'pil' }).ok).toBe(true); expect(apply(s, { t: 'power', id: 'march' }).ok).toBe(true); let back = false; for (let i = 0; i < 40 && !back; i++) { run(s, 1); back = s.me.role !== 'opposition'; } expect(back).toBe(true); });
});
describe('money', () => {
  it('the account moves by exactly the lines shown', () => { const s = newGame(base({ role: 'cm' })), b = s.budgets.state, plan = budgetPlan(s, 'state').reduce((t, l) => t + l.amount, 0), was = b.cash; s.bonds = s.bonds.map(x => ({ ...x, due: 99 })); tickBudget(s, 'state'); expect(b.cash - was).toBeCloseTo(plan, 4); });
  it('a bond auction never sells more than asked, pays one rate, and adds exactly that debt and cash', () => { for (let seed = 1; seed < 40; seed++) { const s = newGame(base({ role: 'pm', seed })), cash = s.budgets.union.cash, n = s.bonds.length, ask = s.budgets.union.revenue * .05, cut = fairYield(s, 10) + (seed % 5 - 2) * .15, r = auction(s, ask, 10, cut).auction!; expect(r.sold).toBeLessThanOrEqual(ask + 1e-6); expect(r.bids.reduce((t, b) => t + b.won, 0)).toBeCloseTo(r.sold, 4); expect(s.budgets.union.cash - cash).toBeCloseTo(s.bonds.length > n ? r.sold : 0, 4); for (const b of r.bids) if (b.won) expect(b.rate).toBeLessThanOrEqual(cut + 1e-9); } });
  it('published growth arrives late and is later corrected', () => { const s = run(newGame(base()), 6, 'idle'), p = published(s); expect(p.at(-1)!.turn).toBeLessThan(s.turn); expect(p.at(-1)!.revised).toBe(false); expect(p.at(-4)!.revised).toBe(true); });
  it('the player cannot set the repo rate', () => { const s = newGame(base({ role: 'pm' })), r = s.econ.repo; for (const p of POWERS.filter(x => x.roles.includes('pm'))) { s.days = 10; s.influence = 90; apply(s, { t: 'power', id: p.id }); } expect(s.econ.repo).toBe(r); });
});
describe('votes', () => {
  it('votes add up to the seats of the house', () => { for (const role of ['ward', 'councillor', 'mla', 'mp', 'pm', 'cm'] as RoleId[]) { const s = newGame(base({ role, seed: 5 })); apply(s, { t: 'table', problemId: null, title: 'x', clauses: [{ id: 'waste', level: 2 }], funding: 'account', safeguards: [] }); const v = holdVote(s, s.bills[0]!, s.house!); expect(v.yes + v.no + v.abstain, role).toBe(s.house!.seats); for (const b of v.blocs) expect(b.why.length).toBeGreaterThan(0); } });
  it('a Union bill needs both Houses; an amendment needs two-thirds', () => { const s = newGame(base({ role: 'pm', seed: 3 })); expect(s.upper?.seats).toBe(245); apply(s, { t: 'table', problemId: null, title: 'x', clauses: [{ id: 'waste', level: 1 }], funding: 'account', safeguards: ['hearing'], amendment: true }); const w = whipCount(s, s.bills[0]!); expect(w.need).toBeGreaterThanOrEqual(362); const v = apply(s, { t: 'vote', billId: s.bills[0]!.id }).vote!; if (!v.passed) expect(s.bills[0]!.status).toBe('failed'); });
  it('fixing the true cause solves a problem and fixing the wrong one does not', () => {
    const play = (right: boolean) => { const s = newGame(base({ role: 'thalaivar', seed: 21 })); const p = s.problems[0]!; p.def = 'tap'; p.cause = 'cartel'; for (const b of s.house!.blocs) b.mood = 60; apply(s, { t: 'table', problemId: p.id, title: 'x', clauses: [{ id: right ? 'tankers' : 'borewell', level: 3 }], funding: 'account', safeguards: [] }); for (const b of s.house!.blocs) s.bills[0]!.lobby[b.id] = 80; expect(apply(s, { t: 'vote', billId: s.bills[0]!.id }).vote!.passed).toBe(true); run(s, 6, 'idle'); return s.problems.find(x => x.id === p.id); };
    expect(play(true)?.status).toBe('solved'); expect(play(false)?.status).not.toBe('solved');
  });
  it('an ordinance lapses if the house never approves it', () => { const s = newGame(base({ role: 'cm', seed: 8 })); apply(s, { t: 'table', problemId: null, title: 'x', clauses: [{ id: 'nurses', level: 2 }], funding: 'account', safeguards: [] }); expect(apply(s, { t: 'ordinance', billId: s.bills[0]!.id }).ok).toBe(true); const n = s.delayed.filter(d => d.billId === s.bills[0]!.id).length; expect(n).toBeGreaterThan(0); run(s, 2, 'idle'); expect(s.bills[0]!.status).toBe('lapsed'); expect(s.delayed.some(d => d.billId === s.bills[0]!.id)).toBe(false); });
});
describe('every crisis is survivable', () => {
  for (const c of CRISES) it(`${c.id}: any answer, even broke and with no days left, leaves the game playable`, () => {
    for (const t of c.tiers) for (const exec of [true, false]) { const role = ({ village: ['thalaivar', 'ward'], city: ['mayor', 'councillor'], state: ['cm', 'mla'], union: ['pm', 'mp'] } as const)[t][exec ? 0 : 1]; const n = newGame(base({ role, seed: 77 })); n.crisis = null; startCrisis(n, c.id); const k = crisisOptions(n).length; for (let i = 0; i < k; i++) { const s = cloneState(n); s.days = 0; s.influence = 0; s.budgets[t].cash = -.2 * s.budgets[t].revenue; const r = answerCrisis(s, i); expect(r.ok, `${role} ${i}`).toBe(true); run(s, 6); expect(s.phase === 'play' || s.phase === 'formation').toBe(true); expect(avgService(s.areas[s.me.tier])).toBeGreaterThan(8); } }
  });
  it('ignoring every crisis for a full career still reaches an ending', () => { const s = run(newGame(base({ seed: 99 })), 170, 'idle'); expect(s.phase).toBe('over'); expect(s.legacy!.epilogue.length).toBeGreaterThan(1); });
});
describe('corruption', () => {
  it('a bribe brings cash, a secret and later harm', () => { const s = newGame(base()); s.offer = { def: 'sand', company: 'Neelambari Minerals', amount: .04 }; const n = s.delayed.length; expect(apply(s, { t: 'offer', how: 'accept' }).ok).toBe(true); expect(s.black).toBeCloseTo(.04); expect(s.secrets.length).toBe(1); expect(s.delayed.length).toBe(n + 1); });
  it('getting caught opens a case; conviction bars you, then the bar ends', () => { let seen = false; for (let seed = 1; seed < 30 && !seen; seed++) { const s = newGame(base({ role: 'mla', seed })); const x = newSecret(s, 'me', 'Test', 40, 90); expose(s, x, 'Diary.'); s.cases[0]!.strength = 100; expect(s.cases[0]!.kind).toBe('corruption'); run(s, 7, 'idle'); if (s.cases[0]!.status === 'lost') { seen = true; expect(s.me.role).toBe('opposition'); expect(s.me.banned).toBeGreaterThan(s.turn); expect(officeCheck(s, 'mla').ok).toBe(false); s.turn = s.me.banned + 1; expect(officeCheck(s, 'mla').why).not.toMatch(/Barred/); } } expect(seen).toBe(true); });
  it('secrets do leak in the long run', () => { let c = 0; for (let i = 0; i < 20; i++) { const s = newGame(base({ seed: 300 + i })); newSecret(s, 'me', 'x', 1, 70); run(s, 19, 'idle'); if (s.stats.caught) c++; } expect(c).toBeGreaterThan(5); expect(c).toBeLessThan(20); });
  it('changing party as an MLA costs the seat', () => { const s = newGame(base({ role: 'mla' })); expect(apply(s, { t: 'join', partyId: 'kite' }).ok).toBe(true); expect(s.me.role).toBe('opposition'); });
  it('confession makes the case weaker than being caught', () => { const a = newGame(base({ role: 'cm' })), b = cloneState(a); const x = newSecret(a, 'me', 'x', 5, 60), y = newSecret(b, 'me', 'x', 5, 60); apply(a, { t: 'secret', how: 'confess', id: x.id }); expose(b, y, 'd'); expect(a.cases[0]!.strength).toBeLessThan(b.cases[0]!.strength); openCorruptionCase(a, x); });
});
describe('President', () => {
  it('cannot return a money bill and must sign a bill that comes back', () => { const s = newGame(base({ role: 'president', seed: 6 })); s.files = [{ id: 'f1', def: 'finance', flawed: true, checked: [], sentBack: false, turn: 0 }, { id: 'f2', def: 'land', flawed: true, checked: [], sentBack: true, turn: 0 }]; expect(apply(s, { t: 'file', id: 'f1', how: 'return' }).ok).toBe(false); const c = s.constitution; expect(apply(s, { t: 'file', id: 'f2', how: 'assent' }).ok).toBe(true); expect(s.constitution).toBeGreaterThanOrEqual(c); expect(s.house).toBeNull(); });
});
describe('careers', () => {
  it('losing an election puts you in opposition', () => { let n = 0; for (let i = 0; i < 25; i++) { const s = newGame(base({ seed: 500 + i })); for (const g of Object.keys(s.areas.village.groups)) (s.areas.village.groups as Record<string, number>)[g] = 20; run(s, 21, 'idle'); if (s.lastElection && !s.lastElection.won) { n++; expect(s.me.offices.some(o => o.role === 'opposition')).toBe(true); expect(s.lastElection.why.length).toBeGreaterThan(1); } } expect(n).toBeGreaterThan(20); });
  it('the child grows up and returns as a rival at 21 and leads a party at 25, with memories of what you did', () => { const s = run(newGame(base({ seed: 12 })), 49); expect(childStands(s, 'thalaivar')).toBe(true); expect(childStands(s, 'mla')).toBe(false); run(s, 21); expect(s.parties.some(p => p.leaderId === s.child!.polId)).toBe(true); expect(s.child!.rival).toBe(true); expect(s.child!.log.length).toBeGreaterThan(1); expect(s.pols.some(p => p.id === s.child!.polId)).toBe(true); expect(s.citizens.find(c => c.child)!.age).toBeGreaterThanOrEqual(25); });
  it('how you treat the child changes who they become', () => { const go = (i: number) => { const s = newGame(base({ seed: 4 })); for (let q = 0; q < 34; q++) { if (s.childEvent) apply(s, { t: 'child', option: i }); if (s.crisis) apply(s, { t: 'crisis', option: 0 }); apply(s, { t: 'end' }); } return s.child!.stance; }; expect(go(0)).toBeGreaterThan(go(1) + 15); });
  it('a government that loses its majority faces a confidence vote', () => { const s = newGame(base({ role: 'cm', seed: 15 })); s.house!.gov = [s.me.partyId]; for (const b of s.house!.blocs) if (b.partyId !== s.me.partyId) b.mood = -40; expect(governingSeats(s)).toBeLessThan(118); run(s, 2, 'idle'); expect(s.me.role).toBe('opposition'); expect(s.me.seat).toBe(true); });
  it('every logged change has a reason', () => { const s = run(newGame(base({ seed: 31 })), 40); expect(s.log.length).toBeGreaterThan(100); for (const l of s.log) { expect(l.why.length).toBeGreaterThan(3); expect(l.what.length).toBeGreaterThan(2); expect(Number.isFinite(l.delta)).toBe(true); } });
  it('numbers stay finite and in range over 25 long careers', () => { for (let i = 0; i < 25; i++) { const s = run(newGame(base({ seed: i * 101, hard: i % 2 ? 2 : 1, stateId: ['UP', 'SK', 'KL', 'RJ', 'GA'][i % 5]! })), 170, (['honest', 'corrupt', 'random'] as const)[i % 3]); expect(s.phase).toBe('over'); for (const t of ['village', 'city', 'state', 'union'] as const) { for (const k of SERVICES) { const v = s.areas[t].services[k]; expect(v >= 0 && v <= 100).toBe(true); } expect(Number.isFinite(s.budgets[t].cash)).toBe(true); expect(s.budgets[t].revenue).toBeGreaterThan(0); } expect(JSON.stringify(s).length).toBeLessThan(400000); } });
  it('switching role keeps old offices on record', () => { const s = newGame(base()); setRole(s, 'mla', 'state', true); expect(s.me.offices.map(o => o.role)).toEqual(['ward', 'mla']); });
  it('all ranked challenges end after their set number of quarters', () => { for (const c of CHALLENGES) { const s = run(newGame(base({ mode: 'challenge', challengeId: c.id })), 30); expect(s.phase, c.id).toBe('over'); expect(s.turn).toBe(c.turns); const r = rankedScore(s); expect(r.total).toBeGreaterThan(0); expect(r.total).toBeLessThanOrEqual(10000); } });
});

describe('every result is explained', () => {
  it('still gives reasons in the report after the log is full', () => {
    const s = newGame({ name: 'Long', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 5, hard: 1, mode: 'career' }); for (let i = 0; i < 420; i++) s.log.push({ turn: 0, what: 'Old', delta: 1, why: 'Old news' });
    apply(s, { t: 'end' }); expect(s.report!.lines.length).toBeGreaterThan(3); expect(s.report!.lines.some(l => l.why === 'Old news')).toBe(false);
  });
});
