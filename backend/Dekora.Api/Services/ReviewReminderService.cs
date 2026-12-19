using Dekora.Api.Data;
using Dekora.Api.Enums;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Services;

// Two days after an order is marked Delivered, asks the customer how the gift was (once per
// order). Skipped when they already reviewed what they ordered after ordering it.
public class ReviewReminderService(IServiceScopeFactory scopes, ILogger<ReviewReminderService> logger) : BackgroundService
{
    public static readonly TimeSpan Delay = TimeSpan.FromDays(2);
    private static readonly TimeSpan Every = TimeSpan.FromMinutes(30);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Let the app finish starting (migrations run at startup).
        try { await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken); } catch (OperationCanceledException) { return; }
        using var timer = new PeriodicTimer(Every);
        do
        {
            try { await RunOnceAsync(stoppingToken); }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogWarning(ex, "Review reminders failed; will retry"); }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task<int> RunOnceAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<DekoraDbContext>();
        var emails = scope.ServiceProvider.GetRequiredService<CustomerEmails>();
        var due = DateTimeOffset.UtcNow - Delay;

        var orders = await db.Orders
            .Include(o => o.Items)
            .Where(o => o.Status == OrderStatus.Delivered && o.ReviewReminderSentAt == null && o.StatusUpdatedAt <= due)
            .OrderBy(o => o.StatusUpdatedAt)
            .Take(20)
            .ToListAsync(ct);

        foreach (var o in orders)
        {
            var productIds = o.Items.Select(i => i.ProductId).ToList();
            var reviewed = o.CustomerId is { } cid && await db.Reviews.AnyAsync(r => r.CustomerId == cid && productIds.Contains(r.ProductId) && r.CreatedAt >= o.CreatedAt, ct);
            if (!reviewed) await emails.ReviewReminderAsync(o);
            o.ReviewReminderSentAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        return orders.Count;
    }
}
