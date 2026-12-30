using System.Text.Json;
using Dekora.Api.Entities;

namespace Dekora.Api.Services;

/// <summary>
/// Where the builder's settings come from: what the owner saved in Settings, or the starting ones
/// (Data/Builder/builder.json), which start switched off so it can be tried before anybody sees it.
/// </summary>
public static class BouquetBuilderStore
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static readonly Lazy<string> StartingJson = new(() =>
    {
        using var s = typeof(BouquetBuilderStore).Assembly.GetManifestResourceStream("Dekora.Builder.json")
            ?? throw new InvalidOperationException("builder.json is missing from the build.");
        using var r = new StreamReader(s);
        return r.ReadToEnd();
    });

    /// <summary>The starting settings, as they come (switched on). Tests and the owner's „back to the start“ use them.</summary>
    public static BouquetBuilder.Settings Starting() => Parse(StartingJson.Value)!;

    public static BouquetBuilder.Settings? Parse(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try { return JsonSerializer.Deserialize<BouquetBuilder.Settings>(json, Json); }
        catch (JsonException) { return null; }
    }

    /// <summary>The shop's settings; never saved = the starting ones, switched off.</summary>
    public static BouquetBuilder.Settings For(ShopSettings shop) =>
        Parse(shop.BouquetBuilderJson) ?? Starting() with { On = false };

    public static string Write(BouquetBuilder.Settings s) => JsonSerializer.Serialize(s, Json);

    /// <summary>What can't be saved, in words; null = fine. Colours, papers and satins keep their place for ever.</summary>
    public static string? Invalid(BouquetBuilder.Settings s, BouquetBuilder.Settings before)
    {
        if (s.Sizes is null || s.Sizes.Count != 7) return "There must be 7 sizes.";
        if (s.Sizes.Select(z => z.Roses).Distinct().Count() != 7) return "Every size needs its own number of roses.";
        if (!s.Sizes.Select(z => z.Roses).SequenceEqual(before.Sizes.Select(z => z.Roses))) return "The numbers of roses can't change.";
        static bool Money(decimal v) => v is >= 0 and <= 100_000;
        if (s.Sizes.Any(z => !Money(z.Price) || !Money(z.Gypsophila) || !Money(z.Bow) || z.Cm is < 5 or > 300)) return "A price must be between 0 and 100.000 ден.";
        if (s.Sizes.Any(z => z.Price <= 0)) return "Every size needs a price.";
        if (!Money(s.Crown) || s.Butterflies is null || s.Butterflies.Any(b => !Money(b.Price))) return "A price must be between 0 and 100.000 ден.";
        if (s.MaxExtras is < 1 or > 6) return "At most 1 to 6 extras.";
        if (s.Name is null || !Money(s.Name.From) || !Money(s.Name.Each) || !Money(s.Name.PerCm)) return "A price must be between 0 and 100.000 ден.";
        if (s.Roses is null || s.Roses.Count < before.Roses.Count || s.Papers is null || s.Papers.Count < before.Papers.Count
            || s.Satins is null || s.Satins.Count < before.Satins.Count || s.Tufts is null || s.Tufts.Count < before.Tufts.Count)
            return "A colour or a paper can be switched off, never removed.";
        for (var i = 0; i < before.Roses.Count; i++) if (s.Roses[i].Hex != before.Roses[i].Hex) return "Colours keep their place.";
        for (var i = 0; i < before.Papers.Count; i++) if (s.Papers[i].Hex != before.Papers[i].Hex) return "Papers keep their place.";
        if (!s.Roses.Any(r => r.On && r.Shown)) return "At least one colour of roses must be on.";
        if (!s.Papers.Any(p => p.On && p.Shown)) return "At least one paper must be on.";
        return null;
    }
}
