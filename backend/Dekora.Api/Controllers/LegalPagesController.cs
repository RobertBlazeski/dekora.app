using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

public record LegalPageDto(string Key, string Body, string? BodyEn, string? BodySq, DateTimeOffset UpdatedAt);
public record UpdateLegalPageRequest(string Body, string? BodyEn, string? BodySq);

// Terms / Privacy / Returns, edited by the owner (Settings › Contact, FAQ & legal).
[ApiController]
[Route("api/legal")]
public class LegalPagesController(DekoraDbContext db, ITextTranslator translator) : ControllerBase
{
    private static readonly string[] Keys = ["terms", "privacy", "refund"];

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<LegalPageDto>>> GetAll() =>
        Ok(await db.LegalPages.AsNoTracking().Select(l => new LegalPageDto(l.Key, l.Body, l.BodyEn, l.BodySq, l.UpdatedAt)).ToListAsync());

    [HttpGet("{key}")]
    [AllowAnonymous]
    public async Task<ActionResult<LegalPageDto>> Get(string key)
    {
        var l = await db.LegalPages.AsNoTracking().FirstOrDefaultAsync(x => x.Key == key);
        return l is null ? NotFound() : Ok(new LegalPageDto(l.Key, l.Body, l.BodyEn, l.BodySq, l.UpdatedAt));
    }

    [HttpPut("{key}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<LegalPageDto>> Update(string key, UpdateLegalPageRequest r, CancellationToken ct)
    {
        if (!Keys.Contains(key)) return NotFound();
        var page = await db.LegalPages.FirstOrDefaultAsync(x => x.Key == key, ct);
        if (string.IsNullOrWhiteSpace(r.Body))
        {
            // Empty = go back to the shop's built-in text.
            if (page is not null) { db.LegalPages.Remove(page); await db.SaveChangesAsync(ct); }
            return NoContent();
        }
        var (en, sq) = await AutoTranslate.FillAsync(translator, r.Body, r.BodyEn, r.BodySq, ct);
        page ??= db.LegalPages.Add(new LegalPage { Key = key }).Entity;
        page.Body = r.Body.Trim();
        page.BodyEn = en;
        page.BodySq = sq;
        page.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(new LegalPageDto(page.Key, page.Body, page.BodyEn, page.BodySq, page.UpdatedAt));
    }
}
