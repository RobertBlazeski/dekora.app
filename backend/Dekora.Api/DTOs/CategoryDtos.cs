namespace Dekora.Api.DTOs;

public record CategoryDto(Guid Id, string Name, string? NameEn, string? NameSq, int SortOrder, bool IsProductType, string? SampleImageUrl, bool ShowInMenu = true, bool IsFeatured = false, int ProductCount = -1, IReadOnlyList<Guid>? PinnedProductIds = null, string? Icon = null);

public record CreateCategoryRequest(string Name, string? NameEn = null, string? NameSq = null, bool IsProductType = false, string? Icon = null);

public record UpdateCategoryRequest(string Name, string? NameEn, string? NameSq, bool IsProductType);

// The menu as the owner arranged it: every category id in order, the ones to hide, and the one
// to feature at the top (null = none).
public record UpdateCategoryMenuRequest(List<Guid> Order, List<Guid> Hidden, Guid? FeaturedId);

// Null clears whichever product currently showcases this category, if any.
public record SetCategoryShowcaseRequest(Guid? ProductId);

// An icon id from the shop's icon pack; null = automatic (guessed from the name).
public record SetCategoryIconRequest(string? Icon);

public record CategoryPinsRequest(IReadOnlyList<Guid> ProductIds);
