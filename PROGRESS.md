# Progress (read this first when resuming)

Status: **version 2.0 is being built on branch `v2`** (plan: docs/PLAN-V2.md). Version 1.0.0 is on `main` and is what players see online. Version 2 is not published. Publishing needs the owner's approval.

## Version 2: done so far (26 December 2026)

- [x] Idea engine (src/sim/idea): reads any sentence offline, says what the law allows, offers lawful routes. Tested with 100 varied ideas.
- [x] Rules: web of causes, phone calls, rumours, stress and family, a rival who studies you, debates, walk a day, practice mode with rewind
- [x] First morning (two-minute mission), short films when a law passes or arrives, law boards, crowds, officer's low-to-high ranges
- [x] Screens: Today, Laws (own words, microphone button), calls, rumours, debate, butterfly map, two futures compared
- [x] Village votes made fair: an idea nobody asked for nearly always fails, one good piece of evidence passes about 7 in 10
- [x] Only people near the camera are drawn, so big crowds stay light

## Version 2: last checks (26 December 2026)

- 242 rule and server tests passed
- Browser checks passed for: mission, rewind, first quarter, dialogs, screens, places, ranked, spots
- One browser check fails: in the long `play` run the buttons "expose" and "walk" were never pressed. "Walk a day" was watched working in a separate run (scripts/films.mjs). "Expose" was not checked in version 2. Next: add a direct test for both in tests/e2e/run.mjs. `play` was last run on laptop before the crowd change.

## Version 2: still to do, in order

1. Finish the village term: the two button checks, sounds for films and calls, retune the ranked challenges with scripts/balance.ts, look at the first morning again on a phone
2. Child who returns as challenger: check it on screen
3. Real places loaded on demand, local names and powers, 8 union territories (raw data was in a temporary folder and may need downloading again; sources are in docs/PLAN-V2.md)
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
