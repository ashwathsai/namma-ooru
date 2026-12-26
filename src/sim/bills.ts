import { AXES, GROUPS, SERVICES, SERVICE_NAME, type ActResult, type Action, type Axis, type Bill, type BillClause, type Bloc, type Funding, type Fx, type GameState, type Group, type Problem, type Safeguard, type Service, type Tier } from './types';
import { addCash, addGrp, addStat, addSvc, applyFx, childMark, clamp, low, money, newId, news, note, polById, remember, unit, LIKES } from './core';
import { chance, int, range, rnd } from './rng';
import { clauseById, findClause, type ClauseDef } from './content/clauses';
import { problemById, type CauseDef } from './content/problems';
import { ROLES } from './content/story';
import { askNeedsClause, blocName, holdVote, inGov, makeBloc } from './house';
import { canBorrow, debtRatio, fairYield, isExec } from './economy';
import { newSecret } from './shadow';
import { cause, within } from './cause';
import { mark, studyBill } from './study';
import { addStress } from './life';
import { ideaClause, isIdea, lawById } from './idea';
import { barred } from './content/local';

export const LEVEL_FX = { 1: .6, 2: 1, 3: 1.45 } as const, LEVEL_COST = { 1: .55, 2: 1, 3: 1.6 } as const;
export const LEVEL_NAME = { 1: 'Pilot', 2: 'Full', 3: 'Maximum' } as const;
export const FUNDING_NAME: Record<Funding, string> = { account: 'Pay from the account', reallocate: 'Cut other departments', tax: 'New levy', borrow: 'Borrow', partner: 'Private partner' };
export const FUNDING_WHAT: Record<Funding, string> = { account: 'The money leaves the treasury when the bill passes.', reallocate: 'No new money. The three best-funded other services shrink.', tax: 'A levy covers it. People and traders feel it at once.', borrow: 'Adds a ten-year loan at the market rate.', partner: 'A company pays now and charges users later.' };
export const SAFEGUARD_NAME: Record<Safeguard, string> = { audit: 'Yearly public audit', etender: 'Open e-tender', sunset: 'Ends after three years', hearing: 'Public hearing first' };
export const SAFEGUARD_WHAT: Record<Safeguard, string> = { audit: 'Less theft. Greedy members resist.', etender: 'Less theft. Greedy members resist.', sunset: 'Running costs stop after 12 quarters.', hearing: 'Lower court risk, better mood, one quarter slower.' };
export const FUNDINGS: Funding[] = ['account', 'reallocate', 'tax', 'borrow', 'partner'];
export const SAFEGUARDS: Safeguard[] = ['audit', 'etender', 'sunset', 'hearing'];

