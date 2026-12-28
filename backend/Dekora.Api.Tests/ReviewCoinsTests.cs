using System.Text;
using Dekora.Api.Controllers;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Dekora.Api.Services;
using SkiaSharp;
using Xunit;

namespace Dekora.Api.Tests;

// Website review coins: 50 for a review, 100 in total once a photo is approved, the same for any stars.
public class ReviewCoinsTests
{
    private static readonly ShopSettings Settings = new() { CoinsForReview = 50, CoinsForPhotoReview = 100 };

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(5)]
    public void Same_coins_for_any_stars(int stars)
    {
        var r = new Review { Rating = stars, Status = ReviewStatus.Approved };
        Assert.Equal(50, ReviewCoins.Worth(r, Settings));
    }

    [Fact]
    public void Waiting_review_is_worth_nothing_yet() =>
        Assert.Equal(0, ReviewCoins.Worth(new Review { Status = ReviewStatus.Waiting }, Settings));

    [Fact]
    public void Approved_photo_makes_it_100_in_total_not_150()
    {
        var r = new Review { Status = ReviewStatus.Approved };
        r.Photos.Add(new ReviewPhoto { Status = ReviewStatus.Approved });
        Assert.Equal(100, ReviewCoins.Worth(r, Settings));
    }

    [Fact]
    public void Review_approved_without_its_photo_is_50()
    {
        var r = new Review { Status = ReviewStatus.Approved };
        r.Photos.Add(new ReviewPhoto { Status = ReviewStatus.Hidden });
        r.Photos.Add(new ReviewPhoto { Status = ReviewStatus.Waiting });
        Assert.Equal(50, ReviewCoins.Worth(r, Settings));
    }

    [Fact]
    public void Photo_is_shrunk_and_loses_its_location()
    {
        // A 3000×2000 JPEG with an Exif block holding a GPS marker.
        using var bmp = new SKBitmap(3000, 2000);
        using (var c = new SKCanvas(bmp)) c.Clear(SKColors.IndianRed);
        using var img = SKImage.FromBitmap(bmp);
        var jpeg = img.Encode(SKEncodedImageFormat.Jpeg, 90).ToArray();
        var payload = Encoding.ASCII.GetBytes("Exif\0\0GPSLatitude 42.0106 Tetovo");
        var len = payload.Length + 2;
        var app1 = new byte[] { 0xFF, 0xE1, (byte)(len >> 8), (byte)(len & 0xFF) }.Concat(payload).ToArray();
        var withExif = jpeg.Take(2).Concat(app1).Concat(jpeg.Skip(2)).ToArray();
        Assert.Contains("GPSLatitude", Encoding.ASCII.GetString(withExif));

        var (status, clean) = UploadsController.ToCleanJpeg(new MemoryStream(withExif), 1600, 85, 60_000_000);

        Assert.Equal(UploadsController.DecodeStatus.Success, status);
        var text = Encoding.ASCII.GetString(clean!);
        Assert.DoesNotContain("GPSLatitude", text);
        Assert.DoesNotContain("Exif", text);
        using var back = SKBitmap.Decode(clean);
        Assert.Equal(1600, Math.Max(back.Width, back.Height));
    }
}
