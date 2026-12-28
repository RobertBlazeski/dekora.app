using System.Net;
using Dekora.Api.Data;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// Emails to customers, in the language they ordered in: order received, every status step, and
// "it's back in stock". Only sent when there's an email address (and Email is enabled on the
// server; otherwise the sender just logs them).
public class CustomerEmails(IEmailSender sender, IOptions<FrontendOptions> frontend, DekoraDbContext db)
{
    private string Site => frontend.Value.BaseUrl.TrimEnd('/');
    private static string L(string? locale) => locale is "en" or "sq" ? locale : "mk";
    private static string H(string s) => WebUtility.HtmlEncode(s);

    private static readonly Dictionary<string, Dictionary<string, string>> T = new()
    {
        ["mk"] = new()
        {
            ["hi"] = "Здраво {0},",
            ["placedS"] = "Ја примивме вашата нарачка {0}",
            ["placedB"] = "Ви благодариме! Ја примивме вашата нарачка. Наскоро ќе ве повикаме за да ја потврдиме, а потоа почнуваме со изработка.",
            ["preparingS"] = "Го изработуваме вашиот подарок ({0})",
            ["preparingB"] = "Нарачката е потврдена и вашиот подарок е во изработка, рачно, во Тетово.",
            ["shippedElsS"] = "Подарокот е на пат ({0})",
            ["shippedElsB"] = "Го предадовме на ELS Kargo. Пристигнува за 3–7 дена. Плаќате на курирот при достава.",
            ["shippedElsDateB"] = "Го предадовме на ELS Kargo за да стигне до {1}. Плаќате на курирот при достава.",
            ["shippedPickupS"] = "Подарокот е спремен ({0})",
            ["shippedPickupB"] = "Подарокот е спремен за преземање во Тетово. Ќе ве повикаме за да договориме кога и каде.",
            ["deliveredS"] = "Како ви се допадна? ({0})",
            ["deliveredB"] = "Се надеваме дека подарокот донесе насмевка! Ако имате минута, оставете ни неколку зборови. Со профил добивате {1} Dekora монети, а со фотографија {2}.",
            ["deliveredBtn"] = "Оставете оценка",
            ["googleB"] = "Вашето мислење на Google им помага и на други да нè најдат.",
            ["googleBtn"] = "Оставете мислење на Google",
            ["cancelledS"] = "Нарачката {0} е откажана",
            ["cancelledB"] = "Нарачката е откажана. Ако ова е грешка или имате прашање, пишете ни или јавете се.",
            ["backS"] = "{0} е повторно достапно",
            ["backB"] = "Добри вести: подарокот што го зачувавте е повторно на залиха.",
            ["backBtn"] = "Погледнете го",
            ["track"] = "Следете ја нарачката",
            ["order"] = "Нарачка",
            ["total"] = "За плаќање",
            ["sign"] = "Со љубов, Dekora · Рачно изработено во Тетово",
        },
        ["en"] = new()
        {
            ["hi"] = "Hi {0},",
            ["placedS"] = "We've received your order {0}",
            ["placedB"] = "Thank you! We've received your order. We'll call you shortly to confirm it, then we start making your gift.",
            ["preparingS"] = "We're making your gift ({0})",
            ["preparingB"] = "Your order is confirmed and your gift is being made by hand in Tetovo.",
            ["shippedElsS"] = "Your gift is on its way ({0})",
            ["shippedElsB"] = "We've handed it to ELS Kargo. It arrives in 3–7 days. You pay the courier on delivery.",
            ["shippedElsDateB"] = "We've handed it to ELS Kargo to reach you by {1}. You pay the courier on delivery.",
            ["shippedPickupS"] = "Your gift is ready ({0})",
            ["shippedPickupB"] = "Your gift is ready to pick up in Tetovo. We'll call you to agree when and where.",
            ["deliveredS"] = "How did they like it? ({0})",
            ["deliveredB"] = "We hope your gift brought a smile! If you have a minute, leave us a few words. With an account you get {1} Dekora coins, or {2} with a photo.",
            ["deliveredBtn"] = "Leave a review",
            ["googleB"] = "Your opinion on Google helps others find us too.",
            ["googleBtn"] = "Leave a review on Google",
            ["cancelledS"] = "Order {0} has been cancelled",
            ["cancelledB"] = "Your order has been cancelled. If this is a mistake or you have a question, message or call us.",
            ["backS"] = "{0} is back",
            ["backB"] = "Good news: the gift you saved is back in stock.",
            ["backBtn"] = "Take a look",
            ["track"] = "Track your order",
            ["order"] = "Order",
            ["total"] = "To pay",
            ["sign"] = "With love, Dekora · Handmade in Tetovo",
        },
        ["sq"] = new()
        {
            ["hi"] = "Përshëndetje {0},",
            ["placedS"] = "E morëm porosinë tuaj {0}",
            ["placedB"] = "Faleminderit! E morëm porosinë tuaj. Do t'ju telefonojmë së shpejti për ta konfirmuar, pastaj fillojmë punën.",
            ["preparingS"] = "Po e punojmë dhuratën tuaj ({0})",
            ["preparingB"] = "Porosia u konfirmua dhe dhurata juaj po punohet me dorë në Tetovë.",
            ["shippedElsS"] = "Dhurata është në rrugë ({0})",
            ["shippedElsB"] = "Ia dorëzuam ELS Kargo. Arrin për 3–7 ditë. Paguani korrierin në dorëzim.",
            ["shippedElsDateB"] = "Ia dorëzuam ELS Kargo që të arrijë deri më {1}. Paguani korrierin në dorëzim.",
            ["shippedPickupS"] = "Dhurata është gati ({0})",
            ["shippedPickupB"] = "Dhurata është gati për t'u marrë në Tetovë. Do t'ju telefonojmë për të caktuar kur dhe ku.",
            ["deliveredS"] = "Si ju pëlqeu? ({0})",
            ["deliveredB"] = "Shpresojmë që dhurata solli një buzëqeshje! Nëse keni një minutë, na lini disa fjalë. Me llogari merrni {1} monedha Dekora, ose {2} me një foto.",
            ["deliveredBtn"] = "Lini një vlerësim",
            ["googleB"] = "Mendimi juaj në Google i ndihmon edhe të tjerët të na gjejnë.",
            ["googleBtn"] = "Lini një mendim në Google",
            ["cancelledS"] = "Porosia {0} u anulua",
            ["cancelledB"] = "Porosia juaj u anulua. Nëse është gabim ose keni pyetje, na shkruani ose na telefononi.",
            ["backS"] = "{0} është përsëri në dispozicion",
            ["backB"] = "Lajm i mirë: dhurata që ruajtët është përsëri në stok.",
            ["backBtn"] = "Shikojeni",
            ["track"] = "Ndiqni porosinë",
            ["order"] = "Porosia",
            ["total"] = "Për t'u paguar",
            ["sign"] = "Me dashuri, Dekora · Punuar me dorë në Tetovë",
        },
    };

