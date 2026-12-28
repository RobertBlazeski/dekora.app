using System.Text;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// Reads the owner's NotificationSettings row and fans the new-order event out to whichever
// channels are enabled. Email and Telegram are wired to real providers (SmtpEmailSender /
// TelegramSender); WhatsApp is intentionally not — the WhatsApp Business API requires a Meta
// Business/Twilio account with phone-number verification, which isn't something that can be
// wired up without the owner going through that signup themselves. The toggle and number stay
// in NotificationSettings for when that's set up, but the send is a no-op with a log line
// noting it wasn't delivered.
public class CompositeNotificationSender(
    DekoraDbContext db,
    IEmailSender emailSender,
    ITelegramSender telegramSender,
    IOptions<FrontendOptions> frontendOptions,
    ILogger<CompositeNotificationSender> logger) : INotificationSender
{
    public async Task NotifyNewOrderAsync(Order order, CancellationToken cancellationToken = default)
    {
        var settings = await db.NotificationSettings.FirstOrDefaultAsync(cancellationToken);
        if (settings is null) return;

        var adminLoginUrl = $"{frontendOptions.Value.AdminBaseUrl.TrimEnd('/')}/login";
        var summary = BuildSummary(order, adminLoginUrl);
        var imageUrls = await BuildImageUrlLookupAsync(order.Items, cancellationToken);

        if (settings.EmailEnabled && !string.IsNullOrWhiteSpace(settings.EmailAddress))
        {
            await emailSender.SendAsync(
                settings.EmailAddress,
                $"New order {order.OrderNumber} — {Den(order.OrderPrice)} ден",
                BuildHtmlSummary(order, imageUrls, adminLoginUrl),
                cancellationToken);
        }

        if (settings.TelegramEnabled && !string.IsNullOrWhiteSpace(settings.TelegramHandle))
        {
            await telegramSender.SendAsync(settings.TelegramHandle, summary, cancellationToken);

            // A follow-up message, not folded into the text one — Telegram's photo endpoints are
            // separate calls from sendMessage, so this is the closest a bot can get to "one
            // notification with pictures attached."
            var distinctPhotos = order.Items
                .Select(i => imageUrls.GetValueOrDefault(i.Id))
                .Where(url => url is not null)
                .Distinct()
                .Take(10)
                .Cast<string>()
                .ToList();

            if (distinctPhotos.Count > 0)
                await telegramSender.SendPhotosAsync(settings.TelegramHandle, distinctPhotos, cancellationToken);
        }

        if (settings.WhatsAppEnabled && !string.IsNullOrWhiteSpace(settings.WhatsAppNumber))
        {
            logger.LogInformation(
                "WhatsApp notification for order {OrderNumber} would go to {Number}, but no WhatsApp provider is configured yet",
                order.OrderNumber, settings.WhatsAppNumber);
        }
    }

    // Keyed by OrderItem.Id (not ProductId) so each line gets its own photo: prefers the exact
    // photo the customer had selected at order time (item.SelectedImageUrl — a real signal of
    // what they wanted, e.g. which color variant) and only falls back to the product's current
    // primary photo for manual orders or ones placed before that was captured. Product photos
    // are stored as paths relative to the API's own origin ("/uploads/xxx.jpg" — see
    // UploadsController), which only resolves correctly inside a browser tab already on one of
    // this site's domains — an email client or Telegram's own servers fetching the image have no
    // such context, so these need to be turned into full URLs too, reusing the same public
    // customer-facing domain the review-nudge email's links already use (Caddy proxies
    // /uploads/* under it too, see Caddyfile).
    // A decoration request: the brief as text, then the picture of the design.
    public async Task NotifyDecorRequestAsync(DecorRequest r, CancellationToken cancellationToken = default)
    {
        var settings = await db.NotificationSettings.FirstOrDefaultAsync(cancellationToken);
        if (settings is null) return;
        var adminUrl = $"{frontendOptions.Value.AdminBaseUrl.TrimEnd('/')}/decorations";
        string[] days = ["недела", "понеделник", "вторник", "среда", "четврток", "петок", "сабота"];
        var extra = new List<string>();
        try
        {
            using var doc = System.Text.Json.JsonDocument.Parse(string.IsNullOrEmpty(r.AttachmentsJson) ? "[]" : r.AttachmentsJson);
            foreach (var a in doc.RootElement.EnumerateArray())
                if (a.TryGetProperty("url", out var u) && u.GetString() is { } url) extra.Add(url);
        }
        catch (System.Text.Json.JsonException) { }
        var attachLine = extra.Count > 0 ? $"\nСлики од клиентот: {extra.Count}" : "";
        var when = r.EventDate is { } d ? $"{d:dd.MM.yyyy} ({days[(int)d.DayOfWeek]}){(r.EventTime is null ? "" : " " + r.EventTime)}" : "датум уште не е одлучен";
        var via = r.ContactVia switch { "viber" => "Viber", "wa" => "WhatsApp", "ig" => $"Instagram @{r.Instagram}", _ => "повик" };
        var title = r.Source == "catalog" ? "Барање за цена" : "Ново барање за декорација";
        var text = $"{title} {r.Reference}\n{when} · {r.City}\n{r.CustomerName} · {r.Phone}\nКонтакт: {via}\n\n{r.Summary}{attachLine}\n\n{adminUrl}";

        if (settings.EmailEnabled && !string.IsNullOrWhiteSpace(settings.EmailAddress))
        {
            var img = (r.PreviewUrl is null ? "" : $"<p><img src=\"{r.PreviewUrl}\" alt=\"\" width=\"360\" style=\"border-radius:12px\"></p>")
                + string.Concat(extra.Select(u => $"<img src=\"{u}\" alt=\"\" width=\"160\" style=\"border-radius:10px;margin:0 8px 8px 0\">"));
            var body = $"<h2>{title} {System.Net.WebUtility.HtmlEncode(r.Reference)}</h2>{img}<pre style=\"font-family:inherit;white-space:pre-wrap\">{System.Net.WebUtility.HtmlEncode(text)}</pre>";
            await emailSender.SendAsync(settings.EmailAddress, $"{title} {r.Reference}{(r.EventDate is { } ed ? " · " + ed.ToString("dd.MM.yyyy") : "")}", body, cancellationToken);
        }

        if (settings.TelegramEnabled && !string.IsNullOrWhiteSpace(settings.TelegramHandle))
        {
            await telegramSender.SendAsync(settings.TelegramHandle, text, cancellationToken);
            var photos = (r.PreviewUrl is null ? extra : [r.PreviewUrl, .. extra]).Take(10).ToList();
            if (photos.Count > 0)
                await telegramSender.SendPhotosAsync(settings.TelegramHandle, photos, cancellationToken);
        }
    }

    private async Task<IReadOnlyDictionary<Guid, string?>> BuildImageUrlLookupAsync(
        IEnumerable<OrderItem> items, CancellationToken cancellationToken)
    {
        var itemList = items.ToList();
        var baseUrl = frontendOptions.Value.BaseUrl.TrimEnd('/');

        var productIdsNeedingLiveLookup = itemList.Where(i => i.SelectedImageUrl is null).Select(i => i.ProductId).Distinct().ToList();
        var livePrimaryUrls = productIdsNeedingLiveLookup.Count == 0
            ? new Dictionary<Guid, string?>()
            : await db.Products
                .AsNoTracking()
                .Where(p => productIdsNeedingLiveLookup.Contains(p.Id))
                .Select(p => new { p.Id, ImageUrl = p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault() })
                .ToDictionaryAsync(p => p.Id, p => p.ImageUrl, cancellationToken);

        return itemList.ToDictionary(i => i.Id, i =>
        {
            var relative = i.SelectedImageUrl ?? livePrimaryUrls.GetValueOrDefault(i.ProductId);
            return relative is null ? null : $"{baseUrl}{relative}";
        });
    }

    // The size/colors/extras/custom-text an item was ordered with — everything the owner needs
    // to actually fulfil it (which cardstock color, what to write, etc), not just the product
    // name. Empty when the product has none of these options set.
    private static IReadOnlyList<string> ItemOptionParts(OrderItem item)
    {
        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(item.SelectedSize))
            parts.Add(string.IsNullOrWhiteSpace(item.SelectedSizeDetail) ? item.SelectedSize : $"{item.SelectedSize} · {item.SelectedSizeDetail}");
        parts.AddRange(item.SelectedColors);

        // ExtraCustomTexts entries are formatted "{ExtraName}: {text}" — when one exists for an
        // extra, show that instead of the bare name from SelectedExtras so it isn't listed twice.
        var extrasWithText = item.ExtraCustomTexts.Select(t => t.Split(':', 2)[0].Trim()).ToHashSet();
        parts.AddRange(item.SelectedExtras.Where(name => !extrasWithText.Contains(name)));
        parts.AddRange(item.ExtraCustomTexts);

        if (!string.IsNullOrWhiteSpace(item.CustomText)) parts.Add($"\"{item.CustomText}\"");
        return parts;
    }

    private static readonly System.Globalization.NumberFormatInfo DenFormat = new() { NumberGroupSeparator = ".", NumberDecimalSeparator = "," };
    /// <summary>"1.450", the way prices read everywhere else in the shop.</summary>
    private static string Den(decimal d) => Math.Round(d, MidpointRounding.AwayFromZero).ToString("#,0", DenFormat);

    /// <summary>"ELS · 3–7 days", "ELS · for Fri 12.02", "ELS office pickup · Sat 13.02", "Tetovo pickup · arrange by phone".</summary>
    private static string HowItGoes(Order o)
    {
        if (o.IsTetovo) return "Tetovo pickup · arrange by phone";
        var day = o.PreferredDate is { } d ? $"{d.DayOfWeek.ToString()[..3]} {d:dd.MM}" : null;
        return o.DeliveryMethod switch
        {
            DeliveryMethod.ElsOfficePickup => $"ELS office pickup · {day}",
            DeliveryMethod.ElsPreferredDate when day is not null => $"ELS · for {day}",
            _ => "ELS · 3–7 days",
        };
    }
    private static string Address(Order o) =>
        o.IsTetovo ? "" : string.Join(", ", new[] { o.DeliveryAddress, o.DeliveryCity }.Where(s => !string.IsNullOrWhiteSpace(s)));

    /// <summary>The money lines: what the order costs, and what happens with delivery (never added in).</summary>
    private static IReadOnlyList<string> MoneyLines(Order o)
    {
        var lines = new List<string>();
        if (o.PromoDiscount > 0) lines.Add($"Promo code {o.PromoCode}: −{Den(o.PromoDiscount)} ден");
        if (o.PointsDiscount > 0) lines.Add($"Dekora coins ({o.PointsSpent}): −{Den(o.PointsDiscount)} ден");
        lines.Add($"Order price: {Den(o.OrderPrice)} ден · {(o.IsTetovo ? "cash at pickup" : "the courier collects it")}");
        if (!o.IsTetovo)
            lines.Add(o.DeliveryFee > 0
                ? $"Delivery {Den(o.DeliveryFee)} ден is not included: the customer pays it to ELS"
                : "Free delivery for the customer");
        return lines;
    }

    private static string BuildSummary(Order order, string adminLoginUrl)
    {
        var sb = new StringBuilder();
        sb.AppendLine($"New order {order.OrderNumber} — {Den(order.OrderPrice)} ден");
        sb.AppendLine($"{order.CustomerName} · {order.Phone}");
        sb.AppendLine(HowItGoes(order));
        if (Address(order) is { Length: > 0 } address) sb.AppendLine($"Deliver to: {address}");
        foreach (var item in order.Items)
        {
            sb.AppendLine($"• {item.ProductNameSnapshot} × {item.Quantity}");
            var options = ItemOptionParts(item);
            if (options.Count > 0)
                sb.AppendLine($"   {string.Join(" · ", options)}");
        }
        if (!string.IsNullOrWhiteSpace(order.Note))
            sb.AppendLine($"Note: {order.Note}");
        sb.AppendLine();
        foreach (var line in MoneyLines(order)) sb.AppendLine(line);
        sb.AppendLine();
        sb.AppendLine($"Open in admin: {adminLoginUrl}");
        return sb.ToString();
    }

    private static string BuildHtmlSummary(Order order, IReadOnlyDictionary<Guid, string?> imageUrls, string adminLoginUrl)
    {
        var items = string.Join("", order.Items.Select(i =>
        {
            var imageUrl = imageUrls.GetValueOrDefault(i.Id);
            var thumb = imageUrl is null
                ? ""
                : $"""<img src="{imageUrl}" alt="" width="48" height="48" style="width:48px;height:48px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:10px;">""";
            var options = ItemOptionParts(i);
            var optionsLine = options.Count == 0
                ? ""
                : $"""<div style="font-size:12px;color:#888;margin-left:58px;">{System.Net.WebUtility.HtmlEncode(string.Join(" · ", options))}</div>""";
            return $"""
                <li style="list-style:none;margin-bottom:8px;">
                    <div style="display:flex;align-items:center;">{thumb}{System.Net.WebUtility.HtmlEncode(i.ProductNameSnapshot)} × {i.Quantity} — {Den(i.LineTotal)} ден</div>
                    {optionsLine}
                </li>
                """;
        }));
        // The order price stands out; promo, coins and the delivery note sit around it in grey.
        var money = string.Join("", MoneyLines(order).Select(l => l.StartsWith("Order price")
            ? $"<p style=\"font-size:18px;\"><strong>{System.Net.WebUtility.HtmlEncode(l)}</strong></p>"
            : $"<p style=\"color:#666;\">{System.Net.WebUtility.HtmlEncode(l)}</p>"));
        var address = Address(order) is { Length: > 0 } a ? $"<p>Deliver to: {System.Net.WebUtility.HtmlEncode(a)}</p>" : "";
        var note = string.IsNullOrWhiteSpace(order.Note)
            ? ""
            : $"<p><strong>Note:</strong> {System.Net.WebUtility.HtmlEncode(order.Note)}</p>";

        return $"""
            <h2>New order {System.Net.WebUtility.HtmlEncode(order.OrderNumber)}</h2>
            <p><strong>{System.Net.WebUtility.HtmlEncode(order.CustomerName)}</strong> · {System.Net.WebUtility.HtmlEncode(order.Phone)} · {System.Net.WebUtility.HtmlEncode(order.Email)}</p>
            <p><strong>{System.Net.WebUtility.HtmlEncode(HowItGoes(order))}</strong></p>
            {address}
            <ul style="padding-left:0;margin:0;">{items}</ul>
            {note}
            {money}
            <p><a href="{adminLoginUrl}" style="display:inline-block;padding:10px 18px;background:#8E1330;color:#fff;border-radius:999px;text-decoration:none;">Open admin dashboard</a></p>
            """;
    }
}
