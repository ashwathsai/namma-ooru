import type { Action } from '../sim/types';
import type { NewGame } from '../sim/init';
/** Everything here is optional. If the server is missing or slow, the game carries on without it. */
export interface Online { ai: boolean; board: boolean }
export interface Row { name: string; score: number; at: string }
const call = async <T,>(path: string, body?: unknown, ms = 6000): Promise<T | null> => { try { const r = await fetch(`./api/${path}`, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) }); if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null; return await r.json() as T; } catch { return null; } };
export const hello = () => call<Online>('status', undefined, 3000);
export const say = async (persona: string, question: string): Promise<string | null> => { const r = await call<{ text: string }>('ai', { persona: persona.slice(0, 900), question: question.slice(0, 160) }, 9000); return r?.text ? r.text.slice(0, 400) : null; };
export const board = (id: string) => call<{ rows: Row[] }>(`board?id=${encodeURIComponent(id)}`);
export const submit = (setup: NewGame, actions: Action[], name: string) => call<{ score: number; rank: number; rows: Row[]; error?: string }>('board', { setup, actions, name }, 15000);
