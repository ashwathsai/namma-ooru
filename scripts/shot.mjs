// Takes screenshots of the 3D world for review, four pages at a time: node scripts/shot.mjs outDir name=query ...
import { chromium } from 'playwright-core';
const [out, ...jobs] = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function one(j) {
  const i = j.indexOf('='), name = j.slice(0, i), q = j.slice(i + 1), P = new URLSearchParams(q), phone = P.get('phone') === '1';
  const p = await b.newPage({ viewport: phone ? { width: 390, height: 780 } : { width: 1280, height: 760 } });
  p.on('pageerror', e => console.log(name, 'ERROR', e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(name, m.text().slice(0, 900)); });
  await p.goto(`http://localhost:5173/tests/e2e/world.html?${q}`); await p.waitForFunction('window.READY', null, { timeout: 15000 }).catch(() => console.log(name, 'not ready'));
  await p.waitForTimeout(+(P.get('wait') ?? 1300)); await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await p.evaluate(() => { const r = window.W?.renderer.info; return r && { calls: r.render.calls, tris: r.render.triangles, fps: window.W.fps, target: window.T?.label }; }))); await p.close();
}
const queue = [...jobs]; await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await one(queue.shift()); })); await b.close();
