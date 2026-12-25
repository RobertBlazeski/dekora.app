namespace Dekora.Api.DTOs;

public record ProductImageDto(Guid Id, string Url, string? ColorTag);
public record ProductSizeDto(Guid Id, string Name, string? Description, decimal Price, decimal? DiscountedPrice,
    string? NameEn = null, string? NameSq = null, string? DescriptionEn = null, string? DescriptionSq = null, bool NoShopSale = false,
    // Owner views only: the size's own sale price (DiscountedPrice there is the same; kept for clarity).
    decimal? OwnDiscountedPrice = null,
    // Roses in this size: the owner's number, else read from "25 рози" (ProductTraits).
    int? RoseCount = null);
public record CustomSizeStepDto(int UpTo, decimal Fee);
public record ProductColorDto(Guid Id, string Name, string HexValue, bool SoldOut, string? NameEn = null, string? NameSq = null);
public record ProductColorGroupDto(Guid Id, string Name, int SortOrder, IReadOnlyList<ProductColorDto> Colors, string? NameEn = null, string? NameSq = null);
public record ProductExtraDto(Guid Id, string Name, string? NameEn, string? NameSq, decimal Price, bool CustomTextEnabled);

// A size as the lists know it (gift maker, combinations): its price now and what's in it.
public record ListSizeDto(string Name, string? NameEn, string? NameSq, decimal Price, int? RoseCount, string? Note, string? NoteEn, string? NoteSq);

public record ProductListItemDto(
    Guid Id,
    string Name,
    string? NameEn,
    string? NameSq,
    decimal BasePrice,
    // The lowest price a customer could actually pay for this product right now — across all
    // fixed sizes (or just BasePrice when there are none), using each option's discounted price
    // where one is set. What shop/trending listings show, so "from X ден" is never wrong.
    decimal LowestPrice,
    bool IsDiscounted,
    int? DiscountPercent,
    IReadOnlyList<string> Categories,
    bool SoldOut,
    bool IsTrending,
    bool IsFeatured,
    string? PrimaryImageUrl,
    int? TrendingOrder = null,
    string? Slug = null,
    bool IsAddon = false,
    // More than one price (sizes or a chosen amount): only then the shop writes "од".
    bool HasPriceRange = false,
    // Products that are one thing in several colours (the 40 cm teddies) share a family and show
    // as one card in the shop. Set by the owner, or worked out for teddies by size.
    string? FamilyKey = null,
    string? FamilyLabel = null,
    string? FamilyLabelEn = null,
    string? FamilyLabelSq = null,
    string? ColorFamily = null,
    // bear | bouquet | box | sweets | … (for mixing the shop order).
    string? Kind = null,
    // ribbon | balloon | none, or null when the owner hasn't said: the cards show a name on the
    // ribbon only where the gift really comes with one.
    string? LetteringType = null,
    // Two or more fixed sizes, the smallest price first; null when there is nothing to choose.
    IReadOnlyList<ListSizeDto>? Sizes = null);

public record ProductDetailDto(
    Guid Id,
    string Name,
    string? NameEn,
    string? NameSq,
    string Description,
    string? DescriptionEn,
    string? DescriptionSq,
    decimal BasePrice,
    decimal? DiscountedPrice,
    IReadOnlyList<string> Categories,
    IReadOnlyList<string> Tags,
    IReadOnlyList<string> ShowcaseCategories,
    bool SoldOut,
    bool IsTrending,
    bool IsFeatured,
    bool SizesEnabled,
    bool CustomSizeEnabled,
    decimal? CustomSizeUnitPrice,
    string? CustomSizeUnitLabel,
    decimal? CustomSizeBaseFee,
    bool ExtrasEnabled,
    bool CustomTextEnabled,
    IReadOnlyList<ProductImageDto> Images,
    IReadOnlyList<ProductSizeDto> Sizes,
    IReadOnlyList<ProductColorGroupDto> ColorGroups,
    IReadOnlyList<ProductExtraDto> Extras,
    string? LetteringType,
    bool CardEnabled,
    string? Slug = null,
    bool IsAddon = false,
    IReadOnlyList<Guid>? AddonProductIds = null,
    IReadOnlyList<Guid>? AddonExcludedIds = null,
    string? CustomSizeUnitLabelEn = null,
    string? CustomSizeUnitLabelSq = null,
    int? CustomSizeMin = null,
    int? CustomSizeMax = null,
    IReadOnlyList<CustomSizeStepDto>? CustomSizeSteps = null,
    // Gift traits as set by the owner (null = worked out) and as worked out now.
    ProductTraitsDto? Traits = null,
    string? FamilyKey = null,
    string? FamilyLabel = null,
    string? FamilyLabelEn = null,
    string? FamilyLabelSq = null,
    BoxLookDto? BoxLook = null);

