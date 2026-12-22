using System.Text.Json;
using System.Text.Json.Serialization;

namespace ShoeRank.Core;

public sealed record Foam(string Name, string Chemistry, string Role, string? Note = null);

public sealed record Lab
{
    public double? WeightG { get; init; }
    public double? HeelStackMm { get; init; }
    public double? ForefootStackMm { get; init; }
    public double? HeelSa { get; init; }
    public double? ForefootSa { get; init; }
    public double? ForefootEnergyReturnPct { get; init; }
    public double? Overall { get; init; }
    public double? Daily { get; init; }
    public double? Tempo { get; init; }
    public double? Race { get; init; }
    public double? Stability { get; init; }
    /// <summary>RunRepeat's measured forefoot rocker area, cm². Bigger = more rocker.</summary>
    public double? ForefootRockerAreaCm2 { get; init; }

    // Trail pages: RunRepeat's terrain sub-scores (instead of daily/tempo/race) and grip measures.
    public double? Gravel { get; init; }
    public double? Versatile { get; init; }
    public double? Technical { get; init; }
    /// <summary>RunRepeat's forefoot traction coefficient (SATRA TM144). Higher = grippier.</summary>
    public double? ForefootTraction { get; init; }
    public double? LugDepthMm { get; init; }
    /// <summary>Torsional rigidity, Nm. Trail pages have no stability score; this is the platform measure.</summary>
    public double? TorsionalRigidityNm { get; init; }
}

/// <summary>Durability ratings are 0-5; outsole wear is RunRepeat's mm lost in its abrasion test.</summary>
public sealed record Durability
{
    public double? OutsoleWearMm { get; init; }
    public double? Outsole { get; init; }
    public double? Toebox { get; init; }
    public double? HeelPadding { get; init; }
    public double? Foam { get; init; }
}

public sealed record ManualExclusion(string Rule, string Reason);

public sealed record Shoe
{
    public required string Id { get; init; }
    public required string Brand { get; init; }
    public required string Model { get; init; }
    /// <summary>"road" or "trail": a shoe only ever charts in its own discipline's lanes.</summary>
    public string Discipline { get; init; } = "road";
    /// <summary>"carbon", "pebax", "nylon", "tpu", "fiberglass", "rock", "other" (not carbon, material unstated) or "none",
    /// as RunRepeat describes it; null when not stated.</summary>
    public string? Plate { get; init; }
    /// <summary>Not lab-tested by RunRepeat yet: kept on file and priced, never scored, until a review lands.</summary>
    public bool Untested { get; init; }
    public string? Url { get; init; }
    public List<string> CategoryHints { get; init; } = [];
    public string? SuccessorOf { get; init; }
    public string? SupersededBy { get; init; }
    public List<Foam> Foam { get; init; } = [];
    public Lab Lab { get; init; } = new();
    public Durability Durability { get; init; } = new();
    public string? LabSource { get; init; }
    public double? RrpGbp { get; init; }
    public string? RrpNote { get; init; }
    public ManualExclusion? Exclusion { get; init; }
    public List<string> Notes { get; init; } = [];
    public string? Favourite { get; init; }
    public string Name => $"{Brand} {Model}";
}

public sealed record Catalogue(string SeededOn, List<Shoe> Shoes);

public sealed record Weights(double Sa, double Energy, double Weight, double Stability, double Durability, double Rocker, double Price,
    double Traction = 0, double Lugs = 0, double Rigidity = 0, double LowStack = 0, double Terrain = 0);

/// <summary>
/// One chart lane. Discipline keeps road and trail apart. The hard rules are the global ones unless a lane
/// waives the foam rules (FoamRules false: fell shoes need grip, not cushion) or sets its own forefoot SA floor
/// (0 = no floor). RequireSuperfoam keeps rule 1 (main foam PEBA, TPEE or A-TPU) in a lane that waives the
/// other foam rules (Ultra). AllowUnstable lets a race lane take shoes under the training stability line.
/// </summary>
public sealed record CategoryConfig(string Label, string Blurb, string Fit, string Price, Weights Weights, double? MinFit = null,
    string Discipline = "road", bool FoamRules = true, double? MinForefootSa = null, bool AllowUnstable = false,
    bool AllowCarbonPlate = true, bool ScaleAcrossDiscipline = false, double MinCoverage = 0, bool RequireSuperfoam = false);

public sealed record PriceScale(double Best, double Worst)
{
    public double Score(double gbp) =>
        Math.Clamp((Worst - gbp) / (Worst - Best) * 100, 0, 100);

    /// <summary>The highest price that still earns this price score.</summary>
    public double PriceFor(double score) => Worst - score / 100 * (Worst - Best);
}

public sealed record Rules(
    List<string> AllowedMainFoams, List<string> BannedLayerFoams, List<string> AllowedFrameFoams,
    double MinForefootSa, double VeryUnstableBelow, double UnstableBelow, double MinCategoryFit);

public sealed record Badges(double GoodDealBelowMedianPct, int MedianWindowDays, int LowestSeenMinReadings);

public sealed record Runner(double WeightKg, double HeightCm, string Strike, string Market, double? ShoeSizeUk = null);

public sealed record Config(
    Runner Runner,
    Dictionary<string, CategoryConfig> Categories,
    Dictionary<string, PriceScale> PriceScales,
    double MissingPriceScore,
    Rules Rules,
    Badges Badges,
    int BigMovePlaces,
    int ChartSize);

public sealed record PriceReading(string Shoe, DateOnly Date, double Gbp, string Retailer, double? Size = null, string? Url = null, string? Note = null);

public sealed record PriceBook(List<PriceReading> Readings);

public static class Json
{
    public static readonly JsonSerializerOptions Options = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true,
        WriteIndented = true,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) },
    };

    public static T Load<T>(string path) =>
        JsonSerializer.Deserialize<T>(File.ReadAllText(path), Options)
        ?? throw new InvalidDataException($"{path} is empty");

    public static string Write<T>(T value) => JsonSerializer.Serialize(value, Options);
}

// data/foams.json: the foam reference page. Display-only: it never feeds the rules or scores.
public sealed record FoamGuide(FoamSource Source, List<FoamFamily> Families, List<FoamEntry> Foams);
public sealed record FoamSource(string Title, string Url, string Updated, string Read);
public sealed record FoamFamily(string Family, string Verdict, string Overview);
public sealed record FoamEntry(string Brand, string Foam, string Chemistry, string Tier, string Verdict, string Overview, string? Years = null);
