using System.Text.RegularExpressions;
using Dekora.Api.Entities;

namespace Dekora.Api.Services;

// What a gift is made of, worked out from its name, categories and description unless the owner
// set it in the editor: colour family (red, pink, gold, beige, blue), roses, a teddy, sweets, and a
// teddy's size. Used by GiftVersions and the bag suggestion so pairings always suit each other.
public static class ProductTraits
{
    private const RegexOptions Opt = RegexOptions.IgnoreCase | RegexOptions.CultureInvariant;
    private static readonly Regex Roses = new(@"(?<!\p{L})(рози|роза|ружи|ружа|розички)(?!\p{L})", Opt);
    private static readonly Regex Bear = new(@"(?<!\p{L})(мече|мечето|мечиња|мечка|плишан\w*)(?!\p{L})", Opt);
    private static readonly Regex Sweets = new(@"ferrero|raffaello|kinder|bueno|nutella|milka|toblerone|фереро|рафаело|киндер|чоколад|бонбон", Opt);
    private static readonly Regex Size = new(@"(\d+(?:[.,]\d+)?)\s*(цм|см|cm|м|m)(?!\p{L})", Opt);

    public static bool IsBearProduct(Product p) =>
        p.Categories.Contains("Мечиња") && !p.Categories.Contains("Букети") && !p.Categories.Contains("Кутии")
        && !Roses.IsMatch(p.Name);

    public static bool HasBear(Product p) => p.HasBear ?? (IsBearProduct(p) || Bear.IsMatch(p.Name));
    // Said in the name or description: "Букет со Киндер" or "...со козметика Balea" have none.
    public static bool HasRoses(Product p) => p.HasRoses ?? (Roses.IsMatch(p.Name) || Roses.IsMatch(p.Description));
    public static bool HasSweets(Product p) => p.HasSweets ?? (Sweets.IsMatch(p.Name) || p.Categories.Contains("Слатки подароци"));

    /// <summary>A teddy's height in cm from its name ("1.6м" → 160, "40цм" → 40), else null.</summary>
    public static int? BearCm(Product p)
    {
        if (!IsBearProduct(p)) return null;
        var m = Size.Match(p.Name);
        if (!m.Success) return null;
        var n = double.Parse(m.Groups[1].Value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture);
        var unit = m.Groups[2].Value.ToLowerInvariant();
        return (int)Math.Round(unit is "м" or "m" ? n * 100 : n);
    }

    /// <summary>Colour family of a gift: red, pink, purple, gold, beige, blue, brown, cream, or null.</summary>
    public static string? ColorFamily(Product p)
    {
        if (!string.IsNullOrWhiteSpace(p.ColorFamily)) return p.ColorFamily.Trim().ToLowerInvariant();
        var n = p.Name.ToLowerInvariant();
        // Before the rest: "Виолетов букет" has roses but isn't red (it got a red teddy).
        if (Has(n, "виолет", "лила", "љубичаст", "пурпур", "лаванд", "purple", "lilac")) return "purple";
        if (Has(n, "розе", "розов", "розев", "pink", "фуксија")) return "pink";
        if (Has(n, "кафен")) return "brown";
        if (Has(n, "крем", "бел", "слонова")) return "cream";
        if (Has(n, "беж")) return "beige";
        if (Has(n, "плав", "син", "небесн")) return "blue";
        if (Has(n, "црвен", "бордо")) return "red";
        if (Has(n, "злат", "кралск")) return "gold";
        if (Has(n, "срце", "валентајн")) return "red";
        if (IsBearProduct(p)) return "cream";
        return HasRoses(p) ? "red" : null;
    }

    private static bool Has(string name, params string[] stems) =>
        name.Split([' ', ',', '-', '&'], StringSplitOptions.RemoveEmptyEntries).Any(w => stems.Any(w.StartsWith));

    /// <summary>How many roses a size has: the owner's number, else "25 рози" in the size's name or
    /// description, or a bare "25" on a rose product. "3 букети" or "5 пралини" is not a rose count.</summary>
    public static int? RoseCountOf(ProductSize s, Product p)
    {
        if (s.RoseCount is > 0) return s.RoseCount;
        if (!HasRoses(p)) return null;
        foreach (var text in new[] { s.Name, s.Description })
        {
            if (string.IsNullOrWhiteSpace(text)) continue;
            // A number followed by a rose word, or a number on its own (or before a comma:
            // "5, со Raffaello" is still 5 roses). Any other word after the number means it counts
            // something else.
            var m = Regex.Match(text.Trim(), @"^(\d{1,4})\s*(?:(?:рози|ружи|роза|ружа|ruzi|rozi|roses?|trëndafila?)\b.*|[,.].*)?$", Opt);
            if (m.Success && int.TryParse(m.Groups[1].Value, out var n) && n > 0) return n;
        }
        return null;
    }
}

