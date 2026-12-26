# Namma Ooru

A free, tough 3D browser game about Indian governance. You start as a Ward Member who won by eleven votes. You can rise to Mayor, Chief Minister, Prime Minister or President, or fall into opposition.

**[Play it now](https://namma-ooru.ashwathsai0606.workers.dev)** on a laptop or a phone. No account, no payment, no download.

![A village street in the game, with the panchayat office, a bus, people and the player in a red saree](docs/images/street.jpg)

> This is a simulation for play and learning. Every politician, party, company, citizen and foreign country in the game is invented, also when the place name is real. Real office-holders appear only on the "Real India" page, with sources and a date. The game does not predict or judge anyone.

## What you can do

- **Say any law in your own words**, typed or spoken, in English, Tamil or Hindi. The game reads it without AI, says what the law allows, and shows a range of results before you decide.
- **Start in a real place**: 790 districts, about 2.6 lakh village panchayats, 4,800 towns and every Lok Sabha seat, with the local names for each office.
- **See what your decision caused.** The butterfly map traces each result back to the choice behind it. Walk a day as someone it touched. Rewind time in practice mode.
- **Run the money**: budgets, bonds, inflation, late and corrected figures, and a rupee or bank crisis that follows from what you did.
- **Face people who remember**: a rival who studies you, three news houses, and a child who may grow up to stand against you.
- **Tap anybody in the street** to see their job, family, month's money and what they think of you.
- **Play with others**: ranked challenges, a daily challenge, scenarios you write and share by link, or neighbouring states run by two to four friends.
- **Make a front page and a short film** of your term on your own device.

| Say a law in your own words | See what it caused |
|---|---|
| ![The Laws page: a typed idea about dumping in the lake, the officer's reply that it is lawful, the clause, its cost and its expected results](docs/images/laws.jpg) | ![The butterfly map: a sentence led to a vote, and the vote led to newly hired bus staff](docs/images/butterfly.jpg) |

| On a phone | Anybody in the street | In Tamil |
|---|---|---|
| ![The street on a phone, with a walking stick and large buttons](docs/images/phone-street.jpg) | ![A passer-by's card with a month's income and costs](docs/images/phone-person.jpg) | ![The Laws page in Tamil](docs/images/phone-tamil.jpg) |

## Run it on your computer

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.19 or newer.

```bash
git clone https://github.com/ashwathsai/namma-ooru.git
```

```bash
cd namma-ooru
```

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

The whole game works without a server, an account or AI. A small optional server adds the score board, tables for friends, a gallery and AI replies.

## Documents

| Read this | To learn |
|---|---|
| [docs/PLAYING.md](docs/PLAYING.md) | How to play, the offices, the controls, settings |
| [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) | How the code is built and why |
| [docs/DATA.md](docs/DATA.md) | Place data, real facts, languages, and how to update them |
| [docs/TESTING.md](docs/TESTING.md) | How everything is tested |
| [docs/HOSTING.md](docs/HOSTING.md) | How to put your own copy online for free |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to report a mistake or send a change |
| [SECURITY.md](SECURITY.md) | What the game stores, and how to report a security problem |
| [CHANGELOG.md](CHANGELOG.md) | What changed in each version |
| [PROGRESS.md](PROGRESS.md) | The full record of what is done, checked and missing |
| [docs/PLAN.md](docs/PLAN.md), [docs/PLAN-V2.md](docs/PLAN-V2.md) | The designs of versions 1 and 2 |

## Known limits

- The Tamil and Hindi were written by the AI that built the game. No native speaker has checked them yet. Corrections are very welcome.
- Automatic tests use Chrome only. Few real phones have been tried, and Safari's film recording is untested.
- The rules of government are simplified. Terms are always five years, and State Legislative Councils are missing.
- Difficulty was tuned with bots, not with many people.
- The "Real India" page is right only for the date shown on it. It does not update itself.

[PROGRESS.md](PROGRESS.md) has the longer list.

## How it was made

Namma Ooru was directed by Ashwath Sai and written with Claude Code, an AI coding tool. The models, icons, sounds and music are all made in code.

## Licence

The code and everything made for this game are under the [MIT License](LICENSE), copyright 2026 Ashwath Sai.

Some parts belong to others and keep their own licences: government place data and census figures (Government Open Data License - India), the Anek fonts (SIL Open Font Licence 1.1) and three.js (MIT). [LICENCES.md](LICENCES.md) lists them all.
