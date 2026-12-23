namespace Dekora.Api.Services;

// The gifting calendar. Products for the occasion that's coming up (Valentine's in January and
// early February, Women's Day after 14 Feb, graduation in May…) go first in the shop lists and
// get a little lift in the suggestions, without the owner changing anything. Occasions are
// matched by the category's name, so a new "Матура" or "Нова година" category just works.
public static class Seasons
{
    private sealed record Occasion(string[] Words, int Month, int Day, int LeadDays);

    // Day = the occasion's day; LeadDays = how long before it people shop for it.
    private static readonly Occasion[] Calendar =
    [
        new(["вљубен", "валентин", "valentin", "love", "dashuri"], 2, 14, 55),
        new(["жена", "8 март", "осми март", "women", "gruas"], 3, 8, 22),
        new(["мајк", "мајка", "mother", "nën"], 5, 10, 20),
        new(["матур", "дипломир", "graduat", "matur"], 6, 10, 40),
        new(["деца", "дете", "бебе", "child", "kids", "fëmij"], 6, 1, 12),
        new(["училиш", "школ", "school", "shkoll"], 9, 1, 20),
        new(["учител", "teacher", "mësues"], 10, 5, 10),
        new(["нова година", "новогод", "new year", "vit i ri", "божик", "christmas", "krishtlind"], 12, 31, 30),
    ];

    /// <summary>
    /// The category names (from the given ones) whose occasion is coming up, closest first, with
    /// how soon it is (0 = today). Empty outside every season.
    /// </summary>
    public static IReadOnlyList<(string Category, int DaysLeft)> Upcoming(IEnumerable<string> categoryNames, DateOnly? today = null)
    {
        var d = today ?? DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTime.UtcNow, Skopje()));
        var found = new List<(string, int)>();
        foreach (var name in categoryNames.Distinct())
        {
            var lower = name.ToLowerInvariant();
            foreach (var o in Calendar)
            {
                if (!o.Words.Any(lower.Contains)) continue;
                var day = new DateOnly(d.Year, o.Month, o.Day);
                if (day < d) day = day.AddYears(1);
                var left = day.DayNumber - d.DayNumber;
                if (left <= o.LeadDays) found.Add((name, left));
                break;
            }
        }
        return found.OrderBy(x => x.Item2).ToList();
    }

    private static TimeZoneInfo Skopje()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Europe/Skopje"); }
        catch { return TimeZoneInfo.Utc; }
    }
}
