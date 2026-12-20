using System.Globalization;

namespace ShoeRank.Core;

public sealed record ChartRow(string Shoe, int Pos, double Score, double? Price);

public sealed record Snapshot(string Week, DateOnly Date, Dictionary<string, List<ChartRow>> Charts);

public enum MoveKind { Up, Down, Same, New, Re }

public sealed record Movement(MoveKind Kind, int Places, int? PreviousPos, string? Reason)
{
    public string Label => Kind switch
    {
        MoveKind.Up => $"▲{Places}",
        MoveKind.Down => $"▼{Places}",
        MoveKind.Same => "=",
        MoveKind.New => "NEW",
        _ => "RE",
    };
}

public static class Snapshots
{
    public static string WeekId(DateOnly d)
    {
        var dt = d.ToDateTime(TimeOnly.MinValue);
        return $"{ISOWeek.GetYear(dt)}-W{ISOWeek.GetWeekOfYear(dt):00}";
    }

    /// <summary>
    /// Movement of a shoe in one category against the previous snapshot.
    /// history is every earlier snapshot (any order); the latest one is "previous".
    /// </summary>
    public static Movement Move(
        string category, ChartRow now, IReadOnlyList<Snapshot> history,
        IReadOnlyDictionary<string, Shoe> shoes, int bigMove, int chartSize = 5)
    {
        var ordered = history.OrderBy(h => h.Week, StringComparer.Ordinal).ToList();
        var prev = ordered.LastOrDefault();
        if (prev is null)
            return new(MoveKind.New, 0, null, "First chart");

        var prevAll = prev.Charts.GetValueOrDefault(category) ?? [];
        var prevChart = prevAll.Where(r => r.Pos <= chartSize).ToList();
        var before = prevChart.FirstOrDefault(r => r.Shoe == now.Shoe);
        if (before is null)
        {
            bool charted = ordered.Any(h => h.Charts.GetValueOrDefault(category)?.Any(r => r.Shoe == now.Shoe && r.Pos <= chartSize) == true);
            string? reason = null;
            if (shoes.TryGetValue(now.Shoe, out var shoe) && shoe.SuccessorOf is { } old
                && prevChart.Any(r => r.Shoe == old))
                reason = $"Replaces the {(shoes.TryGetValue(old, out var o) ? o.Model : old)}";
            reason ??= PriceReason(now.Shoe, ordered, category, now.Price);
            if (prevAll.FirstOrDefault(r => r.Shoe == now.Shoe) is { } outside)
                reason = reason is null ? $"Up from #{outside.Pos}" : $"Up from #{outside.Pos}, {char.ToLower(reason[0])}{reason[1..]}";
            return new(charted ? MoveKind.Re : MoveKind.New, 0, null, reason);
        }

        int d = before.Pos - now.Pos;
        var kind = d > 0 ? MoveKind.Up : d < 0 ? MoveKind.Down : MoveKind.Same;
        string? why = null;
        if (Math.Abs(d) >= bigMove)
        {
            why = before.Price is { } a && now.Price is { } b && Math.Abs(a - b) >= 1
                ? $"Price {Gbp(a)} → {Gbp(b)}"
                : $"Score {before.Score:0.#} → {now.Score:0.#}";
        }
        return new(kind, Math.Abs(d), before.Pos, why);
    }

    private static string? PriceReason(string shoe, List<Snapshot> ordered, string category, double? now)
    {
        var last = ordered.SelectMany(h => h.Charts.GetValueOrDefault(category) ?? []).LastOrDefault(r => r.Shoe == shoe);
        return last?.Price is { } a && now is { } b && Math.Abs(a - b) >= 1 ? $"Price {Gbp(a)} → {Gbp(b)}" : null;
    }

    public static string Gbp(double v) =>
        v % 1 == 0 ? $"£{v:0}" : $"£{v.ToString("0.00", CultureInfo.InvariantCulture)}";
}
