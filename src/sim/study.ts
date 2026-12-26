import { SERVICES, SERVICE_NAME, type ActResult, type Bill, type GameState, type Group, type Politician, type Service } from './types';
import { addGrp, clamp, news, note, partyInfo, polById, trustIn, trust } from './core';
import { chance, gauss } from './rng';
import { clauseById } from './content/clauses';
import { blame, cause, within } from './cause';
import { problemById } from './content/problems';

/** The rival who studies you. They keep a tally of how you work, guess your next move, and build their speeches out of your habits. */
export interface Habit { id: string; name: string; line: string; cure: string; hits: Partial<Record<Group, number>>; score: (s: GameState) => number }
const m = (s: GameState, k: string) => s.study.marks[k] ?? 0, all = (n: number): Partial<Record<Group, number>> => ({ farmers: n, workers: n, traders: n, youth: n, women: n, elders: n });
export const HABITS: Habit[] = [
  { id: 'gifts', name: 'You pay people instead of fixing things', line: 'They gave you a thousand rupees. Did they give you a doctor?', cure: 'Pass something that builds or repairs.', hits: { traders: -3, youth: -2 }, score: s => m(s, 'gift') * 1.5 - m(s, 'build') * .5 },
  { id: 'taxes', name: 'You reach for a tax', line: 'Count the new charges on your bill. I have. There are more than there were.', cure: 'Pay for the next law from the account or by moving money.', hits: { traders: -4, workers: -2 }, score: s => m(s, 'tax') * 1.8 },
  { id: 'debt', name: 'You borrow', line: 'Your children have already spent money they have not earned.', cure: 'Go a year without a loan.', hits: { elders: -2, traders: -2.5, youth: -1 }, score: s => m(s, 'debt') * 1.8 },
  { id: 'silent', name: 'You do not visit people', line: 'I asked in forty houses when they last saw you. On a poster, they told me.', cure: 'Sit and talk with three people a quarter.', hits: { women: -3, elders: -3 }, score: s => clamp(3.4 - m(s, 'talk') * 1.15, 0, 4) * (s.turn > 2 ? 1 : 0) },
  { id: 'bans', name: 'You ban and fine', line: 'Ask them for water and they give you a rule about buckets.', cure: 'Offer something people can use, not only a rule.', hits: { youth: -3, traders: -3 }, score: s => m(s, 'rule') * 1.4 - m(s, 'build') * .4 },
  { id: 'broken', name: 'You break promises', line: 'I have brought the promise board with me. It is very heavy.', cure: 'Keep one promise on time.', hits: all(-2), score: s => m(s, 'broken') * 2.2 - m(s, 'kept') * 1.2 },
  { id: 'onenote', name: 'You only care about one subject', line: 'A leader with one idea is a poster, not a government.', cure: 'Do something for a service you have ignored.', hits: { workers: -2, women: -2 }, score: s => { const t = Object.values(s.study.topics) as number[], n = t.reduce((a, b) => a + b, 0); return n > 2.4 ? (Math.max(...t) / n - .42) * 8 : 0; } },
  { id: 'deals', name: 'You win votes in corridors', line: 'Ask what each vote cost. I have a list, and it has prices.', cure: 'Win a vote with evidence alone.', hits: { youth: -3, elders: -2 }, score: s => m(s, 'deal') * .9 - m(s, 'argue') * .3 },
  { id: 'loose', name: 'You leave the money unguarded', line: 'No audit, no tender, no receipt. Generous, with your money.', cure: 'Add a safeguard to the next law.', hits: { youth: -2.5, workers: -1.5 }, score: s => m(s, 'loose') * 1.3 - m(s, 'guarded') * .9 },
  { id: 'late', name: 'You go quiet in a crisis', line: 'When the water came, we rang. It rang and rang.', cure: 'Answer the next crisis in the same quarter.', hits: all(-2.4), score: s => m(s, 'silent') * 2.6 - m(s, 'crisis') * .4 },
  { id: 'dirty', name: 'You fight dirty', line: 'I will not answer the gossip. I will only say who paid for it.', cure: 'Go two quarters without a smear or a bribe.', hits: { elders: -3, women: -2, youth: -1 }, score: s => m(s, 'dirty') * 1.8 },
];
export const habitById = (id: string): Habit | undefined => HABITS.find(h => h.id === id);
export const newStudy = () => ({ pol: '', marks: {}, topics: {}, funds: {}, habit: '', guess: '' as const, hits: 0, misses: 0, line: '' });
/** The strongest leader outside your party. A grown-up child you once knew comes first. */
export function chiefRival(s: GameState): Politician | undefined {
  if (s.child?.rival && s.child.polId) { const k = polById(s, s.child.polId); if (k && !k.ruined) return k; }
  const cur = polById(s, s.study.pol); if (cur && !cur.ruined && cur.partyId !== s.me.partyId && s.parties.some(p => p.leaderId === cur.id)) return cur;
  return s.parties.filter(p => p.id !== s.me.partyId).map(p => polById(s, p.leaderId)).filter((p): p is Politician => !!p && !p.ruined).sort((a, b) => b.skill + b.grudge * .4 - a.skill - a.grudge * .4)[0];
}
export const mark = (s: GameState, k: string, n = 1): void => { s.study.marks[k] = (s.study.marks[k] ?? 0) + n; };
export const habits = (s: GameState) => HABITS.map(h => ({ h, v: h.score(s) })).filter(x => x.v > 1).sort((a, b) => b.v - a.v);
const mainSvc = (b: Bill): Service => clauseById(b.clauses[0]!.id).svc;
/** Called when a bill is tabled: did they see it coming? */
export function studyBill(s: GameState, b: Bill): string {
  const S = s.study, svc = mainSvc(b), p = chiefRival(s); for (const c of b.clauses) { const d = clauseById(c.id), act = c.id.split(':')[2] ?? ''; S.topics[d.svc] = (S.topics[d.svc] ?? 0) + 1; mark(s, ['cash', 'give', 'subsidy', 'waive'].includes(act) || ['cashhelp', 'freepower', 'fuelcut', 'meals'].includes(c.id) ? 'gift' : ['ban', 'fine', 'limit', 'punish', 'require', 'close', 'move'].includes(act) || ['sandban', 'polluters', 'rentlaw'].includes(c.id) ? 'rule' : 'build'); }
  if (b.funding === 'tax') mark(s, 'tax'); if (b.funding === 'borrow') mark(s, 'debt'); mark(s, b.safeguards.includes('audit') || b.safeguards.includes('etender') ? 'guarded' : 'loose'); S.funds[b.funding] = (S.funds[b.funding] ?? 0) + 1; let msg = '';
  if (S.guess && p && s.house && !s.first) {
    if (S.guess === svc) { S.hits++; for (const x of s.house.blocs) if (x.partyId !== s.me.partyId) x.mood = clamp(x.mood - 3.2, -60, 60); note(s, 'Mood of the house', -3.2, `${p.name} expected a bill on ${SERVICE_NAME[svc].toLowerCase()} and had already spoken to members`); msg = ` ${p.name} had already printed a reply.`; }
    else { S.misses++; for (const x of s.house.blocs) x.mood = clamp(x.mood + 1.6, -60, 60); note(s, 'Mood of the house', 1.6, `${p.name} was ready for something else`); msg = ` ${p.name} had prepared for something else.`; }
  } S.guess = ''; return msg;
}
/** Once a quarter the rival updates the file on you and, if a habit is strong enough, uses it. */
export function tickStudy(s: GameState): void {
  const S = s.study, p = chiefRival(s); for (const k of Object.keys(S.marks)) S.marks[k] = S.marks[k]! * .86; for (const k of SERVICES) if (S.topics[k]) S.topics[k] = S.topics[k]! * .9;
  if (!p || s.me.role === 'president') { S.habit = ''; S.guess = ''; return; } S.pol = p.id;
  const h = habits(s)[0]; S.habit = h ? h.h.id : ''; S.line = h ? h.h.line : '';
  if (h && s.turn > 2 && chance(s, .3 + h.v * .05 + (s.hard - 1) * .06 + (s.campaign ? .2 : 0))) { const k = clamp(.35 + h.v * .11, .4, 1) * (.75 + p.skill / 260); within(s, cause(s, 'event', `${p.name} built a speech out of your habit`, blame(s, /./, -1, s.turn - 6, 1)), () => { for (const [g, v] of Object.entries(h.h.hits)) addGrp(s, s.me.tier, g as Group, v! * k, `${p.name}: "${h.h.line}"`); news(s, `${p.name}: "${h.h.line}"`, `The speech was about one thing: ${h.h.name.charAt(0).toLowerCase()}${h.h.name.slice(1)}. ${partyInfo(p.partyId).name} played it at every bus stop.`, -.4); }); }
  const w = SERVICES.map(k => ({ k, v: (S.topics[k] ?? 0) * 1.6 + s.problems.filter(x => x.status === 'open' && x.tier === s.me.tier && x.clues.length && problemById(x.def).svc === k).length * 2.4 + (60 - s.areas[s.me.tier].services[k]) * .03 })).sort((a, b) => b.v - a.v); S.guess = p.skill + gauss(s, 16) > 46 ? w[0]!.k : w[1]!.k;
}
/** What your habits are worth to a rival on polling day. */
export const habitCost = (s: GameState): number => { const h = habits(s)[0]; return h ? clamp(h.v * .45, 0, 3.2) : 0; };

