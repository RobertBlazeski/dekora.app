using System.Globalization;
using System.Text;
using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// Shop search that forgives how people type: Cyrillic or Latin ("кутија" = "kutija"), with or
// without diacritics ("buqetë" = "buqete"), and in any of the three languages, because every
// product is matched on its MK/EN/AL names, descriptions, tags and its categories' translations.
// Words also match by their stem, so "kutija" finds "кутии" and "boxes" finds "box".
public static class SearchMatcher
{
    private static readonly Dictionary<char, string> CyrToLat = new()
    {
        ['а'] = "a", ['б'] = "b", ['в'] = "v", ['г'] = "g", ['д'] = "d", ['ѓ'] = "gj", ['ђ'] = "dj", ['е'] = "e",
        ['ж'] = "zh", ['з'] = "z", ['ѕ'] = "dz", ['и'] = "i", ['ј'] = "j", ['й'] = "j", ['к'] = "k", ['л'] = "l",
        ['љ'] = "lj", ['м'] = "m", ['н'] = "n", ['њ'] = "nj", ['о'] = "o", ['п'] = "p", ['р'] = "r", ['с'] = "s",
        ['т'] = "t", ['ќ'] = "kj", ['ћ'] = "kj", ['у'] = "u", ['ф'] = "f", ['х'] = "h", ['ц'] = "c", ['ч'] = "ch",
        ['џ'] = "dzh", ['ш'] = "sh", ['щ'] = "sh", ['ы'] = "i", ['э'] = "e", ['ю'] = "ju", ['я'] = "ja", ['ь'] = "", ['ъ'] = "",
    };

    private static readonly Dictionary<char, string> LatinSpecial = new()
    {
        ['š'] = "sh", ['ž'] = "zh", ['č'] = "ch", ['ć'] = "kj", ['đ'] = "dj", ['ç'] = "ch", ['ǵ'] = "gj", ['ḱ'] = "kj",
    };

    /// <summary>Lower-case Latin ASCII form used for comparing.</summary>
    public static string Normalize(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return string.Empty;
        var sb = new StringBuilder(text.Length + 8);
        foreach (var raw in text.ToLowerInvariant())
        {
            if (CyrToLat.TryGetValue(raw, out var cyr)) { sb.Append(cyr); continue; }
            if (LatinSpecial.TryGetValue(raw, out var lat)) { sb.Append(lat); continue; }
            // Strip remaining accents (ë → e, é → e …).
            foreach (var c in raw.ToString().Normalize(NormalizationForm.FormD))
                if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                    sb.Append(char.IsLetterOrDigit(c) ? c : ' ');
        }
        // Albanian "q" and Macedonian "ќ/kj" sound alike; "buqetë" should find "букет". People also
        // type without the h ("mece" for "мече", "cokolado" for "чоколадо"): both sides drop it.
        // Brand names typed by ear: "фереро" = "ferrero", "рафаело" = "raffaello", "стич" =
        // "stitch", "хело кити" = "hello kitty": double letters, "tch", "y" and "ph" fold too.
        var folded = sb.ToString().Replace("tch", "ch").Replace("kj", "k").Replace("q", "k").Replace("gj", "g")
            .Replace("ch", "c").Replace("sh", "s").Replace("zh", "z").Replace("ph", "f").Replace('y', 'i');
        return DoubleLetters.Replace(folded, "$1");
    }

    private static readonly System.Text.RegularExpressions.Regex DoubleLetters = new(@"([a-z])\1+", System.Text.RegularExpressions.RegexOptions.Compiled);

    // One way only: what people type → what the shop calls it. "ружи" finds the roses (рози), "мама"
    // finds Women's Day; the other way round stays as it is.
    private static readonly (string Typed, string[] Means)[] Synonyms =
    [
        ("ruz", ["roz"]),
        ("majk", ["zena"]),
        ("mama", ["zena"]),
        ("mami", ["zena"]),
        ("nena", ["zena"]),
        ("mom", ["zena"]),
        ("mother", ["zena"]),
    ];

    private static IEnumerable<string> Words(string normalized) =>
        normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries);

    // "kutija" → "kuti", "boxes" → "box", "bouquets" → "bouque"; short words stay whole.
    private static string Stem(string w) => w.Length >= 5 ? w[..Math.Max(4, w.Length - 2)] : w;

    /// <summary>Each query word with the stems that count for it (itself, then its synonyms).</summary>
    public sealed record Query(IReadOnlyList<string[]> Words)
    {
        public bool IsEmpty => Words.Count == 0;
    }

    public static Query Parse(string? search) => new(Words(Normalize(search)).Select(Stem).Distinct()
        .Select(stem => new[] { stem }.Concat(Synonyms.Where(x => stem.StartsWith(x.Typed, StringComparison.Ordinal)).SelectMany(x => x.Means)).Distinct().ToArray())
        .ToList());

    /// <summary>
    /// 0 = no match; higher = better (name hits beat description hits). Every query word must match
    /// somewhere.
    /// </summary>
    public static int Score(Query q, Product p, IReadOnlyDictionary<string, Category> categories)
    {
        if (q.IsEmpty) return 1;
        var name = Normalize($"{p.Name} {p.NameEn} {p.NameSq}");
        var cats = Normalize(string.Join(' ', p.Categories.SelectMany(c =>
            categories.TryGetValue(c, out var cat) ? new[] { cat.Name, cat.NameEn ?? "", cat.NameSq ?? "" } : new[] { c })));
        var rest = Normalize($"{string.Join(' ', p.Tags)} {p.Description} {p.DescriptionEn} {p.DescriptionSq}");

        var score = 0;
        foreach (var alts in q.Words)
        {
            if (alts.Any(st => WordStarts(name, st))) score += 10;
            else if (alts.Any(st => WordStarts(cats, st))) score += 6;
            else if (alts.Any(st => WordStarts(rest, st))) score += 2;
            else return 0;
        }
        return score;
    }

    // Matches at the start of a word, so "rose" doesn't hit "prose" but "ros" hits "rosi".
    private static bool WordStarts(string haystack, string stem)
    {
        var i = haystack.IndexOf(stem, StringComparison.Ordinal);
        while (i >= 0)
        {
            if (i == 0 || haystack[i - 1] == ' ') return true;
            i = haystack.IndexOf(stem, i + 1, StringComparison.Ordinal);
        }
        return false;
    }
}
