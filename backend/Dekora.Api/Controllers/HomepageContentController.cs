using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// Lets the owner change the homepage banner text/image (or feature a real product instead) from
// the admin dashboard without touching code — GET is public so the storefront can read it, PUT
// is admin-only.
[ApiController]
[Route("api/homepage-content")]
public class HomepageContentController(DekoraDbContext db, ShopSettingsService shopSettings, ITextTranslator translator) : ControllerBase
{
    private static readonly TimeSpan DefaultPromoCycleLength = TimeSpan.FromDays(1);
    private static readonly HashSet<string> CampaignColors = ["burgundy", "rose", "blush", "sage", "lavender", "sand", "forest", "navy"];

    [HttpGet]
    public async Task<ActionResult<HomepageContentDto>> Get()
    {
        var content = await db.HomepageContent
            .Include(c => c.FeaturedProduct).ThenInclude(p => p!.Sizes)
            .Include(c => c.FeaturedProduct).ThenInclude(p => p!.Images)
            .FirstOrDefaultAsync();

        var isNew = content is null;
        content ??= new Entities.HomepageContent();
        if (isNew) db.HomepageContent.Add(content);

        var effectiveEndsAt = ResolvePromoBannerCycle(content, DateTimeOffset.UtcNow, out var cycleChanged);
        if (isNew || cycleChanged) await db.SaveChangesAsync();

        return Ok(ToDto(content, effectiveEndsAt, ActiveSale.From(await shopSettings.GetAsync())));
    }

    // Always keeps the promo banner counting down to something: the owner's own end time while
    // it's still in the future, otherwise the current tick of a rolling default cycle that
    // restarts itself from "now" the moment it lapses.
    private static DateTimeOffset ResolvePromoBannerCycle(Entities.HomepageContent content, DateTimeOffset now, out bool cycleChanged)
    {
        cycleChanged = false;
        if (content.PromoBannerEndsAt is { } customEnd && customEnd > now)
            return customEnd;

        if (content.PromoBannerCycleAnchor is null || now >= content.PromoBannerCycleAnchor.Value + DefaultPromoCycleLength)
        {
            content.PromoBannerCycleAnchor = now;
            cycleChanged = true;
        }

        return content.PromoBannerCycleAnchor!.Value + DefaultPromoCycleLength;
    }

