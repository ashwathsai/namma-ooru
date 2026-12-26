/** Turns an idea into a clause the rest of the game already understands: cost, effects now and later, risk, range and reasons.
 *  The whole idea is written inside the clause id, so bills, votes, courts, saves and score checks need no special case.
 *  Id:  i:<level>:<act>:<topic>:<who>:<rupees><m|y|o>:<law>:<route> */
import { SERVICES, type Fx, type Group, type Tier } from '../types';
import type { ClauseDef } from '../content/clauses';
import { actById, PER_HEAD, plus, type Act, type Ctx } from './acts';
import { lawById, LAW_NAME, type Law } from './laws';
import { lawOf, read, type Part, type Reading } from './read';
import { topicById, whoById, type Topic, type Who } from './topics';
import { barred } from '../content/local';

export type Route = 'own' | 'scheme' | 'ask';
export interface IdeaClause extends ClauseDef { idea: { act: string; topic: string; who: string; route: Route; law: string; spread: number; stopped: boolean } }
const TC: Record<Tier, string> = { village: 'v', city: 'c', state: 's', union: 'u' }, CT: Record<string, Tier> = { v: 'village', c: 'city', s: 'state', u: 'union' };
export const isIdea = (id: string): boolean => id.startsWith('i:');
export const POWER_NAME: Record<Topic['power'], string> = { L: 'local bodies, under the Eleventh and Twelfth Schedules', T: 'towns and State governments', S: 'State governments, under the State List', C: 'both the Union and the States, under the Concurrent List', U: 'the Union Government, under the Union List' };
const LOCAL_TAX = new Set(['property', 'tap', 'market', 'waste', 'banner', 'tax', 'traffic', 'drain', 'light', 'plastic', 'noise', 'encroach']);
/** Excise, customs, income and company tax belong to the Union (Union List 82 to 85). */
const UNION_TAX = new Set(['fuel', 'tax', 'wealth', 'gas', 'drugs', 'medicine', 'factory', 'bank', 'ev', 'laptop', 'solar', 'price']);
/** Cheap things any elected member may do about any subject. */
const FREE = new Set(['teach', 'publish', 'ask', 'study', 'celebrate', 'reward']), TOGETHER = new Set(['police', 'crime', 'sport', 'skill', 'craft', 'farm', 'fish', 'cattle', 'river', 'mind', 'medicine']);

/** Who may do this, and what happens if you may not. */
export function routeOf(act: Act, t: Topic, tier: Tier): { route: Route; why: string } {
  const by = `This belongs to ${POWER_NAME[t.power]}.`;
  if (tier === 'village' || tier === 'city') {
    if (FREE.has(act.id) || (act.id === 'share' && TOGETHER.has(t.id))) return { route: 'own', why: t.power === 'L' ? 'This is within your own powers.' : `${by} You may still do this part yourself.` };
    if (act.kind === 'tax') return LOCAL_TAX.has(t.id) ? { route: 'own', why: 'State law lets local bodies charge this (Articles 243H and 243X).' } : { route: 'ask', why: `A local body may only collect the taxes State law allows. ${by}` };
    if (t.power === 'L' || (t.power === 'T' && tier === 'city')) return { route: 'own', why: act.kind === 'rule' ? 'Local bodies may make small rules on this, called bye-laws.' : 'This is within your own powers.' };
    return { route: 'ask', why: by };
  }
  if (tier === 'state') return t.power === 'U' && !FREE.has(act.id) ? { route: 'ask', why: by } : { route: 'own', why: t.power === 'C' ? 'Shared power. A Union law on the same point would override yours (Article 254).' : 'This is within the powers of the State.' };
  if (act.kind === 'tax' && UNION_TAX.has(t.id)) return { route: 'own', why: 'The Union sets this tax (Union List entries 82 to 85).' };
  if (t.power === 'U' || t.power === 'C' || FREE.has(act.id)) return { route: 'own', why: t.power === 'C' ? 'Shared power. Parliament may make this law.' : 'This is a Union power.' };
  return act.kind === 'rule' || act.kind === 'tax' ? { route: 'ask', why: `${by} You can offer a model law and money, but each State decides.` } : { route: 'scheme', why: `${by} You can pay for a national scheme that States run.` };
}
export const ideaId = (p: Part, tier: Tier, law: Law | null): string => {
  const act = actById(p.act)!, t = topicById(p.topic)!, route = routeOf(act, t, tier).route;
  return `i:${TC[tier]}:${p.act}:${p.topic}:${p.who}:${p.amt ? Math.round(p.amt) + (p.per || 'o') : '0'}:${law && law.level !== 'refuse' ? law.id : 'ok'}:${route[0]}`;
};
const OPEN: Record<Tier, string> = { village: 'the State', city: 'the State', state: 'the Union', union: 'the States' };
const times = (o: Record<string, number> | undefined, k: number) => o && Object.fromEntries(Object.entries(o).map(([a, v]) => [a, v * k]));
const scale = (fx: Fx, k: number): Fx => ({ ...fx, svc: times(fx.svc as Record<string, number>, k) as Fx['svc'], grp: times(fx.grp as Record<string, number>, k) as Fx['grp'], leak: fx.leak && fx.leak * k, floodSafe: fx.floodSafe && fx.floodSafe * k, heatSafe: fx.heatSafe && fx.heatSafe * k, buffer: fx.buffer && fx.buffer * k, econ: times(fx.econ as Record<string, number>, k) as Fx['econ'], cash: fx.cash && fx.cash * k });

