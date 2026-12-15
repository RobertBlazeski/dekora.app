using Dekora.Api.DTOs;
using Dekora.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace Dekora.Api.Controllers;

// Public read-only endpoint so the frontend can show accurate delivery fee / points figures
// (checkout preview, cart summary). Values now come from the owner's ShopSettings; the server in
// OrdersController remains the sole authority that actually applies them.
[ApiController]
[Route("api/business-rules")]
public class BusinessRulesController(ShopSettingsService shopSettings) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<BusinessRulesDto>> Get()
    {
        var s = await shopSettings.GetAsync();
        return Ok(new BusinessRulesDto(s.DeliveryFee, s.CoinsPer100Den / 100m, s.CoinsMinimumToSpend, s.CoinValueDen, 3));
    }
}
