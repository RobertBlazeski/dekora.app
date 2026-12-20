using Dekora.Api.Constants;
using Dekora.Api.DTOs;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Dekora.Api.Controllers;

// A single "Translate" button used across the admin dashboard (product names/descriptions,
// extras, FAQ entries): drafts an English or Albanian version of the Macedonian text so the owner
// reviews it instead of typing every field three times. Uses the same translator as the automatic
// translate-on-save (Services/TextTranslator.cs); the result lands in an editable field, never saved.
[ApiController]
[Route("api/translate")]
[Authorize(Roles = Roles.Admin)]
public class TranslationController(ITextTranslator translator, ILogger<TranslationController> logger) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<TranslateResponseDto>> Translate(TranslateRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Text))
            return Ok(new TranslateResponseDto(string.Empty));

        if (request.TargetLanguage is not ("en" or "sq"))
            return Problem("targetLanguage must be 'en' or 'sq'.", statusCode: 400);

        // The cap exists so one accidental paste of something huge can't burn the free quota.
        if (request.Text.Length > 2000)
            return Problem("That text is too long to translate in one go (2000 character limit).", statusCode: 400);

        var (text, error) = await translator.TranslateWithErrorAsync(request.Text, request.TargetLanguage, cancellationToken);
        if (text is not null)
            return Ok(new TranslateResponseDto(text));

        logger.LogError("Translation failed: {Error}", error);
        return Problem($"Translation failed. {error}", statusCode: 502);
    }
}
