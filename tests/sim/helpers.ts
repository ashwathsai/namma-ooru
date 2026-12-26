import { govSeats } from '../../src/sim/house';
import type { GameState } from '../../src/sim/types';
export const governingSeats = (s: GameState) => s.house ? govSeats(s.house, s.me.partyId) : 0;
