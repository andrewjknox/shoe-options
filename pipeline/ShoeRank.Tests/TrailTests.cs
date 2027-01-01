using ShoeRank.Core;

namespace ShoeRank.Tests;

/// <summary>Trail lanes: their own discipline, per-lane rules (only Daily and Ultra keep the foam and cushioning rules), trail scoring parts.</summary>
public class TrailTests
{
    private readonly Config _c = F.Config;
    private CategoryConfig Lane(string key) => _c.Categories[key];

    private static Shoe Trail(string id, string chem = "PEBA", double? sa = 115, string[]? cats = null,
        double? lugs = 3.5, double? grip = 0.8, double? ffStack = 28, double? technical = null) => new()
    {
        Id = id, Brand = "Test", Model = id, Discipline = "trail",
        CategoryHints = (cats ?? ["ultra", "trail-daily"]).ToList(),
        Foam = [new Foam("Foam", chem, "main")],
        Lab = new Lab
        {
            ForefootSa = sa, ForefootEnergyReturnPct = 65, WeightG = 280, ForefootStackMm = ffStack,
            LugDepthMm = lugs, ForefootTraction = grip, TorsionalRigidityNm = 17, Technical = technical,
        },
    };

    [Fact]
    public void Config_has_the_four_trail_lanes()
    {
        foreach (var k in new[] { "trail-daily", "ultra", "mountain-ultra", "mountain", "fell" })
            Assert.Equal("trail", Lane(k).Discipline);
        foreach (var k in new[] { "easy", "tempo", "race", "long" })
            Assert.Equal("road", Lane(k).Discipline);
        Assert.False(Lane("fell").FoamRules);
    }

    [Fact]
    public void A_trail_shoe_never_fits_a_road_lane_and_vice_versa()
    {
        var t = Trail("t", cats: ["ultra", "easy"]);
        Assert.False(RuleEngine.Fits(t, "easy", Lane("easy"), _c).Fits);
        var r = F.Shoe("r", cats: ["easy", "ultra"]);
        Assert.False(RuleEngine.Fits(r, "ultra", Lane("ultra"), _c).Fits);
    }

    [Fact]
    public void Only_daily_and_ultra_keep_the_foam_and_cushioning_rules_on_the_trail()
    {
        var eva = Trail("genesis", chem: "EVA", sa: 87);
        foreach (var k in new[] { "trail-daily", "ultra" })
            Assert.True(RuleEngine.Evaluate(eva, _c, Lane(k)).Excluded, k);
        foreach (var k in new[] { "mountain-ultra", "mountain", "fell" })
            Assert.False(RuleEngine.Evaluate(eva, _c, Lane(k)).Excluded, k);
    }

    [Fact]
    public void Ultra_keeps_every_foam_rule_and_the_daily_floor()
    {
        // A superfoam over an EVA layer, or with a soft forefoot, is out of Ultra now, as in Daily.
        var xodus = Trail("xodus", sa: 110) with { Foam = [new("PWRRUN PB", "PEBA", "main"), new("PWRRUN", "EVA", "layer")] };
        Assert.Contains(RuleEngine.Evaluate(xodus, _c, Lane("ultra")).Failures, f => f.Rule == RuleEngine.Layers);
        Assert.Contains(RuleEngine.Evaluate(Trail("soft", sa: 95), _c, Lane("ultra")).Failures, f => f.Rule == RuleEngine.ForefootSa);
        Assert.False(RuleEngine.Evaluate(Trail("tecton", sa: 116), _c, Lane("ultra")).Excluded);
    }

    [Fact]
    public void RequireSuperfoam_keeps_rule_1_and_nothing_more()
    {
        // No lane uses it today (Ultra did until 1 Jan 2027); a foam-waived lane with it set.
        var lane = Lane("mountain") with { RequireSuperfoam = true };
        Assert.Contains(RuleEngine.Evaluate(Trail("speedgoat", chem: "EVA", sa: 87), _c, lane).Failures, f => f.Rule == RuleEngine.Foam);
        var xodus = Trail("xodus", sa: 90) with { Foam = [new("PWRRUN PB", "PEBA", "main"), new("PWRRUN", "EVA", "layer")] };
        var r = RuleEngine.Evaluate(xodus, _c, lane);
        Assert.False(r.Excluded);
        Assert.DoesNotContain(r.Checks, c => c.Rule == RuleEngine.Layers || c.Rule == RuleEngine.ForefootSa);
        Assert.Equal(CheckStatus.Unverified, RuleEngine.Evaluate(Trail("zoomx", chem: "Unknown"), _c, lane).Checks.First(c => c.Rule == RuleEngine.Foam).Status);
    }

