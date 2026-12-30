namespace Dekora.Api.Entities;

public class Product
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;

    // Sale price used when SizesEnabled is false (i.e. the product has a single price) — when
    // set and lower than BasePrice, the product is "discounted" and this is its selling price.
    // When SizesEnabled is true, discounting happens per-size instead (see ProductSize) so the
    // owner can put just one size on sale.
    public decimal? DiscountedPrice { get; set; }

    // Optional per-locale overrides — Name/Description are shown for "mk" (the site default)
    // and as the fallback for whichever of these the owner leaves blank, so translating a
    // product is opt-in per field rather than a requirement.
    public string? NameEn { get; set; }
    public string? NameSq { get; set; }

    public string Description { get; set; } = string.Empty;
    public string? DescriptionEn { get; set; }
    public string? DescriptionSq { get; set; }

    public decimal BasePrice { get; set; }

    // A product can belong to more than one category (e.g. both "Weddings" and "Just because")
    // — the owner picks one or more, there's no separate "primary" category. Stored as plain
    // names (not an enum) so the owner can add new categories from the product form instead of
    // being limited to a fixed list — see the Category entity for the canonical name list.
    public List<string> Categories { get; set; } = new();
    public List<string> Tags { get; set; } = new();

    // Subset of Categories the owner has explicitly picked this product's photo to represent on
    // the homepage "shop by occasion" tile — lets the owner control that image directly instead
    // of it being guessed automatically. A category with no product opted in for it falls back
    // to an automatic pick (see CategoriesController.GetAll).
    public List<string> ShowcaseCategories { get; set; } = new();

    // Whole-product sold-out toggle. Independent of per-color sold-out (see ProductColor.SoldOut).
    public bool SoldOut { get; set; }

    // Owner-curated (not algorithmic) — the admin dashboard picks which products show in the
    // "Trending now" rail on the homepage and product pages. TrendingOrder is optional manual
    // ordering among trending picks; null sorts after any explicitly ordered ones.
    public bool IsTrending { get; set; }
    public int? TrendingOrder { get; set; }

    // Separate from IsTrending — reserved for a future "Most ordered" home section; not
    // surfaced anywhere in the customer UI yet, just settable from the admin product form.
    public bool IsFeatured { get; set; }
    // A small gift that goes with a bigger one (teddy, chocolates, a card, a single balloon).
    // Offered in the "Complete the gift" row after something is added to the bag and in the bag
    // itself. Still a normal product: it has its own page and can be bought alone.
    public bool IsAddon { get; set; }
    // Optional: the add-ons the owner wants offered with THIS product, in order. They always go
    // first (up to 6); the rest is ranked by AddonRanker.
    public List<Guid> AddonProductIds { get; set; } = new();
    // Add-ons never offered with THIS product (e.g. no teddy next to a box that has a teddy inside).
    public List<Guid> AddonExcludedIds { get; set; } = new();

    // What the gift is made of, for the three versions on the product page ("Само ова / Со
    // додаток / Голем гест"): colours must suit each other, never roses added to roses, never a
    // bear added to a bear. Null = worked out from the name, categories and description
    // (ProductTraits); the owner can set them in the editor.
    public string? ColorFamily { get; set; }
    public bool? HasRoses { get; set; }
    public bool? HasBear { get; set; }
    public bool? HasSweets { get; set; }

    // Products sharing a FamilyKey show as one card in the shop ("Плишано мече 1 м · 4 бои");
    // each keeps its own page, address, photos and stock. Null = no family.
    public string? FamilyKey { get; set; }
    public string? FamilyLabel { get; set; }
    public string? FamilyLabelEn { get; set; }
    public string? FamilyLabelSq { get; set; }

    // The drawing of the box beside its sizes, set up by the owner (JSON, see BoxLooks). Null = no drawing.
    public string? BoxLook { get; set; }

    public bool SizesEnabled { get; set; }

    // Custom size uses a price calculator instead of a fixed size list: base unit price
    // times a quantity multiplier the customer picks (e.g. "60 ден per rose"), plus an
    // optional flat fee on top (e.g. "150 ден wrapping") added once regardless of quantity.
    public bool CustomSizeEnabled { get; set; }
    public decimal? CustomSizeUnitPrice { get; set; }
    public string? CustomSizeUnitLabel { get; set; }
    public decimal? CustomSizeBaseFee { get; set; }
    public string? CustomSizeUnitLabelEn { get; set; }
    public string? CustomSizeUnitLabelSq { get; set; }
    // Smallest / largest amount a customer can order (null = 1 / 999).
    public int? CustomSizeMin { get; set; }
    public int? CustomSizeMax { get; set; }
    // Wrapping/material fee that grows with the amount, instead of one flat fee: "up to 25 → 150,
    // up to 51 → 300, more → 600". Same length lists, ascending UpTo; the last step covers anything
    // bigger. Empty = CustomSizeBaseFee for any amount.
    public List<int> CustomSizeStepUpTo { get; set; } = new();
    public List<decimal> CustomSizeStepFee { get; set; } = new();

    public bool ExtrasEnabled { get; set; }

    // Opt-in per product — a free-text box on the product page where the customer can describe
    // exactly what they want (e.g. "Barcelona design with Lamine Yamal stickers, blue cardstock"
    // for a first-day-of-school pencil set). Off by default since most products don't need it;
    // OrderItem.CustomText already stores whatever the customer wrote regardless of this flag,
    // this only controls whether the input is shown to them.
    public bool CustomTextEnabled { get; set; }

    // Where the customer's lettering goes: "ribbon", "balloon" or "none". Null = decided from
    // the product's type (balloon products get balloon lettering, everything else the ribbon).
    public string? LetteringType { get; set; }

    // Whether the product page offers a handwritten card.
    public bool CardEnabled { get; set; } = true;

    // Can be ordered and opened by its id, but is left out of every list, search, suggestion,
    // set and the sitemap (the bouquet made in „Составете свој букет“).
    public bool Unlisted { get; set; }

    // Readable web address for the product page (/mk/product/{slug}), made from the Macedonian
    // name in Latin letters. Kept stable once set so shared links and Google results keep working.
    public string? Slug { get; set; }

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    public List<ProductImage> Images { get; set; } = new();
    public List<ProductSize> Sizes { get; set; } = new();
    public List<ProductColorGroup> ColorGroups { get; set; } = new();
    public List<ProductExtra> Extras { get; set; } = new();
    public List<Review> Reviews { get; set; } = new();
}
