import { habitCost } from './study';
import { mediaPoints } from './media';
import { GROUPS, GROUP_NAME, SERVICES, SERVICE_NAME, type ActResult, type ElectionResult, type Formation, type GameState, type GroupVote, type Office, type Party, type Service, type Tier } from './types';
import { addCash, addGrp, addStat, avgService, childMark, clamp, money, news, note, partyInfo, polById, trustIn, unit, weightOf } from './core';
import { chance, gauss, int, pick, range, shuffle } from './rng';
import { OFFICE_TIER, ROLES } from './content/story';
import { coalitionFor, govSeats, houseSeats, inGov, majority, partyVotes, seatsFromVotes } from './house';
import { childStands } from './people';
import { memberOffice, officeCheck, setRole, loseOffice, nextPoll, pollKey } from './career';
import { newSecret } from './shadow';

/* ---------- Entering a race ---------- */
/** The two strongest opponents, one from each party. The child you once met takes the place of that party's leader. */
export function opponents(s: GameState, office: Office, parties: Party[]): string[] {
  const kid = childStands(s, office) ? s.child!.polId! : null, own = kid ? polById(s, kid)?.partyId : undefined;
  const rest = [...parties].sort((a, b) => b.vote - a.vote).filter(p => p.id !== own).map(p => p.leaderId); return [...(kid ? [kid] : []), ...rest].slice(0, 2);
}
export function contest(s: GameState, office: Office, partyId?: string): ActResult {
  const c = officeCheck(s, office); if (!c.ok) return { ok: false, msg: c.why + '.' };
  if (s.days < 1) return { ok: false, msg: 'Filing papers takes a working day.' };
  const pid = partyId === 'ind' ? 'ind' : s.me.partyId, tier = OFFICE_TIER[office];
  if (pid !== 'ind' && office !== 'president' && s.standing < (tier === 'village' ? 0 : tier === 'city' ? 22 : 30)) return { ok: false, msg: `Your party refuses you the ticket. Party standing is ${Math.round(s.standing)}. You can stand as an independent.` };
  s.days--; const others = opponents(s, office, shuffle(s, s.parties.filter(p => p.id !== pid)));
  s.campaign = { office, due: c.due, partyId: pid, momentum: 0, actions: {}, cashForVotes: 0, allies: [], rivals: others, by: c.by, spent: 0 }; s.byElection = null;
  news(s, `${s.me.name} enters the race for ${roleName(s, office)}`, c.by ? 'A by-election, one quarter from now.' : `Voting is ${c.due - s.turn} quarter${c.due - s.turn === 1 ? '' : 's'} away.`, .1);
  return { ok: true, msg: `Papers filed for ${roleName(s, office)}. ${s.me.role === 'opposition' ? '' : 'If you lose this, you lose your place in office too.'}` };
}
export interface CampaignAct { id: string; name: string; text: string; days: number; cost: number; dark?: boolean; gain: number }
export const CAMPAIGN: CampaignAct[] = [
  { id: 'door', name: 'Walk door to door', text: 'Slow, free, and people remember your feet.', days: 3, cost: 0, gain: 2.4 },
  { id: 'rally', name: 'Hold a rally', text: 'Chairs, sound, and a crowd that came for the biryani.', days: 2, cost: .4, gain: 1.9 },
  { id: 'ads', name: 'Posters and videos', text: 'Your face on every wall, including one that asked you not to.', days: 1, cost: .7, gain: 1.6 },
  { id: 'ally', name: 'Seat-sharing deal', text: 'Another party stands aside. You owe them afterwards.', days: 2, cost: 0, gain: 1.8 },
  { id: 'cash', name: 'Cash for votes', text: 'Envelopes at night. A crime, and the Election Commission has cameras.', days: 1, cost: .7, dark: true, gain: 4 },
];
export const campaignCost = (s: GameState, a: CampaignAct) => a.cost * (s.campaign ? ({ village: .04, city: 2, state: 40, union: 300 })[OFFICE_TIER[s.campaign.office]] : unit(s)) * (s.campaign && (s.campaign.office === 'cm' || s.campaign.office === 'pm') ? 1.5 : 1);
export function campaignAct(s: GameState, how: string): ActResult {
  const c = s.campaign, a = CAMPAIGN.find(x => x.id === how); if (!c || !a) return { ok: false, msg: 'You are not in a race.' }; if (c.office === 'president') return courtElectors(s, how);
  if (s.days < a.days) return { ok: false, msg: `That takes ${a.days} working days. You have ${s.days}.` }; const cost = campaignCost(s, a), n = c.actions[how] ?? 0;
  if (a.dark ? s.black < cost : s.funds < cost) return { ok: false, msg: a.dark ? `You need ${money(cost)} in unaccounted cash.` : `You need ${money(cost)} in the campaign fund.` };
  if (how === 'ally' && n >= 2) return { ok: false, msg: 'No other party is willing to stand aside.' };
  s.days -= a.days; if (a.dark) s.black -= cost; else s.funds -= cost; c.spent += cost; c.actions[how] = n + 1; let g = a.gain * Math.pow(.72, n), msg = '';
  if (how === 'ally') { const p = pick(s, s.parties.filter(x => x.id !== c.partyId && !c.allies.includes(x.id))); c.allies.push(p.id); addStat(s, 'influence', -5, `A seat-sharing deal with ${p.name}`); msg = `${p.name} will withdraw its candidate. They want to be thanked, in writing.`; }
  else if (how === 'cash') { c.cashForVotes++; newSecret(s, 'me', 'Cash for votes in the election', cost, 42); msg = 'By morning every house has an envelope. One house has a camera.'; }
  else if (how === 'door') { addGrp(s, OFFICE_TIER[c.office], 'elders', 1, 'You walked door to door'); msg = pick(s, ['An old man made you taste his water. You drank all of it.', 'Two hundred doors. Eleven dogs. One very long story about a bridge.', 'At the last house a woman said nobody had ever come this far.']); }
  else if (how === 'rally') msg = pick(s, ['The sound system failed. You spoke without it. That was the part they filmed.', 'Six thousand chairs, four thousand people, ten thousand in the press note.']); else msg = 'By evening the city is wearing your face.';
  c.momentum += g; return { ok: true, msg: `${msg} (${g >= 0 ? '+' : ''}${g.toFixed(1)} momentum)` };
}