/** The v1 clauses are the best-known answers. An idea that means the same thing counts as the same answer when a problem looks for its cause. */
const SAME: Record<string, [string[], string[]]> = {
  borewell: [['borewell'], ['build', 'hire', 'give']], tanks: [['lake', 'encroach', 'canal'], ['restore', 'repair', 'build', 'move', 'share', 'guard']], meters: [['tap', 'borewell', 'factory'], ['tax', 'limit', 'fine', 'require', 'capprice', 'digital']], pipes: [['tap', 'drain'], ['build', 'repair', 'give', 'partner']], tankers: [['tanker', 'valve'], ['repair', 'share', 'guard', 'hire', 'move', 'build', 'close', 'limit', 'inspect', 'digital', 'fine', 'require', 'publish', 'take', 'ban', 'punish']],
  roads: [['road', 'bridge'], ['build', 'repair', 'hire', 'partner']], upkeep: [['road', 'accounts', 'tap', 'school'], ['require', 'fine', 'deadline', 'punish', 'inspect', 'repair']], drains: [['drain', 'disaster'], ['build', 'repair', 'share', 'hire', 'restore']], buses: [['bus', 'ambulance'], ['hire', 'build', 'give', 'subsidy']],
  teachers: [['teacher'], ['hire', 'train', 'cash']], classrooms: [['school', 'toilet'], ['build', 'repair']], meals: [['meal', 'ration'], ['give', 'build', 'share', 'hire', 'insure']], attendance: [['teacher', 'staff', 'doctor', 'office'], ['publish', 'inspect', 'digital', 'deadline', 'fine', 'require', 'punish']],
  nurses: [['doctor', 'clinic'], ['hire', 'build', 'cash', 'train', 'reward']], hospital: [['hospital'], ['build', 'repair', 'partner']], medstock: [['medicine'], ['publish', 'inspect', 'digital', 'punish', 'give']], insurance: [['insurance', 'hospital'], ['insure', 'give']],
  houses: [['house', 'slum', 'disaster'], ['build', 'repair', 'give', 'subsidy']], titles: [['land', 'slum'], ['give', 'publish', 'digital', 'deadline', 'allow']], rentlaw: [['rent'], ['capprice', 'limit', 'require', 'publish']],
  feeders: [['power', 'canal'], ['build', 'repair', 'limit']], solar: [['solar'], ['build', 'subsidy', 'give', 'partner', 'require', 'share']], freepower: [['power'], ['give', 'subsidy']], smartmeter: [['power'], ['digital', 'require', 'inspect', 'fine', 'tax', 'publish', 'punish']],
  patrol: [['police', 'womensafe', 'light', 'crime'], ['hire', 'guard', 'build', 'share', 'repair']], cctv: [['camera'], ['build', 'require', 'partner', 'digital']], fastcourt: [['court'], ['hire', 'deadline', 'build', 'digital', 'repair']],
  works: [['nrega', 'job'], ['hire', 'build', 'cash', 'give']], industry: [['factory', 'job'], ['partner', 'build', 'cuttax', 'subsidy', 'reward']], skills: [['skill', 'job'], ['train', 'build', 'give', 'reserve', 'partner', 'hire']], payfast: [['wage', 'accounts', 'market'], ['deadline', 'fine', 'require', 'digital', 'floor']],
  floorprice: [['crop'], ['floor', 'subsidy', 'cash', 'insure']], stores: [['crop', 'market', 'farm'], ['build', 'share', 'lend', 'trade', 'allow', 'digital']], sandban: [['sand'], ['ban', 'close', 'limit', 'fine', 'punish', 'guard', 'inspect']], waste: [['waste', 'plastic'], ['hire', 'require', 'build', 'share', 'repair', 'ban', 'reward', 'fine']],
  trees: [['tree', 'heat', 'forest'], ['restore', 'build', 'share', 'guard', 'give']], polluters: [['air', 'river', 'factory'], ['fine', 'close', 'inspect', 'publish', 'punish', 'ban', 'restore', 'limit']], etenders: [['accounts', 'bribe'], ['publish', 'digital', 'require', 'inspect', 'ask']], vigilance: [['bribe', 'accounts', 'office', 'staff'], ['inspect', 'punish', 'build', 'hire', 'guard', 'reward']],
  cashhelp: [['money', 'pension', 'ration'], ['cash', 'give', 'insure']], fuelcut: [['fuel'], ['cuttax', 'subsidy']], bankrules: [['bank'], ['limit', 'inspect', 'publish', 'require', 'punish', 'fine']], reserve: [['fuel', 'ration', 'crop'], ['build', 'trade', 'insure']],
};
const LIKE = new Map<string, string[]>();
for (const [id, [ts, as]] of Object.entries(SAME)) for (const t of ts) for (const a of as) LIKE.set(`${a}:${t}`, [...(LIKE.get(`${a}:${t}`) ?? []), id]);

