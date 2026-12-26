import { blame, during } from './cause';
import { mark } from './study';
import { SERVICES, SERVICE_NAME, type ActResult, type Action, type Citizen, type Clue, type GameState, type Method, type Office, type Problem, type PromiseItem, type Service, type Tier } from './types';
import { addCash, addGrp, addStat, childMark, clamp, makePol, news, polById, remember, unit, money } from './core';
import { chance, int, pick, range } from './rng';
import { FALSE_LEADS, PROBLEMS, problemById, SPOT_NAME } from './content/problems';
import { RIVAL_AGE, LEADER_AGE, CHILD_AGE, ROLES } from './content/story';
import { clauseById } from './content/clauses';

/* ---------- Problems and evidence ---------- */
export function newProblem(s: GameState, only?: string): void {
  const tier = s.me.tier, openNow = s.problems.filter(p => p.status === 'open' && p.tier === tier), a = s.areas[tier];
  const fits = PROBLEMS.filter(p => p.tiers.includes(tier) && !s.problems.some(x => x.def === p.id && x.tier === tier && (x.status === 'open' || s.turn - x.seenAt < 16))); if (!fits.length || openNow.length >= 4) return;
  const d = only ? problemById(only) : fits.map(p => ({ p, k: a.services[p.svc] + range(s, 0, 26) - (s.me.role === 'minister' && s.me.portfolio.includes(p.svc) ? 40 : 0) })).sort((x, y) => x.k - y.k)[0]!.p;
  s.problems.push({ id: 'q' + s.nextId++, def: d.id, tier, cause: pick(s, d.causes).id, clues: [], tried: [], age: 0, status: 'open', fix: 0, seenAt: s.turn }); news(s, d.title, d.story, -.3);
}
export const METHOD: Record<Method, { name: string; days: number; right: number; weight: number; text: string; cost: number }> = {
  voice: { name: 'Ask people', days: 1, right: .66, weight: 1, text: 'Quick. People can be wrong, or paid.', cost: 0 }, site: { name: 'Visit the place', days: 2, right: .9, weight: 2, text: 'Go in person in the 3D world and it takes only 1 day.', cost: 0 },
  papers: { name: 'Read the papers', days: 2, right: .88, weight: 2, text: 'Registers, bills, maps.', cost: 0 }, audit: { name: 'Order a full audit', days: 3, right: 1, weight: 4, text: 'Certain, and it costs public money.', cost: .003 },
};
export function addClue(s: GameState, p: Problem, method: Method, right: number, weight: number): Clue {
  const d = problemById(p.def), truth = d.causes.find(c => c.id === p.cause)!, ok = chance(s, right); let c: Clue;
  const text = (x: typeof truth) => method === 'voice' ? x.voice : method === 'site' ? x.site : x.papers;
  if (ok) c = { causeId: truth.id, method, text: text(truth), weight, turn: s.turn }; else if (method === 'voice' && chance(s, .5)) c = { causeId: '', method, text: pick(s, FALSE_LEADS), weight: 0, turn: s.turn }; else { const o = pick(s, d.causes.filter(x => x.id !== truth.id)); c = { causeId: o.id, method, text: text(o), weight: weight * .7, turn: s.turn }; }
  if (!p.clues.some(x => x.text === c.text)) p.clues.push(c); return c;
}
export function investigate(s: GameState, a: Extract<Action, { t: 'investigate' }>): ActResult {
  const p = s.problems.find(x => x.id === a.id && x.status === 'open'); if (!p) return { ok: false, msg: 'That problem is no longer open.' }; const m = METHOD[a.method]; if (p.tried.includes(a.method)) return { ok: false, msg: 'You have already done that for this problem.' };
  const days = a.method === 'site' && a.onSite ? 1 : m.days; if (s.days < days) return { ok: false, msg: `That takes ${days} working day${days > 1 ? 's' : ''}. You have ${s.days}.` };
  if (a.method === 'audit' && s.me.role === 'opposition') return { ok: false, msg: 'Only someone in office can order an audit. File an RTI instead.' };
  s.days -= days; p.tried.push(a.method); if (m.cost) addCash(s, s.me.tier, -m.cost * s.budgets[s.me.tier].revenue, `Audit: ${problemById(p.def).title}`);
  const c = addClue(s, p, a.method, a.method === 'site' && a.onSite ? .97 : m.right, m.weight + (a.onSite ? .5 : 0)); return { ok: true, msg: c.text, clue: c };
}
export function causeScores(p: Problem): { id: string; label: string; w: number }[] { return problemById(p.def).causes.map(c => ({ id: c.id, label: c.label, w: p.clues.filter(x => x.causeId === c.id).reduce((t, x) => t + x.weight, 0) })).sort((a, b) => b.w - a.w); }