/* ---------- Counting the votes ---------- */
function promiseScore(s: GameState) { const k = s.promises.filter(p => s.turn - p.due < 20); return clamp(k.filter(p => p.status === 'kept').length * 1.3 - k.filter(p => p.status === 'broken').length * 1.8, -8, 6); }
const add2 = (why: { label: string; pts: number }[], label: string, pts: number) => { why.push({ label, pts: -pts }); return pts; };
export function forecast(s: GameState, office: Office, partyId: string): { why: { label: string; pts: number }[]; bonus: number; rival: number } {
  const c = s.campaign, tier = OFFICE_TIER[office], why: { label: string; pts: number }[] = [], add = (label: string, pts: number) => { if (Math.abs(pts) >= .3) why.push({ label, pts }); return pts; }; let bonus = 0;
  if (c) bonus += add('Campaign momentum', c.momentum);
  const party = s.parties.find(p => p.id === partyId); if (party) bonus += add(`${party.name} strength`, (party.vote - .2) * 32); else bonus += add('No party machine', tier === 'village' ? -.5 : tier === 'city' ? -2 : -4.5);
  if (partyId !== 'ind') bonus += add('Your standing in the party', (s.standing - 40) * .045);
  bonus += add('Honesty', (s.integrity - 52) * .09); bonus += add('Promises kept or broken', promiseScore(s));
  bonus += add('What the news houses say about you', mediaPoints(s));
  if (c?.allies.length) bonus += add('Allied parties stood aside', c.allies.length * 1.1);
  if (c?.cashForVotes) bonus += add('Cash for votes', c.cashForVotes * 1.4);
  if (s.me.tier === tier && ROLES[s.me.role].exec) bonus += add('Tired of whoever governs', -Math.min(6, 2 + (s.turn - s.me.since) * .12)); if (s.me.role === 'opposition' && s.me.tier === tier) bonus += add('Anger at the government', clamp((50 - s.govPop) * .16, -2, 5));
  if (s.cases.some(x => x.kind === 'corruption' && x.status === 'open')) bonus += add('Open corruption case', -5); if (tier !== s.me.tier) bonus += add('Not yet known at this level', -3);
  if (office === 'cm' || office === 'pm') bonus += add('Projected as leader', 1.5);
  const rv = c?.rivals.map(id => polById(s, id)).filter(Boolean) ?? []; const main = rv[0]; let rival = 56.8 + Math.min(3.5, s.turn * .03) + (s.hard - 1) * 2.2 + ((main?.skill ?? 50) - 50) * .09 - (main?.ruined ? 6 : 0);
  { const hc = habitCost(s); if (hc > .3) rival += add2(why, 'Your habits, used against you', hc); } if (s.child?.rival && s.child.polId === main?.id) { const st = s.child.stance; const x = 3 + Math.max(0, -st) * .045 - Math.min(3, s.child.peace * 1.5); rival += x; }
  return { why, bonus, rival };
}
function countSeat(s: GameState, office: Office, partyId: string, noise: number): { you: number; field: ElectionResult['field']; groups: GroupVote[]; why: { label: string; pts: number }[]; won: boolean } {
  const tier = OFFICE_TIER[office], w = weightOf(tier), a = s.areas[tier].groups, f = forecast(s, office, partyId), luck = gauss(s, noise); let you = 0, r1 = 0, r2 = 0; const groups: GroupVote[] = [], c = s.campaign!;
  const names = c.rivals.map(id => polById(s, id)!).filter(Boolean), second = 44 + range(s, -3, 3) + ((names[1]?.skill ?? 50) - 50) * .05;
  for (const g of GROUPS) {
    const u = Math.exp((a[g] - 50 + f.bonus + luck) / 9), x = Math.exp((f.rival - 50 + (50 - a[g]) * .15) / 9), y = Math.exp((second - 50) / 9) * .8, t = u + x + y, core = (v: number) => .034 + .898 * v / t; you += w[g] * core(u); r1 += w[g] * core(x); r2 += w[g] * core(y); // every candidate has a few who never change their mind
    const best = SERVICES.reduce((m, k) => likes(g, k) * Math.abs(s.areas[tier].services[k] - s.areas[tier].expect) > likes(g, m) * Math.abs(s.areas[tier].services[m] - s.areas[tier].expect) ? k : m, 'roads' as Service), gap = s.areas[tier].services[best] - s.areas[tier].expect;
    groups.push({ group: g, share: w[g], support: core(u), why: a[g] >= 50 ? `${GROUP_NAME[g]} mostly trusted you` + (gap > 2 ? `, helped by ${SERVICE_NAME[best].toLowerCase()}` : '') : `${GROUP_NAME[g]} held back` + (gap < -2 ? ` over ${SERVICE_NAME[best].toLowerCase()}` : '') });
  }
  const why = [...f.why, { label: 'What people already thought of you', pts: trustIn(s, tier) - 50 }, { label: 'Strength of your main rival', pts: -(f.rival - 50) }]; if (Math.abs(luck) > .5) why.push({ label: luck > 0 ? 'Turnout and luck on the day' : 'Rain, rumours and luck on the day', pts: luck });
  const field = [{ name: s.me.name, party: partyInfo(partyId).name, share: you }, { name: names[0]?.name ?? 'Rival', party: partyInfo(names[0]?.partyId ?? 'ind').name, share: r1 }, { name: names[1]?.name ?? 'Others', party: partyInfo(names[1]?.partyId ?? 'ind').name, share: r2 }].sort((x, y) => y.share - x.share);
  return { you, field, groups, why: why.sort((x, y) => Math.abs(y.pts) - Math.abs(x.pts)), won: you > r1 && you > r2 };
}
import { LIKES } from './core';
import { roleName } from './content/local';
const likes = (g: typeof GROUPS[number], k: Service) => LIKES[g][k] ?? 0;

