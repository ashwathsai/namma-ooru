import { AXES, AXIS_NAME, type Ask, type Axis, type Bill, type Bloc, type BlocVote, type GameState, type House, type HouseId, type Tier, type VoteResult } from './types';
import { clamp, makePol, newId, partyById, partyInfo, polById, trust } from './core';
import { chance, gauss, int, pick, range, rnd } from './rng';
import { ROLES } from './content/story';
import { stateById, LOK_SABHA_SEATS, RAJYA_SABHA_SEATS } from './content/states';
import { CLAUSES, clauseById } from './content/clauses';
import { houseName } from './content/local';

export const HOUSE_TIER: Record<HouseId, Tier> = { panchayat: 'village', council: 'city', assembly: 'state', loksabha: 'union', rajyasabha: 'union' };
export const COUNCIL_SEATS = 60;
/** A real place brings its real number of wards. Very small and very large bodies are held to a size the hall can play. */
const seatsFor = (n: number | undefined, lo: number, hi: number, none: number) => n && n > 1 ? Math.min(hi, Math.max(lo, n)) : none;
export const houseSeats = (s: GameState, id: HouseId): number => id === 'panchayat' ? seatsFor(s.place?.vWards, 5, 25, 9) : id === 'council' ? seatsFor(s.place?.tWards, 9, 250, COUNCIL_SEATS) : id === 'assembly' ? stateById(s.me.stateId).mla : id === 'loksabha' ? LOK_SABHA_SEATS : RAJYA_SABHA_SEATS;

/** First-past-the-post turns a small lead in votes into a big lead in seats. */
export function seatsFromVotes(s: GameState, total: number, votes: Record<string, number>, power = 1.75): Record<string, number> {
  const ids = Object.keys(votes), raw = ids.map(i => Math.pow(Math.max(.004, votes[i]! + gauss(s, .012)), power)), sum = raw.reduce((a, b) => a + b, 0);
  const ex = raw.map(r => r / sum * total), out: Record<string, number> = {}; let used = 0;
  ids.forEach((i, n) => { out[i] = Math.floor(ex[n]!); used += out[i]!; });
  ids.map((i, n) => ({ i, f: ex[n]! % 1 })).sort((a, b) => b.f - a.f).slice(0, total - used).forEach(x => { out[x.i]!++; });
  return out;
}
export const partyVotes = (s: GameState): Record<string, number> => Object.fromEntries(s.parties.map(p => [p.id, p.vote]));
export function coalitionFor(seats: Record<string, number>, total: number, first?: string): string[] {
  const order = Object.keys(seats).filter(i => i !== 'ind').sort((a, b) => seats[b]! - seats[a]!), gov = [first ?? order[0]!]; let sum = seats[gov[0]!] ?? 0;
  for (const i of order) { if (sum > total / 2) break; if (!gov.includes(i)) { gov.push(i); sum += seats[i]!; } }
  return gov;
}
function makeAsk(s: GameState, partyId: string, tier: Tier): Ask {
  const x = rnd(s), st = partyInfo(partyId).stance;
  if (x < .5) {
    const fits = CLAUSES.filter(c => c.tiers.includes(tier) && AXES.some(a => (c.vec[a] ?? 0) * st[a] > .3)); const c = pick(s, fits.length ? fits : CLAUSES.filter(k => k.tiers.includes(tier)));
    return { kind: 'clause', clause: c.id, text: `Add "${c.name}" to the bill` };
  }
  if (x < .68) return { kind: 'dropSafeguard', text: 'Remove one safeguard. "Too much paperwork"' };
  if (x < .88) return { kind: 'works', text: 'Public works in our area first' };
  return { kind: 'post', text: 'A committee post for one of ours' };
}
export function makeBloc(s: GameState, partyId: string, seats: number, tier: Tier, any = false): Bloc {
  const st = partyInfo(partyId).stance, pol = makePol(s, partyId, any), stance = {} as Record<Axis, number>;
  for (const a of AXES) stance[a] = clamp(st[a] + gauss(s, .28), -1, 1);
  return { id: newId(s, 'k'), leaderId: pol.id, partyId, seats, stance, mood: range(s, -8, 9) + (partyId === s.me.partyId && partyId !== 'ind' ? 13 : 0), loyalty: range(s, .4, .95), greed: pol.greed, known: false, ask: makeAsk(s, partyId, tier), owed: 0, memory: [] };
}
export function makeHouse(s: GameState, id: HouseId, seats: Record<string, number>, gov: string[]): House {
  const total = houseSeats(s, id), tier = HOUSE_TIER[id], blocs: Bloc[] = [], playerSeat = id !== 'rajyasabha' && s.me.seat && s.me.role !== 'thalaivar' && s.me.role !== 'president' ? 1 : 0;
  const size = id === 'panchayat' ? 1 : Math.max(3, Math.round(total / (id === 'rajyasabha' ? 9 : 13)));
  let first = true;
  for (const pid of Object.keys(seats)) {
    let n = seats[pid]!; if (pid === s.me.partyId && playerSeat && first && n > 0) { n--; first = false; }
    while (n > 0) { let k = id === 'panchayat' ? total > 11 ? Math.min(n, Math.max(1, Math.round(total / 9 * range(s, .6, 1.4)))) : 1 : Math.min(n, Math.max(2, Math.round(size * range(s, .65, 1.4)))); if (n - k < 2 && id !== 'panchayat') k = n; blocs.push(makeBloc(s, pid, k, tier, tier === 'union')); n -= k; }
  }
  if (playerSeat && first && blocs.length) { const b = blocs.sort((x, y) => y.seats - x.seats)[0]!; b.seats--; if (b.seats <= 0) blocs.shift(); }
  blocs.sort((a, b) => Number(gov.includes(b.partyId)) - Number(gov.includes(a.partyId)) || b.seats - a.seats);
  return { id, name: houseName(s, id), seats: total, blocs, gov, playerSeat };
}
export function freshHouses(s: GameState, seats?: Record<string, number>, gov?: string[]): void {
  const hid = s.me.role === 'opposition' ? (s.me.seat ? ({ village: 'panchayat', city: 'council', state: 'assembly', union: 'loksabha' } as const)[s.me.tier] : null) : s.me.role === 'minister' ? (s.me.tier === 'union' ? 'loksabha' : 'assembly') : ROLES[s.me.role].house;
  if (!hid) { s.house = null; s.upper = null; return; }
  const total = houseSeats(s, hid), st = seats ?? seatsFromVotes(s, total, partyVotes(s), hid === 'panchayat' ? 1 : 1.75), g = gov ?? coalitionFor(st, total);
  s.house = makeHouse(s, hid, st, g); s.govParty[s.me.tier] = g[0]!;
  s.upper = hid === 'loksabha' ? makeHouse(s, 'rajyasabha', seatsFromVotes(s, RAJYA_SABHA_SEATS, partyVotes(s), 1.15), g) : null;
}
export const govSeats = (h: House, me: string) => h.blocs.filter(b => h.gov.includes(b.partyId) && b.mood > -999).reduce((t, b) => t + b.seats, 0) + (h.gov.includes(me) ? h.playerSeat : 0);
export const majority = (n: number) => Math.floor(n / 2) + 1;
export const inGov = (s: GameState) => !!s.house && s.house.gov.includes(s.me.partyId);

