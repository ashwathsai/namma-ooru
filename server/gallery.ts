/** Scenarios written by players. Nothing a player writes is shown to anyone until the owner has approved it.
 *  The owner's key is a Cloudflare secret (MODERATOR_KEY). Without it, sending and moderating are switched off. */
import { replay } from '../src/sim/apply';
import { RULES, type NewGame } from '../src/sim/init';
import { faults, madeId, readMade, type Made } from '../src/sim/scenario';
import { rankedScore } from '../src/sim/legacy';
import type { Action } from '../src/sim/types';
import { badText, WHY } from '../src/services/scenarios';
import type { Env } from './worker';
type Json = (x: unknown, status?: number) => Response;
interface Row { id: string; def: string; status: 'waiting' | 'live' | 'held' | 'refused'; at: string; plays: number; reports: number }
export const galleryOpen = (e: Env): boolean => !!e.DB && (e.MODERATOR_KEY ?? '').length >= 16;
const hex = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
const HOLD_AT = 3, FULL = 300;
export const live = async (e: Env, id: string): Promise<Made | null> => { const r = await e.DB!.prepare("SELECT def FROM made WHERE id = ? AND status = 'live'").bind(id).first<{ def: string }>(); return r ? readMade(JSON.parse(r.def)) : null; };
export async function list(e: Env, json: Json, sort: string): Promise<Response> { if (!galleryOpen(e)) return json({ rows: [] }, 503); const { results } = await e.DB!.prepare(`SELECT id, def, plays FROM made WHERE status = 'live' ORDER BY ${sort === 'played' ? 'plays DESC, at DESC' : 'at DESC'} LIMIT 40`).all<Row>(); return json({ rows: results.map(r => ({ id: r.id, plays: r.plays, made: JSON.parse(r.def) })) }); }
/** A new scenario must come with a finished run by its writer that meets at least one goal, so every start in the gallery is known to work. */
export async function send(raw: string, e: Env, json: Json): Promise<Response> {
  if (!galleryOpen(e)) return json({ error: 'The gallery is not open yet' }, 503); if (raw.length > 60000) return json({ error: 'That run is too long' }, 413); const b = JSON.parse(raw) as { setup?: NewGame; actions?: Action[] }, m = readMade(b.setup?.made); if (!m || !b.setup || b.setup.mode !== 'scenario' || !Array.isArray(b.actions) || b.actions.length > 700) return json({ error: 'That is not a scenario' }, 400);
  const wrong = faults(m)[0] ?? badText(m); if (wrong) return json({ error: wrong }, 400); const id = madeId(m), old = await e.DB!.prepare('SELECT status FROM made WHERE id = ?').bind(id).first<Row>(); if (old) return json({ id, status: old.status });
  let got: ReturnType<typeof replay>; try { got = replay({ ...b.setup, made: m, room: undefined }, b.actions); } catch { return json({ error: 'That run could not be replayed' }, 400); } if (!got.ok) return json({ error: 'Finish your own scenario first' }, 400); if (!rankedScore(got.state).goals.some(g => g.met)) return json({ error: 'Meet at least one of your own goals first' }, 400);
  if (((await e.DB!.prepare("SELECT COUNT(*) AS n FROM made WHERE status = 'waiting'").first<{ n: number }>())?.n ?? 0) >= FULL) return json({ error: 'Too many scenarios are waiting. Try again in a few days.' }, 503); await e.DB!.prepare("INSERT OR IGNORE INTO made (id, def, status, at, plays, reports) VALUES (?, ?, 'waiting', ?, 0, 0)").bind(id, JSON.stringify(m), new Date().toISOString()).run(); return json({ id, status: 'waiting' });
}
/** One report per person and scenario. Three reports hide it until the owner has looked again. The sender's address is scrambled with the owner's key and cannot be read back. */
export async function report(raw: string, who: string, e: Env, json: Json): Promise<Response> {
  if (!galleryOpen(e)) return json({ error: 'The gallery is not open yet' }, 503); if (raw.length > 400) return json({ error: 'Too long' }, 413); const b = JSON.parse(raw) as { id?: unknown; why?: unknown }, id = String(b.id ?? '').slice(0, 24), why = String(b.why ?? ''); if (!Object.hasOwn(WHY, why)) return json({ error: 'Choose a reason' }, 400); const row = await e.DB!.prepare('SELECT status FROM made WHERE id = ?').bind(id).first<Row>(); if (!row || row.status !== 'live') return json({ ok: true });
  await e.DB!.prepare('INSERT OR IGNORE INTO reports (hash, id, why, at) VALUES (?, ?, ?, ?)').bind(await hex(`${e.MODERATOR_KEY}|${who}|${id}`), id, why, new Date().toISOString()).run(); const n = (await e.DB!.prepare('SELECT COUNT(*) AS n FROM reports WHERE id = ?').bind(id).first<{ n: number }>())?.n ?? 0;
  await e.DB!.prepare("UPDATE made SET reports = ?, status = CASE WHEN ? >= ? THEN 'held' ELSE status END WHERE id = ? AND status = 'live'").bind(n, n, HOLD_AT, id).run(); return json({ ok: true });
}
/** The owner's desk: what is waiting, what was reported, approve or refuse. */
export async function moderate(raw: string, key: string, e: Env, json: Json): Promise<Response> {
  if (!galleryOpen(e)) return json({ error: 'The gallery is not open yet' }, 503); if (!key || await hex(key) !== await hex(e.MODERATOR_KEY!)) return json({ error: 'That key is not right' }, 401); if (raw.length > 400) return json({ error: 'Too long' }, 413); const b = JSON.parse(raw) as { do?: unknown; id?: unknown }, id = String(b.id ?? '').slice(0, 24);
  if (b.do === 'approve') { await e.DB!.prepare('DELETE FROM reports WHERE id = ?').bind(id).run(); await e.DB!.prepare("UPDATE made SET status = 'live', reports = 0 WHERE id = ?").bind(id).run(); } else if (b.do === 'refuse') await e.DB!.prepare("UPDATE made SET status = 'refused' WHERE id = ?").bind(id).run(); else if (b.do !== 'list') return json({ error: 'Unknown request' }, 400);
  const { results } = await e.DB!.prepare("SELECT id, def, status, at, plays, reports FROM made WHERE status IN ('held', 'waiting', 'live') ORDER BY CASE status WHEN 'held' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, reports DESC, at ASC LIMIT 60").all<Row>(), why = (await e.DB!.prepare('SELECT id, why, COUNT(*) AS n FROM reports GROUP BY id, why').all<{ id: string; why: string; n: number }>()).results;
  return json({ rows: results.map(r => ({ id: r.id, status: r.status, at: r.at, plays: r.plays, made: JSON.parse(r.def), why: why.filter(w => w.id === r.id).map(w => ({ why: w.why, n: w.n })) })) });
}
/** Boards of different rules never mix. */
export const boardKey = (id: string): string => `r${RULES}:${id}`;
