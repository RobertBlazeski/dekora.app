namespace Dekora.Api.Entities;

// Single row: how the decoration designer takes requests (owner-editable).
public class DecorSettings
{
    public Guid Id { get; set; }
    public bool Enabled { get; set; } = true;
    public int MinNoticeDays { get; set; } = 3;
    public bool AllowSundays { get; set; }
    // Cities where Dekora sets up decorations; the form also offers "another city" by agreement.
    public List<string> Cities { get; set; } = ["Тетово", "Гостивар", "Скопје", "Кичево"];
    // Days the owner is already busy. Confirmed requests block their date too.
    public List<DateOnly> BlockedDates { get; set; } = [];
}