/* ---------- How each bloc decides ---------- */
export interface Reading { p: number; score: number; parts: { label: string; pts: number }[] }
/** Doing nothing is always the easiest vote. Bigger houses are harder to move. */
const NATURAL_NO: Record<HouseId, number> = { panchayat: 7, council: 11.5, assembly: 13, loksabha: 14, rajyasabha: 10 };
const logistic = (x: number) => 1 / (1 + Math.exp(-x));
export function readBloc(s: GameState, h: House, b: Bloc, bill: Bill): Reading {
  const parts: { label: string; pts: number }[] = [], add = (label: string, pts: number) => { if (Math.abs(pts) >= .4) parts.push({ label, pts }); };
  const len = Math.sqrt(AXES.reduce((t, a) => t + bill.vec[a] ** 2, 0)) || 1;
  let best: Axis = 'welfare', pol = 0; for (const a of AXES) { const v = b.stance[a] * bill.vec[a]; pol += v; if (Math.abs(v) > Math.abs(b.stance[best] * bill.vec[best])) best = a; }
  add(pol >= 0 ? `Agrees on ${AXIS_NAME[best]}` : `Disagrees on ${AXIS_NAME[best]}`, 17 * pol / (len * .8 + .35));
  add(b.mood >= 0 ? 'Likes working with you' : 'Holds a grudge against you', b.mood * .42);
  const exec = ROLES[s.me.role].exec, mineGov = h.gov.includes(s.me.partyId), hisGov = h.gov.includes(b.partyId), same = b.partyId === s.me.partyId && b.partyId !== 'ind', scale = h.id === 'panchayat' ? .45 : 1;
  if (same) add('Same party', 11 * b.loyalty * clamp(s.standing / 45, .35, 1.4) * scale);
  else if (exec && mineGov && hisGov) add('Coalition partner', 8 * b.loyalty * scale);
  else if (exec && mineGov) add('Sits in opposition', -10 * b.loyalty * scale);
  else if (!exec && hisGov) add('Government does not like private bills', -6 * b.loyalty * scale);
  else if (!exec && !mineGov) add('Fellow opposition', 5 * b.loyalty * scale);
  const load = bill.capital + bill.yearly * 2.2;
  add('Worried about the cost', -Math.max(0, load) * 95 * (bill.funding === 'account' ? 1 : .55));
  if (bill.funding === 'tax') add('Dislikes the new levy', -4 - 5 * Math.max(0, b.stance.market));
  if (bill.funding === 'reallocate') add('Money moves away from other areas', -5);
  if (bill.funding === 'borrow') add('Worried about debt', -2.5 - 3 * Math.max(0, b.stance.clean));
  if (bill.funding === 'partner') add(b.stance.market > 0 ? 'Likes a private partner' : 'Distrusts a private partner', b.stance.market * 7);
  add('Evidence you gathered', Math.min(6, bill.evidence * 1.25)); if (!bill.problemId) add('Nobody asked for this', -1.5);
  if (bill.clauses.every(c => c.level === 1)) add('Small enough to try', 2.5);
  add(bill.popular >= 0 ? 'Voters want this' : 'Voters fear this', bill.popular * .38 + (trust(s) - 50) * .16);
  const tight = Number(bill.safeguards.includes('audit')) + Number(bill.safeguards.includes('etender'));
  if (tight) add(b.greed > .5 ? 'The safeguards would cost someone money' : 'Trusts the safeguards', tight * (b.greed > .5 ? -(b.greed - .3) * 9 : (.6 - b.greed) * 5));
  if (bill.safeguards.includes('hearing')) add('Public was heard', 2.5);
  if (bill.legal > .15) add('Fears a court challenge', -bill.legal * 16);
  add('Your lobbying', bill.lobby[b.id] ?? 0); if (s.first) add('They saw the lock with you', 22);
  const score = parts.reduce((t, p) => t + p.pts, 0) - NATURAL_NO[h.id] - (s.hard - 1) * 2.5;
  return { p: logistic(score / 7), score, parts: parts.sort((x, y) => Math.abs(y.pts) - Math.abs(x.pts)) };
}
export function whipCount(s: GameState, bill: Bill, h: House | null = s.house): { yes: number; need: number; unsure: number; total: number } {
  if (!h) return { yes: 0, need: 1, unsure: 0, total: 0 };
  let yes = h.playerSeat, unsure = 0; for (const b of h.blocs) { const r = readBloc(s, h, b, bill); yes += b.seats * r.p; if (!b.known || (r.p > .28 && r.p < .72)) unsure += b.seats; }
  const total = h.blocs.reduce((t, b) => t + b.seats, 0) + h.playerSeat;
  return { yes, need: bill.amendment ? Math.ceil(total * 2 / 3) : majority(total), unsure, total };
}
export function holdVote(s: GameState, bill: Bill, h: House): VoteResult {
  const blocs: BlocVote[] = []; let yes = h.playerSeat, no = 0, abstain = 0;
  for (const b of h.blocs) {
    const r = readBloc(s, h, b, bill), p = clamp(logistic((r.score + gauss(s, 3.2)) / 7), 0, 1); let y: number, a = 0;
    if (b.seats === 1) { y = p > .5 ? 1 : 0; if (!y && p > .42 && chance(s, .4)) a = 1; }
    else { const e = clamp((p - .5) * 1.9 + .5, 0, 1); y = Math.round(b.seats * e); a = p > .3 && p < .62 ? Math.min(b.seats - y, int(s, 0, Math.ceil(b.seats * .22))) : 0; }
    const n = b.seats - y - a, side = y >= n ? 1 : -1;
    const why = r.parts.filter(x => Math.sign(x.pts) === side).slice(0, 2).map(x => x.label);
    yes += y; no += n; abstain += a; b.known = true; blocs.push({ blocId: b.id, yes: y, no: n, abstain: a, why: why.length ? why : ['Went with the mood of the house'] });
  }
  const cast = yes + no; let need = bill.amendment ? Math.max(Math.ceil(cast * 2 / 3), majority(h.seats)) : Math.floor(cast / 2) + 1, notice = '';
  if (s.me.role === 'thalaivar' && h.id === 'panchayat' && yes === no) { yes++; need = Math.floor((cast + 1) / 2) + 1; notice = 'The vote was tied. You used the Thalaivar\'s casting vote.'; }
  if (bill.amendment) notice = 'A constitutional amendment needs two-thirds of those voting and more than half of the full house.';
  return { house: h.id, yes, no, abstain, need, passed: yes >= need, blocs, note: notice };
}
export const blocName = (s: GameState, b: Bloc) => polById(s, b.leaderId)?.name ?? 'Member';
export const partyShort = (s: GameState, id: string) => partyById(s, id)?.short ?? partyInfo(id).short;
export const askNeedsClause = (b: Bloc) => b.ask.kind === 'clause' ? clauseById(b.ask.clause!) : null;
