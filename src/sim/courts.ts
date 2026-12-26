import { during } from './cause';
import type { ActResult, Action, CourtCase, GameState } from './types';
import { addGrp, addStat, applyFx, childMark, clamp, money, news, note, unit } from './core';
import { chance } from './rng';
import { clauseById } from './content/clauses';
import { loseOffice } from './career';

export const loseChance = (c: CourtCase) => c.kind === 'pil' ? clamp((100 - c.strength) / 100, .08, .92) : clamp((c.strength - 12) / 90, .04, .95);
export function courtAct(s: GameState, a: Extract<Action, { t: 'court' }>): ActResult {
  const c = s.cases.find(x => x.id === a.id && x.status === 'open'); if (!c) return { ok: false, msg: 'That case is closed.' }; if (c.tried.includes(a.how + c.stage)) return { ok: false, msg: 'You have already done that at this stage.' };
  const d = c.kind === 'pil' ? 1 : -1;
  switch (a.how) {
    case 'counsel': { const cost = unit(s) * .3; if (s.funds < cost) return { ok: false, msg: `Senior counsel costs ${money(cost)}. Your fund has ${money(s.funds)}.` }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' }; s.days--; s.funds -= cost; c.strength = clamp(c.strength + d * 14); c.tried.push('counsel' + c.stage); return { ok: true, msg: 'She read the file once, closed it, and asked the question you had been avoiding.' }; }
    case 'cooperate': if (s.days < 2) return { ok: false, msg: 'Preparing the papers takes 2 working days.' }; s.days -= 2; c.strength = clamp(c.strength + d * 8); addStat(s, 'integrity', 3, 'You handed over every paper the court asked for'); c.tried.push('cooperate' + c.stage); return { ok: true, msg: 'Eleven cartons, indexed. The judge noticed the index.' };
    case 'delay': if (c.tried.filter(x => x.startsWith('delay')).length > 1) return { ok: false, msg: 'The judge refuses another adjournment.' }; c.due += 2; c.tried.push('delay' + c.stage); addStat(s, 'integrity', -2, 'You asked for another adjournment'); addStat(s, 'press', 3, 'Your adjournments are being counted'); return { ok: true, msg: 'Adjourned by two quarters. Your lawyer had a wedding. It was the lawyer\'s third wedding this year.' };
    case 'amend': {
      const b = s.bills.find(x => x.id === c.billId); if (c.kind !== 'bill' || !b) return { ok: false, msg: 'Only a challenged law can be amended.' }; if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' }; s.days--;
      const w = [...b.clauses].sort((x, y) => clauseById(y.id).legal - clauseById(x.id).legal)[0]!, name = clauseById(w.id).name; b.dropped.push(w.id); b.clauses = b.clauses.filter(x => x !== w); const whys = clauseById(w.id).later.map(l => l.why); s.delayed = s.delayed.filter(x => x.billId !== b.id || !whys.some(y => x.why.startsWith(y)));
      c.status = 'settled'; c.outcome = `"${name}" was dropped. The rest of the law stands.`; addStat(s, 'influence', -3, `You dropped "${name}" to end a court case`); return { ok: true, msg: c.outcome };
    }
  }
}
export function tickCourts(s: GameState): void {
  for (const c of s.cases) {
    if (c.status !== 'open' || c.due > s.turn) continue; const lost = chance(s, loseChance(c)); during(s, 'court', [s.bills.find(x => x.id === c.billId)?.via?.at(-1), c.c], `The court decided: ${c.title}`, () => {
    if (c.kind === 'bill') {
      const b = s.bills.find(x => x.id === c.billId); c.status = lost ? 'lost' : 'won';
      if (lost && b) { b.status = 'struck'; s.delayed = s.delayed.filter(d => d.billId !== b.id); s.budgets[b.tier].recurring = s.budgets[b.tier].recurring.filter(r => r.id !== b.id); addStat(s, 'influence', -6, `The court struck down "${b.title}"`); addGrp(s, s.me.tier, 'all', -2, `The court struck down "${b.title}"`); c.outcome = 'Struck down. Effects that had not begun will never begin. Money already spent is gone.'; news(s, `Court strikes down ${b.title}`, 'The bench said good intentions do not widen the law.', -.6); }
      else { c.outcome = 'Upheld. The law stands.'; addStat(s, 'influence', 3, `The court upheld "${b?.title ?? 'your law'}"`); addStat(s, 'constitution', 1, 'A law of yours passed the court\'s test'); news(s, `Court upholds ${b?.title ?? 'the law'}`, 'The petition was dismissed with costs.', .4); }
    } else if (c.kind === 'corruption') {
      if (c.stage === 1) { if (lost || c.strength > 55) { c.stage = 2; c.due = s.turn + 3; c.title = c.title.replace('Inquiry', 'Trial'); c.text = 'Charges are framed. A special court will hear the case.'; addStat(s, 'integrity', -4, 'Charges were framed against you'); news(s, 'Charges framed', 'The special court has set dates. The accused says the law will take its course. It will.', -.6); } else { c.status = 'won'; c.outcome = 'The inquiry found too little to go to trial.'; addStat(s, 'integrity', 4, 'The inquiry closed without charges'); } }
      else if (lost) {
        c.status = 'lost'; c.outcome = 'Convicted. You cannot contest an election for six years.'; s.me.banned = s.turn + 24; for (const o of s.cases) if (o !== c && o.kind === 'corruption' && o.status === 'open') { o.status = 'settled'; o.outcome = 'Heard together with the main case.'; } for (const x of s.secrets) if (x.owner === 'me') x.heat *= .4; s.black = 0; s.funds *= .5; addStat(s, 'integrity', -22, 'A court convicted you'); addGrp(s, s.me.tier, 'all', -10, 'A court convicted you'); if (s.child) childMark(s, 'You were convicted. My mother switched the radio off.', -16);
        news(s, 'Guilty', 'The Representation of the People Act bars the convicted leader from contesting. Supporters broke chairs. The chairs were rented.', -1); loseOffice(s, 'A conviction removed you from office');
      } else { c.status = 'won'; c.outcome = 'Acquitted.'; addStat(s, 'integrity', 9, 'The court acquitted you'); addGrp(s, s.me.tier, 'all', 3, 'The court acquitted you'); news(s, 'Acquitted', 'The judge called the evidence "a suspicion wearing a suit".', .4); }
    } else if (c.kind === 'pil') {
      if (lost) { c.status = 'lost'; c.outcome = 'Dismissed. The bench said it was policy, not law.'; addStat(s, 'influence', -3, 'Your public interest case was dismissed'); }
      else { c.status = 'won'; c.outcome = 'The court ordered the government to act and report back every month.'; applyFx(s, { grp: { all: 5 }, influence: 7, integrity: 3, svc: { water: 3, health: 3, nature: 3 } }, 'You won a public interest case'); news(s, 'Court orders government to act', 'The petition came from the opposition benches. The repairs begin on Monday.', .5); }
    } else if (lost) { c.status = 'lost'; const fine = unit(s) * .8; s.funds = Math.max(0, s.funds - fine); c.outcome = `You must apologise and pay ${money(fine)}.`; addStat(s, 'integrity', -7, 'A court found you spread a lie'); note(s, 'Campaign fund', -fine, 'Defamation damages', 'cr'); }
    else { c.status = 'won'; c.outcome = 'The defamation case failed.'; }
    });
  }
  if (s.cases.length > 30) s.cases = s.cases.filter(c => c.status === 'open' || s.turn - c.opened < 24);
}
