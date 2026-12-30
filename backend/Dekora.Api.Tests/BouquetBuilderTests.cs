using System.Text.Json;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

/// <summary>900 bouquets put together in the browser: the server must read the same bouquet, with the same words and the same price.</summary>
public class BouquetBuilderTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static T Load<T>(string file) => JsonSerializer.Deserialize<T>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Fixtures", file)), Json)!;
    private static readonly BouquetBuilder.Settings S = Load<BouquetBuilder.Settings>("builder.json");
    public sealed record Case(string Code, decimal? Price, List<string> Lines, bool Fits);

    [Fact]
    public void Same_words_and_price_as_the_browser()
    {
        foreach (var c in Load<List<Case>>("builder-tests.json"))
        {
            var d = BouquetBuilder.Read(c.Code, S);
            Assert.NotNull(d);
            Assert.Equal(c.Fits, d.Name is null || BouquetBuilder.Lettering(d, S).Fits);
            if (!c.Fits) continue;
            Assert.Equal(c.Lines, BouquetBuilder.Lines(d, S).Select(l => l.Text));
            Assert.Equal(c.Price, BouquetBuilder.Price(d, S));
        }
    }

    [Theory]
    [InlineData("")]
    [InlineData("abc")]
    [InlineData("!!!!")]
    [InlineData("WzcsMF0")]
    public void What_is_not_a_bouquet_is_refused(string code) => Assert.Null(BouquetBuilder.Read(code, S));

    [Fact]
    public void A_colour_that_is_switched_off_cannot_be_ordered()
    {
        var c = Load<List<Case>>("builder-tests.json").First(x => x.Fits);
        var d = BouquetBuilder.Read(c.Code, S)!;
        Assert.Null(BouquetBuilder.Problem(d, S));
        var off = S with { Roses = S.Roses.Select((r, i) => i == d.Colours[0] ? r with { On = false } : r).ToList() };
        Assert.NotNull(BouquetBuilder.Problem(d, off));
    }
}
