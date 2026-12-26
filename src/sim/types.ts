import type { Made } from './scenario';
import type { Out } from './neighbours';
export const SERVICES = ['roads', 'schools', 'health', 'water', 'homes', 'power', 'safety', 'jobs', 'nature'] as const;
export type Service = typeof SERVICES[number];
export const SERVICE_NAME: Record<Service, string> = { roads: 'Roads and buses', schools: 'Schools', health: 'Health', water: 'Water', homes: 'Homes', power: 'Power', safety: 'Safety and courts', jobs: 'Jobs and farming', nature: 'Rivers, air and waste' };
export const GROUPS = ['farmers', 'workers', 'traders', 'youth', 'women', 'elders'] as const;
export type Group = typeof GROUPS[number];
export const GROUP_NAME: Record<Group, string> = { farmers: 'Farmers', workers: 'Workers', traders: 'Traders', youth: 'Young people', women: 'Women', elders: 'Elders' };
export const AXES = ['welfare', 'market', 'green', 'order', 'clean'] as const;
export type Axis = typeof AXES[number];
export const AXIS_NAME: Record<Axis, string> = { welfare: 'welfare spending', market: 'private business', green: 'environment', order: 'law and order', clean: 'clean government' };
export type Vec = Partial<Record<Axis, number>>;
export type Tier = 'village' | 'city' | 'state' | 'union';
export const TIERS: Tier[] = ['village', 'city', 'state', 'union'];
export type RoleId = 'ward' | 'thalaivar' | 'councillor' | 'mayor' | 'mla' | 'minister' | 'cm' | 'mp' | 'pm' | 'president' | 'opposition';
export type Office = Exclude<RoleId, 'opposition' | 'minister'>;
export type EconKey = 'growth' | 'inflation' | 'repo' | 'oil' | 'usd' | 'reserves' | 'bank' | 'yield';

