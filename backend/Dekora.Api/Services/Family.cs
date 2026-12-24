using System.Globalization;
using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// Families: one thing in several colours (the 40 cm teddies: red, cream, brown, pink, blue…)
// shows as one card in the shop with its colours; the product page switches between them and
// between the sizes. The owner can set a family by hand; teddies get one by size on their own.
public static class Family
{
    public static string? KeyOf(Product p)
    {
        if (!string.IsNullOrWhiteSpace(p.FamilyKey)) return p.FamilyKey;
        if (!ProductTraits.IsBearProduct(p) || ProductTraits.BearCm(p) is not { } cm) return null;
        return $"teddy-{cm}";
    }

    /// <summary>Families that belong together on the product page (all teddy sizes).</summary>
    public static string GroupOf(string key) => key.StartsWith("teddy-") ? "teddy" : key;

    public static string? LabelOf(Product p, string lang)
    {
        if (!string.IsNullOrWhiteSpace(p.FamilyKey))
            return lang switch { "en" => p.FamilyLabelEn ?? p.FamilyLabel, "sq" => p.FamilyLabelSq ?? p.FamilyLabel, _ => p.FamilyLabel };
        if (KeyOf(p) is null || ProductTraits.BearCm(p) is not { } cm) return null;
        var size = cm >= 100 ? (cm / 100m).ToString("0.#", CultureInfo.InvariantCulture).Replace('.', lang == "en" ? '.' : ',') + " м" : cm + " см";
        if (lang == "en") size = size.Replace(" м", " m").Replace(" см", " cm");
        if (lang == "sq") size = size.Replace(" м", " m").Replace(" см", " cm");
        return lang switch { "en" => $"Teddy bear {size}", "sq" => $"Arush pelushi {size}", _ => $"Плишано мече {size}" };
    }
}
