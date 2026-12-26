import { describe, expect, it } from 'vitest';
import { challengeDef, migrate, newGame, VERSION, type NewGame } from '../../src/sim/init';
import { rankedScore } from '../../src/sim/legacy';
import { CHALLENGES, ROLES } from '../../src/sim/content/story';
import { OFFICES } from '../../src/sim/career';
import { opponents } from '../../src/sim/election';
import { tickChild } from '../../src/sim/people';
import { apply, cloneState, replay } from '../../src/sim/apply';
import { dice, playQuarter } from '../../scripts/bot';
import { blame, branch, causeOf, reach, totals } from '../../src/sim/cause';
import { callById, CALLS, RUMOURS, rumourById } from '../../src/sim/content/calls';
import { answerRumour, purse, ringPhones, startRumour } from '../../src/sim/life';
import { chiefRival, debateQuestions, habits, mark, tickStudy } from '../../src/sim/study';
import { planDay } from '../../src/sim/walk';
import { readPlan, startCrisis } from '../../src/sim/crisis';
import { CRISES } from '../../src/sim/content/crises';
import { problemById } from '../../src/sim/content/problems';
import { advise } from '../../src/sim/idea';
import { modern, valid } from '../../src/services/save';
import { IDEAS } from './ideas100';
import { SERVICES, SERVICE_NAME, type Action, type GameState, type Tier } from '../../src/sim/types';
import { outlook } from '../../src/sim/outlook';
import { backTo, timeline } from '../../src/sim/rewind';

const base = (o: Partial<NewGame> = {}): NewGame => ({ name: 'Test', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'bridge', seed: 42, hard: 1, mode: 'career', ...o });
const say = (s: GameState, text: string, problemId: string | null = null) => { const a = advise(text, s.me.tier); expect(a.ok, text).toBe(true); return apply(s, { t: 'table', problemId, title: text.slice(0, 60), clauses: a.ids, funding: 'account', safeguards: a.reading.safeguards, say: text }); };
const pass = (s: GameState) => { const b = s.bills.at(-1)!; for (const h of [s.house, s.upper]) for (const x of h?.blocs ?? []) { x.mood = 60; b.lobby[x.id] = 90; } return apply(s, { t: 'vote', billId: b.id }); };

describe('the first morning', () => {
  const start = (seed = 5) => newGame(base({ first: true, partyId: 'ind', seed }));
  it('is one street, one tap and one lock, and nothing else', () => { const s = start(); expect(s.first).toBe(1); expect(s.problems.length).toBe(1); expect(s.problems[0]!.def).toBe('lowtap'); expect(s.calls.length).toBe(0); expect(s.crisis).toBeNull(); expect(apply(s, { t: 'end' }).ok).toBe(false); expect(apply(s, { t: 'rest', how: 'rest' }).ok).toBe(false); });
  for (const [text, works] of [['Break the lock and give the key to the women of the street', true], ['Remove the lock', true], ['Open the valve', true], ['Fine the tanker owner who locked it', true], ['Let the women\'s group run the tap', true], ['File a police case against the man who locked the valve', true], ['Check the valve every morning', true], ['பூட்டை உடையுங்கள்', true], ['குழாயை சரி செய்யுங்கள்', true], ['ताला तोड़ो और नल चालू करो', true], ['taala todo', true], ['pootta odachu thanni vidunga', true], ['Dig a new borewell', false], ['Build a water tank', false], ['Give every house a tap', false]] as const) it(`"${text}" ${works ? 'brings the water back' : 'does not touch the lock'}`, () => {
    for (let seed = 1; seed < 9; seed++) { const s = start(seed), p = s.problems[0]!; expect(say(s, text, p.id).ok).toBe(true); const v = apply(s, { t: 'vote', billId: s.bills[0]!.id }); expect(v.ok, `seed ${seed}: ${v.msg}`).toBe(true); expect(s.problems[0]!.status, `seed ${seed}`).toBe(works ? 'solved' : 'open'); expect(s.first).toBe(works ? 2 : 1); }
  });
  it('a second try is always possible after a wrong answer', () => { const s = start(), id = s.problems[0]!.id; say(s, 'Build a water tank', id); apply(s, { t: 'vote', billId: s.bills[0]!.id }); expect(say(s, 'Open the valve', id).ok).toBe(true); apply(s, { t: 'vote', billId: s.bills[1]!.id }); expect(s.first).toBe(2); });
  it('the law, the child and the map of causes go with you to the place you choose', () => {
    const s = start(), kid = s.child!.name; say(s, 'Remove the lock', s.problems[0]!.id); apply(s, { t: 'vote', billId: s.bills[0]!.id }); const water = causeOf(s, s.bills[0]!.via!.at(-1)!)!; expect(water.text).toContain('voted');
    const go: Action = { t: 'settle', name: 'Kavitha', g: 'f', look: 3, stateId: 'PB', background: 'farmer', partyId: 'river', hard: 1, place: { state: 'PB', district: 'Ludhiana', name: 'Test Pind', kind: 'village', ward: 4, code: 1, start: 'ward', village: 'Test Pind' } }; const r = apply(s, go); expect(r.ok, r.msg).toBe(true);
    expect(s.first).toBe(0); expect(s.me.name).toBe('Kavitha'); expect(s.areas.village.name).toBe('Test Pind'); expect(s.child!.name).toBe(kid); expect(s.child!.stance).toBeGreaterThan(10); expect(s.bills[0]!.status).toBe('passed'); expect(s.child!.log.some(l => l.c && causeOf(s, l.c))).toBe(true); expect(new Set(s.web.map(c => c.id)).size).toBe(s.web.length); expect(apply(s, go).ok).toBe(false);
    for (let i = 0; i < 6; i++) playQuarter(s, 'honest', dice(3)); expect(s.turn).toBeGreaterThanOrEqual(6);
  });
});

