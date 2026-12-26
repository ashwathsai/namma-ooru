import { describe, expect, it } from 'vitest';
import { bar, pitch, SCORES, type Mood } from '../../src/services/music';
describe('the score', () => {
  for (const m of Object.keys(SCORES) as Mood[]) it(`${m}: phrases fill their bars and stay in tune`, () => {
    const S = SCORES[m]; expect(S.drums.length).toBe(8); for (const l of S.lines) expect(l.reduce((n, [, b]) => n + b, 0)).toBe(8); for (const i of S.order) expect(i).toBeLessThan(S.lines.length);
    const steps = new Set(S.scale); for (let n = 0; n < S.order.length * 2; n++) for (const x of bar(m, n)) { const semi = Math.round(12 * Math.log2(x.f / 146.83)); expect(steps.has(((semi % 12) + 12) % 12)).toBe(true); expect(x.f).toBeGreaterThan(180); expect(x.f).toBeLessThan(1000); }
  });
  it('an octave up doubles the note', () => expect(pitch('day', 5) / pitch('day', 0)).toBeCloseTo(2));
});
