using Dekora.Api.Controllers;
using Xunit;

namespace Dekora.Api.Tests;

public class CategoryIconTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("gift")]
    [InlineData("balloon-arch")]
    [InlineData("march-8")]
    public void Accepts_automatic_and_pack_ids(string? icon) => Assert.True(CategoriesController.IsIconId(icon));

    [Theory]
    [InlineData("")]
    [InlineData("Gift")]
    [InlineData("gift box")]
    [InlineData("gift\n")]
    [InlineData("<svg>")]
    [InlineData("мече")]
    [InlineData("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")]
    public void Refuses_anything_else(string icon) => Assert.False(CategoriesController.IsIconId(icon));
}
