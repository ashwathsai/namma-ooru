import { SERVICES, SERVICE_NAME, type GameState, type LogLine, type Rumour } from '../sim/types';
import { powersOf, roleName } from '../sim/content/local';
import { problemById } from '../sim/content/problems';
import { money, trust } from '../sim/core';
import { blocName } from '../sim/house';
import { powersFor, powerBlock } from '../sim/powers';
import { callText, inTrouble } from '../sim/life';
import { chiefRival, debateQuestions, habitById } from '../sim/study';
import { readPlan } from '../sim/crisis';
import { causeOf } from '../sim/cause';
import { ideaBox } from './lawdesk';
import { act, days, esc, go, meter, n0, pct, portrait, services, signed, tone } from './html';
import { lookFor } from '../world/people';
import { icon } from './icons';
import type { App } from './app';

/** The numbers a choice just moved, biggest first. Every choice shows these. */
export function changes(lines: LogLine[], max = 8): string {
  const by = new Map<string, { what: string; d: number; unit?: string }>(); for (const l of lines) { const x = by.get(l.what) ?? { what: l.what, d: 0, unit: l.unit }; x.d += l.delta; by.set(l.what, x); } const L = [...by.values()].filter(x => Math.abs(x.d) >= .3).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, max), down = /Waste|Press|Stress/;
  return L.length ? `<ul class="moved">${L.map(x => `<li><span>${esc(x.what.replace('Support: ', 'Support, '))}</span><b class="${x.d * (down.test(x.what) ? -1 : 1) >= 0 ? 'good' : 'bad'}">${x.unit === 'cr' ? money(x.d) : signed(x.d)}</b></li>`).join('')}</ul>` : '';
}
/* ---------- Today ---------- */
export function desk(a: App): string {
  const s = a.s, todo = a.todo().filter(x => !/^show:(call|rumour):/.test(x.do)), top = todo.slice(0, 3), rest = todo.slice(3), g = s.areas[s.me.tier], t = trust(s);
  return `<div class="split w"><section><h3>${top.length ? 'What matters today' : 'Nothing is on fire'}</h3>${top.length ? `<ol class="today">${top.map(x => `<li class="${x.hot ? 'hot' : ''}">${icon(x.ic, 24)}<span><b>${esc(x.t)}</b><span class="sm">${esc(x.d)}</span></span>${go(x.b ?? 'Open', x.do, x.hot ? 'g' : 'p')}</li>`).join('')}</ol>` : '<p class="mut">Walk around and ask why.</p>'}${rest.length ? `<details><summary>${rest.length} more thing${rest.length > 1 ? 's' : ''} waiting</summary><ul class="list">${rest.map(x => `<li class="line c"><span><b>${esc(x.t)}</b><br><span class="sm mut">${esc(x.d)}</span></span>${go(x.b ?? 'Open', x.do)}</li>`).join('')}</ul></details>` : ''}
  ${phone(s)}${rumours(s)}${rival(s)}</section>
  <section><h3>${esc(a.areaName())}</h3><div class="svc"><b>Trust in you</b>${meter(t, tone(t))}<b class="r">${n0(t)}</b></div><p class="sm mut">${mood(s)}</p>
  <h3>You</h3>${you(s)}
  <details open><summary>Services</summary>${services(g.services)}<p class="sm mut">People expect about ${n0(g.expect)}. Below that, trust falls even when nothing gets worse. About ${pct(g.leak)} of public money here is stolen or wasted.</p></details>
  <details><summary>Your standing and money</summary>${[['Integrity', s.integrity], ['Influence', s.influence], ['Standing in your party', s.standing], ['Press digging into you', s.press]].map(([l, v]) => `<div class="svc"><span>${l}</span>${meter(v as number, l === 'Press digging into you' ? ((v as number) > 50 ? 'bad' : '') : tone(v as number))}<b class="r">${n0(v as number)}</b></div>`).join('')}${s.me.role === 'president' ? `<div class="svc"><span>Constitution</span>${meter(s.constitution)}<b class="r">${n0(s.constitution)}</b></div>` : ''}<div class="tags"><span>Campaign fund <b>${money(s.funds)}</b></span>${s.black > 0 ? `<span>Unaccounted cash <b class="bad">${money(s.black)}</b></span>` : ''}</div></details>
  <details><summary>What a ${esc(roleName(s))} can do</summary><p class="sm mut">${esc(powersOf(s).power)} ${esc(powersOf(s).limit)}</p>${powers(a)}</details></section></div>`;
}
const mood = (s: GameState) => { const v = s.areas[s.me.tier].groups, k = Object.entries(v).sort((a, b) => a[1] - b[1]), lo = k[0]!, hi = k.at(-1)!, hard = inTrouble(s); return `Warmest with ${hi[0]} (${n0(hi[1])}), coldest with ${lo[0]} (${n0(lo[1])}). About ${n0(hard * 100)} in 100 families cannot get through the month without borrowing.`; };
function powers(a: App): string {
  const s = a.s; return `<ul class="list">${powersFor(s).map(p => { const no = powerBlock(s, p), ch = a.ui.pow[p.id] ?? ''; let sel = ''; if (p.pick) { const op: [string, string][] = p.pick === 'service' ? SERVICES.map(k => [k, SERVICE_NAME[k]]) : p.pick === 'problem' ? s.problems.filter(x => x.status === 'open' && x.tier === s.me.tier).map(x => [x.id, problemById(x.def).title]) : (s.house?.blocs ?? []).map(b => [b.id, `${blocName(s, b)} (${b.seats})`]); sel = op.length ? `<select data-in="pow.${p.id}" aria-label="${esc(p.name)}: choose">${op.map(([v, l]) => `<option value="${v}"${v === ch ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''; } const arg = p.pick ? (ch || (p.pick === 'service' ? SERVICES[0] : p.pick === 'problem' ? s.problems.find(x => x.status === 'open' && x.tier === s.me.tier)?.id : s.house?.blocs[0]?.id)) : undefined;
    return `<li><div class="line c"><span><b>${esc(p.name)}</b><br><span class="sm mut">${esc(p.text)}</span>${no ? `<br><span class="sm warn">${esc(no)}</span>` : ''}</span>${no ? go('Do it', '', '', true) : act('Do it', { t: 'power', id: p.id, arg }, { small: days(p.days) })}</div>${sel && !no ? `<div style="margin-top:7px">${sel}</div>` : ''}</li>`; }).join('')}</ul>`;
}
const tired = (v: number) => v >= 82 ? 'You are close to collapse. You lose 2 working days each quarter.' : v > 66 ? 'You are worn out. You lose 1 working day each quarter.' : v > 40 ? 'Tired, and still working.' : 'Rested.';
function you(s: GameState): string {
  const n = (k: string) => s.used.filter(x => x === k).length; return `<div class="svc"><span>Stress</span>${meter(s.stress, s.stress > 66 ? 'bad' : s.stress > 40 ? 'warn' : 'good')}<b class="r">${n0(s.stress)}</b></div><div class="svc"><span>Family</span>${meter(s.family, tone(s.family))}<b class="r">${n0(s.family)}</b></div><p class="sm mut">${tired(s.stress)}</p><div class="bs">${act('Sleep', { t: 'rest', how: 'rest' }, { small: '1 day', off: s.days < 1 || n('rest') >= 2 ? (s.days < 1 ? 'no days' : 'enough') : '' })}${act('Go home', { t: 'rest', how: 'home' }, { small: '1 day', off: s.days < 1 || n('home') >= 2 ? (s.days < 1 ? 'no days' : 'enough') : '' })}${act('Work nights', { t: 'rest', how: 'late' }, { small: '+2 days, +17 stress', off: s.used.includes('late') ? 'done' : '' })}</div>`;
}
/* ---------- The phone ---------- */
const phone = (s: GameState) => s.calls.length ? `<h3>Your phone is ringing</h3><ul class="list">${s.calls.map(c => `<li class="line c"><span class="who">${icon('phone', 22)}<span><b>${esc(c.from)}</b><br><span class="sm mut">If you do not pick up this quarter, they will remember.</span></span></span>${go('Pick up', `show:call:${c.id}`, 'g')}</li>`).join('')}</ul>` : '';
export function callCard(a: App, id: string): string {
  const s = a.s, c = s.calls.find(x => x.id === id); if (!c) return `<p class="say">The line is dead.</p><div class="bs">${go('Close', 'close')}</div>`; const T = callText(s, c.def), age = /mother|father|grand/i.test(T.from) ? 62 : /child|{k}/i.test(T.from) ? 11 : 38, g = /mother|sister|wife|aunt|daughter/i.test(T.from) ? 'f' : /father|brother|uncle|son|cousin/i.test(T.from) ? 'm' : s.seed % 2 ? 'f' : 'm';
  return `<div class="caller">${portrait(lookFor(s.seed % 900 + T.from.length * 31, g, age), 72)}<p class="say">${esc(T.text)}</p></div><div class="picks">${T.def.a.map((o, i) => `<button class="pick" data-act="${esc(JSON.stringify({ t: 'call', id, option: i }))}"${(o.days ?? 0) > s.days ? ' disabled' : ''}><span class="line"><span class="t">${esc(T.say(o.label))}</span><span class="sm nw">${o.days ? days(o.days) : ''}</span></span></button>`).join('')}</div><div class="bs">${go('Let it ring for now', 'close')}</div>`;
}
/* ---------- Rumours ---------- */
const HOWTO: { how: 'facts' | 'own' | 'meet' | 'trace' | 'joke'; name: string; text: string; days: number }[] = [
  { how: 'facts', name: 'Show papers', text: 'Works if you are telling the truth. Backfires badly if you are not.', days: 1 }, { how: 'own', name: 'Admit it', text: 'Ends a true story quickly. Makes a false one worse.', days: 0 }, { how: 'meet', name: 'Sit in the open and take questions', text: 'Slow, and it calms every rumour at once.', days: 2 }, { how: 'joke', name: 'Post your own joke about it', text: 'Can beat the clip. Can become a second clip.', days: 0 }, { how: 'trace', name: 'Find who started it', text: 'Costs 3 influence. You may learn whose phone it was.', days: 1 },
];
const rumours = (s: GameState) => s.rumours.length ? `<h3>What people are saying</h3><ul class="list">${s.rumours.map(r => `<li class="line c"><span><b>"${esc(r.text)}"</b><br><span class="sm mut">${r.video ? 'A clip on every phone. ' : ''}${n0(r.belief)} in 100 believe it.</span></span>${go('Answer', `show:rumour:${r.id}`, r.belief > 40 ? 'g' : '')}</li>`).join('')}</ul>` : '';
export function rumourCard(a: App, id: string): string {
  const s = a.s, r: Rumour | undefined = s.rumours.find(x => x.id === id); if (!r) return `<p class="say">Nobody is saying that any more.</p><div class="bs">${go('Close', 'close')}</div>`;
  return `<p class="say">"${esc(r.text)}."</p><div class="svc"><span>People who believe it</span>${meter(r.belief, r.belief > 40 ? 'bad' : 'warn')}<b class="r">${n0(r.belief)}</b></div><p class="note ${r.real ? 'red' : 'ok'}"><b>${r.real ? 'You know there is something in it.' : 'You know it is not true.'}</b> ${r.real ? 'Denying it can be proved wrong.' : 'That does not stop it.'}</p>${r.by ? `<p class="sm">It started from the office of <b>${esc(r.by)}</b>.</p>` : ''}<div class="picks">${HOWTO.map(h => { const used = r.tried.includes(h.how), no = used || s.days < h.days || (h.how === 'trace' && s.influence < 3); return `<button class="pick" data-act="${esc(JSON.stringify({ t: 'rumour', id, how: h.how }))}"${no ? ' disabled' : ''}><span class="line"><span class="t">${h.name}</span><span class="sm nw">${used ? 'Done' : h.days ? days(h.days) : 'No days'}</span></span><p>${h.text}</p></button>`; }).join('')}</div><div class="bs">${go('Let it run', 'close')}</div>`;
}
/* ---------- The rival's file on you ---------- */
function rival(s: GameState): string {
  const p = chiefRival(s), h = habitById(s.study.habit), S = s.study; if (!p || s.me.role === 'president' || (!h && !S.guess)) return '';
  return `<h3>What ${esc(p.name)} knows about you</h3>${h ? `<p><b>${esc(h.name)}.</b> They say it like this: "${esc(h.line)}"</p><p class="sm"><b>How to break it:</b> ${esc(h.cure)}</p>` : '<p class="mut">No clear habit yet. They are still watching.</p>'}${S.guess ? `<p class="sm">They expect your next bill to be about <b>${SERVICE_NAME[S.guess].toLowerCase()}</b> and are preparing for it. Surprise them and the house warms to you.</p>` : ''}${S.hits + S.misses ? `<p class="sm mut">They guessed right ${S.hits} time${S.hits === 1 ? '' : 's'}, wrong ${S.misses}.</p>` : ''}`;
}
/* ---------- The debate ---------- */
export function debateCard(a: App): string {
  const s = a.s, q = debateQuestions(s), P = a.ui.debate, i = P.length; if (i >= q.length) return `<p class="say">You have answered everything. The lights are still on.</p><div class="bs">${go('Finish the debate (1 day)', 'debate', 'g', s.days < 1)}${go('Start the answers again', 'debate-reset')}</div>${s.days < 1 ? '<p class="sm mut">You need 1 working day.</p>' : ''}`;
  const x = q[i]!; return `<p class="sm mut">Question ${i + 1} of ${q.length}. ${esc(x.by)} asks.</p><p class="say">${esc(x.text)}</p><div class="picks" style="margin-top:12px">${x.replies.map((r, k) => `<button class="pick" data-do="answer:${k}"><span class="t">${esc(r.label)}</span></button>`).join('')}</div><p class="sm mut">Your record decides how each answer lands. There is one debate in each race.</p>`;
}
/* ---------- A crisis plan in the player's own words ---------- */
export function planBox(a: App): string {
  const s = a.s, u = a.ui.idea, tag = s.crisis?.member ? 'Push your own plan' : 'Or do something else'; let out = ''; if (u.adv && s.crisis) { const p = readPlan(s, u.text), rev = s.budgets[s.me.tier].revenue; out = p.ok ? `<div class="note ${p.fit > .55 ? 'ok' : ''}"><b>${esc(p.name)}.</b> ${esc(p.msg)}<div class="tags"><span>Takes <b>${days(p.days)}</b></span>${s.crisis.member ? '' : `<span>Costs <b>${money(-p.cash * rev)}</b></span>`}<span>Chance it goes wrong <b>${pct(p.risk)}</b></span></div><div class="bs">${act('Do this', { t: 'crisis', option: -1, say: u.text }, { cls: 'g' })}</div></div>` : `<div class="note">${esc(p.msg)}${p.ways.length ? `<div class="ways"><span>Try</span>${p.ways.map(w => `<button class="chip" data-do="${esc(`try:plan:${w}`)}">${esc(w)}</button>`).join('')}</div>` : ''}</div>`; }
  return `${ideaBox(a, { does: 'plan', button: 'Read it back to me', hint: 'What would you do right now?', chips: [], label: tag })}${out}`;
}
/* ---------- The quarter report: three things that mattered, then the rest ---------- */
export function headline(s: GameState): string {
  const r = s.report!, by = new Map<string, { what: string; d: number; lines: LogLine[] }>(); for (const l of r.lines) if (l.unit !== 'cr') { const x = by.get(l.what) ?? { what: l.what, d: 0, lines: [] }; x.d += l.delta; x.lines.push(l); by.set(l.what, x); }
  const w = (k: string) => /^(Trust|Support)/.test(k) ? 1.5 : /Stress|Family|Press|Mood|Party/.test(k) ? .6 : 1.2, top = [...by.values()].filter(x => Math.abs(x.d) >= .8).sort((a, b) => Math.abs(b.d) * w(b.what) - Math.abs(a.d) * w(a.what)).slice(0, 3), down = /Waste|Press|Stress/;
  return top.length ? `<ol class="three">${top.map(x => { const l = [...x.lines].sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta)).find(q => Math.sign(q.delta) === Math.sign(x.d)) ?? x.lines[0]!, k = l.c && causeOf(s, l.c) ? l.c : 0; return `<li><b class="big ${x.d * (down.test(x.what) ? -1 : 1) >= 0 ? 'good' : 'bad'}">${signed(x.d, Math.abs(x.d) >= 10 ? 0 : 1)}</b><span><b>${esc(x.what.replace('Support: ', 'Support, '))}</b><span class="sm">${esc(l.why)}${/[.!?]"?$/.test(l.why) ? '' : '.'}</span></span>${k ? go('Why?', `web:${k}`) : ''}</li>`; }).join('')}</ol>` : '<p>Almost nothing moved. That is rare.</p>';
}
