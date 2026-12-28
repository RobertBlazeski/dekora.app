using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SkiaSharp;

namespace Dekora.Api.Controllers;

// Serves uploaded photos from the database at their usual /uploads/... address. A file name never
// changes content (each upload gets a new random name), so browsers and the CDN may keep it forever.
//
// ?w=320|640|1080|1600 serves a smaller WebP copy for that width (a card needs 640px, not the
// 2048px original). Each copy is made the first time it's asked for and stored next to the
// original, so photos uploaded before this existed get their copies too.
[ApiController]
public class ImagesController(DekoraDbContext db, ReviewPhotoLinks reviewLinks, ILogger<ImagesController> logger) : ControllerBase
{
    public static readonly int[] Widths = [320, 640, 1080, 1600];

    [HttpGet("/uploads/{fileName}")]
    [AllowAnonymous]
    public async Task<IActionResult> Get(string fileName, [FromQuery] int? w, [FromQuery] string? k, CancellationToken ct)
    {
        if (fileName.Length > 80 || fileName.Contains('/') || fileName.Contains('\\')) return NotFound();
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";

        // A customer's review photo: in the shop only once the owner approved it and its review.
        if (fileName.StartsWith(ReviewPhotoLinks.Prefix, StringComparison.Ordinal))
        {
            var shown = await db.ReviewPhotos.AsNoTracking().AnyAsync(p => p.FileName == fileName
                && p.Status == Enums.ReviewStatus.Approved && p.Review!.Status == Enums.ReviewStatus.Approved, ct);
            if (!shown)
            {
                if (!reviewLinks.Valid(fileName, k)) return NotFound();
                Response.Headers.CacheControl = "private, no-store";
            }
            else Response.Headers.CacheControl = "public, max-age=86400";
            Response.Headers["X-Robots-Tag"] = "noindex";
        }

        if (w is > 0 && Path.GetExtension(fileName) is ".jpg" or ".jpeg" or ".png" or ".webp")
        {
            var width = Widths.FirstOrDefault(x => x >= w.Value, Widths[^1]);
            var variantName = $"{Path.GetFileNameWithoutExtension(fileName)}-w{width}.webp";
            var variant = await db.StoredImages.AsNoTracking().Where(i => i.FileName == variantName).Select(i => i.Data).FirstOrDefaultAsync(ct);
            if (variant is not null) return File(variant, "image/webp");

            var source = await db.StoredImages.AsNoTracking().Where(i => i.FileName == fileName).Select(i => i.Data).FirstOrDefaultAsync(ct);
            if (source is null) return NotFound();
            var made = MakeVariant(source, width);
            if (made is null) return File(source, "image/jpeg");
            try
            {
                db.StoredImages.Add(new StoredImage { FileName = variantName, ContentType = "image/webp", Data = made });
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException) { /* made at the same moment by another visitor */ }
            catch (Exception ex) { logger.LogWarning(ex, "Could not store image copy {Name}", variantName); }
            return File(made, "image/webp");
        }

        var img = await db.StoredImages.AsNoTracking()
            .Where(i => i.FileName == fileName)
            .Select(i => new { i.Data, i.ContentType })
            .FirstOrDefaultAsync(ct);
        if (img is null) return NotFound();
        return File(img.Data, img.ContentType);
    }

    /// <summary>A WebP copy no wider than <paramref name="width"/> (never enlarged), or null if it can't be decoded.</summary>
    public static byte[]? MakeVariant(byte[] source, int width)
    {
        using var bitmap = SKBitmap.Decode(source);
        if (bitmap is null) return null;
        var scale = Math.Min(1f, (float)width / bitmap.Width);
        var info = new SKImageInfo(Math.Max(1, (int)Math.Round(bitmap.Width * scale)), Math.Max(1, (int)Math.Round(bitmap.Height * scale)));
        // Mipmapped linear sampling: a smooth downscale without the jagged edges of a plain resize.
        using var resized = scale < 1f ? bitmap.Resize(info, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear)) : null;
        using var image = SKImage.FromBitmap(resized ?? bitmap);
        // A little higher quality for small copies, where every pixel shows.
        using var data = image.Encode(SKEncodedImageFormat.Webp, width <= 640 ? 82 : 80);
        return data?.ToArray();
    }
}
