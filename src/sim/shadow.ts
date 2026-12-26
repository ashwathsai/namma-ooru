import { during } from './cause';
import { startRumour } from './life';
import type { ActResult, Action, GameState, Politician, Secret } from './types';
import { addGrp, addStat, applyFx, childMark, clamp, money, newId, news, note, partyInfo, polById, unit } from './core';
import { chance, int, pick, range } from './rng';
import { OFFERS, COMPANIES } from './content/story';
import { loseOffice } from './career';

/** Corruption, secrets, leaks, smears. Everything here is about invented people and companies. */
export function newSecret(s: GameState, owner: string, title: string, amount: number, heat: number): Secret { const x: Secret = { id: newId(s, 'x'), owner, title, turn: s.turn, amount, heat: clamp(heat), out: false }; s.secrets.push(x); return x; }
export const mySecrets = (s: GameState) => s.secrets.filter(x => x.owner === 'me' && !x.out);
export const leakChance = (s: GameState, x: Secret) => clamp(x.heat / 100 * (.035 + s.press / 760), 0, .5);

export function maybeOffer(s: GameState): void {
  if (s.offer || s.me.role === 'president' || !chance(s, s.me.role === 'opposition' ? .1 : .3)) return;
  const fits = OFFERS.filter(o => o.tiers.includes(s.me.tier) && !s.used.includes('offer:' + o.id)); if (!fits.length) return;
  const o = pick(s, fits); s.offer = { def: o.id, company: pick(s, COMPANIES), amount: o.amount * unit(s) * range(s, .8, 1.3) };
}
export function answerOffer(s: GameState, how: 'accept' | 'refuse' | 'report'): ActResult {
  const f = s.offer; if (!f) return { ok: false, msg: 'Nobody is offering anything.' }; const d = OFFERS.find(o => o.id === f.def)!;
  if (how === 'report' && s.days < 2) return { ok: false, msg: 'A trap takes 2 working days to set.' };
  s.offer = null;
  if (how === 'accept') {
    s.black += f.amount; s.stats.bribesTaken++; note(s, 'Unaccounted cash', f.amount, d.title, 'cr'); applyFx(s, d.take, d.takeWhy); s.delayed.push({ due: s.turn + d.later.in, tier: s.me.tier, fx: d.later.fx, why: d.later.why });
    newSecret(s, 'me', d.title, f.amount, d.heat + (s.me.tier === 'village' ? 6 : 0)); addStat(s, 'standing', 3, 'Your side likes a flexible person'); if (s.child && !s.child.rival) s.child.log.push({ turn: s.turn, text: `Later, I learned about "${d.title.toLowerCase()}".`, delta: 0 });
    return { ok: true, msg: `${money(f.amount)} in unaccounted cash. ${f.company} will never write your name down. They will never forget it either.` };
  }
  s.stats.bribesRefused++;
  if (how === 'refuse') { applyFx(s, d.refuse, `You refused ${f.company}`); addStat(s, 'integrity', 2, `You refused ${f.company}`); return { ok: true, msg: `You said no. ${f.company} smiles, stands up, and goes to the next office.` }; }
  s.days -= 2;
  if (chance(s, .62)) {
    addStat(s, 'integrity', 7, `You trapped ${f.company}`); addGrp(s, s.me.tier, 'all', 2.5, `You trapped ${f.company}`); s.areas[s.me.tier].leak = clamp(s.areas[s.me.tier].leak - .015, .06, .6); addStat(s, 'standing', -5, 'Donors are nervous around you');
    news(s, `${f.company} agent caught with marked notes`, 'The official who called the vigilance office was the one being bribed.', .7);
    s.delayed.push({ due: s.turn + int(s, 1, 2), tier: s.me.tier, fx: { grp: { all: -3 }, press: 3 }, why: `${f.company} paid for a smear campaign against you` });
    return { ok: true, msg: 'The marked notes were in his bag. He asked for a glass of water, then for a lawyer.' };
  }
  addStat(s, 'integrity', 3, `You reported ${f.company}`); addStat(s, 'standing', -6, 'You reported a donor and the case went nowhere');
  return { ok: true, msg: 'He was warned. The bag held sweets. You kept your honesty and lost some friends.' };
}
export function secretAct(s: GameState, a: Extract<Action, { t: 'secret' }>): ActResult {
  const mine = mySecrets(s);
  if (a.how === 'launder') {
    if (s.black <= 0) return { ok: false, msg: 'There is no unaccounted cash to move.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
    s.days--; const got = s.black * .6; s.funds += got; newSecret(s, 'me', 'Cash moved into party funds through a shell donor', s.black, 27); s.black = 0; return { ok: true, msg: `${money(got)} reached the campaign fund. The rest stayed with the people who moved it.` };
  }
  const x = mine.find(m => m.id === a.id); if (!x) return { ok: false, msg: 'That is not a secret of yours.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  if (a.how === 'cover') {
    const cost = unit(s) * .35; if (s.black + s.funds < cost) return { ok: false, msg: `Keeping people quiet costs ${money(cost)}.` };
    s.days--; const fromBlack = Math.min(s.black, cost); s.black -= fromBlack; s.funds -= cost - fromBlack; x.heat = clamp(x.heat - 15);
    if (chance(s, .2)) { newSecret(s, 'me', `You paid to bury "${x.title}"`, cost, 34); return { ok: true, msg: 'The file is gone. The clerk who burned it kept a photo.' }; } return { ok: true, msg: 'A file was misplaced. A witness moved to another city. It is quieter now.' };
  }
  s.days--; x.out = true; addStat(s, 'integrity', -5, `You confessed: ${x.title}`); addGrp(s, s.me.tier, 'all', -5, `You confessed: ${x.title}`); addStat(s, 'standing', -8, 'Your confession frightened your own side'); openCorruptionCase(s, x, -30); s.black = Math.max(0, s.black - x.amount);
  if (s.child) childMark(s, 'You stood up and admitted what you did.', 9);
  news(s, 'Leader confesses before anyone asked', `"${x.title}". The money has been returned. The case will still be heard.`, -.1); return { ok: true, msg: 'You said it yourself, into a microphone, before anyone else could. The court will count that.' };
}
export function openCorruptionCase(s: GameState, x: Secret, extra = 0): void { s.cases.push({ id: newId(s, 'c'), kind: 'corruption', title: `Inquiry: ${x.title}`, text: s.me.tier === 'union' ? 'The Lokpal has ordered an inquiry.' : 'The Lokayukta has ordered an inquiry.', stage: 1, due: s.turn + 2, strength: clamp(x.heat + 26 + extra), secretId: x.id, tried: [], status: 'open', opened: s.turn }); }
export function expose(s: GameState, x: Secret, how: string): void {
  during(s, 'event', [x.c, s.cur], `Caught: ${x.title}`, () => {
  x.out = true; s.stats.caught++; const T = s.me.tier;
  addStat(s, 'integrity', -19, `Caught: ${x.title}`); addGrp(s, T, 'all', -8, `Caught: ${x.title}`); addStat(s, 'standing', -10, `Caught: ${x.title}`); addStat(s, 'press', 10, 'The press smells more'); for (const y of mySecrets(s)) y.heat = clamp(y.heat - 8, 6, 100);
  openCorruptionCase(s, x); if (s.child) childMark(s, `I read about "${x.title.toLowerCase()}" in the newspaper.`, -13);
  news(s, 'The documents are real', `${how} "${x.title}", ${money(x.amount)}. An inquiry has been ordered.`, -1);
  if (s.me.role === 'minister' && s.standing < 45) loseOffice(s, 'The head of government asked for your resignation after the leak');
  });
}
export function tickSecrets(s: GameState): void {
  for (const x of mySecrets(s)) { if (chance(s, leakChance(s, x))) { expose(s, x, pick(s, ['A driver kept a diary.', 'A bank clerk noticed the pattern.', 'An auditor asked one question too many.', 'Your own ally sent the file.', 'A courier was stopped with the wrong bag.'])); break; } x.heat = clamp(x.heat + range(s, -2.5, 1.2), 6, 100); }
  s.press = clamp(s.press + (34 - s.press) * .1); if (s.secrets.length > 60) s.secrets = s.secrets.filter(x => !x.out || s.turn - x.turn < 40);
}

/* ---------- Rivals ---------- */
export const rivals = (s: GameState): Politician[] => { const ids = new Set(s.parties.map(p => p.leaderId)); if (s.child?.polId) ids.add(s.child.polId); return s.pols.filter(p => ids.has(p.id) && p.id !== 'me'); };
export function dig(s: GameState, id: string): ActResult {
  const p = polById(s, id); if (!p) return { ok: false, msg: 'Nobody by that name.' }; if (s.days < 2) return { ok: false, msg: 'Looking through records takes 2 working days.' }; if (p.ruined) return { ok: false, msg: `${p.name} is already finished.` };
  s.days -= 2; if (p.dirt < 22) { p.grudge = clamp(p.grudge + 6); return { ok: true, msg: `You checked land records, bank letters and three cousins. ${p.name} is clean. That is information too.` }; }
  p.dirtKnown = clamp(p.dirtKnown + range(s, 20, 42) * (s.me.background === 'lawyer' ? 1.25 : 1)); return { ok: true, msg: p.dirtKnown >= 50 ? `You have enough on ${p.name}: a hospital that was billed and never built.` : `A name on a land deed near ${p.name}. Not enough yet.` };
}
export function exposeRival(s: GameState, id: string): ActResult {
  const p = polById(s, id); if (!p) return { ok: false, msg: 'Nobody by that name.' }; if (p.dirtKnown < 50) return { ok: false, msg: 'You need proof first. Without it, this is a smear.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  s.days--; p.ruined = true; p.grudge = 100; p.skill = Math.max(10, p.skill - 28); addStat(s, 'integrity', 5, `You exposed ${p.name} with documents`); addGrp(s, s.me.tier, 'all', 3, `You exposed ${p.name} with documents`); addStat(s, 'influence', 5, `You exposed ${p.name}`);
  const party = s.parties.find(x => x.id === p.partyId); if (party) { party.vote = Math.max(.05, party.vote - .035); party.mood -= 14; } if (s.house) for (const b of s.house.blocs) if (b.partyId === p.partyId) b.mood = clamp(b.mood - 9, -60, 60);
  if (s.child?.polId === id) childMark(s, 'You published my mistakes with proof. They were my mistakes.', -5);
  news(s, `${p.name} named in documents`, `Bills, deeds and dates. ${partyInfo(p.partyId).name} calls it a conspiracy and declines to say which page is wrong.`, .3); return { ok: true, msg: `Every page was true. ${p.name} did not come to the evening debate.` };
}
export function smearRival(s: GameState, id: string): ActResult {
  const p = polById(s, id); if (!p) return { ok: false, msg: 'Nobody by that name.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  s.days--; p.skill = Math.max(12, p.skill - 9); p.grudge = clamp(p.grudge + 32); if (s.campaign) s.campaign.momentum += 2.2; addStat(s, 'integrity', -4, `You spread a false story about ${p.name}`); newSecret(s, 'me', `You paid for a false story about ${p.name}`, unit(s) * .2, 25);
  if (s.child?.polId === id) childMark(s, 'You lied about me. You have known me since I was nine.', -20);
  if (chance(s, .36)) { s.cases.push({ id: newId(s, 'c'), kind: 'defamation', title: `${p.name} sues you`, text: 'They want an apology, damages, and your phone records.', stage: 1, due: s.turn + int(s, 2, 4), strength: 66, tried: [], status: 'open', opened: s.turn }); return { ok: true, msg: `The story ran for three days. On the fourth, ${p.name} filed a case.` }; }
  return { ok: true, msg: `The story ran for three days. ${p.name} looked tired on television.` };
}
export function makePeace(s: GameState, id: string): ActResult {
  const p = polById(s, id); if (!p) return { ok: false, msg: 'Nobody by that name.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' }; if (s.influence < 5) return { ok: false, msg: 'You need 5 influence.' };
  s.days--; addStat(s, 'influence', -5, `You made peace with ${p.name}`); p.grudge = clamp(p.grudge - 40); const party = s.parties.find(x => x.id === p.partyId); if (party) party.mood = clamp(party.mood + 8, -60, 60);
  if (s.child?.polId === id) { s.child.peace++; childMark(s, 'You came to see me without a camera.', 10); return { ok: true, msg: `${p.name} makes the tea the way their mother did. You talk until the streetlights come on.` }; }
  return { ok: true, msg: `You and ${p.name} are seen laughing at a wedding. Both parties issue clarifications.` };
}
export function tickRivals(s: GameState): void {
  s.smear = s.smear && s.turn - s.smear.turn < 2 ? s.smear : null; if (s.me.role === 'president') return;
  const list = rivals(s).filter(p => p.partyId !== s.me.partyId && !p.ruined); if (!list.length) return; const p = list.reduce((a, b) => b.grudge > a.grudge ? b : a);
  if (chance(s, .07 + p.grudge / 420 + (s.campaign ? .12 : 0) + (s.hard - 1) * .04)) {
    const loss = range(s, 1.2, 2.6); during(s, 'event', [], `${p.name} spread a false story about you`, () => { addGrp(s, s.me.tier, 'all', -loss, `${p.name} spread a false story about you`); s.smear = { turn: s.turn, loss, by: p.name }; startRumour(s, 'smear', p.name);
    news(s, 'Old photo, new caption', `A picture of you at a wedding is shared as a picture of you taking money. It began with accounts close to ${p.name}.`, -.6); }, false);
  }
  p.grudge = clamp(p.grudge * .96);
}
