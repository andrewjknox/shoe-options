namespace ShoeRank.Core;

public enum CheckStatus { Pass, Fail, Warn, Unverified }

public sealed record Check(string Rule, CheckStatus Status, string Detail);

public sealed record Eligibility(string ShoeId, List<Check> Checks)
{
    public bool Excluded => Checks.Any(c => c.Status == CheckStatus.Fail);
    public IEnumerable<Check> Failures => Checks.Where(c => c.Status == CheckStatus.Fail);
}

/// <summary>
/// The hard rules. A failure here is final: price and lab data change the order,
/// they never let an excluded shoe in.
/// </summary>
public static class RuleEngine
{
    public const string Foam = "foam";
    public const string Layers = "layers";
    public const string Stability = "stability";
    public const string ForefootSa = "forefoot-sa";
    public const string Superseded = "superseded";
    public const string Manual = "manual";
    public const string Plate = "plate";

    /// <summary>
    /// The hard rules for one shoe. With a lane, that lane's exceptions apply: waived foam rules,
    /// its own forefoot SA floor. Without one, the global rules.
    /// </summary>
    public static Eligibility Evaluate(Shoe shoe, Config config, CategoryConfig? lane = null)
    {
        var r = config.Rules;
        var checks = new List<Check>();
        var foamRules = lane?.FoamRules ?? true;
        var mainRule = foamRules || (lane?.RequireSuperfoam ?? false);
        var minSa = lane?.MinForefootSa ?? r.MinForefootSa;

        if (shoe.Exclusion is { } ex)
            checks.Add(new(ex.Rule == "unstable" ? Stability : Manual, CheckStatus.Fail, ex.Reason));

        if (shoe.SupersededBy is { } next)
            checks.Add(new(Superseded, CheckStatus.Fail, "Replaced by a newer version"));

        // Rule 1: the foam under the foot is PEBA, TPEE or A-TPU.
        var main = shoe.Foam.Where(f => f.Role == "main").ToList();
        if (!mainRule)
            checks.Add(new(Foam, CheckStatus.Pass, $"Foam rules don't apply in {lane!.Label}"));
        else if (main.Count == 0)
            checks.Add(new(Foam, CheckStatus.Unverified, "Main foam not recorded"));
        else if (main.FirstOrDefault(f => !Is(f, r.AllowedMainFoams) && f.Chemistry != "Unknown") is { } bad)
            checks.Add(new(Foam, CheckStatus.Fail, bad.Name.Contains(Chem(bad), StringComparison.OrdinalIgnoreCase)
                ? $"{bad.Name} under the foot" : $"{bad.Name} ({Chem(bad)}) under the foot"));
        else if (main.Any(f => f.Chemistry == "Unknown"))
            checks.Add(new(Foam, CheckStatus.Unverified, "Main foam chemistry not confirmed"));
        else
            checks.Add(new(Foam, CheckStatus.Pass, string.Join(" + ", main.Select(f =>
                f.Name.Contains(Chem(f), StringComparison.OrdinalIgnoreCase) ? f.Name : $"{f.Name} ({Chem(f)})"))));

        // Rules 2 and 3: no EVA / TPU / eTPU layer anywhere; an EVA frame is allowed.
        if (foamRules && shoe.Foam.Count > 0)
        {
            var banned = shoe.Foam.FirstOrDefault(f => f.Role != "main" && Is(f, r.BannedLayerFoams)
                                                        && !(f.Role == "frame" && Is(f, r.AllowedFrameFoams)));
            var frame = shoe.Foam.FirstOrDefault(f => f.Role == "frame");
            // A layer or frame of unknown chemistry could be EVA: never a pass, but it doesn't exclude either.
            var unknown = shoe.Foam.FirstOrDefault(f => f.Role != "main" && f.Chemistry == "Unknown");
            if (banned is not null)
                checks.Add(new(Layers, CheckStatus.Fail, $"{Chem(banned)} {banned.Role}: {banned.Name}"));
            else if (unknown is not null)
                checks.Add(new(Layers, CheckStatus.Unverified, $"{unknown.Name}: chemistry not confirmed"));
            else if (frame is not null)
                checks.Add(new(Layers, CheckStatus.Pass, $"{Chem(frame)} frame only ({frame.Name}), allowed"));
            else
                checks.Add(new(Layers, CheckStatus.Pass, "No EVA or TPU layers"));
        }

        // Rule 4 (whole-shoe part): very unstable is out everywhere. The 40 line is per category.
        // RunRepeat gives trail shoes no stability score, so the rule only applies on the road.
        if (shoe.Discipline == "trail") { }
        else if (shoe.Lab.Stability is not { } st)
            checks.Add(new(Stability, CheckStatus.Unverified, "Stability score not recorded"));
        else if (st < r.VeryUnstableBelow)
            checks.Add(new(Stability, CheckStatus.Fail, $"Stability {st:0}: rated very unstable"));
        else if (st < r.UnstableBelow)
            checks.Add(new(Stability, CheckStatus.Warn, $"Stability {st:0}: race only, not for training"));
        else
            checks.Add(new(Stability, CheckStatus.Pass, $"Stability {st:0}"));

        // Rule 5: enough forefoot cushioning for the runner's weight (a lane can set its own floor, or none).
        if (minSa <= 0) { }
        else if (shoe.Lab.ForefootSa is not { } sa)
            checks.Add(new(ForefootSa, CheckStatus.Unverified, "Forefoot SA not recorded"));
        else if (sa < minSa)
            checks.Add(new(ForefootSa, CheckStatus.Fail, $"Forefoot SA {sa:0}, under the {minSa:0} floor for {config.Runner.WeightKg:0} kg"));
        else
            checks.Add(new(ForefootSa, CheckStatus.Pass, $"Forefoot SA {sa:0}"));

        // Rule 6 (lanes that ban it): no carbon plate. An unstated plate stays in, flagged.
        if (lane is { AllowCarbonPlate: false })
            checks.Add(shoe.Plate switch
            {
                null => new(Plate, CheckStatus.Unverified, "Plate not recorded"),
                "carbon" => new(Plate, CheckStatus.Fail, $"Carbon plate: not allowed in {lane.Label}"),
                "none" => new(Plate, CheckStatus.Pass, "No plate"),
                "other" => new(Plate, CheckStatus.Pass, "A plate, but not carbon"),
                "tpu" => new(Plate, CheckStatus.Pass, "TPU plate, not carbon"),
                var p => new(Plate, CheckStatus.Pass, $"{char.ToUpper(p[0])}{p[1..]} plate, not carbon"),
            });

        return new(shoe.Id, checks);
    }

