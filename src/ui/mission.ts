import { problemById } from '../sim/content/problems';
import { branch, causeOf, reach, totals } from '../sim/cause';
import { money } from '../sim/core';
import { clauseById } from '../sim/content/clauses';
import type { Bill } from '../sim/types';
import { clauseView, ideaBox, officer } from './lawdesk';
import { mapView } from './butterfly';
import { careerForm } from './panels2';
import { esc, go, quarters, signed } from './html';
import type { App } from './app';
import type { Shot } from '../world/world';

/** The first two minutes: one tap, one lock, one sentence of your own, one vote. */
export const CHIPS = ['Break the lock and give the key to a women\'s group', 'Fine whoever locked the tap', 'Dig a new borewell', 'Send free water by tanker'];
/** The opening film. Captions are read out by screen readers too. */
export function opening(a: App): { shots: Shot[]; lines: string[] } {
  const W = a.world, p = W.spotAt('lowtap'), x = p.x, z = p.z, kid = a.s.child?.name.split(' ')[0] ?? 'A child';
  return { shots: [{ from: [x + 34, 15, z + 30], to: [x + 17, 8, z + 17], look: [x - 6, 1, z], look2: [x, 1.4, z], dur: 4.6, hour: 5.9 }, { from: [x + 5.4, 1.9, z - 4.6], to: [x + 2.8, 1.6, z - 3.7], look: [x - 1.2, .95, z + .6], dur: 4.4, hour: 6.2 }, { from: [W.me.x + 4.6, 2.5, W.me.z - 2.4], to: [W.me.x + 3.2, 2.1, W.me.z - .6], look: [W.me.x, 1.4, W.me.z], dur: 3.8, hour: 6.6 }],
    lines: ['Low Street, before six in the morning. The queue is already here.', `The tap stopped on Friday. ${kid} has an empty pot, and school starts at nine.`, 'You won this ward by eleven votes, and they are all looking at you.'] };
}
/** Looking, saying, and hearing the officer's answer. */
export function firstCard(a: App): string {
  const s = a.s, p = s.problems[0]!, d = problemById(p.def), clue = p.clues.find(c => c.method === 'site') ?? p.clues[0], adv = a.ui.idea.adv, kid = s.child?.name.split(' ')[0] ?? 'The child', tried = s.bills.filter(b => b.status !== 'tabled').length, D = a.ui.draft;
  return `${tried ? `<div class="note red"><b>The lock is still there.</b> "${esc(s.bills.at(-1)!.title)}" did something, but not to this. Look at the pipe again.</div>` : ''}<p class="say">${esc(clue?.text ?? d.story)}</p><p style="margin:10px 0 0">${tried ? `${esc(kid)} is still holding the pot. "Can you do it today?"` : `${esc(kid)} pulls at your sleeve. "Everybody knows who has the key. Nobody says it. What will you do?"`}</p>
  ${ideaBox(a, { does: 'first-say', button: 'Say it', hint: 'Type anything. For example: break the lock.', chips: CHIPS, label: 'Say what should happen, in your own words' })}${adv ? officer(adv, 'first-say') : ''}
  ${adv?.ok && D.clauses.length ? `<h3>Your officer writes it down</h3>${D.clauses.map(c => clauseView(s, c, { problemId: p.id })).join('')}<div class="bs">${go('Put it to the street', 'first-vote', 'g')}</div><p class="sm mut">The ward votes by raised hands, under the banyan tree. The numbers show the lowest and highest result to expect.</p>` : ''}`;
}
/** What one sentence did: the first look at the butterfly map. */
export function firstDone(a: App): string {
  const s = a.s, b: Bill = s.bills.filter(x => x.status === 'passed').at(-1)!, k = b.c ?? b.via?.at(-1) ?? 0, tr = causeOf(s, k) ? branch(s, k) : null, soon = s.delayed.filter(d => d.billId === b.id).sort((x, y) => x.due - y.due).slice(0, 3), T = tr ? totals(tr) : {}, won = Object.entries(T).filter(([w, v]) => w.startsWith('Support') || w === 'Trust' || w === 'Water' ? Math.abs(v) >= .5 : false).slice(0, 5);
  return `<p class="say">The water came at seven minutes past seven. Nobody cheered. They were too busy filling pots.</p>${b.say ? `<p style="margin-top:8px">You said: <b>"${esc(b.say)}"</b></p>` : ''}
  <h3>What that one sentence has already done</h3>${won.length ? `<ul class="moved">${won.map(([w, v]) => `<li><span>${esc(w.replace('Support: ', 'Support, '))}</span><b class="${v >= 0 ? 'good' : 'bad'}">${signed(v)}</b></li>`).join('')}</ul>` : ''}<p>${tr && reach(tr) > 1 ? `It has touched ${reach(tr) - 1} other thing${reach(tr) === 2 ? '' : 's'}. ` : ''}The man who sold water by the tanker has lost his best street, and he has a cousin in the house.</p>
  ${soon.length ? `<h3>What it will do later</h3><ul class="list">${soon.map(d => `<li>In ${quarters(Math.max(1, d.due - s.turn))}: ${esc(d.why.charAt(0).toLowerCase() + d.why.slice(1))}.</li>`).join('')}</ul>` : ''}
  <p class="sm mut">${b.clauses.map(c => clauseById(c.id).name).join(', ')}. ${money(b.capital * s.budgets.village.revenue)} from the public account. Every law you make is traced like this, on the butterfly map.</p><div class="bs">${go('Who are you, and where?', 'show:settle', 'g')}${k ? go('Open the butterfly map', `web:${k}`) : ''}</div>`;
}
export const settleCard = (a: App): string => `<p class="say">The street wants to know your name.</p><p class="mut">This law, this child and this morning go with you.</p>${careerForm(a)}<div class="bs">${go('Begin as a Ward Member', 'settle', 'g')}</div>`;
export { mapView };
