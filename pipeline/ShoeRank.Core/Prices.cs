namespace ShoeRank.Core;

public sealed record PriceStats(
    double? Current, string CurrentSource, DateOnly? CurrentDate, string? Retailer,
    double? Lowest, double? Median, int Readings, bool GoodDeal, bool LowestSeen, double? OffRrpPct, string? Url = null);

public static class Prices
{
    /// <summary>
    /// What the runner would pay now: the cheapest reading on the latest date checked.
    /// With no readings, a UK RRP stands in (flagged), else the price is unknown.
    /// </summary>
    public static PriceStats Stats(Shoe shoe, IEnumerable<PriceReading> all, Badges badges, DateOnly today)
    {
        var mine = all.Where(r => r.Shoe == shoe.Id && r.Date <= today).OrderBy(r => r.Date).ToList();
        if (mine.Count == 0)
            return new(shoe.RrpGbp, shoe.RrpGbp is null ? "unknown" : "rrp", null, null,
                       null, null, 0, false, false, shoe.RrpGbp is null ? null : 0);

        var lastDate = mine[^1].Date;
        var current = mine.Where(r => r.Date == lastDate).MinBy(r => r.Gbp)!;
        var window = mine.Where(r => r.Date > today.AddDays(-badges.MedianWindowDays)).Select(r => r.Gbp).ToList();
        var median = Median(window);
        var lowest = mine.Min(r => r.Gbp);

        var goodDeal = median is { } m && current.Gbp <= m * (1 - badges.GoodDealBelowMedianPct / 100);
        // An all-time low needs history: readings on enough different days, and today at or under every earlier day.
        var earlier = mine.Where(r => r.Date < lastDate).ToList();
        var days = mine.Select(r => r.Date).Distinct().Count();
        var lowestSeen = days >= badges.LowestSeenMinReadings && earlier.Count > 0 && current.Gbp <= earlier.Min(r => r.Gbp);
        double? offRrp = shoe.RrpGbp is { } rrp && rrp > 0 ? Math.Round((rrp - current.Gbp) / rrp * 100) : null;

        // Cheapest on the latest day wins; a tie goes to a reading with a link, so there's somewhere to buy.
        current = mine.Where(r => r.Date == lastDate && r.Gbp == current.Gbp).OrderBy(r => r.Url is null).First();
        return new(current.Gbp, "reading", current.Date, current.Retailer, lowest, median, mine.Count, goodDeal, lowestSeen, offRrp, current.Url);
    }

    public static double? Median(IReadOnlyList<double> xs)
    {
        if (xs.Count == 0) return null;
        var s = xs.Order().ToArray();
        return s.Length % 2 == 1 ? s[s.Length / 2] : (s[s.Length / 2 - 1] + s[s.Length / 2]) / 2;
    }
}