    /// <summary>
    /// Whether an eligible shoe belongs in a category. RunRepeat's matching sub-score
    /// decides when we have it; otherwise the catalogue's category hints stand in.
    /// </summary>
    /// <summary>RunRepeat's sub-score for the kind of running a lane is about (daily, tempo, race, gravel, versatile, technical).</summary>
    public static double? FitScore(Shoe shoe, CategoryConfig cat) => cat.Fit switch
    {
        "daily" => shoe.Lab.Daily,
        "tempo" => shoe.Lab.Tempo,
        "race" => shoe.Lab.Race,
        "gravel" => shoe.Lab.Gravel,
        "versatile" => shoe.Lab.Versatile,
        "technical" => shoe.Lab.Technical,
        _ => null,
    };

    public static (bool Fits, string Source) Fits(Shoe shoe, string category, CategoryConfig cat, Config config)
    {
        var st = shoe.Lab.Stability;
        if (shoe.Discipline != cat.Discipline)
            return (false, $"a {shoe.Discipline} shoe");
        if (category != "race" && !cat.AllowUnstable && st is { } s && s < config.Rules.UnstableBelow)
            return (false, $"stability {s:0} is under {config.Rules.UnstableBelow:0} for training");

        if (FitScore(shoe, cat) is { } v)
        {
            var min = cat.MinFit ?? config.Rules.MinCategoryFit;
            return (v >= min, v >= min ? $"RunRepeat {cat.Fit} {v:0}" : $"RunRepeat {cat.Fit} score {v:0}, under {min:0}");
        }
        // A "hint" lane has no matching RunRepeat score: the catalogue's tags decide.
        if (cat.Fit == "hint")
            return shoe.CategoryHints.Contains(category) ? (true, "catalogue tag") : (false, $"not tagged {cat.Label}");
        return shoe.CategoryHints.Contains(category)
            ? (true, "catalogue hint (no RunRepeat sub-score yet)")
            : (false, $"not tagged {category} (no RunRepeat {cat.Fit} score yet)");
    }

    private static bool Is(Foam f, List<string> set) => set.Contains(f.Chemistry, StringComparer.OrdinalIgnoreCase);
    private static string Chem(Foam f) => f.Chemistry switch { "ATPU" => "A-TPU", "ETPU" => "eTPU", var c => c };
}