// The three versions on the product page, "Направете го посебен": Само ова (the gift alone),
// Со додаток (one well-matched small gift), Голем гест (a bigger one). Rules (owner's brief):
//  • colours suit each other; never roses added to roses; never a teddy added to a teddy;
//  • nothing sold out or without a photo; no good match means fewer versions, or none;
//  • a teddy gets sweets, then a bouquet in its colour;
//  • a gift with roses and a teddy gets something without either (sweets, cosmetics);
//  • a gift with roses gets a 40 cm teddy in a suiting colour, then the 1 m one (the 1.6 m one
//    only when it reaches free delivery and costs at most 2.5× the gift); under 700 ден, one version;
//  • the owner's own add-ons for this product (AddonProductIds) go first.
public static class GiftVersions
{
    public sealed record Version(string Key, IReadOnlyList<Product> Items);

    // Which teddy colours suit a gift's colour, best first. Nothing outside the list is offered:
    // a pink gift gets a pink teddy, else beige, else cream/white, never red.
    private static readonly Dictionary<string, string[]> TeddyColours = new()
    {
        ["red"] = ["red", "cream", "beige"],
        ["pink"] = ["pink", "beige", "cream"],
        ["gold"] = ["brown", "beige", "cream"],
        ["beige"] = ["beige", "cream", "brown"],
        ["cream"] = ["cream", "beige", "pink"],
        ["brown"] = ["brown", "beige", "cream"],
        ["blue"] = ["blue", "cream", "beige"],
        ["purple"] = ["cream", "beige"],
    };
    // A colour we don't know gets only the calm teddies.
    private static readonly string[] CalmTeddies = ["cream", "beige"];

    /// <summary>How well a teddy's colour suits the gift: 3 best, 2, 1, 0 = doesn't suit.</summary>
    public static int TeddyFit(string giftFamily, string? teddyFamily)
    {
        var l = TeddyColours.GetValueOrDefault(giftFamily, CalmTeddies);
        var i = Array.IndexOf(l, teddyFamily ?? "cream");
        return i < 0 ? 0 : 3 - i;
    }

