using ShoeRank.Core;

namespace ShoeRank.Tests;

internal static class F
{
    public static string Root
    {
        get
        {
            for (var d = new DirectoryInfo(AppContext.BaseDirectory); d is not null; d = d.Parent)
                if (File.Exists(Path.Combine(d.FullName, "data", "catalogue.json"))) return d.FullName;
            throw new DirectoryNotFoundException("repo root");
        }
    }

    public static Config Config => Json.Load<Config>(Path.Combine(Root, "data", "config.json"));
    public static Catalogue Catalogue => Json.Load<Catalogue>(Path.Combine(Root, "data", "catalogue.json"));

    public static Shoe Shoe(string id, double? sa = 130, double? er = 75, double? g = 240, double? st = 80,
        string chem = "PEBA", string[]? cats = null, double? rrp = null, string? successorOf = null) => new()
    {
        Id = id, Brand = "Test", Model = id,
        CategoryHints = (cats ?? ["easy", "tempo", "race", "long"]).ToList(),
        Foam = [new Foam("Foam", chem, "main")],
        Lab = new Lab { ForefootSa = sa, ForefootEnergyReturnPct = er, WeightG = g, Stability = st },
        RrpGbp = rrp, SuccessorOf = successorOf,
    };

    public static Dictionary<string, PriceStats> PricesAt(params (string Id, double? Gbp)[] p) =>
        p.ToDictionary(x => x.Id, x => new PriceStats(x.Gbp, x.Gbp is null ? "unknown" : "reading",
            null, null, null, null, 0, false, false, null));
}
