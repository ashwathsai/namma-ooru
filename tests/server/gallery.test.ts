import { describe, expect, it } from 'vitest';
import worker, { type Env } from '../../server/worker';
import { fakeDb } from './fake';
import { newGame, type NewGame } from '../../src/sim/init';
import { rankedScore } from '../../src/sim/legacy';
import { blankMade, madeId, type Made } from '../../src/sim/scenario';
import type { Action } from '../../src/sim/types';
import { dice, playQuarter } from '../../scripts/bot';
const AT = 'https://game.example/api/', KEY = 'a-long-test-key-0001', env = (): Env => ({ DB: fakeDb(), MODERATOR_KEY: KEY }), body = async (r: Response) => await r.json() as Record<string, any>;
const get = (e: Env, p: string) => worker.fetch(new Request(AT + p), e), post = (e: Env, p: string, b: unknown, h: Record<string, string> = {}) => worker.fetch(new Request(AT + p, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json', ...h } }), e), mod = (e: Env, b: unknown, key = KEY) => post(e, 'mod', b, { authorization: `Bearer ${key}` });
const made = (o: Partial<Made> = {}): Made => ({ ...blankMade(77), title: 'The Year of Two Floods', story: 'The lake broke twice and the account is empty.', by: 'Kayal', turns: 4, goals: [['caught', 0], ['trust', 85]], ...o }), setup = (m: Made): NewGame => ({ name: 'Kayal', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 1, hard: 1, mode: 'scenario', made: m });
function run(m: Made, n = 5) { const o = setup(m), s = newGame(o), actions: Action[] = [], d = dice(n); for (let i = 0; i < 40 && s.phase !== 'over'; i++) playQuarter(s, 'honest', d, actions); return { setup: o, actions, score: rankedScore(s).total }; }
describe('gallery of scenarios', () => {
  it('is shut without the owner\'s key', async () => { const e: Env = { DB: fakeDb() }; expect((await get(e, 'made')).status).toBe(503); expect((await post(e, 'made', run(made()))).status).toBe(503); expect((await mod(e, { do: 'list' }, '')).status).toBe(503); expect((await body(await get({ DB: fakeDb(), MODERATOR_KEY: 'short' }, 'status'))).made).toBe(false); });
  it('shows nothing until the owner says yes', async () => {
    const e = env(), m = made(), r = run(m), a = await body(await post(e, 'made', r)); expect(a).toEqual({ id: madeId(m), status: 'waiting' }); expect((await body(await get(e, 'made'))).rows).toHaveLength(0); expect((await post(e, 'board', { ...r, name: 'Ravi' })).status).toBe(400);
    const d = await body(await mod(e, { do: 'list' })); expect(d.rows).toHaveLength(1); expect(d.rows[0].status).toBe('waiting'); await mod(e, { do: 'approve', id: a.id }); const l = (await body(await get(e, 'made'))).rows; expect(l).toHaveLength(1); expect(l[0].made).toEqual(m);
    const s = await body(await post(e, 'board', { ...r, name: 'Ravi' })); expect(s.score).toBe(r.score); expect(s.rank).toBe(1); await post(e, 'board', { ...r, name: 'Again' }); expect((await body(await get(e, 'made'))).rows[0].plays).toBe(1); expect((await body(await get(e, `board?id=made:${a.id}`))).rows).toHaveLength(1);
  });
  it('refuses a wrong key, and never says more', async () => { const e = env(); await post(e, 'made', run(made())); for (const k of ['', 'x', KEY + '1', KEY.slice(1)]) { const r = await mod(e, { do: 'list' }, k); expect(r.status).toBe(401); expect(Object.keys(await body(r))).toEqual(['error']); } });
  it('needs a finished run by the writer that meets a goal', async () => {
    const e = env(), m = made(), r = run(m); expect((await post(e, 'made', { ...r, actions: r.actions.slice(0, -1) })).status).toBe(400); expect((await post(e, 'made', { ...r, actions: [{ t: 'budget', tax: 9, outlay: 9, alloc: {} }, ...r.actions] })).status).toBe(400); const hard = made({ goals: [['passed', 12], ['trust', 85]] }); expect((await post(e, 'made', run(hard))).status).toBe(400); expect((await post(e, 'made', { ...r, setup: { ...r.setup, mode: 'career' } })).status).toBe(400); expect((await body(await mod(e, { do: 'list' }))).rows).toHaveLength(0);
  });
  it('refuses bad words before the owner ever sees them', async () => { const e = env(); for (const o of [{ story: 'Narendra Modi has closed the school in this village.' }, { story: 'See www.example.com for the whole answer to this.' }, { by: 'BJP' }]) expect((await post(e, 'made', run(made(o)))).status, JSON.stringify(o)).toBe(400); for (const x of [null, [], {}, { setup: null }, { setup: {}, actions: 4 }]) expect((await post(e, 'made', x)).status).toBeGreaterThanOrEqual(400); });
  it('three different people can hide it, one person cannot, and the owner decides', async () => {
    const e = env(), m = made(), id = madeId(m); await post(e, 'made', run(m)); await mod(e, { do: 'approve', id }); const say = (ip: string) => post(e, 'report', { id, why: 'rude' }, { 'cf-connecting-ip': ip }), shown = async () => (await body(await get(e, 'made'))).rows.length; for (let i = 0; i < 6; i++) await say('10.0.0.1'); expect(await shown()).toBe(1); await say('10.0.0.2'); expect(await shown()).toBe(1); await say('10.0.0.3'); expect(await shown()).toBe(0);
    const d = (await body(await mod(e, { do: 'list' }))).rows[0]; expect(d.status).toBe('held'); expect(d.why).toEqual([{ why: 'rude', n: 3 }]); expect(JSON.stringify(d)).not.toMatch(/10\.0/); await mod(e, { do: 'approve', id }); expect(await shown()).toBe(1); await mod(e, { do: 'refuse', id }); expect(await shown()).toBe(0); expect((await body(await post(e, 'made', run(m)))).status).toBe('refused'); expect((await post(e, 'report', { id, why: 'nonsense' })).status).toBe(400);
  });
  it('boards of version 1 stay apart', async () => { const e = env(); await e.DB!.prepare('INSERT INTO scores (hash, board, name, score, at) VALUES (?, ?, ?, ?, ?)').bind('old', 'ninevotes', 'Old', 9999, 'x').run(); expect((await body(await get(e, 'board?id=ninevotes'))).rows).toHaveLength(0); });
  it('reading a new scenario is fast enough for the free plan', async () => { const e = env(), r = run(made()); for (let i = 0; i < 4; i++) await post(e, 'made', r); const e2 = env(), t = performance.now(); await post(e2, 'made', r); expect(performance.now() - t).toBeLessThan(15); });
});
