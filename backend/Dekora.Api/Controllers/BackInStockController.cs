using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

public record CreateBackInStockRequest(Guid ProductId, string? Email, string? Phone, string? Locale = null);
public record BackInStockDto(Guid Id, Guid ProductId, string ProductName, string? Email, string? Phone, DateTimeOffset CreatedAt, DateTimeOffset? NotifiedAt);

[ApiController]
[Route("api/back-in-stock")]
public class BackInStockController(DekoraDbContext db) : ControllerBase
{
    // Public: a guest leaves an email or phone; a signed-in customer's account contact is used.
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<IActionResult> Create(CreateBackInStockRequest request)
    {
        if (!await db.Products.AnyAsync(p => p.Id == request.ProductId)) return NotFound();

        var customerId = User.GetUserId();
        var email = request.Email?.Trim();
        var phone = request.Phone?.Trim();
        if (customerId is not null && string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(phone))
        {
            var user = await db.Users.FindAsync(customerId.Value);
            email = user?.Email;
            phone = user?.PhoneNumber;
        }
        if (string.IsNullOrWhiteSpace(email) && string.IsNullOrWhiteSpace(phone))
            return Problem("Leave an email or phone so we can tell you.", statusCode: 400);
        if (email is { Length: > 200 } || phone is { Length: > 40 })
            return Problem("That contact looks too long.", statusCode: 400);

        // One open request per product and contact.
        var exists = await db.BackInStockRequests.AnyAsync(r =>
            r.ProductId == request.ProductId && r.NotifiedAt == null &&
            ((email != null && r.Email == email) || (phone != null && r.Phone == phone)));
        if (!exists)
        {
            db.BackInStockRequests.Add(new BackInStockRequest
            {
                ProductId = request.ProductId,
                Locale = request.Locale is "en" or "sq" ? request.Locale : "mk",
                CustomerId = customerId,
                Email = string.IsNullOrWhiteSpace(email) ? null : email,
                Phone = string.IsNullOrWhiteSpace(phone) ? null : phone,
            });
            await db.SaveChangesAsync();
        }
        return NoContent();
    }

    // Owner: open requests, newest first (shown in the dashboard's Products page).
    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<BackInStockDto>>> GetOpen()
    {
        var list = await db.BackInStockRequests.AsNoTracking()
            .Where(r => r.NotifiedAt == null)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new BackInStockDto(r.Id, r.ProductId, r.Product!.Name, r.Email, r.Phone, r.CreatedAt, r.NotifiedAt))
            .ToListAsync();
        return Ok(list);
    }
}
