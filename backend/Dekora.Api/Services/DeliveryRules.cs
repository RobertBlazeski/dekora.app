using Dekora.Api.Entities;
using Dekora.Api.Enums;

namespace Dekora.Api.Services;

// Server-side delivery rules from design-handoff/docs/01-brief-and-rules.md › Delivery.
// The checkout shows the same rules, but the server is the authority.
public static class DeliveryRules
{
    // ELS needs at least one working day to pick a parcel up, so the earliest preferred date is
    // the day after tomorrow (Skopje time).
    public const int EarliestDaysAhead = 3;
    public const int LatestDaysAhead = 90;

    private static readonly TimeZoneInfo Skopje = FindSkopje();

    public static DateOnly TodayInSkopje(DateTimeOffset? now = null) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(now ?? DateTimeOffset.UtcNow, Skopje).DateTime);

    public static DateOnly EarliestPreferredDate(DateTimeOffset? now = null) => TodayInSkopje(now).AddDays(EarliestDaysAhead);

    /// <summary>
    /// Resolves the method actually used and validates the date. Returns an error message for the
    /// customer, or null when valid.
    /// </summary>
    public static (DeliveryMethod Method, DateOnly? Date, string? Error) Resolve(
        bool isTetovo, DeliveryMethod? requested, DateOnly? preferredDate, ShopSettings? settings = null, DateTimeOffset? now = null)
    {
        if (isTetovo) return (DeliveryMethod.TetovoPickup, null, null);

        if (requested is null or DeliveryMethod.ElsAsap || preferredDate is null)
            return (DeliveryMethod.ElsAsap, null, null);

        var date = preferredDate.Value;
        if (date.DayOfWeek == DayOfWeek.Sunday)
            return (DeliveryMethod.ElsAsap, null, "There are no deliveries on Sundays. Please pick another day.");
        if (date < EarliestPreferredDate(now))
            return (DeliveryMethod.ElsAsap, null, "That date is too soon for ELS Kargo. Please pick a later day.");
        if (date > TodayInSkopje(now).AddDays(LatestDaysAhead))
            return (DeliveryMethod.ElsAsap, null, "Please pick a date within the next three months.");

        if (Holidays.Is(date))
            return (DeliveryMethod.ElsAsap, null, "That day is a holiday. Please pick another day.");
        if (settings is not null && settings.ClosedDates.Contains(date))
            return (DeliveryMethod.ElsAsap, null, "We're closed that day. Please pick another day.");

        // Owner's weekday plan (Settings › Delivery): home delivery, ELS office pickup only, or
        // nothing. Default: Monday–Friday home, Saturday office pickup.
        var kind = DayKind(date.DayOfWeek, settings);
        if (kind == "none")
            return (DeliveryMethod.ElsAsap, null, "There are no deliveries on that day. Please pick another day.");
        var method = kind == "office" ? DeliveryMethod.ElsOfficePickup : DeliveryMethod.ElsPreferredDate;
        return (method, date, null);
    }

    /// <summary>"home", "office" or "none" for a weekday under the owner's settings.</summary>
    public static string DayKind(DayOfWeek day, ShopSettings? settings)
    {
        if (day == DayOfWeek.Sunday) return "none";
        var index = ((int)day + 6) % 7; // Monday = 0 … Saturday = 5
        var plan = settings?.Weekdays;
        if (plan is { Count: 6 } && plan[index] is "home" or "office" or "none") return plan[index];
        return day == DayOfWeek.Saturday ? "office" : "home";
    }

    private static TimeZoneInfo FindSkopje()
    {
        foreach (var id in new[] { "Europe/Skopje", "Central European Standard Time" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch { /* try next */ }
        }
        return TimeZoneInfo.Utc;
    }
}
