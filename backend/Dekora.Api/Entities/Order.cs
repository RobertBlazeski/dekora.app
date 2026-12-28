using Dekora.Api.Enums;

namespace Dekora.Api.Entities;

public class Order
{
    public Guid Id { get; set; }

    // Display-friendly order number (e.g. short sequential code), distinct from the Guid Id.
    public string OrderNumber { get; set; } = string.Empty;

    // Nullable — guest orders are allowed and are not tied to a customer account.
    public Guid? CustomerId { get; set; }
    public ApplicationUser? Customer { get; set; }

    public string CustomerName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;

    // Language the customer ordered in (mk / en / sq), for their emails.
    public string Locale { get; set; } = "mk";

    // A plain name picked from the owner-managed DeliveryCity list — stored denormalized (like
    // Product.Categories) so renaming/removing a city later never rewrites past orders.
    public string DeliveryCity { get; set; } = string.Empty;
    public string DeliveryAddress { get; set; } = string.Empty;

    // Redesign delivery rules (ELS Kargo 3–7 days, no Sundays, Saturday = office pickup, Tetovo =
    // pickup by phone arrangement with no fee). Existing orders default to ELS ASAP.
    public DeliveryMethod DeliveryMethod { get; set; } = DeliveryMethod.ElsAsap;
    public DateOnly? PreferredDate { get; set; }
    public bool IsTetovo { get; set; }

    // Owner "To make" tick-off state per item line ("{itemId}:lettering", ":card", ":extras",
    // ":item"), saved so a helper can carry on where someone else stopped. JSON object text.
    public string MakeChecklistJson { get; set; } = "{}";

    public decimal Subtotal { get; set; }
    public decimal DeliveryFee { get; set; }
    public decimal PointsDiscount { get; set; }
    public decimal Total { get; set; }

    /// <summary>What the order itself costs: <see cref="Total"/> without the delivery fee, which the
    /// customer pays to ELS and is never the shop's money. The figure the owner and ELS see.
    /// Not stored; in database queries write <c>o.Total - o.DeliveryFee</c>.</summary>
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public decimal OrderPrice => Math.Max(0, Total - DeliveryFee);

    public int PointsEarned { get; set; }
    public int PointsSpent { get; set; }

    // Promo code used at checkout and what it took off the products (on top of any sale).
    public string? PromoCode { get; set; }
    public decimal PromoDiscount { get; set; }

    // Lettering / card charges included in Subtotal (0 while personalisation is free).
    public decimal PersonalisationFee { get; set; }

    public PaymentMethod PaymentMethod { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.PendingConfirmation;

    public string? Note { get; set; }

    // True for orders the owner entered themselves (phone/in-person sales) rather than ones a
    // customer placed through the site — lets total-income reporting include offline sales
    // without pretending they went through checkout.
    public bool IsManualEntry { get; set; }

    // Set the first time an admin opens this order's details — drives the "orders you missed"
    // stack and the unread badge on the admin sidebar. Null means still unseen.
    public DateTimeOffset? ViewedByAdminAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset StatusUpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    // When the "how was your gift?" email went out (two days after Delivered, see
    // ReviewReminderService). Null = not sent yet.
    public DateTimeOffset? ReviewReminderSentAt { get; set; }

    // Cancelled after it was shipped: the customer refused the parcel at the door (cash on
    // delivery). Set by the status change itself; counted apart from ordinary cancellations.
    public bool RefusedAtDoor { get; set; }

    public List<OrderItem> Items { get; set; } = new();
}
