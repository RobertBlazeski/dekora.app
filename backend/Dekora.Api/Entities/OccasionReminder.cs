namespace Dekora.Api.Entities;

// "Да ве потсетиме следната година?": asked once after an order, with an unticked consent box.
// An email goes 14 days before the date each year, linking to the occasion; every email has an
// unsubscribe link. Nothing is sent without this consent.
public class OccasionReminder
{
    public Guid Id { get; set; }
    public Guid? OrderId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Locale { get; set; } = "mk";
    // The occasion category ("Роденден", "Годишнина"...), used for the link.
    public string Occasion { get; set; } = string.Empty;
    public int Month { get; set; }
    public int Day { get; set; }
    public DateTimeOffset ConsentAt { get; set; } = DateTimeOffset.UtcNow;
    public int? LastSentYear { get; set; }
    public string UnsubscribeToken { get; set; } = Guid.NewGuid().ToString("N");
    public DateTimeOffset? UnsubscribedAt { get; set; }
}
