using ShoeRank.Core;

namespace ShoeRank.Tests;

public class SnapshotTests
{
    private static readonly Dictionary<string, Shoe> Shoes = new[]
    {
        F.Shoe("speed-5"), F.Shoe("speed-6", successorOf: "speed-5"), F.Shoe("edge"), F.Shoe("a"), F.Shoe("b"), F.Shoe("c"), F.Shoe("d"),
    }.ToDictionary(s => s.Id);

    private static Snapshot Snap(string week, params (string Shoe, double? Price)[] order) =>
        new(week, new DateOnly(2027, 1, 1), new()
        {
            ["easy"] = order.Select((o, i) => new ChartRow(o.Shoe, i + 1, 90 - i * 5, o.Price)).ToList(),
        });

    private static Movement Move(Snapshot now, string shoe, params Snapshot[] history) =>
        Snapshots.Move("easy", now.Charts["easy"].Single(r => r.Shoe == shoe), history, Shoes, bigMove: 2);

    // Three weeks: W01 the first chart; W02 Edge drops in price and climbs, Speed 6 replaces Speed 5;
    // W03 Speed 5's old slot churns and "a" comes back after a week out.
    private static readonly Snapshot W1 = Snap("2027-W01", ("a", 150), ("b", 150), ("c", 150), ("speed-5", 150), ("edge", 200), ("d", 150));
    private static readonly Snapshot W2 = Snap("2027-W02", ("edge", 103), ("b", 150), ("c", 150), ("speed-6", 170), ("d", 150), ("a", 150));
    private static readonly Snapshot W3 = Snap("2027-W03", ("edge", 103), ("a", 150), ("speed-6", 170), ("b", 150), ("c", 150));

    [Fact]
    public void First_chart_is_all_new() =>
        Assert.Equal(MoveKind.New, Move(W1, "a").Kind);

    [Fact]
    public void A_price_drop_climb_says_so()
    {
        var m = Move(W2, "edge", W1);
        Assert.Equal(MoveKind.Up, m.Kind);
        Assert.Equal(4, m.Places);
        Assert.Equal("▲4", m.Label);
        Assert.Equal("Price £200 → £103", m.Reason);
    }

    [Fact]
    public void A_successor_entering_says_what_it_replaces()
    {
        var m = Move(W2, "speed-6", W1);
        Assert.Equal(MoveKind.New, m.Kind);
        Assert.Equal("Replaces the speed-5", m.Reason);
    }

    [Fact]
    public void Same_and_small_moves_carry_no_reason()
    {
        Assert.Equal(MoveKind.Same, Move(W2, "b", W1).Kind);
        var c = Move(W3, "c", W1, W2);
        Assert.Equal(MoveKind.Down, c.Kind);
        Assert.Equal(2, c.Places);
        Assert.Equal("Score 80 → 70", c.Reason);
        var b = Move(W3, "b", W1, W2);
        Assert.Equal((MoveKind.Down, 2), (b.Kind, b.Places));
    }

    [Fact]
    public void A_shoe_back_in_the_top_five_is_re_and_notes_where_it_was()
    {
        var m = Move(W3, "a", W1, W2);
        Assert.Equal(MoveKind.Re, m.Kind);
        Assert.Equal("RE", m.Label);
        Assert.Equal("Up from #6", m.Reason);
    }

    [Fact]
    public void Previous_snapshot_is_the_latest_whatever_the_order_given()
    {
        Assert.Equal(MoveKind.Same, Move(W3, "edge", W2, W1).Kind);
    }

    [Theory]
    [InlineData("2026-12-20", "2026-W51")]
    [InlineData("2026-12-21", "2026-W52")]
    [InlineData("2027-01-03", "2026-W53")]
    [InlineData("2027-01-04", "2027-W01")]
    public void Week_ids_are_iso(string date, string week) =>
        Assert.Equal(week, Snapshots.WeekId(DateOnly.Parse(date)));
}
