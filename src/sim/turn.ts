import type { ActResult, GameState, Tier } from './types';
import { addStat, ageAt, applyFx, clamp, MAX_TURN, news, note, trust } from './core';
import { chance, pick } from './rng';
import { ROLES, OFFICE_TIER } from './content/story';
import { tickApproval, tickBudget, tickEcon, tickServices } from './economy';
import { tickCourts } from './courts';
import { ignoreCrisis, maybeChildEvent, maybeCrisis, startCrisis } from './crisis';
import { maybeOffer, tickRivals, tickSecrets } from './shadow';
import { opponents, runElection, tickByElection, tickCoalition, tickOther, maybeMinister } from './election';
import { newProblem, tickChild, tickPromises } from './people';
import { lapse, tickProblems } from './bills';
import { memberOffice, nextPoll, POLL_AT, setRole } from './career';
import { newFiles, tickPresident } from './president';
import { challengeDef } from './init';
import { makeLegacy } from './legacy';
import { freshHouses, coalitionFor, partyVotes, seatsFromVotes, houseSeats } from './house';
import { stateById } from './content/states';
import { blame, during, tag, trim } from './cause';
import { daysFor, familyTurn, ringPhones, tickLife } from './life';
import { tickStudy } from './study';
import { warn } from './strain';
import { tickMedia } from './media';
import { tickWorld } from './abroad';
import { crisisById } from './content/crises';
import { problemById } from './content/problems';
import { SERVICE_NAME } from './types';

