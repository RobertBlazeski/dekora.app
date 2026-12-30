using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// Ready-made sets ("Готови комплети"). The price is always the sum of the products as they are
// priced now; adding a set puts every product in the bag as its own line.
[ApiController]
[Route("api/gift-sets")]
public class GiftSetsController(DekoraDbContext db, ITextTranslator translator, ShopSettingsService shopSettings) : ControllerBase
{
    public static readonly string[] Audiences = ["her", "mom", "kid"];

    // The shop: sets for the occasion coming up first, then the all-year ones. A set with any
    // product sold out or gone is left out.
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<GiftSetsNowDto>> GetNow()
    {
        var occasions = await db.Categories.AsNoTracking().Where(c => !c.IsProductType).Select(c => c.Name).ToListAsync();
        var upcoming = Seasons.Upcoming(occasions);
        var sets = await db.GiftSets.AsNoTracking().Where(s => s.Active).OrderBy(s => s.SortOrder).ThenBy(s => s.CreatedAt).ToListAsync();
        var products = await LoadProductsAsync(sets);
        var sale = ActiveSale.From(await shopSettings.GetAsync());

        int Rank(GiftSet s)
        {
            if (s.Occasion is null) return 100;
            var i = upcoming.ToList().FindIndex(u => u.Category == s.Occasion);
            return i < 0 ? -1 : i;
        }
        var shown = sets
            .Select(s => (Set: s, Rank: Rank(s)))
            .Where(x => x.Rank >= 0)
            .OrderBy(x => x.Rank).ThenBy(x => x.Set.SortOrder)
            .Select(x => ToDto(x.Set, products, sale))
            .Where(d => d.Items.Count >= 2 && d.Items.All(i => !i.SoldOut))
            .ToList();
        // The occasion coming up names the section (and picks the first tab), sets made for it or not.
        var season = upcoming.FirstOrDefault();
        return Ok(new GiftSetsNowDto(season.Category, season.Category is null ? null : season.DaysLeft, shown));
    }

    [HttpGet("all")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<GiftSetDto>>> GetAll()
    {
        var sets = await db.GiftSets.AsNoTracking().OrderBy(s => s.SortOrder).ThenBy(s => s.CreatedAt).ToListAsync();
        var products = await LoadProductsAsync(sets);
        return Ok(sets.Select(s => ToDto(s, products, null)).ToList());
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<GiftSetDto>> Create(GiftSetRequest r, CancellationToken ct)
    {
        var set = new GiftSet { SortOrder = (await db.GiftSets.MaxAsync(s => (int?)s.SortOrder, ct) ?? -1) + 1 };
        var error = await ApplyAsync(set, r, ct);
        if (error is not null) return BadRequest(new { message = error });
        db.GiftSets.Add(set);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(set, await LoadProductsAsync([set]), null));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<GiftSetDto>> Update(Guid id, GiftSetRequest r, CancellationToken ct)
    {
        var set = await db.GiftSets.FirstOrDefaultAsync(s => s.Id == id, ct);
        if (set is null) return NotFound();
        var error = await ApplyAsync(set, r, ct);
        if (error is not null) return BadRequest(new { message = error });
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(set, await LoadProductsAsync([set]), null));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var set = await db.GiftSets.FirstOrDefaultAsync(s => s.Id == id);
        if (set is null) return NotFound();
        db.GiftSets.Remove(set);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("order")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Reorder(GiftSetOrderRequest r)
    {
        var sets = await db.GiftSets.ToListAsync();
        for (var i = 0; i < r.Order.Count; i++)
        {
            var s = sets.FirstOrDefault(x => x.Id == r.Order[i]);
            if (s is not null) s.SortOrder = i;
        }
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task<string?> ApplyAsync(GiftSet set, GiftSetRequest r, CancellationToken ct)
    {
        var name = (r.Name ?? "").Trim();
        if (name.Length == 0) return "Give the set a name.";
        var ids = r.ProductIds.Distinct().Take(4).ToList();
        if (ids.Count < 2) return "A set needs at least two products.";
        if (await db.Products.CountAsync(p => ids.Contains(p.Id) && !p.Unlisted, ct) != ids.Count) return "One of the products no longer exists.";
        var desc = (r.Description ?? "").Trim();
        if (name != set.Name || set.NameEn is null)
            (set.NameEn, set.NameSq) = await AutoTranslate.FillAsync(translator, name, null, null, ct);
        if (desc != set.Description || (desc.Length > 0 && set.DescriptionEn is null))
            (set.DescriptionEn, set.DescriptionSq) = desc.Length == 0 ? (null, null) : await AutoTranslate.FillAsync(translator, desc, null, null, ct);
        set.Name = name;
        set.Description = desc;
        set.Audience = Audiences.Contains(r.Audience) ? r.Audience : "her";
        set.Occasion = string.IsNullOrWhiteSpace(r.Occasion) ? null : r.Occasion.Trim();
        set.Active = r.Active;
        set.ProductIds = ids;
        set.ProductSizes = ids.Select((_, i) => r.ProductSizes is { } s && i < s.Count ? (s[i] ?? "").Trim() : "").ToList();
        return null;
    }

    private async Task<Dictionary<Guid, Product>> LoadProductsAsync(IEnumerable<GiftSet> sets)
    {
        var ids = sets.SelectMany(s => s.ProductIds).Distinct().ToList();
        return await db.Products.AsNoTracking()
            .Include(p => p.Sizes).Include(p => p.Images).Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
            .AsSplitQuery()
            .Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id);
    }

    private static GiftSetDto ToDto(GiftSet s, Dictionary<Guid, Product> products, ActiveSale? sale)
    {
        var items = new List<GiftSetItemDto>();
        for (var i = 0; i < s.ProductIds.Count; i++)
        {
            if (!products.TryGetValue(s.ProductIds[i], out var p)) continue;
            var want = i < s.ProductSizes.Count ? s.ProductSizes[i] : "";
            decimal price;
            string? size = null;
            if (p.SizesEnabled && p.Sizes.Count > 0)
            {
                var priced = p.Sizes.Select(z => (Size: z, Price: ActiveSale.EffectiveDiscount(z.Price, z.DiscountedPrice, p, z.NoShopSale ? null : sale) ?? z.Price)).ToList();
                var pick = priced.FirstOrDefault(z => string.Equals(z.Size.Name, want, StringComparison.OrdinalIgnoreCase));
                // No size chosen by the owner: the one the product page opens on, not always the smallest.
                if (pick.Size is null) pick = priced.OrderBy(z => z.Price).ElementAt(ProductPricing.StartSize(priced.Count));
                size = pick.Size.Name;
                price = pick.Price;
            }
            else price = ProductPricing.Summarize(p, sale).LowestPrice;
            var needsChoice = p.CustomSizeEnabled || p.ColorGroups.Any(g => g.Colors.Count(c => !c.SoldOut) > 1);
            items.Add(new GiftSetItemDto(p.Id, p.Name, p.NameEn, p.NameSq, p.Slug,
                p.Images.OrderBy(x => x.SortOrder).Select(x => x.Url).FirstOrDefault(), size, price, needsChoice, p.SoldOut));
        }
        return new GiftSetDto(s.Id, s.Name, s.NameEn, s.NameSq, s.Description, s.DescriptionEn, s.DescriptionSq,
            s.Audience, s.Occasion, s.Active, s.SortOrder, items, items.Sum(i => i.Price));
    }
}
