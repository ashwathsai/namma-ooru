import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newGame, type NewGame } from '../../src/sim/init';
import { apply, replay } from '../../src/sim/apply';
import { wellFormed } from '../../src/sim/guard';
import { officeCheck, OFFICES } from '../../src/sim/career';
import { barred, firstOffice, hasAssembly, hasPanchayats, houseName, localOf, noSuchOffice, officeName, powersOf, roleName } from '../../src/sim/content/local';
import { STATES, isUT } from '../../src/sim/content/states';
import { advise } from '../../src/sim/idea';
import { kindsIn, search, seatPlace, townPlace, villagePlace, wardsOf, type District, type PlaceIndex, type Seats } from '../../src/services/places';

const read = <T>(p: string): T => JSON.parse(readFileSync(`public/places/${p}.json`, 'utf8')) as T, index = read<PlaceIndex>('index'), district = (c: number) => read<District>(`d/${c}`), seats = (s: string) => read<Seats>(`s/${s}`);
const base: NewGame = { name: 'Test', g: 'f', look: 7, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 5, hard: 1, mode: 'career' };
const find = (state: string, name: string) => district(index.s[state]!.d.find(d => d[0] === name)![1]);

describe('the official lists', () => {
  it('covers every state and union territory in the game, and nothing else', () => { expect(Object.keys(index.s).sort()).toEqual(STATES.map(s => s.id).sort()); });
  it('says where the names come from, when, and under which licence', () => { expect(index.source).toContain('Local Government Directory'); expect(index.date).toMatch(/2026/); expect(index.licence).toContain('Government Open Data License'); expect(index.census).toContain('2011'); });
  it('has all 543 Lok Sabha seats', () => { expect(Object.values(index.s).reduce((t, s) => t + s.p, 0)).toBe(543); for (const s of STATES) expect(index.s[s.id]!.p, s.id).toBe(s.mp); });
  it('has every Assembly seat. The official list is one short in Sikkim and seven short in Jammu and Kashmir', () => { const short = Object.fromEntries(STATES.filter(s => s.mla && index.s[s.id]!.a !== s.mla).map(s => [s.id, s.mla - index.s[s.id]!.a])); expect(short).toEqual({ SK: 1, JK: 7 }); });
  it('every district file is small, well formed, and points only at things it holds', () => {
    const files = readdirSync('public/places/d'); expect(files.length).toBe(Object.values(index.s).reduce((t, s) => t + s.d.length, 0));
    for (const f of files) { const text = readFileSync(`public/places/d/${f}`, 'utf8'), d = JSON.parse(text) as District; expect(text.length, f).toBeLessThan(70000); expect(text).not.toMatch(/[<>]/); for (const g of d.g ?? []) if (!g[0] || g[2] >= (d.b?.length ?? 0) || g[4] >= (d.a?.length ?? 0) || g[3] < 0) throw new Error(`${f} ${g}`); for (const t of d.t ?? []) if (!t[0] || t[4] >= (d.a?.length ?? 0)) throw new Error(`${f} ${t}`); }
  });
});