describe('ideas become laws', () => {
  it('all 100 ideas can be tabled and voted, or are refused with a reason and another way', () => {
    const role: Record<Tier, NewGame['role']> = { village: 'thalaivar', city: 'mayor', state: 'cm', union: 'pm' }; let laws = 0;
    for (const [tier, text] of IDEAS) { const s = newGame(base({ role: role[tier as Tier], seed: 11 })), a = advise(text, tier as Tier); if (!a.ok) { expect(a.line.length).toBeGreaterThan(20); expect(a.ways.length, text).toBeGreaterThan(0); continue; } const r = say(s, text); expect(r.ok, `${text}: ${r.msg}`).toBe(true); const v = pass(s); expect(v.ok, text).toBe(true); laws++; for (let i = 0; i < 9; i++) playQuarter(s, 'honest', dice(4)); expect(Number.isFinite(s.budgets[tier as Tier].cash), text).toBe(true); }
    expect(laws).toBeGreaterThan(70);
  });
  it('a step no court would allow is stopped the same evening, and the rest of the law goes on', () => {
    const s = newGame(base({ role: 'cm' })), a = advise('Stop all newspapers that criticise me and build a hospital', 'state'); expect(a.level).toBe('stop'); say(s, 'Stop all newspapers that criticise me and build a hospital'); pass(s); const b = s.bills.at(-1)!; expect(b.status).toBe('passed'); expect(b.dropped.length).toBe(1); expect(b.clauses.length).toBe(1); expect(s.web.some(c => c.k === 'court')).toBe(true); expect(s.log.some(l => l.what === 'Constitution' && l.delta < 0)).toBe(true);
  });
  it('the same sentence never turns out exactly the same way, but stays inside the range it promised', () => { const seen = new Set<number>(); for (let seed = 1; seed < 12; seed++) { const s = newGame(base({ role: 'cm', seed })); say(s, 'Build 50 new hospitals'); pass(s); const k = s.bills.at(-1)!.clauses[0]!.k!; expect(k).toBeGreaterThan(.4); expect(k).toBeLessThan(1.6); seen.add(Math.round(k * 1000)); } expect(seen.size).toBeGreaterThan(8); });
});

