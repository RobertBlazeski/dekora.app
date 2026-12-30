using System.Text.RegularExpressions;
using Dekora.Api.Services;
using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// The canonical category list — GET is public (shop page filter, product cards), creating and
// editing is admin-only. Deleting isn't exposed: a category that's already on products shouldn't
// silently vanish from them, and the owner can just stop using one going forward.
[ApiController]
[Route("api/categories")]
public partial class CategoriesController(DekoraDbContext db, ITextTranslator translator) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<CategoryDto>>> GetAll()
    {
        var categories = await db.Categories.AsNoTracking().OrderBy(c => c.SortOrder).ToListAsync();
        // How many products each has, so the shop can leave out empty ones (e.g. Балони before any balloon is added).
        var lists = await db.Products.AsNoTracking().Where(p => !p.Unlisted).Select(p => p.Categories).ToListAsync();
        var counts = lists.SelectMany(l => l).GroupBy(n => n).ToDictionary(g => g.Key, g => g.Count());

        var result = new List<CategoryDto>(categories.Count);
        foreach (var category in categories)
        {
            // The homepage "shop by occasion/type" tile only shows a real product photo once the
            // owner has explicitly picked one for this category (see SetShowcase below) — no
            // guessing at "the best-looking product in it," which used to silently reassign a
            // tile's photo to whatever product was newest, surprising the owner every time they
            // added a product to a category without meaning to change its tile.
            var sample = await db.Products.AsNoTracking()
                .Include(p => p.Images)
                .Where(p => p.Categories.Contains(category.Name) && p.ShowcaseCategories.Contains(category.Name) && !p.SoldOut && !p.Unlisted)
                .OrderByDescending(p => p.IsFeatured)
                .ThenByDescending(p => p.IsTrending)
                .FirstOrDefaultAsync();

            result.Add(ToDto(category, sample?.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault()) with { ProductCount = counts.GetValueOrDefault(category.Name) });
        }

        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> Create(CreateCategoryRequest request)
    {
        var name = request.Name.Trim();
        if (name.Length == 0)
            return Problem("A category name is required.", statusCode: 400);
        if (!IsIconId(request.Icon))
            return Problem(BadIcon, statusCode: 400);

        var existing = await db.Categories.FirstOrDefaultAsync(c => c.Name.ToLower() == name.ToLower());
        if (existing is not null)
            return Ok(ToDto(existing, null));

        var (autoEn, autoSq) = await AutoTranslate.FillAsync(translator, name, request.NameEn, request.NameSq, HttpContext.RequestAborted);
        request = request with { NameEn = autoEn, NameSq = autoSq };
        var sortOrder = await db.Categories.CountAsync();
        var category = new Category
        {
            Name = name,
            NameEn = request.NameEn,
            NameSq = request.NameSq,
            SortOrder = sortOrder,
            IsProductType = request.IsProductType,
            Icon = request.Icon,
        };
        db.Categories.Add(category);
        await db.SaveChangesAsync();

        // Brand new — no products in it yet, so there's nothing to show a sample photo of.
        return Ok(ToDto(category, null));
    }

    // Lets the owner add translations (or fix a typo, or move a category between "occasion" and
    // "type") after the fact — Create alone only covers what's set at the moment a category is
    // first added.
    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> Update(Guid id, UpdateCategoryRequest request)
    {
        var name = request.Name.Trim();
        if (name.Length == 0)
            return Problem("A category name is required.", statusCode: 400);

        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category is null) return NotFound();

        var renamed = !string.Equals(category.Name, name, StringComparison.Ordinal);
        var (autoEn, autoSq) = await AutoTranslate.FillAsync(translator, name, renamed ? null : request.NameEn, renamed ? null : request.NameSq, HttpContext.RequestAborted);
        if (renamed)
        {
            // Renaming applies everywhere: products store category names, so move them over.
            var old = category.Name;
            var products = await db.Products.Where(p => p.Categories.Contains(old) || p.ShowcaseCategories.Contains(old)).ToListAsync();
            foreach (var p in products)
            {
                p.Categories = p.Categories.Select(x => x == old ? name : x).ToList();
                p.ShowcaseCategories = p.ShowcaseCategories.Select(x => x == old ? name : x).ToList();
            }
        }
        category.Name = name;
        category.NameEn = autoEn;
        category.NameSq = autoSq;
        category.IsProductType = request.IsProductType;
        await db.SaveChangesAsync();

        return Ok(ToDto(category, null));
    }

    // Removes a category everywhere: products keep existing, they just lose this category
    // (a product left with none can still be found under "All gifts" and re-assigned).
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category is null) return NotFound();
        var name = category.Name;
        var products = await db.Products.Where(p => p.Categories.Contains(name) || p.ShowcaseCategories.Contains(name)).ToListAsync();
        foreach (var p in products)
        {
            p.Categories = p.Categories.Where(x => x != name).ToList();
            p.ShowcaseCategories = p.ShowcaseCategories.Where(x => x != name).ToList();
        }
        db.Categories.Remove(category);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // Lets the owner pick a category's homepage tile photo directly (from the Homepage admin
    // page's category grid) instead of only being able to set it from deep inside a single
    // product's edit form. At most one product showcases a given category at a time, so whoever
    // currently holds it gets cleared first — otherwise GetAll's picker would have to guess again.
    // The owner's first products in this category (max 5, in order); the shop shows them first.
    [HttpPut("{id:guid}/pins")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> SetPins(Guid id, CategoryPinsRequest r)
    {
        var c = await db.Categories.FirstOrDefaultAsync(x => x.Id == id);
        if (c is null) return NotFound();
        c.PinnedProductIds = r.ProductIds.Distinct().Take(5).ToList();
        await db.SaveChangesAsync();
        return Ok(ToDto(c, null));
    }

    [HttpPut("{id:guid}/showcase")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> SetShowcase(Guid id, SetCategoryShowcaseRequest request)
    {
        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category is null) return NotFound();

        var currentHolders = await db.Products.Where(p => p.ShowcaseCategories.Contains(category.Name)).ToListAsync();
        foreach (var holder in currentHolders)
            holder.ShowcaseCategories = holder.ShowcaseCategories.Where(c => c != category.Name).ToList();

        string? sampleImageUrl = null;
        if (request.ProductId is { } productId)
        {
            var product = await db.Products.Include(p => p.Images).FirstOrDefaultAsync(p => p.Id == productId);
            if (product is null) return Problem("Product not found.", statusCode: 400);
            if (!product.Categories.Contains(category.Name))
                return Problem("That product isn't assigned to this category.", statusCode: 400);

            product.ShowcaseCategories = [.. product.ShowcaseCategories, category.Name];
            sampleImageUrl = product.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault();
        }

        await db.SaveChangesAsync();
        return Ok(ToDto(category, sampleImageUrl));
    }

    // The category's icon in the menu. Its own endpoint, so saving a name from an older admin (which
    // doesn't know about icons) can never wipe the icon.
    [HttpPut("{id:guid}/icon")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<CategoryDto>> SetIcon(Guid id, SetCategoryIconRequest request)
    {
        if (!IsIconId(request.Icon))
            return Problem(BadIcon, statusCode: 400);

        var category = await db.Categories.FirstOrDefaultAsync(c => c.Id == id);
        if (category is null) return NotFound();

        category.Icon = request.Icon;
        await db.SaveChangesAsync();
        return Ok(ToDto(category, null));
    }

    // Storefront › Menu: order, visibility and the featured category, saved in one go.
    [HttpPut("menu")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> UpdateMenu(UpdateCategoryMenuRequest request)
    {
        var all = await db.Categories.ToListAsync();
        var position = request.Order.Select((id, i) => (id, i)).ToDictionary(x => x.id, x => x.i);
        var hidden = request.Hidden.ToHashSet();
        foreach (var c in all)
        {
            if (position.TryGetValue(c.Id, out var i)) c.SortOrder = i;
            c.IsFeatured = request.FeaturedId == c.Id;
            // The featured category is always shown.
            c.ShowInMenu = c.IsFeatured || !hidden.Contains(c.Id);
        }
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static CategoryDto ToDto(Category c, string? sampleImageUrl) =>
        new(c.Id, c.Name, c.NameEn, c.NameSq, c.SortOrder, c.IsProductType, sampleImageUrl, c.ShowInMenu, c.IsFeatured, -1, c.PinnedProductIds, c.Icon);

    private const string BadIcon = "That isn't an icon name: use small letters, digits and dashes, at most 40.";

    /// <summary>Null (automatic) or an id like "gift" or "balloon-arch". The pack itself lives in the
    /// frontend, so a new icon there needs no change here.</summary>
    public static bool IsIconId(string? icon) => icon is null || IconId().IsMatch(icon);

    [GeneratedRegex(@"^[a-z0-9-]{1,40}\z")]
    private static partial Regex IconId();
}
