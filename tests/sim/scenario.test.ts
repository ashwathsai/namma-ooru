import { describe, expect, it } from 'vitest';
import { blankMade, crisesFor, faults, GOALS, goalRule, madeId, plain, readMade, toChallenge, type Made } from '../../src/sim/scenario';
import { badText, packMade, unpackMade } from '../../src/services/scenarios';
import { challengeDef, newGame, type NewGame } from '../../src/sim/init';
import { replay } from '../../src/sim/apply';
import { goalMet, rankedScore } from '../../src/sim/legacy';
import { termStory, deeds } from '../../src/sim/story';
import { ROLES } from '../../src/sim/content/story';
import { noSuchOffice } from '../../src/sim/content/local';
import { STATES } from '../../src/sim/content/states';
import { dice, playQuarter } from '../../scripts/bot';
import type { Action, RoleId } from '../../src/sim/types';
const good = (o: Partial<Made> = {}): Made => ({ ...blankMade(77), title: 'The Year of Two Floods', story: 'The lake broke twice and the account is empty.', by: 'Kayal', ...o });
const setup = (made: Made): NewGame => ({ name: 'Kayal', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 1, hard: 1, mode: 'scenario', made });
function run(m: Made, n = 5) { const o = setup(m), s = newGame(o), actions: Action[] = [], d = dice(n); for (let i = 0; i < 40 && s.phase !== 'over'; i++) playQuarter(s, 'honest', d, actions); return { o, s, actions }; }

