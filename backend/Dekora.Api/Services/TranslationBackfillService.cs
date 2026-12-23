using Dekora.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Services;

// Fills English / Albanian for size names, size descriptions, the "how many" unit and colour names
// on every product that is still missing them, so the owner never has to open and re-save products.
// Runs shortly after start and then every few hours (a text the translator could not do is retried).
// Each Macedonian text is translated once and reused everywhere it appears.
public class TranslationBackfillService(IServiceScopeFactory scopes, ILogger<TranslationBackfillService> logger) : BackgroundService
{
    private static readonly TimeSpan Every = TimeSpan.FromHours(6);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try { await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); } catch (OperationCanceledException) { return; }
        using var timer = new PeriodicTimer(Every);
        do
        {
            try
            {
                var n = await RunOnceAsync(stoppingToken);
                if (n > 0) logger.LogInformation("Translated {Count} missing size/colour texts", n);
            }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogWarning(ex, "Translation backfill failed; will retry"); }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<int> RunOnceAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DekoraDbContext>();
        var translator = scope.ServiceProvider.GetRequiredService<ITextTranslator>();

        var sizes = await db.ProductSizes
            .Where(s => (s.Name != "" && (s.NameEn == null || s.NameSq == null)) || (s.Description != null && s.Description != "" && (s.DescriptionEn == null || s.DescriptionSq == null)))
            .ToListAsync(ct);
        var units = await db.Products
            .Where(p => p.CustomSizeEnabled && p.CustomSizeUnitLabel != null && p.CustomSizeUnitLabel != "" && (p.CustomSizeUnitLabelEn == null || p.CustomSizeUnitLabelSq == null))
            .ToListAsync(ct);
        var groups = await db.ProductColorGroups.Where(g => g.Name != "" && (g.NameEn == null || g.NameSq == null)).ToListAsync(ct);
        var colours = await db.Set<Entities.ProductColor>().Where(c => c.Name != "" && (c.NameEn == null || c.NameSq == null)).ToListAsync(ct);

        var texts = sizes.SelectMany(s => new[] { s.Name, s.Description })
            .Concat(units.Select(p => p.CustomSizeUnitLabel))
            .Concat(groups.Select(g => g.Name))
            .Concat(colours.Select(c => c.Name))
            .Where(t => !string.IsNullOrWhiteSpace(t)).Select(t => t!.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        if (texts.Count == 0) return await FixKnownAsync(db, translator, ct);

        // Reuse what the shop already has for the same words.
        var known = new Dictionary<string, (string? En, string? Sq)>(StringComparer.OrdinalIgnoreCase);
        void Learn(string? mk, string? en, string? sq)
        {
            if (!string.IsNullOrWhiteSpace(mk) && !string.IsNullOrWhiteSpace(en) && !string.IsNullOrWhiteSpace(sq)) known.TryAdd(mk.Trim(), (en, sq));
        }
        foreach (var s in await db.ProductSizes.AsNoTracking().Where(s => s.NameEn != null && s.NameSq != null).Select(s => new { s.Name, s.NameEn, s.NameSq }).ToListAsync(ct)) Learn(s.Name, s.NameEn, s.NameSq);
        foreach (var s in await db.ProductSizes.AsNoTracking().Where(s => s.DescriptionEn != null && s.DescriptionSq != null).Select(s => new { s.Description, s.DescriptionEn, s.DescriptionSq }).ToListAsync(ct)) Learn(s.Description, s.DescriptionEn, s.DescriptionSq);
        foreach (var g in await db.ProductColorGroups.AsNoTracking().Where(g => g.NameEn != null && g.NameSq != null).Select(g => new { g.Name, g.NameEn, g.NameSq }).ToListAsync(ct)) Learn(g.Name, g.NameEn, g.NameSq);
        foreach (var c in await db.Set<Entities.ProductColor>().AsNoTracking().Where(c => c.NameEn != null && c.NameSq != null).Select(c => new { c.Name, c.NameEn, c.NameSq }).ToListAsync(ct)) Learn(c.Name, c.NameEn, c.NameSq);

        var translated = 0;
        foreach (var t in texts.Where(t => !known.ContainsKey(t)))
        {
            var (en, sq) = await AutoTranslate.FillAsync(translator, t, null, null, ct);
            if (!string.IsNullOrWhiteSpace(en) && !string.IsNullOrWhiteSpace(sq))
            {
                known[t] = (en, sq);
                translated++;
            }
        }

        // Only fill what is empty; anything the owner typed stays.
        bool Get(string? mk, out (string? En, string? Sq) v)
        {
            v = default;
            return !string.IsNullOrWhiteSpace(mk) && known.TryGetValue(mk.Trim(), out v);
        }
        foreach (var s in sizes)
        {
            if (Get(s.Name, out var n)) { s.NameEn ??= n.En; s.NameSq ??= n.Sq; }
            if (Get(s.Description, out var d)) { s.DescriptionEn ??= d.En; s.DescriptionSq ??= d.Sq; }
        }
        foreach (var p in units)
            if (Get(p.CustomSizeUnitLabel, out var u)) { p.CustomSizeUnitLabelEn ??= u.En; p.CustomSizeUnitLabelSq ??= u.Sq; }
        foreach (var g in groups)
            if (Get(g.Name, out var v)) { g.NameEn ??= v.En; g.NameSq ??= v.Sq; }
        foreach (var c in colours)
            if (Get(c.Name, out var v)) { c.NameEn ??= v.En; c.NameSq ??= v.Sq; }

        await db.SaveChangesAsync(ct);
        return translated + await FixKnownAsync(db, translator, ct);
    }

    // Names, descriptions and sizes translated before the shop-word fixes ("Mala" for a size, a
    // misspelled brand, a "match" instead of a teddy): translated again. Only those are touched.
    private static async Task<int> FixKnownAsync(DekoraDbContext db, ITextTranslator translator, CancellationToken ct)
    {
        var fixedCount = 0;
        async Task<string?> Again(string? mk, string? current, string lang)
        {
            if (!ShopWords.LooksWrong(mk, current, lang)) return current;
            var t = await translator.TranslateAsync(mk, lang, ct);
            if (string.IsNullOrWhiteSpace(t)) return current;
            fixedCount++;
            return t;
        }
        var products = await db.Products.ToListAsync(ct);
        foreach (var p in products)
        {
            p.NameEn = await Again(p.Name, p.NameEn, "en");
            p.NameSq = await Again(p.Name, p.NameSq, "sq");
            p.DescriptionEn = await Again(p.Description, p.DescriptionEn, "en");
            p.DescriptionSq = await Again(p.Description, p.DescriptionSq, "sq");
        }
        var sizes = await db.ProductSizes.ToListAsync(ct);
        foreach (var s in sizes)
        {
            s.NameEn = await Again(s.Name, s.NameEn, "en");
            s.NameSq = await Again(s.Name, s.NameSq, "sq");
            s.DescriptionEn = await Again(s.Description, s.DescriptionEn, "en");
            s.DescriptionSq = await Again(s.Description, s.DescriptionSq, "sq");
        }
        foreach (var g in await db.ProductColorGroups.ToListAsync(ct))
        {
            g.NameEn = await Again(g.Name, g.NameEn, "en");
            g.NameSq = await Again(g.Name, g.NameSq, "sq");
        }
        foreach (var c in await db.Set<Entities.ProductColor>().ToListAsync(ct))
        {
            c.NameEn = await Again(c.Name, c.NameEn, "en");
            c.NameSq = await Again(c.Name, c.NameSq, "sq");
        }
        if (fixedCount > 0) await db.SaveChangesAsync(ct);
        return fixedCount;
    }
}