/// <summary>The owner's drawing of a box: shape, chocolates, pattern, and the numbers for each size.</summary>
public record BoxLookDto(string Shape, string? Sweet, string? Pattern, bool Flip, string? Box, string? Tone, List<BoxLookSizeDto>? Sizes);
/// <summary>R roses and S chocolates; Cells = arranged by hand, each [x, y, 0 rose | 1 chocolate].</summary>
public record BoxLookSizeDto(string Name, int R, int S, List<double[]>? Cells = null);

/// <summary>What the gift is made of: the owner's setting (null = automatic) and the automatic value.</summary>
public record ProductTraitsDto(string? ColorFamily, bool? HasRoses, bool? HasBear, bool? HasSweets,
    string? AutoColorFamily, bool AutoHasRoses, bool AutoHasBear, bool AutoHasSweets);

public record UpsertProductSizeRequest(string Name, string? Description, decimal Price, decimal? DiscountedPrice, bool NoShopSale = false, int? RoseCount = null);
public record UpsertProductColorRequest(string Name, string HexValue, bool SoldOut);
public record UpsertProductColorGroupRequest(string Name, int SortOrder, List<UpsertProductColorRequest> Colors);
public record UpsertProductExtraRequest(string Name, string? NameEn, string? NameSq, decimal Price, bool CustomTextEnabled);
public record UpsertProductImageRequest(string Url, string? ColorTag);

public record UpsertProductRequest(
    string Name,
    string? NameEn,
    string? NameSq,
    string Description,
    string? DescriptionEn,
    string? DescriptionSq,
    decimal BasePrice,
    decimal? DiscountedPrice,
    List<string> Categories,
    List<string> Tags,
    List<string> ShowcaseCategories,
    bool SoldOut,
    bool SizesEnabled,
    bool CustomSizeEnabled,
    decimal? CustomSizeUnitPrice,
    string? CustomSizeUnitLabel,
    decimal? CustomSizeBaseFee,
    bool ExtrasEnabled,
    bool CustomTextEnabled,
    List<UpsertProductImageRequest> Images,
    List<UpsertProductSizeRequest> Sizes,
    List<UpsertProductColorGroupRequest> ColorGroups,
    List<UpsertProductExtraRequest> Extras,
    string? LetteringType = null,
    bool CardEnabled = true,
    bool IsAddon = false,
    List<Guid>? AddonProductIds = null,
    List<Guid>? AddonExcludedIds = null,
    int? CustomSizeMin = null,
    int? CustomSizeMax = null,
    List<CustomSizeStepDto>? CustomSizeSteps = null,
    string? ColorFamily = null,
    bool? HasRoses = null,
    bool? HasBear = null,
    bool? HasSweets = null,
    string? FamilyKey = null,
    string? FamilyLabel = null,
    string? FamilyLabelEn = null,
    string? FamilyLabelSq = null,
    BoxLookDto? BoxLook = null);

/// <summary>One version on the product page: "small" (Со додаток) or "big" (Голем гест).</summary>
public record GiftVersionDto(string Key, IReadOnlyList<AddonSuggestionDto> Items);

/// <summary>"Смени": Key similar | bigger | pair; each option is one or two things that replace it.</summary>
public record SwapGroupDto(string Key, IReadOnlyList<IReadOnlyList<AddonSuggestionDto>> Options);

public record SetSoldOutRequest(bool SoldOut);
public record SetTrendingRequest(bool IsTrending, int? TrendingOrder);
public record SetFeaturedRequest(bool IsFeatured);
public record SetAddonRequest(bool IsAddon);

// One suggested add-on (product page set, bag sheet, bag page). HasOptions = more than one size or colour to pick,
// so the card opens the quick view instead of adding straight away. OrderedTogether = how many
// real orders had this together with what's in the bag (only shown when it's a meaningful number).
public record AddonSuggestionDto(
    Guid Id,
    string Name,
    string? NameEn,
    string? NameSq,
    string? Slug,
    decimal BasePrice,
    decimal LowestPrice,
    bool IsDiscounted,
    string? PrimaryImageUrl,
    bool IsAddon,
    bool HasOptions,
    int OrderedTogether,
    // The size that fits the gift best (null = no sizes). LowestPrice is that size's price.
    string? SuggestedSize = null,
    // Adding it reaches free delivery (the bag was this close).
    bool ClosesFreeDelivery = false);

// GET /products/authoring-hints: learned from the owner's own products for the editor.
public record ColourHintDto(string Name, string HexValue);
public record ColourGroupHintDto(string Name, IReadOnlyList<ColourHintDto> Colors, int UsedIn, string LastProduct);
public record TagHintDto(string Tag, int Count);
public record AuthoringHintsDto(IReadOnlyList<ColourGroupHintDto> ColourGroups, IReadOnlyList<TagHintDto> Tags);
