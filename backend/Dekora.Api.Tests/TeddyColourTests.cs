using Dekora.Api.Entities;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

// "Со мече" next to a bouquet: the teddy has to suit the bouquet's colour.
public class TeddyColourTests
{
    private static Product P(string name, decimal price, string[] cats) => new()
    {
        Id = Guid.NewGuid(), Name = name, BasePrice = price, Categories = [.. cats],
        Images = [new ProductImage { Url = "x.jpg" }],
    };

    [Fact]
    public void Violet_bouquet_is_purple_not_red() =>
        Assert.Equal("purple", ProductTraits.ColorFamily(P("Виолетов букет со машна", 850, ["Букети"])));

    [Fact]
    public void Violet_bouquet_gets_a_cream_teddy_not_the_red_one()
    {
        var bouquet = P("Виолетов букет со машна", 850, ["Букети"]);
        var red = P("Мече црвено 40цм", 550, ["Мечиња"]);
        var cream = P("Мече крем 40цм", 550, ["Мечиња"]);
        var teddies = GiftVersions.For(bouquet, 850, [bouquet, red, cream], null, null)
            .SelectMany(v => v.Items).Where(ProductTraits.IsBearProduct).Select(p => p.Name).ToList();
        Assert.Contains("Мече крем 40цм", teddies);
        Assert.DoesNotContain("Мече црвено 40цм", teddies);
    }

    [Fact]
    public void Violet_bouquet_with_only_a_red_teddy_offers_no_teddy()
    {
        var bouquet = P("Виолетов букет со машна", 850, ["Букети"]);
        var red = P("Мече црвено 40цм", 550, ["Мечиња"]);
        var teddies = GiftVersions.For(bouquet, 850, [bouquet, red], null, null)
            .SelectMany(v => v.Items).Where(ProductTraits.IsBearProduct).ToList();
        Assert.Empty(teddies);
    }
}
