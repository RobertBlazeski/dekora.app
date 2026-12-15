using System.Text.Json;
using Microsoft.Extensions.Options;

namespace Dekora.Api.Services;

// Macedonian → English / Albanian machine translation, shared by the old "Translate" button and
// the redesign's automatic translate-on-save (design-handoff/docs/01 › Languages: the owner writes
// in Macedonian; EN and AL are filled in automatically). Free keyless providers: MyMemory first,
// Lingva (Google proxy) as fallback. Never throws — a failure returns null and the caller keeps
// the field empty, which the storefront already falls back from to the Macedonian text.
public interface ITextTranslator
{
    Task<string?> TranslateAsync(string? text, string targetLanguage, CancellationToken cancellationToken = default);
}

public class TextTranslator(HttpClient httpClient, IOptions<EmailOptions> emailOptions, ILogger<TextTranslator> logger) : ITextTranslator
{
    private static readonly TimeSpan PerCallTimeout = TimeSpan.FromSeconds(8);

    public async Task<string?> TranslateAsync(string? text, string targetLanguage, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > 2000) return null;
        if (targetLanguage is not ("en" or "sq")) return null;

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(PerCallTimeout);

        var (ok, result, error) = await TryMyMemoryAsync(text, targetLanguage, cts.Token);
        if (ok) return result;
        var (ok2, result2, error2) = await TryLingvaAsync(text, targetLanguage, cts.Token);
        if (ok2) return result2;

        logger.LogWarning("Auto-translation to {Lang} failed. MyMemory: {E1}. Lingva: {E2}", targetLanguage, error, error2);
        return null;
    }

    /// <summary>Returns (text, error). Used by the manual Translate endpoint to report failures.</summary>
    public async Task<(string? Text, string? Error)> TranslateWithErrorAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
        var (ok, result, error) = await TryMyMemoryAsync(text, targetLanguage, cancellationToken);
        if (ok) return (result, null);
        var (ok2, result2, error2) = await TryLingvaAsync(text, targetLanguage, cancellationToken);
        if (ok2) return (result2, null);
        return (null, $"MyMemory: {error} — Lingva: {error2}");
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
