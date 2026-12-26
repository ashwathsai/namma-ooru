import { GROUPS, SERVICES, type Area, type Budget, type GameState, type Group, type RoleId, type Service, type Tier } from './types';
import { applyFx, avgService, clamp, makePol, news, personName, UNIT, note } from './core';
import { gauss, hashSeed, int, pick, range } from './rng';
import { BACKGROUNDS, CHALLENGES, PARTIES, ROLES, type ChallengeDef } from './content/story';
import { stateById } from './content/states';
import { POOLS } from './content/names';
import { ECON_START, firstBonds, tickEcon } from './economy';
import { freshHouses } from './house';
import { makeCitizens, newProblem } from './people';
import { newFiles } from './president';
import { startCrisis } from './crisis';

export interface NewGame { name: string; g: 'f' | 'm'; look: number; stateId: string; background: string; partyId: string; seed: number; hard: 1 | 2; mode: 'career' | 'challenge' | 'daily'; challengeId?: string; date?: string; role?: RoleId }
export const VERSION = 1;
export function newGame(o: NewGame): GameState {
  const ch = o.mode === 'career' ? null : o.mode === 'daily' ? dailyDef(o.date!) : CHALLENGES.find(c => c.id === o.challengeId)!; const seed = ch ? ch.seed : o.seed, stateId = ch ? ch.stateId : o.stateId, role: RoleId = ch?.role ?? o.role ?? 'ward', R = ROLES[role], st = stateById(stateId), pool = POOLS[st.region];
  const revenue: Record<Tier, number> = { village: 1.6, city: 1500, state: Math.max(9000, st.pop * 40000), union: 3600000 }, share: Record<Tier, [number, number]> = { village: [.33, .6], city: [.42, .5], state: [.35, .455], union: [.37, .455] };
  const s = { v: VERSION, seed, rng: seed | 0, mode: o.mode, hard: ch ? 1 : o.hard, challenge: ch ? { id: ch.id, turns: ch.turns, title: ch.title, date: o.date } : null, turn: 0, days: R.days, phase: 'play', nextId: 1,
    me: { name: (o.name || 'Citizen').replace(/[<>]/g, '').slice(0, 28), g: o.g, look: o.look, stateId, background: ch ? 'engineer' : o.background, startAge: ch ? Math.max(38, R.minAge + 6) : 27, partyId: ch ? 'bridge' : o.partyId, role, tier: R.tier, portfolio: [], seat: role !== 'president', since: 0, banned: 0, peak: role, offices: [{ role, from: 0, to: -1 }] },
    integrity: 58, influence: 24, standing: 38, press: 30, constitution: 55, funds: 0, black: 0, areas: {}, budgets: {}, bonds: [], econ: { ...ECON_START, hist: [], provisional: [], shocks: [] }, parties: [], pols: [], house: null, upper: null, govParty: {}, govPop: 48, problems: [], bills: [], delayed: [], citizens: [], promises: [], secrets: [], cases: [], crisis: null, crisisLog: [], offer: null, files: [], campaign: null, formation: null, lastElection: null, ministerOffer: null, child: null, childEvent: null, byElection: null, smear: null, noConf: 0, start: {}, actions: 0, news: [], log: [], report: null, legacy: null, used: [], weather: 'clear', protest: 0, stats: { passed: 0, failed: 0, bribesTaken: 0, bribesRefused: 0, bribesPaid: 0, caught: 0, crises: 0, solved: 0, votesWon: 0, votesLost: 0, auctions: 0, talks: 0 } } as unknown as GameState;
  const names: Record<Tier, string> = { village: pool.village, city: pool.city, state: st.name, union: 'India' };
  for (const t of ['village', 'city', 'state', 'union'] as Tier[]) {
    const services = {} as Record<Service, number>, reform = {} as Record<Service, number>, alloc = {} as Record<Service, number>, base = { village: 30, city: 35, state: 38, union: 40 }[t];
    for (const k of SERVICES) { services[k] = clamp(base + gauss(s, 6), 14, 60); reform[k] = 0; alloc[k] = 100 / 9 + range(s, -3, 3); } const sum = SERVICES.reduce((a, k) => a + alloc[k], 0); for (const k of SERVICES) alloc[k] = alloc[k] / sum * 100;
    const groups = {} as Record<Group, number>; for (const g of GROUPS) groups[g] = clamp(50 + gauss(s, 4), 36, 64);
    const area: Area = { tier: t, name: names[t], services, reform, groups, expect: 0, leak: .26 + range(s, -.02, .03), floodSafe: 14, heatSafe: 12, buffer: 14 }; area.expect = avgService(area) + 4; s.areas[t] = area;
    const b: Budget = { cash: revenue[t] * .05, revenue: revenue[t], tax: 1, outlay: share[t][1], alloc, committed: share[t][0], recurring: [], last: [], overdraftQ: 0 }; s.budgets[t] = b; s.start[t] = avgService(area);
  }
  const raw = PARTIES.map(p => ({ p, v: range(s, .13, .27) })), tv = raw.reduce((a, x) => a + x.v, 0); for (const x of raw) { const pol = makePol(s, x.p.id); pol.skill = clamp(pol.skill + 10); s.parties.push({ id: x.p.id, name: x.p.name, short: x.p.short, symbol: x.p.symbol, color: x.p.color, stance: { ...x.p.stance }, leaderId: pol.id, vote: x.v / tv * .95, mood: gauss(s, 6), funds: 0 }); }
  for (const t of ['village', 'city', 'state', 'union'] as Tier[]) s.govParty[t] = pick(s, s.parties).id;
  firstBonds(s); for (let i = 0; i < 5; i++) { tickEcon(s); s.econ.hist.at(-1)!.turn = i - 5; s.econ.provisional.at(-1)!.turn = i - 5; } s.log = [];
  const bg = BACKGROUNDS.find(b => b.id === s.me.background) ?? BACKGROUNDS[0]!; s.funds = UNIT[R.tier] * 1.1 * bg.funds; applyFx(s, bg.fx, `Your background: ${bg.name.toLowerCase()}`);
  makeCitizens(s, g => { let n = personName(s, g); for (let i = 0; i < 6 && s.citizens.some(c => c.name === n); i++) n = personName(s, g); return n; }); if (ch) { s.child = null; s.citizens = s.citizens.filter(c => !c.child); }
  if (role === 'minister') s.me.portfolio = ['health', 'roads', 'schools']; if (['mayor', 'cm', 'pm'].includes(role)) boostParty(s, .33); freshHouses(s); if (['mayor', 'cm', 'pm', 'minister'].includes(role)) leadGov(s, ch?.setup.coalition === 'thin');
  if (ch) setupChallenge(s, ch); newProblem(s); newProblem(s); if (role === 'president') newFiles(s); if (ch && ch.crisis[0]) startCrisis(s, ch.crisis[0]);
  if (ROLES[role].exec && ch) { s.standing = 56; s.influence = 34; } note(s, 'Start', 1, `${R.name}, ${names[R.tier]}`); news(s, role === 'ward' ? `${s.me.name} wins ward by 11 votes` : `${s.me.name} takes charge as ${R.name}`, role === 'ward' ? 'The recount was requested by the loser, the loser\'s uncle, and the tea shop.' : ch?.brief ?? '', .2); return s;
}
function boostParty(s: GameState, v: number) { const p = s.parties.find(x => x.id === s.me.partyId)!; p.vote = v; const t = s.parties.reduce((a, x) => a + x.vote, 0); for (const x of s.parties) x.vote = x.vote / t * .95; }
function leadGov(s: GameState, thin: boolean) { const h = s.house!; const seats: Record<string, number> = {}; for (const b of h.blocs) seats[b.partyId] = (seats[b.partyId] ?? 0) + b.seats; let sum = (seats[s.me.partyId] ?? 0) + 1; h.gov = [s.me.partyId]; const rest = Object.keys(seats).filter(k => k !== s.me.partyId).sort((a, b) => thin ? seats[a]! - seats[b]! : seats[b]! - seats[a]!); for (const k of rest) { if (sum > h.seats * (thin ? .5 : .54)) break; h.gov.push(k); sum += seats[k]!; } s.govParty[s.me.tier] = s.me.partyId; if (s.upper) s.upper.gov = [...h.gov]; for (const b of h.blocs) if (h.gov.includes(b.partyId)) b.mood += thin ? 2 : 6; }
function setupChallenge(s: GameState, c: ChallengeDef) { const t = s.me.tier, a = s.areas[t], b = s.budgets[t], x = c.setup; if (x.services) for (const k of SERVICES) if (x.services[k] !== undefined) a.services[k] = x.services[k]!; if (x.trust !== undefined) for (const g of GROUPS) a.groups[g] = clamp(x.trust + (a.groups[g] - 50) * .5); if (x.cash !== undefined) b.cash = x.cash * b.revenue; if (x.bank) s.econ.bank = x.bank; if (x.oil) s.econ.oil = x.oil; if (x.leak) a.leak = x.leak; if (x.debt) s.bonds.push({ id: 'bx', tier: t, amount: b.revenue * x.debt * .5, rate: s.econ.yield + .9, issued: -10, due: 6, label: 'Bonds sold by the last government' }); a.expect = avgService(a) + 5; s.start[t] = avgService(a); if (c.role === 'mla' && s.house) s.standing = 46; }

