import type { GameState, Office, RoleId, Service, Tier } from './types';
import { addStat, ageAt, avgService, clamp, news, trustIn } from './core';
import { GROUPS } from './types';
import { ROLES, OFFICE_TIER, ROLE_RANK } from './content/story';
import { freshHouses } from './house';
import { noSuchOffice, roleName } from './content/local';

/* Local polls: quarter 20n. Assembly: 20n+8. Lok Sabha: 20n+14. President: 20n+4. */
export const POLL_AT: Record<Tier | 'president', number> = { village: 0, city: 0, state: 8, union: 14, president: 4 };
export const pollKey = (o: Office): keyof typeof POLL_AT => o === 'president' ? 'president' : OFFICE_TIER[o];
export function nextPoll(turn: number, key: keyof typeof POLL_AT): number { const m = POLL_AT[key]; let t = Math.floor(turn / 20) * 20 + m; while (t <= turn) t += 20; return t; }
export const memberOffice = (tier: Tier): Office => ({ village: 'ward', city: 'councillor', state: 'mla', union: 'mp' } as const)[tier];

const has = (s: GameState, ...r: RoleId[]) => s.me.offices.some(o => r.includes(o.role));
export interface OfficeCheck { office: Office; ok: boolean; why: string; due: number; by: boolean }
export function officeCheck(s: GameState, o: Office): OfficeCheck {
  const by = s.byElection === o, due = by ? s.turn + 1 : nextPoll(s.turn, pollKey(o)), left = due - s.turn, age = ageAt(s) + left / 4, bad = (why: string): OfficeCheck => ({ office: o, ok: false, why, due, by });
  const none = noSuchOffice(s.me.stateId, o); if (none) return bad(none); if (s.campaign) return bad('You are already in a race'); if (s.challenge) return bad('A ranked run is about the office you hold now'); if (s.me.banned > s.turn) return bad(`Barred by a court for ${s.me.banned - s.turn} more quarters`);
  if (age < ROLES[o].minAge) return bad(`Minimum age ${ROLES[o].minAge}. You are ${ageAt(s)}`);
  if (left > 3) return bad(`Nominations open ${left - 3} quarter${left - 3 === 1 ? '' : 's'} from now`);
  if (o === 'cm' && !(s.standing >= 55 || has(s, 'mayor', 'minister', 'cm', 'pm'))) return bad('Your party will not project you yet: party standing 55, or experience as mayor or minister');
  if (o === 'pm' && !(s.standing >= 65 || has(s, 'cm', 'pm'))) return bad('Needs party standing 65, or experience as Chief Minister');
  if ((o === 'cm' || o === 'pm') && s.me.partyId === 'ind') return bad('An independent has no party to form a government');
  if (o === 'mayor' && s.me.partyId === 'ind' && s.influence < 30) return bad('An independent needs 30 influence to win a council');
  if (o === 'president' && !(ROLE_RANK.indexOf(s.me.peak) >= 6 || s.integrity >= 70)) return bad('Parties look for a former minister, MP or head of government, or integrity of 70');
  return { office: o, ok: true, why: '', due, by };
}
export const OFFICES: Office[] = ['ward', 'thalaivar', 'councillor', 'mayor', 'mla', 'cm', 'mp', 'pm', 'president'];

export function setRole(s: GameState, role: RoleId, tier: Tier, seat: boolean, portfolio: Service[] = [], seats?: Record<string, number>, gov?: string[]): void {
  const old = s.me.offices[s.me.offices.length - 1]; if (old && old.to < 0) old.to = s.turn;
  const from = s.me.tier; if (tier !== from) { // people elsewhere know you a little
    const a = s.areas[tier], src = trustIn(s, from); for (const g of GROUPS) a.groups[g] = clamp(a.groups[g] * .5 + (s.areas[from].groups[g] * .6 + src * .4) * .5, 20, 80);
    a.expect = clamp(avgService(a) + 5, 20, 90); const u = { village: .04, city: 2, state: 40, union: 300 }; const f = Math.sqrt(u[tier] / u[from]) * (u[tier] > u[from] ? 1.6 : 1); s.funds = Math.min(s.funds * f, u[tier] * 6); s.black = s.black * (u[tier] > u[from] ? 1 : 1);
  }
  s.me.role = role; s.me.tier = tier; s.me.seat = seat; s.me.since = s.turn; s.me.portfolio = portfolio; s.me.offices.push({ role, from: s.turn, to: -1 });
  if (role !== 'opposition' && ROLE_RANK.indexOf(role) > ROLE_RANK.indexOf(s.me.peak)) s.me.peak = role;
  for (const b of s.bills) if (b.status === 'tabled') b.status = 'lapsed';
  if (tier !== from) { for (const p of s.problems) if (p.tier !== tier && p.status === 'open') p.status = 'faded'; s.crisis = null; s.offer = null; s.promises.forEach(p => { if (p.status === 'open' && p.tier !== tier) p.due = Math.min(p.due, s.turn + 1); }); }
  s.noConf = 0; s.ministerOffer = null; s.files = []; freshHouses(s, seats, gov);
  s.areas[tier].expect = Math.min(s.areas[tier].expect, avgService(s.areas[tier]) + 9);
}
/** Falling out of office is never the end: you move to the opposition and can fight a by-election. */
export function loseOffice(s: GameState, why: string, seat = false): void {
  if (s.me.role === 'opposition' && !seat) return; const was = roleName(s); setRole(s, 'opposition', s.me.tier, seat); s.campaign = null; s.formation = null; s.phase = 'play';
  addStat(s, 'standing', -4, why); news(s, `${was} is out of office`, why + '.', -.6);
}
export const officeHolder = (s: GameState) => s.me.role !== 'opposition';
