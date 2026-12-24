using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

[ApiController]
[Route("api/analytics")]
public class AnalyticsController(DekoraDbContext db) : ControllerBase
{
    // Pinged once per visit by the customer-app shell (see app.ts) — deliberately the
    // simplest possible visit counter: one row per calendar day, incremented on every ping.
    // No cookies, no per-visitor identity, nothing that needs a consent decision beyond what
    // the site's existing consent banner already covers.
    [HttpPost("visit")]
    [AllowAnonymous]
    public async Task<IActionResult> RecordVisit()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var metric = await db.DailyMetrics.FirstOrDefaultAsync(m => m.Date == today);
        if (metric is null)
        {
            metric = new DailyMetric { Date = today };
            db.DailyMetrics.Add(metric);
        }

        metric.VisitorCount++;
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpGet("daily")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<DailyMetricDto>>> GetDaily([FromQuery] string range = "7d")
    {
        var days = range == "30d" ? 30 : 7;
        var sinceDate = DateTimeOffset.UtcNow.UtcDateTime.Date.AddDays(-(days - 1));
        var since = new DateTimeOffset(sinceDate, TimeSpan.Zero);
        var sinceDateOnly = DateOnly.FromDateTime(sinceDate);

        var visitorCounts = await db.DailyMetrics
            .AsNoTracking()
            .Where(m => m.Date >= sinceDateOnly)
            .ToDictionaryAsync(m => m.Date, m => m.VisitorCount);

        var orders = await db.Orders.AsNoTracking().Where(o => o.CreatedAt >= since).ToListAsync();
        var ordersByDay = orders
            .GroupBy(o => DateOnly.FromDateTime(o.CreatedAt.UtcDateTime.Date))
            .ToDictionary(g => g.Key, g => (Count: g.Count(), LoggedIn: g.Select(o => o.CustomerId).Where(c => c != null).Distinct().Count()));

        var result = Enumerable.Range(0, days)
            .Select(i => DateOnly.FromDateTime(sinceDate.AddDays(i)))
            .Select(date =>
            {
                visitorCounts.TryGetValue(date, out var visitors);
                ordersByDay.TryGetValue(date, out var orderStats);
                return new DailyMetricDto(date, visitors, orderStats.Count, orderStats.LoggedIn);
            })
            .ToList();

        return Ok(result);
    }