describe('choosing a real place', () => {
  const madurai = find('TN', 'Madurai');
  it('a village gives a ward member, the village name, its town and its seats', () => {
    const v = madurai.g!.find(g => g[3] > 5 && g[4] >= 0)!, p = villagePlace(madurai, v, 3), s = newGame({ ...base, place: p }); expect(s.me.role).toBe('ward'); expect(s.areas.village.name).toBe(v[0]); expect(s.areas.city.name).toBe(p.town); expect(p.ac).toBeTruthy(); expect(p.pc).toBeTruthy(); expect(p.block).toBeTruthy();
    expect(s.house!.seats).toBe(Math.min(25, Math.max(5, v[3]))); expect(s.house!.blocs.reduce((t, b) => t + b.seats, 0) + s.house!.playerSeat).toBe(s.house!.seats); expect(houseName(s, 'panchayat')).toBe('Village Panchayat'); expect(roleName(s, 'thalaivar')).toBe('Panchayat President');
  });
  it('a town gives a councillor in a council of the real size', () => { const t = madurai.t!.find(x => x[0] === 'Madurai')!, s = newGame({ ...base, place: townPlace(madurai, t, 9) }); expect(s.me.role).toBe('councillor'); expect(s.me.tier).toBe('city'); expect(s.areas.city.name).toBe('Madurai'); expect(s.house!.seats).toBe(100); expect(houseName(s, 'council')).toBe('Municipal Corporation'); });
  it('an Assembly seat gives an MLA, a Lok Sabha seat an MP', () => {
    const S = seats('TN'), i = S.a.findIndex(a => a[0] === 'Madurai Central'), a = newGame({ ...base, place: seatPlace('TN', S, 'assembly', i, district(S.a[i]![2][0]!)) }); expect(a.me.role).toBe('mla'); expect(a.house!.id).toBe('assembly'); expect(a.house!.seats).toBe(234); expect(a.place!.pc).toBe('Madurai');
    const k = S.p.indexOf('Madurai'), m = newGame({ ...base, place: seatPlace('TN', S, 'loksabha', k, district(S.q[k]![0]!)) }); expect(m.me.role).toBe('mp'); expect(m.house!.seats).toBe(543);
  });
  it('works for one village, town and seat in every state, and plays four quarters', () => {
    for (const st of STATES) {
      const kinds = kindsIn(index, st.id); expect(kinds.includes('village'), st.id).toBe(index.s[st.id]!.g > 0); const ds = index.s[st.id]!.d.map(d => district(d[1])), starts = [ds.find(d => d.g)?.g && villagePlace(ds.find(d => d.g)!, ds.find(d => d.g)!.g![0]!, 1), ds.find(d => d.t)?.t && townPlace(ds.find(d => d.t)!, ds.find(d => d.t)!.t![0]!, 1), kinds.includes('assembly') ? seatPlace(st.id, seats(st.id), 'assembly', 0, null) : undefined, seatPlace(st.id, seats(st.id), 'loksabha', 0, ds[0]!)];
      for (const p of starts) if (p) { const o = { ...base, stateId: st.id, place: p }, s = newGame(o); expect(noSuchOffice(st.id, s.me.role), st.id).toBe(''); for (let i = 0; i < 4 && s.phase === 'play'; i++) { if (s.crisis) apply(s, { t: 'crisis', option: 0 }); expect(apply(s, { t: 'end' }).ok).toBe(true); } expect(Number.isFinite(s.budgets[s.me.tier].cash)).toBe(true); }
    }
  }, 60000);
  it('is the same story when it is replayed', () => { const p = villagePlace(madurai, madurai.g![4]!, 2), o = { ...base, place: p }, s = newGame(o); apply(s, { t: 'end' }); expect(JSON.stringify(replay(o, [{ t: 'end' }]).state)).toBe(JSON.stringify(s)); });
  it('the guard lets a real place through and stops an odd one', () => { const p = villagePlace(madurai, madurai.g![0]!, 1), a = { t: 'settle', name: 'A', g: 'f', look: 1, stateId: 'TN', background: 'teacher', partyId: 'lamp', hard: 1, place: p }; expect(wellFormed(a)).toBe(true); expect(wellFormed({ ...a, place: { ...p, start: 'pm' } })).toBe(false); expect(wellFormed({ ...a, place: { ...p, town: 'x'.repeat(300) } })).toBe(false); expect(wellFormed({ ...a, place: { ...p, extra: 1, more: 2, again: 3, odd: 4, five: 5 } })).toBe(false); });
  it('finds names by their first letters, then anywhere', () => { const r = search([['Usilampatti'], ['Pattinam'], ['Melur'], ['Sri Patti']] as [string][], 'patti'); expect(r.rows.map(x => x.row[0])).toEqual(['Pattinam', 'Usilampatti', 'Sri Patti']); expect(search([['Kādu']] as [string][], 'kadu').total).toBe(1); expect(wardsOf(0, 'village')).toBe(9); });
});

