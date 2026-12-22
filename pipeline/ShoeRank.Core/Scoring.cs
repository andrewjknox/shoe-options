namespace ShoeRank.Core;

public sealed record Part(string Key, double? Raw, double? Score, double Weight, double Share);

public sealed record Scored(
    string ShoeId, double Score, double Coverage, List<Part> Parts, double? Price, string PriceSource, double LabCoverage = 1)
{
    /// <summary>Everything in the score except price, and price's share: score = Rest + PriceShare * priceScore.</summary>
    public double Rest => Parts.Where(p => p.Key != "price" && p.Score is not null).Sum(p => p.Share * p.Score!.Value);
    public double PriceShare => Parts.FirstOrDefault(p => p.Key == "price")?.Share ?? 0;
}

public sealed record Target(double? ForNumberOne, double? ForChart);

public static class Scoring
{
    public static readonly string[] PartKeys = ["sa", "energy", "weight", "stability", "durability", "rocker", "traction", "lugs", "rigidity", "lowStack", "terrain", "price"];

    /// <summary>
    /// Scores the cohort (eligible shoes that fit the category) 0-100.
    /// Lab measures scale between the cohort's lowest and highest, so the best scores 100.
    /// A part with no data is dropped and the rest re-weighted; Coverage says how much weight had data.
    /// With scaleAgainst (lanes with ScaleAcrossDiscipline), lab measures scale between the lowest and highest
    /// of those shoes instead: a small lane's weakest shoe isn't automatically 0.
    /// </summary>
    public static List<Scored> Score(
        IReadOnlyList<Shoe> cohort, CategoryConfig cat, Config config, IReadOnlyDictionary<string, PriceStats> prices,
        IReadOnlyList<Shoe>? scaleAgainst = null)
    {
        var basis = scaleAgainst is { Count: > 0 } ? scaleAgainst : cohort;
        var scale = config.PriceScales[cat.Price];
        var w = cat.Weights;
        var weights = new Dictionary<string, double>
        {
            ["sa"] = w.Sa, ["energy"] = w.Energy, ["weight"] = w.Weight, ["stability"] = w.Stability,
            ["durability"] = w.Durability, ["rocker"] = w.Rocker, ["price"] = w.Price,
            ["traction"] = w.Traction, ["lugs"] = w.Lugs, ["rigidity"] = w.Rigidity, ["lowStack"] = w.LowStack,
            ["terrain"] = w.Terrain,
        };
        double total = weights.Values.Sum();

        var sa = MinMax(basis, s => s.Lab.ForefootSa, higherIsBetter: true);
        var er = MinMax(basis, s => s.Lab.ForefootEnergyReturnPct, higherIsBetter: true);
        var wt = MinMax(basis, s => s.Lab.WeightG, higherIsBetter: false);
        var stab = MinMax(basis, s => s.Lab.Stability, higherIsBetter: true);
        var rock = MinMax(basis, s => s.Lab.ForefootRockerAreaCm2, higherIsBetter: true);
        var wear = MinMax(basis, s => s.Durability.OutsoleWearMm, higherIsBetter: false);
        var grip = MinMax(basis, s => s.Lab.ForefootTraction, higherIsBetter: true);
        var lugs = MinMax(basis, s => s.Lab.LugDepthMm, higherIsBetter: true);
        var rigid = MinMax(basis, s => s.Lab.TorsionalRigidityNm, higherIsBetter: true);
        // Ground feel: a lower forefoot stack scores higher (fell shoes want to be close to the ground).
        var low = MinMax(basis, s => s.Lab.ForefootStackMm, higherIsBetter: false);
        // Terrain: RunRepeat's own rating for this lane's kind of running (technical for Mountain, and so on).
        var terr = MinMax(basis, s => RuleEngine.FitScore(s, cat), higherIsBetter: true);

        var result = new List<Scored>();
        foreach (var shoe in cohort)
        {
            var p = prices.TryGetValue(shoe.Id, out var ps) ? ps.Current : null;
            var raw = new Dictionary<string, (double? Raw, double? Score)>
            {
                ["sa"] = (shoe.Lab.ForefootSa, sa(shoe)),
                ["energy"] = (shoe.Lab.ForefootEnergyReturnPct, er(shoe)),
                ["weight"] = (shoe.Lab.WeightG, wt(shoe)),
                ["stability"] = (shoe.Lab.Stability, stab(shoe)),
                ["durability"] = Durability(shoe, wear(shoe)),
                ["rocker"] = (shoe.Lab.ForefootRockerAreaCm2, rock(shoe)),
                ["traction"] = (shoe.Lab.ForefootTraction, grip(shoe)),
                ["lugs"] = (shoe.Lab.LugDepthMm, lugs(shoe)),
                ["rigidity"] = (shoe.Lab.TorsionalRigidityNm, rigid(shoe)),
                ["lowStack"] = (shoe.Lab.ForefootStackMm, low(shoe)),
                ["terrain"] = (RuleEngine.FitScore(shoe, cat), terr(shoe)),
                // An unknown price never flatters a shoe: it scores config.MissingPriceScore.
                ["price"] = (p, p is { } gbp ? scale.Score(gbp) : config.MissingPriceScore),
            };

            var present = PartKeys.Where(k => weights[k] > 0 && raw[k].Score is not null).ToList();
            double presentWeight = present.Sum(k => weights[k]);
            var parts = PartKeys.Select(k => new Part(
                k, raw[k].Raw, raw[k].Score, weights[k],
                presentWeight > 0 && present.Contains(k) ? weights[k] / presentWeight : 0)).ToList();
            double score = parts.Where(x => x.Share > 0).Sum(x => x.Share * x.Score!.Value);
            double coverage = total > 0 ? PartKeys.Where(k => weights[k] > 0 && raw[k].Raw is not null)
                                                  .Sum(k => weights[k]) / total : 0;
            // Lab coverage leaves price out: a missing price has its own rule (it scores 0).
            double labTotal = total - weights["price"];
            double labCoverage = labTotal > 0 ? PartKeys.Where(k => k != "price" && weights[k] > 0 && raw[k].Raw is not null)
                                                        .Sum(k => weights[k]) / labTotal : 1;

            result.Add(new(shoe.Id, Math.Round(score, 1), Math.Round(coverage, 2), parts, p,
                           ps?.CurrentSource ?? "unknown", Math.Round(labCoverage, 2)));
        }
        return Rank(result, cat.MinCoverage);
    }

