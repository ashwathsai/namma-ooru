/** The world outside: five invented countries, their moods, trade, old quarrels, and a border that heats up and must be cooled by people talking. */
import type { ActResult, Action, GameState, Land } from './types';
import { addCash, addGrp, addStat, applyFx, clamp, news, note } from './core';
import { chance, gauss, hashSeed, pick, range } from './rng';
import { during } from './cause';
import { COOL, LANDS, landById } from './content/lands';
import { rupeeStrain } from './strain';

export function newAbroad(s: GameState): GameState['abroad'] { const o = { rng: hashSeed(`abroad${s.seed}`) >>> 0 } as GameState; return { lands: LANDS.map((d): Land => ({ id: d.id, rel: Math.round(d.base + range(o, -5, 5)), deal: false, duty: 0, talks: 0, settled: false })), trouble: null, border: null }; }
export const land = (s: GameState, id: string): Land => s.abroad.lands.find(l => l.id === id)!;
export const relText = (r: number): string => r >= 74 ? 'A real friend' : r >= 58 ? 'Friendly' : r >= 44 ? 'Correct and cool' : r >= 30 ? 'Annoyed with us' : 'Close to breaking off';
function moodOf(s: GameState, id: string, d: number, why: string): void { const l = land(s, id), was = l.rel; l.rel = clamp(l.rel + d, 2, 96); note(s, `Friendship: ${landById(id).name}`, l.rel - was, why); }
/** From -1 (nobody buys from us) to 1 (open doors everywhere). */
export const tradeScore = (s: GameState): number => clamp(LANDS.reduce((t, d) => { const l = land(s, d.id); return t + d.share * ((l.rel - 50) / 50 + (l.deal ? .6 : 0) - l.duty * .5); }, 0) - (s.abroad.border ? .12 : 0), -1, 1);
/** What trade does to growth in a year, in points. */
export const tradeGrowth = (s: GameState): number => tradeScore(s) * .7;
export type AbroadHow = Extract<Action, { t: 'abroad' }>['how'];
export const WAYS: Record<Exclude<AbroadHow, 'answer' | 'cool'>, { name: string; days: number; influence: number }> = { visit: { name: 'Go there yourself', days: 3, influence: 2 }, talks: { name: 'Talk about the old quarrel', days: 2, influence: 3 }, deal: { name: 'Sign a trade agreement', days: 2, influence: 5 }, leave: { name: 'Walk out of the trade agreement', days: 1, influence: 0 }, duty: { name: 'Raise duties on their goods', days: 1, influence: 0 }, ease: { name: 'Lower the duties again', days: 1, influence: 0 }, lend: { name: 'Ask them for a line of dollars', days: 1, influence: 4 } };
const mark = (how: string, id: string) => `ab:${how}:${id}`;
/** Why something cannot be done now, or ''. */
export function abroadBlock(s: GameState, how: AbroadHow, id: string, option = 0): string {
  const A = s.abroad, r = s.me.role, l = A.lands.find(x => x.id === id), d = LANDS.find(x => x.id === id); if (r !== 'pm' && !(r === 'president' && how === 'visit')) return r === 'president' ? 'A President visits. The government decides' : 'Only the Prime Minister does this'; if (!l || !d) return 'No such country';
  if (how === 'answer') { const x = A.trouble?.land === id ? d.trouble.a[option] : undefined; return !x ? 'That has passed' : s.days < (x.days ?? 0) ? 'Not enough days' : s.influence < (x.influence ?? 0) ? 'Not enough influence' : ''; }
  if (how === 'cool') { const c = COOL[option], B = A.border; return !B || B.land !== id || !c ? 'The border is quiet' : s.used.includes(mark('cool', c.id)) ? 'Done this quarter' : s.days < 1 ? 'Not enough days' : s.used.filter(x => x.startsWith('ab:cool:')).length >= 3 ? 'Three steps in one quarter is all that anybody can follow' : c.id === 'friends' && !friend(s) ? 'No country likes you enough' : c.id === 'phone' && s.influence < 2 ? 'Not enough influence' : ''; }
  if (s.used.includes(mark(how, id)) || (how === 'visit' && l.seen !== undefined && s.turn - l.seen < 4)) return how === 'visit' ? 'You were there within the last year' : 'Done this quarter';
  const w = WAYS[how]; if (s.days < w.days) return 'Not enough days'; if (s.influence < w.influence) return 'Not enough influence'; if (A.border?.land === id && how !== 'visit') return 'Not while the border is hot';
  if (how === 'visit') return ''; if (how === 'deal') return l.deal ? 'Already signed' : l.duty ? 'Lower your duties first' : l.rel < 55 ? 'They do not trust us enough yet' : ''; if (how === 'leave') return l.deal ? '' : 'There is no agreement'; if (how === 'duty') return l.duty >= 2 ? 'Duties are already very high' : l.deal ? 'The trade agreement does not allow it' : ''; if (how === 'ease') return l.duty ? '' : 'There are no extra duties'; if (how === 'talks') return l.settled ? 'This quarrel is over' : l.rel < 36 ? 'They will not sit down with us' : '';
  return !d.lends ? 'They have no dollars to lend' : l.rel < 58 ? 'They do not trust us enough yet' : l.lent !== undefined && s.turn - l.lent < 8 ? 'You have not paid back the last one' : rupeeStrain(s).level < 15 ? 'The rupee is calm' : '';
}
const friend = (s: GameState): Land | undefined => s.abroad.lands.filter(l => l.id !== s.abroad.border?.land && l.rel >= 60).sort((a, b) => b.rel - a.rel)[0];
export function abroadAct(s: GameState, a: Extract<Action, { t: 'abroad' }>): ActResult {
  const no = abroadBlock(s, a.how, a.land, a.option); if (no) return { ok: false, msg: no + '.' }; const A = s.abroad, l = land(s, a.land), d = landById(a.land), N = d.name;
  if (a.how === 'answer') { const x = d.trouble.a[a.option ?? 0]!; s.days -= x.days ?? 0; if (x.influence) addStat(s, 'influence', -x.influence, `You dealt with ${N}`); A.trouble = null; moodOf(s, d.id, x.rel, `You answered ${N}`); if (x.fx) applyFx(s, x.fx, `You answered ${N}`); return { ok: true, msg: x.say }; }
  if (a.how === 'cool') return cool(s, COOL[a.option ?? 0]!.id);
  const w = WAYS[a.how]; s.days -= w.days; if (w.influence) addStat(s, 'influence', -w.influence, `You dealt with ${N}`); s.used.push(mark(a.how, d.id));
  switch (a.how) {
    case 'visit': { l.seen = s.turn; moodOf(s, d.id, 9 + s.integrity * .04 + range(s, -2, 2), `You visited ${N}`); addGrp(s, 'union', 'all', -.8, 'You were abroad while people waited'); if (!l.settled) l.talks = clamp(l.talks + 8); if (A.border?.land === d.id) A.border.heat = clamp(A.border.heat - 12); news(s, `A handshake in ${N}`, 'It lasted eleven seconds. Experts on both sides have counted them.', .2); return { ok: true, msg: 'Three days, five speeches, one honest conversation in a corridor. It was the corridor that mattered.' }; }
    case 'talks': { const up = 11 + l.rel * .22 + s.integrity * .06 + range(s, -5, 6); l.talks = clamp(l.talks + up); moodOf(s, d.id, 1.5, `You sat down with ${N}`); if (l.talks < 100) return { ok: true, msg: `${d.sore.name}: the two sides agreed on the size of the table, and on ${Math.round(l.talks)} parts out of 100.` }; l.settled = true; moodOf(s, d.id, 12, `You ended an old quarrel with ${N}`); applyFx(s, d.sore.fx, `You ended an old quarrel with ${N}`); news(s, `An old quarrel with ${N} is over`, d.sore.done, .8); return { ok: true, msg: d.sore.done }; }
    case 'deal': l.deal = true; moodOf(s, d.id, 6, `You signed a trade agreement with ${N}`); applyFx(s, d.deal.fx, `You signed a trade agreement with ${N}`); news(s, `Trade agreement with ${N}`, d.deal.text, .3); return { ok: true, msg: 'Four hundred pages were signed in two languages. Somebody will read page 212 next year, and ring you.' };
    case 'leave': l.deal = false; moodOf(s, d.id, -15, `You left a trade agreement with ${N}`); applyFx(s, { econ: { growth: -.15, inflation: .15 }, grp: { traders: 1.5, farmers: 1.5, youth: -1.5 } }, `You left a trade agreement with ${N}`); return { ok: true, msg: 'You tore it up on television. The lawyers have asked for the pieces.' };
    case 'duty': l.duty = l.duty === 0 ? 1 : 2; moodOf(s, d.id, -9, `You raised duties on goods from ${N}`); applyFx(s, { econ: { inflation: .1 + d.share * .7 }, grp: { traders: 2, workers: 1.5 }, cash: .002 }, `You raised duties on goods from ${N}`); if (chance(s, .55)) { applyFx(s, { econ: { growth: -.15 }, grp: { farmers: -2 } }, `${N} raised duties on our goods`); news(s, `${N} answers with duties of its own`, 'Our rice and our cloth now cost more there. So far nobody has blamed the rice.', -.4); return { ok: true, msg: 'Their goods cost more here. By evening, ours cost more there.' }; } return { ok: true, msg: 'Their goods cost more here now. The small factories sent sweets.' };
    case 'ease': l.duty = l.duty === 2 ? 1 : 0; moodOf(s, d.id, 6, `You lowered duties on goods from ${N}`); applyFx(s, { econ: { inflation: -(.08 + d.share * .5) }, grp: { traders: -1.5 }, cash: -.002 }, `You lowered duties on goods from ${N}`); return { ok: true, msg: 'Prices fell a little. The small factories asked for their sweets back.' };
    default: l.lent = s.turn; applyFx(s, { econ: { reserves: 38, usd: -1.4 } }, `${N} lent us dollars`); moodOf(s, d.id, -3, `${N} lent us dollars`); s.delayed.push({ due: s.turn + 6, tier: 'union', fx: { econ: { reserves: -30 }, cash: -.003 }, why: `The dollars from ${N} were paid back` }); return { ok: true, msg: 'The dollars came by evening. The bill comes in six quarters.' };
  }
}
/** One step in cooling the border. Nothing here is about soldiers. It is about phones, tables and patience. */
function cool(s: GameState, how: string): ActResult {
  const B = s.abroad.border!, l = land(s, B.land); s.days--; s.used.push(mark('cool', how)); const heat = (d: number) => { B.heat = clamp(B.heat + d); note(s, 'Border heat', d, 'What you did about the border'); }; let msg = '';
  if (how === 'phone') { addStat(s, 'influence', -2, 'A call across the border'); const ok = chance(s, .45 + l.rel / 160 + s.integrity / 500); heat(ok ? -range(s, 11, 18) : 2); msg = ok ? 'It was a bad line and a good call. Both sides will sleep in their own tents tonight.' : 'They let it ring. Then they let it be known that they had let it ring.'; }
  else if (how === 'friends') { const f = friend(s)!, F = landById(f.id).name; heat(-13); moodOf(s, f.id, -4, 'You asked them for a favour'); msg = `${F} spoke to both of us, one after the other, in the same tired voice. It worked.`; }
  else if (how === 'step') { const ok = chance(s, .35 + l.rel / 140 + (B.steps ?? 0) * .1); addGrp(s, 'union', 'all', ok ? -1.2 : -2.6, 'You offered to step back'); heat(ok ? -range(s, 18, 26) : 5); B.steps = (B.steps ?? 0) + 1; msg = ok ? 'At noon, both sides took one step back. Nobody filmed it, so you will have to describe it.' : 'You stepped back. They looked at the space you left, and said that it was a nice space.'; }
  else if (how === 'trade') { const ok = chance(s, .5); heat(ok ? -9 : 6); moodOf(s, B.land, -5, 'You stopped trade over the pass'); applyFx(s, { econ: { growth: -.08 }, grp: { traders: -2 } }, 'You stopped trade over the pass'); msg = ok ? 'Their markets ran short of onions. On the third day, someone rang.' : 'Their markets ran short of onions. They blamed you, and people believed it.'; }
  else if (how === 'law') { heat(-6); addStat(s, 'constitution', 2, 'You took the border to a world court'); addStat(s, 'integrity', 1.5, 'You took the border to a world court'); msg = 'The court will sit in spring. Until then, both sides must be polite in writing.'; }
  else if (how === 'truth') { heat(-3); applyFx(s, { mood: 5, integrity: 2, grp: { all: .8 } }, 'You told every party the truth about the border'); msg = 'You read them the real reports. Even your loudest rival went out quietly.'; }
  else { heat(12); addGrp(s, 'union', 'all', 3, 'A loud speech about the border'); moodOf(s, B.land, -6, 'A loud speech about the border'); msg = 'They cheered for four minutes. Across the ridge, someone turned the volume up.'; }
  if (B.heat <= 16) settle(s); return { ok: true, msg: s.abroad.border ? msg : `${msg} The border is quiet again.` };
}
function settle(s: GameState): void { const B = s.abroad.border!, N = landById(B.land).name; s.abroad.border = null; moodOf(s, B.land, 14, 'The border is quiet again'); applyFx(s, { grp: { all: 3.5 }, standing: 4, influence: 5, econ: { usd: -.8 } }, 'You cooled the border without a fight'); if (!land(s, B.land).settled) land(s, B.land).talks = clamp(land(s, B.land).talks + 25); news(s, 'The ridge is quiet', `Both sides went back to where they were. Some mothers in ${N} and some mothers here wrote the same letter.`, .9); }
export function heatText(h: number): string { return h >= 80 ? 'One mistake away' : h >= 60 ? 'Dangerous' : h >= 40 ? 'Tense' : 'Cooling'; }
/** Three months in the world. Only the Union government lives here. */
export function tickAbroad(s: GameState): void {
  const A = s.abroad; if (!A || s.me.tier !== 'union') return; const pm = s.me.role === 'pm', e = s.econ;
  for (const l of A.lands) { const d = landById(l.id), to = d.base + (l.settled ? 14 : 0) + (l.deal ? 6 : 0) - l.duty * 9; l.rel = clamp(l.rel + (to - l.rel) * .09 + gauss(s, 1.6), 2, 96); }
  e.growth += tradeGrowth(s) * .07; e.usd -= tradeScore(s) * .16; e.oil = Math.max(28, e.oil + (52 - land(s, 'kharwan').rel) * .05);
  if (!pm) { A.trouble = null; if (A.border) { A.border.heat = clamp(A.border.heat - 14); if (A.border.heat <= 16) A.border = null; } return; }
  if (A.trouble) { const d = landById(A.trouble.land), m = d.trouble.miss; A.trouble = null; applyFx(s, m.fx, m.say); moodOf(s, d.id, -5, m.say); }
  const B = A.border; if (B) {
    addCash(s, 'union', -s.budgets.union.revenue * .005, 'Keeping people on the ridge through the winter'); e.usd += .25; B.heat = clamp(B.heat + range(s, -2, 9) - (B.steps ?? 0) * 1.5); B.q++;
    if (B.heat >= 88) { applyFx(s, { grp: { all: -5, women: -2 }, econ: { growth: -.9, usd: 2.6, reserves: -30, inflation: .4 }, cash: -.02, standing: -4 }, 'Four days of fighting on the ridge'); moodOf(s, B.land, -12, 'Four days of fighting on the ridge'); B.heat = 48; news(s, 'Four days, then silence', 'The names were read on the radio this morning. It took a long time. Nobody won the ridge.', -1); }
    else if (B.heat <= 16) settle(s); return;
  }
  const v = land(s, 'dravka'); if (s.turn - s.me.since > 1 && !(v.settled && v.rel > 40) && chance(s, v.rel < 38 ? .12 + (38 - v.rel) * .02 : .012)) { A.border = { land: 'dravka', heat: Math.round(range(s, 46, 62)), q: 0 }; news(s, 'Two patrols, one ridge', 'Both say that they were there first. Snow is expected. So are statements.', -.8); return; }
  if (chance(s, .3)) { const near = A.lands.filter(x => !x.settled || x.rel < 45).flatMap(x => Array<Land>(1 + Math.round(Math.max(0, 62 - x.rel) / 12)).fill(x)); if (!near.length) return; const l = pick(s, near); if (l.last !== undefined && s.turn - l.last < 5) return; l.last = s.turn; A.trouble = { land: l.id, turn: s.turn }; const t = landById(l.id).trouble; news(s, t.head, t.text, -.4); }
}
export const tickWorld = (s: GameState): void => { during(s, 'event', [], 'News from other countries', () => tickAbroad(s)); };
