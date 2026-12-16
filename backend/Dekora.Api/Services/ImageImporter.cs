using Dekora.Api.Data;
using Dekora.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Services;

// One-time move: photos uploaded before images lived in the database (files in wwwroot/uploads)
// are copied in at startup if they're not there yet. Files on disk are left alone.
public static class ImageImporter
{
    public static async Task ImportFromDiskAsync(DekoraDbContext db, string webRoot, ILogger logger)
    {
        var dir = Path.Combine(webRoot, "uploads");
        if (!Directory.Exists(dir)) return;
        var existing = (await db.StoredImages.Select(i => i.FileName).ToListAsync()).ToHashSet();
        var added = 0;
        foreach (var path in Directory.EnumerateFiles(dir))
        {
            var name = Path.GetFileName(path);
            if (existing.Contains(name)) continue;
            var ext = Path.GetExtension(name).ToLowerInvariant();
            var type = ext switch { ".png" => "image/png", ".webp" => "image/webp", _ => "image/jpeg" };
            db.StoredImages.Add(new StoredImage { FileName = name, ContentType = type, Data = await File.ReadAllBytesAsync(path) });
            added++;
        }
        if (added > 0)
        {
            await db.SaveChangesAsync();
            logger.LogInformation("Copied {Count} uploaded photos from disk into the database", added);
        }
    }
}
