/** Reads a sentence and finds out what is meant. No AI and no network: the same sentence always gives the same reading. */
import type { Funding, Safeguard, Tier } from '../types';
import { ACTS, actById, type Act } from './acts';
import { LAWS, type Law } from './laws';
import { INDIC_LAWS } from './lawsIndic';
import { TOPICS, topicById, WHO, whoById, type Topic, type Who } from './topics';

export interface Part { act: string; topic: string; who: string; size: 1 | 2 | 3; amt: number; per: 'm' | 'y' | 'o' | ''; guess: boolean; said: string }
export interface Reading { ok: boolean; parts: Part[]; law: Law | null; funding: Funding | null; safeguards: Safeguard[]; missing: string }

interface Word<T> { w: string; of: T; weak: boolean; sov: boolean; latin: boolean }
interface Hit<T> { of: T; at: number; end: number; weak: boolean; sov: boolean; len: number; w?: string }
const LATIN = /^[\x00-\x7f]+$/;
/** One spelling for each word: Hindi dots under letters and moon-dots are often left out, and Tamil adds a hard letter before the next word (வரியைக் குறை, வரியை குறை). */
export const plainScript = (t: string): string => t.normalize('NFC').replace(/\u093c/g, '').replace(/\u0901/g, '\u0902').replace(/([\u0b80-\u0bff])(?<!தலி)[கசதப]\u0bcd(?= )/gu, '$1');
const words = <T extends { id: string }>(list: { of: T; w: string[]; sov?: boolean }[]): Word<T>[] => list.flatMap(({ of, w, sov }) => w.map(x => { const weak = x.startsWith('~'), v = plainScript((weak ? x.slice(1) : x).toLowerCase()).replace(/(?<=[\u0b80-\u0bff]{4})(?:[கசதப]\u0bcd|\u0bc1)$/u, '').replace(/(?<=.{3})\u0bcd$/u, '').replace(/(?<=[\u0900-\u097f]{4})\u093e$/u, ''); /* Tamil endings replace the final dot: குழாய், குழாயை */ return { w: v, of, weak, sov: !!sov || !LATIN.test(v), latin: LATIN.test(v) }; }));
const TOPIC_WORDS = words<Topic>(TOPICS.map(of => ({ of, w: of.words }))), WHO_WORDS = words<Who>(WHO.map(of => ({ of, w: of.words })));
const ACT_WORDS = [...words<Act>(ACTS.map(of => ({ of, w: of.words }))), ...words<Act>(ACTS.map(of => ({ of, w: of.sov, sov: true })))];

