import type { App } from './app';
import { again, folk, HELLOS, meetBlock, whyFeel, type Folk } from '../sim/folk';
import { SERVICE_NAME, type LogLine } from '../sim/types';
import { lookFor } from '../world/people';
import { changes } from './life';
import { act, esc, meter, n0, pct, portrait, tone, go } from './html';

/** Who the card is about: the spot in the crowd, then what the 3D world knows about the figure. */
export const readFolk = (a: App, arg: string): { f: Folk; look: number; g: 'f' | 'm'; age: number } => { const [id, g, age, look] = arg.split('/') as [string, 'f' | 'm', string, string]; return { f: folk(a.s, id, g, +age), look: +look, g, age: +age }; };
const rs = (v: number) => `${v < 0 ? '−' : ''}₹${Math.abs(Math.round(v / 10) * 10).toLocaleString('en-IN')}`;
export function folkCard(a: App, arg: string): string {
  const s = a.s, { f, look, g, age } = readFolk(a, arg), heard = a.ui.heard, hi = meetBlock(s, f, 'hello'), fix = meetBlock(s, f, 'help'), why = whyFeel(s, f), m = f.money, bad = m.water + m.health + m.travel + m.power, left = HELLOS - s.used.filter(x => x.startsWith('hello:')).length;
  const say = heard ? esc(heard.msg) : `${again(s, f) ? `<span>${esc(again(s, f))}</span> ` : ''}<span>${esc(f.trouble)}</span>`, feel = f.view >= 66 ? 'Likes you' : f.view >= 52 ? 'Thinks you are all right' : f.view >= 40 ? 'Not sure about you' : f.view >= 26 ? 'Does not trust you' : 'Would cross the road to avoid you';
  return `<div style="display:flex;gap:16px;align-items:flex-start">${portrait(lookFor(look, g, age), 76)}<div><p class="say">${say}</p><p class="sm mut"><span>${esc(f.job)}</span>, ${f.age}. <span>${esc(f.family)}</span></p></div></div>${heard ? changes(heard.lines) : ''}
  <div class="split" style="margin-top:14px"><section><h4>A month at home</h4><ul class="list sm">${([['Comes in', m.income], ['Food and rent', -(m.food + m.rent)], ['Paid because public services fail', -bad], ['School, clothes, phone and the rest', -(m.income - m.food - m.rent - bad - m.left)], ['Left at the end', m.left]] as [string, number][]).map(([l, v]) => `<li class="line"><span>${l}</span><b class="${l === 'Left at the end' ? v < 0 ? 'bad' : 'good' : ''}">${rs(v)}</b></li>`).join('')}</ul>${f.debt > .3 ? `<p class="sm mut">Owes about ${f.debt.toFixed(1)} months of pay.</p>` : '<p class="sm mut">Owes nobody anything.</p>'}</section>
  <section><h4>What they think</h4><div class="svc"><span>${SERVICE_NAME[f.need]}</span>${meter(s.areas[s.me.tier].services[f.need])}<b class="r">${n0(s.areas[s.me.tier].services[f.need])}</b></div><p class="sm mut">Their biggest worry.</p><div class="svc" style="margin-top:8px"><span>You</span>${meter(f.view, tone(f.view))}<b class="r">${n0(f.view)}</b></div><p class="sm"><b>${feel}.</b>${why ? ` <span class="mut">Because: <span>${esc(why)}</span></span>` : ''}</p></section></div>
  <p class="sm mut" style="margin-top:10px">In this simulation, about ${pct(f.like)} of the people here live much like this.</p>
  <div class="bs">${f.met?.turn === s.turn ? '' : act('Stop and listen', { t: 'meet', id: f.id, g, age, how: 'hello' }, { cls: hi ? '' : 'g', off: hi, small: `free, ${Math.max(0, left)} left` })}${f.met?.helped ? '' : act('Fix it yourself', { t: 'meet', id: f.id, g, age, how: 'help' }, { off: fix, small: '1 day' })}${go('Walk on', 'close', f.met?.turn === s.turn ? 'g' : '')}</div>`;
}
export interface Heard { msg: string; lines: LogLine[] }
