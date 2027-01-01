using ShoeRank.Core;

namespace ShoeRank.Tests;

public class RuleTests
{
    private readonly Config _c = F.Config;

    private Eligibility Eval(Shoe s) => RuleEngine.Evaluate(s, _c);

    [Theory]
    [InlineData("PEBA", false)]
    [InlineData("TPEE", false)]
    [InlineData("ATPU", false)]
    [InlineData("EVA", true)]
    [InlineData("TPU", true)]
    [InlineData("ETPU", true)]
    public void Main_foam_must_be_peba_tpee_or_atpu(string chem, bool excluded) =>
        Assert.Equal(excluded, Eval(F.Shoe("x", chem: chem)).Excluded);

    [Fact]
    public void An_eva_layer_under_good_foam_is_out()
    {
        var s = F.Shoe("superblast", chem: "ATPU") with
        { Foam = [new("A-TPU top", "ATPU", "main"), new("FF Blast+", "EVA", "layer")] };
        var e = Eval(s);
        Assert.True(e.Excluded);
        Assert.Contains(e.Failures, f => f.Rule == RuleEngine.Layers);
    }

    [Fact]
    public void A_layer_of_unknown_chemistry_is_unchecked_not_a_pass()
    {
        var s = F.Shoe("cascadia", chem: "PEBA") with
        { Foam = [new("DNA Gold", "PEBA", "main"), new("Second foam", "Unknown", "layer")] };
        var e = Eval(s);
        Assert.False(e.Excluded);
        Assert.Equal(CheckStatus.Unverified, e.Checks.First(c => c.Rule == RuleEngine.Layers).Status);
        // A known EVA layer still fails, whatever else is unknown.
        var both = s with { Foam = [.. s.Foam, new("Blast", "EVA", "layer")] };
        Assert.Contains(Eval(both).Failures, f => f.Rule == RuleEngine.Layers);
    }

    [Fact]
    public void An_eva_frame_around_good_foam_is_allowed()
    {
        var s = F.Shoe("hurricane", chem: "ATPU") with
        { Foam = [new("core", "ATPU", "main"), new("PWRRUN frame", "EVA", "frame")] };
        Assert.False(Eval(s).Excluded);
    }

    [Fact]
    public void An_etpu_frame_is_not_allowed() =>
        Assert.True(Eval(F.Shoe("x") with { Foam = [new("m", "PEBA", "main"), new("Boost", "ETPU", "frame")] }).Excluded);

    [Theory]
    [InlineData(117, true)]
    [InlineData(119.9, true)]
    [InlineData(120, false)]
    public void Forefoot_sa_floor_is_120(double sa, bool excluded) =>
        Assert.Equal(excluded, Eval(F.Shoe("x", sa: sa)).Excluded);

    [Fact]
    public void Very_unstable_is_out_everywhere() => Assert.True(Eval(F.Shoe("x", st: 20)).Excluded);

    [Fact]
    public void Stability_under_40_is_a_race_warning_and_a_training_fail()
    {
        var s = F.Shoe("x", st: 35);
        var e = Eval(s);
        Assert.False(e.Excluded);
        Assert.Contains(e.Checks, c => c.Status == CheckStatus.Warn);
        Assert.True(RuleEngine.Fits(s, "race", _c.Categories["race"], _c).Fits);
        Assert.False(RuleEngine.Fits(s, "easy", _c.Categories["easy"], _c).Fits);
        Assert.False(RuleEngine.Fits(s, "long", _c.Categories["long"], _c).Fits);
    }

    [Fact]
    public void Missing_data_is_unverified_not_excluded()
    {
        var e = Eval(F.Shoe("x", sa: null, st: null));
        Assert.False(e.Excluded);
        Assert.Equal(2, e.Checks.Count(c => c.Status == CheckStatus.Unverified));
    }

    [Fact]
    public void Manual_and_superseded_exclusions_stick_even_with_perfect_data()
    {
        Assert.True(Eval(F.Shoe("x") with { Exclusion = new("unstable", "Rated very unstable") }).Excluded);
        Assert.True(Eval(F.Shoe("x") with { SupersededBy = "y" }).Excluded);
    }

    [Fact]
    public void Sub_score_decides_category_fit_and_hints_are_the_fallback()
    {
        var cat = _c.Categories["tempo"];
        Assert.False(RuleEngine.Fits(F.Shoe("x") with { Lab = new Lab { Tempo = 84 } }, "tempo", cat, _c).Fits);
        Assert.True(RuleEngine.Fits(F.Shoe("x") with { Lab = new Lab { Tempo = 85 } }, "tempo", cat, _c).Fits);
        Assert.False(RuleEngine.Fits(F.Shoe("x", cats: ["easy"]), "tempo", cat, _c).Fits);
    }

    [Fact]
    public void Each_category_can_set_its_own_fit_threshold()
    {
        var race = _c.Categories["race"] with { MinFit = 85 };
        Assert.False(RuleEngine.Fits(F.Shoe("x") with { Lab = new Lab { Race = 84 } }, "race", race, _c).Fits);
        Assert.True(RuleEngine.Fits(F.Shoe("x") with { Lab = new Lab { Race = 85 } }, "race", race, _c).Fits);
    }

    // The handover's excluded table must stay excluded, and its candidates must stay in.
    [Theory]
    [InlineData("asics-superblast-3")]
    [InlineData("asics-novablast-6")]
    [InlineData("asics-gel-nimbus-28")]
    [InlineData("hoka-bondi-9")]
    [InlineData("saucony-triumph-23")]
    [InlineData("saucony-endorphin-speed-5")]
    [InlineData("saucony-endorphin-elite-2")]
    [InlineData("nike-alphafly-4")]
    [InlineData("asics-metaspeed-sky-tokyo")]
    [InlineData("asics-metaspeed-ray")]
    [InlineData("nike-vaporfly-4")]
    [InlineData("puma-deviate-nitro-elite-4")]
    [InlineData("saucony-endorphin-elite-3")]   // stability 33, "a very unstable ride" (lab data, Dec 2026)
    [InlineData("adidas-adizero-adios-pro-4")]  // forefoot SA 117
    public void Seed_exclusions_hold(string id) =>
        Assert.True(Eval(F.Catalogue.Shoes.Single(s => s.Id == id)).Excluded);

    [Fact]
    public void Seed_candidates_are_eligible()
    {
        var excluded = new[] { "asics-superblast-3", "asics-novablast-6", "asics-gel-nimbus-28", "hoka-bondi-9",
            "saucony-triumph-23", "saucony-endorphin-speed-5", "saucony-endorphin-elite-2", "nike-alphafly-4",
            "asics-metaspeed-sky-tokyo", "asics-metaspeed-ray", "nike-vaporfly-4", "puma-deviate-nitro-elite-4",
            "saucony-endorphin-elite-3", "adidas-adizero-adios-pro-4" };
        var candidates = F.Catalogue.Shoes.Where(s => s.Discipline == "road" && !excluded.Contains(s.Id)).ToList();
        Assert.Equal(10, candidates.Count);
        Assert.All(candidates, s => Assert.False(Eval(s).Excluded, s.Id));
    }
}
