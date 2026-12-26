import { folk } from './folk';
import { PAPERS } from './content/story';
import { COOL, LANDS } from './content/lands';
import type { Action, CauseKind, GameState } from './types';
import { low, partyInfo, polById } from './core';
import { crisisById } from './content/crises';
import { problemById } from './content/problems';
import { callText } from './life';
import { POWERS } from './powers';

/** One line for the web of causes: what the player just did, in plain words. */
export function describe(s: GameState, a: Action): { k: CauseKind; text: string; from: (number | undefined)[] } | null {
  const bill = (id: string) => s.bills.find(b => b.id === id), pol = (id: string) => polById(s, id)?.name ?? 'a rival', person = (id: string) => s.citizens.find(c => c.id === id)?.name ?? 'somebody';
  switch (a.t) {
    case 'investigate': { const p = s.problems.find(x => x.id === a.id); return { k: 'choice', text: `You looked into it: ${p ? low(problemById(p.def).title) : 'a problem'}`, from: [p?.c] }; }
    case 'talk': return { k: 'word', text: `You sat with ${person(a.id)}`, from: [] };
    case 'table': { const p = s.problems.find(x => x.id === a.problemId); return { k: 'law', text: a.say ? `You said: "${a.say}"` : `You proposed "${a.title}"`, from: [p?.c, ...(p?.clues.map(c => c.c).slice(-2) ?? [])] }; }
    case 'lobby': return { k: a.how === 'bribe' ? 'money' : 'word', text: `You worked on votes for "${bill(a.billId)?.title ?? 'a law'}"`, from: [bill(a.billId)?.c] };
    case 'vote': { const b = bill(a.billId); return { k: 'vote', text: `The house voted on "${b?.title ?? 'a law'}"`, from: [b?.c, ...(b?.via ?? []).slice(-3)] }; }
    case 'ordinance': return { k: 'law', text: `You signed an ordinance: "${bill(a.billId)?.title ?? ''}"`, from: [bill(a.billId)?.c] };
    case 'crisis': return { k: 'choice', text: a.say ? `In the crisis you said: "${a.say}"` : `You decided: ${s.crisis ? low(crisisById(s.crisis.def).options[a.option]?.label ?? 'to go there yourself') : ''}`, from: [s.crisis?.c] };
    case 'offer': return { k: 'money', text: { accept: `You took money from ${s.offer?.company}`, refuse: `You refused ${s.offer?.company}`, report: `You reported ${s.offer?.company}` }[a.how], from: [s.offer?.c] };
    case 'power': return { k: 'choice', text: POWERS.find(p => p.id === a.id)?.name ?? 'You used your office', from: [] };
    case 'budget': return { k: 'money', text: 'You changed the budget', from: [] }; case 'auction': return { k: 'money', text: 'You borrowed from the market', from: [] }; case 'buyback': return { k: 'money', text: 'You bought back a loan', from: [] };
    case 'promise': return { k: 'word', text: 'You made a promise', from: [] };
    case 'secret': return { k: 'money', text: 'You dealt with a secret', from: [s.secrets.find(x => x.id === a.id)?.c] };
    case 'dig': return { k: 'choice', text: `You had ${pol(a.pol)}'s records searched`, from: [] }; case 'expose': return { k: 'word', text: `You exposed ${pol(a.pol)}`, from: [] }; case 'smear': return { k: 'word', text: `You spread a story about ${pol(a.pol)}`, from: [] }; case 'peace': return { k: 'word', text: `You made peace with ${pol(a.pol)}`, from: [] };
    case 'court': return { k: 'court', text: 'You acted in a court case', from: [s.cases.find(c => c.id === a.id)?.c] };
    case 'contest': return { k: 'choice', text: 'You entered a race', from: [] }; case 'campaign': return { k: a.how === 'cash' ? 'money' : 'word', text: a.how === 'cash' ? 'You paid for votes' : 'You campaigned', from: [] }; case 'debate': return { k: 'word', text: 'You stood in a debate', from: [] };
    case 'meet': { const f = folk(s, a.id, a.g, a.age); return { k: 'word', text: a.how === 'help' ? `You helped ${f.name} yourself` : `You stopped for ${f.name}`, from: [] }; }
    case 'abroad': { const N = LANDS.find(l => l.id === a.land)?.name ?? ''; return { k: a.how === 'duty' || a.how === 'ease' || a.how === 'lend' ? 'money' : a.how === 'visit' || a.how === 'talks' ? 'word' : 'choice', text: { visit: `You visited ${N}`, talks: `You sat down with ${N}`, deal: `You signed a trade agreement with ${N}`, leave: `You left a trade agreement with ${N}`, duty: `You raised duties on goods from ${N}`, ease: `You lowered duties on goods from ${N}`, lend: `${N} lent us dollars`, answer: `You answered ${N}`, cool: `At the border: ${low(COOL[a.option ?? 0]?.name ?? '')}` }[a.how], from: [] }; }
    case 'press': return { k: a.how === 'advert' ? 'money' : a.how === 'squeeze' || a.how === 'lean' ? 'choice' : 'word', text: { meet: 'You called a press meeting', interview: `You gave an interview to ${PAPERS[a.house ?? 0]!.name}`, advert: `You bought advertisements in ${PAPERS[a.house ?? 0]!.name}`, scoop: `You gave a true story to ${PAPERS[a.house ?? 0]!.name}`, lean: `You asked ${PAPERS[a.house ?? 0]!.name} to drop a story`, squeeze: `You sent tax officers to ${PAPERS[a.house ?? 0]!.name}` }[a.how], from: [] };
    case 'partner': return { k: 'choice', text: `You bargained with ${partyInfo(a.partyId).name}`, from: [] }; case 'claim': return { k: 'choice', text: 'You formed a government', from: [] }; case 'minister': return { k: 'choice', text: a.yes ? 'You became a minister' : 'You refused a ministry', from: [] };
    case 'child': return { k: 'word', text: `You answered ${s.child?.name ?? 'the child'}`, from: [] };
    case 'join': return { k: 'choice', text: `You joined ${partyInfo(a.partyId).name}`, from: [] }; case 'resign': return { k: 'choice', text: 'You resigned', from: [] };
    case 'call': { const c = s.calls.find(x => x.id === a.id); if (!c) return null; const t = callText(s, c.def); return { k: 'word', text: `${t.from} called. You: ${t.def.a[a.option]?.label ?? ''}`, from: [c.c] }; }
    case 'rumour': { const r = s.rumours.find(x => x.id === a.id); return { k: 'word', text: `You answered a rumour: ${r ? low(r.text) : ''}`, from: [r?.n ?? r?.c] }; }
    case 'rest': return { k: 'choice', text: { rest: 'You slept', home: 'You spent a day at home', late: 'You worked through the nights' }[a.how], from: [] };
    case 'walk': return { k: 'choice', text: `You walked a day under "${bill(a.billId)?.title ?? 'your law'}"`, from: [bill(a.billId)?.via?.at(-1)] };
    case 'file': return { k: 'law', text: 'You acted on a file as President', from: [] };
    default: return null;
  }
}