LIKE.set('hire:tap', ['patrol']); LIKE.set('guard:tap', ['patrol']); LIKE.set('share:tap', ['tankers']); LIKE.set('inspect:tap', [...(LIKE.get('inspect:tap') ?? []), 'tankers']);

const cache = new Map<string, IdeaClause | null>();
/** Reads a clause id back into a full clause. Returns null if the id is not one the reader could have made. */
export function ideaClause(id: string): IdeaClause | null {
  if (cache.has(id)) return cache.get(id)!; const c = make(id); if (cache.size > 600) cache.clear(); cache.set(id, c); return c;
}
function make(id: string): IdeaClause | null {
  const [i, tc, a, tp, wh, am, lw, rt, ...rest] = id.split(':'); if (i !== 'i' || rest.length) return null;
  const tier = CT[tc ?? ''], act = actById(a ?? ''), t = topicById(tp ?? ''), w = wh === 'all' ? null : whoById(wh ?? ''), law = lw === 'ok' ? null : lawById(lw ?? ''), money = /^(\d{1,10})([myo])$|^0$/.exec(am ?? '');
  if (!tier || !act || !t || w === undefined || law === undefined || law?.level === 'refuse' || !money) return null;
  const { route, why } = routeOf(act, t, tier); if (route[0] !== rt) return null;
  const amt = money[1] ? Number(money[1]) * (money[2] === 'm' ? 12 : 1) : 0, once = money[2] === 'o', people = w && t.id !== 'money' ? w : w;
  const c: Ctx = { t, w: people, tier, name: t.name, amt: once ? 0 : amt, once, share: w ? w.share : 1, g: k => Object.fromEntries(SERVICES.filter(s => t.svc[s]).map(s => [s, t.svc[s]! * k])) as Fx['svc'], fans: k => times((w && Object.keys(w.grp).length ? w.grp : t.fans) as Record<string, number>, k) as Fx['grp'], supply: k => t.supply ? { [t.supply]: k } as Partial<Record<Group, number>> : { traders: k * .3 } };
  const o = act.rule(c); let { cap, year, legal, graft, spread } = o, now = o.now, later = o.later, catch_ = o.catch, name = say(act, t, w), vec = o.vec;
  if (once && amt && ['cash', 'give', 'subsidy'].includes(act.id)) { cap = Math.min(3, c.share * amt / PER_HEAD[tier]); year = 0; }
  if (amt && ['cash', 'give', 'subsidy'].includes(act.id)) name = `${name}, ${rupees(Number(money[1]))}${money[2] === 'm' ? ' a month' : money[2] === 'y' ? ' a year' : ' once'}`;
  if (act.kind === 'rule' && (tier === 'village' || tier === 'city') && route === 'own') { legal += .03; spread += .08; }
  if (route === 'scheme') { later = later.map(l => ({ ...l, in: l.in + 1, fx: scale(l.fx, .85) })); graft += .1; spread += .08; }
  const stopped = law?.level === 'stop';
  if (route === 'ask' && !stopped) {
    name = `Ask ${OPEN[tier]}: ${name.charAt(0).toLowerCase()}${name.slice(1)}`; cap = .0008; year = 0; graft = 0; legal = 0; spread = .6;
    now = { influence: -1, grp: times(plus(now?.grp, {}) as Record<string, number>, .12) as Fx['grp'] }; later = later.slice(0, 1).map(l => ({ in: l.in + 2, fx: scale({ ...l.fx, cash: undefined }, .34), why: `Your letter was answered. ${l.why}` })); vec = times(vec as Record<string, number>, .4)!; catch_ = 'They may agree to a small part of it, or never reply at all.';
  }
  if (law) legal = 1 - (1 - legal) * (1 - law.risk);
  if (stopped) { name = LAW_NAME[law!.id] ?? 'An unlawful step'; later = [{ in: 1, fx: { influence: -3, grp: { all: -1.5 } }, why: `The court stopped "${name.toLowerCase()}" before it could begin` }]; now = { integrity: -5, constitution: -4, press: 6, grp: times(now?.grp as Record<string, number>, .3) as Fx['grp'] }; cap = Math.min(Math.max(cap, 0), .004); year = 0; catch_ = 'Your officer has written down that you were warned.'; }
  const svc = SERVICES.filter(s => t.svc[s]).sort((x, y) => Math.abs(t.svc[y]!) - Math.abs(t.svc[x]!))[0] ?? 'jobs';
  return { id, name, what: why, svc, tiers: [tier], cap, year, now, later, vec, legal: Math.min(.95, legal), graft: Math.min(.9, graft), catch: catch_, like: stopped || route === 'ask' ? [] : LIKE.get(`${act.id}:${t.id}`) ?? [], idea: { act: act.id, topic: t.id, who: w?.id ?? 'all', route, law: law?.id ?? '', spread, stopped } };
}
export const rupees = (n: number): string => n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(2)} lakh` : `₹${n.toLocaleString('en-IN')}`;
/** Better words where the general sentence sounds odd. */
const GIFT: Record<string, string> = { craft: 'sarees and cloth', waste: 'waste collection', land: 'land papers', clinic: 'health check-ups', hospital: 'hospital treatment', sport: 'sports kits', net: 'internet', bus: 'bus travel', train: 'train travel', metro: 'metro travel', power: 'electricity', money: 'cash help', loan: 'loans', teacher: 'extra teachers', doctor: 'doctor visits', school: 'schooling', college: 'college education', road: 'road repairs', solar: 'solar panels', farm: 'seeds and tools', skill: 'skills training', ev: 'electric vehicles', lake: 'lake cleaning', job: 'job placement', wage: 'work clothes and gloves', ambulance: 'ambulance rides', exam: 'coaching', womensafe: 'safety kits for women', heat: 'shade and water', drain: 'drain cleaning', library: 'books', cinema: 'cinema tickets', gas: 'cooking gas', crop: 'crop support', house: 'houses', court: 'legal aid', cattle: 'cattle', disaster: 'flood shelters', tree: 'saplings', light: 'street lights', market: 'market stalls', auto: 'auto rides', festival: 'festival gifts', police: 'police protection', wedding: 'help with weddings' };
const RULE: Record<string, string> = { waste: 'waste sorting', rain: 'rainwater pits', traffic: 'helmets and road rules', language: 'the language rule', dress: 'the uniform rule', camera: 'cameras', solar: 'solar panels', toilet: 'toilets', insurance: 'insurance', vaccine: 'vaccines', school: 'school attendance', election: 'voting', drain: 'drain connections', accounts: 'published accounts', heat: 'shade and water at work', creche: 'child care at work', fire: 'fire safety', foodsafe: 'food testing' };
const SAY: Record<string, string> = { 'raise:waste': 'Raise the pay of sanitation workers', 'raise:bus': 'Raise the pay of drivers and conductors', 'raise:court': 'Raise the pay of court staff', 'raise:fire': 'Raise the pay of fire crews', 'raise:mind': 'Raise the pay of counsellors', 'limit:dam': 'Open the dam gates a little at a time', 'insure:bank': 'Guarantee the money people keep in banks', 'limit:gold': 'Limit gold and luxury imports', 'ban:gold': 'Stop gold imports', 'repair:valve': 'Break the lock and keep the valve open', 'share:valve': 'Give the key of the valve to the people who use it', 'guard:valve': 'Put a new lock on the valve, with a public key', 'ban:valve': 'Ban private locks on public water', 'punish:valve': 'File a case against whoever locks public water', 'fine:valve': 'Fine whoever locks public water', 'inspect:valve': 'Check the valve every morning', 'publish:valve': 'Write the water timings on a board', 'digital:valve': 'Put a meter and an alarm on the valve', 'restore:tree': 'Plant and protect trees', 'build:tree': 'Plant and protect trees', 'restore:pension': 'Bring back the old pension scheme', 'build:tap': 'Build a water tank and pipes', 'tax:tax': 'Raise taxes in general', 'cuttax:tax': 'Cut taxes in general', 'celebrate:festival': 'Hold a festival', 'celebrate:sport': 'Hold a sports meet', 'celebrate:statue': 'Put up a statue or a new name', 'hire:bus': 'Run more buses', 'hire:waste': 'Hire more people to collect waste', 'hire:nrega': 'Give more days of paid village work', 'hire:job': 'Create more government jobs', 'hire:court': 'Hire more judges and clear old cases', 'hire:creche': 'Hire more anganwadi workers', 'hire:mind': 'Hire counsellors', 'hire:ambulance': 'Run more ambulances', 'hire:fire': 'Hire more fire crews', 'hire:army': 'Spend more on the armed forces', 'train:skill': 'Run skills training', 'train:job': 'Train people for jobs', 'teach:skill': 'Teach new skills', 'move:encroach': 'Clear encroachments', 'move:slum': 'Move families to another place', 'move:market': 'Move street sellers to a new place', 'move:house': 'Clear houses from this land', 'guard:dogs': 'Sterilise and vaccinate stray dogs', 'guard:fever': 'Control mosquitoes and fever', 'guard:police': 'Send out more police patrols', 'guard:womensafe': 'Protect women in public places', 'guard:wedding': 'Protect couples and stop dowry', 'guard:crime': 'Guard against theft and crime', 'limit:hours': 'Shorten working hours', 'limit:currency': 'Control inflation and money supply', 'limit:dogs': 'Control stray dogs', 'limit:screen': 'Limit phones and social media', 'limit:exam': 'Limit coaching and exam pressure', 'floor:wage': 'Guarantee a minimum wage', 'floor:crop': 'Guarantee a minimum price for crops', 'capprice:price': 'Cap everyday prices', 'waive:loan': 'Cancel loans', 'close:perks': 'Cut the pay and perks of politicians', 'cut:perks': 'Cut the pay and perks of politicians', 'ask:sabha': 'Hold open Gram Sabha meetings', 'share:police': 'Start a volunteer night watch', 'share:sabha': 'Let people take part in decisions', 'trade:neighbour': 'Make a deal with a neighbour', 'insure:insurance': 'Insure families', 'build:court': 'Set up fast courts', 'build:rain': 'Build rainwater pits', 'build:office': 'Open a government service centre', 'deadline:office': 'Fix a time limit for certificates and complaints', 'digital:office': 'Take complaints and papers by phone', 'punish:bribe': 'Punish people who take bribes', 'punish:caste': 'Punish caste discrimination', 'inspect:bribe': 'Catch bribe-takers by surprise', 'build:shg': 'Form self-help groups', 'reserve:seat': 'Reserve seats in elected houses', 'give:citizen': 'Give citizenship to refugees', 'deadline:citizen': 'Decide citizenship papers on time', 'limit:quota': 'Change the reservation rules', 'ban:quota': 'End reservation in education and jobs', 'study:quota': 'Hold a caste survey', 'require:election': 'Make voting compulsory', 'partner:waste': 'Give the waste contract to a company', 'publish:election': 'Publish election facts openly', 'cuttax:cinema': 'Cut the tax on cinema tickets', 'repair:tap': 'Repair the water pipes', 'give:meal': 'Give free school meals', 'allow:foodsafe': 'Allow street food', 'close:bank': 'Close down weak banks', 'raise:creche': 'Raise the pay of anganwadi workers' };
/** Only these acts help somebody, so only these name them. */
const HELPS = new Set(['build', 'give', 'cash', 'subsidy', 'hire', 'train', 'lend', 'waive', 'insure', 'reserve', 'guard', 'teach', 'reward', 'share', 'restore', 'repair', 'raise', 'floor', 'partner']), PEOPLE_TOPIC = new Set(['teacher', 'doctor', 'police', 'staff']);
function say(act: Act, t: Topic, w: Who | null): string {
  const who = w && HELPS.has(act.id) && w.id !== 'labour' ? ` ${act.id === 'cash' || act.id === 'lend' ? 'to' : act.id === 'teach' ? 'to' : 'for'} ${w.name}` : '', own = SAY[`${act.id}:${t.id}`]; if (t.id === 'valve' && act.id === 'share' && w) return `Give the key of the valve to the ${w.name} who use it`; if (own) return /families|women|people|job|worker/.test(own) && !who ? own : own.includes(w?.name ?? '#') ? own : own + who;
  if (act.id === 'hire' && PEOPLE_TOPIC.has(t.id)) return `Hire more ${t.name}${who}`;
  if (act.id === 'cash') return t.id === 'money' ? `Pay money${who || ' to families'}` : t.id === 'pension' ? `Pay a higher pension${who === ' to older people' ? '' : who}` : `Pay money${who || ' to families'} for ${t.name}`;
  if (act.id === 'require') return `Make ${RULE[t.id] ?? `rules on ${t.name}`} compulsory`;
  const name = act.id === 'give' || act.id === 'subsidy' ? GIFT[t.id] ?? t.name : t.name, s = act.say.replace('{t}', name).replace('{w}', '');
  return who && !name.includes(w!.name) ? s + who : s;
}

/* ---------- What the player sees ---------- */
export interface Advice { ok: boolean; level: 'ok' | 'ask' | 'care' | 'stop' | 'bar' | 'refuse' | 'unclear'; reading: Reading; ids: { id: string; level: 1 | 2 | 3 }[]; law: Law | null; line: string; ways: string[] }
const HELP = ['Repair the school toilets', 'Run a late bus for women', 'Fine factories that dump waste in the river'];
/** The officer's answer to a sentence. */
export function advise(text: string, tier: Tier, stateId = ''): Advice {
  const reading = read(text, tier), { law, parts } = reading;
  if (law?.level === 'refuse') return { ok: false, level: 'refuse', reading, ids: [], law, line: law.why, ways: law.ways };
  if (!parts.length) return { ok: false, level: law ? 'stop' : 'unclear', reading, ids: [], law, line: law ? law.why : 'I could not tell what this is about. Say what should happen, to what, and for whom.', ways: law ? law.ways : HELP };
  const own = parts.map(p => lawOf(p.said, [p], tier)), any = own.some(Boolean), ids = parts.map((p, i) => ({ id: ideaId(p, tier, any ? own[i]! : i === 0 ? law : null), level: p.size })), cs = ids.map(x => ideaClause(x.id)!), asks = cs.filter(c => c.idea.route === 'ask');
  const bar = ids.map(x => barred(stateId, tier, x.id)).find(Boolean); if (bar) return { ok: false, level: 'bar', reading, ids: [], law: { id: 'bar', level: 'stop', risk: 1, re: /$^/, ...bar }, line: bar.why, ways: bar.ways };
  if (law?.level === 'stop') return { ok: true, level: 'stop', reading, ids, law, line: law.why, ways: law.ways };
  if (law) return { ok: true, level: 'care', reading, ids, law, line: law.why, ways: law.ways };
  if (cs[0]!.idea.route === 'ask') return { ok: true, level: 'ask', reading, ids, law: null, line: asks[0]!.what, ways: nearBy(parts[0]!, tier) };
  return { ok: true, level: 'ok', reading, ids, law: null, line: cs[0]!.what, ways: [] };
}
/** Things on the same subject that this level of government can do itself. */
function nearBy(p: Part, tier: Tier): string[] {
  const t = topicById(p.topic)!; return ['teach', 'share', 'publish', 'ask', 'repair', 'build'].map(a => actById(a)!).filter(a => a.id !== p.act && routeOf(a, t, tier).route !== 'ask').slice(0, 2).map(a => say(a, t, null));
}
/** The honest range for one number: what the rule expects, give or take what nobody can know. */
export const between = (v: number, spread: number): [number, number] => { const a = v * (1 - spread), b = v * (1 + spread); return a < b ? [a, b] : [b, a]; };
export { read, lawById, topicById, whoById, actById };