function swingParties(s: GameState, tier: Tier): void {
  const gov = s.govParty[tier]; for (const p of s.parties) { let d = gauss(s, .022); if (p.id === gov) d -= .012 + (50 - s.govPop) * .0011; if (p.id === s.me.partyId) d += (trustIn(s, s.me.tier) - 50) * .0016; p.vote = clamp(p.vote + d, .06, .42); }
  const t = s.parties.reduce((a, p) => a + p.vote, 0); for (const p of s.parties) p.vote /= t / .95;
}
export function runElection(s: GameState): ElectionResult {
  const c = s.campaign!, tier = OFFICE_TIER[c.office]; if (c.office === 'president') return runPresidential(s);
  swingParties(s, tier); const r = countSeat(s, c.office, c.partyId, 1.7), R: ElectionResult = { turn: s.turn, office: c.office, won: r.won, you: r.you, field: r.field, groups: r.groups, why: r.why, text: '' };
  const runner = r.won ? r.field[1]! : r.field[0]!, gap = Math.abs(r.you - runner.share), voters = tier === 'village' ? (c.office === 'ward' ? 640 : 4100) : tier === 'city' ? (c.office === 'councillor' ? 21000 : 21000) : tier === 'state' ? 176000 : 1240000;
  R.text = r.won ? `You won by ${Math.max(1, Math.round(gap * voters)).toLocaleString('en-IN')} votes over ${runner.name}.` : `You lost by ${Math.max(1, Math.round(gap * voters)).toLocaleString('en-IN')} votes to ${runner.name}.`;
  s.campaign = null; s.lastElection = R; if (r.won) s.stats.votesWon++;
  if (c.cashForVotes && chance(s, .1 * c.cashForVotes)) { R.won = false; R.text = 'You had more votes. The Election Commission cancelled the poll after a video of envelopes, and the re-poll went against you.'; addStat(s, 'integrity', -10, 'Your poll was cancelled over cash for votes'); }
  s.me.partyId = c.partyId; if (s.child?.rival && c.rivals[0] === s.child.polId) childMark(s, R.won ? 'I lost to you. You shook my hand first.' : 'I beat you. I thought I would feel happier.', R.won ? 1 : 5);
  const total = houseSeats(s, ({ village: 'panchayat', city: 'council', state: 'assembly', union: 'loksabha' } as const)[tier]);
  if (!c.by) { const v = partyVotes(s); if (v[c.partyId] !== undefined) v[c.partyId]! *= 1 + (r.you - .36) * (c.office === 'cm' || c.office === 'pm' || c.office === 'mayor' ? 1.15 : .35); for (const a of c.allies) if (v[c.partyId] !== undefined) v[c.partyId]! += (v[a] ?? 0) * .1; R.seats = seatsFromVotes(s, total, v, tier === 'village' ? 1 : 1.75); if (R.won && c.partyId !== 'ind' && (R.seats[c.partyId] ?? 0) < 1) R.seats[c.partyId] = 1; R.total = total; }
  news(s, R.won ? `${s.me.name} wins` : `${s.me.name} loses`, R.text, R.won ? .6 : -.4);
  const lead = c.office === 'mayor' || c.office === 'cm' || c.office === 'pm';
  if (!R.won) {
    s.stats.votesLost++; setRole(s, 'opposition', tier, false, [], R.seats); if (R.seats) { s.govParty[tier] = coalitionFor(R.seats, total)[0]!; s.govPop = 52; } addStat(s, 'standing', -3, 'You lost an election');
  } else if (lead) {
    const need = majority(total), mine = R.seats![c.partyId] ?? (c.partyId === 'ind' ? 1 : 0); s.me.seat = true; s.me.tier = tier; s.formation = makeFormation(s, c.office as Formation['office'], R.seats!, need, c.allies, c.partyId); s.phase = 'formation'; R.text += mine >= need ? ` Your party has ${mine} of ${total} seats: a majority.` : ` Your party has ${mine} of ${total} seats. You need ${need}.`; if (R.seats && c.partyId === 'ind') R.seats.ind = 1;
  } else if (c.by) { const h = s.house && s.me.tier === tier ? undefined : undefined; void h; setRole(s, c.office, tier, true); }
  else { const gov = coalitionFor(R.seats!, total); setRole(s, c.office, tier, true, [], R.seats, gov); s.govPop = 54; if (c.office === 'mla' || c.office === 'mp') maybeMinister(s, .55); }
  if (R.won && !lead) addStat(s, 'standing', 5, 'You won an election'); return R;
}

