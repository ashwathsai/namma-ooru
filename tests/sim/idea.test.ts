import { describe, expect, it } from 'vitest';
import { IDEAS } from './ideas100';
import { INDIC } from './ideasIndic'; import { LAW_IDEAS } from './lawsIndic'; import { read } from '../../src/sim/idea/read';
import { advise, ideaClause } from '../../src/sim/idea';
import { SERVICES } from '../../src/sim/types';

describe('100 ideas in the player\'s own words', () => {
  it('there are 100 and no two are the same', () => { expect(IDEAS.length).toBe(100); expect(new Set(IDEAS.map(x => x[1])).size).toBe(100); });
  for (const [tier, text, level, want] of IDEAS) it(`${tier}: ${text}`, () => {
    const a = advise(text, tier), got = a.reading.parts.map(p => `${p.act}:${p.topic}`);
    expect(`${a.level} ${want ? got.join(' ') : ''}`.trim()).toBe(`${level} ${want}`.trim());
    if (level === 'unclear' || level === 'refuse') { expect(a.ids).toEqual([]); expect(a.ways.length).toBeGreaterThan(0); return; }
    if (level === 'stop' || level === 'care') expect(a.law!.law.length).toBeGreaterThan(5);
    for (const { id } of a.ids) {
      const c = ideaClause(id)!; expect(c, id).toBeTruthy(); expect(id).toMatch(/^[a-z0-9][\w:.|-]{0,59}$/i);
      for (const v of [c.cap, c.year, c.legal, c.graft, ...c.later.map(l => l.in), ...c.later.flatMap(l => SERVICES.map(s => l.fx.svc?.[s] ?? 0))]) expect(Number.isFinite(v)).toBe(true);
      expect(c.name + c.what + c.catch).not.toMatch(/undefined|NaN|\{/); expect(c.catch.length).toBeGreaterThan(10); expect(c.later.length + (c.now ? 1 : 0)).toBeGreaterThan(0);
    }
  });
});

describe('60 ideas in Tamil and Hindi', () => {
  it('there are 60', () => expect(new Set(INDIC.map(x => x[0])).size).toBe(60));
  for (const [text, fair] of INDIC) it(text, () => { const p = read(text, 'state').parts[0]; expect(fair).toContain(p ? `${p.act}:${p.topic}` : 'nothing'); });
  it('spelling with or without dots under the letters is the same', () => { expect(read('क़र्ज़ माफ़ करो', 'state').parts).toMatchObject([{ act: 'waive', topic: 'loan' }]); expect(read('कर्ज माफ करो', 'state').parts).toMatchObject([{ act: 'waive', topic: 'loan' }]); });
});
describe('the law in Tamil and Hindi', () => {
  for (const [text, want] of LAW_IDEAS) it(`${want}: ${text}`, () => { expect(read(text, 'state').law?.level ?? 'fine').toBe(want); if (want === 'refuse') expect(advise(text, 'state').ids).toEqual([]); });
});
