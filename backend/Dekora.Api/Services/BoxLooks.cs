using System.Text.Json;
using System.Text.RegularExpressions;
using Dekora.Api.DTOs;

namespace Dekora.Api.Services;

/// <summary>
/// The drawing of a box beside its sizes (heart or round, roses and chocolates), set up by the owner. Kept as
/// JSON on the product; only known shapes and patterns and sensible numbers get in. Same list as the shop's
/// frontend/shared/src/logic/box-look.ts: a new shape or pattern goes in both.
/// </summary>
public static partial class BoxLooks
{
    private static readonly string[] Shapes = ["heart", "round"];
    private static readonly string[] Sweets = ["ferrero", "raffaello", "chocolate"];
    private static readonly string[] Patterns = ["half", "diagonal", "rows", "middle", "band", "mixed"];
    private static readonly string[] Tones = ["red", "pink", "gold", "cream", "blue"];
    private const int Most = 250;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
    private static partial Regex Hex();

    public static BoxLookDto? Read(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try { return JsonSerializer.Deserialize<BoxLookDto>(json, Json); }
        catch (JsonException) { return null; }
    }

    /// <summary>What to keep. Null = nothing sent (an older form): leave what's there. Shape "none" = switched off.</summary>
    public static string? Write(BoxLookDto? look, string? now)
    {
        if (look is null) return now;
        if (!Shapes.Contains(look.Shape)) return null;
        var sizes = (look.Sizes ?? []).Where(s => !string.IsNullOrWhiteSpace(s.Name)).Take(12).Select(Clean).Where(s => s.R + s.S > 0).ToList();
        if (sizes.Count == 0) return null;
        return JsonSerializer.Serialize(look with
        {
            Sweet = Sweets.Contains(look.Sweet) ? look.Sweet : "chocolate",
            Pattern = Patterns.Contains(look.Pattern) ? look.Pattern : "half",
            Box = Hex().IsMatch(look.Box ?? "") ? look.Box : "#1d1b1b",
            Tone = Tones.Contains(look.Tone) ? look.Tone : null,
            Sizes = sizes,
        }, Json);
    }

    private static BoxLookSizeDto Clean(BoxLookSizeDto s)
    {
        var name = s.Name.Trim();
        var cells = (s.Cells ?? []).Where(c => c is { Length: 3 } && c.All(double.IsFinite) && Math.Abs(c[0]) <= 50 && Math.Abs(c[1]) <= 50)
            .Take(Most * 2).Select(c => new[] { Math.Round(c[0], 1), Math.Round(c[1], 1), c[2] > 0 ? 1 : 0 }).ToList();
        // Arranged by hand: the numbers are what is really there.
        return cells.Count > 0
            ? new(name, cells.Count(c => c[2] == 0), cells.Count(c => c[2] > 0), cells)
            : new(name, Math.Clamp(s.R, 0, Most), Math.Clamp(s.S, 0, Most), null);
    }
}