/* ---------- Forming a government ---------- */
const ASKS: { price: 'post' | 'scheme' | 'cash' | 'clean'; text: string }[] = [{ price: 'post', text: 'The finance portfolio, and a car with a light' }, { price: 'scheme', text: 'A yearly scheme with their leader\'s photo on it' }, { price: 'cash', text: 'A sum that will not be written down' }, { price: 'clean', text: 'An independent vigilance office within two years' }];
function makeFormation(s: GameState, office: Formation['office'], seats: Record<string, number>, need: number, allies: string[], partyId: string): Formation {
  const asks: Formation['asks'] = {}; for (const p of s.parties) if (p.id !== partyId && (seats[p.id] ?? 0) > 0) { const x = p.stance.clean > .6 ? ASKS[3]! : pick(s, ASKS.slice(0, 3)); asks[p.id] = { ...x, paid: false }; }
  void allies; return { office, seats, need, tries: 4, partners: [], asks, refused: [] };
}
/** A party with more seats than yours wants the chair itself. From 1 (no matter) down to 0 (never). An independent frightens nobody. */
export function pride(s: GameState, id: string): number { const f = s.formation, mine = f?.seats[s.me.partyId] ?? 0, theirs = f?.seats[id] ?? 0; if (!f || s.me.partyId === 'ind' || theirs <= mine) return 1; const r = mine / theirs; return r < .4 ? 0 : .25 + (r - .4) * 1.25; }
const moodOf = (s: GameState, id: string) => s.parties.find(p => p.id === id)?.mood ?? 0;
export const signChance = (s: GameState, id: string) => clamp(.62 + moodOf(s, id) / 90 + (s.influence - 30) / 220, .3, .95) * pride(s, id);
export const counterChance = (s: GameState, id: string) => clamp(.25 + s.influence / 220 + moodOf(s, id) / 150, .1, .75) * pride(s, id);
export const formationSeats = (s: GameState) => { const f = s.formation!; return (f.seats[s.me.partyId] ?? 0) + f.partners.reduce((t, p) => t + (f.seats[p] ?? 0), 0); };
export function partner(s: GameState, id: string, how: 'accept' | 'counter'): ActResult {
  const f = s.formation; if (!f || s.phase !== 'formation') return { ok: false, msg: 'There is no government to form.' }; const ask = f.asks[id], p = s.parties.find(x => x.id === id); if (!ask || !p) return { ok: false, msg: 'That party has no seats to offer.' }; if (f.partners.includes(id)) return { ok: false, msg: `${p.name} has already signed.` }; if (f.refused.includes(id)) return { ok: false, msg: `${p.name} has left the table.` }; if (f.tries <= 0) return { ok: false, msg: 'Time is up. Stake your claim or step back.' };
  if (!pride(s, id)) return { ok: false, msg: `${p.name} has far more seats than you, and wants the chair itself.` };
  const tier = OFFICE_TIER[f.office], U = { village: .04, city: 2, state: 40, union: 300 }[tier];
  if (how === 'counter') { f.tries--; if (chance(s, counterChance(s, id))) { f.partners.push(id); addStat(s, 'influence', -3, `${p.name} joined without its price`); return { ok: true, msg: `${p.name} blinked first. They sign for a handshake and a photograph.` }; } f.refused.push(id); p.mood -= 8; return { ok: true, msg: `${p.name} left by the side door. Two cameras followed.` }; }
  if (ask.price === 'cash' && s.black + s.funds < U * 1.2) return { ok: false, msg: `They want ${money(U * 1.2)}. You do not have it.` }; f.tries--;
  if (!chance(s, signChance(s, id))) { f.refused.push(id); return { ok: true, msg: `${p.name} agreed at dinner and signed with your rival at midnight. You paid nothing, and lost an evening you needed.` }; }
  f.partners.push(id); ask.paid = true;
  if (ask.price === 'post') { addStat(s, 'influence', -8, `You gave ${p.name} a powerful post`); addStat(s, 'standing', -5, 'Your own party lost a post to an ally'); }
  else if (ask.price === 'scheme') s.budgets[tier].recurring.push({ id: 'ally:' + id, label: `${p.name}'s scheme`, yearly: s.budgets[tier].revenue * .012, until: s.turn + 20 });
  else if (ask.price === 'cash') { const x = U * 1.2, k = Math.min(s.black, x); s.black -= k; s.funds -= x - k; newSecret(s, 'me', `You paid ${p.name} for its support`, x, 44); s.stats.bribesPaid++; }
  else s.promises.push({ id: 'pr' + s.nextId++, text: `Vigilance office, promised to ${p.name}`, kind: 'clean', target: .05, tier, made: s.turn, due: s.turn + 8, status: 'open' }); return { ok: true, msg: `${p.name} signs. ${formationSeats(s)} of ${f.need} seats.` };
}
export function claimOffice(s: GameState): ActResult {
  const f = s.formation; if (!f) return { ok: false, msg: 'There is no government to form.' }; const have = formationSeats(s), tier = OFFICE_TIER[f.office], total = Object.values(f.seats).reduce((a, b) => a + b, 0); s.phase = 'play'; s.formation = null;
  if (have >= f.need) { setRole(s, f.office, tier, true, [], f.seats, [s.me.partyId, ...f.partners]); s.govPop = 56; addStat(s, 'standing', 8, `You became ${roleName(s, f.office)}`); addStat(s, 'influence', 8, `You became ${roleName(s, f.office)}`); addGrp(s, tier, 'all', 2, 'Hope at a new beginning'); const b = s.budgets[tier]; if (b.cash < 0) b.cash *= .5; news(s, `${s.me.name} sworn in as ${roleName(s, f.office)}`, `${have} of ${total} seats. The margin is ${have - f.need + 1}.`, .5); return { ok: true, msg: `You have ${have} of ${total} seats. You are ${roleName(s, f.office)}.` }; }
  setRole(s, 'opposition', tier, true, [], f.seats, coalitionFor(Object.fromEntries(Object.entries(f.seats).map(([k, v]) => [k, k === s.me.partyId ? 0 : v])), total)); news(s, 'Rivals form the government', `${s.me.name} had ${have} seats and needed ${f.need}.`, -.4); return { ok: true, msg: `${have} seats. You needed ${f.need}. You keep your seat and lead the opposition.` };
}

