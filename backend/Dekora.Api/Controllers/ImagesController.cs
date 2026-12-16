using Dekora.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

// Serves uploaded photos from the database at their usual /uploads/... address. A file name never
// changes content (each upload gets a new random name), so browsers may cache it for a long time.
[ApiController]
public class ImagesController(DekoraDbContext db) : ControllerBase
{
    [HttpGet("/uploads/{fileName}")]
    [AllowAnonymous]
    public async Task<IActionResult> Get(string fileName, CancellationToken ct)
    {
        var img = await db.StoredImages.AsNoTracking()
            .Where(i => i.FileName == fileName)
            .Select(i => new { i.Data, i.ContentType })
            .FirstOrDefaultAsync(ct);
        if (img is null) return NotFound();
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(img.Data, img.ContentType);
    }
}