export function fitOf(cause: string, defCauses: CauseDef[], clauseId: string): 'root' | 'other' | 'none' {
  const same = [clauseId, ...(findClause(clauseId)?.like ?? [])];
  if (defCauses.find(c => c.id === cause)?.fix.some(f => same.includes(f))) return 'root';
  return defCauses.some(c => c.fix.some(f => same.includes(f))) ? 'other' : 'none';
}
/** Everything a draft adds up to. The interface shows exactly these numbers. */
export function priceBill(s: GameState, clauses: BillClause[], funding: Funding, safeguards: Safeguard[], amendment = false) {
  const vec = Object.fromEntries(AXES.map(a => [a, 0])) as Record<Axis, number>; let capital = 0, yearly = 0, legal = 0, popular = 0, graft = 0;
  for (const c of clauses) {
    const d = clauseById(c.id), k = LEVEL_COST[c.level], f = LEVEL_FX[c.level];
    capital += d.cap * k * 1.2; yearly += d.year * k * (d.year > 0 ? 1.15 : 1); legal = 1 - (1 - legal) * (1 - d.legal * (.7 + f * .3)); graft += d.graft * d.cap * k;
    for (const a of AXES) vec[a] += (d.vec[a] ?? 0) * f;
    const g = d.now?.grp; if (g) popular += GROUPS.reduce((t, x) => t + (g[x] ?? 0), 0) * f * .45; popular += .7 * f;
  }
  const n = safeguards.length; if (safeguards.includes('audit') || safeguards.includes('etender')) vec.clean += .35 * (Number(safeguards.includes('audit')) + Number(safeguards.includes('etender')));
  if (safeguards.includes('hearing')) legal *= .55; if (amendment) legal *= .1;
  capital += n * .0006;
  if (funding === 'tax') { popular -= (Math.max(0, capital) + Math.max(0, yearly) * 2) * 70; vec.market -= .25; }
  if (funding === 'partner') { vec.market += .4; vec.welfare -= .15; }
  return { vec, capital, yearly, legal: clamp(legal, 0, .9), popular, graft };
}
export function legalFunding(s: GameState, f: Funding): string {
  if (f === 'borrow' && !canBorrow(s) && isExec(s)) return s.me.tier === 'village' ? 'A panchayat cannot borrow this way' : 'Only the head of government can borrow';
  if (f === 'borrow' && !isExec(s)) return 'Members cannot commit the government to debt';
  if (f === 'tax' && !isExec(s)) return 'Only the government can propose a tax';
  if (f === 'borrow' && debtRatio(s, s.me.tier) > (s.me.tier === 'city' ? 1.3 : s.me.tier === 'state' ? 3 : 4.4)) return 'You are at the debt limit';
  return '';
}
export function tableBill(s: GameState, a: Extract<Action, { t: 'table' }>): ActResult {
  if (!s.house) return { ok: false, msg: 'You have no seat in a house, so you cannot move a bill.' };
  if (s.days < 2 && !s.first) return { ok: false, msg: 'Drafting takes 2 working days.' };
  if (s.bills.filter(b => b.status === 'tabled').length >= 2) return { ok: false, msg: 'Two bills are already waiting for a vote.' };
  if (!a.clauses.length || a.clauses.length > 4) return { ok: false, msg: 'A bill needs one to four clauses.' };
  if (new Set(a.clauses.map(c => c.id)).size !== a.clauses.length) return { ok: false, msg: 'The same clause appears twice.' };
  for (const c of a.clauses) { if (!clauseById(c.id).tiers.includes(s.me.tier)) return { ok: false, msg: `"${clauseById(c.id).name}" is outside this house's powers.` }; if (![1, 2, 3].includes(c.level)) return { ok: false, msg: 'Unknown clause size.' }; const no = barred(s.me.stateId, s.me.tier, c.id); if (no) return { ok: false, msg: `${no.why} (${no.law}).` }; }
  const about = a.problemId ? s.problems.find(x => x.id === a.problemId) : null;
  if (s.me.role === 'minister' && !(about && s.me.portfolio.includes(problemById(about.def).svc)) && !a.clauses.some(c => s.me.portfolio.includes(clauseById(c.id).svc))) return { ok: false, msg: 'The problem or at least one clause must belong to your departments.' };
  const bad = legalFunding(s, a.funding); if (bad) return { ok: false, msg: bad + '.' };
  const p = a.problemId ? s.problems.find(x => x.id === a.problemId) : null, est = priceBill(s, a.clauses, a.funding, a.safeguards, a.amendment);
  const money_ = isExec(s) && (a.funding === 'tax' || a.funding === 'borrow') && s.me.tier !== 'village' && s.me.tier !== 'city';
  if (a.amendment && s.me.tier !== 'union') return { ok: false, msg: 'Only Parliament can amend the Constitution.' };
  const evidence = p ? p.clues.reduce((t, c) => t + c.weight, 0) : 0;
  const popular = est.popular + (p ? 2.5 + Math.min(3, p.age * .8) : 0);
  const title = (a.title || '').replace(/[<>]/g, '').slice(0, 70) || autoTitle(a.clauses);
  const bill: Bill = { id: newId(s, 'l'), title, kind: a.amendment ? 'Constitution amendment' : ROLES[s.me.role].billName, money: money_, amendment: !!a.amendment, problemId: p?.id ?? null, clauses: a.clauses.map(c => ({ ...c })), funding: a.funding, safeguards: [...new Set(a.safeguards)], status: 'tabled', turn: s.turn, vec: est.vec, capital: est.capital, yearly: est.yearly, legal: est.legal, popular, lobby: {}, tried: [], votes: [], tier: s.me.tier, evidence, dropped: [], say: a.say ? a.say.replace(/[<>]/g, '').slice(0, 200) : undefined, via: [] };
  s.bills.push(bill); if (s.bills.length > 60) s.bills.shift(); s.days -= s.first ? 0 : 2; const seen = studyBill(s, bill);
  return { ok: true, msg: `"${title}" is tabled. Now count your votes.${seen}` };
}
export const autoTitle = (cl: BillClause[]) => { const d = clauseById(cl[0]!.id); return isIdea(d.id) ? cl.length > 1 ? `${d.name}, and more` : d.name : `${SERVICE_NAME[d.svc].split(' ')[0]} (${d.name}) Bill`; };
function reprice(s: GameState, b: Bill) { const e = priceBill(s, b.clauses, b.funding, b.safeguards, b.amendment); b.vec = e.vec; b.capital = e.capital; b.yearly = e.yearly; b.legal = e.legal; }

