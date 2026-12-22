namespace ShoeRank.Core;

public sealed record ChartEntry(
    string Shoe, int Pos, double Score, double Coverage, double? Price, string PriceSource,
    string? Move, string? MoveKind, string? Reason, Target Target, List<string> Badges, List<Part> Parts, string FitSource);

public sealed record CategoryView(string Key, string Label, string Blurb, Weights Weights, PriceScale PriceScale, List<ChartEntry> Ranking,
    string Fit = "", double MinFit = 0, string Discipline = "road", bool FoamRules = true, double MinForefootSa = 0,
    double MinCoverage = 0, bool RequireSuperfoam = false);

public sealed record RankPoint(string Week, int Pos, double Score);

public sealed record ShoeView(
    Shoe Shoe, bool Excluded, List<Check> Checks, PriceStats Price, List<PriceReading> PriceHistory,
    Dictionary<string, List<RankPoint>> RankHistory, Dictionary<string, string> NotIn);

public sealed record SiteModel(
    DateOnly Generated, string Week, string? PreviousWeek, Runner Runner, Rules Rules,
    Dictionary<string, PriceScale> PriceScales, Badges Badges, int ChartSize,
    List<CategoryView> Categories, Dictionary<string, ShoeView> Shoes, List<string> Weeks,
    FoamGuide? FoamGuide = null);