    /// <summary>
    /// Highest score first; ties go to the cheaper shoe, then by id so the order is stable.
    /// With minCoverage, shoes whose lab numbers cover less of the lab weighting (price aside) rank below every shoe that
    /// meets it: missing parts are still dropped and re-weighted, but thin data can't outrank full data.
    /// </summary>
    public static List<Scored> Rank(IEnumerable<Scored> scored, double minCoverage = 0) =>
        scored.OrderByDescending(s => s.LabCoverage >= minCoverage)
              .ThenByDescending(s => s.Score)
              .ThenBy(s => s.Price ?? double.MaxValue)
              .ThenBy(s => s.ShoeId, StringComparer.Ordinal)
              .ToList();

    /// <summary>
    /// The price a shoe must drop to (everything else unchanged) to go #1, or to enter the chart.
    /// Null when no price, however low, gets it there. Rounded down to the pound.
    /// </summary>
    public static Target TargetPrice(Scored shoe, IReadOnlyList<Scored> ranked, PriceScale scale, int chartSize,
        double minCoverage = 0)
    {
        var others = ranked.Where(s => s.ShoeId != shoe.ShoeId).ToList();
        double? For(Scored? rival)
        {
            if (rival is null || shoe.PriceShare <= 0) return null;
            // Thin data ranks below full data whatever the price.
            if (shoe.LabCoverage < minCoverage && rival.LabCoverage >= minCoverage) return null;
            // Need Rest + share * ps > rival.Score; the extra 0.05 survives the score's rounding.
            double ps = (rival.Score + 0.05 - shoe.Rest) / shoe.PriceShare;
            if (ps > 100) return null;
            return Math.Floor(scale.PriceFor(Math.Max(ps, 0)));
        }
        var rank = ranked.ToList().FindIndex(s => s.ShoeId == shoe.ShoeId);
        double? no1 = rank == 0 ? null : For(others.FirstOrDefault());
        double? chart = rank < chartSize ? null : For(others.ElementAtOrDefault(chartSize - 1));
        return new(no1, chart);
    }

    private static (double?, double?) Durability(Shoe s, double? wearScore)
    {
        var d = s.Durability;
        var bits = new[] { d.Outsole, d.Toebox, d.HeelPadding, d.Foam }
            .Where(x => x is not null).Select(x => Math.Clamp(x!.Value / 5 * 100, 0, 100)).ToList();
        if (wearScore is { } w) bits.Add(w);
        return bits.Count == 0 ? (null, null) : (Math.Round(bits.Average() / 20, 1), bits.Average());
    }

    private static Func<Shoe, double?> MinMax(IReadOnlyList<Shoe> cohort, Func<Shoe, double?> get, bool higherIsBetter)
    {
        var vals = cohort.Select(get).Where(v => v is not null).Select(v => v!.Value).ToList();
        if (vals.Count == 0) return _ => null;
        double lo = vals.Min(), hi = vals.Max();
        return s => get(s) is not { } v ? null
            : hi == lo ? 100
            : Math.Clamp((higherIsBetter ? (v - lo) : (hi - v)) / (hi - lo) * 100, 0, 100);
    }
}
