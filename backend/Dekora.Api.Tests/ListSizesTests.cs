using Dekora.Api.Entities;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

public class ListSizesTests
{
    private static Product Box(params (string Name, decimal Price, decimal? Now)[] sizes) => new()
    {
        Name = "Срце со рози", SizesEnabled = true, BasePrice = sizes[0].Price,
        Sizes = sizes.Select(s => new ProductSize { Name = s.Name, Price = s.Price, DiscountedPrice = s.Now }).ToList(),
    };

    [Fact]
    public void Cheapest_first_at_the_price_now()
    {
        var l = ProductPricing.ListSizes(Box(("Голема", 1300, 1170), ("Мала", 950, 850), ("Средна", 1100, null)))!;
        Assert.Equal(["Мала", "Средна", "Голема"], l.Select(s => s.Name));
        Assert.Equal([850m, 1100m, 1170m], l.Select(s => s.Price));
        Assert.Equal("Средна", l[ProductPricing.StartSize(l.Count)].Name);
    }

    [Fact]
    public void Nothing_to_choose_is_null()
    {
        Assert.Null(ProductPricing.ListSizes(Box(("Мала", 950, null))));
        var off = Box(("Мала", 950, null), ("Голема", 1300, null));
        off.SizesEnabled = false;
        Assert.Null(ProductPricing.ListSizes(off));
    }
}
