# Testing

Run these before you call a change done.

```bash
npm test
```

```bash
npm run build
```

```bash
npm run e2e
```

| Command | What it checks | Needs |
|---|---|---|
| `npm test` | Money, votes, elections, crises, ideas in three languages, replays, invented and real names, places, translations, the server | Nothing |
| `npm run build` | Types, then the finished game in `dist/` | Nothing |
| `npm run e2e` | The built game in a real browser at 1366x768, 390x844, 360x640 and 844x390, then with the real server code, then two browsers at one table | Google Chrome and a build |

## Run only a part

```bash
node tests/e2e/run.mjs first,screens phone,laptop
```

The first list is the parts, the second is the sizes. The parts are at the bottom of `tests/e2e/run.mjs`. Pictures go to `tests/e2e/shots/`, which is not kept in Git.

## Other checks

| Command | What it does |
|---|---|
| `npm run balance` | Bots play many careers, to see that the game is hard but fair |
| `npx vite-node scripts/goals.ts 32` | How far a careful bot gets in each ranked challenge |
| `node tests/e2e/smooth.mjs` | Frames a second at phone size with a slowed processor |
| `node tests/e2e/upgrade.mjs <version 1 dist>` | A version 1 save opened by version 2 in the same browser |
| `node scripts/pictures.mjs` | Makes the pictures in the README again |

## Rules the tests protect

- The same start and the same moves always give the same result.
- The rules never touch the page, Three.js, the clock or unseeded chance.
- No real politician or party appears in the game's content.
- No military detail appears anywhere.
- Every sentence has Tamil and Hindi, and no number or name is lost in them.
- 100 English ideas, 60 everyday ideas in Tamil and Hindi, and 64 legal ones are read correctly. Harmful ideas are refused.
- A score sent to the server is worked out again from the moves, never believed.

## What tests cannot tell

Whether it is fun, how the music sounds, whether the Tamil and Hindi feel natural, and how it runs on a real cheap phone. If you can try any of these, please tell us what you found.
