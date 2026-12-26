import type { App } from './app';
import { PAPERS } from '../sim/content/story';
import { HOUSE_TEXT, PRESS_WAYS, REACH, adCost, houseMood, mediaPoints, pressBlock, pressQuestions, type PressHow } from '../sim/media';
import { money } from '../sim/core';
import { act, esc, go, meter, n0, pct, tone } from './html';

/** What each way costs or risks, shown before the player presses it. */
const ASK: Partial<Record<PressHow, string>> = { lean: 'Ask the owner to drop a story about you? If the call gets out, it is the story.', squeeze: 'Send tax officers to a newsroom? It may go quiet. A judge, and everybody else, will notice.' };
const DARK: PressHow[] = ['lean', 'squeeze'];
/** The house behind the paper that is open: who owns it, what it thinks of you, and what you can do about that. */
export function houseDesk(a: App): string {
  const s = a.s, i = a.ui.paper, h = s.media.houses[i]!, T = HOUSE_TEXT[i]!, p0 = mediaPoints(s), pts = (p0 >= 0 ? '+' : '') + p0.toFixed(1), meet = pressBlock(s, 'meet'), way = (k: PressHow) => { const w = PRESS_WAYS[k], no = pressBlock(s, k, i), small = k === 'advert' ? money(adCost(s)) : k === 'lean' ? '5 influence' : '1 day'; return `<li><div class="line c"><span><b>${w.name}</b><br><span class="sm mut">${w.text}</span>${no ? `<br><span class="sm warn">${esc(no)}</span>` : ''}</span>${k === 'interview' ? go('Sit down', `show:press:${i}`, '', !!no) : no ? go('Do it', '', '', true) : act('Do it', { t: 'press', how: k, house: i }, { cls: DARK.includes(k) ? 'd' : '', small, ask: ASK[k] })}</div></li>`; };
  return `<h3>Who prints this</h3><p><span class="mut">${T.who}</span> <b data-raw>${esc(h.owner)}</b>. <span>${esc(T.owned)}</span></p><p class="sm mut">${T.wants}</p><div class="svc" style="margin-top:9px"><span>How they see you</span>${meter(h.mood, tone(h.mood))}<b class="r">${n0(h.mood)}</b></div><p class="sm"><b>${houseMood(h.mood)}.</b> <span class="mut">About ${pct(REACH[i]!)} of people read them first.</span></p><ul class="list">${(['interview', 'scoop', 'advert', 'lean', 'squeeze'] as PressHow[]).map(way).join('')}</ul>
  <h3>All three at once</h3><p class="mut"><span>${PRESS_WAYS.meet.text}</span> <span>Your record decides how each answer lands. A false answer can be checked later.</span></p><div class="bs">${go('Call a press meeting', 'show:press', 'g', !!meet)}</div>${meet ? `<p class="sm warn">${esc(meet)}</p>` : ''}<p class="sm mut">If you stood in an election today, the news houses would be worth ${pts} points of vote.</p>`;
}
/** The chair and the microphones. arg is a house, or '' for all three. */
export function pressCard(a: App, arg: string): string {
  const s = a.s, house = arg === '' ? null : +arg, q = pressQuestions(s, house), P = a.ui.press, i = P.length, how = house === null ? 'meet' as const : 'interview' as const;
  if (i >= q.length) { const lies = q.filter((x, k) => x.replies[P[k]!]?.lie).length; return `<p class="say">You have answered everything. The cameras are still on.</p>${lies ? '<p class="note red">Something you are about to say is not true. It works tonight. If they check it later, it costs you far more.</p>' : ''}<div class="bs">${act('Say it on the record', { t: 'press', how, house: house ?? undefined, picks: [...P] }, { cls: 'g', off: pressBlock(s, how, house ?? 0), small: '1 day' })}${go('Start the answers again', 'press-reset')}</div>`; }
  const x = q[i]!; return `<p class="sm mut">Question ${i + 1} of ${q.length}. ${esc(PAPERS[x.by]!.name)} asks.</p><p class="say">${esc(x.text)}</p><div class="picks" style="margin-top:12px">${x.replies.map((r, k) => `<button class="pick" data-do="press-pick:${k}"><span class="t">${esc(r.label)}</span>${r.lie ? '<p>This is not true.</p>' : ''}</button>`).join('')}</div>`;
}