public static class Pipeline
{
    /// <summary>
    /// One run: rules → score per category → this week's snapshot → movement against the previous one.
    /// history holds stored snapshots; one for this same week is replaced, not compared against.
    /// </summary>
    public static (Snapshot Snapshot, SiteModel Site) Run(
        Catalogue catalogue, Config config, PriceBook prices, IReadOnlyList<Snapshot> history, DateOnly today)
    {
        var week = Snapshots.WeekId(today);
        var earlier = history.Where(h => string.CompareOrdinal(h.Week, week) < 0).ToList();
        var byId = catalogue.Shoes.ToDictionary(s => s.Id);

        // Rules per lane: a lane may waive the foam rules or set its own SA floor. A shoe is "excluded"
        // when it fails in every lane of its own discipline; its page shows the strictest lane's checks.
        var lanes = config.Categories;
        var laneElig = catalogue.Shoes.ToDictionary(s => s.Id, s => lanes.ToDictionary(
            l => l.Key, l => RuleEngine.Evaluate(s, config, l.Value)));
        var eligibility = catalogue.Shoes.ToDictionary(s => s.Id, s =>
        {
            var own = lanes.Where(l => l.Value.Discipline == s.Discipline).ToList();
            var strict = own.Where(l => l.Value.FoamRules).OrderByDescending(l => l.Value.MinForefootSa ?? config.Rules.MinForefootSa)
                            .Select(l => l.Value).FirstOrDefault();
            return RuleEngine.Evaluate(s, config, strict);
        });
        // Judged on the lanes the shoe would actually chart in: an EVA ultra shoe isn't saved by fell's waiver.
        var excluded = catalogue.Shoes.ToDictionary(s => s.Id, s =>
        {
            var own = lanes.Where(l => l.Value.Discipline == s.Discipline).ToList();
            var fitting = own.Where(l => RuleEngine.Fits(s, l.Key, l.Value, config).Fits).ToList();
            var judged = fitting.Count > 0 ? fitting : own;
            if (s.Untested) return false; // no lab numbers to judge yet: listed, not excluded
            return judged.Count == 0 || judged.All(l => laneElig[s.Id][l.Key].Excluded);
        });
        var stats = catalogue.Shoes.ToDictionary(s => s.Id, s => Prices.Stats(s, prices.Readings, config.Badges, today));
        var notIn = catalogue.Shoes.ToDictionary(s => s.Id, _ => new Dictionary<string, string>());

        var charts = new Dictionary<string, List<ChartRow>>();
        var views = new List<CategoryView>();
        foreach (var (key, cat) in config.Categories)
        {
            var cohort = new List<Shoe>();
            foreach (var shoe in catalogue.Shoes.Where(s => !excluded[s.Id] && s.Discipline == cat.Discipline))
            {
                if (shoe.Untested) { notIn[shoe.Id][key] = "Not lab-tested by RunRepeat yet"; continue; }
                var (fits, why) = RuleEngine.Fits(shoe, key, cat, config);
                if (!fits) { notIn[shoe.Id][key] = why; continue; }
                if (laneElig[shoe.Id][key].Excluded) { notIn[shoe.Id][key] = laneElig[shoe.Id][key].Failures.First().Detail; continue; }
                cohort.Add(shoe);
            }
            // Trail lanes scale against every lab-tested shoe in the discipline, not just the lane.
            var basis = cat.ScaleAcrossDiscipline
                ? catalogue.Shoes.Where(s => s.Discipline == cat.Discipline && !s.Untested).ToList() : null;
            var ranked = Scoring.Score(cohort, cat, config, stats, basis);
            var scale = config.PriceScales[cat.Price];
            var rows = ranked.Select((s, i) => new ChartRow(s.ShoeId, i + 1, s.Score, s.Price)).ToList();
            charts[key] = rows;

            var entries = ranked.Select((s, i) =>
            {
                var row = rows[i];
                Movement? mv = row.Pos <= config.ChartSize
                    ? Snapshots.Move(key, row, earlier, byId, config.BigMovePlaces, config.ChartSize) : null;
                var st = stats[s.ShoeId];
                var badges = new List<string>();
                if (st.GoodDeal) badges.Add("good-deal");
                if (st.LowestSeen) badges.Add("lowest-seen");
                if (st.CurrentSource == "rrp") badges.Add("rrp-assumed");
                if (st.CurrentSource == "unknown") badges.Add("no-price");
                if (s.Coverage < 0.999) badges.Add("data-gaps");
                if (s.LabCoverage < cat.MinCoverage) badges.Add("thin-data");
                if (laneElig[s.ShoeId][key].Checks.Any(c => c.Status == CheckStatus.Unverified)) badges.Add("unverified");
                if (laneElig[s.ShoeId][key].Checks.Any(c => c.Status == CheckStatus.Warn)) badges.Add("stability-warning");
                var fit = RuleEngine.Fits(byId[s.ShoeId], key, cat, config).Source;
                return new ChartEntry(s.ShoeId, row.Pos, s.Score, s.Coverage, s.Price, s.PriceSource,
                    mv?.Label, mv?.Kind.ToString().ToLowerInvariant(), mv?.Reason,
                    Scoring.TargetPrice(s, ranked, scale, config.ChartSize, cat.MinCoverage), badges, s.Parts, fit);
            }).ToList();
            views.Add(new(key, cat.Label, cat.Blurb, cat.Weights, scale, entries, cat.Fit, cat.MinFit ?? config.Rules.MinCategoryFit,
                cat.Discipline, cat.FoamRules, cat.MinForefootSa ?? config.Rules.MinForefootSa, cat.MinCoverage, cat.RequireSuperfoam));
        }

        var snapshot = new Snapshot(week, today, charts);
        var all = earlier.Append(snapshot).OrderBy(h => h.Week, StringComparer.Ordinal).ToList();

        var shoes = catalogue.Shoes.ToDictionary(s => s.Id, s => new ShoeView(
            s, excluded[s.Id], eligibility[s.Id].Checks, stats[s.Id],
            prices.Readings.Where(r => r.Shoe == s.Id).OrderBy(r => r.Date).ToList(),
            config.Categories.Where(c => c.Value.Discipline == s.Discipline).Select(c => c.Key).ToDictionary(k => k, k => all
                .SelectMany(h => (h.Charts.GetValueOrDefault(k) ?? []).Where(r => r.Shoe == s.Id)
                                 .Select(r => new RankPoint(h.Week, r.Pos, r.Score)))
                .ToList()),
            notIn[s.Id]));

        var site = new SiteModel(today, week, earlier.Select(e => e.Week).Order(StringComparer.Ordinal).LastOrDefault(),
            config.Runner, config.Rules, config.PriceScales, config.Badges, config.ChartSize,
            views, shoes, all.Select(h => h.Week).ToList());
        return (snapshot, site);
    }
}