    private static string Fmt(decimal d) => Math.Round(d).ToString("#,0").Replace(",", " ");

    private string Layout(string locale, string name, string body, string? buttonText, string? buttonUrl, string? extraHtml = null, string? afterHtml = null)
    {
        var t = T[locale];
        var button = buttonText is null || buttonUrl is null
            ? ""
            : $"""<p style="margin:26px 0 8px"><a href="{buttonUrl}" style="display:inline-block;padding:13px 24px;border-radius:12px;background:#8E1330;color:#F7F1EA;text-decoration:none;font-weight:600">{H(buttonText)}</a></p>""";
        return $"""
            <div style="background:#F7F1EA;padding:28px 14px;font-family:Arial,Helvetica,sans-serif;color:#2B1E21">
              <div style="max-width:520px;margin:0 auto;background:#FFFDF9;border-radius:20px;overflow:hidden;border:1px solid #E8DCD2">
                <div style="background:#8E1330;padding:20px 24px;color:#F7F1EA;font-family:Georgia,serif;font-size:26px;letter-spacing:.5px">dekora</div>
                <div style="padding:24px;font-size:15px;line-height:1.6">
                  <p style="margin:0 0 12px">{H(string.Format(t["hi"], name))}</p>
                  <p style="margin:0">{H(body)}</p>
                  {extraHtml ?? ""}
                  {button}
                  {afterHtml ?? ""}
                  <p style="margin:24px 0 0;font-family:Georgia,serif;font-style:italic;color:#8E1330">{H(t["sign"])}</p>
                </div>
              </div>
            </div>
            """;
    }

    private string OrderBox(string locale, Order o)
    {
        var t = T[locale];
        var items = string.Join("", o.Items.Select(i => $"<li>{H(i.ProductNameSnapshot)}{SizeOf(i)} × {i.Quantity}</li>"));
        return $"""
            <div style="margin:18px 0 0;padding:14px 16px;border-radius:14px;background:#F7F1EA">
              <p style="margin:0 0 6px;font-size:13px;color:#6E5F61">{H(t["order"])} <b style="color:#2B1E21">{H(o.OrderNumber)}</b></p>
              <ul style="margin:0 0 8px;padding-left:18px">{items}</ul>
              <p style="margin:0;font-weight:600">{H(t["total"])}: {Fmt(o.Total)} ден</p>
            </div>
            """;
    }

    public async Task OrderPlacedAsync(Order o)
    {
        if (string.IsNullOrWhiteSpace(o.Email)) return;
        var l = L(o.Locale);
        var t = T[l];
        await sender.SendAsync(o.Email, string.Format(t["placedS"], o.OrderNumber),
            Layout(l, o.CustomerName, t["placedB"], t["track"], $"{Site}/{l}/track", OrderBox(l, o)));
    }

