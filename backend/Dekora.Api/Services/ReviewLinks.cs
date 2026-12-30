using System.Security.Cryptography;
using System.Text;

namespace Dekora.Api.Services;

/// <summary>
/// One link per order to review every gift in it: /{lang}/review/{number}?k={key}. The key is a
/// signature of the order number, so the link can't be guessed for another order and needs no
/// column of its own. Set once at startup from the app's secret.
/// </summary>
public static class ReviewLinks
{
    private static byte[] secret = [];

    public static void Use(string key) => secret = SHA256.HashData(Encoding.UTF8.GetBytes("dekora-review:" + key));

    public static string Key(string orderNumber)
    {
        var mac = HMACSHA256.HashData(secret, Encoding.UTF8.GetBytes(orderNumber.Trim().ToUpperInvariant()));
        return Convert.ToBase64String(mac, 0, 12).Replace('+', '-').Replace('/', '_').TrimEnd('=');
    }

    public static bool Valid(string orderNumber, string? key) =>
        !string.IsNullOrEmpty(key) && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Key(orderNumber)), Encoding.ASCII.GetBytes(key));

    public static string Path(string locale, string orderNumber) =>
        $"/{locale}/review/{Uri.EscapeDataString(orderNumber)}?k={Key(orderNumber)}";
}