    [Fact]
    public void An_eva_layer_still_counts_outside_fell()
    {
        var s = Trail("metafuji") with { Foam = [new("FF Leap", "ATPU", "layer"), new("FF Leap", "ATPU", "main"), new("FF Blast+", "EVA", "layer")] };
        Assert.Contains(RuleEngine.Evaluate(s, _c, Lane("trail-daily")).Failures, f => f.Rule == RuleEngine.Layers);
        Assert.False(RuleEngine.Evaluate(s, _c, Lane("fell")).Excluded);
    }

    [Fact]
    public void Trail_lanes_set_their_own_forefoot_sa_floor()
    {
        var s = Trail("tecton", sa: 116);
        Assert.False(RuleEngine.Evaluate(s, _c, Lane("trail-daily")).Excluded); // daily trail floor 110
        Assert.True(RuleEngine.Evaluate(s, _c).Excluded);                       // global (road) floor 120
        Assert.True(RuleEngine.Evaluate(Trail("soft", sa: 95), _c, Lane("trail-daily")).Excluded);
        Assert.True(RuleEngine.Evaluate(Trail("soft", sa: 95), _c, Lane("ultra")).Excluded);        // ultra shares it
        foreach (var k in new[] { "mountain-ultra", "mountain", "fell" })                          // no floor at all
            Assert.DoesNotContain(RuleEngine.Evaluate(Trail("bare", sa: null, chem: "EVA"), _c, Lane(k)).Checks,
                c => c.Rule == RuleEngine.ForefootSa);
    }

    [Fact]
    public void No_carbon_plates_on_the_trail_but_the_road_is_untouched()
    {
        var tecton = Trail("tecton") with { Plate = "carbon" };
        foreach (var k in new[] { "trail-daily", "ultra", "mountain-ultra", "mountain", "fell" })
            Assert.Contains(RuleEngine.Evaluate(tecton, _c, Lane(k)).Failures, f => f.Rule == RuleEngine.Plate);
        Assert.False(RuleEngine.Evaluate(Trail("cascadia") with { Plate = "pebax" }, _c, Lane("trail-daily")).Excluded);
        Assert.Contains(RuleEngine.Evaluate(Trail("unknown"), _c, Lane("ultra")).Checks,
            c => c.Rule == RuleEngine.Plate && c.Status == CheckStatus.Unverified);
        var adios = F.Shoe("adios") with { Plate = "carbon" };
        Assert.DoesNotContain(RuleEngine.Evaluate(adios, _c, Lane("race")).Checks, c => c.Rule == RuleEngine.Plate);
    }

    [Fact]
    public void Trail_shoes_have_no_stability_rule_so_nothing_is_left_unverified()
    {
        var e = RuleEngine.Evaluate(Trail("t") with { Plate = "none" }, _c, Lane("trail-daily"));
        Assert.DoesNotContain(e.Checks, c => c.Rule == RuleEngine.Stability);
        Assert.DoesNotContain(e.Checks, c => c.Status == CheckStatus.Unverified);
    }

    [Fact]
    public void Mountain_fit_comes_from_the_runrepeat_technical_score()
    {
        Assert.True(RuleEngine.Fits(Trail("prodigio", technical: 90), "mountain", Lane("mountain"), _c).Fits);
        Assert.False(RuleEngine.Fits(Trail("zegama", technical: 64), "mountain", Lane("mountain"), _c).Fits);
    }

    [Fact]
    public void Mountain_scores_the_technical_rating_itself()
    {
        var a = Trail("a", technical: 90) with { Lab = Trail("a").Lab with { Technical = 90 } };
        var b = Trail("b", technical: 76) with { Lab = Trail("b").Lab with { Technical = 76 } };
        var ranked = Scoring.Score([b, a], Lane("mountain"), _c, F.PricesAt(("a", 150), ("b", 150)));
        Assert.Equal("a", ranked[0].ShoeId);
        var t = ranked[0].Parts.Single(p => p.Key == "terrain");
        Assert.Equal(90, t.Raw);
        Assert.Equal(100, t.Score);
    }

