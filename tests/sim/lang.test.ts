import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { makeBook, missing, tr, untr, use } from '../../src/i18n/index';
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