    // Real order data, live-aggregated — always accurate regardless of range.
    [HttpGet("sales-per-day")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<DailySalesDto>>> GetSalesPerDay([FromQuery] string range = "7d")
    {
        var days = range == "30d" ? 30 : 7;
        var sinceDate = DateTimeOffset.UtcNow.UtcDateTime.Date.AddDays(-(days - 1));
        var since = new DateTimeOffset(sinceDate, TimeSpan.Zero);

        var orders = await db.Orders.AsNoTracking().Where(o => o.CreatedAt >= since && o.Status != OrderStatus.Cancelled).ToListAsync();
        // Cancelled orders are no money. Subtotal, not Total — the delivery fee isn't the owner's money (paid straight to the
        // courier, or waived for pickup), so summing Total here would report revenue that's
        // never actually collected.
        var grouped = orders
            .GroupBy(o => DateOnly.FromDateTime(o.CreatedAt.UtcDateTime.Date))
            .ToDictionary(g => g.Key, g => (Count: g.Count(), Revenue: g.Sum(o => o.Subtotal)));

        var result = Enumerable.Range(0, days)
            .Select(i => DateOnly.FromDateTime(sinceDate.AddDays(i)))
            .Select(date => grouped.TryGetValue(date, out var stats)
                ? new DailySalesDto(date, stats.Count, stats.Revenue)
                : new DailySalesDto(date, 0, 0))
            .ToList();

        return Ok(result);
    }

    // Revenue split by category, for the pie chart — a product can belong to more than one
    // category, so each order line is attributed to that product's first (primary) category,
    // the same convention the admin product list already uses for its category badge.
    [HttpGet("by-category")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<CategorySalesDto>>> GetSalesByCategory([FromQuery] string range = "30d")
    {
        var days = range == "7d" ? 7 : 30;
        var since = new DateTimeOffset(DateTimeOffset.UtcNow.UtcDateTime.Date.AddDays(-(days - 1)), TimeSpan.Zero);

        var items = await db.OrderItems
            .AsNoTracking()
            .Where(i => i.Order!.CreatedAt >= since)
            .Select(i => new { i.ProductId, i.LineTotal })
            .ToListAsync();

        var productIds = items.Select(i => i.ProductId).Distinct().ToList();
        var products = await db.Products
            .AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .Select(p => new { p.Id, p.Categories })
            .ToListAsync();
        var primaryCategoryByProduct = products.ToDictionary(
            p => p.Id,
            p => p.Categories.Count > 0 ? p.Categories[0].ToString() : "Uncategorized");

        var result = items
            .GroupBy(i => primaryCategoryByProduct.GetValueOrDefault(i.ProductId, "Uncategorized"))
            .Select(g => new CategorySalesDto(g.Key, g.Count(), g.Sum(x => x.LineTotal)))
            .OrderByDescending(c => c.Revenue)
            .ToList();

        return Ok(result);
    }

    // Best sellers by revenue in the range — the "what's actually working" view that a plain
    // trend chart can't show.
    [HttpGet("top-products")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<TopProductDto>>> GetTopProducts(
        [FromQuery] string range = "30d", [FromQuery] int take = 5)
    {
        var days = range == "7d" ? 7 : 30;
        var since = new DateTimeOffset(DateTimeOffset.UtcNow.UtcDateTime.Date.AddDays(-(days - 1)), TimeSpan.Zero);

        // GroupBy-with-aggregate over the Order join doesn't translate to SQL here, so pull the
        // (small, range-bounded) raw rows and aggregate in memory — same pattern as the
        // category breakdown above.
        var items = await db.OrderItems
            .AsNoTracking()
            .Where(i => i.Order!.CreatedAt >= since)
            .Select(i => new { i.ProductId, i.ProductNameSnapshot, i.Quantity, i.LineTotal })
            .ToListAsync();

        var result = items
            .GroupBy(i => new { i.ProductId, i.ProductNameSnapshot })
            .Select(g => new TopProductDto(g.Key.ProductId, g.Key.ProductNameSnapshot, g.Sum(i => i.Quantity), g.Sum(i => i.LineTotal)))
            .OrderByDescending(p => p.Revenue)
            .Take(take)
            .ToList();

        return Ok(result);
    }

    [HttpGet("channels")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<ChannelSplitDto>> GetChannels([FromQuery] string range = "7d")
    {
        var days = range == "30d" ? 30 : 7;
        var since = new DateTimeOffset(DateTimeOffset.UtcNow.UtcDateTime.Date.AddDays(-(days - 1)), TimeSpan.Zero);

        var orders = await db.Orders.AsNoTracking().Include(o => o.Items).Where(o => o.CreatedAt >= since).ToListAsync();
        var live = orders.Where(o => o.Status != OrderStatus.Cancelled).ToList();
        var web = live.Where(o => !o.IsManualEntry).ToList();
        var byHand = live.Where(o => o.IsManualEntry).ToList();

        var addonIds = (await db.Products.AsNoTracking().Where(p => p.IsAddon).Select(p => p.Id).ToListAsync()).ToHashSet();
        var addonLines = live.SelectMany(o => o.Items.Where(i => addonIds.Contains(i.ProductId)).Select(i => (o.Id, i.LineTotal))).ToList();
        var taps = await db.DmLeads.CountAsync(l => l.CreatedAt >= since);

        return Ok(new ChannelSplitDto(
            web.Count, web.Sum(o => o.Subtotal),
            byHand.Count, byHand.Sum(o => o.Subtotal),
            orders.Count - live.Count, taps,
            addonLines.Select(x => x.Id).Distinct().Count(), addonLines.Sum(x => x.LineTotal)));
    }

    [HttpGet("overview")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AnalyticsOverviewDto>> GetOverview()
    {
        // Cancelled orders are no money. Subtotal, not Total — see the same note in GetSalesPerDay above.
        var totalOrders = await db.Orders.CountAsync(o => o.Status != OrderStatus.Cancelled);
        var totalRevenue = await db.Orders.Where(o => o.Status != OrderStatus.Cancelled).SumAsync(o => (decimal?)o.Subtotal) ?? 0;
        var totalCustomers = await db.Users.CountAsync(u => !db.UserRoles.Any(ur => ur.UserId == u.Id && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == Roles.Admin)));
        var pendingOrders = await db.Orders.CountAsync(o => o.Status == OrderStatus.PendingConfirmation);
        var averageOrderValue = totalOrders == 0 ? 0 : totalRevenue / totalOrders;

        var todayStart = new DateTimeOffset(DateTimeOffset.UtcNow.UtcDateTime.Date, TimeSpan.Zero);
        var salesToday = await db.Orders.Where(o => o.CreatedAt >= todayStart && o.Status != OrderStatus.Cancelled).SumAsync(o => (decimal?)o.Subtotal) ?? 0;

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var visitorsToday = await db.DailyMetrics
            .Where(m => m.Date == today)
            .Select(m => m.VisitorCount)
            .FirstOrDefaultAsync();

        return Ok(new AnalyticsOverviewDto(totalOrders, totalRevenue, totalCustomers, pendingOrders, averageOrderValue, salesToday, visitorsToday));
    }

    // How good the orders are, this period against the one before (same length): average order,
    // items per order, orders with an add-on, which sizes are chosen, orders per 100 visits.
    // Cancelled and refused-at-the-door orders are left out of these and counted on their own.
    [HttpGet("quality")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderQualityDto>> GetQuality([FromQuery] int days = 28)
    {
        days = Math.Clamp(days, 7, 90);
        var now = DateTimeOffset.UtcNow;
        var start = now.AddDays(-days);
        var prevStart = start.AddDays(-days);
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items)
            .Where(o => o.CreatedAt >= prevStart && !o.IsManualEntry).ToListAsync();
        var addonIds = (await db.Products.AsNoTracking().Where(p => p.IsAddon).Select(p => p.Id).ToListAsync()).ToHashSet();
        var visits = await db.DailyMetrics.AsNoTracking()
            .Where(m => m.Date >= DateOnly.FromDateTime(prevStart.UtcDateTime))
            .Select(m => new { m.Date, m.VisitorCount }).ToListAsync();

        OrderQualityPeriodDto Period(DateTimeOffset from, DateTimeOffset to)
        {
            var all = orders.Where(o => o.CreatedAt >= from && o.CreatedAt < to).ToList();
            var live = all.Where(o => o.Status != OrderStatus.Cancelled).ToList();
            var n = live.Count;
            var v = visits.Where(m => m.Date >= DateOnly.FromDateTime(from.UtcDateTime) && m.Date < DateOnly.FromDateTime(to.UtcDateTime)).Sum(m => m.VisitorCount);
            var sized = live.SelectMany(o => o.Items).Where(i => !string.IsNullOrEmpty(i.SelectedSize)).ToList();
            var sizes = sized.GroupBy(i => i.SelectedSize!).Select(g => new SizeShareDto(g.Key, g.Sum(i => i.Quantity)))
                .OrderByDescending(x => x.Count).Take(8).ToList();
            return new OrderQualityPeriodDto(
                n,
                live.Sum(o => o.Subtotal),
                n == 0 ? 0 : Math.Round(live.Average(o => o.Subtotal)),
                n == 0 ? 0 : Math.Round(live.Average(o => (double)o.Items.Sum(i => i.Quantity)), 2),
                n == 0 ? 0 : Math.Round(100.0 * live.Count(o => o.Items.Any(i => addonIds.Contains(i.ProductId))) / n, 1),
                v,
                v == 0 ? 0 : Math.Round(100.0 * n / v, 2),
                all.Count(o => o.Status == OrderStatus.Cancelled && !o.RefusedAtDoor),
                all.Count(o => o.Status == OrderStatus.Cancelled && o.RefusedAtDoor),
                sizes);
        }

        return Ok(new OrderQualityDto(days, Period(start, now), Period(prevStart, start)));
    }
}
