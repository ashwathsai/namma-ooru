import { SERVICE_NAME, SERVICES, type Bill, type Citizen, type GameState } from './types';
import { ageAt, avgService, dateOf, money, trust } from './core';
import { branch, totals } from './cause';
import { officeName, roleName } from './content/local';
import { ROLES } from './content/story';
import { goalMet } from './legacy';
import { challengeDef } from './init';

/** The story of a term, told only from what really happened in the game. The newspaper and the film both read from here. */
export interface Deed { bill: Bill; moves: { what: string; by: number }[]; size: number; good: boolean }
export interface Story {
  who: string; office: string; place: string; from: string; to: string; quarters: number; over: boolean;
  lead: { head: string; body: string[] }; items: { head: string; body: string }[]; voices: { who: string; job: string; text: string; warm: boolean }[]; facts: { label: string; value: string }[]; deeds: Deed[]; mood: 'good' | 'mixed' | 'bad'; last: string;
}
const MOVED = new Set<string>([...SERVICES.map(k => SERVICE_NAME[k]), 'Trust', 'Flood protection']);
/** What each law moved, with everything that grew out of it, largest first. */
export function deeds(s: GameState): Deed[] {
  return s.bills.filter(b => (b.status === 'passed' || b.status === 'struck') && b.c).map(bill => {
    const sum: Record<string, number> = {}, seen = new Set<number>(); for (const id of [bill.c!, ...(bill.via ?? [])]) { const b = branch(s, id, 6, seen); if (b) totals(b, sum); }
    const moves = Object.entries(sum).filter(([k, v]) => MOVED.has(k) && Math.abs(v) >= .8).map(([what, by]) => ({ what, by })).sort((x, y) => Math.abs(y.by) - Math.abs(x.by)).slice(0, 3); return { bill, moves, size: moves.reduce((t, m) => t + Math.abs(m.by), 0), good: moves.reduce((t, m) => t + m.by, 0) >= 0 };
  }).sort((x, y) => y.size - x.size || y.bill.turn - x.bill.turn);
}
const move = ({ what, by }: { what: string; by: number }): string => { const n = Math.max(1, Math.round(Math.abs(by))); return n === 1 ? by > 0 ? `${what} rose by 1 point.` : `${what} fell by 1 point.` : by > 0 ? `${what} rose by ${n} points.` : `${what} fell by ${n} points.`; };
export const said = (d: Deed): string => d.moves.map(move).join(' ');
function voice(s: GameState, c: Citizen): Story['voices'][0] | null { const m = [...c.memories].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0]; return m ? { who: c.name, job: c.job, text: m.text.replace(/\.$/, ''), warm: c.feel >= 0 } : null; }
export function termStory(s: GameState): Story {
  const T = s.me.tier, name = s.me.name, place = s.areas[T].name, tr = Math.round(trust(s)), list = deeds(s), top = list[0], big = top?.moves.find(m => m.what !== 'Trust'), first = s.me.offices[0]!, gain = avgService(s.areas[T]) - s.start[T], won = s.lastElection, def = challengeDef(s);
  const mood: Story['mood'] = tr >= 56 && gain >= 2 ? 'good' : tr < 40 || gain < -3 ? 'bad' : 'mixed', body: string[] = []; let head: string;
  if (s.legacy) { head = s.legacy.title; body.push(s.legacy.text); } else if (won && s.turn - won.turn <= 1) head = won.won ? `${name} wins` : `${name} loses`; else if (big && Math.abs(big.by) >= 2) head = big.by > 0 ? `${big.what} gets better in ${place}` : `${big.what} gets worse in ${place}`; else head = mood === 'good' ? `${place} is a little better than it was` : mood === 'bad' ? `${place} is losing patience` : `${place} is still waiting`;
  if (top && top.moves.length) { body.push(`After "${top.bill.title}": ${top.moves.map(move).join(' ')}`); } else body.push('No law from this office has changed daily life yet.');
  body.push(`${tr} in 100 people trust ${name}.`, Math.abs(gain) < .5 ? `Services in ${place} are where they were at the start.` : gain > 0 ? `Services in ${place} are up ${gain.toFixed(1)} points on average since the start.` : `Services in ${place} are down ${(-gain).toFixed(1)} points on average since the start.`);
  const items: Story['items'] = []; if (won) items.push({ head: won.won ? `Won: ${officeName(s.me.stateId, won.office, s.place)}` : `Lost: ${officeName(s.me.stateId, won.office, s.place)}`, body: won.text });
  for (const d of list.slice(top ? 1 : 0, 3)) if (d.moves.length) items.push({ head: d.bill.title, body: d.moves.map(move).join(' ') }); const used = new Set(items.map(i => i.head));
  if (def) items.push({ head: def.title, body: def.goal.map(g => `${g.text}: ${goalMet(s, g.test) ? 'met' : 'missed'}.`).join(' ') });
  for (const n of [...s.news].filter(n => !/enters the race|clip is going/.test(n.head)).sort((a, b) => Math.abs(b.tone) - Math.abs(a.tone) || b.turn - a.turn)) { if (items.length >= 4) break; if (used.has(n.head)) continue; used.add(n.head); items.push({ head: n.head, body: n.body }); }
  const known = s.citizens.filter(z => z.memories.length && !z.child).sort((a, b) => Math.abs(b.feel) - Math.abs(a.feel)), warm = known.find(z => z.feel > 8), cold = known.find(z => z.feel < -8), kid = s.child ? s.citizens.find(z => z.id === s.child!.citizenId) : undefined;
  const voices = [warm ?? known[0], cold, kid, ...known.slice(0, 6)].filter((z): z is Citizen => !!z).map(z => voice(s, z)).filter((v): v is NonNullable<typeof v> => !!v).filter((v, i, a) => a.findIndex(q => q.who === v.who || q.text === v.text) === i).slice(0, 2);
  const kept = s.promises.filter(p => p.status === 'kept').length, broken = s.promises.filter(p => p.status === 'broken').length;
  const facts = [{ label: 'Trust', value: `${tr}` }, { label: 'Average service', value: `${Math.round(avgService(s.areas[T]))}` }, { label: 'Laws passed', value: `${s.stats.passed}` }, { label: 'Problems solved', value: `${s.stats.solved}` }, { label: 'Promises kept', value: kept + broken ? `${kept} of ${kept + broken}` : '0' }, ROLES[s.me.role].exec || s.me.role === 'opposition' ? { label: 'In the account', value: money(s.budgets[T].cash) } : { label: 'Bribes refused', value: `${s.stats.bribesRefused}` }];
  const rival = s.pols.find(p => p.id === s.study.pol);
  return { who: `${name}, ${ageAt(s)}`, office: roleName(s), place, from: dateOf(first.from).label, to: dateOf(s.turn).label, quarters: s.turn, over: s.phase === 'over', lead: { head, body }, items: items.slice(0, 4), voices, facts, deeds: list, mood, last: rival && s.study.line ? `${rival.name}: "${s.study.line}"` : '' };
}
