using Dekora.Api.Constants;
using Dekora.Api.Data;
using Dekora.Api.Extensions;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Middleware;

// Team roles (Settings › Team): a helper with "orders" access can only work with orders; with
// "products" also with products and categories. Owners ("everything") are unrestricted.
// Read from the database on every admin request so a change applies immediately.
public class AdminAccessMiddleware(RequestDelegate next)
{
    private static readonly string[] OrdersWrite = ["/api/orders", "/api/decor-requests", "/api/auth/"];
    private static readonly string[] ProductsWrite = ["/api/products", "/api/categories", "/api/uploads", "/api/saved-colors", "/api/translate"];
    // Owner-only data, even for reading.
    private static readonly string[] OwnerReads =
        ["/api/customers", "/api/analytics", "/api/reviews", "/api/shop-settings/admin", "/api/notification-settings", "/api/auth/admins", "/api/dm-leads", "/api/back-in-stock"];

    public async Task InvokeAsync(HttpContext ctx, DekoraDbContext db)
    {
        if (ctx.User.IsInRole(Roles.Admin) && ctx.User.GetUserId() is { } id)
        {
            // Still on the team? (Removing someone takes effect at once, not when their login expires.)
            var stillAdmin = await (from ur in db.UserRoles
                                    join r in db.Roles on ur.RoleId equals r.Id
                                    where ur.UserId == id && r.Name == Roles.Admin
                                    select ur).AnyAsync();
            if (!stillAdmin)
            {
                ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                await ctx.Response.WriteAsJsonAsync(new { title = "You're no longer on the Dekora team." });
                return;
            }
            var access = await db.Users.Where(u => u.Id == id).Select(u => u.AdminAccess).FirstOrDefaultAsync();
            if (access is "orders" or "products" && !Allowed(access, ctx.Request.Method, ctx.Request.Path.Value ?? ""))
            {
                ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                await ctx.Response.WriteAsJsonAsync(new { title = "Your account can't change this. Ask the owner." });
                return;
            }
        }
        await next(ctx);
    }

    private static bool Allowed(string access, string method, string path)
    {
        var p = path.ToLowerInvariant();
        bool Starts(string[] list) => list.Any(x => p.StartsWith(x, StringComparison.Ordinal));
        if (HttpMethods.IsGet(method) || HttpMethods.IsHead(method)) return !Starts(OwnerReads) || p.StartsWith("/api/reviews/recent") || p.Contains("/reviews") && p.StartsWith("/api/products");
        if (Starts(OrdersWrite) && !p.StartsWith("/api/auth/create-admin") && !p.StartsWith("/api/auth/admins")) return true;
        return access == "products" && Starts(ProductsWrite);
    }
}
