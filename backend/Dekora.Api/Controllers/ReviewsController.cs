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
using Microsoft.Extensions.Options;

namespace Dekora.Api.Controllers;

// Anyone can rate and comment on a product, logged in or not. Coins only go to an account with a
// delivered order of that product (see ReviewCoins). Up to 3 photos per review; each is approved
// separately by the owner, and a review with photos always waits for her, even with auto-approve.
[ApiController]
public class ReviewsController(DekoraDbContext db, ShopSettingsService shopSettings, ReviewPhotoLinks photoLinks,
    IOptions<ImageStorageOptions> imageOptions, ILogger<ReviewsController> logger) : ControllerBase
{
    private const int MaxPhotos = 3;
    private static readonly HashSet<string> PhotoTypes = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

    private static string StatusName(ReviewStatus s) => s switch
    {
        ReviewStatus.Approved => "approved",
        ReviewStatus.Hidden => "hidden",
        _ => "waiting",
    };

    private static ReviewStatus? ParseStatus(string s) => s switch
    {
        "approved" => ReviewStatus.Approved,
        "hidden" => ReviewStatus.Hidden,
        "waiting" => ReviewStatus.Waiting,
        _ => null,
    };

    private static List<string> ShownPhotos(IEnumerable<ReviewPhoto> photos) =>
        photos.Where(p => p.Status == ReviewStatus.Approved).OrderBy(p => p.SortOrder).Select(p => $"/uploads/{p.FileName}").ToList();

    private async Task ApproveAsync(Review review)
    {
        review.Status = ReviewStatus.Approved;
        review.ApprovedAt ??= DateTimeOffset.UtcNow;
        await ReviewCoins.SettleAsync(db, review, await shopSettings.GetAsync());
    }

    [HttpPost("api/reviews")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public Task<ActionResult<ReviewDto>> Create(CreateReviewRequest request) => CreateAsync(request, []);

    // The same, with up to 3 photos (multipart form: productId, rating, text, reviewerName, photos).
    [HttpPost("api/reviews/with-photos")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    [RequestSizeLimit(40 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 40 * 1024 * 1024)]
    public Task<ActionResult<ReviewDto>> CreateWithPhotos([FromForm] Guid productId, [FromForm] int rating, [FromForm] string? text,
        [FromForm] string? reviewerName, [FromForm] List<IFormFile>? photos) =>
        CreateAsync(new CreateReviewRequest(productId, rating, text ?? string.Empty, reviewerName), photos ?? []);

    private async Task<ActionResult<ReviewDto>> CreateAsync(CreateReviewRequest request, List<IFormFile> files)
    {
        if (request.Rating is < 1 or > 5)
            return Problem("Rating must be between 1 and 5.", statusCode: 400);
        if (files.Count > MaxPhotos)
            return Problem($"Up to {MaxPhotos} photos.", statusCode: 400);

        if (!await db.Products.AnyAsync(p => p.Id == request.ProductId))
            return Problem("Product not found.", statusCode: 404);

        // Photos first, so a bad file stops the review before anything is saved.
        var config = imageOptions.Value;
        var photoBytes = new List<byte[]>();
        foreach (var file in files)
        {
            if (file.Length == 0) continue;
            if (file.Length > config.MaxUploadSizeBytes)
                return Problem($"A photo is too large — max {config.MaxUploadSizeBytes / 1024 / 1024} MB.", statusCode: 400);
            if (!PhotoTypes.Contains(file.ContentType))
                return Problem("Only JPEG, PNG or WebP photos.", statusCode: 400);
            try
            {
                await using var stream = file.OpenReadStream();
                // 1600 px is plenty for a review photo; re-encoding drops all metadata (location included).
                var (status, jpeg) = UploadsController.ToCleanJpeg(stream, 1600, 85, config.MaxDecodedPixels);
                if (status != UploadsController.DecodeStatus.Success || jpeg is null)
                    return Problem("A photo could not be read. Try a JPEG or PNG.", statusCode: 400);
                photoBytes.Add(jpeg);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Review photo could not be processed");
                return Problem("A photo could not be read. Try a JPEG or PNG.", statusCode: 400);
            }
        }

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
        if (reviewerName.Length > 80) reviewerName = reviewerName[..80];

        var review = new Review
        {
            ProductId = request.ProductId,
            CustomerId = customerId,
            ReviewerName = reviewerName,
            Rating = request.Rating,
            Text = request.Text?.Trim() ?? string.Empty,
        };
        for (var i = 0; i < photoBytes.Count; i++)
        {
            var name = $"{ReviewPhotoLinks.Prefix}{Guid.NewGuid():N}.jpg";
            db.StoredImages.Add(new StoredImage { FileName = name, ContentType = "image/jpeg", Data = photoBytes[i] });
            review.Photos.Add(new ReviewPhoto { FileName = name, SortOrder = i });
        }

        db.Reviews.Add(review);
        var settings = await shopSettings.GetAsync();
        if (settings.AutoApproveReviews && review.Photos.Count == 0) await ApproveAsync(review);
        await db.SaveChangesAsync();

        // What it brings them: given now, or once their order of this product is delivered.
        var coins = 0;
        var afterDelivery = false;
        if (customerId is { } cid)
        {
            if (review.CoinsAmount > 0) coins = review.CoinsAmount;
            else
            {
                var same = await ReviewCoins.SameProductIdsAsync(db, review.ProductId);
                var hadCoins = await db.Reviews.AnyAsync(r => r.Id != review.Id && r.CustomerId == cid && same.Contains(r.ProductId) && r.CoinsAmount > 0);
                if (!hadCoins && await ReviewCoins.BoughtAsync(db, cid, same)) coins = settings.CoinsForReview;
                else if (!hadCoins && await ReviewCoins.OnTheWayAsync(db, cid, same)) { coins = settings.CoinsForReview; afterDelivery = true; }
            }
        }

        return Ok(new ReviewDto(review.Id, review.ProductId, review.ReviewerName, review.Rating, review.Text, review.CreatedAt,
            ShownPhotos(review.Photos), coins, review.Photos.Count > 0, afterDelivery));
    }

    [HttpGet("api/products/{productId:guid}/reviews")]
    public async Task<ActionResult<IReadOnlyList<ReviewDto>>> GetForProduct(Guid productId)
    {
        var reviews = await db.Reviews
            .AsNoTracking()
            .Include(r => r.Photos)
            .Where(r => r.ProductId == productId && r.Status == ReviewStatus.Approved)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(reviews.Select(r => new ReviewDto(r.Id, r.ProductId, r.ReviewerName, r.Rating, r.Text, r.CreatedAt, ShownPhotos(r.Photos))).ToList());
    }

    // Several products at once: the teddy page shows what was said about all of its teddies.
    [HttpGet("api/reviews/for")]
    public async Task<ActionResult<IReadOnlyList<ReviewDto>>> GetForProducts([FromQuery] string? ids)
    {
        var wanted = (ids ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(s => Guid.TryParse(s, out var g) ? g : Guid.Empty)
            .Where(g => g != Guid.Empty).Distinct().Take(60).ToList();
        if (wanted.Count == 0) return Ok(Array.Empty<ReviewDto>());

        var reviews = await db.Reviews
            .AsNoTracking()
            .Include(r => r.Photos)
            .Where(r => wanted.Contains(r.ProductId) && r.Status == ReviewStatus.Approved)
            .OrderByDescending(r => r.CreatedAt)
            .Take(60)
            .ToListAsync();

        return Ok(reviews.Select(r => new ReviewDto(r.Id, r.ProductId, r.ReviewerName, r.Rating, r.Text, r.CreatedAt, ShownPhotos(r.Photos))).ToList());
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
            .Select(r => new ReviewAdminDto(r.Id, r.ProductId, r.Product!.Name, r.ReviewerName, r.Rating, r.Text, r.CreatedAt, "approved", false, false, r.Product.NameEn, r.Product.NameSq, false, 0, null))
            .ToListAsync();

        return Ok(reviews);
    }

    // Admin moderation surface — every review across every product, newest first, for the
    // admin's Reviews page, with "Купено" / "Без нарачка" and the photos (signed links).
    [HttpGet("api/reviews")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<ReviewAdminDto>>> GetAllForAdmin()
    {
        var reviews = await db.Reviews
            .AsNoTracking()
            .Include(r => r.Product)
            .Include(r => r.Photos)
            .OrderBy(r => r.Status == ReviewStatus.Waiting || r.Photos.Any(p => p.Status == ReviewStatus.Waiting) ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt)
            .ToListAsync();

        var result = new List<ReviewAdminDto>(reviews.Count);
        var bought = new Dictionary<(Guid, Guid), bool>();
        foreach (var r in reviews)
        {
            var b = false;
            if (r.CustomerId is { } cid)
            {
                if (!bought.TryGetValue((cid, r.ProductId), out b))
                {
                    b = await ReviewCoins.BoughtAsync(db, cid, await ReviewCoins.SameProductIdsAsync(db, r.ProductId));
                    bought[(cid, r.ProductId)] = b;
                }
            }
            result.Add(ToAdmin(r, b));
        }
        return Ok(result);
    }

    private ReviewAdminDto ToAdmin(Review r, bool bought) => new(
        r.Id, r.ProductId, r.Product?.Name ?? "", r.ReviewerName, r.Rating, r.Text, r.CreatedAt,
        StatusName(r.Status), r.CustomerId != null, r.CoinsAwarded, r.Product?.NameEn, r.Product?.NameSq,
        bought, r.CoinsAmount,
        r.Photos.OrderBy(p => p.SortOrder).Select(p => new ReviewPhotoAdminDto(p.Id, photoLinks.AdminUrl(p.FileName), StatusName(p.Status))).ToList());

    private async Task<ReviewAdminDto> AdminDtoAsync(Review review)
    {
        var bought = review.CustomerId is { } cid
            && await ReviewCoins.BoughtAsync(db, cid, await ReviewCoins.SameProductIdsAsync(db, review.ProductId));
        return ToAdmin(review, bought);
    }

    // Approve / Hide from the owner's Reviews page. Approving a review never shows its photos:
    // each photo is approved on its own (then the coins are topped up to the photo amount).
    [HttpPatch("api/reviews/{id:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ReviewAdminDto>> SetStatus(Guid id, SetReviewStatusRequest request)
    {
        var review = await db.Reviews.Include(r => r.Product).Include(r => r.Photos).FirstOrDefaultAsync(r => r.Id == id);
        if (review is null) return NotFound();

        switch (ParseStatus(request.Status))
        {
            case ReviewStatus.Approved: await ApproveAsync(review); break;
            case { } s: review.Status = s; break;
            default: return Problem("Status must be approved, hidden or waiting.", statusCode: 400);
        }
        await db.SaveChangesAsync();
        return Ok(await AdminDtoAsync(review));
    }

    [HttpPatch("api/reviews/photos/{photoId:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ReviewAdminDto>> SetPhotoStatus(Guid photoId, SetReviewStatusRequest request)
    {
        var photo = await db.ReviewPhotos.FirstOrDefaultAsync(p => p.Id == photoId);
        if (photo is null) return NotFound();
        if (ParseStatus(request.Status) is not { } status)
            return Problem("Status must be approved, hidden or waiting.", statusCode: 400);
        photo.Status = status;

        var review = await db.Reviews.Include(r => r.Product).Include(r => r.Photos).FirstAsync(r => r.Id == photo.ReviewId);
        // Approving a photo of a waiting review approves the review too: the photo can't show without it.
        if (status == ReviewStatus.Approved && review.Status == ReviewStatus.Waiting) review.Status = ReviewStatus.Approved;
        if (review.Status == ReviewStatus.Approved)
        {
            review.ApprovedAt ??= DateTimeOffset.UtcNow;
            await ReviewCoins.SettleAsync(db, review, await shopSettings.GetAsync());
        }
        await db.SaveChangesAsync();
        return Ok(await AdminDtoAsync(review));
    }

    [HttpGet("api/reviews/stats")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ReviewStatsDto>> GetStats()
    {
        var waiting = await db.Reviews.CountAsync(r => r.Status == ReviewStatus.Waiting || r.Photos.Any(p => p.Status == ReviewStatus.Waiting));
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
        var review = await db.Reviews.Include(r => r.Photos).FirstOrDefaultAsync(r => r.Id == id);
        if (review is null) return NotFound();

        // Its photos go too (the files and their smaller copies).
        var names = review.Photos.Select(p => Path.GetFileNameWithoutExtension(p.FileName)).ToList();
        foreach (var n in names)
            db.StoredImages.RemoveRange(await db.StoredImages.Where(i => i.FileName.StartsWith(n)).ToListAsync());
        db.Reviews.Remove(review);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
