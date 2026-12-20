using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// Picks which small gifts to offer next to a bigger one, and in which size.
//
// Three places, three jobs:
//   Page  – product page "Make it a set": the owner's add-ons only (up to 9), best fit first.
//   Sheet – right after adding to the bag: the owner's add-ons only, 3, sized to the gift.
//   Bag   – the bag page: other products only, never add-ons (those were offered on the product
//           page and right after adding). Related to the order and small next to the whole bag.
//
// "Sized to the gift": an add-on should feel like a natural extra, around a quarter to a third of
// the gift's price. A 3,500 ден bouquet is offered the pricier extras (a big teddy, the better
// chocolates); a 1,200 ден one the smaller ones. Add-ons with sizes always start at their smallest size.
//
// Also counts: the owner's pins for this product (always first) and exclusions (never), a matching
// tag or occasion (more than the exact price), bought together in real orders, popular lately.
// The same kind as the gift counts a little against; two of the same kind in a row need a clear lead.
// An add-on bought alone (a teddy) is offered something to go with it: a flower of about its price,
// and every other extra, a different kind first and its own kind last.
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
        // What the customer actually pays for the gift (the size they picked); in the bag, the bag's
        // subtotal. Null = the lowest prices.
        decimal? MainPrice = null);

    public sealed record Pick(Product Product, decimal Price, string? Size, int OrderedTogether, double Score);

    /// <summary>The share of the gift's price an add-on feels right at.</summary>
    public const double TargetShare = 0.3;
    /// <summary>
    /// Right after adding (and in the bag), an add-on may cost up to 75% of the gift, or up to this
    /// much whatever the gift costs: next to a 400 ден rose, a 450 ден teddy is welcome.
    /// </summary>
    public const decimal SmallFloor = 600;
    /// <summary>A teddy bought alone is offered a flower of about its own price, up to 1.5×.</summary>
    public const double PairCap = 1.5;
    private const double Pinned = 10_000;
    /// <summary>In the bag, a suggestion may cost up to 70% of the bag, or up to this much for a small bag.</summary>
    public const decimal BagFloor = 1200;
    public const decimal BagShare = 0.7m;

    public static IReadOnlyList<Pick> Rank(Input input, int take)
    {
        if (input.Mains.Count == 0 || take <= 0) return [];

        var mainIds = input.Mains.Select(m => m.Id).ToHashSet();
        var bagTotal = input.MainPrice is > 0 ? input.MainPrice.Value
            : input.Mains.Sum(m => ProductPricing.Summarize(m, input.Sale).LowestPrice);
        var mainPrices = input.Mains.ToDictionary(
            m => m.Id,
            m => input.Mains.Count == 1 && input.MainPrice is > 0 ? input.MainPrice.Value : ProductPricing.Summarize(m, input.Sale).LowestPrice);

        var scored = new List<Pick>();
        foreach (var c in input.Candidates)
        {
            if (c.SoldOut || mainIds.Contains(c.Id) || c.Images.Count == 0) continue;
            // The bag offers other products; the add-ons had their turn on the product page.
            if (input.Mode == Mode.Bag && c.IsAddon) continue;
            // Outside the bag page, only the owner's add-ons, except when the gift itself is an
            // add-on (a teddy bought alone): then a flower or a small gift goes with it.
            if (!c.IsAddon && input.Mode != Mode.Bag && !input.Mains.Any(m => m.IsAddon)) continue;
            // The owner said "don't offer this with that product".
            if (input.Mains.Any(m => m.AddonExcludedIds.Contains(c.Id))) continue;
            var options = Options(c, input.Sale);
            if (options.Count == 0) continue;

            Pick? best = null;
            foreach (var m in input.Mains)
            {
                var co = input.OrderedTogether.TryGetValue((m.Id, c.Id), out var n) ? n : 0;
                var mainPrice = mainPrices[m.Id];
                // Always the smallest size ("from 230 ден"): a bigger gift is matched with a
                // pricier extra, never pushed to a bigger size of the same one. The customer can
                // still pick another size themselves.
                var option = options.MinBy(o => o.Price);
                var s = input.Mode == Mode.Bag
                    ? BagScore(m, bagTotal, c, option.Price, co, input)
                    : Score(m, mainPrice, c, option.Price, co, input);
                if (s is not null && (best is null || s > best.Score)) best = new Pick(c, option.Price, option.Size, co, s.Value);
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

        var pairing = main.IsAddon && !c.IsAddon;
        var share = pairing ? 1.0 : TargetShare;
        if (pairing)
        {
            // A teddy bought alone: a flower or small gift of about its price, related to it.
            if (ratio > PairCap) return null;
            if (occasions == 0 && tags == 0 && together == 0) return null;
        }
        else if (c.IsAddon && main.IsAddon)
        {
            // An extra viewed on its own (a mini bouquet in a box): every other extra is still
            // offered, only the order changes (below): a different kind first (chocolates, a
            // teddy), about its own price next, the same kind and much pricier ones last.
            share = 1.0;
        }
        else if (c.IsAddon)
        {
            // The owner marked it as an extra, so it is always offered; being the same kind as
            // the gift (a mini bouquet next to a bouquet) only moves it down a little, below.
            // The product page shows the owner's whole set: price only decides the order there.
            // Right after adding and in the bag, an extra stays clearly smaller than the gift
            // (75%), with a floor so small gifts can still get a teddy.
            if (input.Mode != Mode.Page && price > Math.Max(mainPrice * 0.75m, SmallFloor)) return null;
        }
        else
        {
            // Bag page only: related (same occasion, tags or bought together) and clearly
            // smaller than the gift: "something small", not a second main gift.
            if (ratio > 0.4) return null;
            if (occasions == 0 && tags == 0 && together == 0) return null;
        }

        double score = c.IsAddon || pairing ? 100 : 0;
        if (sameKind) score -= main.IsAddon && c.IsAddon ? 45 : c.IsAddon ? 15 : 25;
        // What it's for beats the exact price: a matching tag ("18", "за него", "бебе") counts most.
        score += Math.Min(occasions, 3) * 10;
        score += Math.Min(tags, 3) * 20;
        score += Math.Min(together, 4) * 25;
        score += Math.Min(input.RecentOrders.TryGetValue(c.Id, out var recent) ? recent : 0, 10) * 2;
        if (c.IsTrending) score += 4;
        // Price fit: best at about a third of the gift (or about the same price when pairing),
        // falling off either way.
        score += 30 - 20 * Math.Abs(Math.Log(Math.Max(ratio, 0.01) / share));
        return score;
    }

    // The bag page: another product that goes with the order (same occasion, tags or bought
    // together), small next to the whole bag. Cheaper and better related first; the same kind
    // as what's in the bag a little lower, so the row isn't a second bouquet.
    private static double? BagScore(Product main, decimal bagTotal, Product c, decimal price, int together, Input input)
    {
        if (main.AddonExcludedIds.Contains(c.Id)) return null;
        if (price > Math.Max(bagTotal * BagShare, BagFloor)) return null;
        var types = input.ProductTypeCategories;
        var occasions = main.Categories.Intersect(c.Categories).Count(cat => !types.Contains(cat));
        var tags = main.Tags.Intersect(c.Tags, StringComparer.OrdinalIgnoreCase).Count();
        if (occasions == 0 && tags == 0 && together == 0) return null;

        double score = 50;
        if (SharesType(main, c, types)) score -= 15;
        score += Math.Min(occasions, 3) * 10;
        score += Math.Min(tags, 3) * 20;
        score += Math.Min(together, 4) * 25;
        score += Math.Min(input.RecentOrders.TryGetValue(c.Id, out var recent) ? recent : 0, 10) * 2;
        if (c.IsTrending) score += 4;
        // Best at about a third of the bag, falling off either way.
        var ratio = bagTotal > 0 ? (double)(price / bagTotal) : 1;
        score += 30 - 20 * Math.Abs(Math.Log(Math.Max(ratio, 0.01) / TargetShare));
        return score;
    }

    private static bool SharesType(Product a, Product b, ISet<string> types) =>
        a.Categories.Any(cat => types.Contains(cat) && b.Categories.Contains(cat));
}