    [Fact]
    public void Trail_lanes_scale_against_the_whole_discipline_so_a_small_lanes_last_shoe_isnt_zero()
    {
        Assert.True(Lane("mountain").ScaleAcrossDiscipline);
        var a = Trail("a", grip: 0.9); var b = Trail("b", grip: 0.7); var worst = Trail("worst", grip: 0.5);
        var lane = Scoring.Score([a, b], Lane("mountain"), _c, F.PricesAt(("a", 150), ("b", 150)), [a, b, worst]);
        Assert.Equal(50, lane.Single(x => x.ShoeId == "b").Parts.Single(p => p.Key == "traction").Score!.Value, 6);
        var alone = Scoring.Score([a, b], Lane("mountain"), _c, F.PricesAt(("a", 150), ("b", 150)));
        Assert.Equal(0, alone.Single(x => x.ShoeId == "b").Parts.Single(p => p.Key == "traction").Score);
    }

    [Fact]
    public void Thin_data_ranks_below_full_data_on_the_trail_however_well_it_scores()
    {
        Assert.Equal(0.8, Lane("mountain").MinCoverage);
        var full = Trail("full", technical: 72);
        var thin = Trail("thin", technical: 90, grip: null) with { Lab = Trail("thin", technical: 90).Lab with
            { ForefootTraction = null, TorsionalRigidityNm = null, WeightG = null } };
        var ranked = Scoring.Score([thin, full], Lane("mountain"), _c, F.PricesAt(("full", 200), ("thin", 100)));
        Assert.True(ranked.Single(x => x.ShoeId == "thin").LabCoverage < 0.8);
        Assert.True(ranked.Single(x => x.ShoeId == "thin").Score > ranked.Single(x => x.ShoeId == "full").Score);
        Assert.Equal("full", ranked[0].ShoeId);
        // No price gets a thin-data shoe past a full-data one.
        Assert.Null(Scoring.TargetPrice(ranked[1], ranked, _c.PriceScales["training"], 5, 0.8).ForNumberOne);
    }

    [Fact]
    public void Fell_scores_deep_lugs_and_a_low_stack()
    {
        var deep = Trail("deep", chem: "EVA", cats: ["fell"], lugs: 5.8, ffStack: 22);
        var shallow = Trail("shallow", chem: "EVA", cats: ["fell"], lugs: 3.0, ffStack: 31);
        var ranked = Scoring.Score([shallow, deep], Lane("fell"), _c, F.PricesAt(("deep", 120), ("shallow", 120)));
        Assert.Equal("deep", ranked[0].ShoeId);
        var lugPart = ranked[0].Parts.Single(p => p.Key == "lugs");
        Assert.Equal(5.8, lugPart.Raw);
        Assert.Equal(100, lugPart.Score);
        Assert.Equal(100, ranked[0].Parts.Single(p => p.Key == "lowStack").Score);
    }

    [Fact]
    public void Pipeline_keeps_an_eva_shoe_out_of_daily_but_charts_it_where_the_rules_are_waived()
    {
        var cat = new Catalogue("2026-12-21",
        [
            Trail("speedcross", chem: "EVA", sa: 80, cats: ["fell", "trail-daily"]),
            Trail("tecton", sa: 116, cats: ["ultra", "trail-daily"]),
            Trail("eva-daily", chem: "EVA", sa: 116, cats: ["trail-daily"]),
            F.Shoe("road-shoe"),
        ]);
        var (snap, site) = Pipeline.Run(cat, _c, new PriceBook([]), [], new DateOnly(2026, 12, 21));

        Assert.Contains(snap.Charts["fell"], r => r.Shoe == "speedcross");
        Assert.DoesNotContain(snap.Charts["trail-daily"], r => r.Shoe == "speedcross");
        Assert.Contains(snap.Charts["ultra"], r => r.Shoe == "tecton");
        Assert.DoesNotContain(snap.Charts["easy"], r => r.Shoe == "tecton");
        Assert.DoesNotContain(snap.Charts["ultra"], r => r.Shoe == "road-shoe");

        Assert.False(site.Shoes["speedcross"].Excluded);
        Assert.Contains("trail-daily", site.Shoes["speedcross"].NotIn.Keys);
        Assert.True(site.Shoes["eva-daily"].Excluded);  // its only lane keeps the foam rules
        Assert.Equal(new[] { "trail-daily", "ultra", "mountain-ultra", "mountain", "fell" }, site.Shoes["tecton"].RankHistory.Keys.ToArray());
        Assert.Equal("trail", site.Categories.Single(c => c.Key == "fell").Discipline);
    }
}
