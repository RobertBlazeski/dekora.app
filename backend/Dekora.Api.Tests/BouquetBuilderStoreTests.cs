using Dekora.Api.Entities;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

public class BouquetBuilderStoreTests
{
    [Fact]
    public void Starts_switched_off_with_the_starting_prices()
    {
        var s = BouquetBuilderStore.For(new ShopSettings());
        Assert.False(s.On);
        Assert.Equal(7, s.Sizes.Count);
        Assert.Equal(650, s.Sizes[0].Price);
        Assert.Null(BouquetBuilderStore.Invalid(s, s));
    }

    [Fact]
    public void A_colour_can_be_switched_off_but_never_removed_and_sizes_keep_their_roses()
    {
        var s = BouquetBuilderStore.Starting();
        Assert.Null(BouquetBuilderStore.Invalid(s with { Roses = s.Roses.Select((r, i) => i == 0 ? r with { On = false } : r).ToList() }, s));
        Assert.NotNull(BouquetBuilderStore.Invalid(s with { Roses = s.Roses.Skip(1).ToList() }, s));
        Assert.NotNull(BouquetBuilderStore.Invalid(s with { Sizes = s.Sizes.Select((z, i) => i == 0 ? z with { Roses = 9 } : z).ToList() }, s));
        Assert.NotNull(BouquetBuilderStore.Invalid(s with { Sizes = s.Sizes.Select((z, i) => i == 0 ? z with { Price = 200_000 } : z).ToList() }, s));
    }

    [Fact]
    public void Saved_settings_are_read_back_the_same()
    {
        var s = BouquetBuilderStore.Starting() with { Crown = 80 };
        var back = BouquetBuilderStore.For(new ShopSettings { BouquetBuilderJson = BouquetBuilderStore.Write(s) });
        Assert.Equal(80, back.Crown);
        Assert.True(back.On);
    }
}
