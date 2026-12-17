namespace Dekora.Api.Entities;

// A finished decoration Dekora has made, shown on the shop's "Декорации" page with photos and a
// description. It isn't sold through the cart: customers ask for a price (form, Instagram, WhatsApp).
public class DecorItem
{
    public Guid Id { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string? TitleEn { get; set; }
    public string? TitleSq { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? DescriptionEn { get; set; }
    public string? DescriptionSq { get; set; }
    // bday | first | christ | wed | baby | grad | biz | other ('' = any occasion)
    public string Occasion { get; set; } = string.Empty;
    public List<string> Images { get; set; } = [];
    public decimal? PriceFrom { get; set; }
    public bool IsVisible { get; set; } = true;
    public int SortOrder { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
