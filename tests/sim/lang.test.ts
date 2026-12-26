import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
import { makeBook, missing, tr, untr, use } from '../../src/i18n/index';
import { ideaClause } from '../../src/sim/idea/index'; import { ACTS } from '../../src/sim/idea/acts'; import { TOPICS, WHO } from '../../src/sim/idea/topics';
const book = makeBook({ 'Water': 'தண்ணீர்', 'Roads': 'சாலைகள்', '{} days': '{} நாட்கள்', 'You have {} seats of {}.': '{2} இடங்களில் உங்களிடம் {1} உள்ளன.', 'You won.': 'நீங்கள் வென்றீர்கள்.', '{} lost the vote': '{} வாக்கெடுப்பில் தோற்றார்', 'You exposed {}': '{} பற்றி அம்பலப்படுத்தினீர்கள்', 'You exposed {} for {}': '{2} காரணமாக {1} அம்பலம்', 'You have <b>{}</b> seats': 'உங்களிடம் <b>{}</b> இடங்கள்', 'It has touched {} other thing{}.': 'இது வேறு {1} விஷயங்களைத் தொட்டது.' });
describe('words in another language', () => {
  beforeAll(() => use('ta', book)); afterAll(() => use('en', null));
  it('changes whole sentences, numbers and order', () => { expect(tr('Water')).toBe('தண்ணீர்'); expect(tr('10 days')).toBe('10 நாட்கள்'); expect(tr('You have 90 seats of 1,20,000.')).toBe('1,20,000 இடங்களில் உங்களிடம் 90 உள்ளன.'); });
  it('keeps names, and picks the closest sentence', () => { expect(tr('Kayal lost the vote')).toBe('Kayal வாக்கெடுப்பில் தோற்றார்'); expect(tr('You exposed Maran for Water')).toBe('தண்ணீர் காரணமாக Maran அம்பலம்'); });
  it('handles small letters, lists, plurals and two sentences together', () => { expect(tr('water')).toBe('தண்ணீர்'); expect(tr('Water, Roads')).toBe('தண்ணீர், சாலைகள்'); expect(tr('It has touched 3 other things.')).toBe('இது வேறு 3 விஷயங்களைத் தொட்டது.'); expect(tr('You won. You have 5 seats of 9.')).toBe('நீங்கள் வென்றீர்கள். 9 இடங்களில் உங்களிடம் 5 உள்ளன.'); });
  it('leaves unknown words alone and remembers them', () => { expect(tr('Nobody wrote this yet')).toBe('Nobody wrote this yet'); expect(missing.has('Nobody wrote this yet')).toBe(true); expect(tr('₹12')).toBe('₹12'); });
  it('finds the English behind a tapped suggestion', () => { tr('Roads'); expect(untr('சாலைகள்')).toBe('Roads'); expect(untr('something typed')).toBe('something typed'); });
  it('English is untouched', () => { use('en', null); expect(tr('Water')).toBe('Water'); use('ta', book); });
});
describe('the real word lists', () => {
  const read = (l: string) => JSON.parse(readFileSync(`public/lang/${l}.json`, 'utf8')) as Record<string, string>, ta = read('ta'), hi = read('hi');
  it('every sentence in the lists has both languages', () => { expect(Object.keys(ta).filter(k => !hi[k])).toEqual([]); expect(Object.keys(hi).filter(k => !ta[k])).toEqual([]); });
  it('a changing part is never lost: numbers and names stay in the sentence', () => {
    const count = (k: string) => k.split('{}').length - 1, bad: string[] = [];
    for (const [l, m] of [['ta', ta], ['hi', hi]] as const) for (const [k, v] of Object.entries(m)) { const n = count(k), used = new Set([...v.matchAll(/\{(\d*)\}/g)].map((x, i) => x[1] ? +x[1] : i + 1)); if (used.size > n || [...used].some(x => x > n)) bad.push(`${l}: ${k}`); }
    expect(bad).toEqual([]);
  });
  it('nothing the code can show is left without a translation', () => { const out = execFileSync('node', ['scripts/words.mjs', 'status'], { encoding: 'utf8' }); expect(out).toMatch(/ 0 without a translation/); });
  it('every law an idea can become has a name in both languages, also when it is for one group of people', () => {
    const names = new Set<string>(); for (const a of ACTS) for (const t of TOPICS) for (const w of ['', ...WHO.map(x => x.id)]) { const c = ideaClause(`i:s:${a.id}:${t.id}:${w}:0:ok:o`); if (c) names.add(c.name); } expect(names.size).toBeGreaterThan(50000);
    for (const [l, m] of [['ta', ta], ['hi', hi]] as const) { use(l, makeBook(m)); expect([...names].filter(n => { missing.clear(); tr(n); return missing.size > 0; }).slice(0, 10), l).toEqual([]); }
  });
  it('invented names are written in the script of the language', () => { use('ta', makeBook(ta)); expect(tr('Kayal Poongavanam')).toBe('கயல் பூங்காவனம்'); expect(tr('Unsolved: "The health centre is locked by noon".')).not.toMatch(/[A-Za-z]/); use('hi', makeBook(hi)); expect(tr('You did not pick up when your mother called.')).toBe('आपकी माँ ने फ़ोन किया और आपने नहीं उठाया।'); use('en', null); });
});