/* ---------- Citizens ---------- */
const JOBS: [string, Citizen['group'], Service, string, Citizen['place']][] = [
  ['Tea seller', 'traders', 'roads', 'market', 'village'], ['Farmer', 'farmers', 'water', 'lake', 'village'], ['Health worker', 'women', 'health', 'clinic', 'village'], ['Headteacher', 'elders', 'schools', 'school', 'village'], ['Farm labourer', 'workers', 'homes', 'homes', 'village'], ['Panchayat clerk', 'workers', 'safety', 'office', 'village'],
  ['Auto driver', 'workers', 'roads', 'busstand', 'town'], ['Nurse', 'women', 'health', 'clinic', 'town'], ['Shopkeeper', 'traders', 'power', 'market', 'town'], ['College student', 'youth', 'jobs', 'busstand', 'town'], ['Retired railwayman', 'elders', 'nature', 'lake', 'town'],
  ['Delivery rider', 'youth', 'roads', 'road', 'city'], ['Mill supervisor', 'workers', 'jobs', 'mill', 'city'], ['Domestic worker', 'women', 'homes', 'homes', 'city'], ['Small factory owner', 'traders', 'power', 'mill', 'city'], ['Retired judge', 'elders', 'safety', 'office', 'city'], ['Waste picker', 'women', 'nature', 'dump', 'city'],
];
export function makeCitizens(s: GameState, name: (g: 'f' | 'm') => string): void {
  let i = 0; for (const [job, group, need, spot, place] of JOBS) { const g = group === 'women' ? 'f' : chance(s, .45) ? 'f' : 'm'; s.citizens.push({ id: 'z' + i, name: name(g), g, age: group === 'youth' ? int(s, 18, 25) : group === 'elders' ? int(s, 61, 74) : int(s, 28, 52), job, group, need, place, spot, feel: int(s, -6, 10), memories: [], talked: -1, look: int(s, 0, 99) }); i++; }
  const g = chance(s, .6) ? 'f' : 'm', first = name(g), kid: Citizen = { id: 'zchild', name: first, g, age: CHILD_AGE, job: 'Pupil, class 4', group: 'youth', need: 'schools', place: 'village', spot: 'school', feel: 12, memories: [], talked: -1, child: true, look: int(s, 0, 99) }; s.citizens.push(kid);
  s.child = { citizenId: kid.id, name: first, g, bornTurn: -CHILD_AGE * 4, stance: 6, log: [], rival: false, events: [], peace: 0 };
}
export const childAge = (s: GameState) => s.child ? CHILD_AGE + Math.floor(s.turn / 4) : 0;
export function tickChild(s: GameState): void {
  const k = s.child, c = s.citizens.find(x => x.child); if (!k || !c) return; const age = childAge(s); c.age = age; c.job = age < 12 ? 'Pupil, primary school' : age < 18 ? 'Pupil, high school' : age < 22 ? 'College student' : age < RIVAL_AGE ? 'Organiser in the low colony' : 'Politician';
  if (!k.rival && s.turn % 4 === 0 && age > CHILD_AGE) { const v = s.areas.village.services, x = (v.schools + v.health + v.homes) / 3; const d = clamp((x - s.areas.village.expect) * .22, -4, 4); if (Math.abs(d) >= 1) { k.stance = clamp(k.stance + d, -100, 100); k.log.push({ turn: s.turn, text: d > 0 ? `At ${age}, my school and my street were getting better.` : `At ${age}, my school and my street were getting worse.`, delta: Math.round(d * 10) / 10 }); if (k.log.length > 16) k.log.splice(2, 1); } }
  if (!k.rival && age >= RIVAL_AGE) {
    during(s, 'event', [...k.log].filter(l => l.c).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 4).map(l => l.c), `${k.name} enters politics`, () => { k.rival = true; const party = pick(s, s.parties.filter(p => p.id !== s.me.partyId)), p = makePol(s, party.id); p.name = k.name; p.g = k.g; p.skill = clamp(66 + Math.abs(k.stance) * .16, 60, 90); p.greed = .1; p.dirt = 6; p.origin = 'child'; p.grudge = clamp(35 - k.stance * .5); k.polId = p.id; party.vote += .02;
    if (s.campaign && childStands(s, s.campaign.office)) s.campaign.rivals = [p.id, ...s.campaign.rivals.filter(r => polById(s, r)?.partyId !== party.id)].slice(0, 2);
    news(s, `${k.name}, ${age}, joins ${party.name}`, k.stance >= 20 ? '"Someone kept a promise to me once. I am here to see that it is not an accident."' : k.stance <= -20 ? '"I know exactly what a broken promise weighs. I carried it to school."' : '"I grew up inside their decisions. I would like to make some."', 0); });
  } else if (k.rival && k.polId && age >= LEADER_AGE) { const p = s.pols.find(x => x.id === k.polId), party = s.parties.find(x => x.id === p?.partyId); if (p && party && !p.ruined && !k.leads) { k.leads = true; if (party.leaderId !== p.id) { party.leaderId = p.id; news(s, `${party.name} chooses ${k.name}, ${age}, as its leader`, 'Four years of village meetings, and a list of every promise you made.', 0); } } }
}
/** Old enough for that office on the day of the vote? 21 for a village or a city, 25 for the Assembly and Parliament. */
export const childStands = (s: GameState, office: Office): boolean => !!s.child?.rival && !!s.child.polId && office !== 'president' && childAge(s) >= ROLES[office].minAge && !polById(s, s.child.polId)?.ruined;
export function talk(s: GameState, a: Extract<Action, { t: 'talk' }>): ActResult {
  const c = s.citizens.find(x => x.id === a.id); if (!c) return { ok: false, msg: 'They have gone home.' }; if (c.talked === s.turn) return { ok: false, msg: `You have already sat with ${c.name} this quarter.` };
  const free = s.used.filter(x => x === 'talk').length < 4; if (!free && s.days < 1) return { ok: false, msg: 'No working days left this quarter.' }; if (!free) s.days--; s.used.push('talk'); mark(s, 'talk'); c.talked = s.turn; s.stats.talks++; const tier: Tier = s.me.tier;
  switch (a.topic) {
    case 'listen': { c.feel = clamp(c.feel + 3, -100, 100); addGrp(s, tier, c.group, .7, `You listened to ${c.name}`); const p = s.problems.filter(x => x.status === 'open' && x.tier === tier).sort((x, y) => Number(problemById(y.def).svc === c.need) - Number(problemById(x.def).svc === c.need))[0]; if (p && !p.clues.some(x => x.method === 'voice' && x.turn === s.turn)) { const k = addClue(s, p, 'voice', problemById(p.def).svc === c.need ? .8 : .58, 1); return { ok: true, msg: `About "${problemById(p.def).title.toLowerCase()}": ${k.text}`, clue: k }; } return { ok: true, msg: `${c.name} talks about ${SERVICE_NAME[c.need].toLowerCase()} until the tea is cold.` }; }
    case 'explain': { const b = [...s.bills].reverse().find(x => x.status === 'passed' && s.turn - x.turn < 8); if (!b) return { ok: true, msg: 'You had nothing recent to explain. They noticed.' }; const hit = b.clauses.some(x => clauseById(x.id).svc === c.need); const d = hit ? 7 : s.integrity > 50 ? 2 : -2; c.feel = clamp(c.feel + d, -100, 100); addGrp(s, tier, c.group, hit ? 1.2 : .4, `You explained "${b.title}" in person`); return { ok: true, msg: hit ? `"So that is what it does. Nobody told us." ${c.name} will tell others.` : `"And what is in it for this street?" You had no quick answer.` }; }
    case 'help': { const cost = unit(s) * .06; if (s.funds < cost) return { ok: true, msg: `You wanted to help and your fund is short by ${money(cost - s.funds)}.` }; s.funds -= cost; remember(s, c.id, 'You paid for my medicines yourself, without a camera.', 13); addGrp(s, tier, c.group, .8, `You helped ${c.name}`); return { ok: true, msg: `${c.name} wrote your name and the amount on the back of a calendar. "I will return it."` }; }
    case 'sorry': { const bad = [...c.memories].reverse().find(m => m.delta < -3); if (!bad) return { ok: true, msg: `"Sorry for what?" ${c.name} looks worried now.` }; bad.delta *= .4; c.feel = clamp(c.feel + 9, -100, 100); addStat(s, 'integrity', 1, `You apologised to ${c.name}`); if (c.child) childMark(s, 'You said sorry to me.', 6); return { ok: true, msg: `"Nobody in your line of work has ever said that word to me."` }; }
    case 'vote': if (!s.campaign) return { ok: true, msg: '"Is there an election? Nobody has come to fix the road."' }; if (c.feel >= 8) { s.campaign.momentum += .5; return { ok: true, msg: `"You have mine, and my sister's house." (+0.5 momentum)` }; } c.feel -= 2; return { ok: true, msg: '"You come when you need something. I also need something."' };
  }
}

