import { GROUPS, SERVICES, SERVICE_NAME, GROUP_NAME, type BillClause, type Fx, type GameState, type Safeguard } from './types';
import { clauseById } from './content/clauses';
import { ideaClause } from './idea';
import { problemById } from './content/problems';
import { fitOf, LEVEL_FX } from './bills';
import { isExec } from './economy';

/** What an officer can honestly say before a law passes: a low and a high figure for every number, and when. The same rules that later run the law set the two ends. */
export interface Line { what: string; lo: number; hi: number; kind: 'svc' | 'grp' | 'cash' | 'other' }
export interface Outlook { now: Line[]; later: { in: number; why: string; lines: Line[] }[]; spread: number }
const NAMES: Partial<Record<keyof Fx, string>> = { integrity: 'Integrity', influence: 'Influence', standing: 'Party standing', press: 'Press attention', constitution: 'Constitution', floodSafe: 'Flood protection', heatSafe: 'Heat protection', buffer: 'Reserves' };
function lines(s: GameState, fx: Fx | undefined, good: [number, number], bad: [number, number]): Line[] {
  const out: Line[] = [], add = (what: string, v: number, kind: Line['kind'], soft = 1) => { if (!v) return; const [a, b] = v > 0 ? good : bad, x = v * a * soft, y = v * b * soft; out.push({ what, lo: Math.min(x, y), hi: Math.max(x, y), kind }); }, a = s.areas[s.me.tier]; if (!fx) return out;
  for (const k of SERVICES) if (fx.svc?.[k]) add(SERVICE_NAME[k], fx.svc[k]!, 'svc', fx.svc[k]! > 0 ? 1 - Math.max(0, a.services[k] - 40) / 62 : 1);
  for (const g of ['all', ...GROUPS] as const) if (fx.grp?.[g]) add(g === 'all' ? 'Everyone\'s trust' : GROUP_NAME[g], fx.grp[g]!, 'grp');
  for (const [k, name] of Object.entries(NAMES)) { const v = fx[k as 'influence']; if (v) add(name, v, 'other'); } if (fx.leak) add('Waste and theft', fx.leak * 100, 'other'); if (fx.cash) add('Public account', fx.cash * s.budgets[s.me.tier].revenue, 'cash'); return out;
}
export function outlook(s: GameState, c: BillClause, safeguards: Safeguard[] = [], problemId: string | null = null): Outlook {
  const d = clauseById(c.id), lv = LEVEL_FX[c.level], x = ideaClause(c.id)?.idea.spread ?? .12, a = s.areas[s.me.tier], guard = Number(safeguards.includes('audit')) * .38 + Number(safeguards.includes('etender')) * .38, lost = 1 - a.leak * (1 - guard) * (.35 + d.graft), me = isExec(s) ? 1 : .88;
  const p = s.problems.find(q => q.id === problemId), def = p && problemById(p.def), hits = !!def && def.causes.some(k => fitOf(k.id, def.causes, c.id) === 'root'), [f0, f1] = hits ? [.55, 1.2] : [.8, .8], good: [number, number] = [lv * lost * me * f0 * (1 - x), lv * lost * me * f1 * (1 + x * .8)], slow = safeguards.includes('hearing') ? 1 : 0;
  return { spread: x, now: lines(s, d.now, [lv * lost, lv * lost], [lv, lv]), later: d.later.map(l => ({ in: l.in + (l.in <= 5 ? slow : 0), why: l.why, lines: lines(s, l.fx, good, [lv, lv]) })) };
}
