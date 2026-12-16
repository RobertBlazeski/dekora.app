using System.Text;

namespace Dekora.Api.Services;

// "Букет срце од сатенски рози" → "buket-srce-od-satenski-rozi" (readable product addresses for
// people and search engines).
public static class Slugs
{
    private static readonly Dictionary<char, string> Map = new()
    {
        ['а'] = "a", ['б'] = "b", ['в'] = "v", ['г'] = "g", ['д'] = "d", ['ѓ'] = "gj", ['е'] = "e", ['ж'] = "zh",
        ['з'] = "z", ['ѕ'] = "dz", ['и'] = "i", ['ј'] = "j", ['к'] = "k", ['л'] = "l", ['љ'] = "lj", ['м'] = "m",
        ['н'] = "n", ['њ'] = "nj", ['о'] = "o", ['п'] = "p", ['р'] = "r", ['с'] = "s", ['т'] = "t", ['ќ'] = "kj",
        ['у'] = "u", ['ф'] = "f", ['х'] = "h", ['ц'] = "c", ['ч'] = "ch", ['џ'] = "dzh", ['ш'] = "sh",
        ['ë'] = "e", ['ç'] = "c", ['š'] = "s", ['ž'] = "z", ['č'] = "c", ['ć'] = "c", ['đ'] = "dj",
    };

    public static string From(string text)
    {
        var sb = new StringBuilder();
        foreach (var c in text.ToLowerInvariant())
        {
            if (Map.TryGetValue(c, out var m)) sb.Append(m);
            else if (c is >= 'a' and <= 'z' or >= '0' and <= '9') sb.Append(c);
            else sb.Append('-');
        }
        var slug = string.Join('-', sb.ToString().Split('-', StringSplitOptions.RemoveEmptyEntries));
        if (slug.Length > 70) slug = slug[..70].TrimEnd('-');
        return slug.Length == 0 ? "product" : slug;
    }
}

public static class SlugAssigner
{
    /// <summary>Gives a product a unique slug if it has none (existing slugs never change).</summary>
    public static async Task EnsureAsync(Data.DekoraDbContext db, Entities.Product product)
    {
        if (!string.IsNullOrWhiteSpace(product.Slug)) return;
        var baseSlug = Slugs.From(product.Name);
        var taken = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.ToListAsync(
            db.Products.Where(p => p.Id != product.Id && p.Slug != null && p.Slug.StartsWith(baseSlug)).Select(p => p.Slug!));
        var slug = baseSlug;
        for (var n = 2; taken.Contains(slug); n++) slug = $"{baseSlug}-{n}";
        product.Slug = slug;
    }

    /// <summary>Startup: products created before slugs existed get one.</summary>
    public static async Task BackfillAsync(Data.DekoraDbContext db)
    {
        var missing = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.ToListAsync(db.Products.Where(p => p.Slug == null));
        foreach (var p in missing)
        {
            await EnsureAsync(db, p);
            await db.SaveChangesAsync();
        }
    }
}
