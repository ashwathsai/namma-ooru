# Progress (read this first when resuming)

Status: **version 2.0.1 is live** since 26 December 2026, with the owner's approval (plan: docs/PLAN-V2.md): https://namma-ooru.ashwathsai0606.workers.dev. Branch `v2` is merged into `main`, so work goes on from `main`. Version 1.0.0 ends at commit `059edbb`. To go back to 2.0.0 online: `npx wrangler rollback 759cdd7c-361a-4a0b-8db9-29aaac289ee0`, to version 1: `npx wrangler rollback 16da6a9d-7af4-4356-921b-56588bc7ae36`.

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
- [x] Real places: any of 790 districts, 2.6 lakh village panchayats, 4,800 towns, 4,116 Assembly seats and 543 Lok Sabha seats can be the start of a career. One small file per district is loaded when it is opened. Hall sizes follow the real number of wards. No borders are drawn
- [x] All 8 union territories. Five have no Assembly. Careers in Delhi and Chandigarh begin in the city. Delhi cannot make laws on police or land, Jammu and Kashmir cannot on police
- [x] Local office names by state (Sarpanch, Pradhan, Mukhiya, Panchayat President and so on), with sources and law notes on the Real India page
- [x] Tamil and Hindi: all 5,846 sentences the game can show, every name a law can have, and every invented name, in both. A test fails if a new sentence is left out. The Real India page, real place names and the signs in the 3D world stay as they are
- [x] Ideas can be typed or spoken in Tamil and Hindi. 60 everyday ideas and 64 legal ones (harmful, unlawful, and lawful ones that sound close) are permanent tests. On first try, before any fixing, 55 of the 60 were read correctly
- [x] Voice input with a privacy note, lines read aloud, larger text, stronger contrast, less movement, films that wait for a tap
- [x] Original music in five moods, made in code
- [x] A front page and a film of your term (about 20 seconds, tall or wide, with sound), made on the player's own device from what really happened in the game. Nothing is uploaded
- [x] Scenarios written by players: choose the office, state, broken services, crises and goals, then share it as a link that holds the whole scenario. A public gallery with an owner's desk: nothing is shown before the owner approves it, the writer must first finish it and meet a goal, links, phone numbers, insults and real names are refused, and three reports from different people hide it
- [x] Friends run neighbouring states: two to four Chief Ministers at one table, each in a real browser of their own. One shared trouble a quarter, answered in secret. Trade in electricity, water, doctors, teachers, police and grain, money, promises that can be broken, ready-made lines that each player reads in their own language. The server checks every move, keeps answers secret, survives a lost connection and lets the others go on without an absent friend. The same table can be practised against the computer without a server
- [x] Money crises that follow from the economy (src/sim/strain.ts): dear oil, thin dollar reserves, heavy borrowing and bad loans add up to a strain that is shown with its reasons on the Economy page. When it is high the rupee or the banks can break, and the crisis card says why. Four new powers can ease it, each at a price
- [x] Three invented news houses (src/sim/media.ts) with owners, tastes and memories: press meetings and interviews with questions made from your own record, false answers that can come back, advertisements, true stories, and the wrong ways too (a call to the owner, tax officers). Together they move an election by about 3.6 points at most
- [x] Everybody in the street is somebody (src/sim/folk.ts): tap any figure, or walk up to it, to see a name, job, family, a month's money, debt, biggest worry, what they think of you and why, and how many in the simulation live like that. Listening is free three times a quarter, helping takes a day, and they remember you
- [x] The world outside (src/sim/abroad.ts, src/ui/abroad.ts): five invented countries, each with a mood, a share of our trade and an old quarrel. The Prime Minister visits, talks, signs or leaves trade agreements, raises duties and borrows dollars; the President visits. Trade moves growth, prices, the rupee and oil. A border can heat up and is cooled only by phones, friends, law, honesty and stepping back. No military detail anywhere (tested). The President's old State visit moved here, and the office got a message to Parliament (Article 86) instead
- [x] Version 2 scores are kept apart from version 1 scores
- [x] Messages on a phone no longer cover the buttons, and a rise in stress, waste or debt is no longer shown in green

- [x] Fixes from the last measuring: a big party no longer serves under a tiny one when a government is formed, the race for President is a real contest, a file that Parliament passed again can only be signed, and the ten challenges and the daily goals were retuned

## Version 2: last checks (26 December 2026)

