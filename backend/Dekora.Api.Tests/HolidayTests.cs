using Dekora.Api.Enums;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

public class HolidayTests
{
    [Theory]
    [InlineData("2027-01-01", true)]
    [InlineData("2027-01-07", true)]
    [InlineData("2027-04-30", true)]
    [InlineData("2027-05-03", true)]
    [InlineData("2027-06-18", true)]
    [InlineData("2026-10-12", true)]
    [InlineData("2027-02-12", false)]
    [InlineData("2027-05-04", false)]
    public void Knows_the_holidays(string day, bool off) => Assert.Equal(off, Holidays.Is(DateOnly.Parse(day)));

    [Fact]
    public void Refuses_delivery_on_a_holiday()
    {
        var now = new DateTimeOffset(2026, 12, 25, 10, 0, 0, TimeSpan.Zero);
        Assert.NotNull(DeliveryRules.Resolve(false, DeliveryMethod.ElsPreferredDate, new DateOnly(2027, 1, 7), null, now).Error);
        Assert.Null(DeliveryRules.Resolve(false, DeliveryMethod.ElsPreferredDate, new DateOnly(2027, 1, 8), null, now).Error);
    }
}
