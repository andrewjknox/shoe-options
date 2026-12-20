using ShoeRank.Core;

namespace ShoeRank.Tests;

public class ScoringTests
{
    private readonly Config _c = F.Config;

    [Fact]
    public void Best_shoe_on_a_measure_scores_100_and_worst_0()
    {
        var shoes = new[] { F.Shoe("a", sa: 140), F.Shoe("b", sa: 130), F.Shoe("c", sa: 120) };
        var r = Scoring.Score(shoes, _c.Categories["easy"], _c, F.PricesAt(("a", 150), ("b", 150), ("c", 150)));
        double Sa(string id) => r.Single(x => x.ShoeId == id).Parts.Single(p => p.Key == "sa").Score!.Value;
        Assert.Equal(100, Sa("a"));
        Assert.Equal(50, Sa("b"));
        Assert.Equal(0, Sa("c"));
    }

    [Fact]
    public void Lighter_is_better()
    {
        var r = Scoring.Score([F.Shoe("light", g: 200), F.Shoe("heavy", g: 280)], _c.Categories["tempo"], _c,
            F.PricesAt(("light", 150), ("heavy", 150)));
        Assert.Equal("light", r[0].ShoeId);
    }

    [Fact]
    public void Missing_lab_parts_are_dropped_and_the_rest_reweighted()
    {
        var r = Scoring.Score([F.Shoe("full"), F.Shoe("gappy", er: null)], _c.Categories["tempo"], _c,
            F.PricesAt(("full", 150), ("gappy", 150)));
        var gappy = r.Single(x => x.ShoeId == "gappy");
        Assert.Equal(0, gappy.Parts.Single(p => p.Key == "energy").Share);
        Assert.Equal(1, gappy.Parts.Sum(p => p.Share), 6);
        Assert.True(gappy.Coverage < 1);
    }

    [Fact]
    public void Unknown_price_never_flatters_a_shoe()
    {
        var r = Scoring.Score([F.Shoe("priced"), F.Shoe("unpriced")], _c.Categories["easy"], _c,
            F.PricesAt(("priced", 160), ("unpriced", null)));
        Assert.Equal("priced", r[0].ShoeId);
        Assert.Equal(_c.MissingPriceScore, r[1].Parts.Single(p => p.Key == "price").Score);
    }

    [Theory]
    [InlineData(80, 100)]
    [InlineData(100, 100)]
    [InlineData(160, 50)]
    [InlineData(220, 0)]
    [InlineData(300, 0)]
    public void Training_price_scale_is_absolute_pounds(double gbp, double score) =>
        Assert.Equal(score, _c.PriceScales["training"].Score(gbp), 6);

    [Fact]
    public void Race_has_its_own_price_scale()
    {
        Assert.Equal(100, _c.PriceScales["race"].Score(120));
        Assert.Equal(0, _c.PriceScales["race"].Score(250));
    }

    [Fact]
    public void Ties_go_to_the_cheaper_shoe_then_by_id()
    {
        var r = Scoring.Rank([
            new("b", 50, 1, [], 150, "reading"),
            new("a", 50, 1, [], 150, "reading"),
            new("c", 50, 1, [], 120, "reading"),
            new("d", 60, 1, [], 200, "reading"),
        ]);
        Assert.Equal(["d", "c", "a", "b"], r.Select(x => x.ShoeId));
    }

    [Fact]
    public void Same_shoe_climbs_when_it_drops_in_price()
    {
        // The handover's example: the Hyperboost Edge sits low at its £200 RRP and climbs at £103.
        var cat = F.Catalogue;
        var easy = cat.Shoes.Where(s => s.Id is "saucony-triumph-24" or "adidas-hyperboost-edge" or "saucony-endorphin-azura").ToList();
        int Pos(double edge)
        {
            var r = Scoring.Score(easy, _c.Categories["easy"], _c, F.PricesAt(
                ("adidas-hyperboost-edge", edge), ("saucony-triumph-24", 120), ("saucony-endorphin-azura", 130)));
            return r.FindIndex(x => x.ShoeId == "adidas-hyperboost-edge") + 1;
        }
        Assert.True(Pos(200) > Pos(103));
        Assert.Equal(1, Pos(103));
    }

    [Fact]
    public void Target_price_is_the_price_that_takes_a_shoe_to_number_one()
    {
        var shoes = new[] { F.Shoe("leader", sa: 140), F.Shoe("chaser", sa: 138), F.Shoe("anchor", sa: 120) };
        var prices = F.PricesAt(("leader", 150), ("chaser", 200), ("anchor", 220));
        var cat = _c.Categories["easy"];
        var r = Scoring.Score(shoes, cat, _c, prices);
        var t = Scoring.TargetPrice(r.Single(x => x.ShoeId == "chaser"), r, _c.PriceScales["training"], 5);
        Assert.NotNull(t.ForNumberOne);

        var again = Scoring.Score(shoes, cat, _c, F.PricesAt(("leader", 150), ("chaser", t.ForNumberOne), ("anchor", 220)));
        Assert.Equal("chaser", again[0].ShoeId);
        var justAbove = Scoring.Score(shoes, cat, _c, F.PricesAt(("leader", 150), ("chaser", t.ForNumberOne + 2), ("anchor", 220)));
        Assert.Equal("leader", justAbove[0].ShoeId);
    }

    [Fact]
    public void Target_is_null_when_no_price_is_low_enough()
    {
        var shoes = new[] { F.Shoe("king", sa: 145, er: 80, g: 200, st: 90), F.Shoe("dud", sa: 121, er: 70, g: 290, st: 41) };
        var r = Scoring.Score(shoes, _c.Categories["tempo"], _c, F.PricesAt(("king", 100), ("dud", 220)));
        Assert.Null(Scoring.TargetPrice(r[1], r, _c.PriceScales["training"], 5).ForNumberOne);
    }
}
