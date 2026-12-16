namespace Dekora.Api.Enums;

// How an order reaches the customer (design-handoff/docs/07 › Order). A preferred date that falls
// on a Saturday is always an ELS office pickup; Tetovo is never couriered (pickup arranged by phone).
public enum DeliveryMethod
{
    ElsAsap = 0,
    ElsPreferredDate = 1,
    ElsOfficePickup = 2,
    TetovoPickup = 3,
}
