# CLAUDE.md: Foam Rules (shoe charts)

Static site plus a C# pipeline. The handover that started it: rules, weights, seed data and lessons learned all came from "Shoe rankings site – Claude Code handover" (20 Dec 2026).

## Invariants

1. Data flows one way: `data/*.json` → `pipeline/ShoeRank.Cli` → `data/snapshots/<week>.json` + `site/data.js`. Pages never score anything; they only display. Never hand-edit `site/data.js` or a snapshot.
2. Hard rules are final. Price and lab numbers change the order; they never let an excluded shoe in. Excluded shoes stay in the catalogue with their reason so they can't drift back.
3. Never guess a lab number or a price. A missing value stays absent: the scorer drops that part and re-weights, the rule shows as unchecked, and the page flags it. An unknown price scores `missingPriceScore` (0) so it never flatters a shoe. On trail lanes (`minCoverage`), a shoe whose lab numbers cover less than 80% of the lab weighting (price aside) still scores on what it has, but ranks below every shoe that meets the bar, so missing data can't beat full data.
4. `data/prices.json` and `data/snapshots/` are append-only history. Never delete a reading or a past week; re-running in the same ISO week replaces only that week's snapshot.
5. Weeks are ISO weeks in Europe/London (`2026-W51`). Relative URLs only in `site/` (it's served at a subpath).
6. Style: newsprint "music weekly". Paper `#f2efe6`, ink `#111110`, lime `#c8ff2e` (up, #1, pass), coral `#ff5a36` (down, fail, no price). Archivo variable (wdth 125 black for mastheads, wdth 62 for chart positions), IBM Plex Mono for labels and numbers. No brand logos.

## Adding or updating a shoe

- Foam: list every layer with `chemistry` (PEBA, TPEE, ATPU, EVA, TPU, ETPU, POE, PBAT, Unknown; a blend that contains EVA counts as EVA) and `role` (main, layer, frame). Check every layer, not just the headline foam, and don't trust a foam name for its chemistry (Lightstrike Pro is TPEE in some models, A-TPU in others). Record where the chemistry came from in `note`. If the shoe's own review doesn't say, check RunRepeat's foams guide (https://runrepeat.com/guides/running-shoe-foams-guide) and quote it; where the guide says a foam varies by model and doesn't name this shoe, leave it `Unknown` with that in the note.
- A new version: add it with `successorOf`, and set `supersededBy` on the old one. That gives "NEW, replaces the X" on the chart.
- Use RunRepeat's individual review pages, not its "best of" guides (they lag new releases). Fill `lab.daily/tempo/race` sub-scores when known: they replace `categoryHints` for category fit.
- Before automating any fetching, check the site's terms and robots.txt. Until then, data is hand-maintained.

## Prices

Append a reading per retailer per check: `{ shoe, date, gbp, retailer, size, url }`. The runner is a UK 12 (`config.runner.shoeSizeUk`): a price only counts if it's for a 12; record `size: 12` once stock is confirmed, `null` if not. The site is public. The owner usually buys from SportsShoes (sportsshoes.com): check it first on every price refresh. Record list prices only, not extra discount codes. Judge by what would actually be paid, not RRP.

## Refresh

1. Edit `data/`.
2. `dotnet test pipeline/ShoeRank.sln` then `dotnet run --project pipeline/ShoeRank.Cli`.
3. Read the printed charts; tell the owner about big moves, new deals and anything flagged.
4. Commit only when asked.
