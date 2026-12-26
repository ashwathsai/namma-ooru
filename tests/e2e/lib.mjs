// Opens the built game from dist/ in a real browser. No server is needed: every request is answered from disk.
import { chromium } from 'playwright-core'; import { readFile, mkdir } from 'node:fs/promises'; import { extname, join, resolve } from 'node:path';
export const ROOT = resolve(import.meta.dirname, '../..'), SHOTS = process.env.SHOTS ?? join(ROOT, 'tests/e2e/shots'), URL0 = 'http://localhost:9/';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.png': 'image/png' };
export const SIZES = { laptop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, land: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, small: { viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
export async function open(browser, size, { storage, hash = '#test' } = {}) {
  await mkdir(SHOTS, { recursive: true }); const ctx = await browser.newContext({ ...SIZES[size] }), page = await ctx.newPage(), errors = []; page.setDefaultTimeout(9000);
  await page.route('**/*', async r => { const u = new URL(r.request().url()); if (u.host !== 'localhost:9') return r.abort(); if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); const p = u.pathname === '/' ? '/index.html' : u.pathname; try { await r.fulfill({ body: await readFile(join(ROOT, 'dist', p)), contentType: TYPE[extname(p)] ?? 'application/octet-stream' }); } catch { errors.push('missing file ' + p); await r.fulfill({ status: 404, body: '' }); } });
  page.on('pageerror', e => errors.push('page error: ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !m.text().includes('503')) errors.push('console: ' + m.text()); });
  if (storage) await page.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage); await page.goto(URL0 + hash); await page.waitForFunction(() => window.APP, null, { timeout: 15000 });
  const shot = async n => { await page.screenshot({ path: join(SHOTS, `${size}-${n}.png`) }); }; return { page, ctx, errors, shot, size };
}
