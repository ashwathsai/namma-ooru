import { NATIONAL_PARTIES, LOK_SABHA, STATES_REAL, UNION } from './realIndia';
import { POOLS } from '../sim/content/names';
/** Real people and parties must never appear in the story world. Text from the AI or from another player that names one is not shown.
 *  Player names are checked less strictly: a player may well be called Kumar, but not by a leader's full name or a party's. */
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), rx = (w: string[]) => new RegExp(`\\b(${[...new Set(w)].map(esc).join('|')})\\b`, 'i');
const invented = new Set(Object.values(POOLS).flatMap(p => [...p.f, ...p.m, ...p.last])), people = [...UNION.map(u => u[1]), ...STATES_REAL.flatMap(s => [s[1], s[4]])].filter(n => /^[A-Z].* /.test(n)), parties = [...NATIONAL_PARTIES, ...LOK_SABHA.map(p => p[0]).filter(p => / /.test(p) && !/^(Ten|Nineteen|Independents|Vacant)/.test(p)), 'BJP', 'DMK', 'AIADMK', 'TMC', 'AAP', 'CPI', 'NDA', 'RSS'], FULL = rx([...people, ...parties]), REAL = rx([...people, ...parties, ...people.map(n => n.split(' ').pop()!).filter(w => /^[A-Z][a-z]{3,}$/.test(w) && !invented.has(w)), 'Congress']);
export const namesReal = (t: string, strict = true) => (strict ? REAL : FULL).test(t);
/** Surnames that thousands of ordinary people share. A player's story may use them; a leader's full name still stops it. */
const COMMON = new Set('Kumar Murthy Malhotra Naidu Khandu Sarma Acharya Choudhary Sai Raju Patel Saini Ghosh Gupta Yadav Varma Singh Rio Ram Mann Sharma Gautam Vijay Reddy Shukla Saha Adhikari Ravi Gandhi Kant Mathur Rangaswamy Radhakrishnan Governor'.split(' '));
const STORY = rx([...people, ...parties, ...people.map(n => n.split(' ').pop()!).filter(w => /^[A-Z][a-z]{3,}$/.test(w) && !invented.has(w) && !COMMON.has(w)), 'Congress']);
export const storyReal = (t: string) => STORY.test(t);
