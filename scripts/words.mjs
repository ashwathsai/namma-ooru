// Finds every English sentence a player can see, so that nothing is left out of the Tamil and Hindi versions by accident.
//   node scripts/words.mjs list            writes lang/keys.txt (one sentence per line, {} marks a changing part)
//   node scripts/words.mjs todo N [skip] [file pattern]   prints the next N sentences that have no translation yet, with their numbers
//   node scripts/words.mjs add <file>      adds lines of the form  number|tamil|hindi  to public/lang/ta.json and hi.json
//   node scripts/words.mjs more            adds lang/extra.txt (English|tamil|hindi) and lang/names.txt (invented names, in rows)
//   node scripts/words.mjs status          how much is translated
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'; import { join } from 'node:path'; import { parseSync } from 'rolldown/utils';
export const norm = t => t.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').replace(/(?<![\w{])\d[\d,]*(\.\d+)?/g, '{}').trim();
const SKIP = [/idea\/read\.ts$/, /content\/names\.ts$/, /guard\.ts$/, /icons\.ts$/, /rng\.ts$/], files = [];
const walk = d => { for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts') && !SKIP.some(r => r.test(p))) files.push(p); } };
const ORDER = ['src/ui/mission.ts', 'src/ui/app.ts', 'src/ui/life.ts', 'src/ui/lawdesk.ts', 'src/ui/panels.ts', 'src/ui/panels2.ts', 'src/ui/places.ts', 'src/ui/html.ts', 'src/sim/types.ts'];
const attr = /\s(?:aria-label|placeholder|title|data-tip|data-ask)="([^"]*)"/g;
function pieces(raw, out) {
  for (const m of raw.matchAll(attr)) out(m[1]); const flat = raw.replace(/<(b|i)(\s[^>]*)?>/g, '<$1>');
  for (const x of flat.split(/<(?!\/?[bi]>)[^>]*>|\s(?:aria-label|placeholder|title|data-[\w-]+|class|style)="[^"]*"/)) out(x.replace(/^(?:<\/[bi]>)+/, '').replace(/^<([bi])>([^<]*)<\/\1>$/, '$2'));
}
const good = (t, ui) => { const s = t.replace(/<\/?[bi]>/g, '').replace(/\{[^}]*\}/g, ' ').trim(); if (!/[A-Za-z]{2}/.test(s) || /^[#.]|=>|var\(--|^\w+:|px\b|^data-|^rotate|^\([pm]|^[A-Z]{2}$|^s are$|^w red$|^\{\}-year-old|^\.\//.test(s) || /^[a-z]+([-_:.][a-z0-9]+)*$/i.test(s) && !/^[A-Z][a-z]+$/.test(s) && !/^[A-Z]{2,}$/.test(s)) return false; return /[A-Z]/.test(s[0]) || /\s/.test(s) || (ui && /^[A-Z]/.test(s)); };
const small = (f, k) => /idea\/topics\.ts$|sim\/types\.ts$/.test(f) && /^[a-z][a-z' -]{2,}$/.test(k);
export function keys() {
  files.length = 0; walk('src/sim'); walk('src/ui'); files.push('src/services/voice.ts', 'src/services/scenarios.ts', 'src/services/save.ts', 'src/world/world.ts', 'src/world/places.ts', 'src/world/rooms.ts', 'src/world/crowd.ts'); files.sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99)); const seen = new Map();
  for (const f of files) {
    const src = readFileSync(f, 'utf8'), ast = parseSync(f, src).program, laws = /idea\/laws\.ts$/.test(f), put = raw => pieces(raw.replace(/\{(c|co|n|t|w|who|x|name)\}/g, '{}'), x => { for (const y of laws && x.includes('|') ? x.split('|') : [x]) { const k = norm(y).replace(/^[\s.,;:)]+(?=[A-Z{])/, ''); if (k && (good(k, /ui\//.test(f)) || small(f, k)) && !seen.has(k)) seen.set(k, f); } });
    const visit = (n, up, slot) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x, i) => visit(x, up, slot === 'arguments' ? i : slot)); return; } if (!n.type || /^TS|^Import/.test(n.type)) { if (n.type === 'TSAsExpression' || n.type === 'TSNonNullExpression' || n.type === 'TSSatisfiesExpression') visit(n.expression, up, slot); return; }
      if (n.type === 'Literal' && typeof n.value === 'string') { if (up?.type === 'BinaryExpression' || up?.type === 'SwitchCase' && slot === 'test' || up?.type === 'MemberExpression' || up?.type === 'Property' && slot === 'key') return; put(n.value); return; }
      if (n.type === 'TemplateLiteral') { put(n.quasis.map(q => q.value.cooked).join('{}')); n.expressions.forEach(e => visit(e, n)); return; }
      if (n.type === 'CallExpression') { const c = n.callee.name; if (c === 'r' && laws) return; if (/topics\.ts$/.test(f) && (c === 'T' || c === 'W')) { visit(n.arguments[1], n); return; } if (/acts\.ts$/.test(f) && c === 'A') { visit(n.arguments[1], n); n.arguments.slice(5).forEach(a => visit(a, n)); return; } if (['querySelector', 'getElementById', 'closest', 'includes', 'startsWith', 'getAttribute', 'setAttribute'].includes(n.callee.property?.name)) return; }
      for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object' && k !== 'loc') visit(v, n, k);
    }; visit(ast.body, null);
  }
  return seen;
}
// Not sentences for a player: key names, licence names, file names, clause lists and one code word. They stay as they are on purpose.
export const LEAVE = x => /^((?:[A-Z]{2} )+[A-Z]{2}|(?:hub|start|bot)-\{\}.*|Shift|Tab|Esc|MIT|YXZ|Anek \w+|Fontsource packages|SIL Open.*|MIT and Apache.*|stroke-dasharray.*|namma-ooru-.*|NFC|svc\..*|rgba\(.*|back\|flaw\|.*)$/.test(x) || /^\{\}-year-old/.test(x) || /^[a-z]+( [a-z]+){1,3}$/.test(x) && /\b(tankers|vigilance|upkeep|etenders|tanks|teachers|meals|drains|roads|medstock|sandban|polluters|waste|titles|smartmeter|solar|patrol|fastcourt|payfast|feeders|pipes|stores|meters|hospital|insurance|rentlaw|buses|skills|bankrules|floorprice|works|reserve|industry)\b/.test(x);
const file = l => `public/lang/${l}.json`, load = l => existsSync(file(l)) ? JSON.parse(readFileSync(file(l), 'utf8')) : {}, [cmd, a, b] = process.argv.slice(2);
const listed = () => readFileSync('lang/keys.txt', 'utf8').trimEnd().split('\n').map(x => x.split('\t')[1]);
if (cmd === 'list') { const k = keys(), old = existsSync('lang/keys.txt') ? listed() : [], all = [...old.filter(x => k.has(x) || load('ta')[x]), ...[...k.keys()].filter(x => !old.includes(x))]; void all; const keep = [...old]; for (const x of k.keys()) if (!keep.includes(x)) keep.push(x); writeFileSync('lang/keys.txt', keep.map(x => `${k.get(x) ?? '-'}\t${x}`).join('\n') + '\n'); console.log(keep.length, 'sentences,', keep.join(' ').split(/\s+/).length, 'words'); }
if (cmd === 'todo') { const t = load('ta'), h = load('hi'), L = listed(); const part = process.argv[5], from = readFileSync('lang/keys.txt', 'utf8').trimEnd().split('\n').map(x => x.split('\t')[0]), live = keys(); let n = +a, skip = +(b ?? 0); L.forEach((x, i) => { if (!live.has(x) || part && !new RegExp(part).test(from[i])) return; if (n > 0 && !(t[x] && h[x])) { if (skip-- > 0) return; n--; console.log(`${i}|${x}`); } }); }
if (cmd === 'add') { mkdirSync('public/lang', { recursive: true }); const t = load('ta'), h = load('hi'), L = listed(); let n = 0; for (const line of readFileSync(a, 'utf8').split('\n')) { if (!line.trim()) continue; const [i, x, y] = line.split('|').map(s => s.trim()), k = L[+i]; if (!k || !x || !y) { console.log('bad line:', line.slice(0, 90)); continue; } const need = s => [...s.matchAll(/<\/?[bi]>/g)].map(m => m[0]).sort().join(); if (need(x) !== need(k) && need(x) || need(y) !== need(k) && need(y)) console.log('tags differ:', line.slice(0, 90)); t[k] = x; h[k] = y; n++; } for (const [l, v] of [['ta', t], ['hi', h]]) writeFileSync(file(l), JSON.stringify(v)); console.log('added', n, 'have', Object.keys(t).length, 'of', L.length); }
if (cmd === 'status') { const k = keys(), t = load('ta'), h = load('hi'); const miss = [...k.keys()].filter(x => (!t[x] || !h[x]) && !LEAVE(x)); console.log(k.size, 'sentences,', miss.length, 'without a translation'); miss.forEach(x => console.log('  ', x)); if (miss.length) process.exitCode = 1; }
if (cmd === 'more') {
  const t = load('ta'), h = load('hi'); let n = 0, m = 0; const put = (k, x, y) => { t[k] = x; h[k] = y; };
  for (const line of readFileSync('lang/extra.txt', 'utf8').split('\n')) { if (!line.trim()) continue; const [k, x, y, z] = line.split('|'); if (!y || z) { console.log('bad line:', line.slice(0, 90)); continue; } put(k, x, y); n++; }
  for (const line of readFileSync('lang/names.txt', 'utf8').split('\n')) { if (!line.trim()) continue; const [a, b, c] = line.split('|').map(q => q.trim().split(/\s+/)); if (a.length !== b.length || a.length !== c.length) { console.log('names differ in number:', line.slice(0, 60), a.length, b.length, c.length); continue; } a.forEach((k, i) => { put(k, b[i], c[i]); m++; }); }
  for (const [l, v] of [['ta', t], ['hi', h]]) writeFileSync(file(l), JSON.stringify(v)); const pool = readFileSync('src/sim/content/names.ts', 'utf8').match(/^  \w+: P\(.*$/gm).flatMap(r => [...r.matchAll(/'([^']*)'/g)].slice(0, 6).flatMap(q => q[1].split(' '))); const left = [...new Set(pool)].filter(x => !t[x] || !h[x]); console.log(n, 'extra lines and', m, 'names added.', left.length ? 'Names without a translation: ' + left.join(' ') : 'Every invented name is covered.');
}
