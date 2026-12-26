using System.Security.Cryptography;
using System.Text;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SkiaSharp;

namespace Dekora.Api.Controllers;

// The wide picture shown when someone shares a product link (Viber, WhatsApp, Messenger, Facebook).
// Product photos are tall, so a plain photo gets cut; this one shows the whole photo on the left and
// the name on the right, 1200 × 630. No price on it: apps keep old previews for weeks.
//
// Made the first time it is asked for and stored with the photos. Its name holds the photo, the name
// and the language, so a new photo or a renamed product gets a new picture. Only real products.
[ApiController]
[AllowAnonymous]
[DisableRateLimiting]
public class OgController(DekoraDbContext db, ILogger<OgController> logger) : ControllerBase
{
    private const int W = 1200, H = 630;
    private static readonly SKColor Paper = SKColor.Parse("#F7F1EA"), Ink = SKColor.Parse("#2B1E21");
    private static readonly Lazy<SKTypeface?> Lora = new(() => Load("Lora.ttf", f => SKTypeface.FromFile(f)));
    private static readonly Lazy<SKBitmap?> Word = new(() => Load("wordmark.png", SKBitmap.Decode));

    private static T? Load<T>(string name, Func<string, T> open) where T : class
    {
        var f = Path.Combine(AppContext.BaseDirectory, "Assets", name);
        return System.IO.File.Exists(f) ? open(f) : null;
    }

    [HttpGet("/api/og/product/{slug}.jpg")]
    public async Task<IActionResult> Product(string slug, [FromQuery] string? lang, CancellationToken ct)
    {
        if (slug.Length > 120) return NotFound();
        var p = await db.Products.AsNoTracking()
            .Where(x => x.Slug == slug)
            .Select(x => new { x.Name, x.NameEn, x.NameSq, Photo = x.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault() })
            .FirstOrDefaultAsync(ct);
        if (p?.Photo is null) return NotFound();
        var name = (lang switch { "en" => p.NameEn, "sq" => p.NameSq, _ => null }) is { Length: > 0 } n ? n : p.Name;
        var file = p.Photo.StartsWith("/uploads/") ? p.Photo["/uploads/".Length..] : null;
        if (file is null) return Redirect(p.Photo);

        Response.Headers.CacheControl = "public, max-age=604800";
        var key = "og-" + Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes($"{file}|{name}|v1")))[..24].ToLowerInvariant() + ".jpg";
        var made = await db.StoredImages.AsNoTracking().Where(i => i.FileName == key).Select(i => i.Data).FirstOrDefaultAsync(ct);
        if (made is not null) return File(made, "image/jpeg");

        var source = await db.StoredImages.AsNoTracking().Where(i => i.FileName == file).Select(i => new { i.Data, i.ContentType }).FirstOrDefaultAsync(ct);
        if (source is null) return NotFound();
        byte[]? jpg = null;
        try { jpg = Draw(source.Data, name); }
        catch (Exception ex) { logger.LogWarning(ex, "Could not make the link picture for {Slug}", slug); }
        // If it can't be made, the plain product photo is still a picture.
        if (jpg is null) return File(source.Data, source.ContentType);
        try
        {
            db.StoredImages.Add(new StoredImage { FileName = key, ContentType = "image/jpeg", Data = jpg });
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) { /* made at the same moment by another request */ }
        return File(jpg, "image/jpeg");
    }

    /// <summary>The whole photo on the left (535 px high, rounded), the wordmark and the name on the right.</summary>
    public static byte[]? Draw(byte[] photo, string name)
    {
        SKBitmap? decoded;
        try { decoded = SKBitmap.Decode(photo); } catch (ArgumentException) { return null; }
        using var src = decoded;
        if (src is null) return null;
        using var surface = SKSurface.Create(new SKImageInfo(W, H));
        var c = surface.Canvas;
        c.Clear(Paper);

        // the photo, uncropped
        const float ph = 535, margin = (H - ph) / 2;
        var pw = Math.Min(ph * src.Width / src.Height, 620f);
        var scale = Math.Min(pw / src.Width, ph / src.Height);
        var rect = SKRect.Create(margin, (H - src.Height * scale) / 2, src.Width * scale, src.Height * scale);
        using (var img = SKImage.FromBitmap(src))
        {
            c.Save();
            c.ClipRoundRect(new SKRoundRect(rect, 28), antialias: true);
            c.DrawImage(img, rect, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
            c.Restore();
        }

        // the wordmark and the name
        float left = rect.Right + 64, right = W - 64, width = right - left;
        var word = Word.Value;
        float wordH = 0, wordW = 0;
        if (word is not null) { wordW = Math.Min(260, width); wordH = wordW * word.Height / word.Width; }
        using var font = new SKFont(Lora.Value ?? SKTypeface.Default, 58);
        var lines = Wrap(name, font, width, 3);
        var lineH = 58 * 1.18f;
        var block = wordH + (wordH > 0 ? 34 : 0) + lines.Count * lineH;
        var y = (H - block) / 2;
        if (word is not null)
        {
            using var w = SKImage.FromBitmap(word);
            c.DrawImage(w, SKRect.Create(left, y, wordW, wordH), new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
            y += wordH + 34;
        }
        using var paint = new SKPaint { Color = Ink, IsAntialias = true };
        foreach (var line in lines)
        {
            y += lineH;
            c.DrawText(line, left, y - lineH * .24f, SKTextAlign.Left, font, paint);
        }

        using var snap = surface.Snapshot();
        using var data = snap.Encode(SKEncodedImageFormat.Jpeg, 86);
        return data?.ToArray();
    }

    /// <summary>Words onto at most <paramref name="max"/> lines; the last one ends in "…" when it doesn't fit.</summary>
    private static List<string> Wrap(string text, SKFont font, float width, int max)
    {
        var lines = new List<string>();
        var line = "";
        var words = text.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        for (var i = 0; i < words.Length; i++)
        {
            var next = line.Length == 0 ? words[i] : line + " " + words[i];
            if (font.MeasureText(next) <= width || line.Length == 0) { line = next; continue; }
            lines.Add(line);
            line = words[i];
            if (lines.Count == max - 1)
            {
                line = string.Join(' ', words[i..]);
                break;
            }
        }
        if (line.Length > 0) lines.Add(line);
        var last = lines[^1];
        if (font.MeasureText(last) > width)
        {
            while (last.Length > 1 && font.MeasureText(last + "…") > width) last = last[..^1];
            lines[^1] = last.TrimEnd() + "…";
        }
        return lines;
    }
}
