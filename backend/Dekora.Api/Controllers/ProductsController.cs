using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController(DekoraDbContext db, IWebHostEnvironment env, ILogger<ProductsController> logger, ITextTranslator translator, ShopSettingsService shopSettings, CustomerEmails customerEmails) : ControllerBase
{
    // Customers see the shop-wide sale folded into the prices; the owner's own views (signed in
    // as admin) see the product's real prices so editing never saves a sale price by accident.
    // Shown/added totals for the last 90 days (all suggestion rows together).
    private async Task<Dictionary<Guid, (int Shown, int Added)>> ShownAddedAsync(List<Guid> _)
    {
        var since = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-90));
        return (await db.SuggestionStats.AsNoTracking().Where(s => s.Date >= since)
                .GroupBy(s => s.ProductId)
                .Select(g => new { g.Key, Shown = g.Sum(x => x.Shown), Added = g.Sum(x => x.Added) })
                .ToListAsync())
            .ToDictionary(x => x.Key, x => (x.Shown, x.Added));
    }

    public record SuggestionEventsRequest(List<Guid>? Shown, Guid? Added);

    // The shop reports which suggestions a visitor saw and which one they added.
    [HttpPost("/api/suggestions/events")]
    [AllowAnonymous]
    [Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("events")]
    public async Task<IActionResult> SuggestionEvents(SuggestionEventsRequest r)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var shown = (r.Shown ?? []).Distinct().Take(12).ToList();
        var ids = shown.Append(r.Added ?? Guid.Empty).Where(x => x != Guid.Empty).Distinct().ToList();
        if (ids.Count == 0) return NoContent();
        var real = await db.Products.Where(p => ids.Contains(p.Id)).Select(p => p.Id).ToListAsync();
        var rows = await db.SuggestionStats.Where(s => s.Date == today && real.Contains(s.ProductId)).ToDictionaryAsync(s => s.ProductId);
        foreach (var id in real)
        {
            if (!rows.TryGetValue(id, out var row))
                db.SuggestionStats.Add(row = rows[id] = new SuggestionStat { Date = today, ProductId = id });
            if (shown.Contains(id)) row.Shown++;
            if (r.Added == id) row.Added++;
        }
        try { await db.SaveChangesAsync(); } catch (DbUpdateException) { /* two visitors at once: one count lost */ }
        return NoContent();
    }

    // Stable: keeps the given order inside "in season" and "the rest".
    private async Task<List<Product>> InSeasonFirstAsync(List<Product> products)
    {
        var rank = await SeasonRankAsync();
        if (rank.Count == 0) return products;
        return products.OrderBy(p => p.Categories.Select(c => rank.TryGetValue(c, out var r) ? r : int.MaxValue).DefaultIfEmpty(int.MaxValue).Min()).ToList();
    }

    // Occasion category name → 0 for the closest upcoming occasion, 1 for the next…
    private async Task<Dictionary<string, int>> SeasonRankAsync()
    {
        var names = await db.Categories.AsNoTracking().Where(c => !c.IsProductType).Select(c => c.Name).ToListAsync();
        return Seasons.Upcoming(names).Select((x, i) => (x.Category, i)).ToDictionary(x => x.Category, x => x.i);
    }

    // What's coming up, for the shop's "Наскоро: …" strip and the season row on the home page.
    [HttpGet("/api/season")]
    public async Task<ActionResult<object>> GetSeason()
    {
        var names = await db.Categories.AsNoTracking().Where(c => !c.IsProductType).Select(c => c.Name).ToListAsync();
        return Ok(Seasons.Upcoming(names).Select(x => new { category = x.Category, daysLeft = x.DaysLeft }).ToList());
    }

    private async Task<ActiveSale?> CustomerSaleAsync() =>
        User.IsInRole(Roles.Admin) ? null : ActiveSale.From(await shopSettings.GetAsync());

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ProductListItemDto>>> GetAll(
        [FromQuery] string? search, [FromQuery] string? category, [FromQuery] string? tag)
    {
        var query = db.Products.AsNoTracking().Include(p => p.Sizes).Include(p => p.Images).Where(p => !p.Unlisted).AsQueryable();

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(p => p.Categories.Contains(category));

        if (!string.IsNullOrWhiteSpace(tag))
            query = query.Where(p => p.Tags.Contains(tag));

        var products = await query.OrderByDescending(p => p.CreatedAt).ToListAsync();
        // The occasion coming up goes first (Valentine's gifts in January), newest first within.
        products = await InSeasonFirstAsync(products);

        // Search runs in memory (small catalogue) so it can match Cyrillic/Latin and all three
        // languages, including category translations; best matches first.
        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = SearchMatcher.Parse(search);
            var cats = (await db.Categories.AsNoTracking().ToListAsync()).GroupBy(c => c.Name).ToDictionary(g => g.Key, g => g.First());
            products = products
                .Select(p => (Product: p, Score: SearchMatcher.Score(q, p, cats)))
                .Where(x => x.Score > 0)
                .OrderByDescending(x => x.Score)
                .Select(x => x.Product)
                .ToList();
        }

        var sale = await CustomerSaleAsync();
        return Ok(products.Select(p => ToListItemDto(p, sale)).ToList());
    }

    // Owner-curated picks (see Product.IsTrending) for the homepage and product-page rails.
    [HttpGet("trending")]
    public async Task<ActionResult<IReadOnlyList<ProductListItemDto>>> GetTrending([FromQuery] int take = 12)
    {
        var products = await db.Products
            .AsNoTracking()
            .Include(p => p.Sizes)
            .Include(p => p.Images)
            .Where(p => p.IsTrending && !p.Unlisted)
            .OrderBy(p => p.TrendingOrder ?? int.MaxValue)
            .ThenByDescending(p => p.CreatedAt)
            .Take(take)
            .ToListAsync();
        products = GiftVersions.Mixed(await InSeasonFirstAsync(products));

        var sale = await CustomerSaleAsync();
        return Ok(products.Select(p => ToListItemDto(p, sale)).ToList());
    }

    // "Customers are also ordering" — primarily matches on shared category/tags (ranked by how
    // much overlap), fills any remaining slots with other shop products, and — only when there's
    // no category/tag match at all — falls back to the owner-curated bestsellers instead.
    [HttpGet("{id:guid}/also-ordered")]
    public async Task<ActionResult<IReadOnlyList<ProductListItemDto>>> GetAlsoOrdered(Guid id, [FromQuery] int take = 8)
    {
        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return Ok(Array.Empty<ProductListItemDto>());

        // Category/tag overlap can't be translated to SQL against the converted array columns,
        // so pull all other products and rank in-memory — fine at this catalog's scale.
        var others = await db.Products.AsNoTracking()
            .Include(p => p.Sizes)
            .Include(p => p.Images)
            .Where(p => p.Id != id && !p.IsAddon && !p.Unlisted)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        var matched = others
            .Select(p => (Product: p, Overlap: p.Categories.Count(c => product.Categories.Contains(c)) + p.Tags.Count(t => product.Tags.Contains(t))))
            .Where(x => x.Overlap > 0)
            .OrderByDescending(x => x.Overlap)
            .ThenByDescending(x => x.Product.CreatedAt)
            .Take(take)
            .Select(x => x.Product)
            .ToList();

        List<Product> filler;
        if (matched.Count == 0)
        {
            // No category/tag match anywhere in the catalog — show bestsellers instead.
            filler = others
                .Where(p => p.IsTrending)
                .OrderBy(p => p.TrendingOrder ?? int.MaxValue)
                .ThenByDescending(p => p.CreatedAt)
                .Take(take)
                .ToList();
        }
        else
        {
            var matchedIds = matched.Select(p => p.Id).ToHashSet();
            filler = others.Where(p => !matchedIds.Contains(p.Id)).Take(take - matched.Count).ToList();
        }

        var sale = await CustomerSaleAsync();
        var result = matched.Concat(filler).Select(p => ToListItemDto(p, sale)).ToList();
        return Ok(result);
    }

    // "Complete the gift": small things to add to what's in the bag (see AddonRanker).
    // for = the product(s) in the bag, exclude = anything else already there.
    [HttpGet("addons")]
    public async Task<ActionResult<IReadOnlyList<AddonSuggestionDto>>> GetAddons([FromQuery] string? @for, [FromQuery] string? exclude, [FromQuery] int take = 3, [FromQuery] string? mode = null, [FromQuery] decimal? price = null, [FromQuery] decimal? left = null)
    {
        static HashSet<Guid> Ids(string? csv) =>
            (csv ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).Take(30).ToHashSet();
        var mainIds = Ids(@for);
        var excluded = Ids(exclude);
        take = Math.Clamp(take, 1, 10);
        if (mainIds.Count == 0) return Ok(Array.Empty<AddonSuggestionDto>());

        var products = await db.Products.AsNoTracking()
            .Include(p => p.Sizes)
            .Include(p => p.Images)
            .Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .AsSplitQuery()
            .ToListAsync();
        var mains = products.Where(p => mainIds.Contains(p.Id)).ToList();
        var candidates = products.Where(p => !mainIds.Contains(p.Id) && !excluded.Contains(p.Id) && !p.Unlisted).ToList();
        var types = (await db.Categories.AsNoTracking().Where(c => c.IsProductType).Select(c => c.Name).ToListAsync()).ToHashSet();

        // Real orders: what was bought together with these products, and what sells lately.
        var orderIds = await db.OrderItems
            .Where(i => mainIds.Contains(i.ProductId) && i.Order!.Status != Enums.OrderStatus.Cancelled)
            .Select(i => i.OrderId).Distinct().ToListAsync();
        var pairs = orderIds.Count == 0 ? [] : await db.OrderItems
            .Where(i => orderIds.Contains(i.OrderId))
            .Select(i => new { i.OrderId, i.ProductId }).Distinct().ToListAsync();
        var together = new Dictionary<(Guid, Guid), int>();
        foreach (var order in pairs.GroupBy(p => p.OrderId))
        {
            var inOrder = order.Select(p => p.ProductId).ToHashSet();
            foreach (var m in inOrder.Where(mainIds.Contains))
                foreach (var c in inOrder.Where(x => x != m))
                    together[(m, c)] = together.GetValueOrDefault((m, c)) + 1;
        }
        var since = DateTimeOffset.UtcNow.AddDays(-180);
        var recent = await db.OrderItems
            .Where(i => i.Order!.CreatedAt >= since && i.Order.Status != Enums.OrderStatus.Cancelled)
            .GroupBy(i => i.ProductId)
            .Select(g => new { g.Key, Count = g.Select(i => i.OrderId).Distinct().Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);

        var ratings = await db.Reviews.AsNoTracking()
            .Where(r => r.Status == Enums.ReviewStatus.Approved)
            .GroupBy(r => r.ProductId)
            .Select(g => new { g.Key, Avg = g.Average(r => (double)r.Rating), Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => (x.Avg, x.Count));

        var sale = await CustomerSaleAsync();
        var picks = AddonRanker.Rank(new AddonRanker.Input(mains, candidates, types, together, recent, sale,
            mode switch { "bag" => AddonRanker.Mode.Bag, "page" => AddonRanker.Mode.Page, _ => AddonRanker.Mode.Sheet },
            price, (await SeasonRankAsync()).Keys.ToHashSet(), left is > 0 ? left : null,
            await ShownAddedAsync(mains.Select(m => m.Id).ToList()), ratings), take);
        return Ok(picks.Select(p => new AddonSuggestionDto(
            p.Product.Id, p.Product.Name, p.Product.NameEn, p.Product.NameSq, p.Product.Slug,
            p.Product.BasePrice, p.Price, ProductPricing.Summarize(p.Product, sale).IsDiscounted,
            p.Product.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(),
            p.Product.IsAddon, HasOptions(p.Product), p.OrderedTogether, p.Size,
            left is > 0 && p.Price >= left)).ToList());
    }

    // "Направете го посебен": the gift alone, with a small matched gift, and a big gesture. Worked
    // out on the server (GiftVersions) so the page, the bag and the dashboard share one set of rules.
    [HttpGet("{id:guid}/versions")]
    public async Task<ActionResult<IReadOnlyList<GiftVersionDto>>> GetVersions(Guid id, [FromQuery] decimal? price = null)
    {
        var products = await db.Products.AsNoTracking()
            .Include(p => p.Sizes).Include(p => p.Images).Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .Where(p => !p.Unlisted || p.Id == id)
            .AsSplitQuery().ToListAsync();
        var main = products.FirstOrDefault(p => p.Id == id);
        if (main is null) return NotFound();
        var sale = await CustomerSaleAsync();
        var settings = await shopSettings.GetAsync();
        var ratings = await db.Reviews.AsNoTracking().Where(r => r.Status == Enums.ReviewStatus.Approved)
            .GroupBy(r => r.ProductId).Select(g => new { g.Key, Avg = g.Average(r => (double)r.Rating), Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => (x.Avg, x.Count));
        var mainPrice = price is > 0 ? price.Value : ProductPricing.Summarize(main, sale).LowestPrice;
        var versions = GiftVersions.For(main, mainPrice, products, sale, settings.FreeDeliveryOver, p => AddonRanker.Quality(p, ratings));
        return Ok(versions.Select(v => new GiftVersionDto(v.Key, v.Items.Select(p => new AddonSuggestionDto(
            p.Id, p.Name, p.NameEn, p.NameSq, p.Slug, p.BasePrice, ProductPricing.Summarize(p, sale).LowestPrice,
            ProductPricing.Summarize(p, sale).IsDiscounted, p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(),
            p.IsAddon, HasOptions(p), 0, null)).ToList())).ToList());
    }

    // The other members of this product's family (the same teddy in other colours, and the other
    // teddy sizes), for the product page's "Колку големо?" and colour switch.
    [HttpGet("{id:guid}/family")]
    public async Task<ActionResult<IReadOnlyList<ProductListItemDto>>> GetFamily(Guid id)
    {
        var all = await db.Products.AsNoTracking().Include(p => p.Sizes).Include(p => p.Images).Where(p => !p.Unlisted || p.Id == id).AsSplitQuery().ToListAsync();
        var me = all.FirstOrDefault(p => p.Id == id);
        var key = me is null ? null : Family.KeyOf(me);
        if (key is null) return Ok(Array.Empty<ProductListItemDto>());
        var group = Family.GroupOf(key);
        var sale = await CustomerSaleAsync();
        return Ok(all.Where(p => Family.KeyOf(p) is { } k && Family.GroupOf(k) == group)
            .OrderBy(p => ProductPricing.Summarize(p, sale).LowestPrice).ThenBy(p => p.SoldOut)
            .Select(p => ToListItemDto(p, sale)).ToList());
    }

    // "Смени" on something in the product page's set: similar things, bigger ones, a teddy with sweets.
    [HttpGet("{id:guid}/swap")]
    public async Task<ActionResult<IReadOnlyList<SwapGroupDto>>> GetSwap(Guid id, [FromQuery] Guid item, [FromQuery] string? inSet = null)
    {
        var products = await db.Products.AsNoTracking()
            .Include(p => p.Sizes).Include(p => p.Images).Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .Where(p => !p.Unlisted || p.Id == id || p.Id == item)
            .AsSplitQuery().ToListAsync();
        var main = products.FirstOrDefault(p => p.Id == id);
        var it = products.FirstOrDefault(p => p.Id == item);
        if (main is null || it is null) return NotFound();
        var set = (inSet ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).Take(20).ToHashSet();
        var sale = await CustomerSaleAsync();
        var ratings = await db.Reviews.AsNoTracking().Where(r => r.Status == Enums.ReviewStatus.Approved)
            .GroupBy(r => r.ProductId).Select(g => new { g.Key, Avg = g.Average(r => (double)r.Rating), Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => (x.Avg, x.Count));
        var groups = GiftVersions.Swap(main, it, products, sale, set, p => AddonRanker.Quality(p, ratings));
        return Ok(groups.Select(g => new SwapGroupDto(g.Key, g.Options.Select(o => (IReadOnlyList<AddonSuggestionDto>)o.Select(p => Suggestion(p, sale)).ToList()).ToList())).ToList());
    }

    private static AddonSuggestionDto Suggestion(Product p, ActiveSale? sale)
    {
        var s = ProductPricing.Summarize(p, sale);
        return new AddonSuggestionDto(p.Id, p.Name, p.NameEn, p.NameSq, p.Slug, p.BasePrice, s.LowestPrice, s.IsDiscounted,
            p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(), p.IsAddon, HasOptions(p), 0, null);
    }

    private static bool HasOptions(Product p) =>
        (p.SizesEnabled && p.Sizes.Count > 1) || p.CustomSizeEnabled
        || p.ColorGroups.Any(g => g.Colors.Count(c => !c.SoldOut) > 1);

    // What the product editor learns from the owner's own products, so nothing has to be set up:
    // the colour groups already used (one tap copies a whole group with its colours) and the
    // search words already used (offered as chips). Most used first.
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("authoring-hints")]
    public async Task<ActionResult<AuthoringHintsDto>> GetAuthoringHints()
    {
        var groups = await db.Set<ProductColorGroup>().AsNoTracking()
            .Where(g => g.Colors.Count > 0)
            .Select(g => new { g.Name, ProductName = g.Product!.Name, g.Product.CreatedAt, Colors = g.Colors.OrderBy(c => c.Id).Select(c => new { c.Name, c.HexValue }).ToList() })
            .ToListAsync();
        var colourGroups = groups
            .GroupBy(g => g.Name.Trim().ToLowerInvariant() + "|" + string.Join(",", g.Colors.Select(c => c.Name.Trim().ToLowerInvariant()).Order()))
            .Select(x =>
            {
                var latest = x.OrderByDescending(g => g.CreatedAt).First();
                return new { Dto = new ColourGroupHintDto(latest.Name.Trim(), latest.Colors.Select(c => new ColourHintDto(c.Name, c.HexValue)).ToList(), x.Count(), latest.ProductName), latest.CreatedAt };
            })
            .OrderByDescending(x => x.Dto.UsedIn).ThenByDescending(x => x.CreatedAt)
            .Take(12)
            .Select(x => x.Dto)
            .ToList();

        var tagLists = await db.Products.AsNoTracking().Select(p => p.Tags).ToListAsync();
        var tags = tagLists.SelectMany(t => t)
            .Select(t => t.Trim()).Where(t => t.Length > 0)
            .GroupBy(t => t.ToLowerInvariant())
            .OrderByDescending(g => g.Count())
            .Take(40)
            .Select(g => new TagHintDto(g.First(), g.Count()))
            .ToList();

        return Ok(new AuthoringHintsDto(colourGroups, tags));
    }

    // Product pages use readable addresses (/mk/product/buket-srce-od-satenski-rozi).
    [HttpGet("by-slug/{slug}")]
    public async Task<ActionResult<ProductDetailDto>> GetBySlug(string slug)
    {
        var id = await db.Products.Where(p => p.Slug == slug).Select(p => (Guid?)p.Id).FirstOrDefaultAsync();
        return id is null ? NotFound() : await GetById(id.Value);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ProductDetailDto>> GetById(Guid id)
    {
        var product = await db.Products
            .AsNoTracking()
            .Include(p => p.Images)
            .Include(p => p.Sizes)
            .Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .Include(p => p.Extras)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (product is null) return NotFound();

        return Ok(ToDetailDto(product, await CustomerSaleAsync()));
    }

    // Colour and group names for English / Albanian visitors (the shop also has its own words for
    // the usual ones). A name already translated on any product is reused, so each new name is
    // translated once for the whole shop, not on every save.
    private async Task FillColourTranslationsAsync(Product product, CancellationToken ct)
    {
        var names = product.ColorGroups.Select(g => g.Name).Concat(product.ColorGroups.SelectMany(g => g.Colors.Select(c => c.Name)))
            .Where(n => !string.IsNullOrWhiteSpace(n)).Distinct().ToList();
        if (names.Count == 0) return;
        var known = new Dictionary<string, (string? En, string? Sq)>(StringComparer.OrdinalIgnoreCase);
        foreach (var g in await db.ProductColorGroups.AsNoTracking().Where(g => names.Contains(g.Name) && g.NameEn != null && g.NameSq != null).Select(g => new { g.Name, g.NameEn, g.NameSq }).ToListAsync(ct))
            known.TryAdd(g.Name, (g.NameEn, g.NameSq));
        foreach (var c in await db.Set<ProductColor>().AsNoTracking().Where(c => names.Contains(c.Name) && c.NameEn != null && c.NameSq != null).Select(c => new { c.Name, c.NameEn, c.NameSq }).ToListAsync(ct))
            known.TryAdd(c.Name, (c.NameEn, c.NameSq));
        foreach (var name in names.Where(n => !known.ContainsKey(n)))
        {
            var (en, sq) = await AutoTranslate.FillAsync(translator, name, null, null, ct);
            known[name] = (en, sq);
        }
        foreach (var g in product.ColorGroups)
        {
            (g.NameEn, g.NameSq) = known.GetValueOrDefault(g.Name);
            foreach (var c in g.Colors) (c.NameEn, c.NameSq) = known.GetValueOrDefault(c.Name);
        }
    }

    // Size names/descriptions and the "how many" unit for English / Albanian visitors. A text already
    // translated on any product is reused, so "Голем сет" is translated once for the whole shop.
    private async Task FillSizeTranslationsAsync(Product product, CancellationToken ct)
    {
        var texts = product.Sizes.SelectMany(s => new[] { s.Name, s.Description })
            .Append(product.CustomSizeEnabled ? product.CustomSizeUnitLabel : null)
            .Where(t => !string.IsNullOrWhiteSpace(t)).Select(t => t!.Trim()).Distinct().ToList();
        if (texts.Count == 0) return;
        var known = new Dictionary<string, (string? En, string? Sq)>(StringComparer.OrdinalIgnoreCase);
        foreach (var s in await db.ProductSizes.AsNoTracking().Where(s => texts.Contains(s.Name) && s.NameEn != null && s.NameSq != null).Select(s => new { s.Name, s.NameEn, s.NameSq }).ToListAsync(ct))
            known.TryAdd(s.Name, (s.NameEn, s.NameSq));
        foreach (var s in await db.ProductSizes.AsNoTracking().Where(s => s.Description != null && texts.Contains(s.Description) && s.DescriptionEn != null && s.DescriptionSq != null).Select(s => new { s.Description, s.DescriptionEn, s.DescriptionSq }).ToListAsync(ct))
            known.TryAdd(s.Description!, (s.DescriptionEn, s.DescriptionSq));
        foreach (var p in await db.Products.AsNoTracking().Where(p => p.CustomSizeUnitLabel != null && texts.Contains(p.CustomSizeUnitLabel) && p.CustomSizeUnitLabelEn != null && p.CustomSizeUnitLabelSq != null).Select(p => new { p.CustomSizeUnitLabel, p.CustomSizeUnitLabelEn, p.CustomSizeUnitLabelSq }).ToListAsync(ct))
            known.TryAdd(p.CustomSizeUnitLabel!, (p.CustomSizeUnitLabelEn, p.CustomSizeUnitLabelSq));
        var missing = texts.Where(t => !known.ContainsKey(t)).ToList();
        var tasks = missing.Select(t => AutoTranslate.FillAsync(translator, t, null, null, ct)).ToList();
        await Task.WhenAll(tasks);
        for (var i = 0; i < missing.Count; i++) known[missing[i]] = tasks[i].Result;
        (string? En, string? Sq) Get(string? t) => string.IsNullOrWhiteSpace(t) ? (null, null) : known.GetValueOrDefault(t.Trim());
        foreach (var s in product.Sizes)
        {
            (s.NameEn, s.NameSq) = Get(s.Name);
            (s.DescriptionEn, s.DescriptionSq) = Get(s.Description);
        }
        (product.CustomSizeUnitLabelEn, product.CustomSizeUnitLabelSq) = product.CustomSizeEnabled ? Get(product.CustomSizeUnitLabel) : (null, null);
    }

    // Owner writes in Macedonian; empty English/Albanian fields are translated on save
    // (design-handoff/docs/01 › Languages). Translations the owner typed are kept as they are.
    private async Task<UpsertProductRequest> WithTranslationsAsync(UpsertProductRequest r, CancellationToken ct)
    {
        var nameTask = AutoTranslate.FillAsync(translator, r.Name, r.NameEn, r.NameSq, ct);
        var descTask = AutoTranslate.FillAsync(translator, r.Description, r.DescriptionEn, r.DescriptionSq, ct);
        var extraTasks = r.Extras.Select(x => AutoTranslate.FillAsync(translator, x.Name, x.NameEn, x.NameSq, ct)).ToList();
        await Task.WhenAll(extraTasks.Cast<Task>().Append(nameTask).Append(descTask));
        var extras = r.Extras.Select((x, i) => x with { NameEn = extraTasks[i].Result.En, NameSq = extraTasks[i].Result.Sq }).ToList();
        return r with
        {
            NameEn = nameTask.Result.En, NameSq = nameTask.Result.Sq,
            DescriptionEn = descTask.Result.En, DescriptionSq = descTask.Result.Sq,
            Extras = extras,
        };
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ProductDetailDto>> Create(UpsertProductRequest request, CancellationToken ct)
    {
        if (request.Categories.Count == 0)
            return Problem("A product must have at least one category.", statusCode: 400);
        request = await WithTranslationsAsync(request, ct);

        var product = new Product();
        Apply(product, request);
        await FillColourTranslationsAsync(product, ct);
        await FillSizeTranslationsAsync(product, ct);
        await ClearOtherShowcaseHoldersAsync(product.ShowcaseCategories, excludeProductId: null);
        db.Products.Add(product);
        await SlugAssigner.EnsureAsync(db, product);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = product.Id }, ToDetailDto(product, null));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ProductDetailDto>> Update(Guid id, UpsertProductRequest request, CancellationToken ct)
    {
        if (request.Categories.Count == 0)
            return Problem("A product must have at least one category.", statusCode: 400);
        request = await WithTranslationsAsync(request, ct);

        var product = await db.Products
            .Include(p => p.Images)
            .Include(p => p.Sizes)
            .Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .Include(p => p.Extras)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (product is null) return NotFound();

        // Replace child collections wholesale — simplest correct approach for an admin form
        // that submits the full product state on every save.
        db.ProductImages.RemoveRange(product.Images);
        db.ProductSizes.RemoveRange(product.Sizes);
        db.ProductColorGroups.RemoveRange(product.ColorGroups);
        db.ProductExtras.RemoveRange(product.Extras);

        var wasSoldOut = product.SoldOut;
        Apply(product, request);
        await FillColourTranslationsAsync(product, ct);
        await FillSizeTranslationsAsync(product, ct);
        await SlugAssigner.EnsureAsync(db, product);
        await ClearOtherShowcaseHoldersAsync(product.ShowcaseCategories, excludeProductId: product.Id);
        await db.SaveChangesAsync();
        if (wasSoldOut && !product.SoldOut) await customerEmails.BackInStockAsync(product);

        return Ok(ToDetailDto(product, null));
    }

    // Hard delete — safe because orders never depend on a live product: OrderItem stores its
    // own name/price snapshot and has no foreign key to Product at all, Review cascade-deletes
    // with the product, and HomepageContent.FeaturedProduct just goes null if it pointed here.
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var product = await db.Products.Include(p => p.Images).FirstOrDefaultAsync(p => p.Id == id);
        if (product is null) return NotFound();

        var imageUrls = product.Images.Select(i => i.Url).ToList();

        db.Products.Remove(product);
        await db.SaveChangesAsync();

        // Best-effort: an orphaned file left behind on disk is a non-issue, so this never
        // fails the delete itself.
        var webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        foreach (var url in imageUrls)
        {
            try
            {
                var relativePath = url.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                var filePath = Path.Combine(webRoot, relativePath);
                if (System.IO.File.Exists(filePath)) System.IO.File.Delete(filePath);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to delete orphaned image file for deleted product {ProductId}", id);
            }
        }

        return NoContent();
    }

    [HttpPatch("{id:guid}/sold-out")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SetSoldOut(Guid id, SetSoldOutRequest request)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound();

        var wasSoldOut = product.SoldOut;
        product.SoldOut = request.SoldOut;
        await db.SaveChangesAsync();
        // Back in stock: tell everyone who asked to be told.
        if (wasSoldOut && !product.SoldOut) await customerEmails.BackInStockAsync(product);
        return NoContent();
    }

    [HttpPatch("{id:guid}/colors/{colorId:guid}/sold-out")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SetColorSoldOut(Guid id, Guid colorId, SetSoldOutRequest request)
    {
        var color = await db.ProductColors
            .FirstOrDefaultAsync(c => c.Id == colorId && c.ProductColorGroup!.ProductId == id);
        if (color is null) return NotFound();

        color.SoldOut = request.SoldOut;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id:guid}/trending")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SetTrending(Guid id, SetTrendingRequest request)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound();

        product.IsTrending = request.IsTrending;
        product.TrendingOrder = request.TrendingOrder;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id:guid}/addon")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SetAddon(Guid id, SetAddonRequest request)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound();

        product.IsAddon = request.IsAddon;
        if (product.IsAddon) product.AddonProductIds = new();
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id:guid}/featured")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> SetFeatured(Guid id, SetFeaturedRequest request)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return NotFound();

        product.IsFeatured = request.IsFeatured;
        await db.SaveChangesAsync();
        return NoContent();
    }

    // At most one product should showcase a given category's homepage tile at a time — without
    // this, saving a product with a showcase box checked could silently steal (or, worse, split)
    // a tile that another product had already been explicitly picked for.
    private async Task ClearOtherShowcaseHoldersAsync(IEnumerable<string> categoryNames, Guid? excludeProductId)
    {
        foreach (var categoryName in categoryNames)
        {
            var holders = await db.Products
                .Where(p => (excludeProductId == null || p.Id != excludeProductId) && p.ShowcaseCategories.Contains(categoryName))
                .ToListAsync();
            foreach (var holder in holders)
                holder.ShowcaseCategories = holder.ShowcaseCategories.Where(c => c != categoryName).ToList();
        }
    }

    private static void Apply(Product product, UpsertProductRequest request)
    {
        product.Name = request.Name;
        product.NameEn = request.NameEn;
        product.NameSq = request.NameSq;
        product.Description = request.Description;
        product.DescriptionEn = request.DescriptionEn;
        product.DescriptionSq = request.DescriptionSq;
        product.BasePrice = request.BasePrice;
        product.DiscountedPrice = request.DiscountedPrice is > 0 && request.DiscountedPrice < request.BasePrice
            ? request.DiscountedPrice
            : null;
        product.Categories = request.Categories;
        product.Tags = request.Tags;
        // Only meaningful for categories this product is actually assigned to — silently drop
        // anything else so a category picked, showcased, then unpicked doesn't leave an orphaned
        // showcase flag behind.
        product.ShowcaseCategories = request.ShowcaseCategories.Where(c => request.Categories.Contains(c)).ToList();
        product.SoldOut = request.SoldOut;
        product.SizesEnabled = request.SizesEnabled;
        product.CustomSizeEnabled = request.CustomSizeEnabled;
        product.CustomSizeUnitPrice = request.CustomSizeUnitPrice;
        product.CustomSizeUnitLabel = request.CustomSizeUnitLabel;
        product.CustomSizeBaseFee = request.CustomSizeBaseFee;
        product.CustomSizeMin = request.CustomSizeMin is > 0 ? request.CustomSizeMin : null;
        product.CustomSizeMax = request.CustomSizeMax is > 0 && request.CustomSizeMax >= (product.CustomSizeMin ?? 1) ? Math.Min(request.CustomSizeMax.Value, 9999) : null;
        var steps = (request.CustomSizeSteps ?? []).Where(s => s.UpTo > 0 && s.Fee >= 0).GroupBy(s => s.UpTo).Select(g => g.First()).OrderBy(s => s.UpTo).Take(10).ToList();
        product.CustomSizeStepUpTo = steps.Select(s => s.UpTo).ToList();
        product.CustomSizeStepFee = steps.Select(s => s.Fee).ToList();
        product.ExtrasEnabled = request.ExtrasEnabled;
        product.CustomTextEnabled = request.CustomTextEnabled;
        product.LetteringType = request.LetteringType is "ribbon" or "balloon" or "none" ? request.LetteringType : null;
        product.CardEnabled = request.CardEnabled;
        product.IsAddon = request.IsAddon;
        // Up to 6, no duplicates, never itself. Null = an older form that doesn't send it: keep.
        // An add-on is the small extra itself: it doesn't get add-ons of its own.
        if (product.IsAddon)
            product.AddonProductIds = new();
        else if (request.AddonProductIds is { } pins)
            product.AddonProductIds = pins.Where(x => x != product.Id && x != Guid.Empty).Distinct().Take(6).ToList();
        if (request.AddonExcludedIds is { } never)
            product.AddonExcludedIds = never.Where(x => x != product.Id && x != Guid.Empty && !product.AddonProductIds.Contains(x)).Distinct().Take(30).ToList();

        // SortOrder comes straight from the request array's own order — the admin form already
        // sends photos in exactly the order the owner arranged them in (see the reorder buttons).
        product.Images = request.Images.Select((i, index) => new ProductImage { Url = i.Url, ColorTag = i.ColorTag, SortOrder = index }).ToList();
        product.Sizes = request.Sizes.Select(s => new ProductSize
        {
            Name = s.Name,
            Description = s.Description,
            Price = s.Price,
            DiscountedPrice = s.DiscountedPrice is > 0 && s.DiscountedPrice < s.Price
                ? s.DiscountedPrice
                : null,
            NoShopSale = s.NoShopSale,
            RoseCount = s.RoseCount is > 0 and < 10000 ? s.RoseCount : null,
        }).ToList();
        product.ColorFamily = request.ColorFamily is { Length: > 0 } cf && new[] { "red", "pink", "purple", "gold", "beige", "cream", "brown", "blue" }.Contains(cf) ? cf : null;
        product.HasRoses = request.HasRoses;
        product.HasBear = request.HasBear;
        product.HasSweets = request.HasSweets;
        product.FamilyKey = string.IsNullOrWhiteSpace(request.FamilyKey) ? null : Slugs.From(request.FamilyKey.Trim());
        product.FamilyLabel = product.FamilyKey is null || string.IsNullOrWhiteSpace(request.FamilyLabel) ? null : request.FamilyLabel.Trim();
        product.FamilyLabelEn = product.FamilyLabel is null ? null : request.FamilyLabelEn?.Trim();
        product.FamilyLabelSq = product.FamilyLabel is null ? null : request.FamilyLabelSq?.Trim();
        product.BoxLook = request.SizesEnabled ? BoxLooks.Write(request.BoxLook, product.BoxLook) : null;
        product.ColorGroups = request.ColorGroups.Select(g => new ProductColorGroup
        {
            Name = g.Name,
            SortOrder = g.SortOrder,
            Colors = g.Colors.Select(c => new ProductColor { Name = c.Name, HexValue = c.HexValue, SoldOut = c.SoldOut }).ToList(),
        }).ToList();
        product.Extras = request.Extras.Select(x => new ProductExtra
        {
            Name = x.Name,
            NameEn = x.NameEn,
            NameSq = x.NameSq,
            Price = x.Price,
            CustomTextEnabled = x.CustomTextEnabled,
        }).ToList();
    }

    private static ProductListItemDto ToListItemDto(Product p, ActiveSale? sale)
    {
        var pricing = ProductPricing.Summarize(p, sale);
        return new ProductListItemDto(
            p.Id, p.Name, p.NameEn, p.NameSq, p.BasePrice, pricing.LowestPrice, pricing.IsDiscounted, pricing.DiscountPercent,
            p.Categories, p.SoldOut, p.IsTrending, p.IsFeatured, p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(),
            p.TrendingOrder, p.Slug, p.IsAddon,
            (p.SizesEnabled && p.Sizes.Count > 1) || p.CustomSizeEnabled,
            Family.KeyOf(p), Family.LabelOf(p, "mk"), Family.LabelOf(p, "en"), Family.LabelOf(p, "sq"),
            ProductTraits.ColorFamily(p), GiftVersions.LooksLike(p), p.LetteringType, ProductPricing.ListSizes(p, sale));
    }

    private static ProductDetailDto ToDetailDto(Product p, ActiveSale? sale) => new(
        p.Id, p.Name, p.NameEn, p.NameSq, p.Description, p.DescriptionEn, p.DescriptionSq, p.BasePrice,
        ActiveSale.EffectiveDiscount(p.BasePrice, p.DiscountedPrice, p, sale), p.Categories, p.Tags, p.ShowcaseCategories,
        p.SoldOut, p.IsTrending, p.IsFeatured,
        p.SizesEnabled, p.CustomSizeEnabled, p.CustomSizeUnitPrice, p.CustomSizeUnitLabel, p.CustomSizeBaseFee, p.ExtrasEnabled, p.CustomTextEnabled,
        p.Images.OrderBy(i => i.SortOrder).Select(i => new ProductImageDto(i.Id, i.Url, i.ColorTag)).ToList(),
        // Sorted by effective price ascending — the sizes are entered in whatever order the
        // owner typed them (e.g. S, M, L), but a collection navigation property has no
        // guaranteed order from the database, and "cheapest first" is what customers expect
        // regardless of entry order.
        p.Sizes
            .Select(s => new ProductSizeDto(s.Id, s.Name, s.Description, s.Price, ActiveSale.EffectiveDiscount(s.Price, s.DiscountedPrice, p, s.NoShopSale ? null : sale),
                s.NameEn, s.NameSq, s.DescriptionEn, s.DescriptionSq, s.NoShopSale, s.DiscountedPrice, ProductTraits.RoseCountOf(s, p)))
            .OrderBy(s => s.DiscountedPrice ?? s.Price)
            .ToList(),
        p.ColorGroups
            .OrderBy(g => g.SortOrder)
            .Select(g => new ProductColorGroupDto(
                g.Id, g.Name, g.SortOrder,
                g.Colors.Select(c => new ProductColorDto(c.Id, c.Name, c.HexValue, c.SoldOut, c.NameEn, c.NameSq)).ToList(),
                g.NameEn, g.NameSq))
            .ToList(),
        p.Extras.Select(x => new ProductExtraDto(x.Id, x.Name, x.NameEn, x.NameSq, x.Price, x.CustomTextEnabled)).ToList(),
        p.LetteringType,
        p.CardEnabled,
        p.Slug,
        p.IsAddon,
        p.AddonProductIds,
        p.AddonExcludedIds,
        p.CustomSizeUnitLabelEn,
        p.CustomSizeUnitLabelSq,
        p.CustomSizeMin,
        p.CustomSizeMax,
        p.CustomSizeStepUpTo.Zip(p.CustomSizeStepFee, (u, f) => new CustomSizeStepDto(u, f)).ToList(),
        new ProductTraitsDto(p.ColorFamily, p.HasRoses, p.HasBear, p.HasSweets,
            ProductTraits.ColorFamily(new Product { Name = p.Name, Categories = p.Categories, Description = p.Description }),
            ProductTraits.HasRoses(new Product { Name = p.Name, Categories = p.Categories, Description = p.Description }),
            ProductTraits.HasBear(new Product { Name = p.Name, Categories = p.Categories }),
            ProductTraits.HasSweets(new Product { Name = p.Name, Categories = p.Categories })),
        p.FamilyKey, p.FamilyLabel, p.FamilyLabelEn, p.FamilyLabelSq, p.SizesEnabled ? BoxLooks.Read(p.BoxLook) : null);
}
