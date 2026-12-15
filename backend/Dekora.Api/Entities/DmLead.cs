namespace Dekora.Api.Entities;

// Logged when a customer taps "Message us on Instagram" on a product (design-handoff/docs/07 ›
// DmLead). Lets the owner see how many orders start in the DMs.
public class DmLead
{
    public Guid Id { get; set; }
    public Guid ProductId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
