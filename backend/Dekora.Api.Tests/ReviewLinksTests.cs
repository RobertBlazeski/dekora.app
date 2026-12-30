using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

public class ReviewLinksTests
{
    public ReviewLinksTests() => ReviewLinks.Use("test-secret-key-for-review-links-0123456789");

    [Fact]
    public void A_link_opens_only_its_own_order()
    {
        var k = ReviewLinks.Key("DK-1042");
        Assert.True(ReviewLinks.Valid("DK-1042", k));
        Assert.True(ReviewLinks.Valid("dk-1042", k));
        Assert.False(ReviewLinks.Valid("DK-1043", k));
        Assert.False(ReviewLinks.Valid("DK-1042", null));
        Assert.False(ReviewLinks.Valid("DK-1042", k[..^1] + (k[^1] == 'A' ? 'B' : 'A')));
    }

    [Fact]
    public void The_path_has_the_language_the_number_and_the_key() =>
        Assert.Equal($"/en/review/DK-7?k={ReviewLinks.Key("DK-7")}", ReviewLinks.Path("en", "DK-7"));
}
