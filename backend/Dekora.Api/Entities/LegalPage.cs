namespace Dekora.Api.Entities;

// Owner-edited Terms / Privacy / Returns text (Settings › Contact, FAQ & legal). Written in
// Macedonian; English and Albanian are translated on save unless the owner typed them.
// When a page has no row the shop shows its built-in text.
public class LegalPage
{
    public Guid Id { get; set; }
    public string Key { get; set; } = string.Empty; // "terms" | "privacy" | "refund"
    public string Body { get; set; } = string.Empty;
    public string? BodyEn { get; set; }
    public string? BodySq { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
