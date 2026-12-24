namespace Dekora.Api.DTOs;

public record GiftSetItemDto(Guid ProductId, string Name, string? NameEn, string? NameSq, string? Slug, string? ImageUrl,
    string? Size, decimal Price, bool NeedsChoice, bool SoldOut);

public record GiftSetDto(Guid Id, string Name, string? NameEn, string? NameSq, string Description, string? DescriptionEn, string? DescriptionSq,
    string Audience, string? Occasion, bool Active, int SortOrder, IReadOnlyList<GiftSetItemDto> Items, decimal Total);

/// <summary>What the shop shows now: the occasion coming up (if any) and the sets for it, then the all-year ones.</summary>
public record GiftSetsNowDto(string? Season, int? DaysLeft, IReadOnlyList<GiftSetDto> Sets);

public record GiftSetRequest(string Name, string? Description, string Audience, string? Occasion, bool Active,
    IReadOnlyList<Guid> ProductIds, IReadOnlyList<string>? ProductSizes);

public record GiftSetOrderRequest(IReadOnlyList<Guid> Order);
