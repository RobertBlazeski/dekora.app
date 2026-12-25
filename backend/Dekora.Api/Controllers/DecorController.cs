using System.Text.Json;
using System.Text.RegularExpressions;
using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SkiaSharp;

namespace Dekora.Api.Controllers;

public record DecorInfoDto(bool Enabled, int MinNoticeDays, bool AllowSundays, IReadOnlyList<string> Cities, IReadOnlyList<string> BusyDates);

public record DecorSettingsDto(bool Enabled, int MinNoticeDays, bool AllowSundays, List<string> Cities, List<string> BlockedDates);

public record CreateDecorRequest(
    string Config,
    string Summary,
    string Base,
    int BalloonCount,
    Dictionary<string, int>? Sizes,
    string EventType,
    string Date,
    string? Time,
    string City,
    string? Venue,
    bool Indoor,
    string Name,
    string Phone,
    string? Note,
    string? Locale,
    string? Preview,
    List<DecorImageInput>? Images,
    string? ContactVia,
    string? Instagram,
    string? Website);

public record DecorImageInput(string Kind, string Data);

public record DecorInquiryRequest(
    string Name, string Phone, string? ContactVia, string? Instagram, string? Date, string? City, string? Note, string? Locale, string? Website);
public record DecorAttachment(string Kind, string Url);

public record DecorRequestDto(
    Guid Id, string Reference, string Status, string Summary, string Base, int BalloonCount, string SizesJson,
    string EventType, string? EventDate, string? EventTime, string City, string Venue, bool Indoor,
    string CustomerName, string Phone, string? Note, string Locale, string? PreviewUrl,
    decimal? QuotedPrice, string? OwnerNote, DateTimeOffset CreatedAt, string ConfigJson, string AttachmentsJson,
    string ContactVia, string? Instagram, string Source, Guid? DecorItemId);

public record UpdateDecorRequest(string? Status, decimal? QuotedPrice, string? OwnerNote);

// The decoration designer (/:lang/decor-designer): public info for the form, the public request
// endpoint, and the owner's inbox and settings.
[ApiController]
public class DecorController(DekoraDbContext db, INotificationSender notifications, ILogger<DecorController> logger) : ControllerBase
{
    private static readonly HashSet<string> Bases = ["arch1", "arch2", "ring", "sign", "mirror", "door", "pillars"];
    private static readonly TimeZoneInfo Skopje = FindSkopje();

    [HttpGet("api/decor/info")]
    public async Task<ActionResult<DecorInfoDto>> Info()
    {
        var s = await GetSettingsAsync();
        return new DecorInfoDto(s.Enabled, s.MinNoticeDays, s.AllowSundays, s.Cities, await BusyDatesAsync(s));
    }

