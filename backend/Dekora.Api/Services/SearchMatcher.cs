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
        return sb.ToString().Replace("kj", "k").Replace("q", "k").Replace("gj", "g")
            .Replace("ch", "c").Replace("sh", "s").Replace("zh", "z");
    }

    private static IEnumerable<string> Words(string normalized) =>
        normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries);

    // "kutija" → "kuti", "boxes" → "box", "bouquets" → "bouque"; short words stay whole.
    private static string Stem(string w) => w.Length >= 5 ? w[..Math.Max(4, w.Length - 2)] : w;

    public sealed record Query(IReadOnlyList<string> Stems)
    {
        public bool IsEmpty => Stems.Count == 0;
    }

    public static Query Parse(string? search) => new(Words(Normalize(search)).Select(Stem).Distinct().ToList());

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
        foreach (var stem in q.Stems)
        {
            if (WordStarts(name, stem)) score += 10;
            else if (WordStarts(cats, stem)) score += 6;
            else if (WordStarts(rest, stem)) score += 2;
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
