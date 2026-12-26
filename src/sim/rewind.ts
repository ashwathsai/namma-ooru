import type { Action, GameState, Tier } from './types';
import { apply, cloneState } from './apply';
import { newGame, type NewGame } from './init';
import { avgService, trust } from './core';
import { debtRatio } from './economy';
/** Going back in time, for practice games only. Nothing is remembered but the actions: the same rules replay them, so an old quarter is always exactly as it was. */
export interface Mark { turn: number; at: number; trust: number; service: number; cash: number; debt: number; tier: Tier }
const look = (s: GameState, at: number): Mark => ({ turn: s.turn, at, trust: trust(s), service: avgService(s.areas[s.me.tier]), cash: s.budgets[s.me.tier].cash / s.budgets[s.me.tier].revenue * 100, debt: debtRatio(s, s.me.tier) * 100, tier: s.me.tier });
const open = (setup: NewGame, base: GameState | null): GameState => base ? cloneState(base) : newGame(setup);
/** How each quarter began, and which action it began at. */
export function timeline(setup: NewGame, base: GameState | null, actions: Action[]): Mark[] {
  const s = open(setup, base), out = s.first ? [] : [look(s, 0)]; actions.forEach((a, i) => { const was = s.turn, first = s.first; if (apply(s, a).ok && (s.turn !== was || (first && !s.first))) out.push(look(s, i + 1)); }); return out;
}
/** The game as it stood when a quarter began. */
export function backTo(setup: NewGame, base: GameState | null, actions: Action[], at: number): GameState { const s = open(setup, base); for (const a of actions.slice(0, at)) apply(s, a); return s; }
