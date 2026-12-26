import { GROUPS, type ActResult, type Cohort, type GameState, type Group, type Rumour, type Tier } from './types';
import { addGrp, addStat, applyFx, clamp, low, news, newId, note } from './core';
import { chance, pick, range } from './rng';
import { CALLS, callById, RUMOURS, rumourById, type CallDef } from './content/calls';
import { COMPANIES } from './content/story';
import { blame, cause, within } from './cause';
import { chiefRival } from './study';
import { moodHouse } from './media';

/** Everything a person carries besides power: the phone, the family, tiredness, gossip, and what is left in the purse at the end of the month. */
const fill = (s: GameState, t: string) => t.replaceAll('{v}', s.areas[s.me.tier].name).replaceAll('{k}', s.child?.name ?? 'The child').replaceAll('{r}', chiefRival(s)?.name ?? 'Your rival').replaceAll('{c}', COMPANIES[(s.seed + s.turn) % COMPANIES.length]!);
export const callText = (s: GameState, id: string) => { const d = callById(id); return { from: fill(s, d.from), text: fill(s, d.text), say: (x: string) => fill(s, x), def: d }; };
export function addStress(s: GameState, d: number, why: string): void { const was = s.stress; s.stress = clamp(s.stress + d * (d > 0 ? 1 + (45 - s.family) / 220 : 1)); note(s, 'Stress', s.stress - was, why); }
export function addFamily(s: GameState, d: number, why: string): void { const was = s.family; s.family = clamp(s.family + d); note(s, 'Family', s.family - was, why); }

const lately = (s: GameState, k: string, n: number): boolean => { const x = s.used.find(u => u.startsWith(`pw:${k}@`)); return !!x && s.turn - Number(x.split('@')[1]) < n; };
const stamp = (s: GameState, k: string): void => { s.used = s.used.filter(u => !u.startsWith(`pw:${k}@`)); s.used.push(`pw:${k}@${s.turn}`); };

/* ---------- The phone ---------- */
export function ringPhones(s: GameState): void {
  s.calls = []; if (s.phase !== 'play' || s.me.role === 'president' && !chance(s, .4)) return;
  const n = chance(s, .82) ? chance(s, .3) ? 2 : 1 : 0, seen = (d: CallDef) => lately(s, `call-${d.id}`, 18);
  for (let i = 0; i < n; i++) { const w = CALLS.filter(d => (!d.tiers || d.tiers.includes(s.me.tier)) && !seen(d) && !s.calls.some(c => c.def === d.id)).map(d => ({ d, w: d.w(s) })); let r = range(s, 0, w.reduce((t, x) => t + x.w, 0)); for (const x of w) { r -= x.w; if (r <= 0 && x.w > 0) { s.calls.push({ id: newId(s, 'h'), def: x.d.id, from: fill(s, x.d.from) }); stamp(s, `call-${x.d.id}`); break; } } }
}
export function answerCall(s: GameState, id: string, i: number): ActResult {
  const c = s.calls.find(x => x.id === id), d = c && callById(c.def), o = d?.a[i]; if (!c || !d || !o) return { ok: false, msg: 'The line is dead.' };
  if ((o.days ?? 0) > s.days) return { ok: false, msg: `That takes ${o.days} working day${o.days === 1 ? '' : 's'}. You have ${s.days}.` };
  s.days -= o.days ?? 0; s.calls = s.calls.filter(x => x !== c); const why = `${fill(s, d.from)} called: ${low(o.label.replaceAll('"', ''))}`;
  if (o.fx) applyFx(s, o.fx, why); if (o.stress) addStress(s, o.stress, why); if (o.family) addFamily(s, o.family, why); if (o.later) s.delayed.push({ due: s.turn + o.later.in, tier: s.me.tier, fx: o.later.fx, why: o.later.why }); if (o.rumour) startRumour(s, o.rumour); for (const [i, d] of o.press ?? []) moodHouse(s, i, d, why); if (o.know) s.areas[s.me.tier].expect = Math.max(10, s.areas[s.me.tier].expect - .8);
  return { ok: true, msg: fill(s, o.say) };
}
function missCalls(s: GameState): void { for (const c of s.calls) { const m = callById(c.def).missed; within(s, cause(s, 'choice', `You did not pick up: ${c.from}`, [c.c]), () => { const why = `You did not pick up when ${/^Unknown/.test(c.from) ? 'an ' : ''}${low(c.from)} called`; if (m.fx) applyFx(s, m.fx, why); if (m.stress) addStress(s, m.stress, why); if (m.family) addFamily(s, m.family, why); if (m.rumour) startRumour(s, m.rumour); }); } s.calls = []; }

