# How it works

TypeScript, [Three.js](https://threejs.org) and plain HTML and CSS, built with [Vite](https://vite.dev). There is no game engine and no interface framework.

## The one rule that shapes everything

**The rules know nothing about the screen.** `src/sim/` has no page, no graphics, no clock and no hidden randomness. A test fails if it touches the page, Three.js, the clock, unseeded chance or the real-world facts.

Everything a player can do is one `Action`. Every action goes through one function:

```ts
apply(state, action) // -> { ok, msg }, and the state is changed
```

The same start and the same actions always give the same result. That one property gives the game:

- **saves** that are plain data
- **rewind**: replay the actions up to an old quarter
- **fair scores**: the server replays the whole run and works out the score itself
- **tests** that play whole careers without opening a browser

```mermaid
flowchart LR
  UI["src/ui<br>screens and controls"] -->|Action| APPLY["src/sim/apply.ts<br>the only door"]
  APPLY --> STATE["GameState<br>plain data"]
  STATE --> UI
  STATE --> WORLD["src/world<br>3D streets and halls"]
  STATE --> SAVE["src/services/save.ts<br>the player's browser"]
  UI -.->|optional| SERVER["server/worker.ts"]
  SERVER -->|replays the run| APPLY
```

## Folders

| Folder | What is in it |
|---|---|
| `src/sim` | All rules. `content/` holds the invented problems, crises, names and countries |
| `src/sim/idea` | Turns a player's sentence into a law |
| `src/world` | The 3D world. Every model is made from boxes, prisms and numbers in code |
| `src/ui` | Screens, dialogs, controls |
| `src/services` | Saves, sound, music, voice, sharing, optional online features |
| `src/i18n` | Changes finished English sentences into Tamil or Hindi just before they are shown |
| `src/real` | The sourced and dated "Real India" facts |
| `server` | The optional Cloudflare server |
| `lang` | Working lists for the translations |
| `scripts` | Tools for data, words, balance and pictures |
| `tests` | Rule, server and browser tests |

## The rules, file by file

| Topic | Files in `src/sim` |
|---|---|
| Start, move, end a quarter | `init.ts`, `apply.ts`, `guard.ts`, `turn.ts` |
| Money | `economy.ts` (budgets, bonds, growth, prices), `strain.ts` (why the rupee or the banks may break) |
| Votes and bills | `bills.ts`, `house.ts`, `outlook.ts` (the officer's low and high guess) |
| Elections and careers | `election.ts`, `career.ts`, `powers.ts`, `president.ts` |
| People | `people.ts`, `folk.ts`, `life.ts`, `walk.ts` |
| Trouble | `crisis.ts`, `courts.ts`, `shadow.ts` (secrets, bribes, smears), `media.ts`, `study.ts` (the rival) |
| The world outside | `abroad.ts`, `neighbours.ts` |
| Memory | `cause.ts` (which decision caused what), `rewind.ts`, `story.ts`, `legacy.ts` (goals and scores) |
| Player scenarios | `scenario.ts` |

`guard.ts` checks the shape of every move first, because the server also replays moves sent by strangers.

## From a sentence to a law

`src/sim/idea/` does this without AI and without the internet.

1. **Read** (`read.ts`): find the act (build, ban, tax, hire ...), the topic (road, lake, ration ...), who it is for and how much. Words are known in English, Tamil, Hindi and mixed spelling.
2. **Law** (`laws.ts`, `lawsIndic.ts`): lawful, lawful with conditions, not this office's power, courts will likely stop it, or refused. Violence or hatred against people cannot be played.
3. **Rules** (`acts.ts`): about 30 acts, each one reusable rule. A price cap always risks a shortage. A ban always needs policing.
4. **Clause** (`index.ts`): the result is packed into a short id such as `i:v:hire:bus:women:0:ok:o`. Bills, votes, courts, replays and scores treat it like any other clause, with no special cases.

## Cause and effect

Every action opens a knot in a web. Every number that moves is written on the knot that moved it, and later events remember which knot they came from. The butterfly map, the newspaper and the film only read that web. They never make up a reason.

## The 3D world

- A street is merged into a few large meshes, so it needs few draw calls.
- All people are drawn by five instanced meshes. Arms and legs move in the shader.
- What you see follows the state: queues where a service is bad, a road crew after a road law, a flood when there is one.
- Low graphics turns off shadows and thins out the crowd. The game chooses it by itself when frames are slow.

## The optional server

One small Cloudflare Worker, `server/worker.ts`. If it is missing or slow, the game carries on.

| Address | What it does |
|---|---|
| `/api/status` | Says which online features are on |
| `/api/ai` | Lets a free model put a citizen's feelings into words. It never sees or changes votes or money |
| `/api/board` | Score boards. Every score is worked out again by replaying the run |
| `/api/made`, `/api/report`, `/api/mod` | Scenarios written by players. Nothing is shown before the owner approves it |
| `/api/room` | Tables for friends. The server keeps each player's state and checks every quarter |

No secret is in the code. The AI and the database are attached by name inside Cloudflare.

## About the code style

Many files use long lines and short names. That is how they were written, and it is not easy to read at first. Start with the comment at the top of a file, and with `src/sim/types.ts`, which names every part of the state.
