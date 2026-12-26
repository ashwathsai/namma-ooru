import type { ActResult, Action, DeskFile, GameState } from './types';
import { addGrp, addStat, applyFx, news } from './core';
import { chance, pick } from './rng';
import { FILES, type FileDef } from './content/story';

export const fileDef = (f: DeskFile): FileDef => FILES.find(x => x.id === f.def)!;
export const CHECKS: { id: string; name: string; text: string; days: number; find: number }[] = [
  { id: 'ask', name: 'Ask the government for information', text: 'Article 78. They must reply. They may reply vaguely.', days: 2, find: .4 },
  { id: 'counsel', name: 'Consult senior law officers', text: 'Learned, careful, and appointed by the government.', days: 2, find: .55 },
  { id: 'scholars', name: 'Hear citizens and former judges', text: 'Slow. They read the whole thing.', days: 4, find: .85 },
  { id: 'refer', name: 'Seek the Supreme Court\'s opinion', text: 'Article 143. Certain, slow, and it makes news.', days: 6, find: 1 },
];
export const fileActions = (d: FileDef): { how: 'assent' | 'return' | 'hold' | 'agree' | 'question'; name: string; text: string }[] => {
  const hold = { how: 'hold' as const, name: 'Hold and keep reading', text: 'No deadline is written. Everyone can still count days.' };
  if (d.kind === 'bill') return [{ how: 'assent', name: 'Give assent', text: 'It becomes law tonight.' }, { how: 'return', name: 'Return once, with reasons', text: 'Parliament must consider it again. If it comes back, you must assent.' }, hold];
  if (d.kind === 'moneybill') return [{ how: 'assent', name: 'Give assent', text: 'It becomes law tonight.' }, { how: 'question', name: 'Write to the Speaker about the certificate', text: 'You cannot return a money bill. You can ask, on record, whether it is one.' }, hold];
  return [{ how: 'agree', name: d.kind === 'formation' ? 'Invite the first claimant' : 'Accept the Cabinet\'s advice', text: d.kind === 'formation' ? 'Sworn in tomorrow.' : 'You sign, and history lists your name.' }, { how: 'question', name: d.kind === 'formation' ? 'Order a floor test in ten days' : 'Ask the Cabinet to reconsider', text: d.kind === 'formation' ? 'Let the House count itself.' : 'You may ask once. If the same advice returns, you must follow it.' }, hold];
};
export function newFiles(s: GameState): void {
  if (s.me.role !== 'president') return; const n = s.hard > 1 ? 4 : 3;
  for (let i = s.files.length; i < n; i++) { const used = new Set([...s.files.map(f => f.def), ...s.used.filter(x => x.startsWith('file:')).slice(-8).map(x => x.slice(5))]); const free = FILES.filter(f => !used.has(f.id)); if (!free.length) return; const d = pick(s, free); s.files.push({ id: 'f' + s.nextId++, def: d.id, flawed: chance(s, .52), checked: [], sentBack: false, turn: s.turn }); s.used.push('file:' + d.id); }
}
export function checkFile(s: GameState, id: string, how: string): ActResult {
  const f = s.files.find(x => x.id === id), c = CHECKS.find(x => x.id === how); if (!f || !c) return { ok: false, msg: 'That file is not on your desk.' }; if (f.checked.some(x => x.startsWith(how + '|'))) return { ok: false, msg: 'You have already asked them.' }; if (s.days < c.days) return { ok: false, msg: `That takes ${c.days} working days. You have ${s.days}.` };
  s.days -= c.days; const d = fileDef(f), found = chance(s, c.find), msg = found ? (f.flawed ? d.flaw : d.clean) : how === 'ask' ? 'The reply is four polite pages. It answers a question you did not ask.' : 'They see arguments on both sides, and list them.'; f.checked.push(`${how}|${found ? (f.flawed ? 'flaw' : 'clean') : 'none'}|${msg}`); if (how === 'refer') addStat(s, 'influence', -2, 'You sought the Supreme Court\'s opinion'); return { ok: true, msg };
}
export function fileAct(s: GameState, a: Extract<Action, { t: 'file' }>): ActResult {
  const f = s.files.find(x => x.id === a.id); if (!f) return { ok: false, msg: 'That file is not on your desk.' }; const d = fileDef(f), gone = () => { s.files = s.files.filter(x => x !== f); }, title = d.title;
  if (!fileActions(d).some(x => x.how === a.how)) return { ok: false, msg: a.how === 'return' ? 'The Constitution does not let you return this kind of file.' : 'That is not possible with this file.' };
  if (a.how === 'hold') return { ok: true, msg: 'It stays on the left side of your desk. Delay is also a decision after a while.' };
  if (f.sentBack && (a.how === 'return' || a.how === 'question')) return { ok: false, msg: 'You have asked once. The Constitution does not allow a second time.' };
  if (s.days < 1) return { ok: false, msg: 'No working days left this quarter.' };
  if (a.how === 'assent' || a.how === 'agree') {
    s.days--; gone(); if (f.sentBack) { applyFx(s, d.good, `${title} came into force`, 'union', .7); return { ok: true, msg: 'It came back unchanged, so the Constitution leaves you one answer. Your objections are on record for the next court.' }; }
    if (f.flawed) { addStat(s, 'constitution', -9, `You signed "${title}" with this inside: ${d.flaw}`); addGrp(s, 'union', 'all', -2.4, `You signed "${title}"`); addStat(s, 'integrity', -3, `You signed "${title}"`); s.delayed.push({ due: s.turn + 3, tier: 'union', fx: { constitution: -2, grp: { all: -1.5 } }, why: `The Supreme Court struck down part of "${title}"` }); news(s, `President signs: ${title}`, `Lawyers point to one line. ${d.flaw}`, -.5); return { ok: true, msg: `Signed. By evening the lawyers had found it: ${d.flaw}` }; }
    addStat(s, 'constitution', 1.5, `You signed a sound file: "${title}"`); addGrp(s, 'union', 'all', 1.3, `You signed "${title}"`); applyFx(s, { ...d.good, grp: d.pop }, `"${title}" came into force`, 'union', .8); news(s, `President signs: ${title}`, d.clean, .3); return { ok: true, msg: `Signed. ${d.clean}` };
  }
  s.days--; if (!f.flawed) { gone(); addStat(s, 'constitution', -5, `You sent back a sound file: "${title}"`); addStat(s, 'influence', -6, `You sent back "${title}"`); applyFx(s, d.good, `"${title}" came into force after a delay`, 'union', .5); news(s, `President returns ${title}`, 'The government reads out the clause you had missed. It is perfectly legal.', -.3); return { ok: true, msg: `It came back in a week with one highlighted line: ${d.clean} You had not checked.` }; }
  addStat(s, 'constitution', 6, `You stopped "${title}": ${d.flaw}`); addStat(s, 'integrity', 3, `You sent back "${title}" with reasons`); addStat(s, 'influence', -3, 'The government is annoyed with you'); addGrp(s, 'union', 'all', 2, `You sent back "${title}" with reasons`);
  if (chance(s, .3)) { f.sentBack = true; f.checked.push('back|flaw|Returned to you unchanged.'); news(s, `Government resubmits ${title} unchanged`, 'The President has asked once. The Constitution does not allow a second time.', -.2); return { ok: true, msg: 'They passed it again without changing a comma. You must now sign. Your letter with reasons is public.' }; }
  gone(); s.delayed.push({ due: s.turn + 1, tier: 'union', fx: d.good, why: `"${title}" was corrected and came into force` }); news(s, `${title} withdrawn for correction`, `The President's letter was two paragraphs long. ${d.flaw}`, .5); return { ok: true, msg: `Two paragraphs from you, and the line is gone. ${d.flaw}` };
}
export function tickPresident(s: GameState): void {
  if (s.me.role !== 'president') return; for (const f of s.files) if (s.turn - f.turn >= 2) addStat(s, 'constitution', -1.5, `"${fileDef(f).title}" has waited ${s.turn - f.turn} quarters on your desk`); s.constitution += (55 - s.constitution) * .02;
}
