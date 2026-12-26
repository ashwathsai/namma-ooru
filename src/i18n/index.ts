/** Tamil and Hindi. The rules and the screens speak English inside; this file changes the finished words just before the player sees them.
 *  A sentence may hold changing parts, written {} in the lists. Anything without a translation stays in English and is noted in `missing`. */
export type Lang = 'en' | 'ta' | 'hi';
export const LANGS: { id: Lang; name: string; voice: string }[] = [{ id: 'en', name: 'English', voice: 'en-IN' }, { id: 'ta', name: 'தமிழ்', voice: 'ta-IN' }, { id: 'hi', name: 'हिन्दी', voice: 'hi-IN' }];
interface Pat { re: RegExp; out: string; lit: number }
interface Book { exact: Map<string, string>; low: Map<string, string>; heads: Map<string, Pat[]>; loose: Pat[] }
let lang: Lang = 'en', book: Book | null = null; const books = new Map<Lang, Book>();
let cache = new Map<string, { s: string; miss: number }>(); const back = new Map<string, string>();
export const missing = new Set<string>();
export const langNow = (): Lang => lang, voiceOf = (l: Lang = lang): string => LANGS.find(x => x.id === l)!.voice;

const NUM = /(?<![\w{])\d[\d,]*(?:\.\d+)?/g, letters = (t: string) => (t.replace(/<\/?[bi]>/g, '').match(/[A-Za-z]/g) ?? []).length, esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const head = (t: string): string => /^["'(<bi>]*([A-Za-z]+)(?=[^A-Za-z])/.exec(t)?.[1]?.toLowerCase() ?? '';
export function makeBook(list: Record<string, string>): Book {
  const b: Book = { exact: new Map(), low: new Map(), heads: new Map(), loose: [] };
  for (const [k, v] of Object.entries(list)) {
    b.exact.set(k, v); if (!b.low.has(k.toLowerCase())) b.low.set(k.toLowerCase(), v); if (!k.includes('{}')) continue; const lit = letters(k.replaceAll('{}', '')); if (lit < 3 || /^\{\} (days?|quarters?|waiting|years?|hours?)$/.test(k)) continue;
    const p: Pat = { re: new RegExp(`^${k.split('{}').map(esc).join('([\\s\\S]*?)')}$`), out: v, lit }, h = k.indexOf('{}') > 0 ? head(k.slice(0, k.indexOf('{}'))) : ''; if (h && k.slice(0, k.indexOf('{}')).length > h.length) { const l = b.heads.get(h); if (l) l.push(p); else b.heads.set(h, [p]); } else b.loose.push(p);
  }
  for (const l of [b.loose, ...b.heads.values()]) l.sort((x, y) => y.lit - x.lit); return b;
}
/** Puts the changing parts into a translation. {} takes them in order, {2} takes the second. */
const fill = (out: string, parts: string[]): string => { let i = 0; return out.replace(/\{(\d*)\}/g, (_, n: string) => parts[n ? +n - 1 : i++] ?? ''); };
type Res = { s: string; miss: number };
function look(text: string, b: Book, depth: number): Res {
  const t = text.trim(); if (!/[A-Za-z]{2}/.test(t)) return { s: text, miss: 0 }; const pre = text.slice(0, text.indexOf(t)), post = text.slice(pre.length + t.length), wrap = (r: Res): Res => pre || post ? { s: pre + r.s + post, miss: r.miss } : r;
  const old = cache.get(t); if (old) return wrap(old); const keep = (r: Res): Res => { if (depth === 0 || r.miss === 0) cache.set(t, r); return wrap(r); };
  const nums: string[] = [], key = t.replace(/\s+/g, ' ').replace(NUM, m => { nums.push(m); return '{}'; }), hit = b.exact.get(key) ?? b.low.get(key.toLowerCase()); if (hit !== undefined) return keep({ s: fill(hit, nums), miss: 0 });
  let best: Res = { s: t, miss: letters(t) }; const all = best.miss, better = (r: Res) => { if (r.miss < best.miss) best = r; };
  if (depth < 5) {
    if (t.includes(' · ')) { const r = t.split(' · ').map(x => look(x, b, depth + 1)); better({ s: r.map(x => x.s).join(' · '), miss: r.reduce((q, x) => q + x.miss, 0) }); }
    const end = /^([\s\S]+?)([.:,;?!]+|\s*\.\.\.)$/.exec(t); if (end) { const k = end[1]!.replace(/\s+/g, ' ').replace(NUM, '{}'), h = b.exact.get(k) ?? b.low.get(k.toLowerCase()); if (h !== undefined) better({ s: fill(h, nums) + end[2]!.replace('.', lang === 'hi' ? '।' : '.'), miss: 0 }); else if (/["')]$/.test(k) || end[2] === '.') { const r = look(end[1]!, b, depth + 1); if (!r.miss) better({ s: r.s + end[2]!.replace('.', lang === 'hi' ? '।' : '.'), miss: 0 }); } }
    if (best.miss) { let n = 0; for (const p of [...(b.heads.get(head(t)) ?? []), ...b.loose]) { if (all - p.lit > best.miss + 60 && n > 6) continue; const m = p.re.exec(t); if (!m) continue; const parts = m.slice(1).map(x => look(x, b, depth + 1)); better({ s: fill(p.out, parts.map(x => x.s)), miss: parts.reduce((q, x) => q + x.miss, 0) }); if (!best.miss || ++n > 9) break; } }
    if (best.miss) { const cut = t.split(/(?<=[.?!]["')]?)\s+(?=["'(]?[A-Z₹\d])/); if (cut.length > 1) { const r = cut.map(x => look(x, b, depth + 1)); better({ s: r.map(x => x.s).join(' '), miss: r.reduce((q, x) => q + x.miss, 0) }); } }
    if (best.miss) for (const sep of [': ', ', ', ' and ', ' (', ' ']) { const cut = t.split(sep); if (cut.length < 2 || cut.length > 12 || (sep === ' ' && cut.length > 3)) continue; const r = cut.map(x => look(x, b, depth + 1)), miss = r.reduce((q, x) => q + x.miss, 0); if (sep === ' ' || sep === ' and ' ? miss === 0 : miss * 2 < best.miss) better({ s: r.map(x => x.s).join(sep === ' and ' ? lang === 'ta' ? ', ' : ' और ' : sep), miss }); }
    if (best.miss) { const q = /^(["'(])([\s\S]+)(["')])([.,?!]?)$/.exec(t); if (q) { const r = look(q[2]!, b, depth + 1); better({ s: q[1]! + r.s + q[3]! + q[4]!, miss: r.miss }); } }
  }
  return keep(best);
}
/** One piece of plain text in the player's language. */
export function tr(text: string): string { if (!book || !text) return text; const r = look(text, book, 0); if (r.miss > 2) missing.add(text.trim()); if (r.s !== text) back.set(r.s.trim(), text.trim()); return r.s; }
/** The English behind a translated line, so that a suggestion the player taps is read exactly. */
export const untr = (text: string): string => back.get(text.trim()) ?? text;
export function use(l: Lang, b: Book | null): void { lang = l; book = b; cache = new Map(); back.clear(); missing.clear(); }

/* ---------- The page ---------- */
const INLINE = new Set(['B', 'I']), NOT = 'script,style,[data-raw],[lang]:not(html)', ATTR = ['aria-label', 'placeholder', 'title', 'data-tip'];
/** What was on the page in English, so that the player can change back at any moment. */
const wordsWere = new WeakMap<Text, { en: string; out: string }>(), attrsWere = new WeakMap<Element, Record<string, { en: string; out: string }>>(), runsWere = new WeakMap<Element, { put: ChildNode[]; old: ChildNode[] }[]>(), ours = new WeakSet<Node>();
const plain = (e: Node): boolean => e.nodeType === 1 && INLINE.has((e as Element).tagName) && [...e.childNodes].every(c => c.nodeType === 3), latin = (t: string): boolean => /[A-Za-z]{2}/.test(t);
function setText(n: Text): void { const t = n.data; if (!latin(t) || wordsWere.get(n)?.out === t) return; const s = tr(t); if (s !== t) { wordsWere.set(n, { en: t, out: s }); n.data = s; } }
/** A sentence with bold words inside is translated whole, because word order changes. */
function run(nodes: ChildNode[]): void {
  if (book && nodes.length > 1 && !nodes.some(n => ours.has(n)) && nodes.some(n => n.nodeType === 1) && nodes.some(n => n.nodeType === 3 && latin((n as Text).data))) {
    const src = nodes.map(n => n.nodeType === 3 ? (n as Text).data : `<${n.nodeName.toLowerCase()}>${n.textContent}</${n.nodeName.toLowerCase()}>`).join(''), whole = look(src, book, 0), apart = nodes.reduce((q, n) => q + look(n.textContent ?? '', book!, 0).miss, 0);
    if (whole.miss <= apart && whole.s !== src && /<[bi]>/.test(src) === /<[bi]>/.test(whole.s)) {
      const tags = nodes.filter(n => n.nodeType === 1) as Element[], first = nodes[0]!, home = first.parentElement!, put: ChildNode[] = []; let i = 0;
      for (const p of whole.s.split(/(<[bi]>[\s\S]*?<\/[bi]>)/)) { const m = /^<([bi])>([\s\S]*?)<\/\1>$/.exec(p); if (m) { const e = (tags[i++] ?? tags[0]!).cloneNode(false) as Element; e.textContent = m[2]!; put.push(e); } else if (p) put.push(document.createTextNode(p)); }
      if (whole.miss > 2) missing.add(src.trim()); for (const n of put) { ours.add(n); home.insertBefore(n, first); } for (const n of nodes) n.remove(); const l = runsWere.get(home); if (l) l.push({ put, old: nodes }); else runsWere.set(home, [{ put, old: nodes }]); return;
    }
  }
  for (const n of nodes) { if (ours.has(n)) continue; if (n.nodeType === 3) setText(n as Text); else for (const c of [...n.childNodes]) setText(c as Text); }
}
function dress(e: Element): void {
  if (e.matches(NOT)) return; attrs(e); if (e.tagName === 'TEXTAREA' || e.tagName === 'INPUT') return; let line: ChildNode[] = []; const done = () => { if (line.length) run(line); line = []; };
  for (const k of [...e.childNodes]) { if (k.nodeType === 3 || plain(k)) line.push(k); else { done(); if (k.nodeType === 1) dress(k as Element); } } done();
}
function attrs(e: Element): void { for (const a of ATTR) { const v = e.getAttribute(a), o = attrsWere.get(e)?.[a]; if (!v || !latin(v) || o?.out === v) continue; const s = tr(v); if (s !== v) { attrsWere.set(e, { ...attrsWere.get(e), [a]: { en: v, out: s } }); e.setAttribute(a, s); } } }
function undress(e: Element): void {
  for (const r of (runsWere.get(e) ?? []).reverse()) { if (!r.put.length || r.put.some(n => n.parentNode !== e)) continue; for (const n of r.old) e.insertBefore(n, r.put[0]!); for (const n of r.put) n.remove(); } runsWere.delete(e);
  for (const [a, o] of Object.entries(attrsWere.get(e) ?? {})) if (e.getAttribute(a) === o.out) e.setAttribute(a, o.en); attrsWere.delete(e);
  for (const k of [...e.childNodes]) { if (k.nodeType === 1) undress(k as Element); else if (k.nodeType === 3) { const o = wordsWere.get(k as Text); if (o && (k as Text).data === o.out) (k as Text).data = o.en; } }
}
let eye: MutationObserver | null = null;
const watch = (): void => { eye ??= new MutationObserver(list => { if (!book) return; const seen = new Set<Element>(); for (const m of list) { if (m.type === 'attributes') { if (!(m.target as Element).closest(NOT)) attrs(m.target as Element); continue; } const p = m.target.nodeType === 1 ? m.target as Element : m.target.parentElement; if (p?.isConnected && !p.closest(NOT)) seen.add(p); } for (const p of seen) if (![...seen].some(q => q !== p && q.contains(p))) dress(p); eye!.takeRecords(); }); eye.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR }); };
/** Changes the language of the page. Resolves to false when the word list could not be loaded, and then nothing changes. */
export async function setLang(l: Lang): Promise<boolean> {
  let b: Book | null = null; if (l !== 'en') { b = books.get(l) ?? null; if (!b) { try { const r = await fetch(`./lang/${l}.json`); if (!r.ok) throw new Error(); b = makeBook(await r.json() as Record<string, string>); books.set(l, b); } catch { return false; } } }
  eye?.disconnect(); undress(document.body); use(l, b); document.documentElement.lang = l; if (b) { dress(document.body); watch(); } return true;
}
/** The language a new player most likely wants. */
export const guess = (list: readonly string[]): Lang => { const f = list[0]?.slice(0, 2).toLowerCase(); return f === 'ta' || f === 'hi' ? f : 'en'; };
