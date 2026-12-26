# Namma Ooru

A free, tough 3D browser game about Indian governance. You start as a Ward Member with eleven votes to spare and can rise to Mayor, Chief Minister, Prime Minister or President, or fall into opposition.

It is a simulation. Every politician, party, company, citizen and foreign country in the game is invented. Real office-holders appear only on the "Real India" page, with sources and a date.

What you can do in version 2:

- Start in a real district, town, panchayat or constituency, with the local names for each office
- Propose any law or project in your own words, typed or spoken, in English, Tamil or Hindi. The game says what the law allows and shows a range of results before you decide
- See how one decision caused later events, walk a day as someone it touched, and rewind time in practice mode
- Face a rival who studies you, news houses that remember, money crises, and a child who may grow up to stand against you
- Tap anybody in the street to see their job, family, money and what they think of you
- Play the daily challenge, write and share your own scenario, or run neighbouring states with friends
- Make a front page and a short film of your term on your own device

## Run it on your Mac

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173.

To try it on your phone, build it and share it on your own Wi-Fi. Then open the "Network" address it prints on the phone.

```bash
npm run build
```

```bash
npm run preview -- --host
```

## Controls

| | Laptop | Phone |
|---|---|---|
| Walk or drive | W A S D or arrow keys, Shift to run | Left circle |
| Look | Drag the mouse, wheel to zoom | Drag the screen, pinch to zoom |
| Enter, talk, look | E | Yellow button |
| Scooter or jeep | F | Scooter button |
| Desk, map, menu | Tab, M, Esc | Buttons at the top |

Low graphics is in Menu, Graphics. The game also switches to it by itself when the picture is slow.

## Put it online for free

The game is live at https://namma-ooru.ashwathsai0606.workers.dev, set up with Way 2. To publish a change, repeat step 5. Both ways need your own account.

### Way 1: only the game

Run `npm run build`, then upload the `dist` folder to any free static host. Cloudflare Pages, Netlify and GitHub Pages all work. Saves, all offices and ranked challenges work. The public score board and AI chat stay off.

### Way 2: the game, score board and AI chat (Cloudflare free plan)

1. Make a free Cloudflare account, then sign in from the terminal. `npm install` has already installed Cloudflare's tool, Wrangler.

   ```bash
   npx wrangler login
   ```

2. Make the score database. It prints an id.

   ```bash
   npx wrangler d1 create namma-ooru
   ```

3. Open `wrangler.jsonc` and put your own id in the `d1_databases` line.

4. Make the tables for scores, scenarios and tables of friends. Running it again after an update is safe: it only adds what is missing.

   ```bash
   npx wrangler d1 execute namma-ooru --remote --file server/schema.sql
   ```

5. Build and publish.

   ```bash
   npm run build
   ```

   ```bash
   npx wrangler deploy
   ```

6. Only if you want the public gallery of scenarios written by players: choose a long key of your own (16 letters or more) and type it when this asks. It is stored inside Cloudflare, not in the webpage or in Git.

   ```bash
   npx wrangler secret put MODERATOR_KEY
   ```

   Without this key the gallery stays closed, and players can still share scenarios by link. With it, nothing appears in public until you approve it: open the game, go to Ranked challenges, then "For the owner: check scenarios". Three reports from different people hide a scenario until you look again.

The AI and the database are attached by name inside Cloudflare, so no secret is in the webpage or in Git. To leave the AI out, delete the `ai` line in `wrangler.jsonc`. To leave the board out, delete the `d1_databases` line and the comma before it.

Stay on the Workers **Free** plan and Cloudflare stops at the daily limit instead of charging. When the AI limit is used up, citizens go back to the replies written for the game.

## Tests

```bash
npm test
```

```bash
npm run build
```

```bash
npm run e2e
```

- `npm test` checks money, votes, elections, crises, replays, content rules and the score server.
- `npm run e2e` opens the built game in Google Chrome at laptop, phone, small phone and sideways phone sizes. Build first. It needs Chrome installed.
- `npm run balance` plays many careers with bots, to check that the game is hard but fair.

## Where things are

| Folder | What is in it |
|---|---|
| `src/sim` | All rules: money, votes, elections, crises. No graphics, no clock, no hidden randomness. |
| `src/world` | The 3D world, built in code with Three.js |
| `src/ui` | Screens, dialogs, controls |
| `src/services` | Saves, sound, optional online features |
| `src/real` | The sourced and dated "Real India" facts |
| `server` | The optional Cloudflare server |
| `tests` | Rule, server and browser tests |

[PROGRESS.md](PROGRESS.md) lists what is done and what is not. [LICENCES.md](LICENCES.md) lists everything used. [docs/PLAN.md](docs/PLAN.md) is the design.
