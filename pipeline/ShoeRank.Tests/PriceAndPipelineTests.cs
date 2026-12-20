using ShoeRank.Core;

namespace ShoeRank.Tests;

public class PriceAndPipelineTests
{
    private static readonly Badges B = new(20, 90, 2);
    private static readonly DateOnly Today = new(2027, 3, 1);
    private static PriceReading R(string date, double gbp, string shop = "shop") => new("x", DateOnly.Parse(date), gbp, shop);

    [Fact]
    public void Current_price_is_cheapest_on_the_latest_day()
    {
        var s = Prices.Stats(F.Shoe("x"), [R("2027-02-01", 120), R("2027-02-20", 150, "p"), R("2027-02-20", 140, "q")], B, Today);
        Assert.Equal(140, s.Current);
        Assert.Equal("q", s.Retailer);
        Assert.Equal(120, s.Lowest);
    }

    [Fact]
    public void Buy_link_is_the_current_readings_url()
    {
        var s = Prices.Stats(F.Shoe("x"), [R("2027-02-20", 150) with { Url = "https://a" }, R("2027-02-20", 140, "q") with { Url = "https://q" }], B, Today);
        Assert.Equal("https://q", s.Url);
        Assert.Null(Prices.Stats(F.Shoe("x"), [R("2027-02-20", 150)], B, Today).Url);
    }

    [Fact]
    public void Good_deal_is_20_percent_under_the_90_day_median()
    {
        var hist = new[] { R("2027-01-10", 180), R("2027-01-20", 180), R("2027-02-01", 180) };
        Assert.True(Prices.Stats(F.Shoe("x"), [.. hist, R("2027-02-25", 144)], B, Today).GoodDeal);
        Assert.False(Prices.Stats(F.Shoe("x"), [.. hist, R("2027-02-25", 150)], B, Today).GoodDeal);
    }

    [Fact]
    public void Readings_older_than_90_days_leave_the_median()
    {
        var s = Prices.Stats(F.Shoe("x"), [R("2026-10-01", 300), R("2026-10-02", 300), R("2027-02-25", 150)], B, Today);
        Assert.Equal(150, s.Median);
    }

    [Fact]
    public void Lowest_seen_needs_some_history()
    {
        Assert.False(Prices.Stats(F.Shoe("x"), [R("2027-02-25", 99)], B, Today).LowestSeen);
        Assert.True(Prices.Stats(F.Shoe("x"), [R("2027-02-01", 120), R("2027-02-25", 99)], B, Today).LowestSeen);
        // Two shops on the same day are not history.
        Assert.False(Prices.Stats(F.Shoe("x"), [R("2027-02-25", 120, "a"), R("2027-02-25", 99, "b")], B, Today).LowestSeen);
        Assert.False(Prices.Stats(F.Shoe("x"), [R("2027-02-01", 90), R("2027-02-25", 99)], B, Today).LowestSeen);
    }

    [Fact]
    public void Without_readings_a_uk_rrp_stands_in_and_is_flagged()
    {
        var s = Prices.Stats(F.Shoe("x", rrp: 170), [], B, Today);
        Assert.Equal((170.0, "rrp"), (s.Current!.Value, s.CurrentSource));
        Assert.Null(Prices.Stats(F.Shoe("x"), [], B, Today).Current);
    }

    [Fact]
    public void Pipeline_never_charts_an_excluded_shoe_and_rerun_replaces_this_week()
    {
        var cat = F.Catalogue;
        var cfg = F.Config;
        // Make an excluded shoe look irresistible: £1 with perfect fit hints.
        var prices = new PriceBook([new("nike-alphafly-4", new DateOnly(2026, 12, 20), 1, "test")]);
        var (snap, site) = Pipeline.Run(cat, cfg, prices, [], new DateOnly(2026, 12, 20));
        Assert.DoesNotContain(snap.Charts.Values.SelectMany(c => c), r => r.Shoe == "nike-alphafly-4");
        Assert.True(site.Shoes["nike-alphafly-4"].Excluded);

        var (again, site2) = Pipeline.Run(cat, cfg, prices, [snap], new DateOnly(2026, 12, 20));
        Assert.Null(site2.PreviousWeek);
        Assert.All(site2.Categories.SelectMany(c => c.Ranking.Take(cfg.ChartSize)), e => Assert.Equal("NEW", e.Move));
    }
}