    [HttpGet("api/decor/settings")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<DecorSettingsDto>> GetSettings()
    {
        var s = await GetSettingsAsync();
        return ToDto(s);
    }

    [HttpPut("api/decor/settings")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<DecorSettingsDto>> UpdateSettings(DecorSettingsDto r)
    {
        var s = await GetSettingsAsync();
        s.Enabled = r.Enabled;
        s.MinNoticeDays = Math.Clamp(r.MinNoticeDays, 0, 60);
        s.AllowSundays = r.AllowSundays;
        s.Cities = r.Cities.Select(c => c.Trim()).Where(c => c.Length > 0).Distinct().Take(40).ToList();
        s.BlockedDates = r.BlockedDates
            .Select(d => DateOnly.TryParse(d, out var x) ? x : (DateOnly?)null)
            .Where(d => d is not null).Select(d => d!.Value).Distinct().OrderBy(d => d).ToList();
        await db.SaveChangesAsync();
        return ToDto(s);
    }

    [HttpPost("api/decor-requests")]
    [EnableRateLimiting("public-write")]
    [RequestSizeLimit(40 * 1024 * 1024)]
    public async Task<ActionResult<object>> Create(CreateDecorRequest r, CancellationToken ct)
    {
        // Honeypot: real people never fill this hidden field.
        if (!string.IsNullOrEmpty(r.Website)) return Ok(new { reference = "DK-0000-0000" });

        var s = await GetSettingsAsync();
        if (!s.Enabled) return Problem("Барањата за декорации се моментално исклучени. Пишете ни на Instagram.", statusCode: 400);
        if (!Bases.Contains(r.Base)) return Problem("Непозната основа.", statusCode: 400);
        if (!DateOnly.TryParse(r.Date, out var date)) return Problem("Избери датум.", statusCode: 400);

        var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, Skopje).DateTime);
        if (date < today.AddDays(s.MinNoticeDays))
            return Problem($"Датумот треба да е најмалку {s.MinNoticeDays} дена однапред.", statusCode: 400);
        if (!s.AllowSundays && date.DayOfWeek == DayOfWeek.Sunday)
            return Problem("Во недела не поставуваме декорации. Избери друг ден или пиши ни.", statusCode: 400);
        if ((await BusyDatesAsync(s)).Contains(date.ToString("yyyy-MM-dd")))
            return Problem("Овој датум е веќе зафатен. Избери друг или пиши ни.", statusCode: 400);

        var name = (r.Name ?? "").Trim();
        if (name.Length is < 2 or > 80) return Problem("Внеси име.", statusCode: 400);
        var phone = NormalizePhone(r.Phone);
        if (phone is null) return Problem("Внеси телефон, пр. 070 123 456.", statusCode: 400);
        if (string.IsNullOrWhiteSpace(r.City) || r.City.Length > 60) return Problem("Избери град.", statusCode: 400);
        if ((r.Note ?? "").Length > 600) return Problem("Белешката е предолга.", statusCode: 400);
        var via = NormalizeContactVia(r.ContactVia);
        var instagram = NormalizeInstagram(r.Instagram);
        if (via == "ig" && instagram is null) return Problem("Внеси го твојот Instagram профил.", statusCode: 400);
        if (r.Config.Length > 200_000) return Problem("Дизајнот е преголем.", statusCode: 400);
        try { using var _ = JsonDocument.Parse(r.Config); }
        catch (JsonException) { return Problem("Дизајнот не можеше да се прочита.", statusCode: 400); }

        // The count is a planning hint from the customer's phone: keep it in a sane range.
        var count = Math.Clamp(r.BalloonCount, 0, 400);
        var sizes = (r.Sizes ?? []).Where(kv => kv.Key is "18" or "12" or "10" or "5")
            .ToDictionary(kv => kv.Key, kv => Math.Clamp(kv.Value, 0, 400));

        var request = new DecorRequest
        {
            Id = Guid.CreateVersion7(),
            Reference = await NextReferenceAsync(date.Year),
            ConfigJson = r.Config,
            Summary = Cap(r.Summary, 3000),
            Base = r.Base,
            BalloonCount = count,
            SizesJson = JsonSerializer.Serialize(sizes),
            EventType = Cap(r.EventType, 60),
            EventDate = date,
            EventTime = string.IsNullOrWhiteSpace(r.Time) ? null : Cap(r.Time, 5),
            City = r.City.Trim(),
            Venue = Cap(r.Venue ?? "", 120),
            Indoor = r.Indoor,
            CustomerName = name,
            Phone = phone,
            ContactVia = via,
            Instagram = instagram,
            Note = string.IsNullOrWhiteSpace(r.Note) ? null : r.Note.Trim(),
            Locale = r.Locale is "en" or "sq" ? r.Locale : "mk",
        };

        var fileName = SavePreview(r.Preview);
        if (fileName is not null) request.PreviewUrl = $"{PublicBase()}/uploads/{fileName}";

        // The customer's own pictures: at most 6, figures keep their transparency.
        var attachments = new List<DecorAttachment>();
        foreach (var img in (r.Images ?? []).Take(6))
        {
            var kind = img.Kind is "figure" or "print" or "sign" or "ring" ? img.Kind : "print";
            var saved = SaveImage(img.Data, kind == "figure");
            if (saved is not null) attachments.Add(new DecorAttachment(kind, $"{PublicBase()}/uploads/{saved}"));
        }
        request.AttachmentsJson = JsonSerializer.Serialize(attachments, JsonOpts);

        db.DecorRequests.Add(request);
        await db.SaveChangesAsync(ct);

        try { await notifications.NotifyDecorRequestAsync(request, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Decor request {Reference} saved but the notification failed", request.Reference); }

        return Ok(new { id = request.Id, reference = request.Reference });
    }

    [HttpGet("api/decor-requests")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<DecorRequestDto>>> List()
    {
        var list = await db.DecorRequests.AsNoTracking().OrderByDescending(r => r.CreatedAt).Take(300).ToListAsync();
        return list.Select(ToDto).ToList();
    }

    [HttpPatch("api/decor-requests/{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<DecorRequestDto>> Update(Guid id, UpdateDecorRequest r)
    {
        var req = await db.DecorRequests.FirstOrDefaultAsync(x => x.Id == id);
        if (req is null) return NotFound();
        if (r.Status is not null)
        {
            if (!DecorRequestStatus.All.Contains(r.Status)) return Problem("Unknown status.", statusCode: 400);
            req.Status = r.Status;
        }
        if (r.QuotedPrice is not null) req.QuotedPrice = r.QuotedPrice < 0 ? null : r.QuotedPrice;
        if (r.OwnerNote is not null) req.OwnerNote = string.IsNullOrWhiteSpace(r.OwnerNote) ? null : Cap(r.OwnerNote, 1000);
        req.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
        return ToDto(req);
    }

    [HttpDelete("api/decor-requests/{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var req = await db.DecorRequests.FirstOrDefaultAsync(x => x.Id == id);
        if (req is null) return NotFound();
        db.DecorRequests.Remove(req);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // ---------- helpers ----------

    private async Task<DecorSettings> GetSettingsAsync()
    {
        var s = await db.DecorSettings.FirstOrDefaultAsync();
        if (s is not null) return s;
        s = new DecorSettings { Id = Guid.CreateVersion7() };
        db.DecorSettings.Add(s);
        await db.SaveChangesAsync();
        return s;
    }

    private async Task<List<string>> BusyDatesAsync(DecorSettings s)
    {
        var confirmed = await db.DecorRequests.AsNoTracking()
            .Where(r => r.Status == DecorRequestStatus.Confirmed)
            .Where(r => r.EventDate != null)
            .Select(r => r.EventDate!.Value).ToListAsync();
        return s.BlockedDates.Concat(confirmed).Distinct().OrderBy(d => d).Select(d => d.ToString("yyyy-MM-dd")).ToList();
    }

    private async Task<string> NextReferenceAsync(int year)
    {
        var prefix = $"DK-{year}-";
        var last = await db.DecorRequests.Where(r => r.Reference.StartsWith(prefix))
            .OrderByDescending(r => r.Reference).Select(r => r.Reference).FirstOrDefaultAsync();
        var n = last is not null && int.TryParse(last[prefix.Length..], out var x) ? x + 1 : 1;
        return $"{prefix}{n:0000}";
    }

    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    // "Побарај цена" on a showcase decoration: a short question that lands in the same inbox.
    [HttpPost("api/decor-items/{id:guid}/inquiry")]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<object>> Inquiry(Guid id, DecorInquiryRequest r, CancellationToken ct)
    {
        if (!string.IsNullOrEmpty(r.Website)) return Ok(new { reference = "DK-0000-0000" });
        var item = await db.DecorItems.AsNoTracking().FirstOrDefaultAsync(i => i.Id == id && i.IsVisible, ct);
        if (item is null) return NotFound();

        var name = (r.Name ?? "").Trim();
        if (name.Length is < 2 or > 80) return Problem("Внеси име.", statusCode: 400);
        var phone = NormalizePhone(r.Phone);
        if (phone is null) return Problem("Внеси телефон, пр. 070 123 456.", statusCode: 400);
        var via = NormalizeContactVia(r.ContactVia);
        var instagram = NormalizeInstagram(r.Instagram);
        if (via == "ig" && instagram is null) return Problem("Внеси го твојот Instagram профил.", statusCode: 400);
        if ((r.Note ?? "").Length > 600) return Problem("Белешката е предолга.", statusCode: 400);

        DateOnly? date = null;
        if (!string.IsNullOrWhiteSpace(r.Date))
        {
            if (!DateOnly.TryParse(r.Date, out var d)) return Problem("Избери датум.", statusCode: 400);
            var today = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, Skopje).DateTime);
            if (d < today) return Problem("Датумот е веќе поминат.", statusCode: 400);
            date = d;
        }

        var city = Cap(r.City, 60);
        var summary = string.Join("\n", new[]
        {
            $"Барање за цена: {item.Title}",
            date is null ? "• Датум: уште не е одлучен" : $"• Датум: {date:dd.MM.yyyy}",
            string.IsNullOrEmpty(city) ? null : $"• Град: {city}",
            string.IsNullOrWhiteSpace(r.Note) ? null : $"• Порака: {r.Note!.Trim()}",
        }.Where(x => x is not null));

        var request = new DecorRequest
        {
            Id = Guid.CreateVersion7(),
            Reference = await NextReferenceAsync((date ?? DateOnly.FromDateTime(DateTime.UtcNow)).Year),
            Source = "catalog",
            DecorItemId = item.Id,
            Base = "catalog",
            Summary = Cap(summary, 3000),
            EventType = Cap(item.Title, 60),
            EventDate = date,
            City = string.IsNullOrEmpty(city) ? "—" : city,
            CustomerName = name,
            Phone = phone,
            ContactVia = via,
            Instagram = instagram,
            Note = string.IsNullOrWhiteSpace(r.Note) ? null : r.Note.Trim(),
            Locale = r.Locale is "en" or "sq" ? r.Locale : "mk",
            PreviewUrl = item.Images.FirstOrDefault() is { } img ? (img.StartsWith("http") ? img : $"{PublicBase()}{img}") : null,
        };
        db.DecorRequests.Add(request);
        await db.SaveChangesAsync(ct);
        try { await notifications.NotifyDecorRequestAsync(request, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Decor inquiry {Reference} saved but the notification failed", request.Reference); }
        return Ok(new { id = request.Id, reference = request.Reference });
    }

    private string? SavePreview(string? dataUrl) => SaveImage(dataUrl, keepAlpha: false);

    // Pictures arrive as data URLs; re-encode them (never store what was sent as-is).
    private string? SaveImage(string? dataUrl, bool keepAlpha)
    {
        if (string.IsNullOrEmpty(dataUrl)) return null;
        var comma = dataUrl.IndexOf(',');
        if (!dataUrl.StartsWith("data:image/") || comma < 0) return null;
        try
        {
            var bytes = Convert.FromBase64String(dataUrl[(comma + 1)..]);
            if (bytes.Length > 8 * 1024 * 1024) return null;
            using var bitmap = SKBitmap.Decode(bytes);
            if (bitmap is null || bitmap.Width > 2400 || bitmap.Height > 2880) return null;
            using var image = SKImage.FromBitmap(bitmap);
            using var data = keepAlpha ? image.Encode(SKEncodedImageFormat.Png, 100) : image.Encode(SKEncodedImageFormat.Jpeg, 88);
            var ext = keepAlpha ? "png" : "jpg";
            var fileName = $"decor-{Guid.NewGuid():N}.{ext}";
            db.StoredImages.Add(new StoredImage { Id = Guid.CreateVersion7(), FileName = fileName, ContentType = keepAlpha ? "image/png" : "image/jpeg", Data = data.ToArray() });
            return fileName;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not read a decor image");
            return null;
        }
    }

    private string PublicBase()
    {
        var proto = Request.Headers["X-Forwarded-Proto"].FirstOrDefault() ?? Request.Scheme;
        var host = Request.Host.Value ?? "localhost";
        if (!host.StartsWith("localhost") && !host.StartsWith("127.")) proto = "https";
        return $"{proto}://{host}";
    }

    private static string? NormalizePhone(string? raw)
    {
        var digits = Regex.Replace(raw ?? "", @"[^\d+]", "");
        if (digits.StartsWith("00")) digits = "+" + digits[2..];
        if (digits.StartsWith("0") && digits.Length == 9) digits = "+389" + digits[1..];
        if (digits.StartsWith("389")) digits = "+" + digits;
        return Regex.IsMatch(digits, @"^\+\d{8,15}$") ? digits : null;
    }

    internal static string NormalizeContactVia(string? v) => v is "viber" or "wa" or "ig" ? v : "phone";

    // "@ana.petrovska", "instagram.com/ana.petrovska/" → "ana.petrovska"
    internal static string? NormalizeInstagram(string? raw)
    {
        var h = (raw ?? "").Trim();
        h = Regex.Replace(h, @"^https?://(www\.)?instagram\.com/", "", RegexOptions.IgnoreCase).TrimStart('@');
        var slash = h.IndexOfAny(['/', '?']);
        if (slash >= 0) h = h[..slash];
        return Regex.IsMatch(h, @"^[A-Za-z0-9._]{2,30}$") ? h : null;
    }

    internal static string? NormalizePhonePublic(string? raw) => NormalizePhone(raw);

    private static string Cap(string? s, int max) => (s ?? "").Trim() is var t && t.Length > max ? t[..max] : (s ?? "").Trim();

    private static DecorSettingsDto ToDto(DecorSettings s) =>
        new(s.Enabled, s.MinNoticeDays, s.AllowSundays, s.Cities, s.BlockedDates.Select(d => d.ToString("yyyy-MM-dd")).ToList());

    private static DecorRequestDto ToDto(DecorRequest r) => new(
        r.Id, r.Reference, r.Status, r.Summary, r.Base, r.BalloonCount, r.SizesJson, r.EventType,
        r.EventDate?.ToString("yyyy-MM-dd"), r.EventTime, r.City, r.Venue, r.Indoor, r.CustomerName, r.Phone,
        r.Note, r.Locale, r.PreviewUrl, r.QuotedPrice, r.OwnerNote, r.CreatedAt, r.ConfigJson, r.AttachmentsJson,
        r.ContactVia, r.Instagram, r.Source, r.DecorItemId);

    private static TimeZoneInfo FindSkopje()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("Europe/Skopje"); }
        catch { return TimeZoneInfo.FindSystemTimeZoneById("Central European Standard Time"); }
    }
}
