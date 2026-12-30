using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Dekora.Api.Extensions;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController(
    DekoraDbContext db,
    INotificationSender notificationSender,
    IEmailSender emailSender,
    IOptions<FrontendOptions> frontendOptions,
    ShopSettingsService shopSettings,
    CustomerEmails customerEmails) : ControllerBase
{
    // Checkout's "Have a code?" box. Case-insensitive; only while the owner has it switched on.
    [HttpPost("/api/promo/validate")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<PromoResultDto>> ValidatePromo(ValidatePromoRequest request)
    {
        var s = await shopSettings.GetAsync();
        return Ok(MatchPromo(s, request.Code) is { } pct
            ? new PromoResultDto(true, s.PromoCode, pct)
            : new PromoResultDto(false, null, 0));
    }

    private static int? MatchPromo(ShopSettings s, string? code) =>
        s.PromoEnabled && s.PromoPercent is > 0 and < 100 && !string.IsNullOrWhiteSpace(s.PromoCode)
        && string.Equals(code?.Trim(), s.PromoCode.Trim(), StringComparison.OrdinalIgnoreCase)
            ? s.PromoPercent
            : null;

    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<OrderDto>> Create(CreateOrderRequest request)
    {
        if (request.Items.Count == 0)
            return Problem("An order must contain at least one item.", statusCode: 400);

        // Tetovo = pickup arranged by phone (no courier, no fee, no address needed); elsewhere ELS
        // Kargo with an optional preferred date (never a Sunday; Saturday = ELS office pickup).
        var settings = await shopSettings.GetAsync();
        var delivery = DeliveryRules.Resolve(request.IsTetovo, request.DeliveryMethod, request.PreferredDate, settings);
        if (delivery.Error is not null) return Problem(delivery.Error, statusCode: 400);
        if (!request.IsTetovo && (string.IsNullOrWhiteSpace(request.DeliveryCity) || string.IsNullOrWhiteSpace(request.DeliveryAddress)))
            return Problem("Please add your city and address.", statusCode: 400);

        var built = await BuildOrderItemsAsync(request.Items, settings, owner: User.IsInRole(Roles.Admin));
        if (built.Error is not null) return Problem(built.Error, statusCode: built.ErrorStatus);

        string? promoCode = null;
        decimal promoDiscount = 0;
        if (!string.IsNullOrWhiteSpace(request.PromoCode))
        {
            if (MatchPromo(settings, request.PromoCode) is not { } promoPercent)
                return Problem("That code isn't valid any more. Remove it to continue.", statusCode: 400);
            promoCode = settings.PromoCode;
            promoDiscount = Math.Round(built.Subtotal * promoPercent / 100m, MidpointRounding.AwayFromZero);
        }

        var customerId = User.GetUserId();
        ApplicationUser? customer = customerId is null
            ? null
            : await db.Users.FirstOrDefaultAsync(u => u.Id == customerId);

        var pointsSpent = 0;
        decimal pointsDiscount = 0;
        if (request.PointsToRedeem > 0)
        {
            if (customer is null)
                return Problem("Points can only be redeemed by a logged-in customer.", statusCode: 400);
            if (request.PointsToRedeem < settings.CoinsMinimumToSpend)
                return Problem($"A minimum of {settings.CoinsMinimumToSpend} points is required to redeem.", statusCode: 400);
            if (request.PointsToRedeem > customer.Points)
                return Problem("Not enough points.", statusCode: 400);

            pointsSpent = request.PointsToRedeem;
            pointsDiscount = pointsSpent * settings.CoinValueDen;
        }

        // One delivery fee for every city; Tetovo pickups are free; optionally free over an amount.
        var productsTotal = built.Subtotal - promoDiscount;
        var deliveryFee = request.IsTetovo || (settings.FreeDeliveryOver is { } freeOver && productsTotal >= freeOver)
            ? 0m
            : settings.DeliveryFee;
        var total = Math.Max(0, productsTotal + deliveryFee - pointsDiscount);

        // Redeeming points tends to land on an odd, hard-to-make-change-for total (e.g. 997.40
        // ден) — since payment is cash-on-delivery, round it to the nearest 100 ден instead so
        // there's always a clean amount to hand over.
        if (pointsSpent > 0)
            total = Math.Round(total / 100m, MidpointRounding.AwayFromZero) * 100m;

        var pointsEarned = customer is not null
            ? (int)Math.Round(productsTotal * settings.CoinsPer100Den / 100m, MidpointRounding.AwayFromZero)
            : 0;

        var order = new Order
        {
            OrderNumber = await NextOrderNumberAsync(),
            CustomerId = customer?.Id,
            CustomerName = request.CustomerName,
            Phone = request.Phone,
            Email = request.Email ?? string.Empty,
            DeliveryCity = request.IsTetovo ? "Тетово" : request.DeliveryCity,
            DeliveryAddress = request.IsTetovo ? string.Empty : request.DeliveryAddress,
            DeliveryMethod = delivery.Method,
            PreferredDate = delivery.Date,
            IsTetovo = request.IsTetovo,
            Subtotal = built.Subtotal,
            DeliveryFee = deliveryFee,
            PointsDiscount = pointsDiscount,
            Total = total,
            PointsEarned = pointsEarned,
            PointsSpent = pointsSpent,
            PromoCode = promoCode,
            PromoDiscount = promoDiscount,
            PersonalisationFee = built.PersonalisationFee,
            PaymentMethod = request.PaymentMethod,
            Locale = request.Locale is "en" or "sq" ? request.Locale : "mk",
            Status = OrderStatus.PendingConfirmation,
            Note = request.Note,
            Items = built.Items
        };

        db.Orders.Add(order);

        if (customer is not null)
            // Coins spent are taken now; coins earned arrive when the order is delivered
            // (see ApplyCoinsForStatusChange), so the balance never shows coins twice.
            customer.Points -= pointsSpent;

        await db.SaveChangesAsync();
        await notificationSender.NotifyNewOrderAsync(order);
        await customerEmails.OrderPlacedAsync(order);

        var images = await BuildImageLookupAsync(order.Items);
        return CreatedAtAction(nameof(GetById), new { id = order.Id }, ToDto(order, images, BouquetBuilderStore.For(settings)));
    }

    // Track order without an account (redesign): order number + the phone it was placed with.
    // Both must match; returns only what the customer already knows plus the status. Rate-limited
    // so it can't be used to enumerate orders.
    [HttpGet("track")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<TrackOrderDto>> Track([FromQuery] string number, [FromQuery] string phone)
    {
        static string Digits(string? s) => new((s ?? string.Empty).Where(char.IsDigit).ToArray());
        var wanted = (number ?? string.Empty).Trim().TrimStart('#').ToUpperInvariant();
        var phoneDigits = Digits(phone);
        if (wanted.Length == 0 || phoneDigits.Length < 6) return NotFound();

        var order = await db.Orders.AsNoTracking().Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.OrderNumber.ToUpper() == wanted);
        // Compare the last 8 digits so "070 123 456", "+38970123456" and "070123456" all match.
        static string Tail(string d) => d.Length > 8 ? d[^8..] : d;
        if (order is null || Tail(Digits(order.Phone)) != Tail(phoneDigits)) return NotFound();

        var images = await BuildImageLookupAsync(order.Items);
        var first = order.Items.FirstOrDefault();
        return Ok(new TrackOrderDto(
            order.OrderNumber, order.Status, order.DeliveryMethod, order.PreferredDate, order.IsTetovo,
            order.DeliveryCity, order.Total, order.CreatedAt, order.StatusUpdatedAt,
            first?.ProductNameSnapshot ?? string.Empty,
            first is null ? null : first.SelectedImageUrl ?? images.GetValueOrDefault(first.ProductId),
            order.Items.Sum(i => i.Quantity), first?.Design));
    }

    // The review page sent after delivery: every gift of the order, each once, with a place for its review.
    // Opened by the signed link only (ReviewLinks), so nobody can look through other orders.
    [HttpGet("review/{number}")]
    [AllowAnonymous]
    [EnableRateLimiting("public-write")]
    public async Task<ActionResult<ReviewOrderDto>> ForReview(string number, [FromQuery] string? k)
    {
        var wanted = (number ?? string.Empty).Trim().ToUpperInvariant();
        if (!ReviewLinks.Valid(wanted, k)) return NotFound();
        var order = await db.Orders.AsNoTracking().Include(o => o.Items).FirstOrDefaultAsync(o => o.OrderNumber.ToUpper() == wanted);
        if (order is null || order.Status == OrderStatus.Cancelled) return NotFound();
        var ids = order.Items.Select(i => i.ProductId).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id))
            .Select(p => new { p.Id, p.Slug, p.Name, p.NameEn, p.NameSq }).ToDictionaryAsync(p => p.Id);
        var images = await BuildImageLookupAsync(order.Items);
        var items = order.Items
            .Where(i => products.ContainsKey(i.ProductId))
            .GroupBy(i => i.Design is null ? i.ProductId.ToString() : i.Design)
            .Select(g => g.First())
            .Select(i =>
            {
                var p = products[i.ProductId];
                return new ReviewOrderItemDto(i.ProductId, p.Slug, i.Design is null ? p.Name : i.ProductNameSnapshot, i.Design is null ? p.NameEn : null, i.Design is null ? p.NameSq : null,
                    i.Design is null ? i.SelectedImageUrl ?? images.GetValueOrDefault(i.ProductId) : null, i.Design, i.Design is null ? i.SelectedSize : null);
            }).ToList();
        var first = (order.CustomerName ?? string.Empty).Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? string.Empty;
        return Ok(new ReviewOrderDto(order.OrderNumber, first, order.Status == OrderStatus.Delivered, items));
    }

    // The owner logging a phone/in-person sale — contact details are optional and no
    // points/notification pipeline runs (there's no customer account behind it and the owner
    // doesn't need to be notified of an order they just typed in themselves), but pricing goes
    // through the exact same validation as a real checkout so revenue totals stay accurate.
    [HttpPost("manual")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderDto>> CreateManual(CreateManualOrderRequest request)
    {
        if (request.Items.Count == 0)
            return Problem("An order must contain at least one item.", statusCode: 400);

        var built = await BuildOrderItemsAsync(request.Items, await shopSettings.GetAsync(), manual: true);
        if (built.Error is not null) return Problem(built.Error, statusCode: built.ErrorStatus);

        // Manual orders (phone/in-person sales) almost always go out via an external courier
        // paid separately or free pickup, so unlike real checkout they never carry this app's
        // delivery fee.
        const decimal deliveryFee = 0m;
        var total = Math.Max(0, built.Subtotal + deliveryFee);

        var order = new Order
        {
            OrderNumber = await NextOrderNumberAsync(),
            CustomerId = null,
            CustomerName = request.CustomerName,
            Phone = request.Phone ?? string.Empty,
            Email = request.Email ?? string.Empty,
            DeliveryCity = request.DeliveryCity ?? string.Empty,
            DeliveryAddress = request.DeliveryAddress ?? string.Empty,
            Subtotal = built.Subtotal,
            DeliveryFee = deliveryFee,
            PointsDiscount = 0,
            Total = total,
            PointsEarned = 0,
            PointsSpent = 0,
            PaymentMethod = request.PaymentMethod,
            Status = request.InitialStatus,
            Note = request.Note,
            IsManualEntry = true,
            Items = built.Items
        };

        db.Orders.Add(order);
        await db.SaveChangesAsync();

        var manualImages = await BuildImageLookupAsync(order.Items);
        return CreatedAtAction(nameof(GetById), new { id = order.Id }, ToDto(order, manualImages, null));
    }

    [HttpGet("mine")]
    [Authorize]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetMine()
    {
        var customerId = User.GetUserId();
        if (customerId is null) return Unauthorized();

        var orders = await db.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .Where(o => o.CustomerId == customerId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();

        var images = await BuildImageLookupAsync(orders.SelectMany(o => o.Items));
        var builder = await BuilderIfNeededAsync(orders.SelectMany(o => o.Items));
        return Ok(orders.Select(o => ToDto(o, images, builder)).ToList());
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<OrderSummaryDto>>> GetAll(
        [FromQuery] OrderStatus? status, [FromQuery] string? search)
    {
        var query = db.Orders.AsNoTracking().AsQueryable();

        if (status is not null)
            query = query.Where(o => o.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(o =>
                o.OrderNumber.Contains(search) ||
                o.CustomerName.Contains(search) ||
                o.Phone.Contains(search));

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new OrderSummaryDto(
                o.Id, o.OrderNumber, o.CustomerName, o.Subtotal, o.Total, o.Status, o.IsManualEntry, o.ViewedByAdminAt != null, o.CreatedAt,
                o.DeliveryCity, o.DeliveryMethod, o.PreferredDate, o.IsTetovo, o.Items.OrderBy(i => i.Id).Select(i => i.ProductNameSnapshot).FirstOrDefault() ?? "", o.Items.Sum(i => i.Quantity), o.Phone, o.Total > o.DeliveryFee ? o.Total - o.DeliveryFee : 0))
            .ToListAsync();

        return Ok(orders);
    }

    // Drives the "orders you missed" toast stack shown right after the owner logs in, and the
    // navbar badge — manual entries are excluded since the owner created those themselves and
    // was obviously already aware of them.
    [HttpGet("unviewed")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<IReadOnlyList<OrderSummaryDto>>> GetUnviewed()
    {
        var orders = await db.Orders
            .AsNoTracking()
            .Where(o => o.ViewedByAdminAt == null && !o.IsManualEntry)
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new OrderSummaryDto(
                o.Id, o.OrderNumber, o.CustomerName, o.Subtotal, o.Total, o.Status, o.IsManualEntry, false, o.CreatedAt,
                o.DeliveryCity, o.DeliveryMethod, o.PreferredDate, o.IsTetovo, o.Items.OrderBy(i => i.Id).Select(i => i.ProductNameSnapshot).FirstOrDefault() ?? "", o.Items.Sum(i => i.Quantity), o.Phone, o.Total > o.DeliveryFee ? o.Total - o.DeliveryFee : 0))
            .ToListAsync();

        return Ok(orders);
    }

    [HttpGet("unviewed-count")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<int>> GetUnviewedCount()
    {
        var count = await db.Orders.CountAsync(o => o.ViewedByAdminAt == null && !o.IsManualEntry);
        return Ok(count);
    }

    [HttpGet("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<OrderDto>> GetById(Guid id)
    {
        var order = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound();

        if (order.ViewedByAdminAt is null)
        {
            order.ViewedByAdminAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
        }

        var images = await BuildImageLookupAsync(order.Items);
        return Ok(ToDto(order, images, await BuilderIfNeededAsync(order.Items)));
    }

    // Mainly for cleaning up test orders made while trying out the storefront — reverses any
    // points this order earned/spent before removing it, so deleting a test order never leaves
    // a customer's real point balance permanently skewed by it. Items cascade-delete with the
    // order (see DekoraDbContext).
    [HttpDelete("{id:guid}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound();

        if (order.CustomerId is not null)
        {
            var customer = await db.Users.FindAsync(order.CustomerId.Value);
            if (customer is not null)
            {
                // Undo exactly what this order did to the balance.
                if (order.Status == OrderStatus.Delivered) customer.Points -= order.PointsEarned;
                if (order.Status != OrderStatus.Cancelled) customer.Points += order.PointsSpent;
                customer.Points = Math.Max(0, customer.Points);
            }
        }

        db.Orders.Remove(order);
        await db.SaveChangesAsync();
        return NoContent();
    }

    // Owner "To make" tick-off list, saved per order so helpers can continue each other's work.
    [HttpPatch("{id:guid}/checklist")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> UpdateChecklist(Guid id, UpdateChecklistRequest request)
    {
        var order = await db.Orders.FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound();
        var clean = (request.Checklist ?? new()).Where(kv => kv.Key.Length <= 80).Take(200).ToDictionary(kv => kv.Key, kv => kv.Value);
        order.MakeChecklistJson = System.Text.Json.JsonSerializer.Serialize(clean);
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> UpdateStatus(Guid id, UpdateOrderStatusRequest request)
    {
        var order = await db.Orders.Include(o => o.Items).FirstOrDefaultAsync(o => o.Id == id);
        if (order is null) return NotFound();

        var wasStatus = order.Status;
        await ApplyCoinsForStatusChange(order, order.Status, request.Status);
        // Cancelled once it was on its way = refused at the door (cash on delivery).
        if (request.Status == OrderStatus.Cancelled && wasStatus == OrderStatus.Shipped) order.RefusedAtDoor = true;
        if (request.Status != OrderStatus.Cancelled) order.RefusedAtDoor = false;
        order.Status = request.Status;
        order.StatusUpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();

        // Customer email for each step (in their language): making / sent or ready / delivered
        // (with the review link) / cancelled. Never repeated for the same status.
        // Reviews they wrote before it arrived now get their coins.
        if (request.Status == OrderStatus.Delivered && wasStatus != OrderStatus.Delivered)
            await ReviewCoins.SettleForDeliveredOrderAsync(db, order, await shopSettings.GetAsync());

        if (wasStatus != request.Status)
            await customerEmails.StatusChangedAsync(order, request.Status);

        return NoContent();
    }

    // Dekora coins follow the order: earned coins are added when it's delivered (and taken back
    // if it's moved out of Delivered); coins spent on it come back if it's cancelled (and are
    // taken again if it's restored).
    private async Task ApplyCoinsForStatusChange(Order order, OrderStatus from, OrderStatus to)
    {
        if (order.CustomerId is null || from == to) return;
        var customer = await db.Users.FirstOrDefaultAsync(u => u.Id == order.CustomerId);
        if (customer is null) return;
        if (to == OrderStatus.Delivered) customer.Points += order.PointsEarned;
        if (from == OrderStatus.Delivered) customer.Points -= order.PointsEarned;
        if (to == OrderStatus.Cancelled) customer.Points += order.PointsSpent;
        if (from == OrderStatus.Cancelled) customer.Points -= order.PointsSpent;
        customer.Points = Math.Max(0, customer.Points);
    }

    // A Postgres sequence, not "count existing orders + 1" — the old count-based approach reads
    // and writes weren't atomic, so two checkouts landing in the same instant could both read the
    // same count and try to insert the same OrderNumber, and the second one would fail its
    // SaveChangesAsync with an unhandled unique-constraint violation. nextval() is inherently
    // concurrency-safe: every caller gets a distinct value with no locking/retry needed.
    private async Task<string> NextOrderNumberAsync()
    {
        var next = await db.Database.SqlQueryRaw<long>("SELECT nextval('order_number_seq') AS \"Value\"").SingleAsync();
        return $"DK-{next}";
    }

    private readonly record struct ItemBuildResult(List<OrderItem> Items, decimal Subtotal, string? Error, int ErrorStatus, decimal PersonalisationFee = 0);

    // Shared by both Create and CreateManual — validates every line against the live product
    // (stock, price, sizes, colors, extras) and computes the priced OrderItem rows, so a manual
    // entry can never silently drift from the same pricing rules real checkout enforces.
    private async Task<ItemBuildResult> BuildOrderItemsAsync(List<CreateOrderItemRequest> itemRequests, ShopSettings settings, bool manual = false, bool owner = false)
    {
        // „Составете свој букет“: the owner may order one while it is still switched off, to try it.
        var builderSettings = BouquetBuilderStore.For(settings);
        if (owner) builderSettings = builderSettings with { On = true };
        var items = new List<OrderItem>();
        decimal subtotal = 0;
        decimal personalisationTotal = 0;
        var sale = ActiveSale.From(settings);
        var personalisationFree = settings.PersonalisationFreeUntil is { } freeUntil && DeliveryRules.TodayInSkopje() <= freeUntil;

        foreach (var itemRequest in itemRequests)
        {
            var product = await db.Products
                .Include(p => p.Sizes)
                .Include(p => p.ColorGroups).ThenInclude(g => g.Colors)
                .Include(p => p.Extras)
                .Include(p => p.Images)
                .FirstOrDefaultAsync(p => p.Id == itemRequest.ProductId);

            if (product is null)
                return new ItemBuildResult([], 0, $"Product {itemRequest.ProductId} was not found.", 400);

            if (product.SoldOut)
                return new ItemBuildResult([], 0, $"'{product.Name}' is sold out.", 409);

            if (itemRequest.Quantity < 1)
                return new ItemBuildResult([], 0, $"Quantity for '{product.Name}' must be at least 1.", 400);

            var isOwn = product.Slug == BouquetBuilder.ProductSlug;
            BouquetBuilder.Design? own = null;
            if (isOwn)
            {
                if (manual) return new ItemBuildResult([], 0, "A bouquet from „Составете свој букет“ can't be added by hand.", 400);
                own = BouquetBuilder.Read(itemRequest.Design, builderSettings);
                if (own is null) return new ItemBuildResult([], 0, "Овој букет не може да се прочита. Составете го повторно.", 400);
                if (BouquetBuilder.Problem(own, builderSettings) is { } why) return new ItemBuildResult([], 0, why, 409);
            }
            else if (itemRequest.Design is not null) return new ItemBuildResult([], 0, "This product can't have a design.", 400);

            if (own is not null)
            {
                // Priced by the server from the code alone; the shop-wide sale doesn't touch it
                // (as with a custom amount); a promo code works as usual on the order.
                var lines = BouquetBuilder.Lines(own, builderSettings);
                var ownPrice = lines.Sum(l => l.Price);
                if (!personalisationFree)
                {
                    var fee = (own.Ribbon is null ? 0 : settings.PersonalisationPrice) + (own.Message.Length == 0 ? 0 : settings.CardPrice);
                    ownPrice += fee;
                    personalisationTotal += fee * itemRequest.Quantity;
                }
                var said = new List<string>();
                if (own.Ribbon is { } rb) said.Add($"Натпис на лентата: “{rb.Text.Trim()}”");
                if (own.Message.Length > 0) said.Add($"Честитка: “{own.Message}”");
                var ownTotal = ownPrice * itemRequest.Quantity;
                subtotal += ownTotal;
                items.Add(new OrderItem
                {
                    ProductId = product.Id,
                    ProductNameSnapshot = product.Name,
                    Quantity = itemRequest.Quantity,
                    SelectedSize = lines[0].Text,
                    SelectedColors = lines.Skip(1).Select(l => l.Text).ToList(),
                    CustomText = said.Count == 0 ? null : string.Join('\n', said),
                    UnitPrice = ownPrice,
                    LineTotal = ownTotal,
                    Design = itemRequest.Design,
                });
                continue;
            }

            var selectedColorSnapshots = new List<string>();
            if (itemRequest.SelectedColors is { Count: > 0 })
            {
                foreach (var choice in itemRequest.SelectedColors)
                {
                    var group = product.ColorGroups.FirstOrDefault(g => g.Name == choice.GroupName);
                    if (group is null)
                        return new ItemBuildResult([], 0, $"'{choice.GroupName}' is not a color group on '{product.Name}'.", 400);

                    var color = group.Colors.FirstOrDefault(c => c.Name == choice.ColorName);
                    if (color is null)
                        return new ItemBuildResult([], 0, $"'{choice.ColorName}' is not a valid {choice.GroupName} for '{product.Name}'.", 400);
                    if (color.SoldOut)
                        return new ItemBuildResult([], 0, $"'{product.Name}' in {choice.GroupName} '{choice.ColorName}' is sold out.", 409);

                    selectedColorSnapshots.Add($"{choice.GroupName}: {choice.ColorName}");
                }
            }
            // Colours are optional: a group with a real choice the customer left alone is made as
            // in the photo, and the order says so in words (bag, email, tracking, owner's page).
            foreach (var group in product.ColorGroups.Where(g => g.Colors.Count(c => !c.SoldOut) > 1))
                if (itemRequest.SelectedColors?.Any(c => c.GroupName == group.Name) != true)
                    selectedColorSnapshots.Add($"{group.Name}: како на сликата");

            decimal unitPrice;
            string? sizeSnapshot = itemRequest.SelectedSize;
            string? sizeDetail = null;

            if (product.CustomSizeEnabled && itemRequest.CustomSizeQuantity is > 0)
            {
                var qty = itemRequest.CustomSizeQuantity.Value;
                if (qty < (product.CustomSizeMin ?? 1) || qty > (product.CustomSizeMax ?? 999))
                    return new ItemBuildResult([], 0, $"'{product.Name}' can be ordered from {product.CustomSizeMin ?? 1} to {product.CustomSizeMax ?? 999}.", 400);
                unitPrice = ProductPricing.CustomPrice(product, qty);
                sizeSnapshot = $"Custom ({itemRequest.CustomSizeQuantity} x {product.CustomSizeUnitLabel})";
            }
            else
            {
                // The better of the product's own sale and the shop-wide sale, never both.
                unitPrice = ActiveSale.EffectiveDiscount(product.BasePrice, product.DiscountedPrice, product, sale) ?? product.BasePrice;
                if (product.SizesEnabled && !string.IsNullOrWhiteSpace(itemRequest.SelectedSize))
                {
                    var size = product.Sizes.FirstOrDefault(s => s.Name == itemRequest.SelectedSize);
                    if (size is null)
                        return new ItemBuildResult([], 0, $"'{itemRequest.SelectedSize}' is not a valid size for '{product.Name}'.", 400);
                    unitPrice = ActiveSale.EffectiveDiscount(size.Price, size.DiscountedPrice, product, size.NoShopSale ? null : sale) ?? size.Price;
                    sizeDetail = string.IsNullOrWhiteSpace(size.Description) ? null : size.Description.Trim();
                }
            }

            var selectedExtras = new List<string>();
            if (product.ExtrasEnabled && itemRequest.SelectedExtras is { Count: > 0 })
            {
                foreach (var extraName in itemRequest.SelectedExtras)
                {
                    var extra = product.Extras.FirstOrDefault(x => x.Name == extraName);
                    if (extra is null)
                        return new ItemBuildResult([], 0, $"'{extraName}' is not a valid extra for '{product.Name}'.", 400);
                    unitPrice += extra.Price;
                    selectedExtras.Add(extraName);
                }
            }

            // Once the free period is over, lettering costs PersonalisationPrice and the
            // handwritten card costs CardPrice (charged per piece, like extras).
            if (!personalisationFree)
            {
                var fee = (string.IsNullOrWhiteSpace(itemRequest.Lettering) ? 0 : settings.PersonalisationPrice)
                    + (itemRequest.HasCard ? settings.CardPrice : 0);
                unitPrice += fee;
                personalisationTotal += fee * itemRequest.Quantity;
            }

            var lineTotal = unitPrice * itemRequest.Quantity;
            subtotal += lineTotal;

            // Only accept it if it's actually one of this product's own photos — otherwise this
            // field would let a client put an arbitrary URL somewhere that renders as an <img>
            // in the admin panel.
            var selectedImageUrl = itemRequest.ImageUrl is not null && product.Images.Any(i => i.Url == itemRequest.ImageUrl)
                ? itemRequest.ImageUrl
                : null;

            items.Add(new OrderItem
            {
                ProductId = product.Id,
                ProductNameSnapshot = product.Name,
                Quantity = itemRequest.Quantity,
                SelectedSize = sizeSnapshot,
                SelectedSizeDetail = sizeDetail,
                SelectedColors = selectedColorSnapshots,
                CustomText = itemRequest.CustomText,
                SelectedExtras = selectedExtras,
                ExtraCustomTexts = itemRequest.ExtraCustomTexts ?? [],
                UnitPrice = unitPrice,
                LineTotal = lineTotal,
                SelectedImageUrl = selectedImageUrl
            });
        }

        return new ItemBuildResult(items, subtotal, null, 0, personalisationTotal);
    }

    // The order-details view (admin and customer profile alike) shows each item's product photo
    // so similarly-named products aren't mistaken for one another — this looks the image up by
    // ProductId at read time rather than storing it on OrderItem, since OrderItem otherwise only
    // stores immutable-at-order-time facts (name/price snapshots) and a photo doesn't need that
    // same historical-accuracy guarantee.
    private async Task<IReadOnlyDictionary<Guid, string?>> BuildImageLookupAsync(IEnumerable<OrderItem> items)
    {
        var productIds = items.Select(i => i.ProductId).Distinct().ToList();
        if (productIds.Count == 0) return new Dictionary<Guid, string?>();

        return await db.Products
            .AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .Select(p => new { p.Id, ImageUrl = p.Images.OrderBy(i => i.SortOrder).Select(i => i.Url).FirstOrDefault() })
            .ToDictionaryAsync(p => p.Id, p => p.ImageUrl);
    }

    /// <summary>The builder's settings, only when one of the lines is a bouquet from the builder.</summary>
    private async Task<BouquetBuilder.Settings?> BuilderIfNeededAsync(IEnumerable<OrderItem> items) =>
        items.Any(i => i.Design is not null) ? BouquetBuilderStore.For(await shopSettings.GetAsync()) with { On = true } : null;

    private static string? DesignNotes(OrderItem i, BouquetBuilder.Settings? builder) =>
        i.Design is null || builder is null || BouquetBuilder.Read(i.Design, builder) is not { } d ? null : BouquetBuilder.ForOwner(d, builder);

    private static OrderDto ToDto(Order o, IReadOnlyDictionary<Guid, string?> images, BouquetBuilder.Settings? builder) => new(
        o.Id, o.OrderNumber, o.CustomerId, o.CustomerName, o.Phone, o.Email, o.DeliveryCity, o.DeliveryAddress,
        o.Subtotal, o.DeliveryFee, o.PointsDiscount, o.Total, o.PointsEarned, o.PointsSpent,
        o.PaymentMethod, o.Status, o.Note, o.IsManualEntry, o.CreatedAt, o.StatusUpdatedAt,
        o.Items.Select(i => new OrderItemDto(
            i.Id, i.ProductId, i.ProductNameSnapshot, i.SelectedImageUrl ?? images.GetValueOrDefault(i.ProductId), i.Quantity, i.SelectedSize, i.SelectedSizeDetail,
            i.SelectedColors, i.CustomText, i.SelectedExtras, i.ExtraCustomTexts, i.UnitPrice, i.LineTotal, i.Design, DesignNotes(i, builder))).ToList(),
        o.DeliveryMethod, o.PreferredDate, o.IsTetovo, ReadChecklist(o.MakeChecklistJson),
        o.PromoCode, o.PromoDiscount, o.PersonalisationFee, o.OrderPrice, ReviewLinks.Path(string.IsNullOrWhiteSpace(o.Locale) ? "mk" : o.Locale, o.OrderNumber));

    private static Dictionary<string, bool> ReadChecklist(string? json)
    {
        try { return System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, bool>>(json ?? "{}") ?? new(); }
        catch { return new(); }
    }
}