/** One bundle of effects. Numbers are points on 0-100 scales unless noted. */
export interface Fx {
  svc?: Partial<Record<Service, number>>;
  grp?: Partial<Record<Group | 'all', number>>;
  /** share of one year of the tier's revenue */
  cash?: number;
  integrity?: number; influence?: number; standing?: number; press?: number; constitution?: number;
  /** change in the share of public money that is stolen or wasted */
  leak?: number;
  econ?: Partial<Record<EconKey, number>>;
  /** mood of every bloc in the house */
  mood?: number;
  /** heat added to the player's secrets */
  heat?: number;
  /** protection levels */
  floodSafe?: number; heatSafe?: number; buffer?: number;
}
export interface Area { tier: Tier; name: string; services: Record<Service, number>; reform: Record<Service, number>; groups: Record<Group, number>; expect: number; leak: number; floodSafe: number; heatSafe: number; buffer: number }
export interface Recurring { id: string; label: string; yearly: number; until: number }
export interface Budget { cash: number; revenue: number; tax: number; outlay: number; alloc: Record<Service, number>; committed: number; recurring: Recurring[]; last: BudgetLine[]; overdraftQ: number }
export interface BudgetLine { label: string; amount: number }
export interface Bond { id: string; tier: Tier; amount: number; rate: number; issued: number; due: number; label: string }
export interface EconPoint { turn: number; growth: number; inflation: number; repo: number; oil: number; usd: number; reserves: number; bank: number; yield: number }
export interface Econ extends Omit<EconPoint, 'turn'> { hist: EconPoint[]; provisional: { turn: number; growth: number; inflation: number }[]; shocks: { label: string; key: EconKey; add: number; left: number }[]; /** Strain on the rupee and the banks at the end of the last quarter, 0 to 100. */ strain?: { rupee: number; bank: number }; /** Loans given in good years that may still go bad. */ credit?: number }
export interface Party { id: string; name: string; short: string; symbol: string; color: string; stance: Record<Axis, number>; leaderId: string; vote: number; mood: number; funds: number }
export interface Politician { id: string; name: string; g: 'f' | 'm'; partyId: string; skill: number; greed: number; dirt: number; dirtKnown: number; grudge: number; origin?: string; ruined?: boolean }
export interface Ask { kind: 'clause' | 'dropSafeguard' | 'works' | 'post'; clause?: string; text: string }
export interface Bloc { id: string; leaderId: string; partyId: string; seats: number; stance: Record<Axis, number>; mood: number; loyalty: number; greed: number; known: boolean; ask: Ask; owed: number; memory: string[] }
export type HouseId = 'panchayat' | 'council' | 'assembly' | 'loksabha' | 'rajyasabha';
export interface House { id: HouseId; name: string; seats: number; blocs: Bloc[]; gov: string[]; playerSeat: number }
export type Funding = 'account' | 'reallocate' | 'tax' | 'borrow' | 'partner';
export type Safeguard = 'audit' | 'etender' | 'sunset' | 'hearing';
/** `k` is how well it really went, drawn when the law begins. */
export interface BillClause { id: string; level: 1 | 2 | 3; k?: number }
export interface BlocVote { blocId: string; yes: number; no: number; abstain: number; why: string[] }
export interface VoteResult { house: HouseId; yes: number; no: number; abstain: number; need: number; passed: boolean; blocs: BlocVote[]; note: string }
export interface Bill { id: string; title: string; kind: string; money: boolean; amendment: boolean; problemId: string | null; clauses: BillClause[]; funding: Funding; safeguards: Safeguard[]; status: 'tabled' | 'passed' | 'failed' | 'withdrawn' | 'struck' | 'ordinance' | 'lapsed'; turn: number; vec: Record<Axis, number>; capital: number; yearly: number; legal: number; popular: number; lobby: Record<string, number>; tried: string[]; votes: VoteResult[]; expires?: number; tier: Tier; evidence: number; dropped: string[]; say?: string; via?: number[]; walked?: number; c?: number }
export interface Clue { causeId: string; method: Method; text: string; weight: number; turn: number; c?: number }
export type Method = 'voice' | 'site' | 'papers' | 'audit';
export interface Problem { id: string; def: string; tier: Tier; cause: string; clues: Clue[]; tried: Method[]; age: number; status: 'open' | 'solved' | 'faded'; fix: number; seenAt: number; solvedTurn?: number; c?: number; n?: number }
export interface Delayed { due: number; fx: Fx; why: string; tier: Tier; billId?: string; c?: number }
export interface Memory { turn: number; text: string; delta: number }
export interface Citizen { id: string; name: string; g: 'f' | 'm'; age: number; job: string; group: Group; need: Service; place: 'village' | 'town' | 'city'; spot: string; feel: number; memories: Memory[]; talked: number; child?: boolean; look: number }
/** One news house: who owns it, how it feels about you (0 to 100), and how much public advertising it lives on. */
/** Somebody you stopped for in the street: what hurt them that day, how bad it was, and whether you fixed it. */
export interface Met { id: string; name: string; turn: number; need: Service; was: number; helped?: boolean }
/** An invented country: how it feels about us (0 to 100), trade, extra duties, and how far the talks about the old quarrel have come. */
export interface Land { id: string; rel: number; deal: boolean; duty: 0 | 1 | 2; talks: number; settled: boolean; seen?: number; last?: number; lent?: number }
export interface PressHouse { owner: string; mood: number; ads: number }
export interface PromiseItem { id: string; text: string; kind: 'service' | 'tax' | 'bill' | 'debt' | 'clean'; service?: Service; target: number; tier: Tier; made: number; due: number; to?: string; status: 'open' | 'kept' | 'broken'; note?: string; c?: number }
export interface Secret { id: string; owner: string; title: string; turn: number; amount: number; heat: number; out: boolean; c?: number }
export interface CourtCase { id: string; kind: 'bill' | 'corruption' | 'pil' | 'defamation'; title: string; text: string; stage: number; due: number; strength: number; billId?: string; secretId?: string; tried: string[]; status: 'open' | 'won' | 'lost' | 'settled'; outcome?: string; opened: number; c?: number }
export interface ActiveCrisis { def: string; turn: number; member: boolean; lateNote: string; /** Money crises: what brought it here. */ why?: string[]; c?: number }
export interface ActiveOffer { def: string; company: string; amount: number; c?: number }
export interface DeskFile { id: string; def: string; flawed: boolean; checked: string[]; sentBack: boolean; turn: number }
export interface NewsItem { turn: number; paper: number; head: string; body: string; tone: number; c?: number }
export interface LogLine { turn: number; what: string; delta: number; why: string; unit?: string; c?: number }
export interface Campaign { office: Office; due: number; partyId: string; momentum: number; actions: Record<string, number>; cashForVotes: number; allies: string[]; rivals: string[]; by: boolean; spent: number; debate?: { score: number; lines: string[] } }
export interface GroupVote { group: Group; share: number; support: number; why: string }
export interface ElectionResult { turn: number; office: Office; won: boolean; you: number; field: { name: string; party: string; share: number }[]; groups: GroupVote[]; why: { label: string; pts: number }[]; seats?: Record<string, number>; total?: number; text: string }
export interface Formation { office: 'mayor' | 'cm' | 'pm'; seats: Record<string, number>; need: number; tries: number; partners: string[]; asks: Record<string, { text: string; price: 'post' | 'scheme' | 'cash' | 'clean'; paid: boolean }>; refused: string[] }
export interface ChildStory { citizenId: string; name: string; g: 'f' | 'm'; bornTurn: number; stance: number; log: { turn: number; text: string; delta: number; c?: number }[]; rival: boolean; leads?: boolean; polId?: string; events: string[]; peace: number }
export interface Challenge { id: string; turns: number; title: string; date?: string }
export interface Report { turn: number; lines: LogLine[]; budget: BudgetLine[]; cash: number; trust: number; trustWas: number; heads: NewsItem[] }
export interface Legacy { title: string; text: string; scores: { label: string; value: number; why: string }[]; total: number; epilogue: string[] }
/** One knot in the web of causes: something you did, something that followed, or something the world did. `d` adds up every number it moved. */
export type CauseKind = 'law' | 'choice' | 'word' | 'money' | 'court' | 'world' | 'event' | 'vote';
export interface Cause { id: number; t: number; k: CauseKind; text: string; from: number[]; d: Record<string, number> }
export interface Call { id: string; def: string; from: string; c?: number }
export interface Rumour { id: string; def: string; text: string; video: boolean; real: boolean; belief: number; start: number; by: string; group: Group | 'all'; tried: string[]; c?: number; n?: number }
/** Families are counted in 18 kinds: six groups, each with a poor, a middle and a well-off band. */
export interface Cohort { g: Group; band: 0 | 1 | 2; share: number; income: number; left: number; debt: number }
/** What the chief rival has written down about how you work. */
export interface Study { pol: string; marks: Record<string, number>; topics: Partial<Record<Service, number>>; funds: Partial<Record<Funding, number>>; habit: string; guess: Service | ''; hits: number; misses: number; line: string }
export type Phase = 'play' | 'formation' | 'over';

