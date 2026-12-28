using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Dekora.Api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// The owner's first screen in one small call: what needs doing today and how the shop is doing.
// Days are Skopje days (an order at 00:30 belongs to that day, not to yesterday in UTC), and
// cancelled orders never count as money. Helpers (orders/products access) get the work part;
// the money part is only for the owner.
[ApiController]
[Route("api/dashboard")]
[Authorize(Roles = Roles.Admin)]
public class DashboardController(DekoraDbContext db) : ControllerBase
{
    private static readonly TimeZoneInfo Skopje = FindZone();
    private static TimeZoneInfo FindZone()
    {
        foreach (var id in new[] { "Europe/Skopje", "Central European Standard Time" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch { }
        }
        return TimeZoneInfo.Utc;
    }

    /// <summary>ELS takes 3-7 days: a parcel for a chosen day goes out this many days before it.</summary>
    private const int SendDaysBefore = 3;

    public record TodayOrderDto(Guid Id, string OrderNumber, string CustomerName, string Phone, string? FirstItemName, int ItemCount,
        decimal Total, string Status, bool IsTetovo, string DeliveryMethod, DateOnly? PreferredDate, DateOnly? SendBy,
        DateTimeOffset CreatedAt, DateTimeOffset StatusUpdatedAt, bool IsViewed, string Task);

    public record MoneyDto(decimal Today, int OrdersToday, decimal Yesterday, decimal Week, decimal LastWeek, int OrdersWeek,
        int VisitorsToday, int VisitorsWeek, IReadOnlyList<decimal> Last7);

    public record TodayDto(
        DateOnly Date,
        int Unviewed,
        int ToCall,
        int TetovoToArrange,
        int ToWrap,
        int Wrapping,
        int SendToday,
        int OnTheWay,
        int OnTheWayLong,
        int ReadyForPickup,
        int ReadyForPickupLong,
        int DecorNew,
        int SoldOut,
        int ReviewsWaiting,
        IReadOnlyList<TodayOrderDto> Next,
        MoneyDto? Money);

    [HttpGet("today")]
    public async Task<ActionResult<TodayDto>> Today()
    {
        var nowUtc = DateTimeOffset.UtcNow;
        var localNow = TimeZoneInfo.ConvertTime(nowUtc, Skopje);
        var today = DateOnly.FromDateTime(localNow.DateTime);
        DateTimeOffset StartOf(DateOnly d)
        {
            var local = d.ToDateTime(TimeOnly.MinValue);
            // The database only takes UTC times, so the start of the Skopje day is sent as UTC.
            return new DateTimeOffset(local, Skopje.GetUtcOffset(local)).ToUniversalTime();
        }

        var open = await db.Orders.AsNoTracking()
            .Where(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled)
            .Select(o => new
            {
                o.Id, o.OrderNumber, o.CustomerName, o.Phone, Price = o.Total - o.DeliveryFee, o.Status, o.IsTetovo, o.DeliveryMethod, o.PreferredDate,
                o.CreatedAt, o.StatusUpdatedAt, Viewed = o.ViewedByAdminAt != null,
                First = o.Items.OrderBy(i => i.Id).Select(i => i.ProductNameSnapshot).FirstOrDefault(),
                Count = o.Items.Sum(i => (int?)i.Quantity) ?? 0,
            })
            .ToListAsync();

        // The day an ELS parcel should be handed over: as soon as it's ready, or a few days before the chosen day.
        DateOnly? SendBy(DeliveryMethod m, DateOnly? preferred, bool tetovo)
        {
            if (tetovo) return null;
            if (preferred is not { } p || m == DeliveryMethod.ElsAsap) return today;
            var d = p.AddDays(-SendDaysBefore);
            if (d.DayOfWeek == DayOfWeek.Sunday) d = d.AddDays(-1);
            return d < today ? today : d;
        }

        string TaskOf(OrderStatus s, bool tetovo) => s switch
        {
            OrderStatus.PendingConfirmation => tetovo ? "arrange" : "call",
            OrderStatus.Confirmed => "wrap",
            OrderStatus.Preparing => tetovo ? "ready" : "send",
            OrderStatus.Shipped => tetovo ? "pickup" : "ontheway",
            _ => "",
        };

        var rows = open.Select(o => new TodayOrderDto(o.Id, o.OrderNumber, o.CustomerName, o.Phone, o.First, o.Count, Math.Max(0, o.Price),
            o.Status.ToString(), o.IsTetovo, o.DeliveryMethod.ToString(), o.PreferredDate, SendBy(o.DeliveryMethod, o.PreferredDate, o.IsTetovo),
            o.CreatedAt, o.StatusUpdatedAt, o.Viewed, TaskOf(o.Status, o.IsTetovo))).ToList();

        bool SendsToday(TodayOrderDto r) => !r.IsTetovo && r.Status is nameof(OrderStatus.Confirmed) or nameof(OrderStatus.Preparing) && r.SendBy <= today;
        var longOnTheWay = nowUtc.AddDays(-7);
        var longPickup = nowUtc.AddDays(-3);

        // Up next: what to do first. Calls, then parcels due today, then wrapping by their send-by day.
        int Rank(TodayOrderDto r) => r.Task switch { "call" or "arrange" => 0, _ when SendsToday(r) => 1, "wrap" => 2, "send" or "ready" => 3, _ => 9 };
        var next = rows.Where(r => Rank(r) < 9)
            .OrderBy(Rank).ThenBy(r => r.SendBy ?? DateOnly.MaxValue).ThenBy(r => r.CreatedAt)
            .Take(6).ToList();

        var decorNew = await db.DecorRequests.CountAsync(r => r.Status == DecorRequestStatus.New);
        var soldOut = await db.Products.CountAsync(p => p.SoldOut);
        var reviewsWaiting = await db.Reviews.CountAsync(r => r.Status == ReviewStatus.Waiting);

        MoneyDto? money = null;
        var access = User.GetUserId() is { } uid ? await db.Users.Where(u => u.Id == uid).Select(u => u.AdminAccess).FirstOrDefaultAsync() : null;
        if (access is not ("orders" or "products"))
        {
            var from = StartOf(today.AddDays(-13));
            var recent = await db.Orders.AsNoTracking()
                .Where(o => o.CreatedAt >= from && o.Status != OrderStatus.Cancelled)
                .Select(o => new { o.CreatedAt, o.Subtotal })
                .ToListAsync();
            var byDay = recent.GroupBy(o => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(o.CreatedAt, Skopje).DateTime))
                .ToDictionary(g => g.Key, g => (Sum: g.Sum(x => x.Subtotal), Count: g.Count()));
            decimal Sum(int fromAgo, int toAgo) => Enumerable.Range(fromAgo, toAgo - fromAgo).Sum(i => byDay.TryGetValue(today.AddDays(-i), out var v) ? v.Sum : 0);
            int Count(int fromAgo, int toAgo) => Enumerable.Range(fromAgo, toAgo - fromAgo).Sum(i => byDay.TryGetValue(today.AddDays(-i), out var v) ? v.Count : 0);
            var weekAgo = today.AddDays(-6);
            var visits = await db.DailyMetrics.AsNoTracking().Where(m => m.Date >= weekAgo).Select(m => new { m.Date, m.VisitorCount }).ToListAsync();
            money = new MoneyDto(
                Sum(0, 1), Count(0, 1), Sum(1, 2), Sum(0, 7), Sum(7, 14), Count(0, 7),
                visits.Where(v => v.Date == today).Sum(v => v.VisitorCount), visits.Sum(v => v.VisitorCount),
                Enumerable.Range(0, 7).Reverse().Select(i => byDay.TryGetValue(today.AddDays(-i), out var v) ? v.Sum : 0).ToList());
        }

        return Ok(new TodayDto(
            today,
            rows.Count(r => !r.IsViewed),
            rows.Count(r => r.Task == "call"),
            rows.Count(r => r.Task == "arrange"),
            rows.Count(r => r.Task == "wrap"),
            rows.Count(r => r.Status == nameof(OrderStatus.Preparing)),
            rows.Count(SendsToday),
            rows.Count(r => r.Task == "ontheway"),
            rows.Count(r => r.Task == "ontheway" && r.StatusUpdatedAt < longOnTheWay),
            rows.Count(r => r.Task == "pickup"),
            rows.Count(r => r.Task == "pickup" && r.StatusUpdatedAt < longPickup),
            decorNew, soldOut, reviewsWaiting, next, money));
    }
}
