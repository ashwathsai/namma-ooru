# Security and privacy

## Report a security problem

Please do not open a public issue. Use the [private report form](https://github.com/ashwathsai/namma-ooru/security/advisories/new) instead. It needs a free GitHub account, and only the owner can read it.

Say what you found, how to repeat it, and what it could lead to. This is a free project run by one person, so a reply may take some days.

Only the newest version is looked after. Please do not test against other people's games on the live site. Run your own copy instead: see [docs/HOSTING.md](docs/HOSTING.md).

## What the game stores

**On your device:** saves, settings, and your seat at a friends' table, in the browser's own storage. No cookies, no adverts, no visitor counting. Front pages and films are made on your device and are not uploaded.

**On the live site, only when you use these features:**

| Feature | What is sent and kept |
|---|---|
| Public score | The name you type, the score, the time and a fingerprint of the moves. The moves are sent to check the score and are not kept |
| Table with friends | The name you type, your game at that table, and your moves and answers. A table older than 14 days is removed when somebody opens a new one |
| Scenario sent to the gallery | The scenario's title, story and settings |
| Report about a scenario | The reason, and a scrambled form of your internet address, so one person counts once |
| A question to a citizen, with AI on | The question and an invented description of the citizen go to an AI model run by Cloudflare. The game does not keep them. You can turn AI off in the menu |

The site runs on Cloudflare, which sees internet addresses as every web host does. The game uses the address for a moment to limit how often one visitor can send things.

**Voice:** your browser turns speech into words. Some browsers send the sound to their maker to do that. The game never records or stores it.

## How it is protected

- No key or password is in the code. The gallery key is a Cloudflare secret, and without it the gallery is closed.
- The server never believes a score or a game state. It replays the moves with the same rules.
- Every move sent by a stranger is checked for shape before the rules see it.
- Names typed by players are cleaned before they are shown. In shared scenarios, links, phone numbers, insults and real politicians' names are refused. At a friends' table, players can only say ready-made lines.
- Requests from other sites are refused, and the number of requests is limited.

## Known limits

- The score board stops forged scores. It cannot stop someone using a program to play well.
- The request limit is approximate.
- The word filter is a list. The owner's reading before approval is the real check.
