import type { ActResult, GameState, Tier } from './types';
import { addStat, ageAt, applyFx, clamp, MAX_TURN, news, note, trust } from './core';
import { chance, pick } from './rng';
import { ROLES, OFFICE_TIER } from './content/story';
import { tickApproval, tickBudget, tickEcon, tickServices } from './economy';
import { tickCourts } from './courts';
import { ignoreCrisis, maybeChildEvent, maybeCrisis, startCrisis } from './crisis';
import { maybeOffer, tickRivals, tickSecrets } from './shadow';
import { runElection, tickByElection, tickCoalition, tickOther, maybeMinister } from './election';
import { newProblem, tickChild, tickPromises } from './people';
import { lapse, tickProblems } from './bills';
import { memberOffice, nextPoll, POLL_AT, setRole } from './career';
import { newFiles, tickPresident } from './president';
import { challengeDef } from './init';
import { makeLegacy } from './legacy';
import { freshHouses, coalitionFor, partyVotes, seatsFromVotes, houseSeats } from './house';
import { stateById } from './content/states';

const TIER: Tier[] = ['village', 'city', 'state', 'union'];
/** Three months pass. The order is fixed: money, services, courts, people, elections, then new trouble. */
export function endQuarter(s: GameState): ActResult {
  if (s.phase === 'formation') return { ok: false, msg: 'Form a government first.' }; if (s.phase === 'over') return { ok: false, msg: 'This story has ended.' };
  const trustWas = trust(s), mark = s.log.length, newsMark = s.news.length; void newsMark; const from = s.turn;
  if (s.crisis) ignoreCrisis(s);
  if (s.childEvent && s.child) { s.child.events.push(s.childEvent); s.child.stance = clamp(s.child.stance - 9, -100, 100); s.child.log.push({ turn: s.turn, text: 'I waited outside your office. You never came out.', delta: -9 }); s.childEvent = null; }
  s.offer = null; s.ministerOffer = null; s.turn++; s.used = s.used.filter(x => x.startsWith('pw:') || x.startsWith('file:')); if (s.used.length > 60) s.used = s.used.slice(-50); s.weather = 'clear'; s.protest = Math.max(0, s.protest - 25);
  tickEcon(s);
  const due = s.delayed.filter(d => d.due <= s.turn); s.delayed = s.delayed.filter(d => d.due > s.turn); for (const d of due) { applyFx(s, d.fx, d.why, d.tier); if (d.billId) news(s, d.why, 'A decision from earlier years arrived today.', .2); }
  for (const t of TIER) { tickBudget(s, t); tickServices(s, t); } tickApproval(s, s.me.tier); tickCourts(s); tickSecrets(s); tickPromises(s); tickProblems(s); tickPresident(s);
  for (const b of s.bills) { if (b.status === 'ordinance' && b.expires !== undefined && s.turn >= b.expires) { lapse(s, b, `The ordinance "${b.title}" lapsed`); news(s, `Ordinance lapses: ${b.title}`, 'The house was never asked to approve it in time.', -.4); } if (b.status === 'tabled' && s.turn - b.turn > 4) b.status = 'lapsed'; }
  addStat(s, 'influence', s.influence < 40 ? 1.6 : .4, 'Time in public life'); s.influence += (34 - s.influence) * .03; s.standing = clamp(s.standing + (42 - s.standing) * .03); s.integrity = clamp(s.integrity + (55 - s.integrity) * .012); s.funds += ({ village: .04, city: 2, state: 40, union: 300 })[s.me.tier] * (.1 + s.standing / 420) * (s.me.partyId === 'ind' ? .4 : 1);
  tickOther(s); tickCoalition(s); tickRivals(s); tickChild(s);
  let election: ActResult['election'] = undefined; if (s.campaign && s.campaign.due <= s.turn) election = runElection(s); else election = autoElection(s);
  if (s.phase === 'play') { tickByElection(s); maybeMinister(s, .22); if (s.problems.filter(p => p.status === 'open' && p.tier === s.me.tier).length < 2 || chance(s, .34)) newProblem(s); }
  const def = challengeDef(s); if (def) { const i = def.crisis.length > 1 ? Math.round(s.turn / Math.max(1, Math.floor((def.turns - 1) / def.crisis.length))) : 0, at = def.crisis.length ? Math.floor((def.turns - 1) / def.crisis.length) : 99; if (i > 0 && i < def.crisis.length && s.turn === i * at && s.me.role === def.role) startCrisis(s, def.crisis[i]!); else if (s.turn < def.turns - 1) maybeCrisis(s); } else maybeCrisis(s);
  if (!s.crisis && s.phase === 'play') maybeOffer(s); if (!s.crisis && s.phase === 'play' && s.me.tier === 'village') maybeChildEvent(s); else if (!s.crisis && !s.offer && s.phase === 'play') maybeChildEvent(s); newFiles(s); s.days = ROLES[s.me.role].days;
  if (s.weather === 'clear') { const st = stateById(s.me.stateId), q = s.turn % 4; s.weather = q === 1 ? 'heat' : q === 2 && chance(s, .3 + st.flood * .15) ? 'rain' : q === 3 && chance(s, .25 + st.cyclone * .1) ? 'rain' : 'clear'; }
  const lines = s.log.slice(Math.min(mark, s.log.length)).filter(l => l.turn >= from); s.report = { turn: s.turn, lines, budget: s.budgets[s.me.tier].last, cash: s.budgets[s.me.tier].cash, trust: trust(s), trustWas, heads: s.news.filter(n => n.turn >= from + 1).slice(-6) };
  if (def && s.turn >= def.turns) finish(s); else if (!def && (s.turn >= MAX_TURN || ageAt(s) >= 78)) finish(s); return { ok: true, msg: 'Three months pass.', election, lines };
}
/** If your own term ends and you filed no papers, your party files them for you, late. */
function autoElection(s: GameState): ActResult['election'] {
  const r = s.me.role; if (s.campaign) return undefined; const key = r === 'president' ? 'president' : s.me.tier;
  if (nextPoll(s.turn - 1, key) !== s.turn) return undefined; void POLL_AT;
  if (r === 'president') { news(s, 'The President\'s term ends', 'Five years, no public quarrels, several private ones.', .1); setRole(s, 'opposition', 'union', false); note(s, 'Office', -1, 'Your term as President ended'); return undefined; }
  if (r === 'opposition' && !s.me.seat) { if (s.house === null) { s.govPop = 50; const id = ({ village: 'panchayat', city: 'council', state: 'assembly', union: 'loksabha' } as const)[s.me.tier]; s.govParty[s.me.tier] = coalitionFor(seatsFromVotes(s, houseSeats(s, id), partyVotes(s)), houseSeats(s, id))[0]!; } return undefined; }
  if (s.challenge) { freshHouses(s); return undefined; }
  if (s.me.banned > s.turn) { setRole(s, 'opposition', s.me.tier, false); return undefined; }
  const office = r === 'cm' ? 'cm' : r === 'pm' ? 'pm' : r === 'mayor' ? 'mayor' : r === 'thalaivar' ? 'thalaivar' : memberOffice(s.me.tier); const others = s.parties.filter(p => p.id !== s.me.partyId).sort((a, b) => b.vote - a.vote).slice(0, 2).map(p => p.leaderId); if (s.child?.rival && s.child.polId) others.unshift(s.child.polId);
  s.campaign = { office, due: s.turn, partyId: s.me.partyId, momentum: -4, actions: {}, cashForVotes: 0, allies: [], rivals: others.slice(0, 2), by: false, spent: 0 }; note(s, 'Election', -4, 'You never filed papers, so your party filed them late'); void OFFICE_TIER; void pick; return runElection(s);
}
export function finish(s: GameState): void { s.phase = 'over'; s.crisis = null; s.offer = null; s.childEvent = null; s.legacy = makeLegacy(s); }
