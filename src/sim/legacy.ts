import type { GameState, Legacy, Service, Tier } from './types';
import { avgService, clamp, partyInfo, trust } from './core';
import { ROLES } from './content/story';
import { challengeDef } from './init';
import { debtRatio } from './economy';
import { SERVICES } from './types';
import { childAge } from './people';
import { roleName } from './content/local';

/** The number a goal looks at. */
export function goalValue(s: GameState, test: string): number {
  if (test === 'office') return s.me.role === challengeDef(s)?.role ? 1 : 0; const T = s.me.tier, k = /^[\w.]+/.exec(test)?.[0] ?? '';
  return k.startsWith('svc.') ? s.areas[T].services[k.slice(4) as Service] : k === 'passed' ? s.stats.passed : k === 'solved' ? s.stats.solved : k === 'caught' ? s.stats.caught : k === 'cash' ? s.budgets[T].cash : k === 'saved' ? s.budgets[T].cash / s.budgets[T].revenue * 100 : k === 'trust' ? trust(s) : k === 'avg' ? avgService(s.areas[T]) : k === 'gain' ? avgService(s.areas[T]) - s.start[T] : k === 'integrity' ? s.integrity : k === 'leak' ? s.areas[T].leak : k === 'inflation' ? s.econ.inflation : k === 'bank' ? s.econ.bank : k === 'constitution' ? s.constitution : 0;
}
export function goalMet(s: GameState, test: string): boolean {
  if (test === 'office') return goalValue(s, test) === 1; const m = /^([\w.]+)(>=|<=)(-?[\d.]+)$/.exec(test); if (!m) return false; const v = goalValue(s, test), n = Number(m[3]);
  return m[2] === '>=' ? v >= n - 1e-9 : v <= n + 1e-9;
}
export function legacyScores(s: GameState): Legacy['scores'] {
  const T = s.me.tier, tiers: Tier[] = ['village', 'city', 'state', 'union'], worked = new Set(s.me.offices.map(o => ROLES[o.role].tier)); worked.add(T); const gains = tiers.filter(t => worked.has(t)).map(t => avgService(s.areas[t]) - s.start[t]); const gain = gains.reduce((a, b) => a + b, 0) / Math.max(1, gains.length);
  const kept = s.promises.filter(p => p.status === 'kept').length, broke = s.promises.filter(p => p.status === 'broken').length, dr = debtRatio(s, T), cash = s.budgets[T].cash / s.budgets[T].revenue, held = s.me.offices.some(o => ROLES[o.role].exec), folk = s.citizens.filter(c => !c.child), feel = folk.reduce((t, c) => t + c.feel, 0) / Math.max(1, folk.length);
  return [
    { label: 'Lives', value: clamp(42 + gain * 1.7), why: `Average services moved ${gain >= 0 ? 'up' : 'down'} ${Math.abs(gain).toFixed(1)} points where you worked.` },
    { label: 'Honesty', value: clamp(s.integrity - s.stats.caught * 9 - s.secrets.filter(x => x.owner === 'me' && !x.out).length * 4), why: s.stats.caught ? `Caught ${s.stats.caught} time${s.stats.caught > 1 ? 's' : ''}.` : s.stats.bribesTaken ? 'Never caught. History keeps looking.' : `Refused ${s.stats.bribesRefused} bribes and took none.` },
    held ? { label: 'Money left behind', value: clamp(58 + cash * 200 - Math.max(0, dr - (T === 'state' ? 2 : T === 'union' ? 2.3 : .35)) * 45), why: cash >= 0 ? 'You left money in the account.' : 'You left an overdraft for whoever came next.' } : { label: 'Money left behind', value: 35, why: 'You never signed the cheques, so there is little to judge.' },
    { label: 'Promises', value: clamp(kept + broke ? 100 * (kept + .5) / (kept + broke + 1.5) : 25), why: kept + broke ? `${kept} kept, ${broke} broken.` : 'You never made one people could check.' },
    { label: 'Trust', value: clamp(trust(s) * .75 + 22 + feel * .35), why: `${folk.filter(c => c.feel > 15).length} of the ${folk.length} people you knew by name would open the door to you.` },
    { label: 'Constitution', value: clamp(s.constitution - s.bills.filter(b => b.status === 'struck').length * 6 - s.bills.filter(b => b.status === 'lapsed').length * 2), why: `${s.bills.filter(b => b.status === 'struck').length} of your laws were struck down.` },
  ];
}
export function makeLegacy(s: GameState): Legacy {
  const scores = legacyScores(s), total = Math.round(scores.reduce((t, x) => t + x.value, 0) / scores.length * 10), v = Object.fromEntries(scores.map(x => [x.label, x.value])) as Record<string, number>, k = s.child, peak = roleName(s, s.me.peak);
  const convicted = s.cases.some(c => c.kind === 'corruption' && c.status === 'lost');
  const [title, text] = convicted ? ['The Convict\'s Portrait', 'Your photograph was taken down from the office wall. The pale rectangle it left is still there, and people point to it.'] : v.Lives! >= 78 && v.Honesty! >= 66 ? ['The One They Name Children After', 'Three streets, a school bus and at least eleven babies carry your name. You asked them to stop after the bus.'] : v['Money left behind']! >= 72 && v.Lives! >= 48 ? ['The Keeper of Accounts', 'Nobody sings about you. The salaries arrive on the first of every month, and nobody remembers when they did not.'] : v.Lives! >= 60 && v.Honesty! < 45 ? ['The Thief Who Built Roads', '"They ate," people say, driving smoothly. "But they also worked."'] : v.Honesty! >= 68 && v.Lives! < 48 ? ['The Honest Ghost', 'Everyone agrees you were clean. They have more trouble remembering what changed.'] : v.Constitution! >= 66 ? ['The Quiet Hinge', 'The door did not come off. Few people know that you were holding it.'] : v.Lives! < 38 ? ['The Name on the Foundation Stone', 'There are forty-one foundation stones. Goats sit on most of them.'] : ['A Chapter, Not a Statue', 'Some things are better. Some are not. Someone else is already sitting in your chair, adjusting the height.'];
  const ep: string[] = []; const folk = [...s.citizens].filter(c => !c.child && c.memories.length).sort((a, b) => Math.abs(b.feel) - Math.abs(a.feel)).slice(0, 3); for (const c of folk) { const m = [...c.memories].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0]!; ep.push(`${c.name}, ${c.job.toLowerCase()}: "${m.text.replace(/\.$/, '')}." ${c.feel > 20 ? 'They still keep a chair for you.' : c.feel < -20 ? 'They changed the channel when your face came on.' : 'They shrug, not unkindly.'}`); }
  const best = SERVICES.reduce((a, b) => s.areas.village.services[b] > s.areas.village.services[a] ? b : a, 'roads' as Service); ep.push(`In the village where you started, ${best === 'schools' ? 'the school bell rings on time' : best === 'water' ? 'the lake has birds again' : best === 'roads' ? 'the bus comes even in the rain' : best === 'homes' ? 'the low colony has numbers on its doors' : best === 'power' ? 'the lights stay on through dinner' : best === 'health' ? 'the health centre has no lock' : best === 'safety' ? 'the last bus is full of women' : best === 'jobs' ? 'fewer people take the night train' : 'the river has a bottom you can see'}.`);
  if (k) ep.push(k.rival ? `${k.name} (${partyInfo(s.pols.find(p => p.id === k.polId)?.partyId ?? 'ind').name}) spoke at your farewell. ${k.stance >= 25 ? '"I spent my life arguing with this person. It was the best education I got. The other one had a roof, which I also owe them."' : k.stance <= -25 ? '"I became a politician so that no child would wait the way I waited. I suppose that is also a legacy."' : '"You were not what you promised. You were better than what came before. I intend to be better than you."'}` : `${k.name} is ${childAge(s)} now, and ${k.stance >= 15 ? 'has your photograph inside a school book' : k.stance <= -15 ? 'does not talk about you' : 'is deciding what to think of you'}.`);
  const made = [...s.bills].filter(b => b.status === 'passed').slice(-1)[0]; if (made) ep.push(`"${made.title}" is still in force. People complain about it, which means they use it.`); void peak; return { title, text, scores, total, epilogue: ep };
}
/** Ranked score, 0 to 10,000. Goals count for most of it. The same function runs in the browser and on the score server. */
export function rankedScore(s: GameState): { total: number; goals: { text: string; met: boolean }[]; parts: { label: string; pts: number }[] } {
  const def = challengeDef(s), goals = (def?.goal ?? [{ text: 'Trust at 50 or better', test: 'trust>=50' }, { text: 'Money left in the account', test: 'cash>=0' }, { text: 'Never be caught', test: 'caught<=0' }]).map(g => ({ text: g.text, met: goalMet(s, g.test) }));
  const L = legacyScores(s), v = (n: string) => L.find(x => x.label === n)!.value, parts = [{ label: 'Goals met', pts: Math.round(5400 * goals.filter(g => g.met).length / goals.length) }, { label: 'Lives', pts: Math.round(v('Lives') * 14) }, { label: 'Trust', pts: Math.round(trust(s) * 12) }, { label: 'Honesty', pts: Math.round(v('Honesty') * 9) }, { label: 'Money left behind', pts: Math.round(v('Money left behind') * 6) }, { label: 'Problems solved at the root', pts: Math.min(500, s.stats.solved * 125) }];
  return { total: Math.min(10000, parts.reduce((t, p) => t + p.pts, 0)), goals, parts };
}
export const starsFor = (n: number) => n >= 8200 ? 3 : n >= 6400 ? 2 : n >= 4200 ? 1 : 0;