export interface GameState {
  v: number; seed: number; rng: number; mode: 'career' | 'challenge' | 'daily' | 'scenario'; hard: 1 | 2; challenge: Challenge | null;
  turn: number; days: number; phase: Phase; nextId: number;
  me: { name: string; g: 'f' | 'm'; look: number; stateId: string; background: string; startAge: number; partyId: string; role: RoleId; tier: Tier; portfolio: Service[]; seat: boolean; since: number; banned: number; peak: RoleId; offices: { role: RoleId; from: number; to: number }[] };
  integrity: number; influence: number; standing: number; press: number; constitution: number;
  funds: number; black: number;
  /** The three news houses, and answers of yours that were not true. */
  media: { houses: PressHouse[]; lies: { turn: number; what: string; house: number }[] };
  /** People from the crowd who remember you. */
  met: Met[];
  /** Other countries, one open trouble with one of them, and a hot border. */
  abroad: { lands: Land[]; trouble: { land: string; turn: number } | null; border: { land: string; heat: number; q: number; steps?: number } | null };
  areas: Record<Tier, Area>; budgets: Record<Tier, Budget>; bonds: Bond[]; econ: Econ;
  parties: Party[]; pols: Politician[]; house: House | null; upper: House | null;
  govParty: Record<Tier, string>; govPop: number;
  problems: Problem[]; bills: Bill[]; delayed: Delayed[]; citizens: Citizen[]; promises: PromiseItem[];
  secrets: Secret[]; cases: CourtCase[]; crisis: ActiveCrisis | null; crisisLog: { def: string; turn: number; choice: string }[]; offer: ActiveOffer | null; files: DeskFile[];
  campaign: Campaign | null; formation: Formation | null; lastElection: ElectionResult | null; ministerOffer: { tier: Tier; portfolio: Service[] } | null;
  child: ChildStory | null; childEvent: string | null; byElection: Office | null;
  smear: { turn: number; loss: number; by: string } | null; noConf: number; start: Record<Tier, number>; actions: number;
  news: NewsItem[]; log: LogLine[]; report: Report | null; legacy: Legacy | null; used: string[]; weather: 'clear' | 'rain' | 'storm' | 'flood' | 'heat'; protest: number;
  stats: { passed: number; failed: number; bribesTaken: number; bribesRefused: number; bribesPaid: number; caught: number; crises: number; solved: number; votesWon: number; votesLost: number; auctions: number; talks: number };
  /** version 2 */
  web: Cause[]; cur: number; causes: number; stress: number; family: number; calls: Call[]; rumours: Rumour[]; people: Cohort[]; study: Study; first: 0 | 1 | 2; practice: boolean; place: Place | null; made?: Made | null; /** Set when friends run neighbouring states: which seat this is, who sits at the table, and how many quarters have been settled. */ room?: { i: number; who: { name: string; stateId: string }[]; q: number } | null;
}
/** A real place name the player picked. Everything that happens there is invented. */
export interface Place { state: string; district: string; name: string; kind: string; ward: number; code: number; /** how many wards the chosen place has */ wards?: number; start?: 'ward' | 'councillor' | 'mla' | 'mp'; block?: string; village?: string; vWards?: number; town?: string; townKind?: string; tWards?: number; ac?: string; pc?: string }

