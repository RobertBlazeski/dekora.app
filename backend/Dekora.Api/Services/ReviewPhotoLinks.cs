using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// A review photo waiting for approval is not shown to anyone, except to the owner through a signed
// address (?k=…) that only the admin list hands out. Approved photos need no key.
public class ReviewPhotoLinks(IOptions<JwtOptions> jwt)
{
    public const string Prefix = "rv-";

    private string Key(string fileName)
    {
        using var h = new HMACSHA256(Encoding.UTF8.GetBytes("review-photo:" + jwt.Value.Key));
        return Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes(fileName)))[..24].ToLowerInvariant();
    }

    public string AdminUrl(string fileName) => $"/uploads/{fileName}?k={Key(fileName)}";

    public bool Valid(string fileName, string? k) =>
        k is { Length: 24 } && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(k), Encoding.ASCII.GetBytes(Key(fileName)));
}
