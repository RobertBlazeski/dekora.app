namespace Dekora.Api.Services;

// Public and big Christian holidays in North Macedonia: no delivery and no pickup.
// The same list as frontend/shared/src/logic/holidays.ts.
public static class Holidays
{
    // By the moon, announced by the state each year: add the next one when it's known.
    private static readonly HashSet<DateOnly> Bajram = [new(2027, 3, 9)];
    private static readonly (int Month, int Day)[] State = [(1, 1), (1, 7), (5, 1), (5, 24), (8, 2), (9, 8), (10, 11), (10, 23), (12, 8)];
    private static readonly (int Month, int Day)[] Church = [(1, 6), (1, 19), (8, 28)];

    // Meeus, Julian calendar + 13 days: right until 2099.
    public static DateOnly OrthodoxEaster(int y)
    {
        var d = (19 * (y % 19) + 15) % 30;
        var e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7;
        var f = d + e + 114;
        return new DateOnly(y, f / 31, f % 31 + 1).AddDays(13);
    }

    public static bool Is(DateOnly date)
    {
        if (Bajram.Contains(date) || State.Contains((date.Month, date.Day)) || Church.Contains((date.Month, date.Day))) return true;
        // A state holiday on a Sunday makes the Monday after it a day off too.
        var before = date.AddDays(-1);
        if (date.DayOfWeek == DayOfWeek.Monday && State.Contains((before.Month, before.Day))) return true;
        var easter = OrthodoxEaster(date.Year);
        return (date.DayNumber - easter.DayNumber) is -2 or 0 or 1 or 47;
    }
}