/* ---------- Ministers and confidence ---------- */
export function maybeMinister(s: GameState, p: number): void { if ((s.me.role === 'mla' || s.me.role === 'mp') && inGov(s) && s.standing >= 44 && s.integrity >= 30 && !s.ministerOffer && chance(s, p)) { const list = shuffle(s, SERVICES).slice(0, 3); s.ministerOffer = { tier: s.me.tier, portfolio: list }; } }
export function answerMinister(s: GameState, yes: boolean): ActResult {
  const o = s.ministerOffer; if (!o) return { ok: false, msg: 'Nobody has offered you a ministry.' }; s.ministerOffer = null; if (!yes) { addStat(s, 'standing', -4, 'You declined a ministry'); addStat(s, 'integrity', 1, 'You declined a ministry'); return { ok: true, msg: 'You stay on the back benches, where the questions come from.' }; }
  const h = s.house, u = s.upper; setRole(s, 'minister', o.tier, true, o.portfolio); if (h) { s.house = h; s.upper = u; } news(s, `${s.me.name} joins the Cabinet`, `Departments: ${o.portfolio.map(k => SERVICE_NAME[k]).join(', ')}.`, .3); return { ok: true, msg: `You are Minister for ${o.portfolio.map(k => SERVICE_NAME[k].toLowerCase()).join(', ')}.` };
}
export function tickCoalition(s: GameState): void {
  const h = s.house; if (!h) return; const lead = ['mayor', 'cm', 'pm'].includes(s.me.role);
  for (const b of h.blocs) {
    if (b.owed && s.turn >= b.owed) { b.owed = 0; const x = chance(s, .5); if (x) { addCash(s, s.me.tier, -.006 * s.budgets[s.me.tier].revenue, `You repaid a favour to ${polById(s, b.leaderId)?.name}`); } else { addStat(s, 'influence', -5, `You repaid a favour to ${polById(s, b.leaderId)?.name}`); } }
    b.mood += (0 - b.mood) * .04 + gauss(s, 1.2); if (lead && h.gov.includes(b.partyId) && b.partyId !== s.me.partyId) b.mood -= .5 + (trustIn(s, s.me.tier) < 42 ? 1 : 0);
  }
  if (lead) {
    for (const pid of h.gov.filter(p => p !== s.me.partyId)) { const bl = h.blocs.filter(b => b.partyId === pid); if (!bl.length) continue; const m = bl.reduce((t, b) => t + b.mood * b.seats, 0) / bl.reduce((t, b) => t + b.seats, 0); if (m < -11 && chance(s, .4)) { h.gov = h.gov.filter(x => x !== pid); news(s, `${partyInfo(pid).name} leaves the coalition`, 'They speak of principles. The principles have a price list.', -.7); note(s, 'Coalition', -bl.reduce((t, b) => t + b.seats, 0), `${partyInfo(pid).name} walked out`); } }
    if (s.hard > 0 && h.id !== 'panchayat') for (const b of h.blocs.filter(x => x.partyId === s.me.partyId && x.mood < -16)) if (chance(s, .12 * b.greed + .04)) { const to = pick(s, s.parties.filter(p => p.id !== s.me.partyId)); const own = h.blocs.filter(x => x.partyId === s.me.partyId).reduce((t, x) => t + x.seats, 0), name = polById(s, b.leaderId)?.name; if (b.seats >= own * 2 / 3) { b.partyId = to.id; } else { news(s, `${name}'s group disqualified after defecting`, 'Fewer than two-thirds left together, so the Tenth Schedule took their seats. By-elections went the other way.', -.5); b.partyId = to.id; } b.mood = -20; b.memory.push('We left your party.'); note(s, 'Coalition', -b.seats, `${name}'s group defected`); break; }
    const have = govSeats(h, s.me.partyId), need = majority(h.seats); if (have < need && !s.noConf) { s.noConf = s.turn + 1; news(s, 'No-confidence motion filed', `You have ${have} seats and need ${need}. The vote is next quarter.`, -.8); }
  }
  if (s.noConf && s.turn > s.noConf - 1 && lead && s.turn >= s.noConf) {
    s.noConf = 0; let yes = h.playerSeat; for (const b of h.blocs) { const p = h.gov.includes(b.partyId) ? clamp(.97 + b.mood / 260, .55, 1) : clamp(.04 + Math.max(0, b.mood) / 55, 0, .8); yes += Math.round(b.seats * clamp(p + gauss(s, .03), 0, 1)); } const need = majority(h.seats);
    if (yes >= need) { addStat(s, 'influence', 6, 'You survived a confidence vote'); news(s, `Government survives, ${yes} to ${h.seats - yes}`, 'The benches emptied within a minute. The deals will take longer.', .3); }
    else { news(s, `Government falls, ${yes} to ${h.seats - yes}`, 'The motion of no confidence was carried.', -.9); loseOffice(s, `You lost the confidence vote ${yes} to ${h.seats - yes}`, true); }
  } else if (s.noConf && !lead) s.noConf = 0;
}
export function tickOther(s: GameState): void { // governments the player does not run
  s.govPop = clamp(s.govPop + (46 - s.govPop) * .06 + gauss(s, 2.2) - (s.econ.inflation - 5) * .5, 12, 78);
  for (const t of ['village', 'city', 'state', 'union'] as Tier[]) { if (t === s.me.tier) continue; const k = t === 'state' ? 'state' : t === 'union' ? 'union' : 'village'; if (nextPoll(s.turn - 1, k) === s.turn) { const v = partyVotes(s); s.govParty[t] = coalitionFor(seatsFromVotes(s, 100, v), 100)[0]!; } }
  if (s.me.role === 'minister' && !s.campaign) { if (s.standing < 16 || s.integrity < 12) loseOffice(s, 'The head of government dropped you from the Cabinet', true); }
}

