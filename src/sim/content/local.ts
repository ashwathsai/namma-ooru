/** What offices and local bodies are called in each state, and which powers a union territory does not have.
 *  Real institutions only. Sources are listed in the Real India section ("Local government"). */
import type { GameState, HouseId, Place, RoleId, Tier } from '../types';
import { ROLES } from './story';
import { stateById } from './states';

interface Local { head: string; member: string; body: string; /** who really chooses the head, where the source says the members do */ indirect?: true; note?: string }
const L = (head: string, body = 'Gram Panchayat', member = 'Ward Member', more: Partial<Local> = {}): Local => ({ head, body, member, ...more });
const OUT = 'Part IX of the Constitution, on panchayats, does not apply in this state (Article 243M). ';
const LOCAL: Record<string, Local> = {
  AP: L('Sarpanch'), AR: L('Gram Panchayat Chairperson', 'Gram Panchayat', 'Gram Panchayat Member', { indirect: true }), AS: L('Gaon Panchayat President', 'Gaon Panchayat'), BR: L('Mukhiya'), CG: L('Sarpanch', 'Gram Panchayat', 'Panch'), GA: L('Sarpanch', 'Village Panchayat', 'Panch'), GJ: L('Sarpanch'), HR: L('Sarpanch', 'Gram Panchayat', 'Panch'), HP: L('Pradhan'), JH: L('Mukhiya'),
  KA: L('Adhyaksha', 'Gram Panchayat', 'Ward Member', { indirect: true }), KL: L('Panchayat President', 'Grama Panchayat', 'Ward Member', { indirect: true }), MP: L('Sarpanch', 'Gram Panchayat', 'Panch'), MH: L('Sarpanch'), MN: L('Pradhan'),
  ML: L('Village Headman', 'Village Dorbar', 'Dorbar Member', { note: OUT + 'Villages follow custom, under a headman and an autonomous district council.' }), MZ: L('Village Council President', 'Village Council', 'Village Council Member', { indirect: true, note: OUT + 'Villages have councils under the state\'s own law.' }), NL: L('Village Council Chairman', 'Village Council', 'Village Council Member', { indirect: true, note: OUT + 'Villages have councils under a state law of 1978.' }),
  OD: L('Sarpanch'), PB: L('Sarpanch', 'Gram Panchayat', 'Panch'), RJ: L('Sarpanch', 'Gram Panchayat', 'Panch'), SK: L('Panchayat President'), TN: L('Panchayat President', 'Village Panchayat'), TG: L('Sarpanch'), TR: L('Pradhan', 'Gram Panchayat', 'Panchayat Member', { indirect: true }), UP: L('Pradhan'), UK: L('Pradhan'), WB: L('Pradhan', 'Gram Panchayat', 'Panchayat Member', { indirect: true }),
  AN: L('Pradhan'), DN: L('Sarpanch'), JK: L('Sarpanch', 'Halqa Panchayat', 'Panch'), LA: L('Sarpanch', 'Halqa Panchayat', 'Panch'), LD: L('Panchayat Chairperson', 'Gram Panchayat'), PY: L('Panchayat President', 'Village Panchayat'),
  DL: L('Panchayat President', 'Village Panchayat'), CH: L('Sarpanch'),
};
export const localOf = (stateId: string): Local => LOCAL[stateId] ?? LOCAL.TN!;

/** Delhi and Chandigarh have no village panchayats, so a career there begins in the city. */
export const hasPanchayats = (stateId: string): boolean => stateId !== 'DL' && stateId !== 'CH';
export const hasAssembly = (stateId: string): boolean => stateById(stateId).mla > 0;
export const firstOffice = (stateId: string): 'ward' | 'councillor' => hasPanchayats(stateId) ? 'ward' : 'councillor';

