namespace Dekora.Api.Entities;

// A request from the decoration designer: the customer's design (the full designer config, so it
// can be opened again) plus a picture of it and the event details. Not an order: the owner checks
// the date and confirms the price with the customer first.
public class DecorRequest
{
    public Guid Id { get; set; }
    public string Reference { get; set; } = string.Empty;   // DK-2027-0001
    public string Status { get; set; } = DecorRequestStatus.New;
    public string ConfigJson { get; set; } = "{}";
    public string Summary { get; set; } = string.Empty;     // the brief, as the customer saw it
    public string Base { get; set; } = string.Empty;
    public int BalloonCount { get; set; }
    public string SizesJson { get; set; } = "{}";            // {"18":4,"12":22,"10":18,"5":9}
    public string EventType { get; set; } = string.Empty;
    public DateOnly? EventDate { get; set; }                  // empty only for a price question about a showcase decoration
    public string? EventTime { get; set; }
    public string City { get; set; } = string.Empty;
    public string Venue { get; set; } = string.Empty;
    public bool Indoor { get; set; } = true;
    public string CustomerName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string ContactVia { get; set; } = "phone";        // phone | viber | wa | ig: how the customer wants to hear from us
    public string? Instagram { get; set; }                   // their Instagram username, without @
    public string Source { get; set; } = "designer";         // designer | catalog (a price question about a DecorItem)
    public Guid? DecorItemId { get; set; }
    public string? Note { get; set; }
    public string Locale { get; set; } = "mk";
    public string? PreviewUrl { get; set; }
    // The customer's own pictures used in the design (prints, sign background, standing figures):
    // [{"kind":"figure","url":"https://…/uploads/decor-….png"}]
    public string AttachmentsJson { get; set; } = "[]";
    public decimal? QuotedPrice { get; set; }
    public string? OwnerNote { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class DecorRequestStatus
{
    public const string New = "New";
    public const string Contacted = "Contacted";
    public const string Confirmed = "Confirmed";
    public const string Declined = "Declined";
    public const string Done = "Done";
    public static readonly string[] All = [New, Contacted, Confirmed, Declined, Done];
}
