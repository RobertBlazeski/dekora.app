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
        if (targetLanguage is not ("en" or "sq")) return null;
        // The shop's own words first ("Мала" → "Small", not "Mala"), brands spelled right after.
        if (ShopWords.Exact(text, targetLanguage) is { } known) return known;
        return ShopWords.Finish(text, await TranslateCoreAsync(ShopWords.Prepare(text), targetLanguage, cancellationToken));
    }

    private async Task<string?> TranslateCoreAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {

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
        if (ShopWords.Exact(text, targetLanguage) is { } known) return (known, null);
        var (result, error) = await TranslateWithErrorCoreAsync(ShopWords.Prepare(text), targetLanguage, cancellationToken);
        return (ShopWords.Finish(text, result), error);
    }

    private async Task<(string? Text, string? Error)> TranslateWithErrorCoreAsync(string text, string targetLanguage, CancellationToken cancellationToken)
    {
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

    private static readonly System.Text.RegularExpressions.Regex LatinNames = new(
        @"(?<![\p{L}\d])[A-Za-z][A-Za-z'’]*(?:[ &\-]+[A-Za-z][A-Za-z'’]*)*(?![\p{L}\d])");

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
            // Words in Latin letters inside Macedonian text are names (Stitch, Hello Kitty, Kinder):
            // Microsoft's dynamic dictionary keeps them as they are ("Stitch" came back as "Qepje").
            var marked = LatinNames.Replace(text, m => $"<mstrans:dictionary translation=\"{m.Value}\">{m.Value}</mstrans:dictionary>");
            req.Content = new StringContent(JsonSerializer.Serialize(new[] { new { Text = marked } }), System.Text.Encoding.UTF8, "application/json");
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
/// Shop words the translators get wrong on their own:
///  • size words alone ("Мала", "Голем") come back spelled in Latin ("Mala", "Golem"), "Средна" as
///    "Middle": these have fixed translations;
///  • brands come back misspelled ("рафаело" → "raphaelos"): they are written in Latin first;
///  • "мече" alone comes back as "match" or "patience"; "плишано мече" gives "teddy bear".
/// The Macedonian text the owner wrote is never changed.
/// </summary>
public static class ShopWords
{
    private const System.Text.RegularExpressions.RegexOptions Opt =
        System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.CultureInvariant;

    private static readonly Dictionary<string, (string En, string Sq)> Words = new(StringComparer.OrdinalIgnoreCase)
    {
        ["мал"] = ("Small", "E vogël"), ["мала"] = ("Small", "E vogël"), ["мало"] = ("Small", "E vogël"), ["мали"] = ("Small", "Të vogla"),
        ["среден"] = ("Medium", "E mesme"), ["средна"] = ("Medium", "E mesme"), ["средно"] = ("Medium", "E mesme"), ["средни"] = ("Medium", "Të mesme"),
        ["голем"] = ("Large", "E madhe"), ["голема"] = ("Large", "E madhe"), ["големо"] = ("Large", "E madhe"), ["големи"] = ("Large", "Të mëdha"),
        ["многу голем"] = ("Extra large", "Shumë e madhe"), ["многу голема"] = ("Extra large", "Shumë e madhe"), ["многу големо"] = ("Extra large", "Shumë e madhe"),
        ["огромен"] = ("Extra large", "Shumë e madhe"), ["огромна"] = ("Extra large", "Shumë e madhe"), ["огромно"] = ("Extra large", "Shumë e madhe"),
        ["мини"] = ("Mini", "Mini"),
        ["стандарден"] = ("Standard", "Standarde"), ["стандардна"] = ("Standard", "Standarde"), ["стандардно"] = ("Standard", "Standarde"),
        // Colours (option names): alone they come back spelled in Latin ("Bela") or wrong ("Royal Son").
        ["бела"] = ("White", "E bardhë"), ["бел"] = ("White", "E bardhë"), ["бело"] = ("White", "E bardhë"), ["бели"] = ("White", "E bardhë"),
        ["црвена"] = ("Red", "E kuqe"), ["црвен"] = ("Red", "E kuqe"), ["црвено"] = ("Red", "E kuqe"), ["црвени"] = ("Red", "E kuqe"),
        ["црна"] = ("Black", "E zezë"), ["црн"] = ("Black", "E zezë"), ["црно"] = ("Black", "E zezë"), ["црни"] = ("Black", "E zezë"),
        ["розова"] = ("Pink", "Rozë"), ["розева"] = ("Pink", "Rozë"), ["розе"] = ("Pink", "Rozë"), ["розеви"] = ("Pink", "Rozë"), ["розови"] = ("Pink", "Rozë"), ["pink"] = ("Pink", "Rozë"),
        ["сина"] = ("Blue", "Blu"), ["сини"] = ("Blue", "Blu"), ["плава"] = ("Blue", "Blu"), ["плав"] = ("Blue", "Blu"), ["плаво"] = ("Blue", "Blu"),
        ["небесна"] = ("Sky blue", "Blu qielli"), ["небесно сина"] = ("Sky blue", "Blu qielli"), ["небесно плава"] = ("Sky blue", "Blu qielli"),
        ["бебе сина"] = ("Baby blue", "Blu e çelur"), ["кралска сина"] = ("Royal blue", "Blu mbretërore"),
        ["морнарска"] = ("Navy blue", "Blu marine"), ["морнарско сина"] = ("Navy blue", "Blu marine"), ["темно сина"] = ("Dark blue", "Blu e errët"),
        ["тиркизна"] = ("Turquoise", "Bruz"), ["зелена"] = ("Green", "E gjelbër"), ["мента"] = ("Mint", "Mente"),
        ["жолта"] = ("Yellow", "E verdhë"), ["портокалова"] = ("Orange", "Portokalli"),
        ["виолетова"] = ("Purple", "Vjollcë"), ["лаванда"] = ("Lavender", "Lavandë"), ["фуксија"] = ("Fuchsia", "Fuksia"),
        ["бордо"] = ("Burgundy", "Bordo"), ["кафеава"] = ("Brown", "Kafe"), ["кафена"] = ("Brown", "Kafe"), ["кафен"] = ("Brown", "Kafe"),
        ["беж"] = ("Beige", "Bezhë"), ["крем"] = ("Cream", "Krem"), ["кремаста"] = ("Cream", "Krem"), ["слонова коска"] = ("Ivory", "Fildishi"),
        ["пудра"] = ("Powder pink", "Rozë pudër"), ["корал пудра"] = ("Coral pink", "Rozë korali"), ["корал"] = ("Coral", "Koral"),
        ["шампањ"] = ("Champagne", "Shampanjë"), ["злато"] = ("Gold", "E artë"), ["златна"] = ("Gold", "E artë"), ["розево злато"] = ("Rose gold", "Ari rozë"),
        ["сребрена"] = ("Silver", "E argjendtë"), ["сребро"] = ("Silver", "E argjendtë"), ["шарена"] = ("Multicolour", "Shumëngjyrëshe"),
        ["мал сет"] = ("Small set", "Set i vogël"), ["мини сет"] = ("Mini set", "Set mini"),
        ["среден сет"] = ("Medium set", "Set mesatar"), ["голем сет"] = ("Large set", "Set i madh"),
    };

    private static readonly (System.Text.RegularExpressions.Regex Mk, string Latin)[] Brands =
    [
        (new(@"(?<![\p{L}])фереро\s+рошер(?![\p{L}])", Opt), "Ferrero Rocher"),
        (new(@"(?<![\p{L}])фер+ер+о\w{0,2}(?![\p{L}])", Opt), "Ferrero"),
        (new(@"(?<![\p{L}])раф+аел+о\w{0,2}(?![\p{L}])", Opt), "Raffaello"),
        (new(@"(?<![\p{L}])киндер(?![\p{L}])", Opt), "Kinder"),
        (new(@"(?<![\p{L}])буено(?![\p{L}])", Opt), "Bueno"),
        (new(@"(?<![\p{L}])нутела(?![\p{L}])", Opt), "Nutella"),
        (new(@"(?<![\p{L}])милка(?![\p{L}])", Opt), "Milka"),
        (new(@"(?<![\p{L}])тоблерон\w?(?![\p{L}])", Opt), "Toblerone"),
        (new(@"(?<![\p{L}])хел+оу?\s+кити(?![\p{L}])", Opt), "Hello Kitty"),
        (new(@"(?<![\p{L}])стич(?![\p{L}])", Opt), "Stitch"),
        (new(@"(?<![\p{L}])балеа(?![\p{L}])", Opt), "Balea"),
    ];

    private static readonly System.Text.RegularExpressions.Regex Teddy = new(
        @"(?<!плишан\w*\s+)(?<![\p{L}])(мечињата|мечиња|мечето|мече)(?![\p{L}])", Opt);

    /// <summary>Names in Latin letters inside Macedonian text (Stitch, Hello Kitty): kept as they are.</summary>
    private static readonly System.Text.RegularExpressions.Regex Latin = new(@"(?<![\p{L}\d])[A-Za-z][A-Za-z'’]*(?![\p{L}\d])");

    /// <summary>A fixed translation for the whole text (size words), or null.</summary>
    public static string? Exact(string? text, string lang)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var key = System.Text.RegularExpressions.Regex.Replace(text.Trim(), @"\s+", " ");
        return Words.TryGetValue(key, out var w) ? (lang == "en" ? w.En : lang == "sq" ? w.Sq : null) : null;
    }

    public static bool HasTeddy(string? text) => !string.IsNullOrEmpty(text) && Teddy.IsMatch(text);

    /// <summary>What is sent to the translator: brands in Latin, "мече" as "плишано мече".</summary>
    public static string Prepare(string text)
    {
        foreach (var (mk, latin) in Brands) text = mk.Replace(text, latin);
        return Teddy.Replace(text, m =>
        {
            var w = m.Value.ToLowerInvariant();
            var add = w switch { "мечињата" => "плишаните", "мечиња" => "плишани", "мечето" => "плишаното", _ => "плишано" };
            var phrase = $"{add} {w}";
            return char.IsUpper(m.Value[0]) ? char.ToUpperInvariant(phrase[0]) + phrase[1..] : phrase;
        });
    }

    /// <summary>Starts with a capital when the owner's text does ("Мини сет" → "Mini set", not "mini set").</summary>
    public static string? Finish(string source, string? result)
    {
        if (string.IsNullOrEmpty(result)) return result;
        var s = source.TrimStart();
        if (s.Length > 0 && char.IsUpper(s[0]) && char.IsLower(result[0])) result = char.ToUpperInvariant(result[0]) + result[1..];
        return result;
    }

    /// <summary>
    /// A translation made before these fixes that is wrong: a size word not translated as above,
    /// a brand misspelled, or a teddy text with no bear in it.
    /// </summary>
    public static bool LooksWrong(string? mk, string? translated, string lang)
    {
        if (string.IsNullOrWhiteSpace(mk) || string.IsNullOrWhiteSpace(translated)) return false;
        if (Exact(mk, lang) is { } known) return !string.Equals(known, translated.Trim(), StringComparison.Ordinal);
        var t = translated.ToLowerInvariant();
        foreach (var (re, latin) in Brands)
            if (re.IsMatch(mk) && !System.Text.RegularExpressions.Regex.IsMatch(translated, $@"\b{latin.Split(' ')[0]}\b")) return true; // spelled exactly: "ferreros" is wrong
        foreach (System.Text.RegularExpressions.Match m in Latin.Matches(mk))
            if (m.Value.Length > 2 && !t.Contains(m.Value.ToLowerInvariant())) return true;
        if (HasTeddy(mk)) return lang == "en" ? !(t.Contains("bear") || t.Contains("teddy")) : !(t.Contains("ari") || t.Contains("arush"));
        return false;
    }
}
