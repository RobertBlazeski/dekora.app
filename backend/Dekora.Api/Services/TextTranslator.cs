using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// Macedonian → English / Albanian machine translation, shared by the old "Translate" button and
// the redesign's automatic translate-on-save (design-handoff/docs/01 › Languages: the owner writes
// in Macedonian; EN and AL are filled in automatically). Microsoft Translator first when a key is
// set (Translator:Key / Translator:Region; free tier, 2M characters a month), then the free keyless
// MyMemory and Lingva. Never throws — a failure returns null and the caller keeps the field empty,
// which the storefront already falls back from to the Macedonian text.
public interface ITextTranslator
{
    Task<string?> TranslateAsync(string? text, string targetLanguage, CancellationToken cancellationToken = default);
    /// <summary>Same, but says why it failed (for the dashboard's manual Translate button).</summary>
    Task<(string? Text, string? Error)> TranslateWithErrorAsync(string text, string targetLanguage, CancellationToken cancellationToken);
}

public class TextTranslator(HttpClient httpClient, IOptions<EmailOptions> emailOptions, IConfiguration config, ILogger<TextTranslator> logger) : ITextTranslator
{
    private string? MsKey => config["Translator:Key"] is { Length: > 0 } k ? k.Trim() : null;
    private string? MsRegion => config["Translator:Region"] is { Length: > 0 } r ? r.Trim() : null;

    private static readonly TimeSpan PerCallTimeout = TimeSpan.FromSeconds(12);
    // MyMemory rejects queries over 500 bytes (about 250 Cyrillic letters): longer text goes in pieces.
    private const int MaxChunkBytes = 450;

    public async Task<string?> TranslateAsync(string? text, string targetLanguage, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > 4000) return null;
        text = ShopWords.Prepare(text);
        if (targetLanguage is not ("en" or "sq")) return null;

        if (MsKey is not null)
        {
            var (ok, result, error) = await TryMicrosoftAsync(text, targetLanguage, cancellationToken);
            if (ok) return result;
            logger.LogWarning("Microsoft Translator to {Lang} failed ({Error}); trying the free services", targetLanguage, error);
        }

        var parts = new List<string>();
        foreach (var chunk in Chunks(text))
        {
            if (string.IsNullOrWhiteSpace(chunk)) { parts.Add(chunk); continue; }
            var done = await TranslateChunkAsync(chunk, targetLanguage, cancellationToken);
            if (done is null) return null;
            parts.Add(done);
        }
        return string.Join("", parts);
    }

    private async Task<string?> TranslateChunkAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        string? error = null;
        // Two tries: the free service sometimes times out or briefly refuses a busy server.
        for (var attempt = 0; attempt < 2; attempt++)
        {
            if (attempt > 0) await Task.Delay(1500, cancellationToken);
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(PerCallTimeout);
            var (ok, result, e) = await TryMyMemoryAsync(text, targetLanguage, cts.Token);
            if (ok) return result;
            error = e;
        }
        using (var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken))
        {
            cts.CancelAfter(PerCallTimeout);
            var (ok2, result2, error2) = await TryLingvaAsync(text, targetLanguage, cts.Token);
            if (ok2) return result2;
            logger.LogWarning("Auto-translation to {Lang} failed. MyMemory: {E1}. Lingva: {E2}", targetLanguage, error, error2);
        }
        return null;
    }

    /// <summary>Splits text at line breaks and sentence ends into pieces MyMemory accepts, keeping the separators.</summary>
    private static IEnumerable<string> Chunks(string text)
    {
        if (System.Text.Encoding.UTF8.GetByteCount(text) <= MaxChunkBytes) { yield return text; yield break; }
        var pieces = System.Text.RegularExpressions.Regex.Split(text, @"(?<=[.!?…\n])");
        var current = new System.Text.StringBuilder();
        foreach (var piece in pieces)
        {
            if (current.Length > 0 && System.Text.Encoding.UTF8.GetByteCount(current.ToString() + piece) > MaxChunkBytes)
            {
                yield return current.ToString();
                current.Clear();
            }
            // A single sentence that is still too long: cut it at spaces.
            if (System.Text.Encoding.UTF8.GetByteCount(piece) > MaxChunkBytes)
            {
                foreach (var word in piece.Split(' '))
                {
                    if (current.Length > 0 && System.Text.Encoding.UTF8.GetByteCount(current.ToString() + " " + word) > MaxChunkBytes)
                    {
                        yield return current.ToString() + " ";
                        current.Clear();
                        current.Append(word);
                    }
                    else current.Append(current.Length > 0 ? " " + word : word);
                }
                continue;
            }
            current.Append(piece);
        }
        if (current.Length > 0) yield return current.ToString();
    }

    public async Task<(string? Text, string? Error)> TranslateWithErrorAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        text = ShopWords.Prepare(text);
        string? msError = null;
        if (MsKey is not null)
        {
            var (ok, result, error) = await TryMicrosoftAsync(text, targetLanguage, cancellationToken);
            if (ok) return (result, null);
            msError = $"Microsoft: {error} — ";
        }
        var (ok1, result1, error1) = await TryMyMemoryAsync(text, targetLanguage, cancellationToken);
        if (ok1) return (result1, null);
        var (ok2, result2, error2) = await TryLingvaAsync(text, targetLanguage, cancellationToken);
        if (ok2) return (result2, null);
        return (null, $"{msError}MyMemory: {error1} — Lingva: {error2}");
    }

    private async Task<(bool Ok, string? Text, string? Error)> TryMicrosoftAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(PerCallTimeout);
            using var req = new HttpRequestMessage(HttpMethod.Post, $"https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=mk&to={targetLanguage}");
            req.Headers.Add("Ocp-Apim-Subscription-Key", MsKey);
            if (MsRegion is not null && !MsRegion.Equals("global", StringComparison.OrdinalIgnoreCase))
                req.Headers.Add("Ocp-Apim-Subscription-Region", MsRegion);
            req.Content = new StringContent(JsonSerializer.Serialize(new[] { new { Text = text } }), System.Text.Encoding.UTF8, "application/json");
            var response = await httpClient.SendAsync(req, cts.Token);
            var body = await response.Content.ReadAsStringAsync(cts.Token);
            if (!response.IsSuccessStatusCode) return (false, null, $"HTTP {(int)response.StatusCode} {body[..Math.Min(body.Length, 200)]}");
            using var doc = JsonDocument.Parse(body);
            var tr = doc.RootElement[0].GetProperty("translations")[0].GetProperty("text").GetString();
            return string.IsNullOrWhiteSpace(tr) ? (false, null, "empty response") : (true, tr, null);
        }
        catch (Exception ex)
        {
            return (false, null, $"{ex.GetType().Name} — {ex.Message}");
        }
    }

    private async Task<(bool Ok, string? Text, string? Error)> TryMyMemoryAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        try
        {
            // A contact email raises MyMemory's free quota from ~5k to 50k words/day.
            var contactEmail = Uri.EscapeDataString(emailOptions.Value.FromAddress ?? string.Empty);
            var url = $"https://api.mymemory.translated.net/get?q={Uri.EscapeDataString(text)}&langpair=mk|{targetLanguage}&de={contactEmail}";
            var response = await httpClient.GetAsync(url, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode) return (false, null, $"HTTP {(int)response.StatusCode}");

            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("responseData", out var data) &&
                data.TryGetProperty("translatedText", out var translatedEl) &&
                translatedEl.ValueKind == JsonValueKind.String)
            {
                var raw = translatedEl.GetString() ?? string.Empty;
                // Quota / block warnings come back as HTTP 200 inside translatedText.
                if (raw.Contains("MYMEMORY WARNING", StringComparison.OrdinalIgnoreCase) || raw.Contains("QUOTA", StringComparison.OrdinalIgnoreCase))
                    return (false, null, raw);
                return (true, System.Net.WebUtility.HtmlDecode(raw), null);
            }
            var details = doc.RootElement.TryGetProperty("responseDetails", out var d) ? d.ToString() : null;
            return (false, null, string.IsNullOrWhiteSpace(details) ? "unusable response" : details);
        }
        catch (Exception ex)
        {
            return (false, null, $"{ex.GetType().Name} — {ex.Message}");
        }
    }

    private async Task<(bool Ok, string? Text, string? Error)> TryLingvaAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        try
        {
            var url = $"https://lingva.ml/api/v1/mk/{targetLanguage}/{Uri.EscapeDataString(text)}";
            var response = await httpClient.GetAsync(url, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode) return (false, null, $"HTTP {(int)response.StatusCode}");
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("translation", out var t) && t.ValueKind == JsonValueKind.String)
                return (true, t.GetString() ?? string.Empty, null);
            return (false, null, "unusable response");
        }
        catch (Exception ex)
        {
            return (false, null, $"{ex.GetType().Name} — {ex.Message}");
        }
    }
}

