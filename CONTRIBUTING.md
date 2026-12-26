# Helping with Namma Ooru

Thank you for looking. You do not need to write code to help.

## Most useful right now

- **Tamil and Hindi corrections** from people who speak them every day.
- **Mistakes about how government works**, with a source.
- **Tries on real phones**, above all older Android phones and iPhones: the model, the browser, and what happened.

Open an issue and write in English, Tamil or Hindi. For a problem in the game, say what you did, what you expected and what happened. A picture helps.

Do not put passwords, phone numbers or other private details in an issue. Everyone can read it. For security problems, see [SECURITY.md](SECURITY.md).

## Changing the code

1. Read [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) first.
2. Make a branch, make one clear change, and add a test when a rule changes.
3. Run `npm test`, `npm run build` and `npm run e2e`.
4. Open a pull request that says what changed and why.

## Rules for every change

- **Keep the rules in `src/sim` free of screens, graphics, the clock and unseeded chance.** Fair scores and rewind depend on it.
- **Invent every person, party, company and event.** Real parties and office-holders belong only on the Real India page, with a source and a date.
- **Never say something invented is true about a real place.**
- **No hate.** The game does not let anyone win by harming a community, a religion or a caste.
- **No real operational military detail.**
- **The game must work without AI and without a server.**
- **Use only work that is original or openly licensed**, and add it to [LICENCES.md](LICENCES.md).
- **Never put a key, password or token in the code.**
- **Every new sentence on screen needs Tamil and Hindi.** [docs/DATA.md](docs/DATA.md) shows how.
- **It must work on a small phone** and with low graphics.

If a change alters scores, raise `RULES` in `src/sim/init.ts`, so old and new scores never mix.

By sending a change you agree that it is shared under the [MIT License](LICENSE).