const DAILY_ROLES: RoleId[] = ['pm', 'ward', 'mayor', 'cm', 'thalaivar', 'minister', 'councillor'], DAILY_CRISIS: Record<Tier, string[]> = { village: ['flood', 'drought', 'march', 'mealpoison', 'officer', 'bridge'], city: ['flood', 'fire', 'strike', 'bankrun', 'cyber', 'fevers'], state: ['cyclone', 'oil', 'gridfall', 'riverrow', 'prices', 'slide'], union: ['oil', 'rupee', 'bankrun', 'prices', 'march', 'cyber'] };
/** The daily crisis: everyone in the world gets the same one, from the date alone. */
export function dailyDef(date: string): ChallengeDef {
  const seed = hashSeed('namma-ooru-' + date), r = { rng: seed }, day = Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000), role = DAILY_ROLES[((day % 7) + 7) % 7]!, tier = ROLES[role].tier, st = pick(r, ['TN', 'KL', 'KA', 'MH', 'GJ', 'RJ', 'PB', 'UP', 'BR', 'WB', 'OD', 'AS', 'MP', 'TG', 'AP', 'JH', 'HP', 'ML']), list = DAILY_CRISIS[tier], a = pick(r, list), b = pick(r, list.filter(x => x !== a));
  return { id: 'daily', role, title: `Daily crisis, ${date}`, brief: 'One attempt. Six quarters. Everyone playing today faces this same trouble.', turns: 6, stateId: st, seed, crisis: [a, b], setup: { trust: int(r, 44, 50), cash: .02 }, goal: [{ text: 'Trust at 47 or better', test: 'trust>=47' }, { text: 'End out of overdraft', test: 'cash>=0' }, { text: 'Solve one problem at the root', test: 'solved>=1' }] };
}
export const challengeDef = (s: GameState): ChallengeDef | null => !s.challenge ? null : s.mode === 'daily' ? dailyDef(s.challenge.date!) : CHALLENGES.find(c => c.id === s.challenge!.id) ?? null;
