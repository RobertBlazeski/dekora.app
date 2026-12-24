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
        decimal? MainPrice = null,
        // Occasion categories coming up now (Seasons): a small lift for gifts for them.
        ISet<string>? InSeason = null,
        // How much is left to free delivery: an extra that gets there moves up (bag and after adding).
        decimal? FreeDeliveryLeft = null,
        // candidateId -> (times shown, times added) from the shop's own suggestions, last 90 days.
        IReadOnlyDictionary<Guid, (int Shown, int Added)>? Stats = null,
        // candidateId -> approved reviews (average stars, how many).
        IReadOnlyDictionary<Guid, (double Avg, int Count)>? Ratings = null);

    public sealed record Pick(Product Product, decimal Price, string? Size, int OrderedTogether, double Score);

    /// <summary>
    /// The share of the gift's price an add-on feels best at. Anything from about a quarter to two
    /// thirds of the gift is a comfortable extra (PriceFit); the middle wins a little. Aiming lower
    /// (a third) kept offering the cheapest teddy instead of the nicer middle ones.
    /// </summary>
    public const double TargetShare = 0.45;
    /// <summary>In the bag, another product feels best at about a third of the bag.</summary>
    public const double BagTarget = 0.35;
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
            // A teddy is already there (alone or in a box): a second teddy is no "something to go with it" (unless the
            // owner pinned it to that product herself).
            if (ProductTraits.IsBearProduct(c) && input.Mains.Any(ProductTraits.HasBear)
                && !input.Mains.Any(m => m.AddonProductIds.Contains(c.Id))) continue;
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

        // The owner's own "first" picks keep their order at the front.
        var result = scored.Where(p => p.Score >= Pinned - 1000).OrderByDescending(p => p.Score).Take(take).ToList();
        var pool = scored.Except(result).OrderByDescending(p => p.Score).ToList();

        // Then rounds of one per kind (a chocolate, a teddy, a flower...), kinds in order of their
        // best match. Each later round takes the same mix again at a different price: a 1,000 ден
        // bouquet may still get a 3,000 ден teddy, after the one that fits its price best.
        var types = input.ProductTypeCategories;
        string KindOf(Product p) => p.Categories.FirstOrDefault(types.Contains) ?? "";
        var byKind = pool.GroupBy(p => KindOf(p.Product)).ToDictionary(g => g.Key, g => g.ToList());
        var kindOrder = byKind.OrderByDescending(k => k.Value[0].Score).Select(k => k.Key).ToList();
        var taken = new Dictionary<string, List<decimal>>();
        while (result.Count < take && byKind.Values.Any(v => v.Count > 0))
        {
            foreach (var kind in kindOrder)
            {
                if (result.Count >= take) break;
                var list = byKind[kind];
                if (list.Count == 0) continue;
                var prices = taken.GetValueOrDefault(kind) ?? [];
                // Best score first; one at a price already shown of this kind (a second 550 ден
                // teddy) waits a little, so each round brings another price level, without jumping
                // to the cheapest or the biggest one.
                var next = list
                    .Select(p => (Pick: p, Adjusted: p.Score - (prices.Any(x => Math.Abs(Math.Log((double)Math.Max(p.Price, 1) / (double)Math.Max(x, 1))) < 0.2) ? 5 : 0)))
                    .OrderByDescending(x => x.Adjusted).First().Pick;
                result.Add(next);
                list.Remove(next);
                (taken.TryGetValue(kind, out var l) ? l : taken[kind] = []).Add(next.Price);
            }
        }
        return result;
    }

    // Every size a customer can pick, with its price now (sale included). No sizes = one option.
    private static List<(string? Size, decimal Price)> Options(Product p, ActiveSale? sale)
    {
        if (p.SizesEnabled && p.Sizes.Count > 0)
            return p.Sizes
                .Select(s => ((string?)s.Name, ActiveSale.EffectiveDiscount(s.Price, s.DiscountedPrice, p, s.NoShopSale ? null : sale) ?? s.Price))
                .Where(o => o.Item2 > 0)
                .ToList();
        if (p.CustomSizeEnabled) return [(null, ProductPricing.Summarize(p, sale).LowestPrice)];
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
            // The owner marked it as an extra, so it is always offered, whatever its price or
            // size; being the same kind as the gift (a mini bouquet next to a bouquet) only moves
            // it down a little. Price decides the order (and the price levels, see Rank).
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
        score += Signals(c, price, input);
        score += SameColour(main, c);
        // Price fit: a comfortable range around the share (or about the same price when pairing).
        score += PriceFit(ratio, share);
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
        score += Signals(c, price, input);
        score += SameColour(main, c);
        var ratio = bagTotal > 0 ? (double)(price / bagTotal) : 1;
        score += PriceFit(ratio, BagTarget);
        return score;
    }

    // What every mode adds on top: the occasion coming up, reaching free delivery, what customers
    // actually added from these rows, and a small daily shuffle so near-ties take turns.
    private static double Signals(Product c, decimal price, Input input)
    {
        double s = 0;
        if (input.InSeason is { Count: > 0 } season && c.Categories.Any(season.Contains)) s += 12;
        if (input.FreeDeliveryLeft is { } left && price >= left)
            s += price <= left * 1.5m ? 22 : 8;
        if (input.Stats is not null && input.Stats.TryGetValue(c.Id, out var st) && st.Shown >= 20)
        {
            // Added per shown, smoothed, against a usual 5%: from −15 (ignored) to +20 (loved).
            var rate = (st.Added + 1.0) / (st.Shown + 20.0);
            s += Math.Clamp(10 * Math.Log(rate / 0.05), -15, 20);
        }
        s += Appeal(c, input);
        s += DailyJitter(c.Id);
        return s;
    }

    /// <summary>
    /// Up to 30 for the price: full marks from about 0.55× to 1.45× the target share (a gentle
    /// lean to the middle), then falling off, faster when pricier than when cheaper.
    /// </summary>
    public static double PriceFit(double ratio, double target)
    {
        ratio = Math.Max(ratio, 0.01);
        double lo = target * 0.55, hi = target * 1.45;
        if (ratio < lo) return 26 - 12 * Math.Log(lo / ratio);
        if (ratio > hi) return 26 - 20 * Math.Log(ratio / hi);
        return 30 - 4 * Math.Abs(Math.Log(ratio / target)) / Math.Log(1.45);
    }

    /// <summary>
    /// How good the gift itself is, apart from fitting: the owner's own "★ Top pick" and "Most
    /// ordered", the stars customers gave it, and a full set of photos. Before there are sales,
    /// the owner's picks decide which of six similar teddies goes first.
    /// </summary>
    private static double Appeal(Product c, Input input) => Quality(c, input.Ratings);

    /// <summary>The same "how good is it" score, for anyone choosing between similar gifts (GiftVersions).</summary>
    public static double Quality(Product c, IReadOnlyDictionary<Guid, (double Avg, int Count)>? ratings)
    {
        double s = 0;
        if (c.IsTrending) s += 14;
        if (c.IsFeatured) s += 10;
        if (ratings is not null && ratings.TryGetValue(c.Id, out var r) && r.Count > 0)
            s += (r.Avg - 4) * 6 + Math.Min(r.Count, 10) * 1.2;
        if (c.Images.Count >= 3) s += 3;
        return s;
    }

    private static readonly string[] Colours =
        ["црвен", "розе", "розов", "бел", "плав", "кафен", "крем", "црн", "жолт", "зелен", "виолет", "љубич", "злат", "сребр", "портокал"];

    /// <summary>A matching colour in the names (a red bouquet with the red teddy): +8.</summary>
    private static double SameColour(Product main, Product c)
    {
        static HashSet<string> Of(string name)
        {
            var words = name.ToLowerInvariant().Split([' ', ',', '-', '&', '(', ')'], StringSplitOptions.RemoveEmptyEntries);
            return Colours.Where(col => words.Any(w => w.StartsWith(col))).ToHashSet();
        }
        var a = Of(main.Name);
        return a.Count > 0 && Of(c.Name).Overlaps(a) ? 8 : 0;
    }

    // Same for everyone all day (so the page doesn't change between visits), different tomorrow.
    private static double DailyJitter(Guid id)
    {
        var day = DateOnly.FromDateTime(DateTime.UtcNow).DayNumber;
        uint h;
        unchecked { h = (uint)id.GetHashCode() ^ ((uint)day * 2654435761u); }
        unchecked { h = (h ^ (h >> 16)) * 0x45d9f3b; h ^= h >> 16; }
        return (h % 1000) / 1000.0 * 6 - 3;
    }

    private static bool SharesType(Product a, Product b, ISet<string> types) =>
        a.Categories.Any(cat => types.Contains(cat) && b.Categories.Contains(cat));
}