    public async Task StatusChangedAsync(Order o, OrderStatus to)
    {
        if (string.IsNullOrWhiteSpace(o.Email) || o.IsManualEntry && string.IsNullOrWhiteSpace(o.Email)) return;
        var l = L(o.Locale);
        var t = T[l];
        string subject, body;
        string? btn = t["track"], url = $"{Site}/{l}/track";
        switch (to)
        {
            case OrderStatus.Preparing:
                subject = t["preparingS"]; body = t["preparingB"]; break;
            case OrderStatus.Shipped when o.IsTetovo:
                subject = t["shippedPickupS"]; body = t["shippedPickupB"]; break;
            case OrderStatus.Shipped:
                subject = t["shippedElsS"];
                body = o.PreferredDate is { } d ? string.Format(t["shippedElsDateB"], "", d.ToString("d.M.yyyy")) : t["shippedElsB"];
                break;
            // Delivered: no email right away. ReviewReminderService asks for a review two days
            // later, when the gift has actually been enjoyed (ReviewReminderAsync below).
            case OrderStatus.Cancelled:
                subject = t["cancelledS"]; body = t["cancelledB"]; btn = null; break;
            default:
                return; // New / confirmed by phone: no email.
        }
        await sender.SendAsync(o.Email, string.Format(subject, o.OrderNumber), Layout(l, o.CustomerName, body, btn, url, to == OrderStatus.Cancelled ? OrderBox(l, o) : null));
    }

    /// <summary>"How was your gift?" with a link straight to the review form of the first product.</summary>
    public async Task ReviewReminderAsync(Order o)
    {
        if (string.IsNullOrWhiteSpace(o.Email)) return;
        var l = L(o.Locale);
        var t = T[l];
        var settings = await db.ShopSettings.AsNoTracking().FirstOrDefaultAsync();
        var first = o.Items.FirstOrDefault();
        var slug = first is null ? null : await db.Products.Where(p => p.Id == first.ProductId).Select(p => p.Slug ?? p.Id.ToString()).FirstOrDefaultAsync();
        var body = string.Format(t["deliveredB"], "", settings?.CoinsForReview ?? 50, settings?.CoinsForPhotoReview ?? 100);
        var url = slug is null ? $"{Site}/{l}/shop" : $"{Site}/{l}/product/{slug}?review=write";
        await sender.SendAsync(o.Email, string.Format(t["deliveredS"], o.OrderNumber), Layout(l, o.CustomerName, body, t["deliveredBtn"], url, null, GoogleBlock(t, settings?.GoogleReviewUrl)));
    }

    /// <summary>
    /// "Leave a review on Google" in its own block, away from the coins text. The same for
    /// everyone, never tied to coins or any reward (Google's rules); nothing until the owner sets the link.
    /// </summary>
    private static string? GoogleBlock(Dictionary<string, string> t, string? link) =>
        string.IsNullOrWhiteSpace(link) ? null
        : "<div style=\"margin:26px 0 0;padding:18px 0 0;border-top:1px solid #E8DCD2\">"
          + $"<p style=\"margin:0 0 12px;color:#5E4E50\">{H(t["googleB"])}</p>"
          + $"<a href=\"{H(link)}\" style=\"display:inline-block;padding:11px 20px;border-radius:12px;border:1px solid #8E1330;color:#8E1330;text-decoration:none;font-weight:600\">{H(t["googleBtn"])}</a>"
          + "</div>";

    /// <summary>Tells everyone waiting for this product that it's back (once each).</summary>
    public async Task BackInStockAsync(Product p)
    {
        var waiting = await db.BackInStockRequests.Where(r => r.ProductId == p.Id && r.NotifiedAt == null && r.Email != null).ToListAsync();
        foreach (var r in waiting)
        {
            var l = L(r.Locale);
            var t = T[l];
            var name = l == "en" ? p.NameEn ?? p.Name : l == "sq" ? p.NameSq ?? p.Name : p.Name;
            var customer = r.CustomerId is { } cid ? await db.Users.Where(u => u.Id == cid).Select(u => u.FullName).FirstOrDefaultAsync() : null;
            await sender.SendAsync(r.Email!, string.Format(t["backS"], name),
                Layout(l, (customer ?? "").Split(' ')[0], t["backB"] + " " + name + ".", t["backBtn"], $"{Site}/{l}/product/{p.Slug ?? p.Id.ToString()}"));
            r.NotifiedAt = DateTimeOffset.UtcNow;
        }
        if (waiting.Count > 0) await db.SaveChangesAsync();
    }

    private static string SizeOf(Entities.OrderItem i) =>
        string.IsNullOrWhiteSpace(i.SelectedSize) ? ""
        : string.IsNullOrWhiteSpace(i.SelectedSizeDetail) ? $" · {H(i.SelectedSize)}"
        : $" · {H(i.SelectedSize)} ({H(i.SelectedSizeDetail)})";
}
