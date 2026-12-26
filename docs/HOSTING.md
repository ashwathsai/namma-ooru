# Put your own copy online for free

Both ways need your own account. Nothing here needs payment.

## Way 1: only the game

```bash
npm run build
```

Upload the `dist` folder to any free static host. Cloudflare Pages, Netlify and GitHub Pages all work. Saves, all offices, ranked challenges, scenarios by link and practice tables work. The public score board, tables with friends, the gallery and AI replies stay off.

## Way 2: everything, on Cloudflare's free plan

1. Make a free Cloudflare account, then sign in from the terminal. `npm install` has already installed Cloudflare's tool, Wrangler.

   ```bash
   npx wrangler login
   ```

2. Make the database. It prints an id.

   ```bash
   npx wrangler d1 create namma-ooru
   ```

3. Open `wrangler.jsonc` and put **your own** id in the `d1_databases` line. The id already there belongs to the original site and will not work with your account.

4. Make the tables. Running it again after an update is safe: it only adds what is missing.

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

6. Only if you want the public gallery of scenarios: choose a long key of your own (16 letters or more) and type it when this asks. It is stored inside Cloudflare, not in the webpage or in Git.

   ```bash
   npx wrangler secret put MODERATOR_KEY
   ```

   Without this key the gallery stays closed, and players can still share scenarios by link. With it, nothing appears in public until you approve it: open the game, go to Ranked challenges, then "For the owner: check scenarios". Three reports from different people hide a scenario until you look again.

To leave the AI out, delete the `ai` line in `wrangler.jsonc`. To leave the database out, delete the `d1_databases` line and the comma before it.

## Cost

Stay on the Workers **Free** plan. Cloudflare then stops at the daily limit instead of charging. When the AI limit is used up, citizens go back to the replies written for the game.

## Check it after publishing

```bash
node scripts/live.mjs https://your-address
```

```bash
node scripts/live-table.mjs https://your-address
```

The first opens the game in Chrome at laptop and phone sizes and plays a little. The second plays one quarter at a table with two browsers, and leaves one small test table in the database.

## Go back to an older version

```bash
npx wrangler rollback
```
