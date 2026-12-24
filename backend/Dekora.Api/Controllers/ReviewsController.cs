using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Dekora.Api.Services;
using Dekora.Api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// Open review system per the approved product-page spec: anyone can rate and comment on a
// product, logged in or not, with no purchase verification — a deliberate trade-off in favor of
// a frictionless review flow. The admin Reviews page's delete action is the moderation backstop.
[ApiController]
public class ReviewsController(DekoraDbContext db, ShopSettingsService shopSettings) : ControllerBase
{
    private static string StatusName(ReviewStatus s) => s switch
    {
        ReviewStatus.Approved => "approved",
        ReviewStatus.Hidden => "hidden",
        _ => "waiting",
    };

    // Approving gives the reviewer's account the review coins — once, ever, per review.
    private async Task ApproveAsync(Review review)
    {
        review.Status = ReviewStatus.Approved;
        review.ApprovedAt ??= DateTimeOffset.UtcNow;
        if (review.CustomerId is { } customerId && !review.CoinsAwarded)
        {
            var settings = await shopSettings.GetAsync();
            var customer = await db.Users.FirstOrDefaultAsync(u => u.Id == customerId);
            if (customer is not null && settings.CoinsForReview > 0)
            {
                customer.Points += settings.CoinsForReview;
                review.CoinsAwarded = true;
            }
        }
    }

    [HttpPost("api/reviews")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<ReviewDto>> Create(CreateReviewRequest request)
    {
        if (request.Rating is < 1 or > 5)
            return Problem("Rating must be between 1 and 5.", statusCode: 400);

        if (!await db.Products.AnyAsync(p => p.Id == request.ProductId))
            return Problem("Product not found.", statusCode: 404);

        var customerId = User.GetUserId();
        string reviewerName;
        if (!string.IsNullOrWhiteSpace(request.ReviewerName))
        {
            reviewerName = request.ReviewerName.Trim();
        }
        else if (customerId is not null)
        {
            var customer = await db.Users.FindAsync(customerId.Value);
            reviewerName = customer?.FullName ?? "Anonymous";
        }
        else
        {
            reviewerName = "Anonymous";
        }

        var review = new Review
        {
            ProductId = request.ProductId,
            CustomerId = customerId,
            ReviewerName = reviewerName,
            Rating = request.Rating,
            Text = request.Text?.Trim() ?? string.Empty,
        };

        db.Reviews.Add(review);
        if ((await shopSettings.GetAsync()).AutoApproveReviews) await ApproveAsync(review);
        await db.SaveChangesAsync();

        return Ok(new ReviewDto(review.Id, review.ProductId, review.ReviewerName, review.Rating, review.Text, review.CreatedAt));
    }

    [HttpGet("api/products/{productId:guid}/reviews")]
    public async Task<ActionResult<IReadOnlyList<ReviewDto>>> GetForProduct(Guid productId)
    {
        var reviews = await db.Reviews
            .AsNoTracking()
            .Where(r => r.ProductId == productId && r.Status == ReviewStatus.Approved)
            .OrderByDescending(r => r.CreatedAt)
            .Select(r => new ReviewDto(r.Id, r.ProductId, r.ReviewerName, r.Rating, r.Text, r.CreatedAt))
            .ToListAsync();

        return Ok(reviews);
    }

    // Home page "Kind words": the newest written 4–5 star reviews across the shop, with the
    // product name. Public; capped so the home page stays light.
    [HttpGet("api/reviews/recent")]
    [AllowAnonymous]
    public async Task<ActionResult<IReadOnlyList<ReviewAdminDto>>> GetRecent([FromQuery] int take = 8)
    {
        take = Math.Clamp(take, 1, 20);
        var reviews = await db.Reviews
            .AsNoTracking()
            .Include(r => r.Product)
            .Where(r => r.Status == ReviewStatus.Approved && r.Rating >= 4 && r.Text != "")
            .OrderByDescending(r => r.CreatedAt)
            .Take(take)
            .Select(r => new ReviewAdminDto(r.Id, r.ProductId, r.Product!.Name, r.ReviewerName, r.Rating, r.Text, r.CreatedAt, "approved", false, false, r.Product.NameEn, r.Product.NameSq))
            .ToListAsync();

        return Ok(reviews);
    }

    // Admin moderation surface — every review across every product, newest first, for the
    // admin's Reviews page.
    [HttpGet("api/reviews")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<ReviewAdminDto>>> GetAllForAdmin()
    {
        var reviews = await db.Reviews
            .AsNoTracking()
            .Include(r => r.Product)
            .OrderBy(r => r.Status == ReviewStatus.Waiting ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt)
            .Select(r => new
            {
                r.Id, r.ProductId, ProductName = r.Product!.Name, r.ReviewerName, r.Rating, r.Text, r.CreatedAt,
                r.Status, HasAccount = r.CustomerId != null, r.CoinsAwarded,
            })
            .ToListAsync();

        return Ok(reviews.Select(r => new ReviewAdminDto(
            r.Id, r.ProductId, r.ProductName, r.ReviewerName, r.Rating, r.Text, r.CreatedAt,
            StatusName(r.Status), r.HasAccount, r.CoinsAwarded)).ToList());
    }

    // Approve / Hide from the owner's Reviews page.
    [HttpPatch("api/reviews/{id:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ReviewAdminDto>> SetStatus(Guid id, SetReviewStatusRequest request)
    {
        var review = await db.Reviews.Include(r => r.Product).FirstOrDefaultAsync(r => r.Id == id);
        if (review is null) return NotFound();

        switch (request.Status)
        {
            case "approved": await ApproveAsync(review); break;
            case "hidden": review.Status = ReviewStatus.Hidden; break;
            case "waiting": review.Status = ReviewStatus.Waiting; break;
            default: return Problem("Status must be approved, hidden or waiting.", statusCode: 400);
        }
        await db.SaveChangesAsync();

        return Ok(new ReviewAdminDto(review.Id, review.ProductId, review.Product?.Name ?? "", review.ReviewerName, review.Rating,
            review.Text, review.CreatedAt, StatusName(review.Status), review.CustomerId != null, review.CoinsAwarded));
    }

    [HttpGet("api/reviews/stats")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ReviewStatsDto>> GetStats()
    {
        var waiting = await db.Reviews.CountAsync(r => r.Status == ReviewStatus.Waiting);
        var reviews = await db.Reviews.AsNoTracking().Where(r => r.Status == ReviewStatus.Approved).Select(r => r.Rating).ToListAsync();
        var total = reviews.Count;
        var average = total == 0 ? 0 : reviews.Average();
        var breakdown = Enumerable.Range(1, 5)
            .Select(rating => new RatingBreakdownDto(rating, reviews.Count(r => r == rating)))
            .OrderByDescending(b => b.Rating)
            .ToList();

        return Ok(new ReviewStatsDto(total, Math.Round(average, 2), breakdown, waiting));
    }

    [HttpDelete("api/reviews/{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var review = await db.Reviews.FindAsync(id);
        if (review is null) return NotFound();

        db.Reviews.Remove(review);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
