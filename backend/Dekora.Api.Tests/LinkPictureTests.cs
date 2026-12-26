using Dekora.Api.Controllers;
using SkiaSharp;
using Xunit;

namespace Dekora.Api.Tests;

public class LinkPictureTests
{
    private static byte[] Photo(int w, int h)
    {
        using var bmp = new SKBitmap(w, h);
        using (var c = new SKCanvas(bmp)) c.Clear(SKColors.IndianRed);
        using var img = SKImage.FromBitmap(bmp);
        return img.Encode(SKEncodedImageFormat.Jpeg, 90).ToArray();
    }

    [Theory]
    [InlineData("Мече")]
    [InlineData("Голем букет од сатенски рози со мече, Raffaello и картичка со ваша порака, рачно изработен во Тетово")]
    public void Wide_picture_is_1200_by_630_and_small(string name)
    {
        var jpg = OgController.Draw(Photo(960, 1200), name);
        Assert.NotNull(jpg);
        using var bmp = SKBitmap.Decode(jpg);
        Assert.Equal(1200, bmp.Width);
        Assert.Equal(630, bmp.Height);
        Assert.True(jpg!.Length < 300_000);
        // a real photo from the shop, when given, to look at the result
        var real = Environment.GetEnvironmentVariable("OG_PHOTO");
        var outDir = Environment.GetEnvironmentVariable("OG_OUT");
        if (real is not null && outDir is not null)
            File.WriteAllBytes(Path.Combine(outDir, $"og-{name.Length}.jpg"), OgController.Draw(File.ReadAllBytes(real), name)!);
    }

    [Fact]
    public void Not_a_picture_gives_nothing()
    {
        Assert.Null(OgController.Draw([1, 2, 3], "Мече"));
    }
}