/* ---------- Rumours and videos ---------- */
export function startRumour(s: GameState, id: string, by = ''): Rumour | null {
  if (s.rumours.some(r => r.def === id)) return null; const d = rumourById(id), r: Rumour = { id: newId(s, 'u'), def: id, text: d.text, video: !!d.video, real: d.real(s), belief: clamp(range(s, 17, 27) + (d.video ? 7 : 0) + (55 - s.integrity) * .2, 10, 60), start: s.turn, by, group: d.group, tried: [] };
  s.rumours.push(r); if (s.rumours.length > 5) s.rumours.shift(); news(s, d.video ? `A clip is going around: ${d.text.charAt(0).toLowerCase()}${d.text.slice(1)}` : `They are saying it at the tea shop: ${d.text.charAt(0).toLowerCase()}${d.text.slice(1)}`, 'Nobody knows who said it first. Everybody knows who said it second.', -.3); return r;
}
export function answerRumour(s: GameState, id: string, how: 'facts' | 'own' | 'meet' | 'trace' | 'joke'): ActResult {
  const r = s.rumours.find(x => x.id === id); if (!r) return { ok: false, msg: 'Nobody is saying that any more.' }; if (r.tried.includes(how)) return { ok: false, msg: 'You have already tried that.' };
  const cost = { facts: 1, own: 0, meet: 2, trace: 1, joke: 0 }[how]; if (s.days < cost) return { ok: false, msg: `That takes ${cost} working day${cost > 1 ? 's' : ''}. You have ${s.days}.` }; if (how === 'trace' && s.influence < 3) return { ok: false, msg: 'You need 3 influence.' }; s.days -= cost; r.tried.push(how); const drop = (n: number) => { r.belief = clamp(r.belief - n); }, title = low(r.text);
  switch (how) {
    case 'facts': if (r.real) { drop(-12); addStat(s, 'integrity', -4, `You denied something true: ${title}`); return { ok: true, msg: 'You showed papers. Someone asked for the page you had left out. It is worse now, because it is true.' }; } drop(26 + s.integrity * .24); return { ok: true, msg: r.belief < 9 ? 'Dates, originals, one witness. By evening people were embarrassed to have repeated it.' : 'Half the street believes the papers. The other half has not reached that message yet.' };
    case 'own': if (!r.real) { drop(-16); addStat(s, 'integrity', -3, 'You apologised for something you did not do'); return { ok: true, msg: 'You apologised for something that never happened. Now it has a confession.' }; } drop(38); addStat(s, 'integrity', 4, `You admitted it: ${title}`); addGrp(s, s.me.tier, r.group, -1, `You admitted it: ${title}`); return { ok: true, msg: 'You said yes, it is true, and what you will do about it. The clip lost its music.' };
    case 'meet': for (const x of s.rumours) x.belief = clamp(x.belief - 20 - s.integrity * .1); addGrp(s, s.me.tier, 'all', 1.2, 'You sat in the open and took every question'); return { ok: true, msg: 'Four hours, one microphone, no stage. They asked about everything. By the end they were asking about each other.' };
    case 'trace': addStat(s, 'influence', -3, 'You asked favours to find who began a rumour'); if (chance(s, .55)) { const p = chiefRival(s); drop(18); if (p) { r.by = p.name; p.dirtKnown = clamp(p.dirtKnown + 16); } return { ok: true, msg: `The first message came from a phone that ${p?.name ?? 'a rival'}'s office pays for. Now you both know.` }; } return { ok: true, msg: 'It went through nine groups, a temple committee and your own aunt. Nobody started it.' };
    case 'joke': if (chance(s, .3 + s.integrity / 220 + (r.video ? .12 : 0))) { drop(24); addGrp(s, s.me.tier, 'youth', 2, 'You laughed at yourself and it spread faster than the rumour'); return { ok: true, msg: 'You posted your own version, with a buffalo. It has beaten the original by a lakh of views.' }; } drop(-11); addGrp(s, s.me.tier, 'elders', -1, 'Your joke about the rumour was not funny'); return { ok: true, msg: 'It was not funny. Now there are two clips.' };
  }
}
function tickRumours(s: GameState): void {
  for (const r of s.rumours) {
    r.belief = clamp(r.belief + (r.video ? 7 : 4) + (56 - s.integrity) * .14 + (s.press - 30) * .06 + range(s, -4, 5) - (s.turn - r.start) * 5.5);
    if (r.belief >= 12) within(s, r.n ??= cause(s, 'event', `People believed it: ${low(r.text)}`, [r.c]), () => addGrp(s, s.me.tier, r.group, -r.belief * (r.group === 'all' ? .032 : .06), `Rumour: ${low(r.text)}`));
  }
  s.rumours = s.rumours.filter(r => r.belief >= 8 && s.turn - r.start < 7);
  if (s.me.role !== 'president' && s.rumours.length < 2 && chance(s, .17 + s.press / 420)) { const w = RUMOURS.map(d => ({ d, w: lately(s, `ru-${d.id}`, 14) ? 0 : d.w(s) })); let q = range(s, 0, w.reduce((t, x) => t + x.w, 0)); for (const x of w) { q -= x.w; if (q <= 0 && x.w > 0) { stamp(s, `ru-${x.d.id}`); within(s, cause(s, 'world', `A rumour began: ${low(x.d.text)}`, blame(s, /Trust|Support/, -1, s.turn - 4, 1)), () => startRumour(s, x.d.id)); break; } } }
}