    [HttpPut]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<HomepageContentDto>> Update(UpdateHomepageContentRequest request, CancellationToken ct)
    {
        // Owner writes in Macedonian; empty English/Albanian versions are translated on save.
        var title = AutoTranslate.FillAsync(translator, request.BannerTitle, request.BannerTitleEn, request.BannerTitleSq, ct);
        var sub = AutoTranslate.FillAsync(translator, request.BannerSubtitle, request.BannerSubtitleEn, request.BannerSubtitleSq, ct);
        var cta = AutoTranslate.FillAsync(translator, request.BannerCtaLabel, request.BannerCtaLabelEn, request.BannerCtaLabelSq, ct);
        var promo = AutoTranslate.FillAsync(translator, request.PromoBannerText, request.PromoBannerTextEn, request.PromoBannerTextSq, ct);
        var cEye = AutoTranslate.FillAsync(translator, request.CampaignEyebrow, request.CampaignEyebrowEn, request.CampaignEyebrowSq, ct);
        var cTitle = AutoTranslate.FillAsync(translator, request.CampaignTitle, request.CampaignTitleEn, request.CampaignTitleSq, ct);
        var cText = AutoTranslate.FillAsync(translator, request.CampaignText, request.CampaignTextEn, request.CampaignTextSq, ct);
        var cCta = AutoTranslate.FillAsync(translator, request.CampaignCtaLabel, request.CampaignCtaLabelEn, request.CampaignCtaLabelSq, ct);
        await Task.WhenAll(title, sub, cta, promo, cEye, cTitle, cText, cCta);
        request = request with
        {
            BannerTitleEn = title.Result.En, BannerTitleSq = title.Result.Sq,
            BannerSubtitleEn = sub.Result.En, BannerSubtitleSq = sub.Result.Sq,
            BannerCtaLabelEn = cta.Result.En, BannerCtaLabelSq = cta.Result.Sq,
            PromoBannerTextEn = promo.Result.En, PromoBannerTextSq = promo.Result.Sq,
            CampaignEyebrowEn = cEye.Result.En, CampaignEyebrowSq = cEye.Result.Sq,
            CampaignTitleEn = cTitle.Result.En, CampaignTitleSq = cTitle.Result.Sq,
            CampaignTextEn = cText.Result.En, CampaignTextSq = cText.Result.Sq,
            CampaignCtaLabelEn = cCta.Result.En, CampaignCtaLabelSq = cCta.Result.Sq,
        };

        var content = await db.HomepageContent.FirstOrDefaultAsync();
        if (content is null)
        {
            content = new Entities.HomepageContent();
            db.HomepageContent.Add(content);
        }

        content.BannerTitle = request.BannerTitle;
        content.BannerTitleEn = request.BannerTitleEn;
        content.BannerTitleSq = request.BannerTitleSq;
        content.BannerSubtitle = request.BannerSubtitle;
        content.BannerSubtitleEn = request.BannerSubtitleEn;
        content.BannerSubtitleSq = request.BannerSubtitleSq;
        content.BannerImageUrl = request.BannerImageUrl;
        content.BannerCtaLabel = request.BannerCtaLabel;
        content.BannerCtaLabelEn = request.BannerCtaLabelEn;
        content.BannerCtaLabelSq = request.BannerCtaLabelSq;
        content.BannerCtaLink = request.BannerCtaLink;
        content.PromoBannerEnabled = request.PromoBannerEnabled;
        content.PromoBannerText = request.PromoBannerText;
        content.PromoBannerTextEn = request.PromoBannerTextEn;
        content.PromoBannerTextSq = request.PromoBannerTextSq;
        content.PromoBannerLink = request.PromoBannerLink;
        content.PromoBannerEndsAt = request.PromoBannerEndsAt;
        content.FeaturedProductId = request.FeaturedProductId;
        content.CampaignEnabled = request.CampaignEnabled;
        content.CampaignEyebrow = request.CampaignEyebrow;
        content.CampaignEyebrowEn = request.CampaignEyebrowEn;
        content.CampaignEyebrowSq = request.CampaignEyebrowSq;
        content.CampaignTitle = request.CampaignTitle;
        content.CampaignTitleEn = request.CampaignTitleEn;
        content.CampaignTitleSq = request.CampaignTitleSq;
        content.CampaignText = request.CampaignText;
        content.CampaignTextEn = request.CampaignTextEn;
        content.CampaignTextSq = request.CampaignTextSq;
        content.CampaignCtaLabel = request.CampaignCtaLabel;
        content.CampaignCtaLabelEn = request.CampaignCtaLabelEn;
        content.CampaignCtaLabelSq = request.CampaignCtaLabelSq;
        content.CampaignLink = request.CampaignLink;
        content.CampaignStartsAt = request.CampaignStartsAt;
        content.CampaignEndsAt = request.CampaignEndsAt;
        content.CampaignColor = CampaignColors.Contains(request.CampaignColor) ? request.CampaignColor : "burgundy";

        // A newly-set custom end time takes over the countdown immediately; clearing it (or
        // letting it lapse) hands back to the rolling default cycle, freshly restarted from now.
        var effectiveEndsAt = ResolvePromoBannerCycle(content, DateTimeOffset.UtcNow, out _);

        await db.SaveChangesAsync();

        // Reload with the featured product's pricing data included, now that the FK may have
        // changed — the tracked `content` doesn't have FeaturedProduct populated after a plain
        // FK assignment.
        var reloaded = await db.HomepageContent
            .AsNoTracking()
            .Include(c => c.FeaturedProduct).ThenInclude(p => p!.Sizes)
            .Include(c => c.FeaturedProduct).ThenInclude(p => p!.Images)
            .FirstAsync(c => c.Id == content.Id);

        return Ok(ToDto(reloaded, effectiveEndsAt, null));
    }

    private static HomepageContentDto ToDto(Entities.HomepageContent c, DateTimeOffset effectivePromoBannerEndsAt, ActiveSale? sale)
    {
        FeaturedProductDto? featured = null;
        if (c.FeaturedProduct is not null)
        {
            var pricing = ProductPricing.Summarize(c.FeaturedProduct, sale);
            featured = new FeaturedProductDto(
                c.FeaturedProduct.Id, c.FeaturedProduct.Name, c.FeaturedProduct.NameEn, c.FeaturedProduct.NameSq,
                c.FeaturedProduct.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault(), pricing.LowestPrice);
        }

        return new HomepageContentDto(
            c.BannerTitle, c.BannerTitleEn, c.BannerTitleSq,
            c.BannerSubtitle, c.BannerSubtitleEn, c.BannerSubtitleSq,
            c.BannerImageUrl,
            c.BannerCtaLabel, c.BannerCtaLabelEn, c.BannerCtaLabelSq, c.BannerCtaLink,
            c.PromoBannerEnabled, c.PromoBannerText, c.PromoBannerTextEn, c.PromoBannerTextSq, c.PromoBannerLink,
            c.PromoBannerEndsAt, effectivePromoBannerEndsAt, featured,
            c.CampaignEnabled,
            c.CampaignEyebrow, c.CampaignEyebrowEn, c.CampaignEyebrowSq,
            c.CampaignTitle, c.CampaignTitleEn, c.CampaignTitleSq,
            c.CampaignText, c.CampaignTextEn, c.CampaignTextSq,
            c.CampaignCtaLabel, c.CampaignCtaLabelEn, c.CampaignCtaLabelSq,
            c.CampaignLink, c.CampaignStartsAt, c.CampaignEndsAt, c.CampaignColor);
    }
}