public static class AutoTranslate
{
    /// <summary>Fills EN/SQ when the owner left them empty. Owner-typed translations are kept.</summary>
    public static async Task<(string? En, string? Sq)> FillAsync(ITextTranslator t, string? mk, string? en, string? sq, CancellationToken ct)
    {
        var needEn = string.IsNullOrWhiteSpace(en) && !string.IsNullOrWhiteSpace(mk);
        var needSq = string.IsNullOrWhiteSpace(sq) && !string.IsNullOrWhiteSpace(mk);
        var enTask = needEn ? t.TranslateAsync(mk, "en", ct) : Task.FromResult(en);
        var sqTask = needSq ? t.TranslateAsync(mk, "sq", ct) : Task.FromResult(sq);
        await Task.WhenAll(enTask, sqTask);
        return (enTask.Result, sqTask.Result);
    }
}

/// <summary>
/// Shop words the translators get wrong on their own. "Мече" alone comes back as "match" or
/// "patience"; "плишано мече" comes back as "teddy bear" / "arush lodër", so it is said that way
/// before translating (the Macedonian text the owner wrote is not changed).
/// </summary>
public static class ShopWords
{
    private static readonly System.Text.RegularExpressions.Regex Teddy = new(
        @"(?<!плишан\w*\s+)(?<![\p{L}])(мечињата|мечиња|мечето|мече)(?![\p{L}])",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    public static bool HasTeddy(string? text) => !string.IsNullOrEmpty(text) && Teddy.IsMatch(text);

    public static string Prepare(string text) => Teddy.Replace(text, m =>
    {
        var w = m.Value.ToLowerInvariant();
        var add = w switch { "мечињата" => "плишаните", "мечиња" => "плишани", "мечето" => "плишаното", _ => "плишано" };
        var phrase = $"{add} {w}";
        return char.IsUpper(m.Value[0]) ? char.ToUpperInvariant(phrase[0]) + phrase[1..] : phrase;
    });

    /// <summary>A translation of a teddy text that has no bear in it (made before this fix).</summary>
    public static bool LooksWrong(string? mk, string? translated, string lang)
    {
        if (!HasTeddy(mk) || string.IsNullOrWhiteSpace(translated)) return false;
        var t = translated.ToLowerInvariant();
        return lang == "en" ? !(t.Contains("bear") || t.Contains("teddy")) : !(t.Contains("ari") || t.Contains("arush"));
    }
}