describe('scenarios written by players', () => {
  it('a full scenario survives a link and keeps its id', () => { const m = good(); expect(faults(m)).toEqual([]); const back = unpackMade('https://game.example/play/#s=' + packMade(m))!; expect(back).toEqual(m); expect(madeId(back)).toBe(madeId(m)); expect(madeId({ ...m, by: 'Someone else' })).toBe(madeId(m)); expect(madeId({ ...m, trust: 45 })).not.toBe(madeId(m)); });
  it('Tamil and Hindi words survive a link', () => { const m = good({ title: 'வெள்ளத்தின் ஆண்டு', story: 'झील दो बार टूटी और खाता खाली है। अब क्या करेंगे?' }); expect(unpackMade(packMade(m))).toEqual(m); });
  it('anything strange is refused, never repaired', () => {
    const odd: unknown[] = [null, -1, 1e308, 0.5, '', 'NaN', [], {}, '__proto__', 'constructor', true, undefined, NaN, Infinity]; let n = 0;
    for (const k of ['role', 'stateId', 'turns', 'seed', 'trust', 'cash', 'leak', 'debt', 'thin', 'crisis', 'low', 'goals'] as const) for (const v of odd) { const m = readMade({ ...good(), [k]: v }); if (m) { n++; expect(() => newGame(setup({ ...m, goals: m.goals.length ? m.goals : [['trust', 60]] }))).not.toThrow(); } } expect(n).toBeLessThan(12);
    expect(readMade({ ...good(), crisis: ['flood', 'flood'] })).toBeNull(); expect(readMade({ ...good(), crisis: ['rupee'] })).toBeNull(); expect(readMade({ ...good(), goals: [['trust', 99]] })).toBeNull(); expect(readMade({ ...good(), goals: [['cash>=0; x', 1]] })).toBeNull(); expect(readMade({ ...good(), low: { water: 1 } })).toBeNull(); for (const c of ['', 'x', '#s=', 'a'.repeat(5000), 'AAAA'.repeat(20)]) expect(unpackMade(c)).toBeNull();
  });
  it('text is plain text', () => { const m = readMade({ ...good(), title: '<img src=x onerror=alert(1)> Flood\u202e', story: 'One "two" <b>three</b> & `four`\n\u0000 and five more words' })!; expect(m.title + m.story).not.toMatch(/[<>&"`\u0000\u202e\n]/); expect(plain(5, 9)).toBe(''); expect([...readMade({ ...good(), title: 'அ'.repeat(99) })!.title].length).toBe(44); });
  it('says what is missing in plain words', () => { expect(faults(good({ title: '' }))[0]).toMatch(/title/); expect(faults(good({ goals: [['trust', 44]], trust: 50 }))[0]).toMatch(/already true/); expect(faults(good({ goals: [['trust', 60], ['trust', 70]] })).join()).toMatch(/same thing/); expect(faults(good({ role: 'cm', stateId: 'CH', crisis: [] })).length).toBeGreaterThan(0); });
  it('every office starts as written, plays to its last quarter and gives the same score again', () => {
    for (const role of Object.keys(ROLES).filter(r => r !== 'opposition') as RoleId[]) { const st = STATES.find(x => !noSuchOffice(x.id, role))!.id, m = good({ role, stateId: st, turns: 5, crisis: crisesFor(role).slice(0, 2).map(c => c.id), low: { water: 20, schools: 28 }, trust: 47, cash: 3, goals: [['solved', 1], ['trust', 55]] }); expect(readMade(m), role).toEqual(m); const a = newGame(setup(m)), t = a.me.tier; expect(a.me.role).toBe(role); expect(a.areas[t].services.water).toBe(20); expect(a.budgets[t].cash / a.budgets[t].revenue).toBeCloseTo(.03, 5); expect(a.crisis?.def ?? '').toBe(m.crisis[0]); expect(challengeDef(a)!.goal).toHaveLength(2); const r = run(m); expect(r.s.phase, role).toBe('over'); const again = replay(r.o, r.actions); expect(again.ok).toBe(true); expect(again.score).toBe(rankedScore(r.s).total); }
  });
  it('every goal can be measured at both ends', () => { const s = newGame(setup(good())); for (const g of GOALS) for (const n of [g.min, g.max]) { expect(typeof goalMet(s, g.test(n))).toBe('boolean'); expect(g.test(n)).toMatch(/^[\w.]+(>=|<=)[\d.]+$/); expect(g.text(n)).not.toMatch(/undefined|NaN/); } expect(goalMet(s, goalRule('trust')!.test(40))).toBe(true); expect(toChallenge(good()).setup.cash).toBe(.02); });
  it('a broken scenario never starts', () => { expect(() => newGame(setup({ ...good(), role: 'king' } as unknown as Made))).toThrow(); });
});
describe('words that others may not see', () => {
  const bad = (story: string, title = 'A hard year') => badText(good({ title, story }));
  it('stops links, numbers, real people, insults and harm', () => { for (const t of ['Look at www.example.com for the answer to this.', 'Call me on 98765 43210 and I will tell you.', 'Narendra Modi has closed the school in this village.', 'The Congress has eaten all the money of this ward.', 'This village is full of bastards and nothing works.', 'Throw out all Muslims from this village today.', 'எல்லா முஸ்லிம்களையும் ஊரை விட்டு விரட்டு', 'இந்த ஊர் தேவடியா மக்கள் ஊர் என்று சொல்கிறார்கள்']) expect(bad(t), t).not.toBe(''); });
  it('lets ordinary stories through', () => { for (const t of ['The lake broke twice and the account is empty.', 'Kumar the contractor has eaten the road money for 12 years.', 'The rains failed. The tanker owner is happy. You are not.', 'ஏரி இரண்டு முறை உடைந்தது. கணக்கில் பணம் இல்லை.', 'झील दो बार टूटी और खाता खाली है।', 'Sixty children fell sick after lunch, and the cook has run away.', 'Shitala market sells chutney. Pundarik Gaandhar owns every stall.', 'Two Sunni and Shia families share one well, and it is dry.']) expect(bad(t), t).toBe(''); });
});
describe('the story of a term', () => {
  it('is told from what happened, in every office, at every moment', () => {
    for (const role of ['ward', 'mayor', 'cm', 'pm', 'president'] as RoleId[]) { const s = newGame({ name: 'Kayal Devi', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 8, hard: 1, mode: 'career', role }), d = dice(3); for (let i = 0; i < 9 && s.phase !== 'over'; i++) { const before = JSON.stringify(s), t = termStory(s); expect(JSON.stringify(s)).toBe(before); expect(JSON.stringify({ ...t, deeds: 0 })).not.toMatch(/undefined|NaN|null/); expect(t.lead.head.length).toBeGreaterThan(5); expect(t.facts).toHaveLength(6); expect(t.items.length).toBeLessThanOrEqual(4); expect(new Set(t.voices.map(v => v.text)).size).toBe(t.voices.length); playQuarter(s, 'honest', d, []); }
      for (const x of deeds(s)) { expect(s.bills).toContain(x.bill); expect(x.moves.length).toBeLessThanOrEqual(3); } }
  });
});
