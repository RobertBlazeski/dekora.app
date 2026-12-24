namespace Dekora.Api.Entities;

// A ready-made set ("Само твоја": a heart bouquet and a red teddy). Its price is always the sum
// of its products as they are priced now: there is no set price and no invented "before" price.
// One tap adds every product as its own bag line, so stock, colours and orders work as usual.
public class GiftSet
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameSq { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? DescriptionEn { get; set; }
    public string? DescriptionSq { get; set; }
    // Who it's for: "her", "mom", "kid" (tabs: За неа / За мама / За дете).
    public string Audience { get; set; } = "her";
    // The products in order; the first is the big photo. Same length lists.
    public List<Guid> ProductIds { get; set; } = new();
    // Optional size name per product ("" = the product's default size).
    public List<string> ProductSizes { get; set; } = new();
    // The occasion category it's made for ("Ден на вљубените"). Shown only while that occasion
    // is coming up; null = all year.
    public string? Occasion { get; set; }
    public bool Active { get; set; } = true;
    public int SortOrder { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
