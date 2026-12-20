# The Rotation

Weekly top-5 charts of road running shoes in four lanes (Easy, Tempo, Race, Long) for one 93 kg midfoot/forefoot runner. RunRepeat lab data meets the best UK price: a shoe climbs as it gets cheaper, but never gets in if it breaks a hard rule.

## Layout

- `data/catalogue.json`: every shoe, eligible and excluded, with lab numbers, foam layers and notes. Hand-maintained. `null`/absent = not yet confirmed.
- `data/config.json`: weights per category, price scales, rule thresholds, badge settings. Tune here, not in code.
- `data/prices.json`: append-only UK price readings.
- `data/snapshots/<iso-week>.json`: each week's full ranking per category. Kept forever; movement and rank history come from them.
- `pipeline/`: C# (.NET 8). `ShoeRank.Core` (rules, scoring, prices, snapshots), `ShoeRank.Cli` (the build), `ShoeRank.Tests` (xUnit).
- `site/`: static pages. `index.html` (all four charts), `easy|tempo|race|long.html` (one ranked top 5 each), `shoe.html?id=…`, `excluded.html`, `rules.html`. `site/data.js` is generated.

## Run

```sh
dotnet test pipeline/ShoeRank.sln
dotnet run --project pipeline/ShoeRank.Cli              # writes this week's snapshot and site/data.js
dotnet run --project pipeline/ShoeRank.Cli -- --dry-run # print the charts, write nothing
```

Open `site/index.html` directly in a browser; no server needed.

## Deploy

`.github/workflows/weekly.yml` runs the tests, takes the snapshot every Monday (and on any change to `data/` or `pipeline/`), commits, then calls `pages.yml` to publish `site/`. Set Pages → Source to “GitHub Actions”.
