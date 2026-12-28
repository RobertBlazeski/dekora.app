using Dekora.Api.Enums;

namespace Dekora.Api.Entities;

// A customer's photo on their review (up to 3). Stored like every other photo (StoredImage,
// named "rv-….jpg") but only served in the shop once the owner approves this photo and its review.
public class ReviewPhoto
{
    public Guid Id { get; set; }
    public Guid ReviewId { get; set; }
    public Review? Review { get; set; }
    public string FileName { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public ReviewStatus Status { get; set; } = ReviewStatus.Waiting;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
