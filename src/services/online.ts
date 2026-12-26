import type { Action } from '../sim/types';
import type { NewGame } from '../sim/init';
/** Everything here is optional. If the server is missing or slow, the game carries on without it. */
import type { Made } from '../sim/scenario';
export interface Online { ai: boolean; board: boolean; made?: boolean; /** Tables for friends. */ rooms?: boolean }
export interface Shown { id: string; plays: number; made: Made }
export interface Desk extends Shown { status: string; at: string; why: { why: string; n: number }[] }
export interface Row { name: string; score: number; at: string }
const call = async <T,>(path: string, body?: unknown, ms = 6000): Promise<T | null> => { try { const r = await fetch(`./api/${path}`, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) }); if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null; return await r.json() as T; } catch { return null; } };
export const hello = () => call<Online>('status', undefined, 3000);
export const say = async (persona: string, question: string): Promise<string | null> => { const r = await call<{ text: string }>('ai', { persona: persona.slice(0, 900), question: question.slice(0, 160) }, 9000); return r?.text ? r.text.slice(0, 400) : null; };
export const board = (id: string) => call<{ rows: Row[] }>(`board?id=${encodeURIComponent(id)}`);
export const submit = (setup: NewGame, actions: Action[], name: string) => call<{ score: number; rank: number; rows: Row[]; error?: string }>('board', { setup, actions, name }, 15000);
/* Scenarios made by players. A refusal comes back with a reason the player can read. */
const tell = async <T extends object>(path: string, body: unknown, key?: string): Promise<(T & { error?: string }) | { error: string }> => { try { const r = await fetch(`./api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) }); return await r.json() as T; } catch { return { error: 'The server did not answer. Try again later.' }; } };
export const madeList = (sort: 'new' | 'played') => call<{ rows: Shown[] }>(`made?sort=${sort}`);
export const sendMade = (setup: NewGame, actions: Action[]) => tell<{ id: string; status: string }>('made', { setup, actions });
export const reportMade = (id: string, why: string) => tell<{ ok: boolean }>('report', { id, why });
export const desk = (key: string, act: 'list' | 'approve' | 'refuse', id?: string) => tell<{ rows: Desk[] }>('mod', { do: act, id }, key);