export type Action =
  | { t: 'investigate'; id: string; method: Method; onSite?: boolean }
  | { t: 'talk'; id: string; topic: 'listen' | 'explain' | 'help' | 'sorry' | 'vote' }
  | { t: 'table'; problemId: string | null; title: string; clauses: BillClause[]; funding: Funding; safeguards: Safeguard[]; amendment?: boolean; say?: string }
  | { t: 'lobby'; billId: string; blocId: string; how: 'argue' | 'concede' | 'favour' | 'pressure' | 'bribe' }
  | { t: 'vote'; billId: string } | { t: 'withdraw'; billId: string } | { t: 'ordinance'; billId: string }
  | { t: 'crisis'; option: number; say?: string }
  | { t: 'call'; id: string; option: number } | { t: 'rumour'; id: string; how: 'facts' | 'own' | 'meet' | 'trace' | 'joke' } | { t: 'rest'; how: 'rest' | 'home' | 'late' } | { t: 'walk'; billId: string } | { t: 'debate'; picks: number[] } | { t: 'meet'; id: string; g: 'f' | 'm'; age: number; how: 'hello' | 'help' } | { t: 'abroad'; how: 'visit' | 'talks' | 'deal' | 'leave' | 'duty' | 'ease' | 'lend' | 'answer' | 'cool'; land: string; option?: number } | { t: 'press'; how: 'meet' | 'interview' | 'advert' | 'scoop' | 'lean' | 'squeeze'; house?: number; picks?: number[] }
  | { t: 'settle'; name: string; g: 'f' | 'm'; look: number; stateId: string; background: string; partyId: string; hard: 1 | 2; place: Place | null; practice?: boolean }
  | { t: 'offer'; how: 'accept' | 'refuse' | 'report' }
  | { t: 'power'; id: string; arg?: string }
  | { t: 'budget'; tax: number; outlay: number; alloc: Record<Service, number> }
  | { t: 'auction'; amount: number; years: number; cut: number }
  | { t: 'buyback'; id: string }
  | { t: 'promise'; kind: PromiseItem['kind']; service?: Service; ambition: 1 | 2 | 3; to?: string }
  | { t: 'secret'; how: 'cover' | 'confess' | 'launder'; id?: string }
  | { t: 'dig'; pol: string } | { t: 'expose'; pol: string } | { t: 'smear'; pol: string } | { t: 'peace'; pol: string }
  | { t: 'court'; id: string; how: 'counsel' | 'cooperate' | 'delay' | 'amend' }
  | { t: 'file'; id: string; how: 'assent' | 'return' | 'hold' | 'agree' | 'question' } | { t: 'filecheck'; id: string; how: string }
  | { t: 'contest'; office: Office; partyId?: string } | { t: 'campaign'; how: string }
  | { t: 'partner'; partyId: string; how: 'accept' | 'counter' } | { t: 'claim' }
  | { t: 'minister'; yes: boolean } | { t: 'join'; partyId: string } | { t: 'resign' } | { t: 'child'; option: number }
  | { t: 'border'; q: number; out: Out[] } | { t: 'end' } | { t: 'retire' };

export interface ActResult { ok: boolean; msg: string; vote?: VoteResult; clue?: Clue; auction?: AuctionResult; election?: ElectionResult; lines?: LogLine[] }
export interface AuctionBid { who: string; amount: number; rate: number; won: number }
export interface AuctionResult { asked: number; sold: number; cut: number; bids: AuctionBid[]; cover: number; text: string }
