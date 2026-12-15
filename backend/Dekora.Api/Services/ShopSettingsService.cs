using Dekora.Api.Data;
using Dekora.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// Loads the single ShopSettings row (once per request), creating it from the old appsettings
// BusinessRules values the first time.
public class ShopSettingsService(DekoraDbContext db, IOptions<BusinessRulesOptions> legacy)
{
    private ShopSettings? _cached;

    public async Task<ShopSettings> GetAsync(CancellationToken ct = default)
    {
        if (_cached is not null) return _cached;
        _cached = await db.ShopSettings.FirstOrDefaultAsync(ct);
        if (_cached is null)
        {
            var r = legacy.Value;
            _cached = new ShopSettings
            {
                DeliveryFee = r.DeliveryFee,
                CoinsPer100Den = (int)Math.Round(r.PointsEarnRate * 100),
                CoinValueDen = r.PointsRedemptionValue,
                CoinsMinimumToSpend = r.PointsRedemptionMinimum,
            };
            db.ShopSettings.Add(_cached);
            await db.SaveChangesAsync(ct);
        }
        return _cached;
    }
}

// The shop-wide sale as it applies right now (null when off, not started or over).
public sealed record ActiveSale(int Percent, IReadOnlySet<string> Categories, DateTimeOffset? EndsAt)
{
    public static ActiveSale? From(ShopSettings s, DateTimeOffset? now = null)
    {
        var t = now ?? DateTimeOffset.UtcNow;
        if (!s.SaleEnabled || s.SalePercent is <= 0 or >= 100) return null;
        if (s.SaleStartsAt is { } start && t < start) return null;
        if (s.SaleEndsAt is { } end && t >= end) return null;
        return new ActiveSale(s.SalePercent, s.SaleCategories.ToHashSet(StringComparer.OrdinalIgnoreCase), s.SaleEndsAt);
    }

    public bool AppliesTo(Product p) => Categories.Count == 0 || p.Categories.Any(Categories.Contains);

    /// <summary>
    /// The price the customer pays for an option: the better of the product's own sale price and
    /// the shop sale (never both). Returns null when neither makes it cheaper.
    /// </summary>
    public static decimal? EffectiveDiscount(decimal regular, decimal? own, Product p, ActiveSale? sale)
    {
        decimal? best = own is { } o && o > 0 && o < regular ? o : null;
        if (sale is not null && sale.AppliesTo(p))
        {
            // Rounded to the nearest 10 ден so sale prices look like real prices.
            var salePrice = Math.Round(regular * (100 - sale.Percent) / 100m / 10m, MidpointRounding.AwayFromZero) * 10m;
            if (salePrice < regular && (best is null || salePrice < best)) best = salePrice;
        }
        return best;
    }
}