export function lobby(s: GameState, a: Extract<Action, { t: 'lobby' }>): ActResult {
  const bill = s.bills.find(b => b.id === a.billId && (b.status === 'tabled' || b.status === 'ordinance')), h = s.house; if (!bill || !h) return { ok: false, msg: 'That bill is not waiting for a vote.' };
  const bloc = [...h.blocs, ...(s.upper?.blocs ?? [])].find(b => b.id === a.blocId); if (!bloc) return { ok: false, msg: 'That member is not in this house.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  const name = blocName(s, bloc), key = `${bloc.id}:${a.how}`;
  if (bill.tried.includes(key)) return { ok: false, msg: `${name} has already heard that from you.` };
  const r = persuade(s, a, bill, bloc); if (r.ok) { bloc.known = true; mark(s, a.how === 'argue' ? 'argue' : a.how === 'bribe' ? 'dirty' : 'deal'); } return r;
}
function persuade(s: GameState, a: Extract<Action, { t: 'lobby' }>, bill: Bill, bloc: Bloc): ActResult {
  const h = s.house!, name = blocName(s, bloc), key = `${bloc.id}:${a.how}`, up = (v: number) => { bill.lobby[bloc.id] = (bill.lobby[bloc.id] ?? 0) + v; };
  switch (a.how) {
    case 'argue': { s.days--; bill.tried.push(key); const v = 2.5 + Math.min(6, bill.evidence) * .75 + (bloc.mood > 0 ? 1 : -1.5) + range(s, -1.5, 2); up(v); return { ok: true, msg: v > 5 ? `${name} read your evidence twice. It moved them.` : bill.evidence < 2 ? `${name} asked for proof. You had very little.` : `${name} listened and nodded at some of it.` }; }
    case 'concede': {
      const need = askNeedsClause(bloc);
      if (bloc.ask.kind === 'clause' && need) { if (!bill.clauses.some(c => c.id === need.id)) { if (bill.clauses.length >= 5) return { ok: false, msg: 'The bill is already overloaded with clauses.' }; bill.clauses.push({ id: need.id, level: 1 }); } }
      else if (bloc.ask.kind === 'dropSafeguard') { const g = bill.safeguards.pop(); if (!g) return { ok: false, msg: 'There is no safeguard left to remove.' }; addStat(s, 'integrity', -1.5, `You removed "${SAFEGUARD_NAME[g]}" to win ${name}`); }
      else if (bloc.ask.kind === 'works') { addCash(s, s.me.tier, -.004 * s.budgets[s.me.tier].revenue, `Works for ${name}'s area`); }
      else addStat(s, 'influence', -5, `A post went to ${name}'s group`);
      s.days--; bill.tried.push(key); up(11); bloc.mood = clamp(bloc.mood + 4, -60, 60); reprice(s, bill); bloc.memory.push('You gave us what we asked for.');
      return { ok: true, msg: `${name} is on board. Check the bill again: it has changed.` };
    }
    case 'favour': s.days--; bill.tried.push(key); up(8); bloc.owed = s.turn + int(s, 2, 4); return { ok: true, msg: `${name} agrees. You now owe a favour, and it will be collected.` };
    case 'pressure': {
      if (s.influence < 6) return { ok: false, msg: 'You need 6 influence to apply pressure.' };
      s.days--; bill.tried.push(key); addStat(s, 'influence', -6, `You leaned on ${name}`);
      if (chance(s, .24 + bloc.loyalty * .25)) { up(-5); bloc.mood = clamp(bloc.mood - 13, -60, 60); bloc.memory.push('You threatened us in the corridor.'); return { ok: true, msg: `${name} walked out and told the press you threatened them.` }; }
      up(9); bloc.mood = clamp(bloc.mood - 5, -60, 60); return { ok: true, msg: `${name} will vote with you, and will not forget how you asked.` };
    }
    case 'bribe': {
      const cost = unit(s) * .3 * Math.max(1, bloc.seats / (h.seats / 12)); if (s.black < cost) return { ok: false, msg: `That would take ${money(cost)} in unaccounted cash. You have ${money(s.black)}.` };
      s.days--; bill.tried.push(key);
      if (rnd(s) > bloc.greed + .12) { bloc.mood = clamp(bloc.mood - 18, -60, 60); up(-6); newSecret(s, 'me', `You offered ${name} cash for a vote`, cost, 46); bloc.memory.push('You offered me money.'); return { ok: true, msg: `${name} pushed the bag back across the table. Now two people know.` }; }
      s.black -= cost; s.stats.bribesPaid++; up(19); newSecret(s, 'me', `You paid ${name} for a vote`, cost, 30); return { ok: true, msg: `${name} counted it in the car. The vote is yours, and so is the secret.` };
    }
  }
}

export function voteBill(s: GameState, id: string): ActResult {
  const bill = s.bills.find(b => b.id === id && (b.status === 'tabled' || b.status === 'ordinance')), h = s.house; if (!bill || !h) return { ok: false, msg: 'That bill is not waiting for a vote.' };
  if (s.days < 1 && !s.first) return { ok: false, msg: 'No working days left this quarter.' };
  s.days -= s.first ? 0 : 1; const wasOrd = bill.status === 'ordinance'; let v = holdVote(s, bill, h); bill.votes.push(v);
  if (v.passed && s.upper && !bill.money) { const u = holdVote(s, bill, s.upper); bill.votes.push(u); if (!u.passed) { v = u; } }
  if (v.passed) {
    bill.status = 'passed'; s.stats.passed++; s.stats.votesWon++; addStat(s, 'influence', 4, `"${bill.title}" passed`); addStat(s, 'standing', 2.5, `"${bill.title}" passed`);
    news(s, `${bill.title} passes, ${v.yes} to ${v.no}`, bill.clauses.map(c => clauseById(c.id).name).join('. ') + '.', .4);
    if (!wasOrd) enact(s, bill); else { bill.expires = undefined; note(s, 'Law', 1, `Ordinance "${bill.title}" is now a full law`); }
    return { ok: true, msg: `Passed: ${v.yes} for, ${v.no} against.`, vote: v };
  }
  s.stats.failed++; s.stats.votesLost++; addStress(s, 5, `You lost the vote on "${bill.title}"`);
  if (wasOrd) lapse(s, bill, 'The house rejected the ordinance'); else bill.status = 'failed';
  addStat(s, 'influence', -4, `"${bill.title}" was defeated`); if (isExec(s)) addGrp(s, s.me.tier, 'all', -1.5, `You lost the vote on "${bill.title}"`);
  news(s, `House rejects ${bill.title}`, `${v.no} against, ${v.yes} for. It needed ${v.need}.`, -.4);
  if (bill.money && isExec(s) && (s.me.role === 'cm' || s.me.role === 'pm') && !wasOrd) { s.noConf = s.turn + 1; news(s, 'Money bill falls. Is there still a government?', 'A government that cannot pass a money bill must prove its majority.', -.8); }
  return { ok: true, msg: `Defeated${v.house === 'rajyasabha' ? ' in the Rajya Sabha' : ''}: ${v.yes} for, ${v.need} needed.`, vote: v };
}
export function ordinance(s: GameState, id: string): ActResult {
  const bill = s.bills.find(b => b.id === id && b.status === 'tabled'); if (!bill) return { ok: false, msg: 'That bill is not waiting for a vote.' };
  if (s.me.role !== 'cm' && s.me.role !== 'pm') return { ok: false, msg: 'Only a Cabinet can advise an ordinance.' };
  if (bill.amendment) return { ok: false, msg: 'The Constitution cannot be amended by ordinance.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  s.days--; bill.status = 'ordinance'; bill.expires = s.turn + 2; addStat(s, 'influence', -7, 'You used an ordinance'); addStat(s, 'integrity', -3, 'You went around the house with an ordinance'); applyFx(s, { mood: -4 }, 'Members were bypassed by an ordinance'); enact(s, bill);
  news(s, `${bill.title} brought in by ordinance`, 'It works from tonight. It dies unless the house approves it within two quarters.', -.2);
  return { ok: true, msg: `In force now. The house must approve it by ${s.turn + 2 - s.turn} quarters from today, or it lapses.` };
}
export function lapse(s: GameState, bill: Bill, why: string): void {
  bill.status = 'lapsed'; const n = s.delayed.length; s.delayed = s.delayed.filter(d => d.billId !== bill.id); s.budgets[bill.tier].recurring = s.budgets[bill.tier].recurring.filter(r => r.id !== bill.id);
  addStat(s, 'influence', -5, why); if (n !== s.delayed.length) note(s, 'Law', -1, `${why}. Its future effects are cancelled`);
}

function scaleFx(fx: Fx, k: number, kBad = 1): Fx {
  const m = (o?: Record<string, number>) => o && Object.fromEntries(Object.entries(o).map(([a, v]) => [a, v * (v > 0 ? k : kBad)]));
  return { ...fx, svc: m(fx.svc as Record<string, number>) as Fx['svc'], grp: m(fx.grp as Record<string, number>) as Fx['grp'], leak: fx.leak && fx.leak * (fx.leak < 0 ? k : kBad), floodSafe: fx.floodSafe && fx.floodSafe * k, heatSafe: fx.heatSafe && fx.heatSafe * k, buffer: fx.buffer && fx.buffer * k };
}
/** Steps no court would allow are stayed the same evening. The rest of the law goes on. */
function stay(s: GameState, bill: Bill): void {
  for (const c of [...bill.clauses]) {
    const d = ideaClause(c.id); if (!d?.idea.stopped) continue; bill.clauses = bill.clauses.filter(x => x !== c); bill.dropped.push(c.id); const law = lawById(d.idea.law);
    within(s, cause(s, 'court', `The court stayed it the same evening: ${d.name.toLowerCase()}`, [s.cur]), () => { if (d.now) applyFx(s, d.now, `The court stayed it: ${d.name.toLowerCase()}`, bill.tier); for (const l of d.later) applyFx(s, l.fx, l.why, bill.tier); news(s, 'Court stops it before nightfall', `${d.name}. ${law?.why ?? 'The Constitution does not allow it.'} (${law?.law ?? 'The Constitution of India'})`, -.7); });
  }
  if (bill.dropped.length) reprice(s, bill); if (!bill.clauses.length) bill.status = 'struck';
}
export function enact(s: GameState, bill: Bill): void {
  stay(s, bill); if (!bill.clauses.length) return; for (const c of bill.clauses) { const x = ideaClause(c.id)?.idea.spread ?? .12; c.k = range(s, 1 - x, 1 + x * .8); }
  const tier = bill.tier, b = s.budgets[tier], R = b.revenue, a = s.areas[tier], prob = bill.problemId ? s.problems.find(p => p.id === bill.problemId) : null, def = prob ? problemById(prob.def) : null;
  const until = s.turn + (bill.safeguards.includes('sunset') ? 12 : 40), cap = bill.capital * R, year = bill.yearly * R, slow = bill.safeguards.includes('hearing') ? 1 : 0;
  const targets = new Set<Service>(bill.clauses.map(c => clauseById(c.id).svc));
  if (year) b.recurring.push({ id: bill.id, label: bill.title, yearly: bill.funding === 'reallocate' || bill.funding === 'tax' ? year * .25 : year, until });
  if (bill.funding === 'account') { if (cap) addCash(s, tier, -cap, `"${bill.title}": building cost`); }
  else if (bill.funding === 'reallocate') {
    const cut = SERVICES.filter(k => !targets.has(k)).sort((x, y) => b.alloc[y] - b.alloc[x]).slice(0, 3), pts = Math.max(1, (bill.capital * 95 + Math.max(0, bill.yearly) * 230) / 3);
    for (const k of cut) addSvc(s, tier, k, -pts, `Money was moved to "${bill.title}"`);
  } else if (bill.funding === 'tax') { const k = Math.max(0, bill.capital) + Math.max(0, bill.yearly) * 2; applyFx(s, { grp: { traders: -k * 90, workers: -k * 45, elders: -k * 25, farmers: -k * 25 }, econ: { growth: -k * 1.5 } }, `The levy for "${bill.title}"`, tier); }
  else if (bill.funding === 'borrow') { const rate = fairYield(s, 10) + .5; s.bonds.push({ id: newId(s, 'b'), tier, amount: Math.max(0, cap), rate, issued: s.turn, due: s.turn + 40, label: `Loan for "${bill.title}"` }); note(s, 'Debt', cap, `Loan for "${bill.title}"`, 'cr'); }
  else { s.delayed.push({ due: s.turn + 5, tier, billId: bill.id, why: `The private partner of "${bill.title}" began charging users`, fx: { grp: { workers: -3, women: -2, elders: -2 }, cash: -bill.capital * .35 } }); a.leak = clamp(a.leak + .008, .06, .6); }
  const guard = Number(bill.safeguards.includes('audit')) * .38 + Number(bill.safeguards.includes('etender')) * .38;
  let root = 0, rootDue = 0; const wrong: ClauseDef[] = [];
  for (const c of bill.clauses) {
    const d = clauseById(c.id), lv = LEVEL_FX[c.level], fit = def && prob ? fitOf(prob.cause, def.causes, c.id) : 'none', f = fit === 'root' ? 1.2 : fit === 'other' ? .55 : .8, lost = 1 - a.leak * (1 - guard) * (.35 + d.graft), k = lv * f * lost * (isExec(s) ? 1 : .88) * (c.k ?? 1);
    if (fit === 'root') { root += lv; rootDue = Math.max(rootDue, Math.min(...d.later.map(x => x.in))); } else if (fit === 'other') wrong.push(d);
    if (d.now) applyFx(s, scaleFx(d.now, lv * lost, lv), `"${bill.title}": ${d.name.toLowerCase()}`, tier);
    for (const l of d.later) s.delayed.push({ due: s.turn + l.in + (l.in <= 5 ? slow : 0), tier, billId: bill.id, why: l.why + (fit === 'other' && l === d.later[0] ? ', but it was not the root of the problem' : lost < .72 ? ', though much of the money leaked' : ''), fx: scaleFx(l.fx, k, lv) });
  }
  addGrp(s, tier, 'all', clamp(bill.popular * .22, -3, 3), bill.popular >= 0 ? `People wanted "${bill.title}"` : `People were wary of "${bill.title}"`);
  if (prob && def && prob.status === 'open') {
    prob.fix = Math.max(prob.fix, root); prob.seenAt = s.turn;
    if (root >= 1 && def.quick) { solve(s, prob); if (s.first) s.first = 2; } else if (root >= 1) prob.solvedTurn = s.turn + rootDue + slow; else prob.solvedTurn = undefined;
    if (root < 1) prob.age = Math.max(prob.age, 2);
    if (wrong.length && root < 1) s.delayed.push({ due: s.turn + 4 + slow, tier, why: `"${bill.title}" treated the wrong cause: the truth was "${def.causes.find(c => c.id === prob.cause)!.label.toLowerCase()}"`, fx: { grp: { all: -2 }, influence: -2 } });
  }
  if (!s.first && chance(s, bill.legal * .8)) openBillCase(s, bill);
  if (s.child && !s.child.rival && (targets.has('schools') || targets.has('homes') || targets.has('water')) && tier === s.me.tier) childMark(s, `"${bill.title}" changed something in my street.`, root >= 1 ? 5 : 2);
}
export function openBillCase(s: GameState, bill: Bill): void {
  const worst = bill.clauses.map(c => clauseById(c.id)).sort((x, y) => y.legal - x.legal)[0]!;
  s.cases.push({ id: newId(s, 'c'), kind: 'bill', title: `Challenge to "${bill.title}"`, text: `Petitioners say "${worst.name}" goes beyond the law. ${s.me.tier === 'union' ? 'The Supreme Court' : 'The High Court'} will hear it.`, stage: 1, due: s.turn + int(s, 2, 4), strength: clamp(bill.legal * 130 + range(s, 0, 16)), billId: bill.id, tried: [], status: 'open', opened: s.turn });
  news(s, `${bill.title} challenged in court`, `The petition targets one clause: ${worst.name.toLowerCase()}.`, -.3);
}

/* ---------- Problems ---------- */
export function solve(s: GameState, p: Problem): void {
  const d = problemById(p.def), tier = p.tier, k = d.causes.find(c => c.id === p.cause)!; p.status = 'solved'; s.stats.solved++;
  addSvc(s, tier, d.svc, 4, `"${d.title}" was solved at the root`); addGrp(s, tier, 'all', 2.5, `"${d.title}" was solved at the root`); addStat(s, 'influence', 3, 'You solved a problem at the root');
  news(s, `Solved: ${low(d.title)}`, `The real cause was this: ${k.label.toLowerCase()}. The fix went to the cause.`, .7); for (const c of s.citizens.filter(x => x.need === d.svc).slice(0, 3)) remember(s, c.id, `You found out why "${d.title.toLowerCase()}" and fixed it.`, 16);
}
export function tickProblems(s: GameState): void {
  const tier = s.me.tier;
  for (const p of s.problems) {
    if (p.status !== 'open' || p.tier !== tier) continue; const d = problemById(p.def), cause_ = d.causes.find(c => c.id === p.cause)!;
    if (p.solvedTurn !== undefined && s.turn >= p.solvedTurn) {
      const law = s.bills.filter(b => b.problemId === p.id && b.status === 'passed').at(-1); within(s, cause(s, 'event', `Solved: ${low(d.title)}`, [law?.via?.at(-1) ?? law?.c, p.c]), () => solve(s, p)); void cause_; continue;
    }
    p.age++;
    if (p.solvedTurn === undefined) within(s, p.n ??= cause(s, 'event', `Left unsolved: ${d.title.toLowerCase()}`, [p.c]), () => { addSvc(s, tier, d.svc, -1.1, `Unsolved: "${d.title}"`, .3); if (p.age >= 3 && isExec(s)) addGrp(s, tier, 'all', -.7, `Unsolved for ${p.age} quarters: "${d.title}"`); });
    if (p.age > 9) { p.status = 'faded'; news(s, `Nobody asks any more: ${d.title.toLowerCase()}`, 'People have built their lives around the problem.', -.5); }
  }
  s.problems = s.problems.filter(p => p.status === 'open' || s.turn - p.seenAt < 30);
}
export const LIKED_BY = (k: Service): Group[] => GROUPS.filter(g => (LIKES[g][k] ?? 0) >= .2);
export function defectTo(s: GameState, tier: Tier, partyId: string, seats: number) { if (s.house) s.house.blocs.push(makeBloc(s, partyId, seats, tier)); }
export const canMove = (s: GameState) => !!s.house && (inGov(s) || !isExec(s));
export const problemOpen = (s: GameState, tier: Tier): Problem[] => s.problems.filter(p => p.status === 'open' && p.tier === tier);
export const leaderName = (s: GameState, id: string) => polById(s, id)?.name ?? '';