- 504 rule and server tests passed (471 and 33), type check clean, build works
- 1,189 browser checks passed in Chrome at 1366x768, 390x844, 360x640 and 844x390, plus 44 against the real server code and 23 with two browsers at one table
- Old saves: 36 careers made by the real version 1 code opened with the same office, date and money and played 30 more quarters. In a real browser, version 1 was swapped for version 2 at the same address and the career went on (`node tests/e2e/upgrade.mjs <version 1 dist>`, 18 checks)
- Smooth: 60 frames a second in all five places at phone size with the processor slowed 4 times (`node tests/e2e/smooth.mjs`). The graphics chip was the Mac's, so this is not proof for a cheap phone. Low graphics draws about a third as much
- Hard but possible: careful play by a bot meets 28% to 68% of the challenge goals, doing nothing meets 0% (33% in one). An honest player who climbs on purpose becomes Prime Minister in about 3 of 10 careers and President in about 1 of 3
- Live site checked after publishing: opens in under 2 seconds, walking, AI answers, saving, score board and place files at laptop and phone sizes (`node scripts/live.mjs <address>`), and two browsers playing a quarter at one table on the live server (`node scripts/live-table.mjs <address>`)
- Every sound was measured (not silent, not too loud). Nobody has listened to them or to the music yet
- The owner tried version 2 on their own phone and said it works well. They did not say which parts they tried, so the sound, the film on an iPhone and the Tamil and Hindi still count as unchecked

## Public repository (26 December 2026)

- [x] MIT licence for the owner's own code (LICENSE), and exact credit lines for the government data (public/licences/places.txt, linked from the credits page)
- [x] Documents: README with pictures (`node scripts/pictures.mjs` makes them again), docs/PLAYING.md, HOW-IT-WORKS.md, DATA.md, HOSTING.md, TESTING.md, CONTRIBUTING.md, SECURITY.md, CHANGELOG.md
- [x] Every file and the whole Git history searched for keys, passwords and private data
- [x] Found while making the pictures and fixed: laws that name a group of people ("Run more buses for women") stayed in English in Tamil and Hindi. All 58,697 names a law can have are now tested
- [x] Three speed tests failed when the computer was busy. They now take the fastest of several runs, with the same limits
- [x] Version 2.0.1 published to the live site with the owner's approval: group law names in Tamil and Hindi, and the data credits link. Rules, scores and saves are unchanged. Checked on the live address at laptop and phone sizes: opening, walking, AI answers, saving, and the fix in both languages
- [x] Public since 26 December 2026, with the owner's approval: https://github.com/ashwathsai/namma-ooru. The whole history was published unchanged, as the owner chose. Private security reports are on. Checked without signing in: the pages, the pictures and a fresh clone
- To send a later change there: commit on `main`, then `git push`. Never force it. Ask the owner first

## Version 2: still to do, in order

1. Done: finish the village term
2. Done: child who returns as challenger
3. Done: real places, local names and powers, 8 union territories. To rebuild the files, see the top of scripts/places.py
4. Done: Tamil and Hindi, voice in those languages, accessibility options, music. New English text needs a line in lang/ (see the top of scripts/words.mjs)
5. Done: newspaper and film of a term to share, player scenarios with moderation and reporting. Before the gallery can open online, the owner must set a key (docs/HOSTING.md, step 6) and the live database needs the new tables
6. Done: friends run neighbouring states (src/sim/neighbours.ts, server/rooms.ts, src/services/table.ts, src/ui/friends.ts). The live database needs the new tables `rooms` and `seats` (docs/HOSTING.md, step 4)
7. Nation, press and people. The owner's six points were checked in the code (table in docs/PLAN-V2.md). Only these were missing or weak:
   - done: rupee and bank crises that follow from the economy, not from luck
   - done: invented news houses you can talk to, please or anger
   - done: passers-by with a name, family, job and money, and a stated share of the people
   - done: invented foreign countries: relations, trade, visits, disputes, a border crisis, with no military detail
8. Done: full checks, old saves, README, licences
9. Done: published. The live database has the new tables. The gallery of player scenarios stays closed until the owner sets a key (docs/HOSTING.md, step 6)

## Version 2: known gaps so far

- The official directory leaves out 7 Assembly seats of Jammu and Kashmir and 1 of Sikkim. For 239 Assembly seats, mostly in the north-east and in Delhi, it does not say which district they are in, so the village there is invented
- Titles for villages in Meghalaya and Sikkim, and for the heads of small towns, were not checked against a source
- In some states several councillors share one ward. The game gives each ward one seat
- The Tamil and Hindi were written by the AI that builds the game. No native speaker has checked them
- The film was tried only in Chrome on a laptop. Safari and real phones are untested. Where a browser cannot record, the game says so
- The word filter for scenarios is a list. The owner's reading is the real check
- The list of which states touch was written from general knowledge, not from an official file. States that touch only at sea are not neighbours
- Tables for friends were tried on the live server for one quarter with two browsers on one computer, not yet by friends in different places
- State Legislative Councils (the second house in six states) are not in the game
- How hard the daily challenge is changes a lot from day to day (a careful bot meets 0% to 100% of the goals). It is the same for everyone on that day
- The five foreign countries, their trade figures and the way a border cools are invented and simplified
- Difficulty was tuned with bots, not with people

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

## Ideas for later

More problems and crises, different buildings for each region.
