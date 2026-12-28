namespace Dekora.Api.DTOs;

public record CreateReviewRequest(Guid ProductId, int Rating, string Text, string? ReviewerName);

// Photos: only approved ones (addresses like /uploads/rv-….jpg).
// Coins (only in the answer to the person who wrote it): coins this review will bring them, now
// or once their order arrives; 0 when it brings none (no order of this product, or already had them).
public record ReviewDto(Guid Id, Guid ProductId, string ReviewerName, int Rating, string Text, DateTimeOffset CreatedAt,
    IReadOnlyList<string>? Photos = null, int Coins = 0, bool PhotosWaiting = false, bool CoinsAfterDelivery = false);

public record ReviewPhotoAdminDto(Guid Id, string Url, string Status);

public record ReviewAdminDto(
    Guid Id, Guid ProductId, string ProductName, string ReviewerName, int Rating, string Text, DateTimeOffset CreatedAt,
    string Status = "approved", bool HasAccount = false, bool CoinsAwarded = false,
    string? ProductNameEn = null, string? ProductNameSq = null,
    // "Купено": the account has a delivered order of this product. Coins: given for this review so far.
    bool Bought = false, int Coins = 0, IReadOnlyList<ReviewPhotoAdminDto>? Photos = null);

public record SetReviewStatusRequest(string Status);

public record RatingBreakdownDto(int Rating, int Count);

public record ReviewStatsDto(int TotalReviews, double AverageRating, IReadOnlyList<RatingBreakdownDto> Breakdown, int Waiting = 0);
