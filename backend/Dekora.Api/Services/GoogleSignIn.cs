using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Dekora.Api.Services;

// "Continue with Google": the shop gets a signed ID token from Google's button and the API checks
// it against Google's published keys (no extra package). Configure Google:ClientId (a Google Cloud
// "OAuth client ID" of type Web application, with https://dekora.mk as an authorised origin); while
// it's empty the button isn't shown.
public class GoogleSignIn(IConfiguration config)
{
    private static readonly ConfigurationManager<OpenIdConnectConfiguration> Keys = new(
        "https://accounts.google.com/.well-known/openid-configuration",
        new OpenIdConnectConfigurationRetriever(),
        new HttpDocumentRetriever());

    public string? ClientId => string.IsNullOrWhiteSpace(config["Google:ClientId"]) ? null : config["Google:ClientId"]!.Trim();

    public sealed record GoogleUser(string Email, string? Name);

    /// <summary>The verified Google account in the token, or null if it isn't valid for this shop.</summary>
    public async Task<GoogleUser?> ValidateAsync(string credential, CancellationToken ct)
    {
        if (ClientId is null || string.IsNullOrWhiteSpace(credential)) return null;
        var oidc = await Keys.GetConfigurationAsync(ct);
        var result = await new JsonWebTokenHandler().ValidateTokenAsync(credential, new TokenValidationParameters
        {
            ValidIssuers = ["https://accounts.google.com", "accounts.google.com"],
            ValidAudience = ClientId,
            IssuerSigningKeys = oidc.SigningKeys,
            ValidateLifetime = true,
        });
        if (!result.IsValid) return null;
        var claims = result.Claims;
        var email = claims.TryGetValue("email", out var e) ? e?.ToString() : null;
        var verified = claims.TryGetValue("email_verified", out var v) && (v is true || string.Equals(v?.ToString(), "true", StringComparison.OrdinalIgnoreCase));
        if (string.IsNullOrWhiteSpace(email) || !verified) return null;
        return new GoogleUser(email.Trim().ToLowerInvariant(), claims.TryGetValue("name", out var n) ? n?.ToString() : null);
    }
}