describe('a crisis in your own words', () => {
  const at = (id: string, role: NewGame['role'] = 'thalaivar') => { const s = newGame(base({ role, seed: 21 })); s.crisis = null; startCrisis(s, id); return s; };
  it('a fitting plan helps more than one that has nothing to do with it', () => { const s = at('flood'); const good = readPlan(s, 'Open the school as a shelter and bring boats'), bad = readPlan(s, 'Build a cricket stadium'); expect(good.ok && bad.ok).toBe(true); expect(good.fit).toBeGreaterThan(bad.fit + .25); });
  it('an illegal plan is refused with a lawful way instead', () => { const s = at('flood'), p = readPlan(s, 'Help only people of my religion'); expect(p.ok).toBe(false); expect(p.ways.length).toBeGreaterThan(0); expect(apply(s, { t: 'crisis', option: 0, say: 'Help only people of my religion' }).ok).toBe(false); expect(s.crisis).not.toBeNull(); });
  it('every crisis can be answered with a sentence and the game goes on', () => { for (const c of CRISES) { const s = at(c.id, c.tiers[0] === 'village' ? 'thalaivar' : c.tiers[0] === 'city' ? 'mayor' : c.tiers[0] === 'state' ? 'cm' : 'pm'); const r = apply(s, { t: 'crisis', option: 0, say: 'Give food and money to every family that was hurt' }); expect(r.ok, `${c.id}: ${r.msg}`).toBe(true); expect(s.crisis).toBeNull(); expect(s.crisisLog.at(-1)!.def).toBe(c.id); } });
});

describe('the web of causes', () => {
  it('every number a decision moves is written on its knot, and later events point back to it', () => {
    const s = newGame(base({ role: 'cm', seed: 9 })); say(s, 'Repair all government hospitals'); pass(s); const law = s.bills.at(-1)!, knot = law.via!.at(-1)!; for (let i = 0; i < 7; i++) playQuarter(s, 'honest', dice(2)); const b = branch(s, law.c!)!; expect(reach(b)).toBeGreaterThan(2); expect(totals(b).Health ?? 0).toBeGreaterThan(1); expect(s.web.some(c => c.from.includes(knot))).toBe(true);
  });
  it('ids are unique, sorted, and every parent is older than its child', () => { for (let seed = 1; seed < 7; seed++) { const s = newGame(base({ seed })), d = dice(seed); for (let i = 0; i < 60 && s.phase !== 'over'; i++) playQuarter(s, seed % 2 ? 'random' : 'honest', d); for (let i = 1; i < s.web.length; i++) expect(s.web[i]!.id).toBeGreaterThan(s.web[i - 1]!.id); for (const c of s.web) for (const f of c.from) expect(f).toBeLessThan(c.id); expect(s.web.length).toBeLessThanOrEqual(300); expect(s.cur).toBe(0); } });
  it('a refused action leaves no trace', () => { const s = newGame(base()), a = JSON.stringify(s); expect(apply(s, { t: 'power', id: 'nothing' }).ok).toBe(false); expect(apply(s, { t: 'vote', billId: 'none' }).ok).toBe(false); expect(apply(s, { t: 'call', id: 'none', option: 0 }).ok).toBe(false); expect(JSON.stringify(s)).toBe(a); });
  it('an election names the decisions that moved people most', () => { const s = newGame(base({ seed: 3 })), d = dice(5); for (let i = 0; i < 30 && !s.lastElection; i++) playQuarter(s, 'honest', d); const v = s.web.filter(c => c.k === 'vote' && /wins|loses/.test(c.text)).at(-1)!; expect(v).toBeTruthy(); expect(v.from.length).toBeGreaterThan(0); expect(blame(s, /Trust/, 1, 0).length).toBeGreaterThan(0); });
});