/* ---------- Promises ---------- */
export function makePromise(s: GameState, a: Extract<Action, { t: 'promise' }>): ActResult {
  if (s.me.role === 'president') return { ok: false, msg: 'A President does not make policy promises.' }; if (s.promises.filter(p => p.status === 'open').length >= 6) return { ok: false, msg: 'Six promises are already open. Keep one first.' }; if (s.used.filter(x => x === 'promise').length >= 2) return { ok: false, msg: 'Two promises a quarter is already a lot.' };
  const tier = s.me.tier, k = clamp(a.ambition, 1, 3) as 1 | 2 | 3, id = 'pr' + s.nextId; let p: PromiseItem; const base = { id, kind: a.kind, tier, made: s.turn, to: a.to, status: 'open' as const };
  if (a.kind === 'service') { const v = (SERVICES as readonly string[]).includes(a.service ?? '') ? a.service! : 'roads'; const target = Math.round(Math.min(92, s.areas[tier].services[v] + [4, 8, 13][k - 1]!)); p = { ...base, service: v, target, due: s.turn + [5, 6, 7][k - 1]!, text: `${SERVICE_NAME[v]} up to ${target}` }; }
  else if (a.kind === 'tax') { if (!ROLES[s.me.role].exec) return { ok: false, msg: 'You do not set taxes, so you cannot promise them.' }; p = { ...base, target: s.budgets[tier].tax, due: s.turn + [4, 7, 10][k - 1]!, text: 'No tax rise' }; }
  else if (a.kind === 'debt') { if (!ROLES[s.me.role].exec) return { ok: false, msg: 'You do not hold the cheque book.' }; p = { ...base, target: [0, .02, .05][k - 1]!, due: s.turn + 6, text: k === 1 ? 'Account never overdrawn at the deadline' : `At least ${[0, 2, 5][k - 1]}% of a year's revenue in the account` }; }
  else if (a.kind === 'clean') p = { ...base, target: [.02, .04, .07][k - 1]!, due: s.turn + 8, text: `Cut waste and theft by ${[2, 4, 7][k - 1]} points` }; else { if (!s.house) return { ok: false, msg: 'You have no seat to pass a law from.' }; p = { ...base, target: s.stats.passed + k, due: s.turn + [4, 6, 8][k - 1]!, text: `Pass ${k} law${k > 1 ? 's' : ''}` }; }
  if (a.kind === 'clean') p.target = clamp(s.areas[tier].leak - p.target, .05, .6);
  if (s.promises.some(x => x.status === 'open' && x.kind === p.kind && x.service === p.service)) return { ok: false, msg: 'You have already promised that. Keep it first.' };
  s.nextId++; s.promises.push(p); s.used.push('promise'); const broken = s.promises.filter(x => x.status === 'broken').length, belief = clamp(1.15 - broken * .22 + (s.integrity - 50) * .006, .1, 1.3); addGrp(s, tier, 'all', k * 1.1 * belief, `You promised: ${p.text}`); if (s.campaign) s.campaign.momentum += .7 * belief; if (a.to) remember(s, a.to, `You promised me: ${p.text}.`, 3);
  return { ok: true, msg: belief < .6 ? 'You said it. Someone at the back laughed.' : 'It is on the promise board now, with a date.' };
}
export function tickPromises(s: GameState): void {
  for (const p of s.promises) {
    if (p.status !== 'open' || p.due > s.turn) continue; const a = s.areas[p.tier], b = s.budgets[p.tier]; const ok = p.kind === 'service' ? a.services[p.service!] >= p.target - .5 : p.kind === 'tax' ? b.tax <= p.target + .003 : p.kind === 'debt' ? b.cash / b.revenue >= p.target : p.kind === 'clean' ? a.leak <= p.target + .004 : s.stats.passed >= p.target; const size = p.kind === 'service' ? 2 : 1.5;
    mark(s, ok ? 'kept' : 'broken'); during(s, 'event', [p.c, ...(p.kind === 'service' ? blame(s, SERVICE_NAME[p.service!], ok ? 1 : -1, p.made) : [])], `${ok ? 'Promise kept' : 'Promise broken'}: ${p.text}`, () => { p.status = ok ? 'kept' : 'broken'; if (ok) { addGrp(s, s.me.tier, 'all', size * 1.9, `Promise kept: ${p.text}`); addStat(s, 'integrity', 3.5, `Promise kept: ${p.text}`); p.note = 'Kept on time'; } else { addGrp(s, s.me.tier, 'all', -size * 2.3, `Promise broken: ${p.text}`); addStat(s, 'integrity', -5, `Promise broken: ${p.text}`); p.note = p.kind === 'service' ? `It reached ${Math.round(a.services[p.service!])}` : 'The deadline passed'; }
    if (p.to) remember(s, p.to, ok ? `You kept your word: ${p.text}.` : `You promised me "${p.text}". It did not happen.`, ok ? 18 : -20); if (s.child && p.kind === 'service' && (p.service === 'schools' || p.service === 'homes') && p.tier === s.me.tier) childMark(s, ok ? `You promised "${p.text}" and did it.` : `You promised "${p.text}". I waited.`, ok ? 9 : -10);
    news(s, ok ? `Promise kept: ${p.text.toLowerCase()}` : `Promise broken: ${p.text.toLowerCase()}`, ok ? 'The date was written on the board. So is the tick.' : `${p.note}. The board does not have an eraser.`, ok ? .5 : -.5); });
  } if (s.promises.length > 50) s.promises = s.promises.filter(p => p.status === 'open' || s.turn - p.due < 40);
}
export const spotText = (d: string) => SPOT_NAME[problemById(d).spot];
