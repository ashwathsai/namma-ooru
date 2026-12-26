import * as N from '../sim/neighbours';
import type { Action } from '../sim/types';
/** One table of neighbouring states, seen from this player's seat. A practice table runs entirely in this browser. A friends' table asks the server every few seconds. */
export interface Kept { kind: 'solo' | 'net'; code: string; token: string; i: number; ver: number; room: N.Room; sent: { q: number; pick: number; hold: number[] } | null }
type Reply = { ver: number; room?: N.Room; code?: string; i?: number; error?: string; moved?: boolean };
const K = 'namma-ooru:table', keep = (k: Kept | null): void => { try { if (k) localStorage.setItem(K, JSON.stringify(k)); else localStorage.removeItem(K); } catch { /* the table is lost when the page closes */ } };
export function kept(): Kept | null { try { const k = JSON.parse(localStorage.getItem(K) ?? 'null') as Kept; return k && k.room?.v === 1 && Array.isArray(k.room.seats) && !!k.room.seats[k.i] ? k : null; } catch { return null; } }
const send = async (b: object): Promise<Reply> => { try { const r = await fetch('./api/room', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(15000) }); return await r.json() as Reply; } catch { return { ver: 0, error: 'The server did not answer. Try again later.' }; } };
const look = async (code: string, ver: number): Promise<Reply | null> => { try { const r = await fetch(`./api/room?code=${encodeURIComponent(code)}&ver=${ver}`, { signal: AbortSignal.timeout(6000) }); return await r.json() as Reply; } catch { return null; } };
export const peek = (code: string): Promise<Reply | null> => look(code, 0);
export const cleanCode = (t: string): string => (/#r=([A-Za-z0-9]+)/.exec(t)?.[1] ?? t).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 7);
type Me = Pick<N.Seat, 'name' | 'g' | 'look' | 'stateId'>;
const token = (): string => [...crypto.getRandomValues(new Uint8Array(20))].map(x => x.toString(16).padStart(2, '0')).join('');

export class Table {
  /** Called with the table as it was before every change. */
  onChange: (was: N.Room) => void = () => {}; lost = false; busy = false; private due = 0; private quiet = 0;
  constructor(public k: Kept) { keep(k); }
  get room(): N.Room { return this.k.room; } get i(): number { return this.k.i; } get solo(): boolean { return this.k.kind === 'solo'; }
  static practice(me: Me, turns: number, others: number, seed: number): Table { const r = N.newRoom(seed, turns, 'now', Date.now()); N.sit(r, me); const mood = (['kind', 'fair', 'sharp'] as const).map((t, k) => ({ t, n: (seed >> (k * 3)) % 7 })).sort((a, b) => a.n - b.n); for (let k = 0; k < others; k++) { const t = mood[k % 3]!.t; N.sit(r, N.invented(seed + k, r.seats.map(s => s.stateId), t), t); } N.begin(r, Date.now()); const T = new Table({ kind: 'solo', code: '', token: '', i: 0, ver: 1, room: r, sent: null }); T.minds(); return T; }
  static async open(me: Me, turns: number, pace: 'now' | 'days'): Promise<Table | string> { const t = token(), r = await send({ do: 'new', token: t, turns, pace, who: me }); return r.room && r.code ? new Table({ kind: 'net', code: r.code, token: t, i: r.i ?? 0, ver: r.ver, room: r.room, sent: null }) : r.error ?? 'The server did not answer. Try again later.'; }
  static async join(code: string, me: Me): Promise<Table | string> { const t = token(), r = await send({ do: 'join', token: t, code, who: me }); return r.room && r.code ? new Table({ kind: 'net', code: r.code, token: t, i: r.i ?? 0, ver: r.ver, room: r.room, sent: null }) : r.error ?? 'The server did not answer. Try again later.'; }
  leave(): void { keep(null); this.onChange = () => {}; }
  private take(r: Reply): string { this.lost = false; if (r.room && r.ver >= this.k.ver) { const was = this.k.room; this.k.room = r.room; this.k.ver = r.ver; if (this.k.sent && r.room.q > this.k.sent.q) this.k.sent = null; keep(this.k); this.quiet = 0; this.onChange(was); } return r.error ?? ''; }
  private here(f: (r: N.Room) => string): string { const was = structuredClone(this.k.room), bad = f(this.k.room); if (bad) return bad; this.k.ver++; keep(this.k); this.onChange(was); return ''; }
  /** Computer neighbours read their letters and write their own. */
  minds(): void { this.here(r => { r.seats.forEach((_, i) => N.thinkDeals(r, i)); return ''; }); }
  private async ask(b: object): Promise<string> { if (this.busy) return 'One moment.'; this.busy = true; try { return this.take(await send({ ...b, code: this.k.code, token: this.k.token })); } finally { this.busy = false; this.due = performance.now() + 2500; } }
  async start(): Promise<string> { return this.ask({ do: 'start' }); }
  async offer(o: Pick<N.Deal, 'b' | 'give' | 'get' | 'pay' | 'pact' | 'len'>): Promise<string> { if (!this.solo) return this.ask({ do: 'offer', offer: o }); const bad = this.here(r => N.offer(r, 0, o)); if (!bad) setTimeout(() => this.minds(), 1400); return bad; }
  async answer(id: number, yes: boolean): Promise<string> { return this.solo ? this.here(r => N.answer(r, 0, id, yes)) : this.ask({ do: 'answer', id, yes }); }
  async say(to: number, line: string): Promise<string> { return this.solo ? this.here(r => N.sayLine(r, 0, to, line)) : this.ask({ do: 'say', to, line }); }
  /** Closes the quarter. `sheet` is only used at a practice table; the server works out its own. */
  async close(actions: Action[], sheet: N.Sheet, x: N.Sealed): Promise<string> {
    const q = this.room.q; if (this.solo) return this.here(r => { const bad = N.close(r, 0, sheet, x, Date.now()); if (bad) return bad; r.seats.forEach((s, i) => { if (s.temper && r.q === q) N.close(r, i, s.sheet, N.think(r, i), Date.now()); }); r.seats.forEach((_, i) => N.thinkDeals(r, i)); return ''; });
    this.k.sent = { q, ...x }; const bad = await this.ask({ do: 'close', q, actions, x }); if (bad && this.room.q === q && !this.room.sealed[this.i]) { this.k.sent = null; keep(this.k); } return this.room.q > q ? '' : bad;
  }
  async goOn(): Promise<string> { return this.ask({ do: 'goon' }); }
  async final(seat: number, score: number): Promise<string> { return this.solo ? this.here(r => { r.seats[seat]!.final = score; return ''; }) : this.ask({ do: 'final', seat }); }
  /** Asks for news. Often while waiting, rarely while playing, never while the page is hidden. */
  poll(waiting: boolean): void { if (this.solo || this.busy || document.hidden || performance.now() < this.due) return; this.quiet++; const slow = this.quiet > 150 ? 4 : this.lost ? 3 : 1; this.due = performance.now() + (waiting ? 3500 : 9000) * slow; void look(this.k.code, this.k.ver).then(r => { if (!r) { this.lost = true; return; } if (r.error) { this.lost = true; return; } this.take(r); }); }
}
