/** The place picker: state, district, then a village, town or seat. Data arrives only when it is needed. */
import type { Place } from '../sim/types';
import { stateById } from '../sim/content/states';
import { localOf, officeName } from '../sim/content/local';
import { kindsIn, loadDistrict, loadIndex, loadSeats, search, seatPlace, townPlace, villagePlace, wardsOf, type District, type Kind, type PlaceIndex, type Seats } from '../services/places';
import { esc, go, seg } from './html';
import type { App } from './app';

export interface PickUi { state: string; kind: Kind; district: number; q: string; pick: number; ward: number; r: number; idx: PlaceIndex | null; d: District | null; seats: Seats | null; busy: boolean; err: string }
export const newPick = (): PickUi => ({ state: '', kind: 'village', district: 0, q: '', pick: -1, ward: 1, r: .5, idx: null, d: null, seats: null, busy: false, err: '' });
const NAME: Record<Kind, string> = { village: 'Village', town: 'Town or city', assembly: 'Assembly seat', loksabha: 'Lok Sabha seat' };
const inr = (n: number) => n.toLocaleString('en-IN');
const isSeat = (k: Kind): k is 'assembly' | 'loksabha' => k === 'assembly' || k === 'loksabha';
type Row = [string, ...unknown[]];
const rowsOf = (u: PickUi): Row[] => isSeat(u.kind) ? u.kind === 'assembly' ? u.seats?.a ?? [] : (u.seats?.p ?? []).map(p => [p]) : u.kind === 'village' ? u.d?.g ?? [] : u.d?.t ?? [];