const CORPORATOR = new Set(['AP', 'GJ', 'KA', 'MH', 'OD', 'TG']);
const isCorp = (p: Place | null | undefined): boolean => !p?.townKind || p.townKind === 'Municipal Corporation';
const cityHead = (stateId: string, p: Place | null | undefined): string => isCorp(p) ? 'Mayor' : ['GJ', 'KA', 'MH', 'MP', 'CG', 'PB', 'HR'].includes(stateId) ? 'Municipal President' : 'Municipal Chairperson';

/** The name of an office, in this state and this town. */
export function officeName(stateId: string, role: RoleId, p: Place | null = null): string {
  switch (role) {
    case 'ward': return localOf(stateId).member; case 'thalaivar': return localOf(stateId).head;
    case 'councillor': return isCorp(p) && CORPORATOR.has(stateId) ? 'Corporator' : 'Councillor'; case 'mayor': return cityHead(stateId, p);
    default: return ROLES[role].name;
  }
}
export const roleName = (s: GameState, role: RoleId = s.me.role): string => officeName(s.me.stateId, role, s.place);
const HOUSE: Record<HouseId, string> = { panchayat: 'Village Panchayat', council: 'City Council', assembly: 'Legislative Assembly', loksabha: 'Lok Sabha', rajyasabha: 'Rajya Sabha' };
export const houseName = (s: GameState, id: HouseId): string => id === 'panchayat' ? localOf(s.me.stateId).body : id === 'council' && s.place?.townKind ? s.place.townKind : HOUSE[id];

const LG: Record<string, string> = {
  DL: 'Police, public order and land in Delhi are with the Union government (Article 239AA). The Lieutenant Governor can send a disagreement to the President.',
  JK: 'Police and public order are with the Lieutenant Governor, under the Reorganisation Act of 2019.',
  PY: 'The Lieutenant Governor can send a disagreement to the President.',
};
/** What this office can and cannot do here. */
export function powersOf(s: GameState, role: RoleId = s.me.role): { power: string; limit: string } {
  const R = ROLES[role], st = s.me.stateId, extra = R.tier === 'state' && role !== 'opposition' ? LG[st] : R.tier === 'village' && role !== 'opposition' ? localOf(st).note : undefined;
  return { power: R.power, limit: extra ? `${R.limit} ${extra}` : R.limit };
}
/** Why an office does not exist here, or an empty string. */
export function noSuchOffice(stateId: string, role: RoleId): string {
  const n = stateById(stateId).name;
  if ((role === 'ward' || role === 'thalaivar') && !hasPanchayats(stateId)) return `${n} has no village panchayats`;
  if ((role === 'mla' || role === 'cm' || role === 'minister') && !hasAssembly(stateId)) return `${n} has no Assembly. The Union government runs it through an Administrator or Lieutenant Governor`;
  return '';
}
const POLICE = new Set(['patrol', 'police', 'crime']), LAND = new Set(['titles', 'land']), SOFT = new Set(['ask', 'teach', 'publish', 'study', 'celebrate', 'reward']);
/** A subject that an Assembly elsewhere may decide, but not here. */
export function barred(stateId: string, tier: Tier, clauseId: string): { law: string; why: string; ways: string[] } | null {
  if (tier !== 'state' || (stateId !== 'DL' && stateId !== 'JK')) return null;
  const [kind, , act, topic] = clauseId.split(':'), idea = kind === 'i' && topic, about = idea ? topic : clauseId; if (idea && SOFT.has(act!)) return null;
  if (POLICE.has(about)) return stateId === 'DL' ? { law: 'Article 239AA', why: 'In Delhi, police and public order are with the Union government. This Assembly cannot make that law.', ways: ['Put lights on every dark street', 'Ask the people about police'] } : { law: 'Jammu and Kashmir Reorganisation Act, 2019', why: 'Police and public order here are with the Lieutenant Governor. This Assembly cannot make that law.', ways: ['Put lights on every dark street', 'Ask the people about police'] };
  if (stateId === 'DL' && LAND.has(about)) return { law: 'Article 239AA', why: 'In Delhi, land is with the Union government. This Assembly cannot make that law.', ways: ['Ask the people about land', 'Build homes for the poorest families'] };
  return null;
}
