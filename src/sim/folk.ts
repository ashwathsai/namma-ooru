/** Everybody in the street is somebody. A figure in the crowd is one of the groups the simulation counts, given a name, a home, a job, a purse and a trouble. The same figure is always the same person. */
import { SERVICES, type ActResult, type Action, type GameState, type Group, type Met, type Service, type Tier } from './types';
import { addGrp, clamp, LIKES, personName, weightOf } from './core';
import { chance, hashSeed, int, pick, range } from './rng';
import { BAND, PAY, purse, type Purse } from './life';
import { addClue } from './people';
import { problemById } from './content/problems';
import { FAMILY, KID_TROUBLE, TROUBLES, WORK } from './content/folk';

export interface Folk { id: string; name: string; g: 'f' | 'm'; age: number; group: Group; band: 0 | 1 | 2; job: string; family: string; money: Purse; debt: number; need: Service; trouble: string; done: string; view: number; like: number; met?: Met }
export const tierOf = (place: string): Tier => place === 'village' ? 'village' : place === 'town' || place === 'city' ? 'city' : place === 'delhi' ? 'union' : 'state';
const GAP: Partial<Record<Service, keyof Purse>> = { water: 'water', health: 'health', roads: 'travel', power: 'power' };
/** Works out who somebody is. Nothing is stored: it comes from the seed, the place and the spot in the crowd. */
export function folk(s: GameState, id: string, g: 'f' | 'm', base: number): Folk {
  const place = id.split('.')[0]!, tier = tierOf(place), o = { rng: hashSeed(`${s.seed}|${id}|${g}${base}`) >>> 0, me: s.me } as GameState, age = Math.min(92, base + Math.floor(s.turn / 4)), a = s.areas[tier], name = personName(o, g, place === 'delhi'), kid = age < 18;
  const roll = range(o, 0, 1), band = (roll < BAND[0] ? 0 : roll < BAND[0] + BAND[1] ? 1 : 2) as 0 | 1 | 2, group: Group = kid || age < 28 ? 'youth' : age > 60 ? 'elders' : g === 'f' && chance(o, .55) ? 'women' : tier === 'village' ? pick(o, ['farmers', 'farmers', 'workers', 'workers', 'traders'] as Group[]) : pick(o, ['workers', 'workers', 'traders'] as Group[]);
  const rural = tier === 'village', work = WORK[group][rural ? 'v' : 'c'][band], job = kid ? (age < 11 ? 'Pupil, primary school' : 'Pupil, high school') : pick(o, work), family = pick(o, FAMILY[kid ? 'kid' : age < 28 ? 'young' : age > 60 ? 'old' : 'grown']);
  const c = s.people.find(p => p.g === group && p.band === band), k = range(o, .82, 1.18), income = (c?.income ?? PAY[tier][band]) * PAY[tier][band] / PAY[s.me.tier][band] * k, money = purse(s, { g: group, band, share: 1, income, left: 0, debt: 0 }, tier), debt = Math.max(0, (c?.debt ?? 1) * range(o, .4, 1.7));
  const likes = LIKES[group], bother = (v: Service) => (75 - a.services[v]) * (.55 + (likes[v] ?? 0) * 1.6 + (kid && v === 'schools' ? .5 : 0) + range(o, 0, .5)) + (GAP[v] ? money[GAP[v]!] / Math.max(1, income) * 90 : 0), need = SERVICES.map(v => ({ v, x: bother(v) })).sort((x, y) => y.x - x.x)[0]!.v, t = kid ? pick(o, KID_TROUBLE) : pick(o, TROUBLES[need]);
  const met = s.met.find(m => m.id === id && m.name === name), view = clamp(a.groups[group] + range(o, -16, 16) + (met ? (met.helped ? 24 : 7) + clamp((a.services[met.need] - met.was) * .8, -14, 14) : 0));
  return { id, name, g, age, group, band, job, family, money, debt, need: kid && need !== 'schools' && chance(o, .5) ? 'schools' : need, trouble: t[0], done: t[1], view, like: weightOf(tier)[group] * BAND[band], met };
}
/** What moved this person's group most lately, in the direction they feel. */
export function whyFeel(s: GameState, f: Folk): string { const sign = f.view >= 50 ? 1 : -1, tier = tierOf(f.id.split('.')[0]!); if (f.met?.helped) return `You helped ${f.name} yourself`; if (tier !== s.me.tier) return ''; const l = s.log.filter(x => !x.why.startsWith('Your background') && x.what === 'Support: ' + f.group && s.turn - x.turn < 6 && x.delta * sign > .4).sort((x, y) => y.delta * sign - x.delta * sign)[0]; return l?.why ?? ''; }
const n = (s: GameState, k: string) => s.used.filter(x => x.startsWith(k)).length;
export const HELLOS = 3, HELPS = 2;
/** Why you cannot stop for them now, or ''. */
export function meetBlock(s: GameState, f: Folk, how: 'hello' | 'help'): string {
  if (how === 'hello') return f.met?.turn === s.turn ? 'You have already listened to them this quarter' : n(s, 'hello:') >= HELLOS ? 'You have stopped for enough people this quarter' : '';
  return f.met?.helped ? 'You have already helped them' : n(s, 'fix:') >= HELPS ? 'You have helped enough people yourself this quarter' : s.days < 1 ? 'Needs 1 working day' : '';
}
/** What they say when you meet again. */
export function again(s: GameState, f: Folk): string {
  const m = f.met; if (!m || m.turn === s.turn) return ''; if (m.helped) return '"You did it yourself. My neighbours still ask which party you belong to. I say, the one with a screwdriver."'; const d = s.areas[tierOf(f.id.split('.')[0]!)].services[m.need] - m.was;
  return d > 4 ? '"You stopped last time and asked. It is better now. I told the whole bus it was you."' : d < -4 ? '"You stopped last time and asked. It is worse now. Was it something I said?"' : '"You stopped last time and asked. Nothing has changed, except that you came back. That is something."';
}
export function meet(s: GameState, a: Extract<Action, { t: 'meet' }>): ActResult {
  const f = folk(s, a.id, a.g, a.age), no = meetBlock(s, f, a.how), tier = tierOf(a.id.split('.')[0]!); if (no) return { ok: false, msg: no + '.' };
  const first = !s.used.includes(`hello:${f.group}`) && !s.used.includes(`fix:${f.group}`), m: Met = f.met ?? { id: a.id, name: f.name, turn: s.turn, need: f.need, was: s.areas[tier].services[f.need] };
  if (!f.met) { s.met.push(m); if (s.met.length > 40) s.met.splice(Math.max(0, s.met.findIndex(x => !x.helped)), 1); } const old = again(s, f), better = f.met ? s.areas[tier].services[m.need] - m.was : 0; m.turn = s.turn; m.need = f.need; m.was = s.areas[tier].services[f.need];
  if (a.how === 'help') { s.days--; s.used.push(`fix:${f.group}`); m.helped = true; addGrp(s, tier, f.group, first ? 1.3 : .7, `You helped ${f.name} yourself`); s.delayed.push({ due: s.turn + 1 + int(s, 0, 1), tier, fx: { grp: { [f.group]: .9 } }, why: `Word went round that you helped ${f.name}` }); return { ok: true, msg: f.done }; }
  s.used.push(`hello:${f.group}`); addGrp(s, tier, f.group, clamp((first ? .6 : .25) + better * .03, -.6, 1.1), better < -4 ? `${f.name} told people that nothing got better` : `You stopped and listened to ${f.name}`);
  const p = !s.used.includes('told') && tier === s.me.tier ? s.problems.filter(x => x.status === 'open' && x.tier === tier).sort((x, y) => Number(problemById(y.def).svc === f.need) - Number(problemById(x.def).svc === f.need))[0] : undefined;
  if (p && chance(s, .55)) { s.used.push('told'); const c = addClue(s, p, 'voice', .62, .6); return { ok: true, msg: `${old ? old + ' ' : ''}${c.text}`, clue: c }; } return { ok: true, msg: old || f.trouble };
}