describe('phones, rumours, tiredness and home', () => {
  it('every call can be answered every way, and missed', () => { for (const c of CALLS) for (let i = 0; i <= c.a.length; i++) { const s = newGame(base({ role: c.tiers?.includes('village') === false ? 'cm' : 'thalaivar' })); s.calls = [{ id: 'h1', def: c.id, from: c.from }]; const r = i < c.a.length ? apply(s, { t: 'call', id: 'h1', option: i }) : apply(s, { t: 'end' }); expect(r.ok, `${c.id} ${i} ${r.msg}`).toBe(true); expect(r.msg).not.toMatch(/\{\w\}/); expect(s.calls.some(x => x.id === 'h1')).toBe(false); } });
  it('no answer to a call is free', () => { for (const c of CALLS) { expect(c.a.length, c.id).toBeGreaterThan(1); for (const o of c.a) expect(!!o.fx || !!o.stress || !!o.family || !!o.days, `${c.id}: ${o.label}`).toBe(true); } });
  it('phones do ring, and not always with the same voice', () => { const seen = new Set<string>(); for (let seed = 1; seed < 40; seed++) { const s = newGame(base({ seed })); s.turn = 4; ringPhones(s); for (const c of s.calls) seen.add(c.def); } expect(seen.size).toBeGreaterThan(12); });
  it('denying something true makes it worse; owning up works; denying a lie works', () => { const go = (real: boolean, how: 'facts' | 'own') => { const s = newGame(base()), r = startRumour(s, 'smear')!; r.real = real; r.belief = 50; answerRumour(s, r.id, how); return r.belief; }; expect(go(true, 'facts')).toBeGreaterThan(50); expect(go(true, 'own')).toBeLessThan(20); expect(go(false, 'facts')).toBeLessThan(25); });
  it('rumours fade, and a full career never piles them up', () => { const s = newGame(base({ seed: 8 })), d = dice(8); let most = 0; for (let i = 0; i < 80 && s.phase !== 'over'; i++) { playQuarter(s, 'idle', d); most = Math.max(most, s.rumours.length); } expect(most).toBeLessThanOrEqual(5); for (const r of RUMOURS) expect(rumourById(r.id)).toBe(r); });
  it('working without rest ends in hospital, and rest prevents it', () => { const go = (rest: boolean) => { const s = newGame(base({ seed: 14 })); let sick = 0; for (let i = 0; i < 24 && s.phase !== 'over'; i++) { if (s.phase === 'play') { if (rest) { apply(s, { t: 'rest', how: 'rest' }); apply(s, { t: 'rest', how: 'home' }); } else apply(s, { t: 'rest', how: 'late' }); s.days = rest ? 4 : 0; } apply(s, { t: 'end' }); sick += Number(s.used.includes('sick')); } return { sick, stress: s.stress }; }; expect(go(false).sick).toBeGreaterThan(0); expect(go(true).sick).toBe(0); });
  it('bad public water, health and roads take money out of a poor family\'s month', () => { const s = newGame(base()), c = s.people.find(x => x.g === 'workers' && x.band === 0)!; const at = (v: number) => { for (const k of ['water', 'health', 'roads', 'power'] as const) s.areas.village.services[k] = v; return purse(s, c); }; const bad = at(20), good = at(80); expect(good.left - bad.left).toBeGreaterThan(1000); const p = bad; expect(p.income - p.food - p.water - p.health - p.travel - p.power - p.rent).toBeGreaterThan(p.left); });
});

