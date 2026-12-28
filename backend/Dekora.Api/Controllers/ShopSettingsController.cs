using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// Storefront + Settings values the owner edits (sale, promo code, personalisation price,
// delivery days, coins, review approval). The shop reads the public version.
[ApiController]
[Route("api/shop-settings")]
public class ShopSettingsController(DekoraDbContext db, ShopSettingsService shopSettings, ITextTranslator translator) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ShopSettingsDto>> GetPublic()
    {
        var dto = ToDto(await shopSettings.GetAsync());
        return Ok(dto with { PromoCode = null });
    }

    [HttpGet("admin")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ShopSettingsDto>> GetAdmin() => Ok(ToDto(await shopSettings.GetAsync()));

    [HttpPut]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ShopSettingsDto>> Update(ShopSettingsDto r, CancellationToken ct)
    {
        if (r.Weekdays.Count != 6 || r.Weekdays.Any(d => d is not ("home" or "office" or "none")))
            return Problem("Weekdays must list Monday to Saturday as home, office or none.", statusCode: 400);
        if (r.SalePercent is < 0 or > 90 || r.PromoPercent is < 0 or > 90)
            return Problem("Discounts must be between 0 and 90%.", statusCode: 400);
        if (r.SaleEndsAt is { } end && r.SaleStartsAt is { } start && end <= start)
            return Problem("The sale must end after it starts.", statusCode: 400);
        if (r.DeliveryFee < 0 || r.PersonalisationPrice < 0 || r.CardPrice < 0 || r.CoinValueDen < 0)
            return Problem("Amounts can't be negative.", statusCode: 400);
        if (r.RibbonMaxLetters is < 1 or > 80 || r.BalloonMaxLetters is < 1 or > 80)
            return Problem("Maximum letters must be between 1 and 80.", statusCode: 400);
        if (Clean(r.GoogleReviewUrl) is { } g && !(Uri.TryCreate(g, UriKind.Absolute, out var gu) && gu.Scheme == Uri.UriSchemeHttps))
            return Problem("The Google review link must be a full https:// address.", statusCode: 400);

        var (saleEn, saleSq) = await AutoTranslate.FillAsync(translator, r.SaleName, r.SaleNameEn, r.SaleNameSq, ct);
        var (dmEn, dmSq) = await AutoTranslate.FillAsync(translator, r.DmGreeting, r.DmGreetingEn, r.DmGreetingSq, ct);

        var s = await shopSettings.GetAsync(ct);
        s.DeliveryFee = r.DeliveryFee;
        s.FreeDeliveryOver = r.FreeDeliveryOver is > 0 ? r.FreeDeliveryOver : null;
        s.UsualDeliveryText = string.IsNullOrWhiteSpace(r.UsualDeliveryText) ? "3–7" : r.UsualDeliveryText.Trim();
        s.Weekdays = r.Weekdays;
        s.ClosedDates = r.ClosedDates.Distinct().Order().ToList();
        s.CoinsPer100Den = Math.Max(0, r.CoinsPer100Den);
        s.CoinValueDen = r.CoinValueDen;
        s.CoinsForReview = Math.Max(0, r.CoinsForReview);
        s.CoinsForPhotoReview = Math.Max(s.CoinsForReview, r.CoinsForPhotoReview);
        s.CoinsMinimumToSpend = Math.Max(0, r.CoinsMinimumToSpend);
        s.SignupBonusCoins = Math.Max(0, r.SignupBonusCoins);
        s.PersonalisationFreeUntil = r.PersonalisationFreeUntil;
        s.PersonalisationPrice = r.PersonalisationPrice;
        s.CardPrice = r.CardPrice;
        s.RibbonMaxLetters = r.RibbonMaxLetters;
        s.BalloonMaxLetters = r.BalloonMaxLetters;
        s.AutoApproveReviews = r.AutoApproveReviews;
        s.SaleEnabled = r.SaleEnabled;
        s.SaleName = r.SaleName?.Trim() ?? string.Empty;
        s.SaleNameEn = saleEn;
        s.SaleNameSq = saleSq;
        s.SalePercent = r.SalePercent;
        s.SaleStartsAt = r.SaleStartsAt?.ToUniversalTime();
        s.SaleEndsAt = r.SaleEndsAt?.ToUniversalTime();
        s.SaleCategories = r.SaleCategories.Distinct().ToList();
        s.PromoEnabled = r.PromoEnabled;
        s.PromoCode = string.IsNullOrWhiteSpace(r.PromoCode) ? null : r.PromoCode.Trim().ToUpperInvariant();
        s.PromoPercent = r.PromoPercent;
        s.DmGreeting = Clean(r.DmGreeting);
        s.DmGreetingEn = s.DmGreeting is null ? null : dmEn;
        s.DmGreetingSq = s.DmGreeting is null ? null : dmSq;
        s.MetaPixelId = Clean(r.MetaPixelId);
        s.GoogleAnalyticsId = Clean(r.GoogleAnalyticsId);
        s.GoogleSiteVerification = Clean(r.GoogleSiteVerification);
        s.GoogleReviewUrl = Clean(r.GoogleReviewUrl);
        await db.SaveChangesAsync(ct);

        return Ok(ToDto(s));
    }

    // Product page "Message us on Instagram" taps (docs/07 › DmLead).
    [HttpPost("/api/dm-leads")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<IActionResult> LogDmLead(CreateDmLeadRequest request)
    {
        if (!await db.Products.AnyAsync(p => p.Id == request.ProductId)) return NotFound();
        db.DmLeads.Add(new DmLead { ProductId = request.ProductId });
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("/api/dm-leads/count")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<int>> DmLeadCount([FromQuery] int days = 7)
    {
        var since = DateTimeOffset.UtcNow.AddDays(-Math.Clamp(days, 1, 365));
        return Ok(await db.DmLeads.CountAsync(l => l.CreatedAt >= since));
    }

    private static ShopSettingsDto ToDto(ShopSettings s) => new(
        s.DeliveryFee, s.FreeDeliveryOver, s.UsualDeliveryText, s.Weekdays, s.ClosedDates,
        s.CoinsPer100Den, s.CoinValueDen, s.CoinsForReview, s.CoinsMinimumToSpend,
        s.PersonalisationFreeUntil, s.PersonalisationPrice, s.RibbonMaxLetters, s.BalloonMaxLetters,
        s.AutoApproveReviews,
        s.SaleEnabled, s.SaleName, s.SaleNameEn, s.SaleNameSq, s.SalePercent, s.SaleStartsAt, s.SaleEndsAt, s.SaleCategories,
        s.PromoEnabled, s.PromoCode, s.PromoPercent,
        ActiveSale.From(s) is not null,
        s.PromoEnabled && !string.IsNullOrWhiteSpace(s.PromoCode) && s.PromoPercent > 0,
        s.DmGreeting, s.DmGreetingEn, s.DmGreetingSq, s.MetaPixelId, s.GoogleAnalyticsId, s.GoogleSiteVerification, s.SignupBonusCoins, s.CardPrice, s.GoogleReviewUrl, s.CoinsForPhotoReview);

    private static string? Clean(string? v) => string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
