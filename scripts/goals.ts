/** Where a careful player ends up in each ranked challenge: the spread of every number a goal looks at. Usage: vite-node scripts/goals.ts 32 [id] */
import { newGame } from '../src/sim/init';
import { playQuarter, dice } from './bot';
import { CHALLENGES } from '../src/sim/content/story';
import { goalValue } from '../src/sim/legacy';
const N = Number(process.argv[2] ?? 32), ONLY = process.argv[3];
for (const c of CHALLENGES) {
  if (ONLY && c.id !== ONLY) continue; const tests = [...c.goal.map(g => g.test), ...['passed', 'solved', 'trust', 'integrity', 'saved', 'avg', 'leak', 'constitution'].filter(k => !c.goal.some(g => g.test.startsWith(k)))], got = tests.map(() => [] as number[]);
  for (let i = 0; i < N; i++) { const s = newGame({ name: 'Bot', g: 'm', look: 1, stateId: 'TN', background: 'teacher', partyId: 'bridge', seed: 1, hard: 1, mode: 'challenge', challengeId: c.id }), d = dice(i * 31 + 7); for (let q = 0; q < 20 && s.phase !== 'over'; q++) playQuarter(s, 'honest', d); tests.forEach((t, k) => got[k]!.push(goalValue(s, t))); }
  console.log(c.id + '\n' + tests.map((t, k) => { const v = got[k]!.sort((a, b) => a - b), at = (p: number) => v[Math.min(N - 1, Math.floor(p * N))]!.toFixed(Math.abs(v[N - 1]!) < 3 ? 3 : 1); return `   ${t.padEnd(18)} lowest ${at(0)}  20% ${at(.2)}  40% ${at(.4)}  half ${at(.5)}  60% ${at(.6)}  80% ${at(.8)}  highest ${at(1)}`; }).join('\n'));
}
