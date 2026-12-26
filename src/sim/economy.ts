import { SERVICES, SERVICE_NAME, GROUPS, type ActResult, type AuctionBid, type BudgetLine, type EconKey, type GameState, type Service, type Tier } from './types';
import { addGrp, addStat, applyFx, avgService, clamp, LIKES, money, newId, news, note, r1, weightOf } from './core';
import { chance, gauss, range } from './rng';
import { BIDDERS, ROLES } from './content/story';
import { powersOf, roleName } from './content/local';

/* ---------- National economy ---------- */
export const ECON_START = { growth: 7.2, inflation: 5.3, repo: 6, oil: 72, usd: 92, reserves: 690, bank: 24, yield: 6.9 };
export function pushShock(s: GameState, label: string, key: EconKey, add: number, q: number): void { s.econ.shocks.push({ label, key, add, left: q }); if (key !== 'reserves') { if (key === 'bank') s.econ.bank = clamp(s.econ.bank + add * .6); else s.econ[key] += add * .55; note(s, key === 'oil' ? 'Oil price' : key === 'usd' ? 'Rupees per dollar' : key === 'inflation' ? 'Inflation' : 'Bank stress', add * .55, label); } }
export function debtOf(s: GameState, tier: Tier) { return s.bonds.filter(b => b.tier === tier).reduce((t, b) => t + b.amount, 0); }
export const debtRatio = (s: GameState, tier: Tier) => debtOf(s, tier) / s.budgets[tier].revenue;

export function tickEcon(s: GameState): void {
  const e = s.econ, sh = (k: EconKey) => e.shocks.filter(x => x.key === k).reduce((t, x) => t + x.add, 0);
  const u = s.areas.union, was = { ...e };
  if (chance(s, .05)) { const l = 'Foreign funds went home'; pushShock(s, l, 'usd', 2.6, 4); pushShock(s, l, 'reserves', -48, 4); news(s, l, 'Money that came in four years left in four days. It does not hate us. It only counts.', -.3); }
  e.oil = Math.max(28, e.oil + (72 + sh('oil') - e.oil) * .3 + gauss(s, 4));
  const stretch = Math.max(0, debtRatio(s, 'union') - 2.5) * 3 + Math.max(0, -s.budgets.union.cash / s.budgets.union.revenue) * 40;
  e.usd = Math.max(60, e.usd * (1 + (e.inflation - 3.6) * .0011) + (sh('usd')) * .22 + (e.oil - 72) * .012 + stretch * .15 + gauss(s, .7));
  e.reserves = Math.max(120, e.reserves + (700 - e.reserves) * .04 - (e.oil - 72) * .32 + sh('reserves') * .35 + gauss(s, 8));
  const usdMove = (e.usd - was.usd) / was.usd * 100;
  e.inflation = clamp(e.inflation * .72 + .28 * (4.2 + (e.oil - 72) * .045 + usdMove * .5 + sh('inflation') + (e.growth - 6.8) * .3 + stretch * .4 - (e.repo - 6) * .55) + gauss(s, .28), .8, 16);
  const aim = clamp(5.6 + (e.inflation - 4.6) * 1.05 + (e.growth - 6.6) * .22, 3.75, 12);
  const step = Math.round(clamp(aim - e.repo, -.5, .5) / .25) * .25;
  if (Math.abs(step) >= .25) { e.repo = r1(e.repo * 100) / 100 + step; note(s, 'Repo rate', step, step > 0 ? 'The RBI raised rates to fight inflation' : 'The RBI cut rates to support growth'); }
  e.bank = clamp(e.bank + (22 + sh('bank') + Math.max(0, e.repo - 6) * 6 + Math.max(0, 5.5 - e.growth) * 5 - e.bank) * .16 + gauss(s, 1.6));
  /* Easy money in good years becomes bad loans in slow years. */
  const loans = e.credit ?? 14, sour = loans * clamp(.045 + Math.max(0, 6.2 - e.growth) * .06 + Math.max(0, e.repo - 6.25) * .05, 0, .35); e.bank = clamp(e.bank + sour); e.credit = clamp(loans - sour + Math.max(0, e.growth - 5.8) * 1.5 + Math.max(0, 6.25 - e.repo) * 1.6 + .5, 0, 90);
  e.growth = clamp(e.growth * .72 + .28 * (6.9 - (e.repo - 6) * .5 - (e.oil - 72) * .022 - Math.max(0, e.bank - 40) * .05 + (avgService(u) - 42) * .04) + gauss(s, .3), -6, 11);
  e.yield = clamp(e.repo + .75 + stretch * .3 + Math.max(0, e.inflation - 6) * .12 + Math.max(0, e.bank - 50) * .02 + gauss(s, .06), 3.5, 18);
  for (const x of e.shocks) x.left--; e.shocks = e.shocks.filter(x => x.left > 0);
  e.hist.push({ turn: s.turn, growth: e.growth, inflation: e.inflation, repo: e.repo, oil: e.oil, usd: e.usd, reserves: e.reserves, bank: e.bank, yield: e.yield });
  e.provisional.push({ turn: s.turn, growth: e.growth + gauss(s, .7), inflation: e.inflation + gauss(s, .45) });
  if (e.hist.length > 44) e.hist.shift(); if (e.provisional.length > 44) e.provisional.shift();
}
/** What the government is told. Growth and prices arrive a quarter late, as an estimate, and are corrected two quarters later. */
export function published(s: GameState): { turn: number; growth: number; inflation: number; revised: boolean; miss: number }[] {
  return s.econ.hist.filter(h => h.turn <= s.turn - 1).map(h => {
    const p = s.econ.provisional.find(x => x.turn === h.turn), revised = h.turn <= s.turn - 3;
    return { turn: h.turn, growth: revised || !p ? h.growth : p.growth, inflation: revised || !p ? h.inflation : p.inflation, revised, miss: p ? h.growth - p.growth : 0 };
  });
}

