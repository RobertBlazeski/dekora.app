using Dekora.Api.Entities;
using Xunit;

namespace Dekora.Api.Tests;

// The owner and ELS see the order's own price: the delivery fee is paid to ELS by the customer.
public class OrderPriceTests
{
    [Theory]
    [InlineData(1620, 170, 1450)] // ELS order: 1.450 products + 170 delivery
    [InlineData(1450, 0, 1450)]   // Tetovo pickup or free delivery
    [InlineData(1300, 170, 1130)] // coins already taken off the total
    [InlineData(100, 170, 0)]     // never below zero
    public void Order_price_leaves_out_the_delivery_fee(decimal total, decimal fee, decimal expected)
    {
        var o = new Order { Total = total, DeliveryFee = fee };
        Assert.Equal(expected, o.OrderPrice);
    }
}
