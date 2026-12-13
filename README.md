# Prize Paths

By Jeffrey Dyer · [Open the explorer](https://coolcode.ca/prizepaths/)

<!-- coolcode:guide -->
Search for insulin to see both the 1923 discovery and later work on its structure. Select a laureate to follow the prize to someone who shared it. Try “Born in Canada” and then “At Canadian institutions” to see how birthplace and affiliation give different answers. Each bar counts laureate and award pairs. A shared prize appears once per recipient.
<!-- /coolcode:guide -->

## Use the catalogue

- Search by name, topic, year or place. Search looks for every word somewhere in the record, ignoring many spelling accents. Names and affiliations follow the English source, including its spelling variants. Try Curie, penicillin or genetic code.
- Combine birth country, city, university or institution, affiliation country, field, decade and recipient type. The place controls use the current labels in the source where available. An organization has no birth city. The country of an institution is distinct from citizenship. Some records lack an institution, especially in Literature and Peace.
- A bar selects an award decade. Counts on the other bars retain your remaining filters so you can switch decades. The first decade starts in 1901. The latest may have fewer years. The list shows one record at a time in detail. Choose a connected person outside the current matches to reopen the full catalogue at their award. Use Back to return.
- The caption on the card is the official motivation. A year refers to the award. Some groups of laureates shared a prize for different work. Share of prize comes from the official portion, independent of the number of listed affiliations. Distinct prizes count year and field pairs. Counts include organizations, declined or restricted awards, and the Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel.
- The CSV contains every filtered entry with a source link. Search, selection, download and navigation work in your browser on saved files. A share link includes filters and selection in its URL fragment. Opening an official link visits NobelPrize.org. The shared CoolCode layout provides aggregate visits and site search.

## Data and reuse

The [laureates API](https://api.nobelprize.org/2.1/laureates?limit=2000) from Nobel Prize Outreach supplies all records. [API terms and CC0 licence](https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/). Independent educational use. No endorsement is implied. This project uses no official logos, photos or medals.

The collector reads version 2.1 without an account, validates pagination, deduplicates by the combination of laureate ID, award year and category by rejecting repeats, and retains the fields for the explorer. English motivation markup becomes plain text. A smaller historical set, changed terms, invalid source links or missing data stop publication for review. The site makes no per-visitor API calls. [Source check metadata](https://coolcode.ca/prizepaths/data/status.json) records the UTC check, recipient count and first and last award years. [Processed award rows](https://coolcode.ca/prizepaths/data/awards.json) hold the individual entries.

## Expand or customize

Edit the examples, first highlighted award or page size in `web/presets.mjs`. Add an object such as `{label:"Vancouver",city:"Vancouver"}`. To open a particular entry, use the award portion of its shared link, such as `award:"physics-2018-strickland"`. Arbitrary searches need no configuration. Options and counts follow the loaded data. Source changes belong in `scripts/refresh.py`. Test changes on a separate branch before refreshing main.

## Build, refresh and publish

Use Python 3.12 and Node 24. The offline build uses only their standard libraries. For the browser check, install the test-only dependencies once.

```sh
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install --with-deps chromium
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

Use `python3 scripts/refresh.py` for an optional connected check before rebuilding, or dispatch `pages.yml` on main. GitHub checks the source Tuesdays at 09:23 UTC and on manual dispatch. The schedule guard is generated with `python3 scripts/add_schedule_guard.py --repository jsdyer/prizepaths .github/workflows/pages.yml`. Refreshes save validated files in `web/data/` after tests pass. The GitHub Pages source is GitHub Actions. A main push builds the stored data and deploys `dist/`. Pull requests run the checks without publishing. No private credentials are required. Keep the separate catalogue, watchdog registration and deployment in sync following the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md).
