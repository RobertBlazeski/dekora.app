using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Services;

// Coins for a website review (owner's rules, Dec 2026):
// - only for an account that has a Delivered order with that product (the same product, or one
//   of its colours: a family such as "40 cm teddy"; sizes are options of one product);
// - once per customer per product;
// - CoinsForReview for the review, CoinsForPhotoReview in total once one of its photos is approved;
// - the same for any number of stars;
// - written before the order arrived? The coins come when it is delivered.
public static class ReviewCoins
{
    /// <summary>Products that count as "this product" for a review: itself and the other colours of its family.</summary>
    public static async Task<List<Guid>> SameProductIdsAsync(DekoraDbContext db, Guid productId, CancellationToken ct = default)
    {
        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == productId, ct);
        if (product is null) return [productId];
        var key = Family.KeyOf(product);
        if (key is null) return [productId];
        // Teddy families are worked out from the name, so look at the candidates in memory.
        var candidates = await db.Products.AsNoTracking()
            .Where(p => p.FamilyKey == key || p.Categories.Contains("Мечиња"))
            .ToListAsync(ct);
        return candidates.Where(p => Family.KeyOf(p) == key).Select(p => p.Id).Append(productId).Distinct().ToList();
    }

    public static Task<bool> BoughtAsync(DekoraDbContext db, Guid customerId, IReadOnlyCollection<Guid> productIds, CancellationToken ct = default) =>
        db.Orders.AsNoTracking().AnyAsync(o => o.CustomerId == customerId && o.Status == OrderStatus.Delivered
            && o.Items.Any(i => productIds.Contains(i.ProductId)), ct);

    /// <summary>An order of this product that is on its way (not delivered, not cancelled).</summary>
    public static Task<bool> OnTheWayAsync(DekoraDbContext db, Guid customerId, IReadOnlyCollection<Guid> productIds, CancellationToken ct = default) =>
        db.Orders.AsNoTracking().AnyAsync(o => o.CustomerId == customerId && o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled
            && o.Items.Any(i => productIds.Contains(i.ProductId)), ct);

    /// <summary>What this review is worth now: 0 until it's approved, then the review or the photo amount.</summary>
    public static int Worth(Review review, ShopSettings settings)
    {
        if (review.Status != ReviewStatus.Approved) return 0;
        var photo = review.Photos.Any(p => p.Status == ReviewStatus.Approved);
        return photo ? Math.Max(settings.CoinsForReview, settings.CoinsForPhotoReview) : settings.CoinsForReview;
    }

    /// <summary>
    /// Gives the review's coins if it has earned them (or tops them up after a photo is approved).
    /// Never takes coins back. Needs review.Photos loaded. The caller saves.
    /// </summary>
    public static async Task SettleAsync(DekoraDbContext db, Review review, ShopSettings settings, CancellationToken ct = default)
    {
        if (review.CustomerId is not { } customerId) return;
        var target = Worth(review, settings);
        if (target <= review.CoinsAmount) return;

        var same = await SameProductIdsAsync(db, review.ProductId, ct);
        if (!await BoughtAsync(db, customerId, same, ct)) return;
        // Once per customer per product: another review of theirs already has the coins.
        if (await db.Reviews.AnyAsync(r => r.Id != review.Id && r.CustomerId == customerId && same.Contains(r.ProductId) && r.CoinsAmount > 0, ct)) return;

        var customer = await db.Users.FirstOrDefaultAsync(u => u.Id == customerId, ct);
        if (customer is null) return;
        customer.Points += target - review.CoinsAmount;
        review.CoinsAmount = target;
        review.CoinsAwarded = true;
    }

    /// <summary>The order was just delivered: give the coins of approved reviews its customer wrote before.</summary>
    public static async Task SettleForDeliveredOrderAsync(DekoraDbContext db, Order order, ShopSettings settings, CancellationToken ct = default)
    {
        if (order.CustomerId is not { } customerId) return;
        var ids = new HashSet<Guid>();
        foreach (var productId in order.Items.Select(i => i.ProductId).Distinct())
            ids.UnionWith(await SameProductIdsAsync(db, productId, ct));
        var reviews = await db.Reviews.Include(r => r.Photos)
            .Where(r => r.CustomerId == customerId && ids.Contains(r.ProductId) && r.Status == ReviewStatus.Approved)
            .OrderBy(r => r.CreatedAt)
            .ToListAsync(ct);
        foreach (var review in reviews)
        {
            await SettleAsync(db, review, settings, ct);
            // Saved one at a time so "once per product" sees the review that just got its coins.
            await db.SaveChangesAsync(ct);
        }
    }
}
