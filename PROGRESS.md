# Progress (read this first when resuming)

Status: **version 2.0 is being built on branch `v2`** (plan: docs/PLAN-V2.md). Version 1.0.0 is on `main` and is what players see online. Version 2 is not published. Publishing needs the owner's approval.

## Version 2: done so far (26 December 2026)

- [x] Idea engine (src/sim/idea): reads any sentence offline, says what the law allows, offers lawful routes. Tested with 100 varied ideas.
- [x] Rules: web of causes, phone calls, rumours, stress and family, a rival who studies you, debates, walk a day, practice mode with rewind
- [x] First morning (two-minute mission), short films when a law passes or arrives, law boards, crowds, officer's low-to-high ranges
- [x] Screens: Today, Laws (own words, microphone button), calls, rumours, debate, butterfly map, two futures compared
- [x] Village votes made fair: an idea nobody asked for nearly always fails, one good piece of evidence passes about 7 in 10
- [x] Only people near the camera are drawn, so big crowds stay light
- [x] Sounds for every film, vote and phone call, made in code
- [x] The child your policy touched grows up, enters politics at 21, leads a party at 25 and stands against you, with reasons shown on the ballot page
- [x] Ranked runs made fair: the daily challenge now scores the same goals it shows (a version 1 bug), and a ranked run can no longer be escaped by winning a bigger office. All ten challenges and the daily goals retuned

## Version 2: last checks (26 December 2026)

- 246 rule and server tests passed, type check clean, build works
- Browser checks passed on laptop and phone for: direct buttons, ranked, mission, long play. Earlier the same day: rewind, first quarter, dialogs, screens, places, spots (to be run again before publishing)
- Every sound was measured (not silent, not too loud). Nobody has listened to them yet
- Careful play by a bot meets 34% to 71% of the challenge goals. Doing nothing meets 0% to 33%

## Version 2: still to do, in order

1. Done: finish the village term
2. Done: child who returns as challenger
3. Being built now: real places loaded on demand, local names and powers, 8 union territories (scripts/places.py builds the files; sources are in docs/PLAN-V2.md)
4. Tamil and Hindi, voice in those languages, accessibility options, music
5. Newspaper and film of a term to share, player scenarios with moderation and reporting
6. Friends run neighbouring states (last)
7. Nation, press and people. The owner's six points were checked in the code (table in docs/PLAN-V2.md). Only these were missing or weak:
   - rupee and bank crises that follow from the economy, not from luck
   - invented news houses you can talk to, please or anger
   - passers-by with a name, family, job and money, and a stated number of people
   - invented foreign countries: relations, trade, visits, disputes, a border crisis, with no military detail
8. Full checks, old saves (a version 1 career must still load and go on), README, licences, then ask before publishing. The score board must keep version 1 and version 2 scores apart.

# Version 1 record

Status: **version 1.0.0**, 26 December 2026. All planned features are built and pass their tests at laptop and phone sizes. Published.

## Done

- [x] Plan: docs/PLAN.md
- [x] Real India page, sourced, read on 26 December 2026 (src/real/realIndia.ts)
- [x] Rules (src/sim, one entry point: apply.ts; guard.ts checks the shape of every move)
- [x] 3D world: village, town, city, state capital, New Delhi, 21 rooms, weather, floods, protests, day and night
- [x] All screens, touch and keyboard controls, low graphics
- [x] Saves: autosave, 3 slots, one ranked slot, export and import, undo of the last quarter in careers only
- [x] Sound and music, made in code
- [x] Optional server (server/worker.ts): score board that replays every run, AI chat without keys
- [x] README, licences, hosting steps

## Last full test run (26 December 2026)

- 92 rule and server tests passed (`npm test`)
- 621 browser checks passed in Chrome at 1366x768, 390x844, 360x640 and 844x390 (`npm run e2e`, build first)
- Long careers in all ten offices and in opposition, played by pressing the real buttons, used every kind of move except retiring

## Online

- Live since 26 December 2026: https://namma-ooru.ashwathsai0606.workers.dev (Cloudflare free plan, score board and AI chat on)
- To publish a change: `npm test`, `npm run build`, `npm run e2e`, `npx wrangler deploy`, then `node scripts/live.mjs <address>`. A new version takes a minute or two to reach everyone.
- Database: D1 "namma-ooru". The 12-a-minute limit is approximate.

## Not checked

- The owner played the live game on their own phone on 26 December 2026 and said it works well. Other phones have not been tried, and the automatic tests only use Chrome.
- Nobody has listened to the sound and music yet.
- The AI was tried with only a few questions. It may still say something odd. It can never change votes or money.
- Difficulty was tuned with bots, not with people.

## Known limits

- The interface is in English. Only greetings and some signs use other Indian languages.
- States change the names, script, landscape, seat counts and risks. The buildings share the same designs.
- The rules of government are simplified. Terms are always five years.
- The score board stops forged scores. It cannot stop someone using a program to play well.
- The Real India page does not update itself. Someone must recheck it and change CHECKED_ON.
- The game's own code has no licence yet. The owner must choose one.

## Ideas for later

Tamil interface, more problems and crises, different buildings for each region.