    public static IReadOnlyList<Version> For(Product main, decimal mainPrice, IReadOnlyList<Product> all, ActiveSale? sale, decimal? freeDeliveryOver,
        Func<Product, double>? quality = null)
    {
        quality ??= _ => 0;
        decimal Price(Product p) => ProductPricing.Summarize(p, sale).LowestPrice;
        var pool = all.Where(p => p.Id != main.Id && !p.SoldOut && p.Images.Count > 0 && !main.AddonExcludedIds.Contains(p.Id) && Price(p) > 0).ToList();
        // A bouquet never gets another bouquet ("Букет со Киндер" counts as sweets, but it's a bouquet).
        if (main.Categories.Contains("Букети")) pool = pool.Where(p => !p.Categories.Contains("Букети")).ToList();
        Product? Best(IEnumerable<Product> c) => c.OrderByDescending(quality).ThenByDescending(p => p.Images.Count).FirstOrDefault();

        // The owner's own choice wins.
        var pins = main.AddonProductIds.Select(id => pool.FirstOrDefault(p => p.Id == id)).Where(p => p is not null).Cast<Product>().ToList();
        if (pins.Count > 0)
        {
            var v = new List<Version> { new("small", [pins[0]]) };
            if (pins.Count > 1 && mainPrice >= 700) v.Add(new("big", [pins[1]]));
            return v;
        }

        var family = ProductTraits.ColorFamily(main) ?? "red";
        bool Suits(Product p)
        {
            var f = ProductTraits.ColorFamily(p);
            return f is null || f == family || f is "cream" or "beige" || family is "cream" or "beige" || (family == "gold" && f is "brown" or "red");
        }

        // The teddy of about this size whose colour suits the gift best (see TeddyColours).
        Product? Teddy(int cm) => pool
            .Where(p => ProductTraits.IsBearProduct(p) && ProductTraits.BearCm(p) is { } s && Math.Abs(s - cm) <= cm * 0.15
                && TeddyFit(family, ProductTraits.ColorFamily(p)) > 0)
            .OrderByDescending(p => TeddyFit(family, ProductTraits.ColorFamily(p)))
            .ThenByDescending(quality).ThenByDescending(p => p.Images.Count)
            .FirstOrDefault();

        var result = new List<Version>();
        if (ProductTraits.IsBearProduct(main))
        {
            // A teddy: something sweet, then a bouquet in a suiting colour (the teddy's own colour
            // first; cream and white teddies suit any). A small teddy gets a small bouquet instead.
            var bearColour = ProductTraits.ColorFamily(main) ?? "cream";
            int Fit(Product p)
            {
                var f = ProductTraits.ColorFamily(p);
                if (f == bearColour) return 3;
                if (bearColour is "cream" or "beige" || f is "cream" or "beige" or null) return 2;
                if (bearColour == "pink" && f == "red" || bearColour == "brown" && f is "red" or "gold" || bearColour == "red" && f == "pink") return 1;
                return 0;
            }
            Product? Bouquet(decimal min, decimal max) => pool
                .Where(p => p.Categories.Contains("Букети") && !ProductTraits.HasBear(p) && Fit(p) > 0 && Price(p) >= min && Price(p) <= max)
                .OrderByDescending(Fit).ThenByDescending(quality).ThenByDescending(p => p.Images.Count).FirstOrDefault();
            if (mainPrice < 500)
            {
                var mini = Bouquet(0, Math.Max(mainPrice * 1.8m, 600));
                if (mini is not null) result.Add(new("small", [mini]));
                return result;
            }
            var sweets = Best(pool.Where(p => ProductTraits.HasSweets(p) && !ProductTraits.HasBear(p) && Price(p) <= Math.Max(mainPrice * 2, 1200)));
            if (sweets is not null) result.Add(new("small", [sweets]));
            var floor = Math.Max(sweets is null ? 0 : Price(sweets) + 1, mainPrice * 0.4m);
            // A big teddy (1 m and up) is the gift: the bouquet goes with it at about half its
            // price (the heart bouquet next to the 1,6 m teddy, not the 3.600 one).
            var bigTeddy = mainPrice >= 2000;
            var bouquet = bigTeddy
                ? pool.Where(p => p.Categories.Contains("Букети") && !ProductTraits.HasBear(p) && Fit(p) > 0 && Price(p) >= floor && Price(p) <= mainPrice * 0.65m)
                    .OrderByDescending(Fit).ThenBy(p => Math.Abs(Price(p) - mainPrice * 0.5m)).ThenByDescending(quality).FirstOrDefault()
                : Bouquet(floor, Math.Max(mainPrice * 1.5m, 1500));
            if (bouquet is not null && bouquet.Id != sweets?.Id) result.Add(new(result.Count == 0 ? "small" : "big", [bouquet]));
            return result;
        }

        if (ProductTraits.HasBear(main))
        {
            // Already roses and a teddy: something with neither (sweets, cosmetics), not dearer than the gift.
            var other = Best(pool.Where(p => !ProductTraits.HasRoses(p) && !ProductTraits.HasBear(p) && !ProductTraits.IsBearProduct(p) && Price(p) <= mainPrice));
            if (other is not null) result.Add(new("small", [other]));
            return result;
        }

        // Roses (or another gift): a suiting 40 cm teddy, then the 1 m one.
        var small = Teddy(40);
        if (small is not null) result.Add(new("small", [small]));
        if (mainPrice >= 700)
        {
            var big = Teddy(100);
            var huge = Teddy(160);
            if (huge is not null && freeDeliveryOver is > 0 && big is not null
                && mainPrice + Price(big) < freeDeliveryOver && mainPrice + Price(huge) >= freeDeliveryOver && Price(huge) <= mainPrice * 2.5m)
                big = huge;
            if (big is not null) result.Add(new("big", [big]));
        }
        return result;
    }

    /// <summary>The kind of thing a product is, for mixing lists and for "Смени".</summary>
    public static string KindOf(Product p) =>
        ProductTraits.IsBearProduct(p) ? "bear"
        : ProductTraits.HasRoses(p) && ProductTraits.HasBear(p) ? "roses+bear"
        : ProductTraits.HasSweets(p) ? "sweets"
        : ProductTraits.HasRoses(p) ? "roses"
        : p.Categories.FirstOrDefault() ?? "other";

