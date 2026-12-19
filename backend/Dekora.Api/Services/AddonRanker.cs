using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// Picks which small gifts to offer next to a bigger one, and in which size.
//
// Three places, three jobs:
//   Page  – product page "Make it a set": the owner's add-ons only (up to 9), best fit first.
//   Sheet – right after adding to the bag: the owner's add-ons only, 3, sized to the gift.
//   Bag   – the bag page: add-ons first, then other inexpensive gifts related to the order.
//
// "Sized to the gift": an add-on should feel like a natural extra, around a quarter to a third of
// the gift's price. A 3,500 ден bouquet is offered the big teddy and the better chocolate box; a
// 1,200 ден one the small teddy. For add-ons with sizes, the size closest to that is suggested.
//
// Also counts: the owner's pins for this product (always first), same occasion or tags, bought
// together in real orders, popular lately. The same kind of product as the gift counts against.
public static class AddonRanker
{
    public enum Mode { Page, Sheet, Bag }

    public sealed record Input(
        IReadOnlyList<Product> Mains,
        IReadOnlyList<Product> Candidates,
        ISet<string> ProductTypeCategories,
        // (mainId, candidateId) -> number of orders that had both.
        IReadOnlyDictionary<(Guid Main, Guid Candidate), int> OrderedTogether,
        // candidateId -> number of recent orders that had it.
        IReadOnlyDictionary<Guid, int> RecentOrders,
        ActiveSale? Sale,
        Mode Mode = Mode.Sheet,
        // What the customer actually pays for the gift (the size they picked). Null = its lowest price.
        decimal? MainPrice = null);

    public sealed record Pick(Product Product, decimal Price, string? Size, int OrderedTogether, double Score);

    /// <summary>The share of the gift's price an add-on feels right at.</summary>
    public const double TargetShare = 0.3;
    private const double Pinned = 10_000;

    public static IReadOnlyList<Pick> Rank(Input input, int take)
    {
        if (input.Mains.Count == 0 || take <= 0) return [];

        var mainIds = input.Mains.Select(m => m.Id).ToHashSet();
        var mainPrices = input.Mains.ToDictionary(
            m => m.Id,
            m => input.Mains.Count == 1 && input.MainPrice is > 0 ? input.MainPrice.Value : ProductPricing.Summarize(m, input.Sale).LowestPrice);

        var scored = new List<Pick>();
        foreach (var c in input.Candidates)
        {
            if (c.SoldOut || mainIds.Contains(c.Id) || c.Images.Count == 0) continue;
            if (!c.IsAddon && input.Mode != Mode.Bag) continue;
            var options = Options(c, input.Sale);
            if (options.Count == 0) continue;

            Pick? best = null;
            foreach (var m in input.Mains)
            {
                var co = input.OrderedTogether.TryGetValue((m.Id, c.Id), out var n) ? n : 0;
                var mainPrice = mainPrices[m.Id];
                // The size that fits this gift best.
                var target = Math.Max((double)mainPrice * TargetShare, 1);
                var option = options.OrderBy(o => Math.Abs(Math.Log((double)o.Price / target))).First();
                var s = Score(m, mainPrice, c, option.Price, co, input);
                if (s is null) continue;
                if (best is null || s > best.Score) best = new Pick(c, option.Price, option.Size, co, s.Value);
            }
            if (best is not null) scored.Add(best);
        }

        // Greedy pick with a little variety: a second item of the same kind (two chocolate
        // boxes) has to be clearly better to beat something different.
        var result = new List<Pick>();
        var pool = scored.OrderByDescending(p => p.Score).ToList();
        while (result.Count < take && pool.Count > 0)
        {
            var next = pool
                .Select(p => (Pick: p, Adjusted: p.Score - 30 * result.Count(r => SharesType(r.Product, p.Product, input.ProductTypeCategories))))
                .OrderByDescending(x => x.Adjusted)
                .First().Pick;
            result.Add(next);
            pool.Remove(next);
        }
        return result;
    }

    // Every size a customer can pick, with its price now (sale included). No sizes = one option.
    private static List<(string? Size, decimal Price)> Options(Product p, ActiveSale? sale)
    {
        if (p.CustomSizeEnabled) return [(null, ProductPricing.Summarize(p, sale).LowestPrice)];
        if (p.SizesEnabled && p.Sizes.Count > 0)
            return p.Sizes
                .Select(s => ((string?)s.Name, ActiveSale.EffectiveDiscount(s.Price, s.DiscountedPrice, p, sale) ?? s.Price))
                .Where(o => o.Item2 > 0)
                .ToList();
        var price = ActiveSale.EffectiveDiscount(p.BasePrice, p.DiscountedPrice, p, sale) ?? p.BasePrice;
        return price > 0 ? [(null, price)] : [];
    }

    private static double? Score(Product main, decimal mainPrice, Product c, decimal price, int together, Input input)
    {
        var pinIndex = main.AddonProductIds.IndexOf(c.Id);
        if (pinIndex >= 0) return Pinned - pinIndex * 10;

        var types = input.ProductTypeCategories;
        var sameKind = SharesType(main, c, types);
        var occasions = main.Categories.Intersect(c.Categories).Count(cat => !types.Contains(cat));
        var tags = main.Tags.Intersect(c.Tags, StringComparer.OrdinalIgnoreCase).Count();
        var ratio = mainPrice > 0 ? (double)(price / mainPrice) : 1;

        if (c.IsAddon)
        {
            // Same kind as the gift (chocolates next to a chocolate box): only if people really
            // buy them together.
            if (sameKind && together == 0) return null;
            // Right after adding, an extra should stay clearly smaller than the gift. The
            // product page shows the owner's whole set, as long as nothing costs more than the gift.
            var cap = input.Mode == Mode.Sheet ? 0.75 : 1.0;
            if (ratio > cap) return null;
        }
        else
        {
            // Bag page only: related (same occasion, tags or bought together) and clearly
            // smaller than the gift: "something small", not a second main gift.
            if (ratio > 0.4) return null;
            if (occasions == 0 && tags == 0 && together == 0) return null;
        }

        double score = c.IsAddon ? 100 : 0;
        if (sameKind && !c.IsAddon) score -= 25;
        score += Math.Min(occasions, 3) * 8;
        score += Math.Min(tags, 3) * 5;
        score += Math.Min(together, 4) * 25;
        score += Math.Min(input.RecentOrders.TryGetValue(c.Id, out var recent) ? recent : 0, 10) * 2;
        if (c.IsTrending) score += 4;
        // Price fit: best at about a third of the gift, falling off either way (a 150 ден card
        // next to a 4,000 ден bouquet ranks lower than a 1,200 ден teddy, and the other way round).
        score += 40 - 28 * Math.Abs(Math.Log(Math.Max(ratio, 0.01) / TargetShare));
        return score;
    }

    private static bool SharesType(Product a, Product b, ISet<string> types) =>
        a.Categories.Any(cat => types.Contains(cat) && b.Categories.Contains(cat));
}
