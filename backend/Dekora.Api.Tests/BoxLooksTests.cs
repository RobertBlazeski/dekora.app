using Dekora.Api.DTOs;
using Dekora.Api.Services;
using Xunit;

namespace Dekora.Api.Tests;

public class BoxLooksTests
{
    private static BoxLookDto Heart(params BoxLookSizeDto[] sizes) => new("heart", "ferrero", "middle", true, "#1d1b1b", "red", [.. sizes]);

    [Fact]
    public void Kept_and_read_back()
    {
        var back = BoxLooks.Read(BoxLooks.Write(Heart(new BoxLookSizeDto("Голема", 50, 100)), null))!;
        Assert.Equal(("heart", "ferrero", "middle", true), (back.Shape, back.Sweet, back.Pattern, back.Flip));
        Assert.Equal((50, 100), (back.Sizes![0].R, back.Sizes[0].S));
    }

    [Fact]
    public void Nothing_sent_keeps_and_none_removes()
    {
        Assert.Equal("{}", BoxLooks.Write(null, "{}"));
        Assert.Null(BoxLooks.Write(new BoxLookDto("none", null, null, false, null, null, null), "{}"));
        Assert.Null(BoxLooks.Write(Heart(new BoxLookSizeDto("Мала", 0, 0)), "{}"));
    }

    [Fact]
    public void Strange_values_never_get_in()
    {
        var s = BoxLooks.Read(BoxLooks.Write(new BoxLookDto("round", "<b>", "x", false, "red;}", "green",
            [new("Мала", 9999, -4), new("Рачно", 1, 1, [[1.23, 4, 0], [2, 3, 1], [900, 0, 1], [1, 2]])]), null))!;
        Assert.Equal(("chocolate", "half", "#1d1b1b", (string?)null), (s.Sweet, s.Pattern, s.Box, s.Tone));
        Assert.Equal((250, 0), (s.Sizes![0].R, s.Sizes[0].S));
        // Arranged by hand: the numbers are what is really there.
        Assert.Equal((1, 1, 2), (s.Sizes[1].R, s.Sizes[1].S, s.Sizes[1].Cells!.Count));
        Assert.Null(BoxLooks.Read("not json"));
    }
}
