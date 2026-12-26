/** How close the rupee and the banks are to breaking, and why. Every point comes from the economy or from a decision, so a money crisis is never bad luck. */
import type { GameState } from './types';
import { clamp, news } from './core';
import { chance } from './rng';
import { debtRatio } from './economy';
import { tradeScore } from './abroad';

export type StrainKind = 'rupee' | 'bank';
export interface Part { label: string; pts: number }
export interface Strain { level: number; parts: Part[] }
/** Dollars the country spends on imports in a month, in billions. Oil and growth raise it. */
export const importBill = (s: GameState): number => Math.max(40, 62 + (s.econ.oil - 72) * .3 + (s.econ.growth - 6.5) * 1.3);
/** How many months of imports the dollar reserves can pay for. */
export const cover = (s: GameState): number => s.econ.reserves / importBill(s);
/** How far the rupee fell in a year, in per cent. */
export const rupeeFall = (s: GameState): number => { const h = s.econ.hist, was = h[Math.max(0, h.length - 5)]?.usd ?? s.econ.usd; return (s.econ.usd - was) / was * 100; };
const sum = (parts: Part[]): Strain => { const p = parts.map(x => ({ ...x, pts: Math.min(38, x.pts) })).filter(x => x.pts >= .5).sort((a, b) => b.pts - a.pts); return { level: clamp(p.reduce((t, x) => t + x.pts, 0)), parts: p }; };
export function rupeeStrain(s: GameState): Strain {
  const e = s.econ; return sum([
    { label: 'Few dollars left to pay for imports', pts: Math.max(0, 10.5 - cover(s)) * 11 }, { label: 'The rupee has been falling for a year', pts: Math.max(0, rupeeFall(s) - 2.5) * 3.6 }, { label: 'Prices rise faster than in other countries', pts: Math.max(0, e.inflation - 5) * 7 },
    { label: 'Oil is expensive', pts: Math.max(0, e.oil - 80) * .65 }, { label: 'The Union borrows too much', pts: Math.max(0, debtRatio(s, 'union') - 2.5) * 9 + Math.max(0, -s.budgets.union.cash / s.budgets.union.revenue) * 120 }, { label: 'Growth is too weak to bring in foreign money', pts: Math.max(0, 5.2 - e.growth) * 4 }, { label: 'Foreign funds do not trust the banks', pts: Math.max(0, e.bank - 45) * .4 },
    { label: 'Other countries buy less from us', pts: Math.max(0, -tradeScore(s) - .05) * 30 }, { label: 'Trouble on the border frightens investors', pts: (s.abroad.border?.heat ?? 0) * .14 },
  ]);
}
export function bankStrain(s: GameState): Strain {
  const e = s.econ; return sum([
    { label: 'Old loans that nobody is paying back', pts: Math.max(0, e.bank - 12) * 1.2 }, { label: 'High interest rates: borrowers fall behind', pts: Math.max(0, e.repo - 6.5) * 8 }, { label: 'Weak growth: shops and factories cannot repay', pts: Math.max(0, 5.2 - e.growth) * 5 }, { label: 'Companies owe dollars, and dollars cost more', pts: Math.max(0, rupeeFall(s) - 5) * 1.6 },
    { label: 'Farm loans were cancelled, and new ones are not repaid', pts: s.log.filter(l => l.what === 'Bank stress' && l.delta > 1 && /[Ll]oan/.test(l.why) && s.turn - l.turn < 9).length * 6 },
  ]);
}
export const strainOf = (s: GameState, k: StrainKind): Strain => k === 'rupee' ? rupeeStrain(s) : bankStrain(s);
/** Below this it cannot break. */
export const SAFE: Record<StrainKind, number> = { rupee: 45, bank: 38 };
/** The chance that it breaks in the next quarter. */
export const breakChance = (k: StrainKind, level: number): number => clamp((level - SAFE[k]) * .016, 0, .8);
/** Which money crisis breaks out now, if any. A city or a state feels only the banks. */
export function moneyCrisis(s: GameState, lately: (id: string, n: number) => boolean): string {
  const t = s.me.tier, bank = bankStrain(s).level, rupee = rupeeStrain(s).level;
  if (t === 'union' && !lately('rupee', 6) && !lately('lastdollars', 8) && chance(s, breakChance('rupee', rupee))) return cover(s) < 6 || rupee > 80 ? 'lastdollars' : 'rupee';
  if (t !== 'village' && !lately('bankrun', 6) && !lately('threebanks', 8) && chance(s, breakChance('bank', bank) * (t === 'union' ? 1 : .7))) return bank > 78 && t === 'union' ? 'threebanks' : 'bankrun'; return '';
}
/** Early warnings in the papers, once for each step up. */
export function warn(s: GameState): void {
  const was = s.econ.strain ?? { rupee: 0, bank: 0 }, now = { rupee: Math.round(rupeeStrain(s).level), bank: Math.round(bankStrain(s).level) }; s.econ.strain = now; if (s.me.tier === 'village') return;
  for (const k of ['rupee', 'bank'] as const) for (const at of [70, SAFE[k]]) if (was[k] < at && now[k] >= at) { const top = strainOf(s, k).parts[0]; news(s, k === 'rupee' ? at === 70 ? 'The rupee is close to breaking' : 'The rupee is under strain' : at === 70 ? 'Banks are close to breaking' : 'Banks are under strain', top ? `${top.label}.` : 'Nobody will say why.', -.5); break; }
}
