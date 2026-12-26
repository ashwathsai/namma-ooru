import type { ActResult, Fx, GameState } from './types';
import { addGrp, addStat, applyFx, childMark, clamp, news, remember } from './core';
import { chance, int, pick, range } from './rng';
import { CRISES, crisisById, type CrisisDef, type CrisisOption } from './content/crises';
import { stateById } from './content/states';
import { isExec, pushShock } from './economy';
import { CHILD_EVENTS } from './content/story';

export function startCrisis(s: GameState, id: string): void {
  const d = crisisById(id), tier = s.me.tier, a = s.areas[tier], guard = d.shield ? 1 - a[d.shield] / 130 : 1;
  s.crisis = { def: id, turn: s.turn, member: !isExec(s), lateNote: d.late ?? '' };
  applyFx(s, d.hit, guard < .8 ? `${d.title} (your preparation softened it)` : d.title, tier, guard);
  for (const x of d.shock ?? []) pushShock(s, d.title, x.key, x.add * guard * (x.key === 'bank' || x.key === 'inflation' || tier === 'union' ? 1 : .8), x.q);
  if (d.scene === 'flood') s.weather = 'flood'; else if (d.scene === 'storm') s.weather = 'storm'; else if (d.scene === 'heat') s.weather = 'heat'; if (d.scene === 'protest') s.protest = Math.max(s.protest, 70);
  news(s, d.title, d.text.split('. ')[0]! + '.', -.5);
}
export function maybeCrisis(s: GameState): void {
  if (s.me.role === 'president' || s.crisis) return; const tier = s.me.tier, b = s.budgets[tier];
  if (isExec(s) && s.me.role !== 'minister' && b.cash < -.05 * b.revenue && !recent(s, 'overdraft', 3)) { startCrisis(s, 'overdraft'); return; }
  const last = s.crisisLog[s.crisisLog.length - 1]; if (last && s.turn - last.turn < 2) return;
  if (!chance(s, .5 + (s.hard - 1) * .13)) return;
  const st = stateById(s.me.stateId), season = s.turn % 4;
  const w = CRISES.filter(c => c.w > 0 && c.tiers.includes(tier) && !recent(s, c.id, 9)).map(c => ({ c, w: c.w * (c.tag === 'flood' ? (st.flood * .5 + .2) * (season >= 2 ? 1.8 : .15) : c.tag === 'drought' ? (st.drought * .5 + .2) * (season === 1 || season === 0 ? 1.4 : .5) : c.tag === 'cyclone' ? st.cyclone * .55 * (season === 3 || season === 1 ? 1.4 : .1) : c.tag === 'heat' ? (season === 1 ? 2.2 : 0) : c.id === 'bankrun' ? .5 + s.econ.bank / 40 : c.id === 'rupee' ? .4 + Math.max(0, s.econ.usd - 90) / 14 : 1) }));
  let r = range(s, 0, w.reduce((t, x) => t + x.w, 0)); for (const x of w) { r -= x.w; if (r <= 0) { startCrisis(s, x.c.id); return; } }
}
const recent = (s: GameState, id: string, n: number) => s.crisisLog.some(c => c.def === id && s.turn - c.turn < n);
export interface ShownOption { label: string; text: string; days: number; cash: number; risk: number }
/** The choices on screen. Members cannot spend public money, so they push the government instead. */
export function crisisOptions(s: GameState): ShownOption[] {
  const c = s.crisis; if (!c) return []; const d = crisisById(c.def);
  const base = d.options.map((o): ShownOption => ({ label: c.member ? `Push the government: ${o.label.charAt(0).toLowerCase()}${o.label.slice(1)}` : o.label, text: o.text, days: c.member ? 1 : o.days, cash: o.fx.cash ?? 0, risk: o.risk?.p ?? 0 }));
  return c.member ? [...base, { label: 'Go there yourself', text: 'Carry things, listen, be shouted at. The government decides without you.', days: 4, cash: 0, risk: 0 }, { label: 'Attack the government over it', text: 'Good for your party. The work waits while everyone argues.', days: 1, cash: 0, risk: 0 }] : base;
}
export function answerCrisis(s: GameState, i: number): ActResult {
  const c = s.crisis; if (!c) return { ok: false, msg: 'There is no crisis to answer.' }; const shown = crisisOptions(s)[i], d = crisisById(c.def); if (!shown) return { ok: false, msg: 'That is not one of the choices.' };
  const short = Math.max(0, shown.days - s.days); s.days = Math.max(0, s.days - shown.days); if (short) addGrp(s, s.me.tier, 'all', -.8 * short, 'You reacted late because your days were already spent');
  let line: string;
  if (!c.member) { line = play(s, d, d.options[i]!, 1, 1); }
  else if (i < d.options.length) { const heard = s.influence >= 4 || chance(s, .4); addStat(s, 'influence', -4, 'You pushed the government during a crisis'); const o = heard ? d.options[i]! : pick(s, d.options); line = (heard ? 'The government did what you pushed for. ' : `The government ignored you and chose: ${o.label.toLowerCase()}. `) + play(s, d, o, 1, .45); }
  else if (i === d.options.length) { const o = pick(s, d.options); line = `You went. The government chose: ${o.label.toLowerCase()}. ` + play(s, d, o, 1, .25); addGrp(s, s.me.tier, 'all', 3.4, 'You stood with people during the crisis'); addStat(s, 'influence', -2, 'You were away from the house'); if (s.child && !s.child.rival) childMark(s, 'You came when the trouble came.', 7); }
  else { const o = pick(s, d.options); line = `Your speech was on every channel. The government chose: ${o.label.toLowerCase()}. ` + play(s, d, o, 1.1, .3); addStat(s, 'standing', 5, 'You attacked the government during the crisis'); addStat(s, 'integrity', -3, 'You made speeches while people needed help'); applyFx(s, { mood: -5, grp: { youth: 2, elders: -2 } }, 'You attacked the government during the crisis'); }
  s.stats.crises++; s.crisisLog.push({ def: c.def, turn: s.turn, choice: shown.label }); if (s.crisisLog.length > 60) s.crisisLog.shift(); s.crisis = null;
  if (s.protest > 0) s.protest = Math.max(0, s.protest - 45); return { ok: true, msg: line };
}
function play(s: GameState, d: CrisisDef, o: CrisisOption, k: number, credit: number): string {
  const fx: Fx = { ...o.fx, grp: o.fx.grp && Object.fromEntries(Object.entries(o.fx.grp).map(([a, v]) => [a, v * credit])) as Fx['grp'], integrity: o.fx.integrity && o.fx.integrity * credit, standing: o.fx.standing && o.fx.standing * credit, influence: o.fx.influence && o.fx.influence * credit };
  applyFx(s, fx, o.why, s.me.tier, k); if (o.later) s.delayed.push({ due: s.turn + o.later.in, tier: s.me.tier, fx: o.later.fx, why: o.later.why });
  const hit = s.citizens.filter(c => !c.child && (o.fx.grp?.[c.group] ?? 0) !== 0).slice(0, 3); for (const c of hit) remember(s, c.id, `${o.why}.`, (o.fx.grp?.[c.group] ?? 0) * 1.4 * credit);
  if (o.risk && chance(s, o.risk.p)) { applyFx(s, { ...o.risk.fx, grp: o.risk.fx.grp && Object.fromEntries(Object.entries(o.risk.fx.grp).map(([a, v]) => [a, v * Math.max(.4, credit)])) as Fx['grp'] }, o.risk.why); news(s, o.risk.why, `It followed this decision: ${o.label.toLowerCase()}.`, -.7); return `${o.why}. Then it went wrong: ${o.risk.why.charAt(0).toLowerCase()}${o.risk.why.slice(1)}.`; }
  news(s, o.why, d.title, 0); return `${o.why}.`;
}
export function ignoreCrisis(s: GameState): void { const c = s.crisis; if (!c) return; const d = crisisById(c.def); applyFx(s, d.ignored, `Nobody decided anything when it happened: ${d.title}`, s.me.tier, c.member ? .6 : 1); news(s, 'Three months. No decision.', d.title, -.9); s.crisisLog.push({ def: c.def, turn: s.turn, choice: 'No decision' }); s.crisis = null; }

/* ---------- The child ---------- */
export function maybeChildEvent(s: GameState): void {
  const k = s.child; if (!k || k.rival || s.childEvent) return; const e = CHILD_EVENTS.find(x => !k.events.includes(x.id) && s.turn >= x.from); if (e && chance(s, .75)) s.childEvent = e.id;
}
export function answerChild(s: GameState, i: number): ActResult {
  const k = s.child, e = CHILD_EVENTS.find(x => x.id === s.childEvent), o = e?.options[i]; if (!k || !e || !o) return { ok: false, msg: 'Nobody is waiting for an answer.' };
  s.days = Math.max(0, s.days - o.days); k.events.push(e.id); s.childEvent = null; applyFx(s, o.fx, `${k.name}: ${o.label.toLowerCase()}`); k.stance = clamp(k.stance + o.stance, -100, 100); k.log.push({ turn: s.turn, text: o.memory, delta: o.stance }); remember(s, k.citizenId, o.memory, o.stance * .5);
  return { ok: true, msg: `${k.name} looks at you for a moment, and remembers.` };
}
export const crisisSeasonText = (s: GameState) => int(s, 0, 1);
