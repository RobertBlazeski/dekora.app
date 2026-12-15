namespace Dekora.Api.Entities;

// Owner's manual +/− coins on a customer (Customers › details), always with a reason, so the
// balance can be explained later (docs/07 › CoinAdjustment).
public class CoinAdjustment
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public int Amount { get; set; }
    public string Reason { get; set; } = string.Empty;
    public Guid? AdminId { get; set; }
    public string AdminName { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