/* ---------- President ---------- */
export function electorSupport(s: GameState): { id: string; share: number; p: number; why: string }[] {
  const theirs = polById(s, s.campaign?.rivals[0] ?? '')?.partyId;
  return s.parties.map(p => { const own = p.id === s.me.partyId, rival = !own && p.id === theirs, gov = !own && !rival && p.id === s.govParty.union, x = (own ? 1.3 + (s.standing - 40) * .02 : rival ? -3 : gov ? -2.1 : -1.4) + p.mood * .045 + (s.integrity - 55) * .035 + (s.influence - 30) * .012 + (s.constitution - 50) * .012 + (s.campaign?.actions['court:' + p.id] ?? 0) * .62 + p.stance.clean * (s.integrity - 50) * .02 - (s.hard - 1) * .3; return { id: p.id, share: p.vote, p: 1 / (1 + Math.exp(-x)), why: own ? 'Your own party' : rival ? 'Has a candidate of its own' : gov ? 'Governs, and wants an easy President' : s.integrity >= 60 ? 'Respects your record' : 'Doubts your record' }; });
}
function courtElectors(s: GameState, how: string): ActResult {
  const c = s.campaign!; if (!how.startsWith('court:')) return { ok: false, msg: 'A Presidential candidate does not hold rallies. Talk to the parties.' }; const id = how.slice(6), p = s.parties.find(x => x.id === id); if (!p) return { ok: false, msg: 'No such party.' }; if (s.days < 2) return { ok: false, msg: 'A visit takes 2 working days.' }; if ((c.actions[how] ?? 0) >= 3) return { ok: false, msg: `${p.name} has heard you out.` };
  s.days -= 2; c.actions[how] = (c.actions[how] ?? 0) + 1; return { ok: true, msg: `${p.name}'s members of Parliament and Assemblies hear you out. They ask what you would refuse to sign.` };
}
function runPresidential(s: GameState): ElectionResult {
  const e = electorSupport(s), you = e.reduce((t, x) => t + x.share * clamp(x.p + gauss(s, .05), 0, 1), 0) / e.reduce((t, x) => t + x.share, 0), won = you > .5, rival = polById(s, s.campaign!.rivals[0] ?? '');
  const R: ElectionResult = { turn: s.turn, office: 'president', won, you, field: [{ name: s.me.name, party: partyInfo(s.me.partyId).name, share: you }, { name: rival?.name ?? 'Rival', party: partyInfo(rival?.partyId ?? 'ind').name, share: 1 - you }].sort((a, b) => b.share - a.share), groups: [], why: e.map(x => ({ label: `${partyInfo(x.id).name}: ${Math.round(x.p * 100)}% of its electors`, pts: (x.p - .5) * x.share * 100 })), text: won ? `Members of Parliament and of the Assemblies gave you ${(you * 100).toFixed(1)}% of the electoral college.` : `You received ${(you * 100).toFixed(1)}% of the electoral college. You needed more than half.` };
  s.campaign = null; s.lastElection = R; news(s, won ? `${s.me.name} elected President of India` : `${s.me.name} loses the Presidential election`, R.text, won ? .7 : -.3); if (won) { s.constitution = clamp(Math.max(s.constitution, 50)); setRole(s, 'president', 'union', false); } else setRole(s, 'opposition', s.me.tier, false); return R;
}
export function tickByElection(s: GameState): void {
  if (s.byElection) { s.byElection = null; return; } if (s.me.role !== 'opposition' || s.me.seat || s.campaign || s.me.banned > s.turn) return; const out = s.turn - s.me.since; const o = memberOffice(s.me.tier);
  if (out >= 2 && (out % 5 === 0 || chance(s, .22)) && nextPoll(s.turn, pollKey(o)) - s.turn > 2) { s.byElection = o; news(s, `By-election called: ${roleName(s, o)}`, 'A seat has fallen vacant. Voting is next quarter.', .1); }
}
export const seatsNow = (s: GameState) => s.house ? { have: govSeats(s.house, s.me.partyId), need: majority(s.house.seats), total: houseSeats(s, s.house.id) } : null;
export const avgOf = (s: GameState, t: Tier) => avgService(s.areas[t]); export const intIn = int;
