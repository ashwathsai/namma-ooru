import { newGame } from '../src/sim/init';
import { playQuarter, dice, type Style } from './bot';
import { STATES } from '../src/sim/content/states';
for (const style of ['honest', 'random', 'corrupt'] as Style[]) { const w: Record<string, [number, number, number]> = {}; let form = [0, 0], noconf = 0;
  for (let i = 0; i < 40; i++) { const s = newGame({ name: 'B', g: 'f', look: 1, stateId: STATES[i % 28]!.id, background: 'teacher', partyId: ['lamp', 'bridge', 'banyan', 'anvil', 'kite'][i % 5]!, seed: 1000 + i * 7919, hard: 1, mode: 'career' }), d = dice(i + 5); let last = -1;
    for (let q = 0; q < 170 && s.phase !== 'over'; q++) { const was = s.me.role; playQuarter(s, style, d); const e = s.lastElection; if (e && e.turn !== last) { last = e.turn; const k = (w[e.office] ??= [0, 0, 0]); k[0]++; if (e.won) k[1]++; k[2] += e.you; if (e.won && ['cm', 'pm', 'mayor'].includes(e.office)) { form[0]!++; if (s.me.role === e.office) form[1]!++; } } else if (['cm', 'pm', 'mayor'].includes(was) && s.me.role === 'opposition') noconf++; } }
  console.log(style, Object.entries(w).map(([k, [n, x, y]]) => `${k} ${x}/${n} (${(y / n * 100).toFixed(0)}%)`).join('  '), 'formations', form.join('->'), 'fell mid-term', noconf); }
