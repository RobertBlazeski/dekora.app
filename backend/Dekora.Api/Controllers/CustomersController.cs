using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.DTOs;
using Dekora.Api.Entities;
using Dekora.Api.Enums;
using Dekora.Api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Controllers;

[ApiController]
[Route("api/customers")]
[Authorize(Roles = Roles.Admin)]
public class CustomersController(DekoraDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CustomerListItemDto>>> GetAll([FromQuery] string? search)
    {
        // Team members aren't customers.
        var adminIds = from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.Id where r.Name == Roles.Admin select ur.UserId;
        var query = db.Users.AsNoTracking().Where(u => !adminIds.Contains(u.Id));

        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(u =>
                u.FullName.Contains(search) ||
                (u.Email != null && u.Email.Contains(search)) ||
                (u.PhoneNumber != null && u.PhoneNumber.Contains(search)));

        var users = await query.OrderByDescending(u => u.CreatedAt).ToListAsync();
        var userIds = users.Select(u => u.Id).ToList();

        var orderStats = await db.Orders
            .Where(o => o.CustomerId != null && userIds.Contains(o.CustomerId.Value))
            .GroupBy(o => o.CustomerId!.Value)
            .Select(g => new { CustomerId = g.Key, Count = g.Count(), Total = g.Sum(o => o.Status == OrderStatus.Cancelled ? 0 : o.Total - o.DeliveryFee) })
            .ToDictionaryAsync(g => g.CustomerId);

        var customers = users.Select(u =>
        {
            orderStats.TryGetValue(u.Id, out var stats);
            return new CustomerListItemDto(u.Id, u.FullName, u.Email!, u.PhoneNumber, u.Points, u.CreatedAt, stats?.Count ?? 0, stats?.Total ?? 0);
        }).ToList();

        return Ok(customers);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<CustomerDetailDto>> GetById(Guid id)
    {
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id);
        if (user is null) return NotFound();

        var orders = await db.Orders.AsNoTracking().Include(o => o.Items)
            .Where(o => o.CustomerId == id)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();
        var history = await db.CoinAdjustments.AsNoTracking()
            .Where(c => c.CustomerId == id)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new CoinAdjustmentDto(c.Id, c.Amount, c.Reason, c.AdminName, c.CreatedAt))
            .ToListAsync();
        var pending = orders.Where(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled).Sum(o => o.PointsEarned);

        return Ok(new CustomerDetailDto(
            user.Id, user.FullName, user.Email!, user.PhoneNumber, user.Points, user.CreatedAt, orders.Count, orders.Where(o => o.Status != OrderStatus.Cancelled).Sum(o => o.OrderPrice),
            orders.Select(o => new CustomerOrderDto(
                o.Id, o.OrderNumber, o.CreatedAt, o.Status.ToString(), o.OrderPrice,
                o.Items.Select(i => i.ProductNameSnapshot).FirstOrDefault() ?? "", o.Items.Sum(i => i.Quantity), o.PointsEarned, o.PointsSpent)).ToList(),
            history,
            pending));
    }

    // Owner adds or removes coins by hand (a gesture of goodwill, a correction…), with a reason.
    [HttpPost("{id:guid}/coins")]
    public async Task<ActionResult<CustomerDetailDto>> AdjustCoins(Guid id, AdjustCoinsRequest request)
    {
        if (request.Amount == 0 || Math.Abs(request.Amount) > 100_000)
            return Problem("Enter how many coins to add or remove.", statusCode: 400);
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 3)
            return Problem("Please write a short reason.", statusCode: 400);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user is null) return NotFound();

        var adminId = User.GetUserId();
        var adminName = adminId is null ? "" : await db.Users.Where(u => u.Id == adminId).Select(u => u.FullName).FirstOrDefaultAsync() ?? "";
        // Never below zero; the log records what actually changed.
        var applied = Math.Max(-user.Points, request.Amount);
        user.Points += applied;
        db.CoinAdjustments.Add(new CoinAdjustment
        {
            CustomerId = id,
            Amount = applied,
            Reason = request.Reason.Trim()[..Math.Min(200, request.Reason.Trim().Length)],
            AdminId = adminId,
            AdminName = adminName,
        });
        await db.SaveChangesAsync();
        return await GetById(id);
    }
}
