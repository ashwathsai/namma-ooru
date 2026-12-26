// Takes the pictures shown in README.md from the built game. Build first, then: node scripts/pictures.mjs [folder]
// Every picture is the game itself, so no outside image is used.
import { mkdir } from 'node:fs/promises'; import { join } from 'node:path';
import { ROOT, launch, open } from '../tests/e2e/lib.mjs';
const out = process.argv[2] ?? join(ROOT, 'docs/images'); await mkdir(out, { recursive: true });
const b = await launch(), calm = '#toasts { display: none !important }';
/** A career that has already lived through seven quarters, so the screens have something to show. */
const ready = async p => { await p.addStyleTag({ content: calm }); await p.evaluate(async () => {
  const A = window.APP; A.settings.films = false; A.start({ name: 'Kayal Devi', g: 'f', look: 138, stateId: 'TN', background: 'teacher', partyId: 'lamp', seed: 4242, hard: 1, mode: 'career', practice: true });
  const say = ['Repair the school toilets before the rains', 'Clean the lake and fine whoever dumps waste', 'Run a late bus for women', 'Dig a borewell in the low street'];
  for (let i = 0; i < 7; i++) { const s = A.s, t = say[i % say.length]; if (s.phase !== 'play') break; if (s.crisis) A.do({ t: 'crisis', option: 0 }); for (const x of s.problems.filter(x => x.status === 'open').slice(0, 1)) A.do({ t: 'investigate', id: x.id });
    await A.command('try:idea:' + t); const r = A.do({ t: 'table', problemId: null, title: t, clauses: A.ui.draft.clauses.map(x => ({ ...x })), funding: 'account', safeguards: ['audit'], say: t }); if (r.ok) A.do({ t: 'vote', billId: s.bills.at(-1).id }); A.do({ t: 'end' }); }
  A.stack = []; A.queue = []; A.tab = null; A.render(true); }); await p.waitForTimeout(1500); };
const clear = p => p.evaluate(() => { const A = window.APP; A.stack = []; A.queue = []; A.tab = null; A.render(true); });
const shot = async (p, n) => { await p.waitForTimeout(700); await p.screenshot({ path: join(out, n + '.jpg'), type: 'jpeg', quality: 86 }); console.log(n); };
const laptop = async () => { const g = await open(b, 'laptop'), p = g.page; await ready(p); await shot(p, 'street');
  await p.evaluate(async () => { await APP.command('try:idea:Fine anyone who dumps waste in the lake'); APP.open('bills'); }); await shot(p, 'laws'); await clear(p); await p.evaluate(() => APP.show('web', '0')); await shot(p, 'butterfly'); console.log(g.errors.join('\n')); await g.ctx.close(); };
const phone = async () => { const g = await open(b, 'phone'), p = g.page; await ready(p); await shot(p, 'phone-street');
  await p.evaluate(() => { const w = APP.world.walkers.find(w => w.who.g === 'f' && w.who.age > 30 && w.who.age < 55).who; APP.show('folk', [w.id, w.g, w.age, w.look].join('/')); }); await shot(p, 'phone-person'); await clear(p);
  await p.evaluate(async () => { await APP.command('lang:ta'); APP.open('bills'); }); await shot(p, 'phone-tamil'); console.log(g.errors.join('\n')); await g.ctx.close(); };
await Promise.all([laptop(), phone()]); await b.close();
