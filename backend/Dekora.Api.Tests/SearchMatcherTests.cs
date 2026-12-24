using Dekora.Api.Entities;
using Dekora.Api.Services;

namespace Dekora.Api.Tests;

// How customers really type: by ear, in Latin or Cyrillic, with the word they use at home.
public class SearchMatcherTests
{
    private static readonly Dictionary<string, Category> Cats = new()
    {
        ["Букети"] = new Category { Name = "Букети", NameEn = "Bouquets", NameSq = "Buqeta" },
        ["Денот на жената"] = new Category { Name = "Денот на жената", NameEn = "Women's Day", NameSq = "Dita e gruas" },
    };

    private static Product P(string name, params string[] categories) =>
        new() { Name = name, Categories = categories.ToList() };

    private static bool Finds(string query, Product p) => SearchMatcher.Score(SearchMatcher.Parse(query), p, Cats) > 0;

    [Theory]
    [InlineData("фереро", "Кутија со Ferrero Rocher")]
    [InlineData("ferrero", "Кутија со Ferrero Rocher")]
    [InlineData("рафаело", "Букет со Raffaello")]
    [InlineData("стич", "Плишан Stitch")]
    [InlineData("хело кити", "Hello Kitty мече")]
    [InlineData("ружи", "Букет со 15 рози")]
    [InlineData("ruzi", "Букет со 15 рози")]
    [InlineData("mece", "Мече 40 см")]
    [InlineData("cokolado", "Кутија со чоколадо")]
    [InlineData("buketi", "Букет со рози")]
    [InlineData("букети", "Bouquet")]
    public void FindsByName(string query, string name) =>
        Assert.True(Finds(query, P(name, "Букети")), $"\"{query}\" should find \"{name}\"");

    [Theory]
    [InlineData("мајка")]
    [InlineData("mama")]
    [InlineData("мама")]
    public void MotherFindsWomensDay(string query) =>
        Assert.True(Finds(query, P("Кутија со рози", "Денот на жената")));

    [Fact]
    public void SynonymsGoOneWayOnly() =>
        Assert.False(Finds("рози", P("Ружа од хартија")));

    [Fact]
    public void UnrelatedWordsStillMiss() =>
        Assert.False(Finds("балони", P("Мече 40 см")));
}
