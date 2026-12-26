import { wellFormed } from './guard';
import type { Action, ActResult, GameState } from './types';
import { addGrp, addStat, news, partyInfo } from './core';
import { investigate, makePromise, talk } from './people';
import { lobby, ordinance, tableBill, voteBill } from './bills';
import { answerChild, answerCrisis } from './crisis';
import { answerOffer, dig, exposeRival, makePeace, secretAct, smearRival } from './shadow';
import { usePower } from './powers';
import { auction, buyback, setBudget } from './economy';
import { courtAct } from './courts';
import { checkFile, fileAct } from './president';
import { answerMinister, campaignAct, claimOffice, contest, partner } from './election';
import { endQuarter, finish } from './turn';
import { loseOffice } from './career';
import { newGame, type NewGame } from './init';
import { rankedScore } from './legacy';
import { cause, tag, trim } from './cause';
import { describe } from './say';
import { answerCall, answerRumour, rest } from './life';
import { debate } from './study';
import { walkDay } from './walk';
import { settle } from './init';
import { border } from './neighbours';
import { pressAct } from './media';
import { meet } from './folk';
import { abroadAct } from './abroad';

/** The only door into the simulation. Every button in the game ends here. */
export function apply(s: GameState, a: Action): ActResult {
  if (!wellFormed(a)) return { ok: false, msg: 'That is not a move in this game.' };
  if (s.phase === 'over') return { ok: false, msg: 'This story has ended.' }; if (s.phase === 'formation' && a.t !== 'partner' && a.t !== 'claim') return { ok: false, msg: 'Form a government first.' };
  if (s.first === 1 && !FIRST.includes(a.t)) return { ok: false, msg: 'First, the tap.' }; if (s.first === 2 && a.t !== 'settle') return { ok: false, msg: 'Choose your name and your place first.' }; if (a.t === 'settle' && s.first !== 2) return { ok: false, msg: 'You have already begun.' };
  const d = describe(s, a); tag(s, 0); if (!d) { const r = route(s, a); if (r.ok) { s.actions++; trim(s); } return r; }
  const id = cause(s, d.k, d.text, d.from), n = s.news.length, log = s.log.at(-1); s.cur = id; let r: ActResult; try { r = route(s, a); } finally { s.cur = 0; } const born = tag(s, id), c = s.web.at(-1)!;
  if (r.ok) s.actions++; if (a.t === 'vote' || a.t === 'lobby') { const b = s.bills.find(x => x.id === a.billId); if (b && r.ok) (b.via ??= []).push(id); }
  if (c.id === id && !born && (!r.ok || (s.log.at(-1) === log && s.news.length === n && !['table', 'lobby', 'vote', 'withdraw'].includes(a.t)))) { s.web.pop(); s.causes--; } if (r.ok) trim(s); return r;
}
const FIRST: Action['t'][] = ['investigate', 'talk', 'table', 'lobby', 'vote', 'withdraw'];
function route(s: GameState, a: Action): ActResult {
  switch (a.t) {
    case 'investigate': return investigate(s, a); case 'talk': return talk(s, a); case 'table': return tableBill(s, a); case 'lobby': return lobby(s, a); case 'vote': return voteBill(s, a.billId); case 'ordinance': return ordinance(s, a.billId);
    case 'withdraw': { const b = s.bills.find(x => x.id === a.billId && x.status === 'tabled'); if (!b) return { ok: false, msg: 'That bill is not waiting for a vote.' }; b.status = 'withdrawn'; return { ok: true, msg: `"${b.title}" is withdrawn.` }; }
    case 'crisis': return answerCrisis(s, a.option, a.say); case 'call': return answerCall(s, a.id, a.option); case 'rumour': return answerRumour(s, a.id, a.how); case 'rest': return rest(s, a.how); case 'walk': return walkDay(s, a.billId); case 'press': return pressAct(s, a); case 'meet': return meet(s, a); case 'abroad': return abroadAct(s, a); case 'debate': return debate(s, a.picks); case 'settle': return settle(s, a); case 'offer': return answerOffer(s, a.how); case 'power': return usePower(s, a.id, a.arg); case 'budget': return setBudget(s, a.tax, a.outlay, a.alloc); case 'auction': return auction(s, a.amount, a.years, a.cut); case 'buyback': return buyback(s, a.id); case 'promise': return makePromise(s, a); case 'secret': return secretAct(s, a);
    case 'dig': return dig(s, a.pol); case 'expose': return exposeRival(s, a.pol); case 'smear': return smearRival(s, a.pol); case 'peace': return makePeace(s, a.pol); case 'court': return courtAct(s, a); case 'file': return fileAct(s, a); case 'filecheck': return checkFile(s, a.id, a.how); case 'contest': return contest(s, a.office, a.partyId); case 'campaign': return campaignAct(s, a.how); case 'partner': return partner(s, a.partyId, a.how); case 'claim': return claimOffice(s); case 'minister': return answerMinister(s, a.yes); case 'child': return answerChild(s, a.option);
    case 'join': return changeParty(s, a.partyId);
    case 'resign': if (s.me.role === 'opposition') return { ok: false, msg: 'You hold no office to resign from.' }; addStat(s, 'integrity', 3, 'You resigned'); loseOffice(s, 'You resigned'); return { ok: true, msg: 'The letter was one line. The car went back the same evening.' };
    case 'border': return border(s, a.q, a.out); case 'end': return endQuarter(s); case 'retire': if (s.challenge) return { ok: false, msg: 'A ranked challenge runs to its last quarter.' }; finish(s); return { ok: true, msg: 'You step back.' };
  }
}
function changeParty(s: GameState, id: string): ActResult {
  if (id === s.me.partyId) return { ok: false, msg: 'You are already there.' }; if (id !== 'ind' && !s.parties.some(p => p.id === id)) return { ok: false, msg: 'No such party.' }; if (s.campaign) return { ok: false, msg: 'Not in the middle of a race.' }; if (['mayor', 'cm', 'pm', 'president'].includes(s.me.role)) return { ok: false, msg: 'You lead this government. Resign first.' }; if (s.days < 2) return { ok: false, msg: 'Crossing over takes 2 working days.' };
  s.days -= 2; const from = partyInfo(s.me.partyId).name, wasInd = s.me.partyId === 'ind'; s.me.partyId = id; s.standing = Math.min(s.standing, 32); addStat(s, 'integrity', wasInd ? -2 : -8, `You left ${from}`); addGrp(s, s.me.tier, 'all', wasInd ? -.5 : -3, `You left ${from}`); if (s.house) for (const b of s.house.blocs) b.mood += b.partyId === id ? 9 : partyInfo(b.partyId).name === from ? -16 : 0; news(s, `${s.me.name} joins ${partyInfo(id).name}`, `They praised ${from} in this same hall eleven weeks ago.`, -.3);
  if ((s.me.role === 'mla' || s.me.role === 'mp' || s.me.role === 'minister') && !wasInd) { loseOffice(s, 'The Tenth Schedule took your seat because you changed party'); return { ok: true, msg: 'You crossed the floor. Under the Tenth Schedule you lose your seat, and must win it back.' }; } return { ok: true, msg: `You are now with ${partyInfo(id).name}. New friends count their spoons.` };
}
export const cloneState = (s: GameState): GameState => structuredClone(s);
/** Ranked checks: play the list of actions again from the start and see what score comes out. */
export function replay(setup: NewGame, actions: Action[]): { state: GameState; score: number; ok: boolean } { const s = newGame(setup); let ok = true; for (const a of actions) { const r = apply(s, a); if (!r.ok) ok = false; if (s.phase === 'over') break; } return { state: s, score: rankedScore(s).total, ok: ok && s.phase === 'over' }; }
