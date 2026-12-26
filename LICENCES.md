# Licences

Checked on 26 December 2026.

## This game's own code: MIT

The code, rules, writing, 3D models, icons, party symbols, sounds, music and pictures of the game were made for this project. They are under the [MIT License](LICENSE), copyright 2026 Ashwath Sai. You may use, change and share them, also for paid work, if you keep that notice.

The MIT License does **not** cover the things below. They belong to others and keep their own licences.

## In the game players download

| What | Licence | Full text |
|---|---|---|
| three.js | MIT | [three.txt](public/licences/three.txt) |
| Anek Latin, by the Anek Project Authors (Ek Type) | SIL Open Font Licence 1.1 | [anek-latin.txt](public/licences/anek-latin.txt) |
| Anek Tamil, by the Anek Project Authors (Ek Type) | SIL Open Font Licence 1.1 | [anek-tamil.txt](public/licences/anek-tamil.txt) |
| Anek Devanagari, by the Anek Project Authors (Ek Type) | SIL Open Font Licence 1.1 | [anek-devanagari.txt](public/licences/anek-devanagari.txt) |

No image, 3D model or audio file was downloaded. Greetings and signs in other Indian scripts use the fonts already on the player's device.

## Place names and figures (`public/places/`)

| What | Source and date | Licence |
|---|---|---|
| Names, codes, ward counts and seats of districts, village panchayats, towns and constituencies | [Local Government Directory](https://www.data.gov.in/catalog/local-government-directory-lgd), Ministry of Panchayati Raj, Government of India, files of 8 December 2026, read from the [daily copies](https://github.com/ramSeraph/opendata) kept by the DataMeet community | [Government Open Data License - India](https://www.data.gov.in/Godl) |
| People, reading and work, by district and town | [Census of India 2011](https://censusindia.gov.in/nada/index.php/catalog/42619), Primary Census Abstract, Registrar General and Census Commissioner, India | The Census office's own page names no reuse licence. The government publishes the [same tables](https://tn.data.gov.in/catalog/villagetown-wise-primary-census-abstract-2011-tamil-nadu), state by state, under the [Government Open Data License - India](https://www.data.gov.in/Godl) |

If you reuse these files, that licence asks you to name the provider, the source and the licence, and not to suggest that the government endorses you. [places.txt](public/licences/places.txt) holds the full statements, ready to copy.

`scripts/places.py` builds the files. Ward names are left out because some are people's names. No boundaries are used.

## Facts

The "Real India" page (`src/real/realIndia.ts`) states facts in our own words, with the date they were read and a link to each source. Several come from Wikipedia. No text was copied from it.

## Only used to build and test

These are downloaded by `npm install` and are not in this repository.

| What | Licence |
|---|---|
| Vite, Vitest, vite-node, DefinitelyTyped types | MIT |
| TypeScript, Playwright | Apache 2.0 |
| Wrangler | MIT or Apache 2.0 |

The packages these tools bring with them are under MIT, Apache 2.0, BSD, ISC, 0BSD, CC0, MPL 2.0 or LGPL 3.0. None of them is part of the game that players download.
