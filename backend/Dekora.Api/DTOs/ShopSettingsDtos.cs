namespace Dekora.Api.DTOs;

// Same shape for reading and saving. The public GET blanks PromoCode (customers type it in;
// it's checked by POST /api/promo/validate) and fills the two read-only flags.
public record ShopSettingsDto(
    decimal DeliveryFee,
    decimal? FreeDeliveryOver,
    string UsualDeliveryText,
    List<string> Weekdays,
    List<DateOnly> ClosedDates,
    int CoinsPer100Den,
    decimal CoinValueDen,
    int CoinsForReview,
    int CoinsMinimumToSpend,
    DateOnly? PersonalisationFreeUntil,
    decimal PersonalisationPrice,
    int RibbonMaxLetters,
    int BalloonMaxLetters,
    bool AutoApproveReviews,
    bool SaleEnabled,
    string SaleName,
    string? SaleNameEn,
    string? SaleNameSq,
    int SalePercent,
    DateTimeOffset? SaleStartsAt,
    DateTimeOffset? SaleEndsAt,
    List<string> SaleCategories,
    bool PromoEnabled,
    string? PromoCode,
    int PromoPercent,
    // Read-only, filled by the server.
    bool SaleActiveNow = false,
    bool PromoActiveNow = false,
    string? DmGreeting = null,
    string? DmGreetingEn = null,
    string? DmGreetingSq = null,
    string? MetaPixelId = null,
    string? GoogleAnalyticsId = null,
    string? GoogleSiteVerification = null,
    int SignupBonusCoins = 20,
    decimal CardPrice = 50,
    string? GoogleReviewUrl = null,
    int CoinsForPhotoReview = 100);

public record CreateDmLeadRequest(Guid ProductId);
