using Microsoft.AspNetCore.Identity;

namespace Dekora.Api.Entities;

public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public int Points { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

    // For team members (Admin role): "orders" (Overview + Orders), "products" (also Products),
    // or null / "everything". Enforced by AdminAccessMiddleware.
    public string? AdminAccess { get; set; }
}
