using Dekora.Api.Enums;

namespace Dekora.Api.DTOs;

// GroupName must match one of the product's ProductColorGroup names, ColorName one of the
// colors within that group.
public record SelectedColorChoiceRequest(string GroupName, string ColorName);

public record CreateOrderItemRequest(
    Guid ProductId,
    int Quantity,
    string? SelectedSize,
    List<SelectedColorChoiceRequest>? SelectedColors,
    string? CustomText,
    List<string>? SelectedExtras,
    // "{ExtraName}: {text}" for any selected extra with its own custom-text box — kept separate
    // from SelectedExtras since that list is matched against Product.Extras[].Name exactly for
    // pricing/validation (see OrdersController.BuildOrderItemsAsync), so it can't carry anything
    // extra without breaking that lookup.
    List<string>? ExtraCustomTexts,
    int? CustomSizeQuantity,
    // The photo the customer had selected on the product page — must match one of that
    // product's own image URLs exactly or it's discarded (see BuildOrderItemsAsync), so this
    // can't be used to sneak an arbitrary URL into what renders as an <img> in the admin panel.
    string? ImageUrl,
    // Personalisation, so the server can charge for it once it's no longer free. The texts
    // themselves travel in CustomText for the owner.
    string? Lettering = null,
    bool HasCard = false,
    // „Составете свој букет“: the bouquet's code. The server reads and prices it; see BouquetBuilder.
    string? Design = null);

public record CreateOrderRequest(
    string CustomerName,
    string Phone,
    // Optional for a guest checkout — only a logged-in customer is guaranteed to have one on
    // file. Downstream code already treats a blank Order.Email as "no email" (see the
    // review-nudge email in OrdersController.UpdateStatus), so this needs no further plumbing.
    string? Email,
    string DeliveryCity,
    string DeliveryAddress,
    string? Note,
    PaymentMethod PaymentMethod,
    int PointsToRedeem,
    List<CreateOrderItemRequest> Items,
    // Redesign checkout. Optional so older clients keep working (they get ELS ASAP).
    bool IsTetovo = false,
    DeliveryMethod? DeliveryMethod = null,
    DateOnly? PreferredDate = null,
    string? PromoCode = null,
    string? Locale = null);

// For orders the owner enters themselves (phone/in-person sales) — contact details are all
// optional since a walk-in customer may only give a name, and the owner picks the starting
// status directly since these are often already fulfilled by the time they're logged.
public record CreateManualOrderRequest(
    string CustomerName,
    string? Phone,
    string? Email,
    string? DeliveryCity,
    string? DeliveryAddress,
    string? Note,
    PaymentMethod PaymentMethod,
    OrderStatus InitialStatus,
    List<CreateOrderItemRequest> Items);

public record OrderItemDto(
    Guid Id,
    Guid ProductId,
    string ProductNameSnapshot,
    // The exact photo the customer had selected at order time (OrderItem.SelectedImageUrl) when
    // available — a real signal of what they wanted, e.g. which color variant — falling back to
    // the product's current primary image for manual orders or older orders placed before that
    // was captured. Null if the product's been deleted since and there's no snapshot either.
    string? ImageUrl,
    int Quantity,
    string? SelectedSize,
    string? SelectedSizeDetail,
    IReadOnlyList<string> SelectedColors,
    string? CustomText,
    IReadOnlyList<string> SelectedExtras,
    IReadOnlyList<string> ExtraCustomTexts,
    decimal UnitPrice,
    decimal LineTotal,
    // A bouquet from the builder: its code (for the drawing) and what to make, for the owner.
    string? Design = null,
    string? DesignNotes = null);

public record OrderDto(
    Guid Id,
    string OrderNumber,
    Guid? CustomerId,
    string CustomerName,
    string Phone,
    string Email,
    string DeliveryCity,
    string DeliveryAddress,
    decimal Subtotal,
    decimal DeliveryFee,
    decimal PointsDiscount,
    decimal Total,
    int PointsEarned,
    int PointsSpent,
    PaymentMethod PaymentMethod,
    OrderStatus Status,
    string? Note,
    bool IsManualEntry,
    DateTimeOffset CreatedAt,
    DateTimeOffset StatusUpdatedAt,
    IReadOnlyList<OrderItemDto> Items,
    DeliveryMethod DeliveryMethod = DeliveryMethod.ElsAsap,
    DateOnly? PreferredDate = null,
    bool IsTetovo = false,
    Dictionary<string, bool>? MakeChecklist = null,
    string? PromoCode = null,
    decimal PromoDiscount = 0,
    decimal PersonalisationFee = 0,
    // Total without the delivery fee: what the owner reads and the courier collects for the shop.
    decimal OrderPrice = 0,
    // "/mk/review/DK-1234?k=…": every gift of this order with a place for its review.
    string? ReviewPath = null);

/// <summary>The review page of one order: every gift in it, once.</summary>
public record ReviewOrderDto(string OrderNumber, string FirstName, bool Delivered, IReadOnlyList<ReviewOrderItemDto> Items);
public record ReviewOrderItemDto(Guid ProductId, string? Slug, string Name, string? NameEn, string? NameSq, string? ImageUrl, string? Design, string? Detail);

public record OrderSummaryDto(
    Guid Id,
    string OrderNumber,
    string CustomerName,
    // Product-only revenue — the figure the owner should read as "what this order is worth to
    // me." Total (below) also includes the delivery fee, which is never the owner's money (it's
    // either paid straight to the courier or waived for pickup), so leading the list with it
    // would silently inflate every revenue figure an owner reads at a glance.
    decimal Subtotal,
    decimal Total,
    OrderStatus Status,
    bool IsManualEntry,
    bool IsViewed,
    DateTimeOffset CreatedAt,
    // Redesign orders list: "product · delivery date · city" and the Tetovo/ELS filters.
    string DeliveryCity = "",
    DeliveryMethod DeliveryMethod = DeliveryMethod.ElsAsap,
    DateOnly? PreferredDate = null,
    bool IsTetovo = false,
    string FirstItemName = "",
    int ItemCount = 0,
    string Phone = "",
    // Total without the delivery fee (after promo code and coins): the order's price.
    decimal OrderPrice = 0);

public record UpdateChecklistRequest(Dictionary<string, bool> Checklist);

public record UpdateOrderStatusRequest(OrderStatus Status);

// Public "Where's my gift?" result — no personal details beyond what the customer typed.
public record TrackOrderDto(
    string OrderNumber,
    OrderStatus Status,
    DeliveryMethod DeliveryMethod,
    DateOnly? PreferredDate,
    bool IsTetovo,
    string DeliveryCity,
    decimal Total,
    DateTimeOffset CreatedAt,
    DateTimeOffset StatusUpdatedAt,
    string FirstItemName,
    string? FirstItemImageUrl,
    int ItemCount,
    // The first line is a bouquet from the builder: its code, so the page can draw it.
    string? FirstItemDesign = null);

public record ValidatePromoRequest(string Code);
public record PromoResultDto(bool Valid, string? Code, int Percent);
