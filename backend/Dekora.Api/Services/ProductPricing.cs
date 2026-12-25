using Dekora.Api.DTOs;
using Dekora.Api.Entities;

namespace Dekora.Api.Services;

public readonly record struct PricingSummary(decimal LowestPrice, bool IsDiscounted, int? DiscountPercent);

// Shared by ProductsController (shop/trending listings) and HomepageContentController (the
// featured-product hero tag) so "lowest price" and "is this on sale" are computed exactly the
// same way everywhere they're shown.
public static class ProductPricing
{
    /// <summary>The fee added to a customer-chosen amount: the step it falls in, or the flat fee.</summary>
    public static decimal CustomFee(Product p, int quantity)
    {
        var n = Math.Min(p.CustomSizeStepUpTo.Count, p.CustomSizeStepFee.Count);
        if (n == 0) return p.CustomSizeBaseFee ?? 0;
        var steps = Enumerable.Range(0, n).Select(i => (UpTo: p.CustomSizeStepUpTo[i], Fee: p.CustomSizeStepFee[i])).OrderBy(s => s.UpTo).ToList();
        foreach (var s in steps)
            if (quantity <= s.UpTo) return s.Fee;
        return steps[^1].Fee;
    }

    /// <summary>Price of a customer-chosen amount (e.g. 101 roses): amount × unit price + the fee for that amount.</summary>
    public static decimal CustomPrice(Product p, int quantity) =>
        (p.CustomSizeUnitPrice ?? 0) * quantity + CustomFee(p, quantity);

    // Every priced "option" a product offers right now: either its fixed sizes, or (when sizes
    // aren't enabled) the base price treated as a single option. Custom-size products have no
    // fixed options and are priced by a formula, so they're excluded from discounting entirely.
    private static IReadOnlyList<(decimal Regular, decimal? Discounted)> PricedOptions(Product p, ActiveSale? sale)
    {
        if (p.SizesEnabled && p.Sizes.Count > 0)
            return p.Sizes.Select(s => (Regular: s.Price, Discounted: ActiveSale.EffectiveDiscount(s.Price, s.DiscountedPrice, p, s.NoShopSale ? null : sale))).ToList();

        return [(Regular: p.BasePrice, Discounted: ActiveSale.EffectiveDiscount(p.BasePrice, p.DiscountedPrice, p, sale))];
    }

    /// <summary>The fixed sizes with their prices now, the smallest price first; null when there is nothing to choose.</summary>
    public static IReadOnlyList<ListSizeDto>? ListSizes(Product p, ActiveSale? sale = null) =>
        !p.SizesEnabled || p.Sizes.Count < 2
            ? null
            : p.Sizes
                .Select(s => new ListSizeDto(s.Name, s.NameEn, s.NameSq,
                    ActiveSale.EffectiveDiscount(s.Price, s.DiscountedPrice, p, s.NoShopSale ? null : sale) ?? s.Price,
                    ProductTraits.RoseCountOf(s, p), s.Description, s.DescriptionEn, s.DescriptionSq))
                .OrderBy(s => s.Price).ToList();

    /// <summary>Which of n sizes (cheapest first) a gift starts as: the middle of three or more, the smaller of two. Same as the shop.</summary>
    public static int StartSize(int n) => n >= 3 ? (n - 1) / 2 : 0;

    // `sale` = the shop-wide sale for customer-facing prices; null for the owner's own views.
    public static PricingSummary Summarize(Product p, ActiveSale? sale = null)
    {
        var options = PricedOptions(p, sale);
        var lowestPrice = options.Min(o => o.Discounted ?? o.Regular);
        var discountedOptions = options.Where(o => o.Discounted is not null && o.Discounted < o.Regular).ToList();
        var isDiscounted = discountedOptions.Count > 0;
        int? discountPercent = isDiscounted
            ? (int)Math.Round(discountedOptions.Max(o => 1 - o.Discounted!.Value / o.Regular) * 100)
            : null;

        return new PricingSummary(lowestPrice, isDiscounted, discountPercent);
    }
}