export const countOf = (u: PickUi): number => rowsOf(u).length;
/** One line for the forms: where the career happens. */
export function placeField(a: App): string {
  const n = a.ui.newg, p = n.place; if (!p) return `<label>Your place</label><p class="sm mut">${stateById(n.stateId).name}, with an invented village and town. You can also play in a real one.</p><div class="bs">${go('Choose a real place', 'place')}</div>`;
  return `<label>Your place</label><div class="note ok"><b>${esc(p.name)}</b>${p.district && p.district !== p.name ? `, ${esc(p.district)} district` : ''}. ${esc(startLine(p))}<br><span class="sm">Real place name. Invented people and events.</span></div><div class="bs">${go('Change', 'place')}${go('Use invented names', 'place-none')}</div>`;
}
export const startLine = (p: Place): string => p.start === 'mla' ? `You start as its ${officeName(p.state, 'mla')}.` : p.start === 'mp' ? `You start as its ${officeName(p.state, 'mp')}.` : `You start as ${officeName(p.state, p.start ?? 'ward', p)} for ward ${p.ward}.`;
export function placeCard(a: App): string {
  const u = a.ui.place, st = stateById(u.state); if (u.err) return `<div class="note red" role="alert"><b>The list did not load.</b> ${esc(u.err)}</div><div class="bs">${go('Try again', 'place', 'g')}${go('Use invented names', 'place-none')}</div>`;
  if (!u.idx) return `<p role="status">Loading the list of places in ${esc(st.name)}.</p>`;
  const kinds = kindsIn(u.idx, u.state), here = u.idx.s[u.state]!, body = u.pick >= 0 ? chosen(a) : `${isSeat(u.kind) ? '' : `<label for="pd">District</label><select id="pd" data-in="place.district"><option value="0">Choose one of ${here.d.length}</option>${here.d.map(([n, c]) => `<option value="${c}"${c === u.district ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`}${!isSeat(u.kind) && !u.district ? '' : u.busy ? '<p role="status" style="margin-top:12px">Loading.</p>' : `${facts(u)}<label for="pq">Find ${u.kind === 'village' ? 'your village' : u.kind === 'town' ? 'your town' : 'your seat'}</label><input type="text" id="pq" data-in="place.q" value="${esc(u.q)}" maxlength="40" autocomplete="off" placeholder="Type the first letters"><div id="pl">${placeList(a)}</div>`}`;
  return `${seg(kinds.map(k => [k, NAME[k]]), u.kind, 'pk')}${body}<p class="sm mut" style="margin-top:16px">Names, wards and seats: ${esc(u.idx.source)}, ${esc(u.idx.date)}. People: ${esc(u.idx.census)}. Licence: ${esc(u.idx.licence)}. The streets you will see are drawn for the game. They are not a map of the real place, and no border is shown.</p>`;
}
function facts(u: PickUi): string { const f = u.d?.f; if (isSeat(u.kind) || !u.d) return ''; return `<p class="sm mut" style="margin-top:8px">${f ? `${esc(u.d.n)} district had ${inr(f[0])} people in the 2011 Census. ${f[1]}% of people aged 7 and over could read.` : `${esc(u.d.n)} is a newer district, so the 2011 Census has no figure for it.`}</p>`; }
export function placeList(a: App): string {
  const u = a.ui.place, all = rowsOf(u); if (!all.length) return `<p class="sm" style="margin-top:10px">The official list has no ${u.kind === 'village' ? 'village panchayats' : u.kind === 'town' ? 'towns with a council' : 'seats'} here. Try another district or another kind of place.</p>`;
  const { rows, total } = search(all, u.q); if (!total) return '<p class="sm" style="margin-top:10px" role="status">No name like that here. Try fewer letters. Official spellings can differ from the usual one.</p>';
  const more = (i: number): string => { if (u.kind === 'village') { const v = u.d!.g![i]!, b = u.d!.b?.[v[2]]; return [b && `${b} block`, v[3] ? `${v[3]} wards` : ''].filter(Boolean).join(', '); } if (u.kind === 'town') { const t = u.d!.t![i]!; return [t[2], t[3] > 1 ? `${t[3]} wards` : ''].filter(Boolean).join(', '); } if (u.kind === 'assembly') { const x = u.seats!.a[i]!; return `in ${u.seats!.p[x[1]] ?? ''} Lok Sabha seat`; } return ''; };
  return `<ul class="found">${rows.map(({ i, row }) => `<li><button data-do="pp:${i}"><b>${esc(row[0])}</b><span class="sm mut">${esc(more(i))}</span></button></li>`).join('')}</ul><div class="bs"><span class="sm mut" role="status">${total > rows.length ? `Showing ${rows.length} of ${inr(total)}. Type more letters to find yours.` : `${inr(total)} in the list.`}${u.kind === 'assembly' && all.length < stateById(u.state).mla ? ` The official list leaves out ${stateById(u.state).mla - all.length} of the ${stateById(u.state).mla} seats.` : ''}</span>${go('Pick one for me', 'pp:any')}</div>`;
}
/** The full place for the current choice, or null while its district is still loading. */
export function placeNow(u: PickUi): Place | null {
  if (u.pick < 0 || u.busy) return null; if (isSeat(u.kind)) return u.seats ? seatPlace(u.state, u.seats, u.kind, u.pick, u.d, u.r) : null; if (!u.d) return null;
  if (u.kind === 'village') { const v = u.d.g?.[u.pick]; return v ? villagePlace(u.d, v, u.ward) : null; } const t = u.d.t?.[u.pick]; return t ? townPlace(u.d, t, u.ward, u.r) : null;
}
function chosen(a: App): string {
  const u = a.ui.place, p = placeNow(u); if (!p) return '<p role="status" style="margin-top:12px">Loading.</p>';
  const n = u.kind === 'village' || u.kind === 'town' ? wardsOf(p.wards ?? 0, u.kind) : 0, L = localOf(u.state), pop = u.kind === 'town' ? u.d!.t![u.pick]![5] : undefined;
  const line = (k: string, v: string | undefined) => v ? `<li class="line"><span class="mut">${k}</span><b>${esc(v)}</b></li>` : '';
  return `<h3 style="margin-top:14px">${esc(p.name)}</h3><p class="sm mut">${esc([u.kind === 'village' ? L.body : u.kind === 'town' ? p.townKind : NAME[u.kind], p.district && `${p.district} district`, stateById(u.state).name].filter(Boolean).join(', '))}</p>
  <ul class="list sm">${line('Block', p.block)}${u.kind !== 'village' ? line('A village nearby', p.village) : ''}${u.kind !== 'town' ? line('The town in your story', p.town) : ''}${line('Assembly seat', p.ac)}${line('Lok Sabha seat', p.pc)}${p.wards ? line('Wards', inr(p.wards)) : ''}${pop ? line('People in 2011', inr(pop)) : ''}${u.kind === 'village' ? line('Head of the village', L.head) : u.kind === 'town' ? line('Head of the town', officeName(u.state, 'mayor', p)) : ''}</ul>
  ${isSeat(u.kind) && !p.village ? '<p class="sm mut">The official list does not say which district this seat is in, so the village here is invented.</p>' : ''}${L.note && u.kind === 'village' ? `<p class="sm">${esc(L.note)}</p>` : ''}${L.indirect && u.kind === 'village' ? `<p class="sm">In real life the members choose the ${esc(L.head)} here. In this game the voters do.</p>` : ''}
  ${n ? `<label for="pw">Your ward</label><select id="pw" data-in="place.ward">${Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${u.ward === i + 1 ? ' selected' : ''}>Ward ${i + 1}</option>`).join('')}</select>` : ''}<p style="margin-top:12px">${esc(startLine(p))}</p><div class="bs">${go('Play here', 'place-ok', 'g')}${go('Look for another', 'pp:-1')}</div>`;
}
/** Loads whatever the current choice needs, then draws again. */
export async function fetchFor(a: App): Promise<void> {
  const u = a.ui.place, stamp = `${u.state}|${u.kind}|${u.district}|${u.pick}`, same = () => a.ui.place === u && stamp === `${u.state}|${u.kind}|${u.district}|${u.pick}`; u.err = '';
  try {
    const needSeats = isSeat(u.kind), code = needSeats ? u.pick >= 0 && u.seats ? (u.kind === 'assembly' ? u.seats.a[u.pick]?.[2] : u.seats.q[u.pick])?.[0] ?? 0 : 0 : u.district;
    if (!u.idx || (needSeats && !u.seats) || (code && u.d?.c !== code)) { u.busy = !!u.idx; a.render(); }
    u.idx ??= await loadIndex(); if (!same()) return; const kinds = kindsIn(u.idx, u.state); if (!kinds.includes(u.kind)) { u.kind = kinds[0] ?? 'village'; return fetchFor(a); }
    if (needSeats && !u.seats) u.seats = await loadSeats(u.state); if (!same()) return;
    if (code) { if (u.d?.c !== code) u.d = await loadDistrict(code); } else u.d = u.state === 'DL' && needSeats && u.pick >= 0 ? { ...(await loadDistrict(u.idx.s.DL!.d[0]![1])), n: '', a: [] } : null; if (!same()) return; u.busy = false;
  } catch { if (!same()) return; u.busy = false; u.err = navigator.onLine === false ? 'You are offline. Real places need a connection the first time.' : 'Check your connection and try again. You can play with invented names until then.'; }
  a.render();
}