/* ---------- Budgets ---------- */
export const OWN_TAX: Record<Tier, number> = { village: .3, city: .5, state: .6, union: .85 };
export const isExec = (s: GameState) => ROLES[s.me.role].exec;
export const canBudget = (s: GameState) => s.me.role === 'thalaivar' || s.me.role === 'mayor' || s.me.role === 'cm' || s.me.role === 'pm' || s.me.role === 'minister';
export const canBorrow = (s: GameState) => s.me.role === 'mayor' || s.me.role === 'cm' || s.me.role === 'pm';
export const effRevenue = (s: GameState, t: Tier) => s.budgets[t].revenue * (1 + (s.budgets[t].tax - 1) * OWN_TAX[t]);
export function budgetPlan(s: GameState, t: Tier): BudgetLine[] {
  const b = s.budgets[t], R = b.revenue;
  const interest = s.bonds.filter(x => x.tier === t).reduce((a, x) => a + x.amount * x.rate / 100, 0);
  const rec = b.recurring.reduce((a, x) => a + x.yearly, 0);
  const lines: BudgetLine[] = [{ label: 'Taxes, grants and fees', amount: effRevenue(s, t) / 4 }, { label: 'Salaries and pensions', amount: -b.committed * R / 4 }, { label: 'Department spending', amount: -b.outlay * R / 4 }, { label: 'Interest on debt', amount: -interest / 4 }, { label: 'Running cost of your laws', amount: -rec / 4 }];
  if (b.cash < 0) lines.push({ label: 'Overdraft interest', amount: b.cash * .11 / 4 });
  return lines.filter(l => Math.abs(l.amount) > R * 1e-6);
}
export const overdraftLimit = (s: GameState, t: Tier) => -.05 * s.budgets[t].revenue;