/* ---------- The debate: three questions made from your own record ---------- */
export interface Reply { id: string; label: string; score: number; why: string }
export interface Question { by: string; text: string; replies: Reply[] }
export function debateQuestions(s: GameState): Question[] {
  const p = chiefRival(s), name = p?.name ?? 'Your rival', out: Question[] = [], a = s.areas[s.me.tier], low = [...SERVICES].sort((x, y) => a.services[x] - a.services[y])[0]!, proud = s.bills.filter(b => b.status === 'passed').at(-1), solved = s.problems.filter(x => x.status === 'solved').at(-1), h = habits(s)[0]?.h, brk = s.promises.filter(x => x.status === 'broken').at(-1), dirty = s.secrets.some(x => x.owner === 'me' && !x.out) || s.cases.some(c => c.kind === 'corruption' && c.status === 'open');
  if (s.child?.rival && s.child.polId === p?.id) { const l = [...s.child.log].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0]; out.push({ by: name, text: `"I was nine when I met you. ${l ? `I still remember this: ${l.text}` : 'I remember the queue for water.'} What do you remember?"`, replies: [{ id: 'own', label: 'Say exactly what you did, and what you did not', score: s.child.stance > 0 ? 2.4 : 1.6, why: 'They looked at you for a second too long, and nodded.' }, { id: 'proud', label: 'Say they are here because of you', score: -2.2, why: 'The hall made a sound you had not heard before.' }, { id: 'thanks', label: 'Thank them for coming back', score: 1.2, why: 'Old people wiped their glasses.' }] }); }
  out.push({ by: name, text: h ? `"${h.line}"` : `"What have you ever finished?"`, replies: [{ id: 'fact', label: proud ? `Point to "${proud.title}"` : 'Say that work has begun', score: proud ? 1.6 + (solved ? .9 : 0) - (h ? .5 : 0) : -1.4, why: proud ? 'You had the date, the cost and one name. That was enough.' : 'They asked where. You said "soon".' }, { id: 'own', label: 'Admit it and say what changes', score: s.integrity > 48 ? 1.7 : .2, why: s.integrity > 48 ? 'Nobody had a reply ready for that.' : 'They have heard you admit things before.' }, { id: 'attack', label: 'Attack their record', score: (p?.dirtKnown ?? 0) > 40 ? 2 : -.8, why: (p?.dirtKnown ?? 0) > 40 ? 'You read out a page number. They reached for water.' : 'You had no page number. They did.' }] });
  out.push({ by: 'A voice from the third row', text: `"${SERVICE_NAME[low]}. My house, tonight. What will I get?"`, replies: [{ id: 'truth', label: `Say it is bad, and that it takes a year`, score: 1.5 + (s.integrity - 50) * .02, why: '"At least a year has twelve months in it," said the third row.' }, { id: 'big', label: 'Promise it by next month', score: trust(s) > 55 ? .6 : -1.8, why: trust(s) > 55 ? 'They want to believe you, so they did.' : 'The third row laughed first. Then everybody.' }, { id: 'number', label: 'Give the number and the plan', score: proud && proud.clauses.some(c => clauseById(c.id).svc === low) ? 2.4 : .3, why: proud && proud.clauses.some(c => clauseById(c.id).svc === low) ? 'You had a law, a date and a map. People took photographs of the map.' : 'You had a number. You did not have a plan.' }] });
  if (out.length < 3) out.push(brk ? { by: 'A reporter', text: `"You promised: ${brk.text}. The date has passed."`, replies: [{ id: 'own', label: 'Say you failed, and why', score: 1.8, why: 'The reporter closed the notebook.' }, { id: 'blame', label: 'Blame the last government', score: -1.5, why: 'The last government was also you, or felt like it.' }, { id: 'renew', label: 'Promise it again', score: -.6, why: 'It was cheaper the second time.' }] } : dirty ? { by: 'A reporter', text: '"Will you publish your accounts tonight?"', replies: [{ id: 'yes', label: 'Say yes', score: -1.6, why: 'You said yes. You did not do it. It is on tape.' }, { id: 'law', label: 'Say the court will decide', score: -.4, why: 'It is what people say.' }, { id: 'own', label: 'Say there is something you regret', score: 1.2, why: 'The room went quiet. It was not a bad quiet.' }] } : { by: 'A student', text: '"Why should somebody of my age stay here?"', replies: [{ id: 'job', label: 'Talk about work', score: a.services.jobs > 48 ? 2 : -.6, why: a.services.jobs > 48 ? 'She has an interview on Monday. She said so.' : 'She has applied for eleven jobs. She read them out.' }, { id: 'ask', label: 'Ask what would make her stay', score: 1.7, why: 'She talked for four minutes. It was the best part of the evening.' }, { id: 'proud', label: 'Say this is the greatest place on earth', score: -.7, why: 'She agreed, and asked again.' }] });
  return out.slice(0, 3);
}
export function debate(s: GameState, picks: number[]): ActResult {
  const c = s.campaign; if (!c || c.office === 'president') return { ok: false, msg: 'You are not in a race.' }; if (c.debate) return { ok: false, msg: 'One debate is enough for everybody.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  const q = debateQuestions(s), r = q.map((x, i) => x.replies[picks[i] ?? -1]); if (r.some(x => !x)) return { ok: false, msg: 'Answer all three questions.' }; s.days--;
  const p = chiefRival(s), g = clamp(r.reduce((t, x) => t + x!.score, 0) * .85 - ((p?.skill ?? 50) - 50) * .03 + gauss(s, .7) - (s.stress > 70 ? 1.2 : 0), -5, 5.5); c.momentum += g; c.debate = { score: g, lines: r.map(x => x!.why) }; news(s, g > 1 ? `${s.me.name} wins the night` : g < -1 ? `${p?.name ?? 'Rival'} wins the night` : 'A debate, and nobody hurt', r[0]!.why, g > 1 ? .4 : g < -1 ? -.4 : 0);
  return { ok: true, msg: `${r.map(x => x!.why).join(' ')} (${g >= 0 ? '+' : ''}${g.toFixed(1)} momentum)` };
}
export const worst = (s: GameState) => trustIn(s, s.me.tier);
