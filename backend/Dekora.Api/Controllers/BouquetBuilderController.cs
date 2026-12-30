using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

/// <summary>„Составете свој букет“: its settings, checking bouquets in the bag, and the owner's settings page.</summary>
[ApiController]
[Route("api/bouquet-builder")]
public class BouquetBuilderController(DekoraDbContext db, ShopSettingsService shopSettings) : ControllerBase
{
    public sealed record BuilderDto(Guid? ProductId, bool On, bool Preview, BouquetBuilder.Settings Settings);
    public sealed record CheckRequest(List<string> Codes);
    public sealed record CheckedLine(string Text, decimal Price);
    public sealed record Checked(string Code, decimal? Price, List<CheckedLine> Lines, string? Problem);
    public sealed record TryRequest(BouquetBuilder.Settings Settings, string Code);

    private async Task<(Guid? Id, bool SoldOut)> ProductAsync() =>
        await db.Products.AsNoTracking().Where(p => p.Slug == BouquetBuilder.ProductSlug)
            .Select(p => new ValueTuple<Guid?, bool>(p.Id, p.SoldOut)).FirstOrDefaultAsync();

    /// <summary>
    /// The builder's settings. On = customers can use it (switched on and the product not sold out).
    /// Preview = the owner is signed in and may try it while it is off.
    /// </summary>
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<BuilderDto>> Get()
    {
        var s = BouquetBuilderStore.For(await shopSettings.GetAsync());
        var (id, soldOut) = await ProductAsync();
        var owner = User.IsInRole(Roles.Admin);
        Response.Headers.CacheControl = owner ? "no-store" : "public, max-age=60";
        return Ok(new BuilderDto(id, s.On && !soldOut && id is not null, owner && id is not null, s));
    }

    /// <summary>Bouquets in the bag: today's price and words for each, or why it can't be ordered.</summary>
    [HttpPost("check")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<List<Checked>>> Check(CheckRequest request)
    {
        var s = BouquetBuilderStore.For(await shopSettings.GetAsync());
        if (User.IsInRole(Roles.Admin)) s = s with { On = true };
        var (id, soldOut) = await ProductAsync();
        var result = new List<Checked>();
        foreach (var code in (request.Codes ?? []).Take(20))
        {
            var d = BouquetBuilder.Read(code, s);
            if (d is null) { result.Add(new(code, null, [], "Овој букет не може да се прочита. Составете го повторно.")); continue; }
            var lines = BouquetBuilder.Lines(d, s).Select(l => new CheckedLine(l.Text, l.Price)).ToList();
            var problem = id is null || soldOut ? "Составувањето букет моментално не работи." : BouquetBuilder.Problem(d, s);
            result.Add(new(code, problem is null ? lines.Sum(l => l.Price) : null, lines, problem));
        }
        return Ok(result);
    }

    /// <summary>The owner's settings page: save them, after checking.</summary>
    [HttpPut]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<BouquetBuilder.Settings>> Put(BouquetBuilder.Settings settings)
    {
        var row = await shopSettings.GetAsync();
        var before = BouquetBuilderStore.For(row);
        if (BouquetBuilderStore.Invalid(settings, before) is { } why) return Problem(why, statusCode: 400);
        row.BouquetBuilderJson = BouquetBuilderStore.Write(settings);
        await db.SaveChangesAsync();
        return Ok(settings);
    }

    /// <summary>The live example next to the prices: what a bouquet would cost with these (unsaved) settings.</summary>
    [HttpPost("try")]
    [Authorize(Roles = Roles.Admin)]
    public ActionResult<Checked> Try(TryRequest request)
    {
        var s = request.Settings with { On = true };
        var d = BouquetBuilder.Read(request.Code, s);
        if (d is null) return Ok(new Checked(request.Code, null, [], "Овој букет не може да се прочита."));
        var lines = BouquetBuilder.Lines(d, s).Select(l => new CheckedLine(l.Text, l.Price)).ToList();
        var problem = BouquetBuilder.Problem(d, s);
        return Ok(new Checked(request.Code, problem is null ? lines.Sum(l => l.Price) : null, lines, problem));
    }
}