export function tickBudget(s: GameState, t: Tier): void {
  const b = s.budgets[t], e = s.econ, lines = budgetPlan(s, t);
  const mine = t === s.me.tier && isExec(s);
  b.last = lines; b.cash += lines.reduce((a, l) => a + l.amount, 0);
  const rf = 1 + (e.growth * 1.12 + e.inflation * .92) / 400;
  b.committed = clamp(b.committed * (1 + (5.9 + e.inflation) / 400) / rf, .2, .7); b.revenue *= rf;
  for (const x of b.recurring) x.yearly *= 1 + e.inflation / 400;
  b.recurring = b.recurring.filter(x => { if (x.until > s.turn) return true; if (mine) note(s, 'Running costs', x.yearly / 4, `"${x.label}" reached its end date`, 'cr'); return false; });
  for (const d of s.bonds.filter(x => x.tier === t && x.due <= s.turn)) {
    if (mine) { b.cash -= d.amount; note(s, 'Treasury', -d.amount, `Repaid bond: ${d.label}`, 'cr'); s.bonds = s.bonds.filter(x => x !== d); }
    else { d.due = s.turn + 20; d.rate = e.yield + .3; }
  }
  if (!mine) { // someone else signs: they keep it roughly balanced
    if (b.cash < .02 * b.revenue) b.outlay = Math.max(.34, b.outlay - .012); else if (b.cash > .09 * b.revenue) b.outlay = Math.min(.7, b.outlay + .01);
    if (b.cash < -.04 * b.revenue) b.cash = -.02 * b.revenue;
  } else {
    if (b.cash < 0) { b.overdraftQ++; addGrp(s, t, 'workers', -1.2, 'Bills were paid late because the account is overdrawn'); } else b.overdraftQ = 0;
  }
}
export function serviceTarget(s: GameState, t: Tier, k: Service): number {
  const b = s.budgets[t], a = s.areas[t];
  const x = (b.alloc[k] / (100 / 9)) * (b.outlay / .5) * (1 - a.leak) / .75;
  return clamp(100 * (1 - Math.exp(-.56 * x)) + a.reform[k], 4, 97);
}
export function tickServices(s: GameState, t: Tier): void {
  const a = s.areas[t], mine = t === s.me.tier && s.me.role !== 'president';
  if (mine || t === 'union') {
    for (const k of SERVICES) {
      const was = a.services[k], target = serviceTarget(s, t, k);
      a.services[k] = clamp(was + (target - was) * .1 + gauss(s, .5), 3, 98); a.reform[k] *= .972;
      const d = a.services[k] - was;
      if (mine && Math.abs(d) >= 1.1) note(s, SERVICE_NAME[k], d, d > 0 ? 'Regular spending is above what upkeep needs' : a.reform[k] > 5 ? 'New works are wearing down' : 'Regular spending is below what upkeep needs');
    }
  } else {
    const up = t === 'village' || t === 'city' ? s.areas[s.me.tier === 'union' || s.me.tier === 'state' ? s.me.tier : 'state'] : s.areas.union;
    for (const k of SERVICES) a.services[k] = clamp(a.services[k] + (up.services[k] - a.services[k]) * (s.me.tier === t ? 0 : .1) + gauss(s, .4), 3, 98);
  }
  a.floodSafe *= .985; a.heatSafe *= .992; a.buffer *= .97;
}
export function tickApproval(s: GameState, t: Tier): void {
  const a = s.areas[t], role = s.me.role, exec = isExec(s), b = s.budgets[t], w = weightOf(t);
  const avg = avgService(a); a.expect = clamp(a.expect + .3 + (avg + 6 - a.expect) * .07, 20, 95);
  const resp = role === 'opposition' ? -.3 : role === 'president' ? .12 : exec ? .8 : .34;
  let up = 0, down = 0, price = 0, tax = 0;
  for (const g of GROUPS) {
    let gap = 0; for (const k of SERVICES) gap += (LIKES[g][k] ?? 0) * (a.services[k] - a.expect);
    const p = -(s.econ.inflation - 5.2) * (g === 'traders' ? .7 : 1.5) * (role === 'opposition' ? -.5 : t === 'union' ? 1 : t === 'state' ? .6 : .3);
    const x = exec ? -(b.tax - 1) * (g === 'traders' ? 95 : 45) : 0;
    const aim = clamp(47 + gap * resp + p + x + (s.integrity - 55) * .14, 8, 90);
    const d = (aim - a.groups[g]) * .1; a.groups[g] = clamp(a.groups[g] + d, 2, 96);
    if (d > 0) up += d * w[g]; else down += d * w[g]; price += p * .1 * w[g]; tax += x * .1 * w[g];
  }
  const worst = SERVICES.reduce((m, k) => a.services[k] < a.services[m] ? k : m, 'roads' as Service);
  if (up > .15) note(s, 'Trust', up, 'Daily life was better than people expected');
  if (down < -.15) note(s, 'Trust', down, role === 'opposition' ? 'People are busy with their own lives and forget' : `People expect more, most of all from ${SERVICE_NAME[worst].toLowerCase()}`);
  if (price < -.2) note(s, 'Prices', price, 'Part of the fall in trust came from inflation'); if (tax < -.2) note(s, 'Taxes', tax, 'Part of the fall in trust came from higher taxes');
}