describe('local offices and powers', () => {
  it('uses the names each state uses', () => { expect(officeName('AP', 'thalaivar')).toBe('Sarpanch'); expect(officeName('BR', 'thalaivar')).toBe('Mukhiya'); expect(officeName('UP', 'thalaivar')).toBe('Pradhan'); expect(officeName('NL', 'thalaivar')).toBe('Village Council Chairman'); expect(officeName('AS', 'thalaivar')).toBe('Gaon Panchayat President'); expect(officeName('MH', 'councillor')).toBe('Corporator'); expect(officeName('TN', 'councillor')).toBe('Councillor'); for (const s of STATES) expect(localOf(s.id).head.length).toBeGreaterThan(3); });
  it('a small town has a chairperson, not a mayor', () => { const p = townPlace(find('TN', 'Madurai'), ['Melur', 1, 'Municipality', 27, -1], 1); expect(officeName('TN', 'mayor', p)).toBe('Municipal Chairperson'); expect(officeName('KA', 'mayor', p)).toBe('Municipal President'); });
  it('five union territories have no Assembly, and nobody can stand for one there', () => { const none = STATES.filter(s => !hasAssembly(s.id)).map(s => s.id).sort(); expect(none).toEqual(['AN', 'CH', 'DN', 'LA', 'LD']); const s = newGame({ ...base, stateId: 'LA' }); for (const o of ['mla', 'cm'] as const) expect(officeCheck(s, o).why).toContain('no Assembly'); expect(OFFICES.filter(o => !noSuchOffice('LA', o))).toEqual(['ward', 'thalaivar', 'councillor', 'mayor', 'mp', 'pm', 'president']); });
  it('a career in Delhi or Chandigarh starts in the city', () => { for (const id of ['DL', 'CH']) { expect(hasPanchayats(id)).toBe(false); expect(firstOffice(id)).toBe('councillor'); const s = newGame({ ...base, stateId: id }); expect(s.me.role).toBe('councillor'); expect(officeCheck(s, 'ward').why).toContain('no village panchayats'); } });
  it('Delhi cannot make laws on police or land, and Jammu and Kashmir cannot on police', () => {
    const s = newGame({ ...base, stateId: 'DL', role: 'mla' }), was = JSON.stringify(s), r = apply(s, { t: 'table', problemId: null, title: 'Patrols', clauses: [{ id: 'patrol', level: 1 }], funding: 'account', safeguards: [] }); expect(r.ok).toBe(false); expect(r.msg).toContain('239AA'); expect(JSON.stringify(s)).toBe(was);
    const d = advise('Hire more police', 'state', 'DL'); expect(d.ok).toBe(false); expect(d.level).toBe('bar'); for (const w of d.ways) expect(advise(w, 'state', 'DL').ok, w).toBe(true); expect(advise('Give land papers to poor families', 'state', 'DL').level).toBe('bar'); expect(advise('Hire more police', 'state', 'JK').level).toBe('bar'); expect(advise('Give land papers to poor families', 'state', 'JK').ok).toBe(true); expect(advise('Hire more police', 'state', 'TN').ok).toBe(true); expect(barred('DL', 'union', 'patrol')).toBeNull();
    const land = advise('Give land papers to poor families', 'state', 'DL'); for (const w of land.ways) expect(advise(w, 'state', 'DL').ok, w).toBe(true);
  });
  it('says what an office cannot do here', () => { const s = newGame({ ...base, stateId: 'DL', role: 'cm' }); expect(powersOf(s).limit).toContain('Lieutenant Governor'); const n = newGame({ ...base, stateId: 'NL' }); expect(powersOf(n).limit).toContain('243M'); expect(isUT('PY')).toBe(true); });
});