describe('the rival who studies you', () => {
  it('notices a habit and speaks about it', () => { const s = newGame(base({ seed: 4 })); s.turn = 6; for (let i = 0; i < 4; i++) mark(s, 'tax'); let said = false; for (let i = 0; i < 25 && !said; i++) { mark(s, 'tax'); tickStudy(s); said = s.news.some(n => n.head.includes('Count the new charges')); } expect(habits(s)[0]!.h.id).toBe('taxes'); expect(said).toBe(true); expect(chiefRival(s)).toBeTruthy(); });
  it('changing how you work makes the habit fade', () => { const s = newGame(base()); s.turn = 3; mark(s, 'tax', 5); mark(s, 'talk', 9); for (let i = 0; i < 16; i++) { mark(s, 'talk', 2); tickStudy(s); } expect(habits(s).some(h => h.h.id === 'taxes')).toBe(false); });
  it('a debate asks three questions from your own record and moves the race once', () => { const s = newGame(base({ seed: 6 })); for (let i = 0; i < 24 && !s.campaign; i++) { s.crisis = null; s.days = 10; if (!apply(s, { t: 'contest', office: 'ward', partyId: 'ind' }).ok) apply(s, { t: 'end' }); } expect(s.campaign, 'race').toBeTruthy(); const q = debateQuestions(s); expect(q.length).toBe(3); for (const x of q) { expect(x.replies.length).toBe(3); expect(x.text).not.toMatch(/undefined|\{/); } const m = s.campaign!.momentum; expect(apply(s, { t: 'debate', picks: [0, 0, 0] }).ok).toBe(true); expect(s.campaign!.momentum).not.toBe(m); expect(apply(s, { t: 'debate', picks: [0, 0, 0] }).ok).toBe(false); });
});

describe('a day under your own law', () => {
  it('walks five stops in order, costs a day, and can reveal the true cause', () => {
    let told = 0; for (let seed = 1; seed < 12; seed++) { const s = newGame(base({ role: 'thalaivar', seed })), p = s.problems[0]!, d = problemById(p.def), wrong = d.causes.find(c => c.id !== p.cause && !c.fix.some(f => d.causes.find(x => x.id === p.cause)!.fix.includes(f))); if (!wrong) continue; const r = apply(s, { t: 'table', problemId: p.id, title: 'Wrong way', clauses: [{ id: wrong.fix.find(f => !d.causes.find(x => x.id === p.cause)!.fix.includes(f))!, level: 2 }], funding: 'account', safeguards: [] }); if (!r.ok) continue; pass(s); const b = s.bills.at(-1)!; if (b.status !== 'passed') continue; const day = planDay(s, b); expect(day.stops.length).toBe(5); for (let i = 1; i < 5; i++) expect(day.stops[i]!.hour).toBeGreaterThan(day.stops[i - 1]!.hour); const days = s.days, clues = p.clues.length; const w = apply(s, { t: 'walk', billId: b.id }); expect(w.ok, w.msg).toBe(true); expect(s.days).toBe(days - 1); if (p.clues.length > clues) { told++; expect(p.clues.at(-1)!.causeId).toBe(p.cause); } expect(apply(s, { t: 'walk', billId: b.id }).ok).toBe(false); } expect(told).toBeGreaterThan(0);
  });
});

describe('old saves and replays', () => {
  it('a version 1 save opens, keeps its story and plays on', () => {
    const s = newGame(base({ seed: 77 })), d = dice(1); for (let i = 0; i < 10; i++) playQuarter(s, 'honest', d); const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>; old.v = 1; for (const k of ['web', 'cur', 'causes', 'stress', 'family', 'calls', 'rumours', 'people', 'study', 'first', 'practice', 'place']) delete old[k]; for (const list of ['delayed', 'bills', 'promises', 'secrets', 'cases', 'problems', 'news', 'log']) for (const x of old[list] as Record<string, unknown>[]) delete x.c;
    const file = { v: 1, at: 0, setup: base({ seed: 77 }), state: old, actions: null, undo: null }; expect(valid(file)).toBe(true); const m = modern(file as never); expect(m.v).toBe(VERSION); expect(m.old).toBe(true); expect(m.state.me.name).toBe(s.me.name); expect(m.state.turn).toBe(s.turn); expect(m.state.people.length).toBe(18); for (let i = 0; i < 12 && m.state.phase !== 'over'; i++) playQuarter(m.state, 'honest', d); expect(m.state.turn).toBeGreaterThan(s.turn + 8); expect(migrate(m.state)).toBe(m.state);
  });
  it('a career with every new move replays to exactly the same state', () => { const setup = base({ seed: 1234, first: true, partyId: 'ind' }), s = newGame(setup), log: Action[] = [], go = (a: Action) => { const r = apply(s, a); if (r.ok) log.push(a); return r; }; const a = advise('Open the valve', 'village'); go({ t: 'table', problemId: s.problems[0]!.id, title: 'Open the valve', clauses: a.ids, funding: 'account', safeguards: [], say: 'Open the valve' }); go({ t: 'vote', billId: s.bills[0]!.id }); go({ t: 'settle', name: 'A', g: 'f', look: 2, stateId: 'KL', background: 'teacher', partyId: 'bridge', hard: 2, place: null }); const d = dice(77); for (let i = 0; i < 45 && s.phase !== 'over'; i++) playQuarter(s, i % 3 ? 'honest' : 'random', d, log); const r = replay(setup, log); expect(JSON.stringify(r.state)).toBe(JSON.stringify(s)); });
  it('careers with random new moves keep every number in range', () => { for (let i = 0; i < 12; i++) { const s = newGame(base({ seed: 500 + i, hard: i % 2 ? 2 : 1 })), d = dice(i + 1); for (let q = 0; q < 90 && s.phase !== 'over'; q++) playQuarter(s, 'random', d); for (const v of [s.stress, s.family, s.integrity, s.influence]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100); } for (const c of s.people) { expect(Number.isFinite(c.income)).toBe(true); expect(c.income).toBeGreaterThan(1500); expect(c.debt).toBeLessThanOrEqual(14); } expect(JSON.stringify(s).length).toBeLessThan(420000); expect(JSON.stringify(cloneState(s))).not.toMatch(/null,"why"/); } });
  it('a refused move never changes anything, so ranked replays always match', () => {
    for (let k = 0; k < 8; k++) { const s = newGame(base({ seed: 900 + k })), d = dice(k + 3); for (let i = 0; i < 40 && s.phase !== 'over'; i++) { playQuarter(s, i % 3 ? 'honest' : 'random', d); if (i % 2) continue; const tries = [...s.bills.slice(-1).flatMap(b => [{ t: 'vote', billId: b.id }, ...(s.house?.blocs ?? []).slice(0, 2).flatMap(x => ['argue', 'concede', 'favour', 'pressure', 'bribe'].map(how => ({ t: 'lobby', billId: b.id, blocId: x.id, how })))]), ...['rti', 'pil', 'gramsabha', 'horse', 'joint', 'visit', 'wardfund', 'question'].map(id => ({ t: 'power', id })), ...s.problems.slice(-1).flatMap(p => [{ t: 'investigate', id: p.id, method: 'audit' }, { t: 'table', problemId: p.id, title: '', clauses: [{ id: 'pipes', level: 2 }], funding: 'borrow', safeguards: ['hearing'] }]), { t: 'contest', office: 'cm' }, { t: 'contest', office: 'ward' }, { t: 'auction', amount: 1e9, years: 10, cut: 1 }, { t: 'rest', how: 'late' }, { t: 'smear', pol: s.pols[0]!.id }, { t: 'expose', pol: s.pols[0]!.id }, { t: 'offer', how: 'accept' }, { t: 'promise', kind: 'bill', ambition: 1 }, { t: 'secret', how: 'launder' }, { t: 'join', partyId: 'ind' }, { t: 'crisis', option: 0, say: 'Beat them all' }, { t: 'debate', picks: [0, 0, 0] }] as Action[]; for (const a of tries) { const c = cloneState(s), b = JSON.stringify(c), r = apply(c, a); if (!r.ok) expect(JSON.stringify(c) === b, `${JSON.stringify(a)} ${r.msg}`).toBe(true); } } }
  });
  it('the call list is wide enough', () => { expect(CALLS.length).toBeGreaterThan(24); expect(callById('amma1').who).toBe('family'); });
});

