import type { Action, GameState } from '../sim/types';
import { guess, type Lang } from '../i18n/index';
import { migrate, VERSION, type NewGame } from '../sim/init';
import { dateOf } from '../sim/core';
import { roleName } from '../sim/content/local';
import { readMade, type Made } from '../sim/scenario';
/** Saves live in the player's own browser. Ranked runs also store the full list of actions. */
export interface Save { v: number; at: number; setup: NewGame; state: GameState; actions: Action[] | null; undo: GameState | null; /** Practice games: the state the recorded actions start from, when the setup alone cannot rebuild it. */ base?: GameState | null; /** A future the player turned back from, kept to compare. */ other?: { name: string; actions: Action[] } | null; /** A ranked run begun under older rules: it can be finished, not posted. */ old?: boolean }
export interface Settings { gfx: 'auto' | 'low' | 'high'; vol: number; music: boolean; invert: boolean; big: boolean; ai: boolean; /** Has played the first morning. */ mission: boolean; /** Short films after votes and when old laws arrive. */ films: boolean; lang: Lang; /** Stronger lines and darker text. */ contrast: boolean; /** Less movement: no camera flights, no shaking. */ calm: boolean; /** Reads captions and new windows aloud. */ read: boolean; /** Films wait for a tap instead of moving on by themselves. */ wait: boolean }
const K = 'namma-ooru:', mem = new Map<string, string>();
const get = (k: string): string | null => { try { return localStorage.getItem(K + k) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } };
const set = (k: string, v: string): boolean => { mem.set(k, v); try { localStorage.setItem(K + k, v); return true; } catch { return false; } };
export function valid(x: unknown): x is Save { const s = x as Save; return !!s && (s.v === VERSION || s.v === 1) && !!s.setup && !!s.state && typeof s.state.turn === 'number' && !!s.state.me && !!s.state.areas && Array.isArray(s.state.pols); }
/** Saves from version 1 still open. */
export function modern(s: Save): Save { if (s.v === VERSION) return s; migrate(s.state); if (s.undo) migrate(s.undo); return { ...s, v: VERSION, old: true, base: null }; }
export const write = (slot: number, s: Save): boolean => { if (set(`save${slot}`, JSON.stringify(s))) return true; return set(`save${slot}`, JSON.stringify({ ...s, undo: null, other: null })); };
export function read(slot: number): Save | null { try { const x = JSON.parse(get(`save${slot}`) ?? 'null'); return valid(x) ? modern(x) : null; } catch { return null; } }
export const label = (s: Save | null): string => s ? `${s.state.me.name}, ${roleName(s.state)}, ${dateOf(s.state.turn).label}${s.state.challenge ? ` (ranked: ${s.state.challenge.title})` : ''}${s.state.phase === 'over' ? ' (finished)' : ''}` : '';
const DEF: Settings = { gfx: 'auto', vol: .6, music: true, invert: false, big: false, ai: false, mission: false, films: true, lang: guess(globalThis.navigator?.languages ?? []), contrast: false, calm: false, read: false, wait: false };
export function settings(): Settings { try { return { ...DEF, ...JSON.parse(get('settings') ?? '{}') }; } catch { return { ...DEF }; } }
export const saveSettings = (s: Settings) => set('settings', JSON.stringify(s));
export function best(): Record<string, number> { try { return JSON.parse(get('best') ?? '{}'); } catch { return {}; } }
export function keepBest(id: string, n: number): void { const b = best(); if (n > (b[id] ?? 0)) { b[id] = n; set('best', JSON.stringify(b)); } }
export function download(s: Save): void { const u = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `namma-ooru-${dateOf(s.state.turn).label.replace(/\W+/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
export function upload(): Promise<Save | null> { return new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json'; i.onchange = async () => { try { const x = JSON.parse(await i.files![0]!.text()); res(valid(x) ? modern(x) : null); } catch { res(null); } }; i.oncancel = () => res(null); i.click(); }); }
/** The scenario the player is writing. */
export function draft(): Made | null { try { return readMade(JSON.parse(get('scenario') ?? 'null')); } catch { return null; } }
export const keepDraft = (m: Made): void => { set('scenario', JSON.stringify(m)); };
