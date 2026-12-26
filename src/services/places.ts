/** Real place names, loaded one district at a time. Names, codes, ward counts and seats come from official lists (see public/places/index.json).
 *  Nothing here is a boundary, and nothing here changes how the simulation counts money or votes, except the number of seats in a hall. */
import type { Place } from '../sim/types';
export type Kind = 'village' | 'town' | 'assembly' | 'loksabha';
/** name, code, block, wards, seat */
export type Village = [string, number, number, number, number];
/** name, code, kind, wards, seat, people in 2011 */
export type Town = [string, number, string, number, number, number?];
export interface PlaceIndex { date: string; source: string; copy: string; census: string; licence: string; s: Record<string, { g: number; t: number; a: number; p: number; d: [string, number][] }> }
export interface District { n: string; s: string; c: number; b?: string[]; g?: Village[]; t?: Town[]; a?: [string, number, string][]; f?: [number, number, number] }
export interface Seats { p: string[]; a: [string, number, number[]][]; q: number[][] }

const got = new Map<string, Promise<unknown>>();
async function load<T>(path: string, ok: (v: T) => boolean): Promise<T> {
  const old = got.get(path); if (old) return old as Promise<T>;
  const p = fetch(`./places/${path}.json`).then(async r => { if (!r.ok) throw new Error(`${r.status}`); const v = await r.json() as T; if (!ok(v)) throw new Error('unexpected file'); return v; });
  got.set(path, p); p.catch(() => got.delete(path)); return p;
}
export const loadIndex = (): Promise<PlaceIndex> => load<PlaceIndex>('index', v => !!v?.s && typeof v.date === 'string');
export const loadDistrict = (code: number): Promise<District> => load<District>(`d/${Math.trunc(code)}`, v => typeof v?.n === 'string');
export const loadSeats = (state: string): Promise<Seats> => load<Seats>(`s/${state.replace(/\W/g, '')}`, v => Array.isArray(v?.a) && Array.isArray(v.p));

/** What can be chosen in a state, in the order a career climbs. */
export function kindsIn(x: PlaceIndex, state: string): Kind[] { const s = x.s[state]; return s ? ([['village', s.g], ['town', s.t], ['assembly', state === 'CH' ? 0 : s.a], ['loksabha', s.p]] as [Kind, number][]).filter(k => k[1] > 0).map(k => k[0]) : []; }
const TOP = { village: 25, town: 250 };
const seatOf = (d: District, i: number) => { const a = d.a?.[i]; return a ? { ...(a[0] ? { ac: a[0] } : {}), ...(a[2] ? { pc: a[2] } : {}) } : {}; };
const villageBits = (d: District, v: Village | undefined): Partial<Place> => v ? { village: v[0], ...(v[3] ? { vWards: v[3] } : {}), ...(d.b?.[v[2]] ? { block: d.b[v[2]]! } : {}) } : {};
const townBits = (t: Town | undefined): Partial<Place> => t ? { town: t[0], townKind: t[2], ...(t[3] > 1 ? { tWards: t[3] } : {}) } : {};
const near = <T extends Village | Town>(list: T[] | undefined, seat: number, r: number): T | undefined => { if (!list?.length) return undefined; const same = list.filter(x => x[4] === seat && seat >= 0), from = same.length ? same : list; return from[Math.min(from.length - 1, Math.floor(r * from.length))]; };
const bigTown = (d: District, seat = -1): Town | undefined => d.t?.find(t => t[4] === seat && seat >= 0 && t[3] >= 9) ?? d.t?.[0];
export const wardsOf = (n: number, kind: 'village' | 'town'): number => n > 1 ? Math.min(TOP[kind], n) : 9;

/** Turns a choice into the place a career starts from. `r` (0 to 1) picks the neighbours the player did not choose. */
export function villagePlace(d: District, v: Village, ward: number): Place {
  return { state: d.s, district: d.n, name: v[0], kind: 'village', ward, code: v[1], start: 'ward', ...(v[3] ? { wards: v[3] } : {}), ...villageBits(d, v), ...townBits(bigTown(d, v[4])), ...seatOf(d, v[4]) };
}
export function townPlace(d: District, t: Town, ward: number, r = .5): Place {
  return { state: d.s, district: d.n, name: t[0], kind: 'town', ward, code: t[1], start: 'councillor', ...(t[3] ? { wards: t[3] } : {}), ...villageBits(d, near(d.g, t[4], r)), ...townBits(t), ...seatOf(d, t[4]) };
}
export function seatPlace(state: string, s: Seats, kind: 'assembly' | 'loksabha', i: number, d: District | null, r = .5): Place {
  const ac = kind === 'assembly' ? s.a[i]! : null, pc = ac ? s.p[ac[1]] ?? '' : s.p[i]!, name = ac ? ac[0] : pc, at = d?.a?.findIndex(a => ac ? a[0] === ac[0] : a[2] === pc) ?? -1;
  return { state, district: d?.n ?? '', name, kind, ward: 0, code: i, start: ac ? 'mla' : 'mp', ...(d ? { ...villageBits(d, near(d.g, at, r)), ...townBits(bigTown(d, at)) } : {}), ...(ac ? { ac: ac[0] } : {}), ...(pc ? { pc } : {}) };
}
/** Names that start with the letters come first. Marks and spelling of spaces do not matter. */
export function search<T extends [string, ...unknown[]]>(list: T[], q: string, max = 40): { rows: { i: number; row: T }[]; total: number } {
  const key = (x: string) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''), k = key(q), a: { i: number; row: T }[] = [], b: { i: number; row: T }[] = [];
  list.forEach((row, i) => { const n = key(row[0]), at = k ? n.indexOf(k) : 0; if (at === 0) a.push({ i, row }); else if (at > 0) b.push({ i, row }); });
  return { rows: [...a, ...b].slice(0, max), total: a.length + b.length };
}