describe('the officer\'s range', () => {
  it('always contains what the law then does', () => {
    let seen = 0; for (const [i, x] of IDEAS.entries()) {
      const text = x[1], s = newGame(base({ seed: 100 + i })), a = advise(text, 'village'); if (!a.ok || a.level === 'stop') continue; const pid = i % 2 ? s.problems[0]!.id : null, looks = a.ids.map(c => outlook(s, c, a.reading.safeguards, pid)); say(s, text, pid); const n = s.delayed.length; if (!pass(s).ok) continue;
      const b = s.bills.at(-1)!, made = s.delayed.slice(n).filter(d => d.billId === b.id); let k = 0; for (const [j, L] of looks.entries()) for (const l of L.later) { const d = made[k++]; if (!d || !b.clauses[j]) continue; for (const line of l.lines.filter(q => q.kind === 'svc')) { const svc = SERVICES.find(q => SERVICE_NAME[q] === line.what)!, raw = d.fx.svc![svc]!, soft = raw > 0 ? 1 - Math.max(0, newGame(base({ seed: 100 + i })).areas.village.services[svc] - 40) / 62 : 1; seen++; expect(raw * soft, `${text}: ${line.what} ${line.lo} to ${line.hi}`).toBeGreaterThanOrEqual(line.lo - .02); expect(raw * soft, `${text}: ${line.what} ${line.lo} to ${line.hi}`).toBeLessThanOrEqual(line.hi + .02); } }
    } expect(seen).toBeGreaterThan(60);
  });
});

