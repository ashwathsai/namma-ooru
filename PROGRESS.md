# Progress (read this first when resuming)

Status: **version 1.0.0**, 26 December 2026. All planned features are built and pass their tests at laptop and phone sizes. Not published.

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

## Going online (in progress)

- [x] Wrangler installed, practice publish passed
- [ ] Owner signs in with `npx wrangler login`
- [ ] Make the database, put its id in wrangler.jsonc, make the table
- [ ] Publish, then check the live site

## Not checked

- No real phone, and no browser other than Chrome. Phone sizes were imitated in Chrome on the Mac.
- Nobody has listened to the sound and music yet.
- The server ran correctly on this Mac in Cloudflare's own engine (Wrangler 4.177.0), with a local database. It has not run on Cloudflare itself yet, and has not used the real AI.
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
