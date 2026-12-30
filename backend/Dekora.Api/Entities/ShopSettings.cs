namespace Dekora.Api.Entities;

// Single-row table the owner edits from Storefront and Settings (design-handoff/docs/07 ›
// ShopSettings). Replaces the appsettings "BusinessRules" values, which now only seed this row.
// Also holds the one shop-wide sale and the promo code (only one sale runs at a time).
public class ShopSettings
{
    public Guid Id { get; set; }

    // Delivery · ELS Kargo
    public decimal DeliveryFee { get; set; } = 170m;
    public decimal? FreeDeliveryOver { get; set; } = 3000m;
    public string UsualDeliveryText { get; set; } = "3–7";

    // Monday..Saturday (6 entries): "home" (home delivery), "office" (ELS office pickup only) or
    // "none" (no delivery that day). Sunday is always no delivery.
    public List<string> Weekdays { get; set; } = ["home", "home", "home", "home", "home", "office"];
    public List<DateOnly> ClosedDates { get; set; } = new();

    // Coins
    // Owner's rules (Dec 2026): 1 coin per 10 ден spent, 1 coin = 1 ден, usable from 300 coins,
    // +20 for creating an account, +30 for an approved review.
    public int CoinsPer100Den { get; set; } = 10;
    public decimal CoinValueDen { get; set; } = 0.5m;
    public int CoinsForReview { get; set; } = 50;
    // A review with an approved photo: this many in total (not added to CoinsForReview).
    public int CoinsForPhotoReview { get; set; } = 100;
    public int CoinsMinimumToSpend { get; set; } = 300;
    public int SignupBonusCoins { get; set; } = 20;

    // Personalisation (lettering on the ribbon/balloon and the handwritten card)
    // Free up to and including this day (Skopje time); null = always charged.
    public DateOnly? PersonalisationFreeUntil { get; set; } = new DateOnly(2027, 2, 14);
    public decimal PersonalisationPrice { get; set; } = 100m;
    // The handwritten card has its own, smaller price (owner: 50 ден).
    public decimal CardPrice { get; set; } = 50m;
    public int RibbonMaxLetters { get; set; } = 28;
    public int BalloonMaxLetters { get; set; } = 16;

    // Reviews wait for the owner's approval unless this is on.
    public bool AutoApproveReviews { get; set; }

    // Shop-wide sale. A product's own sale and this sale never stack: the customer gets the
    // better of the two (owner decision). Empty SaleCategories = everything.
    public bool SaleEnabled { get; set; }
    public string SaleName { get; set; } = string.Empty;
    public string? SaleNameEn { get; set; }
    public string? SaleNameSq { get; set; }
    public int SalePercent { get; set; } = 15;
    public DateTimeOffset? SaleStartsAt { get; set; }
    public DateTimeOffset? SaleEndsAt { get; set; }
    public List<string> SaleCategories { get; set; } = new();

    // Instagram DM greeting (first line of the message a customer copies from a product page).
    public string? DmGreeting { get; set; }
    public string? DmGreetingEn { get; set; }
    public string? DmGreetingSq { get; set; }

    // Marketing / search: Meta Pixel, Google Analytics (G-…) and the Search Console
    // verification code. Empty = not loaded.
    public string? MetaPixelId { get; set; }
    public string? GoogleAnalyticsId { get; set; }
    public string? GoogleSiteVerification { get; set; }

    // The business's Google review link (from Google Business Profile). Empty = nothing about
    // Google reviews is shown anywhere. Never tied to coins or any reward (Google's rules).
    public string? GoogleReviewUrl { get; set; }

    // Promo code: % off the products at checkout, on top of any sale.
    public bool PromoEnabled { get; set; }
    public string? PromoCode { get; set; }
    public int PromoPercent { get; set; } = 10;

    // "Сите подароци": the owner's first products for the whole shop (max 5). Null = never set.
    public List<Guid>? PinnedProductIds { get; set; }

    // The starting gift sets were added once (so deleting them all doesn't bring them back).
    public bool GiftSetsSeeded { get; set; }
    // The smaller Valentine's set (a rose box and a small teddy, about 1.200 ден), added once.
    public bool SmallSetSeeded { get; set; }
    // „Составете свој букет“: the hidden product „Букет по ваша желба“ was added once.
    public bool BuilderSeeded { get; set; }
    // The builder's settings (prices, colours, papers, switches) as JSON; empty = the starting
    // ones in Data/Builder/builder.json, switched off. See BouquetBuilderStore.
    public string? BouquetBuilderJson { get; set; }

    // Seasons the home page follows (hero button, first occasion chip), prepared ahead by the
    // owner: [{ from, to, button, buttonEn, buttonSq, link, chip }]. JSON, see SeasonDto.
    public string SeasonsJson { get; set; } = "[]";
}
