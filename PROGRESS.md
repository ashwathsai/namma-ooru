# Progress (read this first when resuming)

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