    /// <summary>What a product looks like in a list: a teddy (also a teddy holding a rose heart),
    /// a bouquet, a box, sweets or something else.</summary>
    public static string LooksLike(Product p)
    {
        var c = p.Categories;
        if (c.Contains("Мечиња") && !c.Contains("Букети") && !c.Contains("Кутии")) return "bear";
        if (c.Contains("Букети")) return "bouquet";
        if (c.Contains("Кутии")) return "box";
        if (ProductTraits.HasSweets(p)) return "sweets";
        return c.FirstOrDefault() ?? "other";
    }

    /// <summary>Keeps the given order but never puts two of the same kind side by side, and not
    /// two places apart either when something else can go between (six teddies picked in a row
    /// become teddy, bouquet, box, teddy…). Sold out goes last.</summary>
    public static List<Product> Mixed(IEnumerable<Product> ordered)
    {
        var left = ordered.OrderBy(p => p.SoldOut).ToList();
        var result = new List<Product>(left.Count);
        while (left.Count > 0)
        {
            var a = result.Count > 0 ? LooksLike(result[^1]) : null;
            var b = result.Count > 1 ? LooksLike(result[^2]) : null;
            var next = left.FirstOrDefault(p => !p.SoldOut && LooksLike(p) != a && LooksLike(p) != b)
                ?? left.FirstOrDefault(p => !p.SoldOut && LooksLike(p) != a)
                ?? left[0];
            result.Add(next);
            left.Remove(next);
        }
        return result;
    }

    public sealed record SwapGroup(string Key, IReadOnlyList<IReadOnlyList<Product>> Options);

