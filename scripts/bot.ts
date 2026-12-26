import { apply } from '../src/sim/apply';
import { crisisOptions } from '../src/sim/crisis';
import { clauseById, CLAUSES } from '../src/sim/content/clauses';
import { problemById } from '../src/sim/content/problems';
import { causeScores } from '../src/sim/people';
import { whipCount, readBloc } from '../src/sim/house';
import { legalFunding } from '../src/sim/bills';
import { canBorrow, canBudget, debtRatio, fairYield, isExec } from '../src/sim/economy';
import { powersFor, powerBlock } from '../src/sim/powers';
import { OFFICES, officeCheck } from '../src/sim/career';
import { CAMPAIGN, formationSeats, pride } from '../src/sim/election';
import { CHILD_EVENTS, ROLE_RANK } from '../src/sim/content/story';
import { trust } from '../src/sim/core';
import type { Action, BillClause, Funding, GameState } from '../src/sim/types';
import { SERVICES } from '../src/sim/types';
import { callById } from '../src/sim/content/calls';
import { debateQuestions } from '../src/sim/study';

export type Style = 'honest' | 'corrupt' | 'random' | 'idle';
/** Plays one quarter. It uses only what a player can see. Its own dice are separate from the game's. */
export function playQuarter(s: GameState, style: Style, dice: () => number, log?: Action[]): void {
  const go = (a: Action) => { const r = apply(s, a); if (r.ok) log?.push(a); return r; };
  if (s.phase === 'formation') { form(s, style, go); }
  if (s.phase !== 'play') return;
  if (style === 'idle') { go({ t: 'end' }); if (s.phase === ('formation' as string)) form(s, style, go); return; }
  if (s.crisis) { const o = crisisOptions(s); let i = Math.floor(dice() * o.length); if (style !== 'random') { const cash = s.budgets[s.me.tier].cash / s.budgets[s.me.tier].revenue; const fine = o.map((x, n) => ({ n, k: (x.cash < 0 ? (cash + x.cash < 0 ? -9 : x.cash * 60) : x.cash * 30) - x.risk * 6 - x.days * .4 + dice() * 3 })); i = fine.sort((a, b) => b.k - a.k)[0]!.n; } go({ t: 'crisis', option: i }); }
  if (s.childEvent) { const e = CHILD_EVENTS.find(x => x.id === s.childEvent)!; go({ t: 'child', option: style === 'random' ? Math.floor(dice() * 3) : style === 'corrupt' ? 1 : e.options.findIndex(o => o.stance >= 10) }); }
  if (s.offer) go({ t: 'offer', how: style === 'corrupt' ? 'accept' : style === 'honest' ? (s.days > 7 && dice() < .5 ? 'report' : 'refuse') : dice() < .4 ? 'accept' : 'refuse' });
  for (const c of [...s.calls]) { const d = callById(c.def), i = style === 'random' ? Math.floor(dice() * d.a.length) : style === 'corrupt' ? d.a.map((o, n) => ({ n, k: o.fx?.integrity ?? 0 })).sort((a, b) => a.k - b.k)[0]!.n : d.a.map((o, n) => ({ n, k: (o.fx?.integrity ?? 0) + (o.family ?? 0) * .3 - (o.stress ?? 0) * .2 - (o.days ?? 0) * 2 })).sort((a, b) => b.k - a.k)[0]!.n; go({ t: 'call', id: c.id, option: i }); }
  for (const r of [...s.rumours]) if (r.belief > 24) go({ t: 'rumour', id: r.id, how: style === 'random' ? (['facts', 'own', 'meet', 'trace', 'joke'] as const)[Math.floor(dice() * 5)]! : r.real ? 'own' : 'facts' });
  if (style !== 'corrupt') { if (s.stress > 68) go({ t: 'rest', how: 'rest' }); if (s.family < 38) go({ t: 'rest', how: 'home' }); } if (style === 'random' && dice() < .1) go({ t: 'rest', how: 'late' });
  if (s.campaign && s.campaign.office !== 'president' && !s.campaign.debate) go({ t: 'debate', picks: debateQuestions(s).map(q => style === 'random' ? Math.floor(dice() * q.replies.length) : q.replies.map((x, n) => ({ n, v: x.score })).sort((a, b) => b.v - a.v)[Math.floor(dice() * 1.6)]!.n) });
  { const b = s.bills.filter(x => x.status === 'passed' && x.walked === undefined).at(-1); if (b && s.days > 6 && dice() < .3) go({ t: 'walk', billId: b.id }); }
  if (s.ministerOffer) go({ t: 'minister', yes: true });
  if (s.me.role === 'president' && style === 'random') { for (const f of [...s.files]) { const o = dice() < .5; for (const how of o ? ['return', 'question'] as const : ['assent', 'agree'] as const) if (go({ t: 'file', id: f.id, how }).ok) break; } } else if (s.me.role === 'president') { for (const f of [...s.files]) { const c = ['scholars', 'counsel', 'ask'].find(h => go({ t: 'filecheck', id: f.id, how: h }).ok && f.checked.some(x => !x.includes('|none|'))); void c; const known = f.checked.find(x => !x.includes('|none|')); if (!known && !f.sentBack && s.turn - f.turn < 2) continue; const flawed = known?.includes('|flaw|') && !f.sentBack; for (const how of flawed ? ['return', 'question'] as const : ['assent', 'agree'] as const) if (go({ t: 'file', id: f.id, how }).ok) break; } }
  if (!s.campaign) { const want = [...OFFICES].filter(o => o !== 'president' || ROLE_RANK.indexOf(s.me.peak) >= 8).map(o => officeCheck(s, o)).filter(c => c.ok && (ROLE_RANK.indexOf(c.office) >= ROLE_RANK.indexOf(s.me.role === 'opposition' ? 'ward' : s.me.role))); const best = want.sort((a, b) => ROLE_RANK.indexOf(b.office) - ROLE_RANK.indexOf(a.office)).find(c => c.office === s.me.role || trust(s) > 51 || s.me.role === 'opposition'); if (best) { if (!go({ t: 'contest', office: best.office }).ok) go({ t: 'contest', office: best.office, partyId: 'ind' }); } }
  if (s.campaign) { if (s.campaign.office === 'president') for (const p of s.parties) go({ t: 'campaign', how: 'court:' + p.id }); else { if (style === 'corrupt') go({ t: 'campaign', how: 'cash' }); for (const a of [...CAMPAIGN].sort((x, y) => y.gain / y.days - x.gain / x.days)) if (!a.dark && s.days > 4) go({ t: 'campaign', how: a.id }); } }
  const b = s.budgets[s.me.tier];
  if (canBudget(s) && s.me.role !== 'minister') { const cash = b.cash / b.revenue; const alloc = { ...b.alloc }; const low = [...SERVICES].sort((x, y) => s.areas[s.me.tier].services[x] - s.areas[s.me.tier].services[y]); alloc[low[0]!] += 3; alloc[low[1]!] += 2; alloc[low[8]!] = Math.max(3, alloc[low[8]!] - 5); if (cash < .02 || cash > .12 || s.turn % 5 === 0) go({ t: 'budget', tax: cash < 0 ? Math.min(1.12, b.tax + .05) : b.tax, outlay: cash < .02 ? b.outlay - .035 : cash > .1 ? b.outlay + .02 : b.outlay, alloc }); if (canBorrow(s) && cash < .01 && debtRatio(s, s.me.tier) < 3) go({ t: 'auction', amount: b.revenue * .06, years: 10, cut: fairYield(s, 10) + .2 }); }
  const probs = s.problems.filter(p => p.status === 'open' && p.tier === s.me.tier && p.solvedTurn === undefined).sort((x, y) => y.clues.length - x.clues.length);
  const p = probs[0]; if (p && s.days >= 3) { for (const m of ['site', 'papers', 'voice'] as const) { const c = causeScores(p); if (c[0]!.w >= 2.5 && c[0]!.w > c[1]!.w + 1) break; if (s.days >= 3) go({ t: 'investigate', id: p.id, method: m, onSite: true }); } }
  if (s.house && p && s.days >= 4 && !s.bills.some(x => x.status === 'tabled')) {
    const c = causeScores(p)[0]!, def = problemById(p.def), cause = style === 'random' ? def.causes[Math.floor(dice() * 3)]! : def.causes.find(x => x.id === c.id)!;
    const opts = cause.fix.map(clauseById).filter(x => x.tiers.includes(s.me.tier) && (s.me.role !== 'minister' || true)).sort((x, y) => (x.cap + x.year * 2 + x.legal * .05) - (y.cap + y.year * 2 + y.legal * .05)); const cl: BillClause[] = opts.slice(0, 1).map(x => ({ id: x.id, level: 2 })); if (style === 'random' && dice() < .5) cl.push({ id: CLAUSES.filter(x => x.tiers.includes(s.me.tier) && x.id !== cl[0]?.id)[Math.floor(dice() * 20)]!.id, level: 1 });
    const cash = b.cash / b.revenue, fund: Funding = !isExec(s) ? 'account' : cash > .04 ? 'account' : !legalFunding(s, 'borrow') ? 'borrow' : 'reallocate'; if (cl.length) go({ t: 'table', problemId: p.id, title: '', clauses: cl, funding: fund, safeguards: style === 'corrupt' ? [] : ['hearing'] });
  }
  for (const bill of s.bills.filter(x => x.status === 'tabled' || x.status === 'ordinance')) {
    for (let i = 0; i < 6 && s.days > 1 && s.house; i++) { const w = whipCount(s, bill); if (w.yes > w.need + s.house.seats * .06) break; const t = s.house.blocs.map(k => ({ k, r: readBloc(s, s.house!, k, bill) })).filter(x => x.r.p < .7 && x.r.p > .12).sort((x, y) => (y.k.seats * (.5 - Math.abs(y.r.p - .45))) - (x.k.seats * (.5 - Math.abs(x.r.p - .45))))[0]; if (!t) break; const hows = style === 'corrupt' ? ['bribe', 'argue', 'concede'] as const : ['argue', 'favour', 'concede'] as const; let did = false; for (const how of hows) if (go({ t: 'lobby', billId: bill.id, blocId: t.k.id, how }).ok) { did = true; break; } if (!did) break; }
    if (s.days >= 1 && s.house) { const w = whipCount(s, bill); if (style === 'random' || w.yes >= w.need - 1 || s.turn - bill.turn >= 2) go({ t: 'vote', billId: bill.id }); }
  }
  for (const c of s.citizens.slice(0, 20)) if (s.used.filter(x => x === 'talk').length < 4) go({ t: 'talk', id: c.id, topic: s.campaign && c.feel > 8 ? 'vote' : 'listen' });
  if (s.smear) go({ t: 'power', id: 'rebut' });
  for (const x of s.cases) if (x.status === 'open') go({ t: 'court', id: x.id, how: 'counsel' });
  for (const pw of powersFor(s)) if (s.days >= pw.days && !powerBlock(s, pw) && !['horse', 'dissolve', 'dues', 'resign', 'reshuffle'].includes(pw.id) && dice() < .6) go({ t: 'power', id: pw.id, arg: pw.pick === 'service' ? 'water' : pw.pick === 'problem' ? s.problems.find(q => q.status === 'open')?.id : undefined });
  if (s.turn % 6 === 1 && style !== 'random') go({ t: 'promise', kind: 'bill', ambition: 1 });
  go({ t: 'end' }); if (s.phase === ('formation' as string)) form(s, style, go);
}
function form(s: GameState, style: Style, go: (a: Action) => { ok: boolean }): void {
  for (let i = 0; i < 6 && s.formation && formationSeats(s) < s.formation.need; i++) { const f = s.formation, c = Object.keys(f.asks).filter(x => !f.partners.includes(x) && !f.refused.includes(x) && pride(s, x) > 0).sort((a, b) => f.seats[b]! - f.seats[a]!)[0]; if (!c) break; const dirty = f.asks[c]!.price === 'cash' && style === 'honest'; if (!go({ t: 'partner', partyId: c, how: dirty ? 'counter' : 'accept' }).ok) if (!go({ t: 'partner', partyId: c, how: 'counter' }).ok) break; }
  go({ t: 'claim' });
}
export function dice(seed: number) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
