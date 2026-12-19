using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// Picks what the "Complete the gift" row offers next to what's in the bag.
//
// The idea: something small that makes the gift bigger, never a second main gift. So a bouquet
// is offered a teddy or chocolates, not another bouquet, and never something pricier than itself.
//
// Order of preference:
//   1. Add-ons the owner pinned on the product, in the owner's order.
//   2. Products marked as add-ons, ranked by fit.
//   3. If there aren't enough add-ons: smaller products of a different kind for the same occasion.
//
// Fit = same occasion or tags, bought together in real orders before, popular lately, and
// comfortably cheaper than the main gift. Same kind of product as the main gift counts against.
public static class AddonRanker
{
    public sealed record Input(
        IReadOnlyList<Product> Mains,
        IReadOnlyList<Product> Candidates,
        ISet<string> ProductTypeCategories,
        // (mainId, candidateId) -> number of orders that had both.
        IReadOnlyDictionary<(Guid Main, Guid Candidate), int> OrderedTogether,
        // candidateId -> number of recent orders that had it.
        IReadOnlyDictionary<Guid, int> RecentOrders,
        ActiveSale? Sale,
        // The bag page: besides add-ons, any related gift up to the price of what's in the bag
        // (same kind allowed, ranked lower), to suggest a little more for the order.
        bool Wide = false);

    public sealed record Pick(Product Product, decimal Price, int OrderedTogether, double Score);

    private const double Pinned = 10_000;

    public static IReadOnlyList<Pick> Rank(Input input, int take)
    {
        if (input.Mains.Count == 0 || take <= 0) return [];

        var mainIds = input.Mains.Select(m => m.Id).ToHashSet();
        var mainPrices = input.Mains.ToDictionary(m => m.Id, m => ProductPricing.Summarize(m, input.Sale).LowestPrice);

        var scored = new List<Pick>();
        foreach (var c in input.Candidates)
        {
            if (c.SoldOut || mainIds.Contains(c.Id) || c.Images.Count == 0) continue;
            var price = ProductPricing.Summarize(c, input.Sale).LowestPrice;
            if (price <= 0) continue;

            double? best = null;
            var together = 0;
            foreach (var m in input.Mains)
            {
                var co = input.OrderedTogether.TryGetValue((m.Id, c.Id), out var n) ? n : 0;
                var s = Score(m, mainPrices[m.Id], c, price, co, input);
                if (s is null) continue;
                if (best is null || s > best) best = s;
                together = Math.Max(together, co);
            }
            if (best is { } score) scored.Add(new Pick(c, price, together, score));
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
            // An add-on of the same kind is only offered if people really buy them together,
            // and never one that costs more than the gift itself (pin it to override).
            if (sameKind && together == 0) return null;
            if (ratio > 1) return null;
        }
        else if (input.Wide)
        {
            // Bag page: related (same occasion, tags or bought together) and not pricier.
            if (ratio > 1) return null;
            if (occasions == 0 && tags == 0 && together == 0) return null;
        }
        else
        {
            // Without the add-on mark, only gifts at most half the price, of another kind for the same
            // occasion (or that people really ordered together).
            if (sameKind || ratio > 0.5) return null;
            if (occasions == 0 && tags == 0 && together == 0) return null;
        }

        double score = c.IsAddon ? 100 : 0;
        if (sameKind && !c.IsAddon) score -= 25;
        score += Math.Min(occasions, 3) * 12;
        score += Math.Min(tags, 3) * 6;
        score += Math.Min(together, 4) * 25;
        score += Math.Min(input.RecentOrders.TryGetValue(c.Id, out var recent) ? recent : 0, 10) * 2;
        if (c.IsTrending) score += 5;
        score += ratio switch
        {
            <= 0.35 => 20,
            <= 0.6 => 12,
            <= 0.75 => 4,
            <= 1 => -10,
            _ => -60,
        };
        return score;
    }

    private static bool SharesType(Product a, Product b, ISet<string> types) =>
        a.Categories.Any(cat => types.Contains(cat) && b.Categories.Contains(cat));
}