/** Lower case, plain quotes, one space between words, a space at both ends. */
export const clean = (s: string): string => plainScript(' ' + s.toLowerCase().replace(/[À-ɏ]/g, c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).normalize('NFC').replace(/[’‘`]/g, "'").replace(/[“”"()[\]{}<>*_#~|\\/]/g, ' ').replace(/(\d)[,](\d)/g, '$1$2').replace(/([.,;:!?।])/g, ' $1 ').replace(/\s+/g, ' ').trim() + ' ');
const TAIL = /^(s|es|'s|s'|ed|ing|er|ers)?(?= )/;
function find<T>(text: string, list: Word<T>[]): Hit<T>[] {
  const out: Hit<T>[] = [];
  for (const x of list) {
    for (let i = text.indexOf(' ' + x.w); i >= 0; i = text.indexOf(' ' + x.w, i + 1)) {
      const at = i + 1, end = at + x.w.length;
      if (x.latin && !TAIL.test(text.slice(end))) continue;
      out.push({ of: x.of, at, end, weak: x.weak, sov: x.sov, len: x.w.length, w: x.w });
    }
  }
  /* A longer phrase hides the shorter words inside it: "water tanker" is not "water". */
  return out.filter((a, i) => !out.some((b, j) => j < i && b.of === a.of && b.at === a.at && b.end === a.end)).filter(a => !out.some(b => b !== a && b.at <= a.at && b.end >= a.end && b.len > a.len)).sort((a, b) => a.at - b.at || b.len - a.len);
}
/** If a sentence names only people, this is the subject people usually mean. */
const WHO_TOPIC: Record<string, string> = { widow: 'pension', girl: 'school', mother: 'clinic', women: 'womensafe', disabled: 'pension', elders: 'pension', children: 'school', students: 'school', youth: 'job', farmers: 'crop', labour: 'wage', drivers: 'auto', fishers: 'fish', weavers: 'craft', vendors: 'market', poor: 'money', tribal: 'forest', dalit: 'caste', trans: 'job', migrants: 'job', locals: 'job', faithful: 'faith', upper: 'caste', men: 'job', police: 'police', mine: 'accounts' };
/** And if a sentence names only an act. */
const ACT_TOPIC: Record<string, string> = { teach: 'skill', move: 'slum', share: 'sabha', cash: 'money', tax: 'tax', cuttax: 'tax', ask: 'sabha', publish: 'accounts', punish: 'crime', celebrate: 'festival', insure: 'insurance', lend: 'loan', waive: 'loan', train: 'skill', floor: 'wage', capprice: 'price', trade: 'neighbour', deadline: 'office', restore: 'tree', reserve: 'job', cut: 'staff', digital: 'office', hire: 'job' };

const MONEY = /(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(lakh|lakhs|crore|crores|thousand|k|லட்சம்|கோடி|ஆயிரம்|लाख|करोड|हजार)?|(\d+(?:\.\d+)?)\s*(lakh|lakhs|crore|crores|thousand|k|லட்சம்|கோடி|ஆயிரம்|लाख|करोड|हजार)?\s*(?:rupees?|rupaye|rubai|ரூபாய்|ரூ|रुपये|रुपए|रुपया)/u;
const MULT: Record<string, number> = { lakh: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7, thousand: 1e3, k: 1e3, 'லட்சம்': 1e5, 'கோடி': 1e7, 'ஆயிரம்': 1e3, 'लाख': 1e5, 'करोड': 1e7, 'हजार': 1e3 };
function sum(text: string): { amt: number; per: Part['per'] } {
  const m = MONEY.exec(text); if (!m) return { amt: 0, per: '' };
  const amt = Math.min(1e9, Number(m[1] ?? m[3]) * (MULT[m[2] ?? m[4] ?? ''] ?? 1));
  const per = /month|monthly|மாதம்|மாத |மாதந்தோறும்|महीन|माह|mahine|maadham|maasam/u.test(text) ? 'm' : /year|yearly|annual|ஆண்டு|வருட|साल|वर्ष/u.test(text) ? 'y' : /\bday\b|daily|தினமும்|நாள் ஒன்றுக்கு|रोज|प्रतिदिन/u.test(text) ? 'm' : 'o';
  return { amt: /\bday\b|daily|தினமும்|रोज|प्रतिदिन/u.test(text) ? amt * 26 : amt, per };
}
const SMALL = /\b(pilot|trial|one street|one ward|one school|one village|small|first try|experiment|only one|a few|some)\b|சோதனை முறை|ஒரு தெரு|छोटा|एक गली|प्रयोग/u, BIG = /\b(double|triple|massive|biggest|huge|entire|whole|all of|completely|complete|total|totally|100 ?%|full|maximum|everywhere|every single)\b|முழு|முழுமை|அனைத்து|पूरा|पूरी|सभी|संपूर्ण/u;
const FUND: [Funding, RegExp][] = [
  ['borrow', /\b(borrow|loan from|bond|bonds|by debt|take a loan)\b|கடன் வாங்கி|कर्ज लेकर|उधार/u], ['partner', /\b(private partner|sponsor|sponsors|csr|company pays|companies pay|ppp|donor|donors|donation|donations)\b/u],
  ['tax', /\b(by taxing|from a tax|with a tax|new tax|levy|cess|paid by the rich)\b/u], ['reallocate', /\b(cut other|from other departments|by cutting|instead of|save money from|using the money from)\b/u],
];
const GUARD: [Safeguard, RegExp][] = [
  ['audit', /\b(audit|audited|social audit|yearly check|publish the accounts|publish accounts|show the accounts|public accounts|check (?:the |its |their |this )?(?:list|names|money|accounts|work|spending)|checked (?:every|each) (?:year|month|quarter))\b|தணிக்கை|கணக்கு வெளியிட|ऑडिट|लेखा जांच/u], ['etender', /\b(open tender|e-tender|etender|public tender|open bidding|lowest bidder)\b|திறந்த டெண்டர்|खुला टेंडर/u],
  ['sunset', /\b(for (one|two|three|1|2|3|a) years?|for \d+ months|temporary|temporarily|until|for a year|trial|pilot)\b|ஒரு வருடத்துக்கு|एक साल के लिए/u], ['hearing', /\b(public hearing|after asking|ask people first|consult|after a hearing|with consent|gram sabha approval|hear the families)\b|கருத்து கேட்டு|जन सुनवाई/u],
];

/** "and check the list every year" is a safeguard on the first idea, not a second idea. */
const CHECK = /^(?:(?:check|audit|publish|show) (?:the |its |their |this )?(?:list|names|money|accounts|work|spending)|hold a public hearing|ask people first)\b/;

const SPLIT = / (?:and then|and also|and|also|plus|but|then|while|மற்றும்|மேலும்|பிறகு|और|एवं|तथा|aur|mattrum) | [.;,!?।] /u;
/** "Tax the rich to pay for hospitals" is a purpose with a way to pay for it. */
const PURPOSE = / (?:to pay for|to fund|to build|and use (?:it|the money) for|so we can build) /;

/** Trouble with a useful thing: "stop the power cuts" asks for repair, not for a ban on electricity. */
const TROUBLE = /\b(leak\w*|overflow\w*|flowing|going into|entering|cuts?|shortages?|accidents?|deaths?|delays?|problems?|crowding|breakdowns?|wastage|queues?)\b|வெட்ட|தட்டுப்பாட|கசிவு|வீணா|வீண்|விபத்து|कटौती|किल्लत|दुर्घटना|हादस|रिसाव|बर्बादी|लीक/u;
const INDIC = /[\u0900-\u097f\u0b80-\u0bff]/, AIM = /^\S*(?:க்கு|க்காக|க்கும்) |^\S* के लिए /u, LIGHT = /^(?:கொடு|கொடுக்க|வழங்கு|வழங்க|தர வேண்டும|அமை|அமைக்க|दो|दें|देना|लगाओ|लगाएं|लगवाओ|बनाओ|बनाएं|बनाए|बनाना)$/u;
const EVERY = /\b(every|each|all) (house|home|household|houses|homes|households)\b|ஒவ்வொரு வீட்ட|எல்லா வீட்ட|हर घर|har ghar/u;
const KEY = /\b(keys?|chaabi|chabi|saavi)\b|சாவி|चाबी/u, NOBODY = /\b(nobody|no one|never|illegal|rule that|not allowed)\b/, FIT = /\b(new|guard|watch|watchman|camera|protect|fence|box|strong|stronger|cover)\b|புதிய|नया/u;
const BUYS = new Set(['tap', 'power', 'crop', 'ration', 'medicine', 'solar', 'gas', 'fuel', 'cattle', 'net']);
/** The main thing comes before these words; what follows is where, when, for whom or why. */
const HEAD = / (?:with|without|near|around|along|beside|behind|outside|next to|because|so that|so|in return for|during|when|if|instead of|to|for|from|at|in|on|across|until|by) /;
/** Words that describe another subject: "the price of onions" is about onions. */
const MODIFIER = new Set(['price', 'tax', 'wage', 'accounts']), STAFF = new Set(['doctor', 'teacher', 'police', 'staff', 'perks', 'creche', 'court', 'fire', 'waste', 'bus', 'mind']);
function readPart(raw: string, prev: Part | null): Part | null {
  raw = raw.replace(/\b(?:turn|convert|change) .+? into (?:an? |the )?/, 'build ').replace(/\bpay (?:the |our )?([a-z]+(?: [a-z]+)?) (?:more|better|higher)\b/, 'raise the pay of $1').replace(/\bpay (?:the |our |all )?([a-z]+(?: [a-z]+)?) (on time|within .+|every week|before .+)$/, 'wages of $1 on time $2'); const text = ' ' + raw.trim() + ' ', who = find(text, WHO_WORDS), acts0 = find(text, ACT_WORDS);
  let topics = find(text, TOPIC_WORDS); if (INDIC.test(text)) { const near = topics.filter(t => !/^\S* (?:से पहले|के बाद|முன்|பிறகு)/u.test(text.slice(t.end))); if (near.length) topics = near; } const away = topics.filter(t => !who.some(w => w.at <= t.at && w.end >= t.end && w.len > t.len)); if (away.length) topics = away; else if (who.length) topics = [];
  /* "Vaccinate the dogs": a word that is both the verb and a subject is only the subject when there is no other. */
  const real = topics.filter(t => t.of.id === 'tree' || !acts0.some(a => !a.weak && a.at <= t.at && a.end >= t.end)); if (real.length) topics = real;
  /* "Give every house a tap" is about the tap. */
  if (topics.length > 1 && EVERY.test(text)) { const rest = topics.filter(t => t.of.id !== 'house'); if (rest.length) topics = rest; }
  let head = text; const m = HEAD.exec(text); if (m && real.some(t => t.end <= m.index + 1 && (t.of.id === 'accounts' || !MODIFIER.has(t.of.id)))) head = text.slice(0, m.index + 1);
  if (head !== text) topics = topics.filter(t => t.end <= head.length);
  const free = acts0.filter(a => a.of.id === 'give' || !topics.some(t => t.at <= a.at && t.end >= a.end && t.len > a.len)), inHead = free.filter(a => a.end <= head.length), acts = inHead.some(a => !a.weak) ? inHead : free;
  const strong = acts.filter(a => !a.weak), early = acts.find(a => a.weak && inHead.includes(a) && head !== text); let a = strong[0] && (!early || inHead.includes(strong[0])) ? strong[0] : early ?? strong[0] ?? acts[0] ?? null;
  /* Tamil and Hindi put the main verb last, and a plain "give", "put" or "do" at the end only finishes it: "जुर्माना लगाओ" is a fine. */
  if (INDIC.test(text) && acts0.length) {
    const late = acts0.filter(x => !AIM.test(text.slice(x.end))), all = late.length ? late : acts0, end = all.at(-1)!, firm = all.filter(x => !x.weak), main = firm.filter(x => !LIGHT.test(x.w ?? '')).at(-1) ?? firm.at(-1) ?? end; a = { ...main, at: end.at, end: end.end, sov: true };
  }
  const money = sum(text), has = (id: string) => real.some(t => t.of.id === id);
  /* Money named with "give" or with no verb means cash, unless it is a fine, a tax or a price. */
  if (money.amt && !has('wage') && (!a || a.of.id === 'give' || a.weak)) { a = { of: actById('cash')!, at: a?.at ?? 0, end: a?.end ?? 0, weak: false, sov: a?.sov ?? false, len: 1 }; if (!has('pension') && !has('nrega')) topics = []; }
  let act = a && !a.weak ? a.of.id : '', topic: Topic | null = null;
  if (topics.length) {
    const main = topics.filter(t => !MODIFIER.has(t.of.id)), list = main.length ? main : topics;
    if (a && a.sov) topic = (list.filter(t => t.end <= a!.at + 1).at(-1) ?? list[0]!).of; else topic = ((a ? list.find(t => t.at >= a!.at) : null) ?? list[0]!).of;
    const other = (id: string) => list.find(t => t.of.id !== id)?.of ?? null, swap = (id: string, to: string) => { if (topic!.id === id || has(id)) { const o = other(id); if (o) { topic = o; act = to; } } };
    if (act === 'give' && has('accounts')) swap('accounts', 'partner');
    if (['fine', 'punish'].includes(act)) topic = list.find(t => t.of.bad)?.of ?? topic;
    if (['', 'allow', 'give', 'share', 'build', 'hire'].includes(act)) swap('shg', 'share');
    if (act !== 'study' && act !== 'publish' && act !== 'punish') swap('neighbour', 'trade');
    if (/\b(buy|get|import|bring) .+ from /.test(text) && BUYS.has(topic.id)) act = 'trade';
    if (['ban', 'limit', 'close', 'cut'].includes(act) && !topic.bad && !['wage', 'perks', 'tax'].includes(topic.id) && TROUBLE.test(text)) act = 'repair';
    if (act === 'give' && ['money', 'pension'].includes(topic.id)) act = 'cash';
    if (act === 'give' && topic.id === 'insurance') act = 'insure'; if (act === 'floor' && STAFF.has(topic.id)) act = 'raise';
    if (act === 'partner' && topic.id === 'neighbour') act = 'trade';
    if (has('tax') && ['ban', 'move', 'close', 'cut', 'limit', 'subsidy', 'waive', 'repair'].includes(act)) act = 'cuttax';
    if (has('wage') && STAFF.has(topic.id) && act !== 'deadline') act = ['cut', 'limit', 'ban', 'close'].includes(act) ? 'cut' : 'raise';
    if (topic.id === 'sabha' && ['celebrate', 'build', 'hire', ''].includes(act)) act = 'ask';
    /* Locks: opening one is a repair, handing out its key is sharing it, a new one is guarding it. */
    if (has('valve') || topic.id === 'valve') { const bad = ['punish', 'fine', 'ban', 'inspect', 'publish', 'digital', 'limit', 'require', 'tax'].includes(act); if (topic.id === 'tanker' && bad) { /* the man, not the lock */ } else { topic = topicById('valve')!; if (/\b(police case|file a case|fir)\b/.test(text)) act = 'punish'; else if (!bad && KEY.test(text)) act = 'share'; else if (NOBODY.test(text)) act = 'ban'; else if (!bad && FIT.test(text)) act = 'guard'; else if (!bad) act = 'repair'; } }
    if (['partner', 'sell'].includes(act) && /\b(price|prices|cheap|cheaply|fair|ration shops?|low cost)\b/.test(text)) act = 'subsidy';
    if (topic.id === 'bank' && /\b(guarantee|guaranteed|insure|insured|protect|safe)\b/.test(text)) act = 'insure';
    if (topic.id === 'dam' && /\b(gates?|release|slowly|shutters?)\b/.test(text)) act = 'limit';
    if (VOLUNTEER.test(text) && ['', 'build', 'hire', 'guard', 'repair', 'restore'].includes(act)) act = 'share';
  }
  if (act === 'ban' && free.filter(x => x.of.id === 'ban').length > 1) act = 'allow';
  const w = who.find(x => x.of.flag) ?? who[0] ?? null; let guess = false;
  if (!topic) { const id = (act && !(prev && act === prev.act) ? ACT_TOPIC[act] : undefined) ?? (w ? WHO_TOPIC[w.of.id] : undefined); if (id) { topic = topicById(id)!; guess = true; } }
  /* A monthly sum for people who cannot work is a pension. */
  if (act === 'cash' && money.per === 'm' && w && WHO_TOPIC[w.of.id] === 'pension' && (!topic || topic.id === 'money')) topic = topicById('pension')!;
  if (!topic && prev && a) { topic = topicById(prev.topic)!; guess = true; }
  if (!topic) return null;
  if (!act) {
    if (!a) { act = prev ? prev.act : topic.def; guess = true; }
    else if (a.of.id === 'hire' && !topic.bad) act = ['pension', 'money'].includes(topic.id) ? 'cash' : topic.id === 'wage' ? 'floor' : topic.def;
    else act = ['build', 'take'].includes(a.of.id) && !topic.bad && (a.of.id === 'take' || /\b(new|open)\b/.test(text)) ? a.of.id : topic.def;
  }
  return { act, topic: topic.id, who: w?.of.id ?? 'all', size: SMALL.test(text) ? 1 : BIG.test(text) ? 3 : 2, ...money, guess, said: raw.trim() };
}
/** Finds what the law says about the words themselves, before looking at powers. */
export function lawOf(text: string, parts: Part[], tier: Tier): Law | null {
  const t = clean(text).trim(), rank = { refuse: 3, stop: 2, care: 1 }; let best: Law | null = null;
  for (const l of LAWS) { if (best && rank[l.level] <= rank[best.level]) continue; const own = INDIC.test(t) ? INDIC_LAWS[l.id] : undefined, hit = l.when ? parts.some(p => l.when!({ act: p.act, topic: p.topic, who: p.who, tier })) : l.re.test(t) || !!own?.re.test(t); if (hit && !(l.not && l.not.test(t)) && !own?.not?.test(t)) best = l; }
  return best;
}
const VOLUNTEER = /\b(volunteers?|villagers run|community[- ]run|by the (community|people|villagers))\b/;
/** "Cut crime by hiring police": the means are the real idea when they start with a known verb. Otherwise they are detail. */
function means(s: string): string {
  const by = / by (?=\S)/.exec(s); if (!by || VOLUNTEER.test(s)) return s; const tail = s.slice(by.index + 4);
  const verb = find(' ' + tail + ' ', ACT_WORDS).find(x => x.at === 1 && !x.weak); return verb && find(' ' + tail + ' ', TOPIC_WORDS).some(x => x.at >= verb.end) ? tail : s.slice(0, by.index);
}
export function read(text: string, tier: Tier): Reading {
  const t = clean(text.slice(0, 400)), parts: Part[] = []; let funding: Funding | null = null;
  const [first, ...rest] = t.split(PURPOSE), whole = (first + (rest.length ? ' . build ' + rest.join(' ') : '')).split(/(?<= [.;!?।]) /u).map(means).join(' ');
  let chunks = whole.split(SPLIT).map(x => x?.trim() ?? '').filter(Boolean);
  /* "गेहूं, चावल के दाम तय करो": in a verb-last language, names listed before the verb belong to it. */
  if (INDIC.test(t)) { const out: string[] = []; let wait = ''; for (const c of chunks) { const full = wait ? `${wait} ${c}` : c; if (find(' ' + c + ' ', ACT_WORDS).length) { out.push(full); wait = ''; } else wait = full; } if (wait) out.push(wait); chunks = out; }
  let hold = '';
  for (const c of chunks) {
    if (parts.length >= 4) break; if (parts.length && CHECK.test(c)) continue; const p = readPart(c, parts.at(-1) ?? null);
    if (!p) { hold = `${hold} ${c}`.trim(); const again = readPart(hold, parts.at(-1) ?? null); if (again && !parts.some(x => x.act === again.act && x.topic === again.topic)) { parts.push(again); hold = ''; } continue; }
    /* "women and children": the second half adds nothing new, so it belongs to the first. */
    const same = parts.find(x => x.topic === p.topic && x.act === p.act); if (same) { if (same.who === 'all') same.who = p.who; if (!same.amt) { same.amt = p.amt; same.per = p.per; } continue; }
    const last = parts.at(-1); if (p.guess && last && !find(' ' + c + ' ', TOPIC_WORDS).length && !find(' ' + c + ' ', ACT_WORDS).length) { if (last.who === 'all') last.who = p.who; continue; }
    parts.push(p); hold = '';
  }
  for (const [f, re] of FUND) if (!funding && re.test(t)) funding = f;
  return { ok: parts.length > 0, parts, law: lawOf(text, parts, tier), funding, safeguards: GUARD.filter(([, re]) => re.test(t)).map(([g]) => g), missing: parts.length ? '' : 'topic' };
}
export { whoById };