const TIER: Tier[] = ['village', 'city', 'state', 'union'];
/** Three months pass. The order is fixed: money, services, courts, people, elections, then new trouble. */
export function endQuarter(s: GameState): ActResult {
  if (s.phase === 'formation') return { ok: false, msg: 'Form a government first.' }; if (s.phase === 'over') return { ok: false, msg: 'This story has ended.' }; if (s.first) return { ok: false, msg: 'Finish this first morning.' }; if (s.room && s.room.q <= s.turn) return { ok: false, msg: 'Your neighbours are not ready yet.' };
  const trustWas = trust(s), mark = s.log.at(-1); const from = s.turn, left = s.days; tag(s, 0);
  if (s.crisis) during(s, 'choice', [s.crisis.c], `You decided nothing: ${crisisById(s.crisis.def).title}`, () => ignoreCrisis(s), false);
  if (s.childEvent && s.child) { s.child.events.push(s.childEvent); s.child.stance = clamp(s.child.stance - 9, -100, 100); s.child.log.push({ turn: s.turn, text: 'I waited outside your office. You never came out.', delta: -9 }); s.childEvent = null; }
  s.offer = null; s.ministerOffer = null; s.turn++; s.used = s.used.filter(x => x.startsWith('pw:') || x.startsWith('file:')); if (s.used.length > 140) s.used = s.used.slice(-120); s.weather = 'clear'; s.protest = Math.max(0, s.protest - 25);
  tickLife(s, left); tickEcon(s); warn(s);
  const due = s.delayed.filter(d => d.due <= s.turn); s.delayed = s.delayed.filter(d => d.due > s.turn); for (const d of due) during(s, 'event', [d.c], d.why, () => { applyFx(s, d.fx, d.why, d.tier); if (d.billId) news(s, d.why, 'A decision from earlier years arrived today.', .2); }, false);
  for (const t of TIER) { tickBudget(s, t); tickServices(s, t); } tickApproval(s, s.me.tier); familyTurn(s); tickCourts(s); tickSecrets(s); during(s, 'event', [], 'The news houses', () => tickMedia(s)); tickWorld(s); tickPromises(s); tickProblems(s); tickPresident(s);
  for (const b of s.bills) { if (b.status === 'ordinance' && b.expires !== undefined && s.turn >= b.expires) { during(s, 'event', [b.via?.at(-1), b.c], `The ordinance "${b.title}" lapsed`, () => { lapse(s, b, `The ordinance "${b.title}" lapsed`); news(s, `Ordinance lapses: ${b.title}`, 'The house was never asked to approve it in time.', -.4); }); } if (b.status === 'tabled' && s.turn - b.turn > 4) b.status = 'lapsed'; }
  addStat(s, 'influence', s.influence < 40 ? 1.6 : .4, 'Time in public life'); s.influence += (34 - s.influence) * .03; s.standing = clamp(s.standing + (42 - s.standing) * .03); s.integrity = clamp(s.integrity + (55 - s.integrity) * .012); s.funds += ({ village: .04, city: 2, state: 40, union: 300 })[s.me.tier] * (.1 + s.standing / 420) * (s.me.partyId === 'ind' ? .4 : 1);
  tickOther(s); during(s, 'event', blame(s, 'Mood of the house', -1, s.turn - 4), 'The coalition shifted', () => tickCoalition(s)); tickRivals(s); tickStudy(s); tickChild(s);
  let election: ActResult['election'] = undefined; const pull = blame(s, /^(Trust|Support|Integrity)/, trust(s) >= 50 ? 1 : -1, s.turn - 16, 5, 1.5);
  if (s.campaign && s.campaign.due <= s.turn) during(s, 'vote', pull, 'The people voted', () => { election = runElection(s); }); else during(s, 'vote', pull, 'The people voted', () => { election = autoElection(s); });
  if (s.phase === 'play') { tickByElection(s); maybeMinister(s, .22); if (s.problems.filter(p => p.status === 'open' && p.tier === s.me.tier).length < 2 || chance(s, .34)) { const n = s.problems.length; during(s, 'world', [], 'A new problem', () => newProblem(s)); const p = s.problems[n]; if (p) { const k = s.web.find(x => x.id === p.c); if (k) k.from = blame(s, SERVICE_NAME[problemById(p.def).svc], -1, s.turn - 12); } } }
  const def = challengeDef(s); if (def) { const i = def.crisis.length > 1 ? Math.round(s.turn / Math.max(1, Math.floor((def.turns - 1) / def.crisis.length))) : 0, at = def.crisis.length ? Math.floor((def.turns - 1) / def.crisis.length) : 99; if (i > 0 && i < def.crisis.length && s.turn === i * at && s.me.role === def.role) trouble(s, () => startCrisis(s, def.crisis[i]!)); else if (s.turn < def.turns - 1) trouble(s, () => maybeCrisis(s)); } else trouble(s, () => maybeCrisis(s));
  if (!s.crisis && s.phase === 'play') during(s, 'world', [], 'A company called', () => maybeOffer(s)); if (!s.crisis && s.phase === 'play' && s.me.tier === 'village') maybeChildEvent(s); else if (!s.crisis && !s.offer && s.phase === 'play') maybeChildEvent(s); newFiles(s); s.days = daysFor(s, ROLES[s.me.role].days); ringPhones(s); tag(s, 0); trim(s); for (const b of s.bills) if (s.turn - b.turn > 14) for (const v of b.votes) for (const w of v.blocs ?? []) if (w.why.length) w.why = [];
  if (s.weather === 'clear') { const st = stateById(s.me.stateId), q = s.turn % 4; s.weather = q === 1 ? 'heat' : q === 2 && chance(s, .3 + st.flood * .15) ? 'rain' : q === 3 && chance(s, .25 + st.cyclone * .1) ? 'rain' : 'clear'; }
  const lines = s.log.slice(mark ? s.log.lastIndexOf(mark) + 1 : 0).filter(l => l.turn >= from); s.report = { turn: s.turn, lines, budget: s.budgets[s.me.tier].last, cash: s.budgets[s.me.tier].cash, trust: trust(s), trustWas, heads: s.news.filter(n => n.turn >= from + 1).slice(-6) };
  if (def && s.turn >= def.turns) finish(s); else if (!def && (s.turn >= MAX_TURN || ageAt(s) >= 78)) finish(s); return { ok: true, msg: 'Three months pass.', election, lines };
}
const ROOTS: Record<string, [string | RegExp, 1 | -1]> = { flood: ['Flood protection', -1], cyclone: ['Flood protection', -1], heat: ['Heat protection', -1], drought: ['Reserves', -1], money: ['Treasury', -1], people: [/^(Trust|Support)/, -1], crime: ['Waste and theft', 1], health: ['Health', -1], politics: [/^(Integrity|Mood)/, -1] };
/** A crisis remembers what made it worse: the lake that was built on, the money already spent. */
function trouble(s: GameState, fn: () => void): void {
  const had = s.crisis; during(s, 'world', [], 'A crisis', fn); if (!s.crisis || s.crisis === had) return; const id = s.crisis.def, r: [string | RegExp, 1 | -1] | undefined = id === 'rupee' || id === 'lastdollars' ? [/^(Rupees per dollar|Inflation|Oil price)$/, 1] : id === 'bankrun' || id === 'threebanks' ? [/^(Bank stress|Repo rate)$/, 1] : ROOTS[crisisById(id).tag], k = s.web.find(x => x.id === s.crisis!.c); if (k && r) k.from = blame(s, r[0], r[1], s.turn - 24, 3, r[0] === 'Treasury' ? s.budgets[s.me.tier].revenue * .004 : .8).filter(x => x !== k.id);
}
/** If your own term ends and you filed no papers, your party files them for you, late. */
function autoElection(s: GameState): ActResult['election'] {
  const r = s.me.role; if (s.campaign) return undefined; const key = r === 'president' ? 'president' : s.me.tier;
  if (nextPoll(s.turn - 1, key) !== s.turn) return undefined; void POLL_AT;
  if (r === 'president') { news(s, 'The President\'s term ends', 'Five years, no public quarrels, several private ones.', .1); setRole(s, 'opposition', 'union', false); note(s, 'Office', -1, 'Your term as President ended'); return undefined; }
  if (r === 'opposition' && !s.me.seat) { if (s.house === null) { s.govPop = 50; const id = ({ village: 'panchayat', city: 'council', state: 'assembly', union: 'loksabha' } as const)[s.me.tier]; s.govParty[s.me.tier] = coalitionFor(seatsFromVotes(s, houseSeats(s, id), partyVotes(s)), houseSeats(s, id))[0]!; } return undefined; }
  if (s.challenge) { freshHouses(s); return undefined; }
  if (s.me.banned > s.turn) { setRole(s, 'opposition', s.me.tier, false); return undefined; }
  const office = r === 'cm' ? 'cm' : r === 'pm' ? 'pm' : r === 'mayor' ? 'mayor' : r === 'thalaivar' ? 'thalaivar' : memberOffice(s.me.tier); const others = opponents(s, office, s.parties.filter(p => p.id !== s.me.partyId));
  s.campaign = { office, due: s.turn, partyId: s.me.partyId, momentum: -4, actions: {}, cashForVotes: 0, allies: [], rivals: others, by: false, spent: 0 }; note(s, 'Election', -4, 'You never filed papers, so your party filed them late'); void OFFICE_TIER; void pick; return runElection(s);
}
export function finish(s: GameState): void { s.phase = 'over'; s.crisis = null; s.offer = null; s.childEvent = null; s.legacy = makeLegacy(s); }