    /// <summary>"Смени" on something in the set: the same kind of thing at a similar price, something
    /// bigger, and for a teddy, a smaller teddy with sweets. Everything still follows the set's rules
    /// (colours suit the gift, nothing sold out, nothing already in the set).</summary>
    public static IReadOnlyList<SwapGroup> Swap(Product main, Product item, IReadOnlyList<Product> all, ActiveSale? sale,
        ISet<Guid> inSet, Func<Product, double>? quality = null)
    {
        quality ??= _ => 0;
        decimal Price(Product p) => ProductPricing.Summarize(p, sale).LowestPrice;
        var family = ProductTraits.ColorFamily(main) ?? "red";
        Func<Product, int> Fit = p =>
        {
            var f = ProductTraits.ColorFamily(p);
            if (f == family) return 3;
            if (f is null or "cream" or "beige" || family is "cream" or "beige") return 2;
            if (family == "gold" && f is "brown" or "red" || family == "red" && f == "pink") return 1;
            return 0;
        };
        var pool = all.Where(p => p.Id != main.Id && p.Id != item.Id && !inSet.Contains(p.Id) && !p.SoldOut && p.Images.Count > 0
            && !main.AddonExcludedIds.Contains(p.Id) && Price(p) > 0).ToList();
        // Never roses to roses, never a teddy to a teddy… unless what's being changed already is
        // one (a mini bouquet with a teddy next to a big teddy: the other mini bouquets are fine).
        if (ProductTraits.HasRoses(main) && !ProductTraits.HasRoses(item)) pool = pool.Where(p => !ProductTraits.HasRoses(p)).ToList();
        if (ProductTraits.HasBear(main) && !ProductTraits.HasBear(item)) pool = pool.Where(p => !ProductTraits.HasBear(p)).ToList();
        // …and never a bouquet to a bouquet ("Букет со Киндер" is sweets, but still a bouquet).
        if (main.Categories.Contains("Букети") && !item.Categories.Contains("Букети")) pool = pool.Where(p => !p.Categories.Contains("Букети")).ToList();

        var kind = KindOf(item);
        var price = Price(item);

        // A teddy: every teddy, by size (1,6 м, 1 м, 40 см, 30 см), so a bigger or smaller one is
        // one tap away. The current one stays in its row (marked on the page); matching colours first.
        var bearGroups = new List<SwapGroup>();
        if (ProductTraits.IsBearProduct(item) && ProductTraits.BearCm(item) is not null)
        {
            var bears = all.Where(p => ProductTraits.IsBearProduct(p) && ProductTraits.BearCm(p) is not null
                    && (p.Id == item.Id || (p.Id != main.Id && !inSet.Contains(p.Id) && !p.SoldOut && p.Images.Count > 0
                        && !main.AddonExcludedIds.Contains(p.Id) && Price(p) > 0)))
                .ToList();
            int BearFit(Product p) => ProductTraits.IsBearProduct(main) ? Fit(p) : TeddyFit(family, ProductTraits.ColorFamily(p));
            foreach (var size in bears.GroupBy(p => ProductTraits.BearCm(p)!.Value).OrderByDescending(g => g.Key))
                bearGroups.Add(new($"cm{size.Key}", size
                    .OrderByDescending(p => p.Id == item.Id).ThenByDescending(BearFit).ThenByDescending(quality).ThenBy(Price)
                    .Take(8).Select(p => (IReadOnlyList<Product>)[p]).ToList()));
        }
        // Teddies follow the colour list (pink gift: pink, beige, cream; never red).
        if (!ProductTraits.IsBearProduct(main))
        {
            pool = pool.Where(p => !ProductTraits.IsBearProduct(p) || TeddyFit(family, ProductTraits.ColorFamily(p)) > 0).ToList();
            var baseFit = Fit;
            Fit = p => ProductTraits.IsBearProduct(p) ? TeddyFit(family, ProductTraits.ColorFamily(p)) : baseFit(p);
        }
        // What it is, for "the same kind": a teddy, flowers (any bouquet or box, with a teddy in it
        // or not: "Букет во облик на срце" and "Мини букет со мече" stand in for each other),
        // sweets, or else its first category.
        static string Group(Product p) =>
            // A teddy holding a rose heart is still a teddy, not flowers.
            ProductTraits.IsBearProduct(p) || (p.Categories.Contains("Мечиња") && !p.Categories.Contains("Букети") && !p.Categories.Contains("Кутии")) ? "bear"
            : p.Categories.Contains("Букети") || p.Categories.Contains("Кутии") || ProductTraits.HasRoses(p) ? "flowers"
            : ProductTraits.HasSweets(p) ? "sweets"
            : p.Categories.FirstOrDefault() ?? "other";
        var group = Group(item);
        // The colour orders the choices; it never empties them (a pink teddy still gets offered
        // the red heart bouquet, after the pink and cream ones).
        var same = pool.Where(p => Group(p) == group).ToList();
        List<Product> Pick(decimal min, decimal max, int take) => same
            .Where(p => Price(p) >= min && Price(p) <= max)
            .OrderByDescending(p => Fit(p) > 0).ThenByDescending(p => KindOf(p) == kind).ThenByDescending(Fit)
            .ThenBy(p => Math.Abs(Price(p) - price)).ThenByDescending(quality)
            .Take(take).ToList();
        pool = pool.Where(p => Fit(p) > 0).ToList();

        var groups = new List<SwapGroup>(bearGroups);
        if (bearGroups.Count == 0)
        {
            var similar = Pick(price * 0.7m, price * 1.35m, 8);
            if (similar.Count > 0) groups.Add(new("similar", similar.Select(p => (IReadOnlyList<Product>)[p]).ToList()));
            var bigger = Pick(price * 1.35m + 1, price * 3.5m, 4);
            if (bigger.Count > 0) groups.Add(new("bigger", bigger.Select(p => (IReadOnlyList<Product>)[p]).ToList()));
            var smaller = Pick(price * 0.25m, price * 0.7m - 1, 4);
            if (smaller.Count > 0) groups.Add(new("smaller", smaller.Select(p => (IReadOnlyList<Product>)[p]).ToList()));
        }

        // A teddy and something sweet together, at about the price of what's being changed.
        if (kind == "bear" && !ProductTraits.HasSweets(main))
        {
            var sweets = pool.Where(p => KindOf(p) == "sweets" && Price(p) <= price).OrderByDescending(quality).Take(3).ToList();
            var pairs = new List<IReadOnlyList<Product>>();
            foreach (var sw in sweets)
            {
                var bear = same.Where(b => Fit(b) > 0 && Price(b) + Price(sw) >= price * 0.85m && Price(b) + Price(sw) <= price * 1.7m)
                    .OrderByDescending(Fit).ThenBy(b => Math.Abs(Price(b) + Price(sw) - price * 1.2m)).ThenByDescending(quality)
                    .FirstOrDefault(b => pairs.All(x => x[0].Id != b.Id));
                if (bear is not null) pairs.Add([bear, sw]);
                if (pairs.Count == 2) break;
            }
            if (pairs.Count > 0) groups.Add(new("pair", pairs));
        }
        return groups;
    }
}
