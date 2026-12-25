namespace Dekora.Api.Entities;

// The canonical list of category names the owner can assign to products — seeded with the
// original 5 built-in ones, extensible from the admin product form. Product.Categories stores
// plain name strings (not a foreign key) so a product keeps its category label even if the
// canonical entry is later renamed or removed, matching how Tags already work.
public class Category
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameSq { get; set; }
    public int SortOrder { get; set; }

    // Splits the homepage (and the shop page's filter chips) into two separate groups — "Shop by
    // occasion" (Birthdays, Weddings, ...) and "Shop by type" (Bouquets, Balloons, Boxes, ...) —
    // rather than one long ranked list where a product-type category always loses to whichever
    // occasion happens to sort first. Editable any time via CategoriesController.Update.
    public bool IsProductType { get; set; }

    // Menu (phone drawer, computer menu, home pills): hidden categories still work in the shop,
    // they just aren't offered there. At most one is featured: it goes first, with its own design.
    public bool ShowInMenu { get; set; } = true;
    public bool IsFeatured { get; set; }

    // The owner's own first products in this category, in order (max 5). Null = never set: the
    // starting picks are seeded once; an empty list means "no picks".
    public List<Guid>? PinnedProductIds { get; set; }

    // The icon the owner picked from the shop's icon pack (frontend/shared/ui/category-icon.ts), by
    // its id, e.g. "teddy". Null = automatic: the apps guess one from the category's name.
    public string? Icon { get; set; }
}
