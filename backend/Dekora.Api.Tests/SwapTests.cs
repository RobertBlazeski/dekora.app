using Dekora.Api.Entities;
using Dekora.Api.Services;

namespace Dekora.Api.Tests;

// "Смени" inside a set: what's offered instead of one of its products.
public class SwapTests
{
    private static Product P(string name, decimal price, string[] cats, string? colour = null) => new()
    {
        Id = Guid.NewGuid(), Name = name, BasePrice = price, Categories = [.. cats], ColorFamily = colour,
        Images = [new ProductImage { Url = "x.jpg" }],
    };

    private static List<string> Offered(Product main, Product item, IReadOnlyList<Product> all) =>
        GiftVersions.Swap(main, item, all, null, new HashSet<Guid> { item.Id })
            .SelectMany(g => g.Options).SelectMany(o => o).Select(p => p.Name).ToList();

    [Fact]
    public void A_mini_bouquet_with_a_teddy_next_to_a_big_teddy_gets_the_other_mini_bouquets()
    {
        var teddy = P("Огромно црвено мече 1.6м", 2880, ["Мечиња"], "red");
        var item = P("Мини букет со мече во кутија", 500, ["Букети", "Кутии", "Мечиња"], "red");
        var other = P("Мини букет со мече", 500, ["Букети", "Кутии", "Мечиња"], "red");
        var box = P("Мини букет во кутија", 500, ["Букети", "Кутии"], "pink");
        var rose = P("Букет со една роза", 500, ["Букети"], "red");
        var heartTeddy = P("Мече со срце од рози 40цм", 550, ["Мечиња"], "red");
        var offered = Offered(teddy, item, [teddy, item, other, box, rose, heartTeddy]);
        Assert.DoesNotContain("Мече со срце од рози 40цм", offered);
        Assert.Contains("Мини букет со мече", offered);
        Assert.Contains("Букет со една роза", offered);
    }

    [Fact]
    public void A_pink_teddy_still_gets_red_bouquets_after_the_matching_ones()
    {
        var teddy = P("Големо розе мече 1м", 1800, ["Мечиња"], "pink");
        var item = P("Букет срце од сатенски рози", 1450, ["Букети"], "pink");
        var red = P("Букет во облик на срце", 1450, ["Букети"], "red");
        var pink = P("Букет розе рози", 1300, ["Букети"], "pink");
        var offered = Offered(teddy, item, [teddy, item, red, pink]);
        Assert.Equal(["Букет розе рози", "Букет во облик на срце"], offered);
    }

    [Fact]
    public void A_teddy_is_never_offered_in_place_of_a_bouquet_next_to_a_teddy()
    {
        var teddy = P("Мече 40цм", 550, ["Мечиња"], "red");
        var item = P("Букет со рози", 1200, ["Букети"], "red");
        var bear = P("Мече црвено 40цм", 550, ["Мечиња"], "red");
        var withBear = P("Букет со рози и мече", 1170, ["Букети", "Мечиња"], "red");
        var offered = Offered(teddy, item, [teddy, item, bear, withBear]);
        Assert.DoesNotContain("Мече црвено 40цм", offered);
        Assert.DoesNotContain("Букет со рози и мече", offered);
    }
}
