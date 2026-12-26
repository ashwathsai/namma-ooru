import { expect, it } from 'vitest';
import { sour } from '../../src/ui/html';
it('a rise in stress, waste, debt or prices is shown as bad news, and a rise in trust as good', () => { for (const w of ['Stress', 'Waste and theft', 'Debt', 'Prices', 'Bank stress', 'Rupees per dollar', 'Press attention']) { expect(sour({ what: w, delta: 2 }), w).toBe(true); expect(sour({ what: w, delta: -2 }), w).toBe(false); } for (const w of ['Trust', 'Water', 'Treasury', 'Dollar reserves']) { expect(sour({ what: w, delta: -2 }), w).toBe(true); expect(sour({ what: w, delta: 2 }), w).toBe(false); } });