describe('going back in time', () => {
  const setup = base({ seed: 77, practice: true }), play = (say: string[]) => { const s = newGame(setup), log: Action[] = []; const go = (a: Action) => { if (apply(s, a).ok) log.push(structuredClone(a)); }; for (const t of say) { if (s.crisis) go({ t: 'crisis', option: 0 }); const a = advise(t, 'village'); go({ t: 'table', problemId: null, title: t, clauses: a.ids.map(x => ({ ...x })), funding: 'account', safeguards: [], say: t }); const b = s.bills.at(-1); if (b?.status === 'tabled') go({ t: 'vote', billId: b.id }); go({ t: 'end' }); } return { s, log }; };
  it('rebuilds every earlier quarter exactly, and the present', () => { const { s, log } = play(['Repair the road', 'Run a late bus for women', 'Hire a nurse for the clinic']), marks = timeline(setup, null, log); expect(marks.length).toBe(4); expect(marks.map(m => m.turn)).toEqual([0, 1, 2, 3]); expect(JSON.stringify(backTo(setup, null, log, log.length))).toBe(JSON.stringify(s)); expect(backTo(setup, null, log, marks[1]!.at).turn).toBe(1); });
  it('the same choices give the same future; a different one changes it', () => { const { s, log } = play(['Repair the road', 'Repair the road']), at = timeline(setup, null, log)[1]!.at, a = backTo(setup, null, log, at), b = backTo(setup, null, log, at); for (const x of log.slice(at)) apply(a, x); expect(JSON.stringify(a)).toBe(JSON.stringify(s)); apply(b, { t: 'rest', how: 'home' }); apply(b, { t: 'end' }); expect(JSON.stringify(b)).not.toBe(JSON.stringify(s)); });
  it('works from an old save that has only a state, never changing that state', () => { const { s } = play(['Repair the road']), was = JSON.stringify(s), log: Action[] = [{ t: 'end' }]; expect(backTo(setup, s, log, 1).turn).toBe(s.turn + 1); expect(JSON.stringify(s)).toBe(was); });
});
describe('a fair village vote', () => {
  it('one piece of evidence wins about two in three; an idea nobody asked for nearly always fails', () => { const run = (ev: boolean) => { let ok = 0, n = 0; for (let seed = 1; seed <= 60; seed++) { const s = newGame(base({ seed: seed * 13 })); if (s.crisis) apply(s, { t: 'crisis', option: 0 }); const p = s.problems.find(x => x.status === 'open'); if (!p) continue; if (ev) apply(s, { t: 'investigate', id: p.id, method: 'site', onSite: true }); const say = 'Repair the school', a = advise(say, 'village'); if (!apply(s, { t: 'table', problemId: ev ? p.id : null, title: say, clauses: a.ids.map(x => ({ ...x })), funding: 'account', safeguards: [], say }).ok) continue; const b = s.bills.at(-1)!; apply(s, { t: 'vote', billId: b.id }); n++; if (b.status === 'passed') ok++; } return ok / n; }; expect(run(true)).toBeGreaterThan(.45); expect(run(true)).toBeLessThan(.92); expect(run(false)).toBeLessThan(.25); });
});

describe('ranked runs are fair', () => {
  const ranked = (o: Partial<NewGame>) => newGame({ name: 'A', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'bridge', seed: 1, hard: 1, mode: 'daily', ...o } as NewGame);
  it('the daily run is scored on the goals it shows', () => { for (let d = 1; d <= 9; d++) { const s = ranked({ date: `2027-02-0${d}` }); expect(rankedScore(s).goals.map(g => g.text)).toEqual(challengeDef(s)!.goal.map(g => g.text)); } });
  it('no goal is met before the first move', () => { for (const c of CHALLENGES) { const s = ranked({ mode: 'challenge', challengeId: c.id }), met = rankedScore(s).goals.filter(g => g.met).map(g => g.text); expect(met.filter(t => !t.startsWith('Keep')), c.id).toEqual([]); } });
  it('you cannot leave the office a ranked run is about', () => { for (const c of CHALLENGES) { const s = ranked({ mode: 'challenge', challengeId: c.id }); for (let q = 0; q < c.turns && s.phase === 'play'; q++) { for (const o of OFFICES) expect(apply(s, { t: 'contest', office: o }).ok).toBe(false); apply(s, { t: 'end' }); } expect(s.me.tier).toBe(ROLES[c.role].tier); } });
});

describe('the child at the ballot', () => {
  it('takes the place of the party leader, so no party stands twice', () => { for (let i = 0; i < 12; i++) { const s = newGame({ name: 'A', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'bridge', seed: 900 + i, hard: 1, mode: 'career' }); s.turn = 47; tickChild(Object.assign(s, { turn: 48 })); const ids = opponents(s, 'ward', s.parties.filter(p => p.id !== 'bridge')), sides = ids.map(id => s.pols.find(p => p.id === id)!.partyId); expect(ids[0]).toBe(s.child!.polId); expect(new Set(sides).size).toBe(2); expect(opponents(s, 'mla', s.parties)).not.toContain(s.child!.polId); } });
});
