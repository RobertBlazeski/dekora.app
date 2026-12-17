using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

public record DecorItemDto(
    Guid Id, string Slug, string Title, string? TitleEn, string? TitleSq,
    string Description, string? DescriptionEn, string? DescriptionSq,
    string Occasion, IReadOnlyList<string> Images, decimal? PriceFrom, bool IsVisible, int SortOrder);

public record SaveDecorItemRequest(
    string Title, string? TitleEn, string? TitleSq,
    string? Description, string? DescriptionEn, string? DescriptionSq,
    string? Occasion, List<string>? Images, decimal? PriceFrom, bool IsVisible);

// Decorations the shop has made, shown on the "Декорации" page. Not sold through the cart:
// each one has a "ask for a price" form (DecorController.Inquiry) and Instagram/WhatsApp links.
[ApiController]
[Route("api/decor-items")]
public class DecorItemsController(DekoraDbContext db, ITextTranslator translator) : ControllerBase
{
    private static readonly HashSet<string> Occasions = ["bday", "first", "christ", "wed", "baby", "grad", "biz", "other"];

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<DecorItemDto>>> List()
    {
        var items = await db.DecorItems.AsNoTracking().Where(i => i.IsVisible)
            .OrderBy(i => i.SortOrder).ThenByDescending(i => i.CreatedAt).ToListAsync();
        return Ok(items.Select(ToDto).ToList());
    }

    [HttpGet("{slug}")]
    [AllowAnonymous]
    public async Task<ActionResult<DecorItemDto>> Get(string slug)
    {
        var item = Guid.TryParse(slug, out var id)
            ? await db.DecorItems.AsNoTracking().FirstOrDefaultAsync(i => i.Id == id)
            : await db.DecorItems.AsNoTracking().FirstOrDefaultAsync(i => i.Slug == slug);
        if (item is null || !item.IsVisible) return NotFound();
        return Ok(ToDto(item));
    }

    [HttpGet("all")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<DecorItemDto>>> All()
    {
        var items = await db.DecorItems.AsNoTracking().OrderBy(i => i.SortOrder).ThenByDescending(i => i.CreatedAt).ToListAsync();
        return Ok(items.Select(ToDto).ToList());
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<DecorItemDto>> Create(SaveDecorItemRequest r, CancellationToken ct)
    {
        var item = new DecorItem { SortOrder = -1 - await db.DecorItems.CountAsync(ct) };
        var error = await ApplyAsync(item, r, true, ct);
        if (error is not null) return Problem(error, statusCode: 400);
        db.DecorItems.Add(item);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(item));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<DecorItemDto>> Update(Guid id, SaveDecorItemRequest r, CancellationToken ct)
    {
        var item = await db.DecorItems.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (item is null) return NotFound();
        var error = await ApplyAsync(item, r, false, ct);
        if (error is not null) return Problem(error, statusCode: 400);
        item.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(item));
    }

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var item = await db.DecorItems.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (item is null) return NotFound();
        db.DecorItems.Remove(item);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPut("order")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Reorder(List<Guid> ids, CancellationToken ct)
    {
        var items = await db.DecorItems.ToListAsync(ct);
        for (var i = 0; i < ids.Count; i++)
        {
            var item = items.FirstOrDefault(x => x.Id == ids[i]);
            if (item is not null) item.SortOrder = i;
        }
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<string?> ApplyAsync(DecorItem item, SaveDecorItemRequest r, bool isNew, CancellationToken ct)
    {
        var title = (r.Title ?? "").Trim();
        if (title.Length is 0 or > 120) return "A title (up to 120 characters) is required.";
        var description = (r.Description ?? "").Trim();
        if (description.Length > 4000) return "The description is too long.";
        var images = (r.Images ?? []).Where(u => !string.IsNullOrWhiteSpace(u)).Select(u => u.Trim()).Distinct().Take(12).ToList();
        if (images.Count == 0) return "Add at least one photo.";
        if (r.PriceFrom is < 0 or > 1_000_000) return "The price doesn't look right.";

        var titleChanged = isNew || !string.Equals(item.Title, title, StringComparison.Ordinal);
        var descChanged = isNew || !string.Equals(item.Description, description, StringComparison.Ordinal);
        // A changed Macedonian text gets fresh translations unless the owner typed their own.
        var (tEn, tSq) = await AutoTranslate.FillAsync(translator, title,
            titleChanged && r.TitleEn == item.TitleEn ? null : r.TitleEn, titleChanged && r.TitleSq == item.TitleSq ? null : r.TitleSq, ct);
        var (dEn, dSq) = description.Length == 0 ? (null, null) : await AutoTranslate.FillAsync(translator, description,
            descChanged && r.DescriptionEn == item.DescriptionEn ? null : r.DescriptionEn, descChanged && r.DescriptionSq == item.DescriptionSq ? null : r.DescriptionSq, ct);

        if (titleChanged)
        {
            var baseSlug = Slugs.From(tEn is { Length: > 0 } ? tEn : title);
            if (baseSlug.Length == 0) baseSlug = "decoration";
            if (baseSlug.Length > 80) baseSlug = baseSlug[..80].Trim('-');
            var slug = baseSlug;
            for (var n = 2; await db.DecorItems.AnyAsync(i => i.Slug == slug && i.Id != item.Id, ct); n++) slug = $"{baseSlug}-{n}";
            item.Slug = slug;
        }
        item.Title = title;
        item.TitleEn = Trim(tEn, 120);
        item.TitleSq = Trim(tSq, 120);
        item.Description = description;
        item.DescriptionEn = Trim(dEn, 4000);
        item.DescriptionSq = Trim(dSq, 4000);
        item.Occasion = Occasions.Contains(r.Occasion ?? "") ? r.Occasion! : "";
        item.Images = images;
        item.PriceFrom = r.PriceFrom is > 0 ? Math.Round(r.PriceFrom.Value) : null;
        item.IsVisible = r.IsVisible;
        return null;
    }

    private static string? Trim(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Trim().Length > max ? s.Trim()[..max] : s.Trim();

    private static DecorItemDto ToDto(DecorItem i) => new(i.Id, i.Slug, i.Title, i.TitleEn, i.TitleSq,
        i.Description, i.DescriptionEn, i.DescriptionSq, i.Occasion, i.Images, i.PriceFrom, i.IsVisible, i.SortOrder);
}