export function setBudget(s: GameState, tax: number, outlay: number, alloc: Record<Service, number>): ActResult {
  if (!canBudget(s)) return { ok: false, msg: `A ${roleName(s)} cannot set the budget. ${powersOf(s).limit}` };
  if (s.used.includes('budget')) return { ok: false, msg: 'The budget can be changed once a quarter.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  const b = s.budgets[s.me.tier], total = SERVICES.reduce((t, k) => t + Math.max(0, alloc[k] || 0), 0);
  if (!(total > 0)) return { ok: false, msg: 'Give at least one service some money.' };
  const next = {} as Record<Service, number>;
  for (const k of SERVICES) next[k] = Math.max(0, alloc[k] || 0) / total * 100;
  if (s.me.role === 'minister') { // a minister moves money only inside the portfolio
    const pf = s.me.portfolio, pool = pf.reduce((t, k) => t + b.alloc[k], 0), want = pf.reduce((t, k) => t + next[k], 0) || 1;
    for (const k of SERVICES) b.alloc[k] = pf.includes(k) ? pool * next[k] / want : b.alloc[k];
    s.used.push('budget'); s.days--; return { ok: true, msg: `You re-divided the money of your departments. The Cabinet keeps the total at ${pool.toFixed(0)}% of spending.` };
  }
  const t2 = clamp(tax, .85, 1.25), o2 = clamp(outlay, .3, .72), dt = t2 - b.tax;
  if (Math.abs(dt) > .004) { applyFx(s, { grp: { traders: -dt * 60, workers: -dt * 24, elders: -dt * 14 } }, dt > 0 ? 'You raised taxes' : 'You cut taxes'); if (dt > 0) breakTaxPromise(s); }
  for (const k of SERVICES) if (next[k] < b.alloc[k] - 4) addGrp(s, s.me.tier, 'all', -.5, `You cut ${SERVICE_NAME[k].toLowerCase()}`);
  b.tax = t2; b.outlay = o2; b.alloc = next; s.used.push('budget'); s.days--;
  const plan = budgetPlan(s, s.me.tier).reduce((x, l) => x + l.amount, 0);
  return { ok: true, msg: `Budget signed. At this rate the account ${plan >= 0 ? 'gains' : 'loses'} ${money(Math.abs(plan))} a quarter.` };
}
function breakTaxPromise(s: GameState) { for (const p of s.promises) if (p.kind === 'tax' && p.status === 'open') p.due = Math.min(p.due, s.turn); }

/* ---------- Treasury Desk: a uniform-price bond auction ---------- */
export const LOT = .01;
export function auction(s: GameState, amount: number, years: number, cut: number): ActResult {
  if (!canBorrow(s)) return { ok: false, msg: s.me.tier === 'village' ? 'A panchayat cannot sell bonds. Ask the block office or the state for a grant.' : `A ${roleName(s)} cannot borrow in the public\'s name.` };
  if (s.used.includes('auction')) return { ok: false, msg: 'One auction a quarter. The market needs to digest it.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  const t = s.me.tier, R = s.budgets[t].revenue, ask = clamp(amount, R * .005, R * .3);
  if (![3, 10, 30].includes(years)) return { ok: false, msg: 'Choose 3, 10 or 30 years.' };
  const ratio = debtRatio(s, t), cap = t === 'city' ? 1.4 : t === 'state' ? 3.2 : 4.6;
  if (ratio + ask / R > cap) return { ok: false, msg: t === 'state' ? 'The Centre will not permit borrowing beyond this limit (Article 293).' : 'Lenders and the law will not allow more debt than this.' };
  const fair = fairYield(s, years), appetite = clamp(1.7 - ratio * .22 - Math.max(0, s.econ.bank - 35) * .012 - Math.max(0, ask / R - .08) * 4 + s.integrity * .002, .45, 2.3);
  const bids: AuctionBid[] = BIDDERS.map(who => ({ who, amount: ask * appetite / BIDDERS.length * range(s, .45, 1.6), rate: r1((fair + gauss(s, .22)) * 100) / 100, won: 0 })).sort((a, b) => a.rate - b.rate);
  let left = ask, clear = 0;
  for (const b of bids) { if (b.rate > cut + 1e-9 || left <= 0) continue; b.won = Math.min(left, b.amount); left -= b.won; clear = b.rate; }
  const sold = ask - left, cover = bids.reduce((x, b) => x + b.amount, 0) / ask;
  s.days--; s.used.push('auction'); s.stats.auctions++;
  let text: string;
  if (sold < ask * .02) { addStat(s, 'influence', -2, 'Your bond auction failed'); text = `Nobody accepted ${cut.toFixed(2)}%. The market wanted about ${fair.toFixed(2)}%. You raised nothing, and the traders noticed.`; }
  else {
    s.bonds.push({ id: newId(s, 'b'), tier: t, amount: sold, rate: clear, issued: s.turn, due: s.turn + years * 4, label: `${years}-year bond at ${clear.toFixed(2)}%` });
    s.budgets[t].cash += sold; note(s, 'Treasury', sold, `Sold ${years}-year bonds at ${clear.toFixed(2)}%`, 'cr');
    text = `You raised ${money(sold)} of the ${money(ask)} you wanted, at ${clear.toFixed(2)}%. Bidders offered ${cover.toFixed(1)} times the amount. Interest: ${money(sold * clear / 100)} a year until ${2027 + Math.floor((s.turn + years * 4) / 4)}.`;
    if (left > ask * .02) text += ' Your limit rate was too low for the rest.';
    if (cut > fair + .45) text += ' Your limit was generous, and the last bidder used it.';
  }
  return { ok: true, msg: text, auction: { asked: ask, sold, cut: clear, bids, cover, text } };
}
export function fairYield(s: GameState, years: number): number {
  const t = s.me.tier, ratio = debtRatio(s, t), base = t === 'city' ? 1.05 : t === 'state' ? .45 : 0, norm = t === 'city' ? .4 : t === 'state' ? 2.2 : 2.4;
  return r1((s.econ.yield + base + (years === 3 ? -.35 : years === 30 ? .5 : 0) + Math.max(0, ratio - norm) * (t === 'city' ? 1.1 : .5) + (s.budgets[t].cash < 0 ? .4 : 0) + (50 - s.integrity) * .006) * 100) / 100;
}
export function buyback(s: GameState, id: string): ActResult {
  const b = s.bonds.find(x => x.id === id && x.tier === s.me.tier); if (!b || !canBorrow(s)) return { ok: false, msg: 'That bond is not yours to buy back.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  const now = fairYield(s, 10), price = b.amount * clamp(1 + (b.rate - now) * Math.min(6, (b.due - s.turn) / 4) / 100, .7, 1.4), cash = s.budgets[s.me.tier].cash;
  if (cash < price) return { ok: false, msg: `You need ${money(price)} and have ${money(cash)}.` };
  s.days--; s.budgets[s.me.tier].cash -= price; s.bonds = s.bonds.filter(x => x !== b); note(s, 'Treasury', -price, `Bought back ${b.label}`, 'cr');
  return { ok: true, msg: `Bought back for ${money(price)}. You save ${money(b.amount * b.rate / 100)} a year in interest.` };
}
export function firstBonds(s: GameState): void {
  const add = (tier: Tier, ratio: number, n: number, rate: number) => { for (let i = 0; i < n; i++) { const r = r1((rate + range(s, -.5, .6)) * 100) / 100, due = 5 + Math.floor((i + chance01(s)) * 60 / n); s.bonds.push({ id: newId(s, 'b'), tier, amount: s.budgets[tier].revenue * ratio / n, rate: r, issued: -8 - i * 3, due, label: `Old ${Math.ceil((due + 8) / 4)}-year bond at ${r.toFixed(2)}%` }); } };
  add('city', .34, 4, 7.9); add('state', 2, 9, 7.3); add('union', 2.3, 10, 6.8);
}
const chance01 = (s: GameState) => (chance(s, .5) ? .7 : .2);
