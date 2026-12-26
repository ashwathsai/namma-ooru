# Namma Ooru 2.0: build plan

Written 26 December 2026, after playing version 1 as a new player and reading its code. Work happens on the Git branch `v2`; the live game stays on version 1 until the owner approves publishing.

## What is weak in version 1

| # | Weakness, as seen when playing | Fix in version 2 |
|---|---|---|
| 1 | The first thing a player meets is a form (181 words, 23 buttons). Nothing happens for minutes. | A 2-minute first mission starts at once. Name, state and place are chosen after it. |
| 2 | Laws are picked from 43 fixed clauses. The player cannot have an idea of their own. | Type or say any idea. Reusable rules work out cost, effects, risks and votes. |
| 3 | Results are a table of numbers. The street hardly changes at the moment of decision. | Every choice shows itself: in the street, in a sound, in a card, and in the butterfly map. |
| 4 | The desk shows 14 tabs and 324 words at once. | Three things to do now; everything else one tap away. |
| 5 | Nothing happens between "end quarter" clicks. | The phone rings, rumours spread, videos go viral, the family wants you home. |
| 6 | The rival is a name with a number. | A rival who studies what you do most, predicts it, and campaigns against it. |
| 7 | Causes are stored as text, so nobody can trace a chain. | Every change carries the id of the decision behind it. |
| 8 | The village is invented and the same everywhere. | Real place names from official lists, for every state and union territory. |
| 9 | English only. | English, Tamil and Hindi, with voice input where the browser has it. |
| 10 | Nothing to show a friend at the end. | A newspaper page and a short film of the term. |
| 11 | Only one person plays in a world. | Friends run neighbouring states. |

## Rules that do not change
- `src/sim/` stays pure: same seed and same moves give the same result. That is what makes rewind, fair scores and tests possible.
- AI may only turn a sentence into the same small list of fields that the offline reader produces. Code works out all money, votes and effects. The game is complete without AI.
- Gameplay people, parties and events are invented. A real place name never makes an invented event true, so every real place carries the label "Real place name. Invented people and events."
- Nothing is invented about real places. If a figure is missing, the game says so.

## The idea engine (`src/sim/idea/`)
Sentence → **reader** (words in English, Tamil, Hindi and mixed spelling) → **idea**: `act`, `topic`, `who`, `size`, `flags` → **law check** → **rules** → a clause with cost, effects now, effects later, side effects, range and reasons.

- About 30 acts (build, repair, give, ban, cap a price, tax, hire, inspect, publish, privatise, reserve, trade …). Each act is one reusable rule: a price cap always risks shortage, a ban always needs policing and feeds a black market, a freebie always costs every year.
- About 70 topics (road, lake, liquor, ration, cinema, stray dogs …). Each knows its service, who cares, who holds the power (Union, State, Concurrent or local list) and where it stands in the street.
- The law check gives one of five answers: lawful; lawful with conditions; not your power (with the lawful route); courts will very likely stop it (with the Article and lawful options); refused (violence or hatred against people is not playable).
- An idea is encoded inside a clause id, so bills, lobbying, votes, courts, replays and scores work on it without special cases.
- The same engine answers crises, deals and phone calls in the player's own words.

## Place data

| What | Source | Licence | Date |
|---|---|---|---|
| States, districts, sub-districts, blocks, panchayats, towns, ward counts, Assembly and Lok Sabha constituencies, and which panchayat lies in which | Local Government Directory, Ministry of Panchayati Raj, taken from the daily copy kept by the DataMeet community (ramSeraph/opendata) | Government Open Data License – India; the community copy is public domain | 8 December 2026 |
| 2011 population and households for states, districts, sub-districts and towns | Census of India 2011, Primary Census Abstract, table 2011-IndiaStateDistSbDistTwn | Published by the Census office; its page shows no reuse licence of its own. data.gov.in publishes the same abstracts under the Government Open Data License – India | 2011 |

Decisions: no boundary lines are drawn. Ward **numbers** are shown, not the official ward descriptions, because some of those name private people's houses. Village population is not in the table used, so the game says "not in our data" and uses an assumption that is labelled as one. Data is split by district and loaded only when chosen.

## Stages
Each stage ends with tests, a build, a commit and an honest note in PROGRESS.md.

1. **Idea engine**, with 100 varied ideas as a test.
2. **One village term, polished**: first mission, new desk, phone, stress and family, rumours, visible results, cause links.
3. **Signature features**: butterfly map, walk a day, studying rival, returning child, rewind and compare.
4. **Real places** and correct local names and powers, including union territories.
5. **Languages, voice, accessibility**, music.
6. **Newspaper, film, player scenarios** with moderation and reporting.
7. **Friends run neighbouring states.**
8. Full checks, old saves, documents. Then ask the owner before publishing.
