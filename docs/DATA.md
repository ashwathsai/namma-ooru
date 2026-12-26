# Data, facts and languages

## Real places

`public/places/` holds names, official codes, ward counts and seats. `index.json` lists states and districts. There is one small file per district in `d/` and one per state in `s/`. A file is loaded only when a player opens it.

| Source | Date |
|---|---|
| [Local Government Directory](https://lgdirectory.gov.in), Ministry of Panchayati Raj, from the [daily copies](https://github.com/ramSeraph/opendata) kept by the DataMeet community | 8 December 2026 |
| [Census of India 2011](https://censusindia.gov.in/nada/index.php/catalog/42619), Primary Census Abstract | 2011 |

Licences and the credit lines to copy are in [LICENCES.md](../LICENCES.md) and [places.txt](../public/licences/places.txt).

**Left out on purpose:** ward names, because some are people's names, and every boundary. Nothing is guessed. Where the lists are silent, the game says so.

**Known holes in the lists:** 7 Assembly seats of Jammu and Kashmir and 1 of Sikkim are missing. 239 Assembly seats have no district.

### Build the files again

1. Download these lists from the DataMeet copies, all of the same day, and unpack them so that each is at `x/<name>/<name>.<date>.csv`. The names are the ones used in `scripts/places.py`.
2. Save the census table `2011-IndiaStateDistSbDistTwn` as a CSV file.
3. Run:

   ```bash
   python3 -I scripts/places.py <folder with x/> <census.csv> public/places 08Dec2026
   ```

4. Run `npm test`. `tests/sim/places.test.ts` checks the counts and the links between the files.

## Real India

`src/real/realIndia.ts` is the only file with real office-holders and parties. The rules may not import it, and a test enforces that. Each table names its source, and `CHECKED_ON` is the date it was read.

To update it: read every source again, change the facts, change the page version in each link, and then change `CHECKED_ON`. Never change only the date.

`src/real/names.ts` uses the same list to keep real names out of AI replies, player names and shared scenarios.

## Tamil and Hindi

The game speaks English inside. `src/i18n/index.ts` changes finished sentences just before they are shown. The lists are `public/lang/ta.json` and `public/lang/hi.json`. `{}` marks a part that changes, such as a number or a name.

To correct a translation, change it in both places: the JSON file, and the line in `lang/batches/`.

To add a new English sentence to the game:

1. Write it in the code.
2. See what is missing:

   ```bash
   node scripts/words.mjs status
   ```

3. Put a line for each missing sentence into a new file in `lang/batches/`, in this form:

   ```text
   English sentence with {}|Tamil sentence with {}|Hindi sentence with {}
   ```

4. Add it:

   ```bash
   node scripts/addwords.mjs lang/batches/NN.txt
   ```

A test fails while any sentence is missing in either language.
