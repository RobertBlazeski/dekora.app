namespace Dekora.Api.Entities;

// "Tell me when it's back" from Saved gifts (design-handoff/docs/07 › BackInStockRequest).
// The owner sees these per product; NotifiedAt is set once the customer has been told.
public class BackInStockRequest
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public Product? Product { get; set; }
    public Guid? CustomerId { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? NotifiedAt { get; set; }
    public string Locale { get; set; } = "mk";
}
