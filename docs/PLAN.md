# Namma Ooru: whole-game plan

A tough 3D browser game about Indian governance. Everything here must work before the game is called version 1.

## Rules that shape the code
1. `src/sim/` is pure TypeScript: no DOM, no Three.js, no `Math.random`, no clock. One entry point, `apply(state, action)`.
   Same seed + same actions = same result. This gives saves, tests, ranked replay checks and "no undo" for free.
2. Every number that changes goes through a function that records **why**. The quarter report is that list.
3. AI text is decoration. It can never change money, votes, trust or evidence. The game is complete without it.
4. Gameplay names (people, parties, companies, newspapers) are invented. Real office-holders exist only in `src/real/`,
   which `src/sim/` is forbidden to import (a test enforces it).

## Time
1 turn = 1 quarter. 10 working days to spend per quarter. A term is 20 quarters. A career can run 160 quarters (40 years).
Local polls fall on quarter 20n, Assembly polls 20n+8, Lok Sabha polls 20n+14, Presidential polls 20n+4.

## Roles and real powers
| Role | House | Can do | Cannot do |
|---|---|---|---|
| Ward Member | Panchayat, 9 votes | Move resolutions, call Gram Sabha questions, petition the block office | Spend or sign cheques |
| Panchayat Thalaivar | Panchayat | Set panchayat budget, sign cheques, convene Gram Sabha | Borrow freely, police |
| Councillor | City council | Move resolutions, ward fund, committee questions | Run departments |
| Mayor | City council | City budget, property tax, municipal bonds, preside | Remove the Commissioner alone |
| MLA | Assembly | Private member's bills, questions, constituency fund | Move money bills alone |
| Minister | Assembly / Parliament | Department budget, government bills, tenders, transfers | Act against Cabinet |
| Chief Minister | Assembly | State budget, borrowing, Cabinet, ordinance through Governor | Print money, set repo rate |
| MP | Lok Sabha | Private member's bills, questions, MP fund, committees | Execute works directly |
| Prime Minister | Lok Sabha + Rajya Sabha | Union budget, bonds, ordinances, coalition | Command courts or RBI |
| President | Files on the desk | Assent, return once, call largest claim, refer to Supreme Court | Make policy |
| Opposition | none / own seat | RTI, PIL, marches, shadow budget, expose scams | Pass budgets |

## Loop
Problem → investigate (talk, visit in 3D, papers) → find the true cause → draft clauses, funding, safeguards → count votes, lobby
→ vote in the hall → immediate effects → delayed effects → people remember → election.

## Systems
economy · budget · debt and bond auctions · services · citizens and memory · houses and blocs · bills · coalitions and defections ·
crises · corruption, secrets, leaks, smears · courts · newspapers · promises · elections · opposition · the child who becomes a rival ·
President's desk · ranked challenges · daily crisis · legacy ending

## 3D
Village, town, city, State capital precinct, Delhi precinct; enterable buildings; panchayat, council, Assembly and
Parliament-inspired halls; walking, scooter and jeep; day/night; rain, storm, heat, flood; protests; buildings and roads
rebuilt from the service levels the player causes.

## Tech
Vite + TypeScript + Three.js, HTML/CSS interface. Vitest for the simulation, Playwright for phone and laptop playthroughs.
Optional Cloudflare Worker (free plan): serves the site, proxies AI, verifies ranked scores by replaying them.