/* ---------- Tiredness and home ---------- */
export function rest(s: GameState, how: 'rest' | 'home' | 'late'): ActResult {
  if (how === 'late') { if (s.used.includes('late')) return { ok: false, msg: 'You have already worked through the nights this quarter.' }; s.used.push('late'); s.days += 2; addStress(s, 17, 'You worked through the nights'); addFamily(s, -5, 'You worked through the nights'); return { ok: true, msg: 'Two more days, made out of nights. The tea was very strong.' }; }
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' }; if (s.used.filter(x => x === how).length >= 2) return { ok: false, msg: how === 'rest' ? 'You have slept enough this quarter.' : 'They are glad, and they also have work to do.' }; s.days--; s.used.push(how);
  if (how === 'rest') { addStress(s, -21, 'You slept'); return { ok: true, msg: 'You slept eleven hours. The country was still there.' }; } addStress(s, -10, 'A day at home'); addFamily(s, 15, 'A day at home'); return { ok: true, msg: pick(s, ['You fixed the kitchen tap yourself. It took four hours. Nobody voted on it.', 'You lost at carrom to a seven-year-old, on merit.', 'You carried the gas cylinder up. The neighbours came out to look.']) };
}
/** Called as the quarter turns, before new trouble arrives. */
export function tickLife(s: GameState, daysLeft: number): void {
  missCalls(s); tickRumours(s); const busy = daysLeft < 1 ? 5 : daysLeft < 3 ? 1 : -4, load = busy + (s.crisisLog.at(-1)?.turn === s.turn - 1 ? 5 : 0) + Math.min(6, s.cases.filter(c => c.status === 'open').length * 2) + s.secrets.filter(x => x.owner === 'me' && !x.out).length * .8 - 4; addStress(s, load, 'The work of the last three months'); addFamily(s, -2.4 + (55 - s.family) * .02, 'Time passes at home too');
  if (s.family < 22 && !lately(s, 'homehurt', 8)) { stamp(s, 'homehurt'); within(s, cause(s, 'event', 'Your family stopped waiting for you', blame(s, 'Family', -1, s.turn - 8)), () => { addStress(s, 14, 'Your family stopped waiting for you'); addGrp(s, s.me.tier, 'elders', -2, 'People heard that you never go home'); news(s, 'A leader\'s family eats alone', 'The neighbours are not gossiping. They are only answering questions.', -.3); }); }
  if (s.stress >= 92) within(s, cause(s, 'event', 'You collapsed at work', blame(s, 'Stress', 1, s.turn - 5, 3)), () => { s.stress = 52; s.used.push('sick'); addGrp(s, s.me.tier, 'all', 1.5, 'People worried when you fell ill'); addStat(s, 'influence', -5, 'Others ran things while you were in hospital'); addFamily(s, 9, 'They sat beside the hospital bed'); news(s, 'Leader taken to hospital', 'The doctor used the word "sleep" four times.', -.2); });
}
/** Working days for the new quarter, after tiredness has taken its share. */
export const daysFor = (s: GameState, base: number): number => Math.max(3, base - (s.stress > 82 ? 2 : s.stress > 66 ? 1 : 0) - (s.used.includes('sick') ? 3 : 0));

