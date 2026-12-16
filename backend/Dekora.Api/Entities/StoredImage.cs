namespace Dekora.Api.Entities;

// Uploaded photos live in the database (not on the server's disk), so they survive restarts and
// redeploys on hosts without persistent disks, and a database backup includes every photo.
// Served at /uploads/{FileName}, the same address the shop has always used.
public class StoredImage
{
    public Guid Id { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = "image/jpeg";
    public byte[] Data { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