/* ---------- Families ---------- */
export const PAY: Record<Tier, [number, number, number]> = { village: [7200, 14500, 36000], city: [12500, 29000, 92000], state: [9200, 21000, 68000], union: [9400, 21500, 70000] }, GK: Record<Group, number> = { farmers: .92, workers: .86, traders: 1.3, youth: .95, women: .84, elders: .82 };
export const BAND: [number, number, number] = [.46, .4, .14];
export const PEOPLE_COUNT: Record<Tier, string> = { village: 'village', city: 'city', state: 'state', union: 'union' };
export interface Purse { income: number; food: number; water: number; health: number; travel: number; power: number; rent: number; left: number }
/** One family's month, in rupees. Bad public services are paid for at home: tankers, private doctors, autos, candles. */
export function purse(s: GameState, c: Cohort, tier: Tier = s.me.tier): Purse {
  const v = s.areas[tier].services, price = priceLevel(s), b = c.band, k = [1, 1.35, 2.2][b]!, city = tier === 'village' ? .8 : tier === 'city' ? 1.25 : 1, gap = (x: number) => Math.max(0, 72 - x) / 72, income = c.income, food = Math.round(income * [.46, .36, .22][b]! * price), water = Math.round(620 * gap(v.water) * k * city), health = Math.round(1450 * gap(v.health) * k), travel = Math.round(780 * gap(v.roads) * k * city), power = Math.round(520 * gap(v.power) * k), rent = Math.round(income * (tier === 'village' ? .06 : .2) * (1 + gap(v.homes) * .5));
  return { income: Math.round(income), food, water, health, travel, power, rent, left: Math.round(income - food - water - health - travel - power - rent - income * .16) };
}
/** Prices compared with the day the story began. */
export const priceLevel = (s: GameState): number => s.econ.hist.filter(h => h.turn > 0).reduce((t, h) => t * (1 + (h.inflation - 4.2) / 400), 1);
export function makePeople(s: GameState): void { s.people = []; for (const g of GROUPS) for (const band of [0, 1, 2] as const) s.people.push({ g, band, share: BAND[band], income: PAY[s.me.tier][band] * GK[g], left: 0, debt: band === 0 ? 2.2 : band === 1 ? 1 : .2 }); for (const c of s.people) c.left = purse(s, c).left; }
export const inTrouble = (s: GameState): number => { const k = s.people.reduce((t, c) => t + c.share, 0) || 1; return s.people.reduce((t, c) => t + c.share * clamp(.5 - c.left / (c.income * .3) + c.debt * .06, 0, 1), 0) / k; };
function tickPeople(s: GameState): void {
  const jobs = s.areas[s.me.tier].services.jobs, move: Partial<Record<Group, number>> = {}; for (const c of s.people) {
    c.income *= 1 + (s.econ.growth - 5.2) / 700 + (jobs - 44) / 5200 * (c.band === 0 ? 1.4 : 1) + range(s, -.004, .004); const p = purse(s, c), was = c.left; c.left = p.left; c.debt = clamp(c.debt + (p.left < 0 ? -p.left / c.income * 1.2 : -p.left / c.income * .6), 0, 14); move[c.g] = (move[c.g] ?? 0) + (p.left - was) / c.income * c.share;
  }
  for (const g of GROUPS) { const d = clamp((move[g] ?? 0) * 34, -1.6, 1.6); if (Math.abs(d) > .25) addGrp(s, s.me.tier, g, d, d > 0 ? 'More money left at the end of the month' : 'Less money left at the end of the month'); }
}
export const familyTurn = (s: GameState): void => tickPeople(s);
